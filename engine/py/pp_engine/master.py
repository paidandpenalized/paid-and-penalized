"""The hospital master: one record per CCN across Care Compare (HGI), the IPPS impact file and the program files,
with each program's in/out flag and, when out, a reason code a page can render.

Attribute rules are Thirty Day Readmissions' (pipeline/build_data.py at 80f3659): Care Compare first, the impact
file and the Provider of Services file as fallbacks. Location (map point, county, CBSA, region) follows TDR's rules
too (pp_engine.location).
"""
from collections import namedtuple

from pp_engine import geo, location, names
from pp_engine.contract import envelope
from pp_engine.parse import MARYLAND, POS_TERMINATION, SchemaError

SCHEMA_VERSION = 3
METHODS_VERSION = 6

# Care Compare's "Hospital Type" -> kind. An unlisted type fails the build rather than guessing.
KINDS = {
    "Acute Care Hospitals": "acute",
    "Critical Access Hospitals": "critical_access",
    "Psychiatric": "psychiatric",
    "Childrens": "childrens",
    "Long-term": "long_term",
    "Rural Emergency Hospital": "rural_emergency",
    "Dedicated Cancer Care": "cancer",
    "Acute Care - Veterans Administration": "va",
    "Acute Care - Department of Defense": "dod",
}
# Kinds not paid under the inpatient prospective payment system, so outside the IPPS penalty programs; the reason
# code a page renders for each.
NOT_IPPS = {"critical_access": "critical_access", "psychiatric": "psychiatric", "childrens": "childrens",
            "long_term": "long_term", "rural_emergency": "rural_emergency", "cancer": "cancer", "va": "federal",
            "dod": "federal"}
# Why a hospital isn't in a program's file, in the order the rules are tried (see reason_for).
REASONS = ("critical_access", "psychiatric", "childrens", "long_term", "rural_emergency", "cancer", "federal",
           "maryland", "inactive", "not_listed")

# Impact-file provider types -> special statuses (TDR's PTYPES); MDH also comes from the MDH flag.
PTYPES = {7: ["RRC"], 8: ["IHS"], 14: ["MDH"], 15: ["MDH", "RRC"], 16: ["SCH"], 17: ["SCH", "RRC"], 21: ["EACH"],
          22: ["EACH", "RRC"]}
OWN = {"G": "Government", "P": "For-profit", "V": "Nonprofit", "X": "Unknown"}
OWN_PREFIX = (("Government", "Government"), ("Voluntary", "Nonprofit"), ("Proprietary", "For-profit"),
              ("Physician", "For-profit"), ("Tribal", "Government"), ("Veterans", "Government"))
# Hospitals whose Care Compare ownership is out of date: CCN -> `listed`, the value Care Compare still gives, and
# `ownership`, the Care Compare value that is right. Each needs two public sources that agree, cited here. The build
# fails once Care Compare gives anything but `listed` (`care_compare_ownership`), so an override goes when CMS catches up.
OWNERSHIP_OVERRIDES = {
    # HCA, a for-profit company, bought the nonprofit Mission Health System in North Carolina on February 1, 2019. The
    # sources, for every hospital below unless noted:
    # - The sale: North Carolina Department of Justice, December 14, 2023,
    #   https://ncdoj.gov/attorney-general-josh-stein-sues-hca-healthcare/ and the fact sheet it links,
    #   https://ncdoj.gov/wp-content/uploads/2023/12/HCA-fact-sheet.pdf (it names only 340002).
    # - Each hospital's sale: CMS's Hospital Change of Ownership file (Hospital_CHOW_2026.09.29.csv) gives a new owner,
    #   an "MH ... LLLP", effective 02/01/2019; CMS's Hospital All Owners file (Hospital_All_Owners_2026.07.31_update.csv)
    #   gives HCA Healthcare Inc 100% of each of those from that date. Both are on data.cms.gov.
    # - Its cost reports: type of control (Form CMS-2552-10, Worksheet S-2 Part I, line 21) is 4, "Proprietary,
    #   Corporation", every year from FY2019 (data/emitted/hcris/, `control`).
    "340002": {"listed": "Voluntary non-profit - Private", "ownership": "Proprietary"},
    "340087": {"listed": "Voluntary non-profit - Private", "ownership": "Proprietary"},
    "341316": {"listed": "Voluntary non-profit - Private", "ownership": "Proprietary"},
    "341319": {"listed": "Voluntary non-profit - Private", "ownership": "Proprietary"},
    "341326": {"listed": "Voluntary non-profit - Private", "ownership": "Proprietary"},
    "341329": {"listed": "Voluntary non-profit - Private", "ownership": "Proprietary"},
}
MAJOR_TEACHING = 0.25  # resident-to-bed ratio at or above which a hospital counts as a major teaching hospital

RECORD_KEYS = ("ccn", "name", "alias", "street", "city", "state", "zip", "county", "fips", "lat", "lon", "geo", "cbsa",
               "cbsaName", "region", "division", "kind", "ipps", "types", "teach", "urban",
               "sec401", "beds", "bedsSource", "bedsCr", "own", "ownDetail", "inactive", "programs")


# The geography a record is placed with: `ref`, a location.Ref; `cbsa_names`, {cbsa code: name}.
Place = namedtuple("Place", "ref cbsa_names")


def no_place():
    """A Place with no geography: every record gets null location fields."""
    return Place(location.Ref({}, geo.Counties({}, {}, {}, {}, {}), {}, [], []), {})


def _round4(v):
    return None if v is None else round(v, 4)  # TDR's rnd(v, 4)


def kind_of(hgi, in_impact):
    """The hospital's kind from Care Compare's type; without a Care Compare row, `acute` if the impact file lists it
    (an IPPS hospital), else `unknown`."""
    if hgi is None:
        return "acute" if in_impact else "unknown"
    if hgi["type"] not in KINDS:
        raise SchemaError(f"HGI: unknown hospital type {hgi['type']!r}")
    return KINDS[hgi["type"]]


def reason_for(subject, kind, state, inactive):
    """None when the hospital is subject to the program's adjustment; otherwise the first rule that explains why not:
    a kind not paid under IPPS, Maryland (paid under the state's own model), ended Medicare participation, or
    `not_listed` (CMS's file leaves it out, or lists it unadjusted, without saying why)."""
    if subject:
        return None
    if kind in NOT_IPPS:
        return NOT_IPPS[kind]
    if state == MARYLAND:
        return "maryland"
    return "inactive" if inactive else "not_listed"


def care_compare_ownership(ccn, listed):
    """Care Compare's ownership value for a hospital, or its documented override (OWNERSHIP_OVERRIDES). Raises when Care
    Compare no longer gives the value the override corrects: check the hospital again and remove the override."""
    override = OWNERSHIP_OVERRIDES.get(ccn)
    if override is None:
        return listed or None
    if listed != override["listed"]:
        raise SchemaError(f"HGI: {ccn}'s ownership is now {listed!r}, not {override['listed']!r}: check it and remove its "
                          "entry in OWNERSHIP_OVERRIDES (pp_engine/master.py)")
    return override["ownership"]


def _ownership(detail, own_code):
    """Broad ownership class: Care Compare's current value first, the cost-report code as fallback."""
    for prefix, label in OWN_PREFIX:
        if (detail or "").startswith(prefix):
            return label
    return OWN.get(own_code)


def _first(*values):
    return next((v for v in values if v), None)


def build_record(ccn, hgi, impact, pos, subject, program_names=(), place=None):
    """One hospital's record from its HGI, impact and POS rows (each a dict or None), `subject` (program id -> whether
    the hospital is subject to that program's adjustment), `program_names` (names the program files give it, a
    last-resort name) and `place` (a Place; none: no location)."""
    g, imp, p = hgi or {}, impact or {}, pos or {}
    name = (names.display_name(g.get("name"), imp.get("name")) or names.smart_title(p.get("name"))
            or _first(*(names.display_name(n, None) for n in program_names))
            or f"Hospital {ccn} (name not in CMS files)")  # TDR's wording for a CCN no file names
    ipps = impact is not None
    kind = kind_of(hgi, ipps)
    fips = imp.get("fips")
    state = _first(g.get("state"), p.get("state"), geo.STATE_FIPS.get((fips or "")[:2]))
    zip_ = _first(g.get("zip"), p.get("zip"))
    place = place or no_place()
    lat, lon, where, county = location.place_hospital(ccn, {"zip": zip_, "county": g.get("county")}, {"fips": fips},
                                                      state, place.ref)
    cbsa = imp.get("cbsa_geo") if len(imp.get("cbsa_geo") or "") == 5 else None
    region, division = geo.region_of(state)
    term_reason = POS_TERMINATION.get(p.get("term"))
    inactive = {"date": p.get("termDate"), "reason": term_reason} if term_reason else None
    beds, beds_source = (p["beds"], "pos") if p.get("beds") else (imp["beds"], "cr") if imp.get("beds") else (None, None)
    own_detail = care_compare_ownership(ccn, g.get("ownership"))
    types, teach, urban, sec401 = [], None, None, None  # IPPS attributes, for hospitals in the impact file only
    if ipps:
        types = sorted(set(PTYPES.get(imp["ptype"], [])) | ({"MDH"} if imp["mdh"] else set()))
        teach = "major" if imp["irb"] >= MAJOR_TEACHING else "minor" if imp["irb"] else "none"
        urban = imp["urgeo"] in ("LURBAN", "OURBAN")  # where it is; sec401 says whether CMS pays it as rural
        sec401 = imp["sec401"]
    return {
        "ccn": ccn,
        "name": name,
        "alias": names.alias(name, imp.get("name")),
        "street": _first(g.get("street"), p.get("street")),
        "city": names.smart_title(_first(g.get("city"), p.get("city"))),
        "state": state,
        "zip": zip_,
        "county": county,
        "fips": fips,
        "lat": _round4(lat),
        "lon": _round4(lon),
        "geo": where,
        "cbsa": cbsa,
        "cbsaName": place.cbsa_names.get(cbsa),
        "region": region,
        "division": division,
        "kind": kind,
        "ipps": ipps,
        "types": types,
        "teach": teach,
        "urban": urban,
        "sec401": sec401,
        "beds": beds,
        "bedsSource": beds_source,
        "bedsCr": imp.get("beds") or None,
        "own": _ownership(own_detail, imp.get("own")),
        "ownDetail": own_detail,
        "inactive": inactive,
        "programs": {pid: {"inProgram": on, "reason": reason_for(on, kind, state, inactive is not None)}
                     for pid, on in subject.items()},
    }


def universe(hgi, impact, programs, priced=()):
    """Every CCN in HGI, the impact file, any program's file or `priced` (not POS: it lists every certified hospital,
    open or closed, with no program link)."""
    ccns = set(hgi) | set(impact) | set(priced)
    for prog in programs.values():
        ccns |= set(prog["names"])
    return ccns


def build_master(hgi, impact, pos, programs, fy, manifest, sources, built_at, place, hgi_prior=None, priced=()):
    """The master: envelope, each program's file year, and one record per CCN in HGI, the impact file or any
    program's file, sorted by CCN. `programs` maps program id -> {"fy": int, "names": {ccn: the file's name},
    "subject": the CCNs subject to its payment adjustment}; a listed CCN outside `subject` is not in the program.
    `place` is a Place (no_place() for none). `hgi_prior` is the previous Care Compare file: a hospital the current
    one dropped (most often a closure) keeps its last Care Compare row there, but the prior file adds no CCN.
    `priced` are the CCNs the family dollar estimate prices beyond these: the hospitals its year's Readmissions file or
    value-based purchasing table lists (pp_pipeline.emit_dollars), so each has a record to join."""
    ccns = universe(hgi, impact, programs, priced)
    order = sorted(programs)
    prior = hgi_prior or {}
    hospitals = [build_record(c, hgi.get(c) or prior.get(c), impact.get(c), pos.get(c),
                              {pid: c in programs[pid]["subject"] for pid in order},
                              [programs[pid]["names"][c] for pid in order if c in programs[pid]["names"]], place)
                 for c in sorted(ccns)]
    return {
        **envelope(SCHEMA_VERSION, METHODS_VERSION, sources, manifest, built_at, fy),
        "programYears": {pid: prog["fy"] for pid, prog in sorted(programs.items())},
        "hospitals": hospitals,
    }
