"""Build the Readmissions (HRRP) data from the pinned inputs and write data/emitted/hrrp/fy<YYYY>/hrrp.json.

`python3 -I pipeline/py/run.py emit` (or `make emit`) runs this after the hospital master, whose committed file it
reads (names, locations, beds, teaching, ownership, provider types and Medicare status come from the master by CCN).
A rebuild that changes nothing keeps the committed built_at, so git stays clean. Ported from Thirty Day Readmissions
(pipeline/build_data.py at 33d1959): the same gates, in the same order, and the same body under the same keys, so the
emitted file equals that site's own output (`data/pinned/tdr/hrrp.json`) on meta (less sources and whatsNew),
conditions, hospitals and history (since methods_version 2 but for the MDHs' base and pen, and since 2026-11-09 the
dual proportion, stored to more decimals; corrections/2026-11-09-dual-eligible-share.md). Fails, writing nothing, on: a
Table 15 disagreement, a payment adjustment factor out of range, a workbook value that does not round to the tab export's,
a dual proportion that would print or round differently from CMS's, a value shared by a peer group that is not shared,
stored values that no longer reproduce every factor, a malformed dollar check, a hospital the master lacks, or a master
built from older pins.
"""
import json
import sys
from datetime import datetime, timezone

from pp_engine import dollars, geo, hrrp, hrrp_history
from pp_engine.contract import envelope
from pp_engine.hrrp_read import CONDITIONS, read_hgi_stars, read_supplemental, read_table15
from pp_engine.ipps import read_estimate_inputs, read_operating_rates
from pp_engine.parse import SchemaError, impact_fy, rows
from pp_engine.xlsx import sheet_rows
from pp_pipeline import emit_hospital
from pp_pipeline.files import (EMITTED_DIR, REPO_ROOT, manifest_entry, read_json, read_manifest, read_pinned_bytes,
                               read_zip_member, read_zip_text_cp1252, require_current, write_emitted)

SUPPLEMENTAL, TABLE15, RATES = "hrrp-supplemental-fy2027", "hrrp-table15-fy2027", "ipps-rates-fy2027"
HISTORY, SUMMARY, TOTALS, DOLLAR_CHECK = ("hrrp-history-fy2013-2026", "hrrp-history-summary-fy2013-2026",
                                          "hrrp-annual-totals", "hrrp-dollar-check-fy2027")
PROVENANCE = "hrrp-history-provenance"  # how the history was built and checked: not read, but cited with it
# The method's own inputs, then the hospital master's (its fields are copied in, so a re-pin of any of them moves
# this file's source_manifest too).
OWN_SOURCES = (SUPPLEMENTAL, TABLE15, emit_hospital.IMPACT, RATES, emit_hospital.HGI, HISTORY, SUMMARY, PROVENANCE,
               TOTALS, DOLLAR_CHECK)
SOURCES = OWN_SOURCES + tuple(s for s in emit_hospital.SOURCES if s not in OWN_SOURCES)
SCHEMA_VERSION, METHODS_VERSION = 1, 4
SCHEMA = "hrrp.schema.json"

SUPP_XLSX = "FY2027_HRRP_Supplemental_File.xlsx"
SUPP_SHEET = "FR FY 2027"  # the workbook sheet that SUPP_TAB is the tab-delimited export of
SUPP_TAB = "FY2027_HRRP_Supplemental_File - FR FY 2027 Tab.txt"
TABLE15_MEMBER = "Section 508 version of FY2027_HRRP_Table_15.txt"
RATES_MEMBER = "CMS-1849-CN Tables 1A - 1E.txt"
# Everything else that changes when the next fiscal year's files arrive (the fiscal year itself is the impact file's).
GROUPER = 44  # MS-DRG grouper version of the FY2027 impact file's CASETA44/TACMIV44 columns (a missing one fails)
FILE_DATE = "2026-10-07"  # the date CMS's zip records for the supplemental file's members (its final, corrected files)
PERF = ["2023-07-01", "2025-06-30"]  # the FY2027 performance period (CMS's supplemental file, variable description)
# The year's uncompensated care pool, Factor 1 x Factor 2, which the impact file's `UCP_ADJ` (Factor 3) shares out: the
# FY2027 final rule, "The final FY 2027 uncompensated care amount is equivalent to Factor 1 multiplied by Factor 2, which
# is $7,939,472,850." (91 FR 49821). It prices the uncompensated care in an MDH's federal operating payment.
UC_POOL = 7_939_472_850.0
HIST_FIRST_FY = 2013
GEOCODER_SOURCE = {"name": "U.S. Census Bureau Geocoder, Public_AR_Current benchmark (hospital street addresses)",
                   "url": "https://geocoding.geo.census.gov/geocoder/"}
CONDITION_INFO = {
    "AMI": ("Heart attack", "Acute myocardial infarction (AMI)"),
    "COPD": ("COPD", "Chronic obstructive pulmonary disease (COPD)"),
    "HF": ("Heart failure", "Heart failure (HF)"),
    "PN": ("Pneumonia", "Pneumonia (PN)"),
    "CABG": ("Bypass surgery", "Coronary artery bypass graft surgery (CABG)"),
    "THA_TKA": ("Hip/knee replacement", "Elective total hip or knee arthroplasty (THA/TKA)"),
}
assert tuple(CONDITION_INFO) == CONDITIONS
# The master's fields copied into each hospital record, renamed as the record names them. Left out when None:
# most hospitals have no alias, certified beds ("cr" marks the cost-report fallback) and an active Medicare agreement.
MASTER_FIELDS = ("name", "alias", "city", "state", "county", "zip", "lat", "lon", "geo", "cbsa", "cbsaName", "urban",
                 "region", "division", "beds", "teach", "own", "ownDetail", "types", "inactive")
RENAMED = {"state": "st"}  # the master's key -> the record's, where they differ (the record keeps the listed order)
OPTIONAL = ("alias", "bedsSrc", "inactive", "careCompareUnlisted")


def committed_master():
    """The committed hospital master, refused unless it was built from the pins as the manifest has them now."""
    master = read_json(emit_hospital.committed_path())
    require_current(master, read_manifest(), "the hospital master (data/emitted/hospital/)")
    return {h["ccn"]: h for h in master["hospitals"]}


def master_fields(m):
    """One hospital's master fields under the record's names; `bedsSrc` is "cr" for the cost-report fallback."""
    out = {RENAMED.get(key, key): m[key] for key in MASTER_FIELDS}
    out["bedsSrc"] = "cr" if m["bedsSource"] == "cr" else None
    return out


def care_compare_stars(pins=(emit_hospital.HGI_PRIOR, emit_hospital.HGI)):
    """{ccn: (star rating, the last file doesn't list it)} from Care Compare pins, oldest first: a later file's rating
    wins, so a hospital the last file dropped keeps its rating from an earlier one, as the master keeps its row. A CCN
    no pin lists is absent (the caller treats it as unlisted)."""
    last = pins[-1]
    return {c: (s, pin != last) for pin in pins
            for c, s in read_hgi_stars(read_pinned_bytes(pin).decode("utf-8")).items()}


def read_inputs():
    """The pinned files, parsed: {supp, pub, t15, impact, rates, stars, fy}."""
    impact_text = emit_hospital.impact_text()
    fy = impact_fy(impact_text)
    workbook = read_zip_member(SUPPLEMENTAL, SUPP_XLSX)
    return {
        "fy": fy,
        "supp": read_supplemental(sheet_rows(workbook, SUPP_SHEET, SUPP_XLSX), SUPP_XLSX),
        "pub": read_supplemental(rows(read_zip_text_cp1252(SUPPLEMENTAL, SUPP_TAB), "\t"), SUPP_TAB),
        "t15": read_table15(read_zip_text_cp1252(TABLE15, TABLE15_MEMBER), fy),
        "impact": read_estimate_inputs(impact_text, fy, GROUPER),
        "rates": read_operating_rates(read_zip_text_cp1252(RATES, RATES_MEMBER)),
        "stars": care_compare_stars(),
    }


def gates(supp, pub, t15):
    """TDR's input gates, in its order: Table 15 agrees, every factor in range, the workbook rounds to the export; then
    the stored dual proportions print and round as CMS's do."""
    mismatch = hrrp.table15_mismatches(t15, supp)
    if mismatch:
        raise hrrp.HrrpError(f"Table 15 and the supplemental file disagree for {len(mismatch)} hospitals: {mismatch[:10]}")
    bad = hrrp.out_of_range(supp)
    if bad:
        raise hrrp.HrrpError(f"payment adjustment factor out of range for {bad[:10]}")
    drift = hrrp.precision_mismatches(supp, pub)
    if drift:
        raise hrrp.HrrpError(f"Excel workbook and tab-delimited file disagree on {len(drift)} values: {drift[:10]}")
    dual = hrrp.dual_mismatches(supp, pub)
    if dual:
        raise hrrp.HrrpError(f"{len(dual)} dual proportions stored to {hrrp.DUAL_DECIMALS} decimals print a different "
                             f"one-decimal percent, or round to a different 4-decimal value, than CMS's: {dual[:10]}; "
                             "raise DUAL_DECIMALS")


def stored_values(supp, pub, ties):
    """(nm, peer cutoffs, peer medians, {ccn: as_stored record}), then the replication gate."""
    nm = hrrp.stored_constant(list(supp), lambda c: supp[c]["nm"], lambda c: pub[c]["nm"], "neutrality modifier", ties)
    peer_cut, peer_med = [], {}
    for p in range(1, 6):
        grp = [c for c in supp if supp[c]["peer"] == p]
        if not grp:
            raise hrrp.HrrpError(f"peer group {p} has no hospitals in the supplemental file")
        blank = sorted(c for c in grp if supp[c]["dual"] is None)
        if blank:
            raise hrrp.HrrpError(f"peer group {p}: blank dual proportion for {blank[:10]}")
        peer_cut.append([hrrp.rnd(f(supp[c]["dual"] for c in grp), 4, half_up=True) for f in (min, max)])
        peer_med[str(p)] = {k: hrrp.stored_constant(grp, lambda c, k=k: supp[c]["c"][k]["med"],
                                                    lambda c, k=k: pub[c]["c"][k]["med"], f"peer {p} {k} median", ties)
                            for k in CONDITIONS}
    kept = {c: hrrp.as_stored(c, s, pub[c], nm, peer_med, ties) for c, s in supp.items()}
    hrrp.replication_gate(kept)
    return nm, peer_cut, peer_med, kept


def hospital_records(kept, inputs, master, mdh_share):
    """(records sorted by CCN, {ccn: MDH add-on triple}); HrrpError naming any CCN the master does not have."""
    missing = sorted(c for c in kept if c not in master)
    if missing:
        raise hrrp.HrrpError(f"{len(missing)} hospitals in the supplemental file are not in the hospital master: "
                             f"{missing[:10]}; run `make emit`")
    records, addons = [], {}
    for ccn in sorted(kept):
        fields, addon = hrrp.program_fields(kept[ccn], inputs["impact"].get(ccn) or {}, master[ccn]["types"],
                                            inputs["rates"], mdh_share, UC_POOL)
        if addon is not None:
            addons[ccn] = addon
        star, unlisted = inputs["stars"].get(ccn, (None, True))
        rec = {"id": ccn, **master_fields(master[ccn]), "star": star, "careCompareUnlisted": unlisted or None,
               **fields}
        records.append({k: v for k, v in rec.items() if v is not None or k not in OPTIONAL})
    return records, addons


def history_body(supp, fy):
    """{years, paf, national}: the pinned FY2013 to prior-year history, this year's national row from its factors, and
    the published annual totals joined by fiscal year."""
    years, paf = hrrp_history.load_paf_history(read_pinned_bytes(HISTORY).decode("utf-8"), set(supp), HIST_FIRST_FY,
                                               fy - 1)
    last = max((y for slot in paf.values() for y, v in zip(years, slot) if v is not None), default=None)
    if last != fy - 1:
        raise hrrp.HrrpError(f"the per-hospital history pin ends at FY{last}; FY{HIST_FIRST_FY} to FY{fy - 1} is "
                             f"needed for FY{fy}: re-pin it ({HISTORY})")
    national = hrrp_history.load_national(read_pinned_bytes(SUMMARY).decode("utf-8"))
    if [row["fy"] for row in national] != years:
        raise hrrp.HrrpError(f"the national summary pin covers FY{national[0]['fy'] if national else '-'} to "
                             f"FY{national[-1]['fy'] if national else '-'}; FY{HIST_FIRST_FY} to FY{fy - 1} is "
                             f"needed for FY{fy}: re-pin it ({SUMMARY})")
    national.append({**hrrp_history.summarize_fy(fy, [s["paf"] for s in supp.values()], round(hrrp.CAP * 100)),
                     "perf": PERF})
    totals = {t["fy"]: t for t in json.loads(read_pinned_bytes(TOTALS))}
    for row in national:
        row["totalEst"] = totals.get(row["fy"], {}).get("totalEst")
        row["totalSrc"] = totals.get(row["fy"], {}).get("src")
    return {"years": years, "paf": paf, "national": national}


def dollar_check(fy):
    try:
        return hrrp.check_dollar_check(json.loads(read_pinned_bytes(DOLLAR_CHECK)), fy)
    except hrrp.HrrpError as e:
        raise hrrp.HrrpError(f"{manifest_entry(DOLLAR_CHECK)['path']}: {e}") from None


def meta_sources(manifest):
    """Each pinned input as Methods lists it, then the geocoder the master's street-address points came from."""
    def url(e):
        return e.get("downloadUrl") or e.get("landingPage") or e["derivedFrom"]["downloadUrl"]
    return [{"id": s, "name": manifest_entry(s, manifest)["title"], "url": url(manifest_entry(s, manifest))}
            for s in SOURCES] + [GEOCODER_SOURCE]


def build_from_pins(built_at):
    """The emitted file."""
    return _build(built_at)[0]


def _build(built_at):
    """(the emitted file, what the build report prints: ties, add-ons, the MDH share, shortfall and extra decimals)."""
    inputs = read_inputs()
    supp, pub, fy = inputs["supp"], inputs["pub"], inputs["fy"]
    gates(supp, pub, inputs["t15"])
    ties = []
    nm, peer_cut, peer_med, kept = stored_values(supp, pub, ties)
    mdh_share = hrrp.year_share(fy, dollars.MDH_END)
    hospitals, addons = hospital_records(kept, inputs, committed_master(), mdh_share)
    shortfall = hrrp.mdh_shortfall(addons)
    history = history_body(supp, fy)
    states = {st: geo.STATE_NAMES[st] for st in sorted({h["st"] for h in hospitals if h["st"]})}
    manifest = read_manifest()
    report = {"ties": ties, "addons": addons, "mdh_share": mdh_share, "shortfall": shortfall,
              "extra": hrrp.extra_places(hospitals, peer_med, nm)}
    return {
        **envelope(SCHEMA_VERSION, METHODS_VERSION, SOURCES, manifest, built_at, fy),
        "meta": {
            "fy": fy, "fileDate": FILE_DATE, "perf": PERF, "nm": nm,
            "peerCutoffs": peer_cut, "peerMedians": peer_med,
            "rates": {t: {k: list(v) for k, v in r.items()} for t, r in inputs["rates"].items()},
            "totals": {"modelBase": sum(h["base"] or 0 for h in hospitals),
                       "modelPen": sum(h["pen"] or 0 for h in hospitals),
                       "cmsEst": history["national"][-1]["totalEst"], "cmsSrc": history["national"][-1]["totalSrc"]},
            "replication": {"exact": sum(1 for s in supp.values() if hrrp.replication_status(s) == "exact"),
                            "total": len(supp)},
            "mdh": {"endDate": dollars.MDH_END, "maxShortfall": round(max(shortfall.values(), default=0))},
            "dollarCheck": dollar_check(fy),
            "geocode": {k: sum(1 for h in hospitals if h["geo"] == (None if k == "none" else k))
                        for k in ("address", "zip", "county", "none")},
            "states": states,
            "divisions": [{"name": d, "region": r, "states": [s for s in sts if s in states]}
                          for d, (r, sts) in geo.DIVISIONS.items()],
            "sources": meta_sources(manifest),
        },
        "conditions": [{"key": k, "short": short, "label": label} for k, (short, label) in CONDITION_INFO.items()],
        "hospitals": hospitals,
        "history": history,
    }, report


def emitted_path(fy):
    return EMITTED_DIR / "hrrp" / f"fy{fy}" / "hrrp.json"


def committed_path():
    """Where the file for the pinned impact file's year lives."""
    return emitted_path(impact_fy(emit_hospital.impact_text()))


def print_report(report, hospitals):
    """TDR's build report: values stored with extra decimals, ties moved, and the MDH add-on."""
    n_extra, n_shown = report["extra"]
    print(f"stored with more than {hrrp.DECIMALS} decimals so the site prints CMS's 4-decimal value: {n_extra} of {n_shown}")
    print(f"moved one unit of the last decimal off an exact tie ({len(report['ties'])}): "
          + ("; ".join(f"{label} {v!r} -> {s!r}" for label, v, s in report["ties"]) or "none"))
    paf = {h["id"]: h["paf"] for h in hospitals}
    got = {c: (fed, a, a * (1 - paf[c])) for c, (fed, a, _) in report["addons"].items() if fed and a > 0}
    print(f"MDH add-on ({report['mdh_share']:.4f} of the year): {len(got)} of {len(report['addons'])} MDHs, "
          f"base +${sum(v[1] for v in got.values()) / 1e6:.1f}M, "
          f"estimated penalty +${sum(v[2] for v in got.values()) / 1e6:.2f}M")
    if report["shortfall"]:
        c = max(report["shortfall"], key=report["shortfall"].get)
        print(f"  a full year of MDH status would leave estimates up to {report['shortfall'][c]:.1f}% short ({c})")


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    try:
        fresh, report = _build(now)
        path = emitted_path(fresh["fy"])
        out = write_emitted(path, fresh, SCHEMA)  # a build that fails its schema raises and writes nothing
    except (hrrp.HrrpError, SchemaError, ValueError) as e:
        print(f"hrrp: not written; {e}", file=sys.stderr)
        return 1
    print_report(report, out["hospitals"])
    rep = out["meta"]["replication"]
    print(f"wrote {path.relative_to(REPO_ROOT)}: {len(out['hospitals'])} hospitals, "
          f"factor replication {rep['exact']} of {rep['total']} exact, built_at {out['built_at']}")
    return 0
