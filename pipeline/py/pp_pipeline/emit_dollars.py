"""Build the dollars dataset from the pinned inputs and write data/emitted/dollars/fy<YYYY>/dollars.json.

`python3 -I pipeline/py/run.py emit` (or `make emit`) runs this after the hospital master. A rebuild that changes
nothing keeps the committed built_at, so git stays clean. The `hac_count` check reads the Yes count in the HACRP site's
emitted file, so `make emit`, which runs that site's emitter first, is the way to rebuild after a re-pin (a site
file built from an older pin is refused). A failing check writes nothing and exits 1.

The file holds, for every hospital in the HACRP file, the estimate pp_engine.dollars makes of what Medicare pays it for
the year and how much HRRP, HVBP and the HAC Reduction Program move that (a model, not a bill: see the engine's
docstring and docs/METHODS-LOG.md, `dollars`), then the national sums, the sums over the hospitals the HACRP site
counts in its headline, the checks that hold the sums against what CMS publishes, and `bands`: the likely ranges, from
the back-test of the same estimate on FY2024 against hospitals' cost reports (pp_pipeline.backtest_dollars), whose
checks join the others. Each estimated hospital carries its `stratum`, which names the row of each measure's `strata`
in `bands` that its ranges come from; `all`, a hospital the impact file gives no bed count, has no such row and takes
each measure's `overall` band instead. It lives at the family level because more than one site reads it.
"""
import sys
from datetime import datetime, timezone

from pp_engine import dollars, ipps
from pp_engine.contract import camel, envelope
from pp_pipeline import backtest_dollars
from pp_pipeline import emit_hospital
from pp_pipeline.emit_hospital import HACRP, checked_hacrp_site, read_hacrp, read_hacrp_site
from pp_pipeline.files import EMITTED_DIR, REPO_ROOT, read_json, read_manifest, write_emitted
from pp_pipeline.ipps_pins import FY, HRRP, IMPACT, RATES, VBP, hrrp_factors, priced_rows, rates, vbp_factors, vbp_pool

SCHEMA_VERSION, METHODS_VERSION = 3, 5
SOURCES = (HACRP, IMPACT, RATES, HRRP, VBP, *backtest_dollars.SOURCES)  # the estimate's inputs, then the back-test's
SCHEMA = "dollars.schema.json"

# The last day of the extension of the expanded low-volume-hospital tiers, and of Medicare-dependent hospital status
# (dollars.MDH_END). The Consolidated Appropriations Act, 2026 ran both through December 31, 2026 (CMS's MLN Matters
# MM14415); sections 306 and 307 of Division D of H.R. 1520 (the extensions act signed December 12, 2026) run both
# through March 31, 2027: the expanded tiers' FY2027 portion now "ending on March 31, 2027". The impact file's
# FY2025-extension columns, which the estimate reads, model both in force for the whole year.
# Both fall after FY2026 ends (September 30, 2026), so the year is whole under either.
LOW_VOLUME_END = "2027-03-31"
NTAP = "excluded"  # new-technology add-on payments are in no figure (dollars.py, the ASSUMPTION at the federal payment)

# Hospitals that take adjustment factor 1 because a program file does not list them. Hospitals outside HVBP are common
# and legitimate (too few measures to score, new hospitals), so neither count is an error by itself; each is capped so
# a later file with more is looked at before it ships. Both counts are over estimated hospitals, on the pinned FY2026
# files (2026-10-22): 43 with no row in the HRRP supplemental file (38 of them not cut, 5 cut) and 524 with no row in
# Table 16B; since methods_version 5 (2026-12-15), 526: two of the hospitals priced for the HRRP file alone
# (HAC_UNLISTED_MAX) have no Table 16B row either.
HRRP_UNLISTED_MAX = 43
VBP_UNLISTED_MAX = 526
# Hospitals the HRRP supplemental file or Table 16B lists but the HACRP file does not: they are priced too (methods_version
# 5), with `hacListed` false and no HAC cut. 8 on the pinned FY2026 files (2026-12-15), one of them with no impact-file row.
# Capped like the others, so a later file with more is looked at.
HAC_UNLISTED_MAX = 8


def _names(keys):
    """((row key, JSON key), ...): the camelCase names, worked out once rather than for every row."""
    return tuple((key, camel(key)) for key in keys)


# A row's fields in the JSON, in the order the file lists them; an estimated row also has `parts`, and a row for a
# hospital the HACRP file does not list has `hacListed: false` (no other row carries the key).
BARE_FIELDS = _names(("ccn", "status", "cut", "hrrp_listed", "vbp_listed"))
ESTIMATED_FIELDS = _names(("ccn", "status", "cut", "cases", "bills", "base", "total", "hrrp_factor", "vbp_factor",
                           "hrrp_listed", "vbp_listed", "hrrp", "hvbp", "after", "at_stake", "hac", "net", "stratum"))
PART_FIELDS = _names(dollars.PARTS)


def unlisted_counts(hospital_rows):
    """(estimated hospitals with no HRRP row, estimated hospitals with no Table 16B row), over `hospital_row`s."""
    estimated = [r for r in hospital_rows if r["status"] == "estimated"]
    return (sum(not r["hrrp_listed"] for r in estimated), sum(not r["vbp_listed"] for r in estimated))


def enforce_caps(hospital_rows):
    """Raise unless both `unlisted_counts` are within their caps (HRRP_UNLISTED_MAX, VBP_UNLISTED_MAX)."""
    no_hrrp, no_vbp = unlisted_counts(hospital_rows)
    for count, cap, where in ((no_hrrp, HRRP_UNLISTED_MAX, "the HRRP supplemental file"),
                              (no_vbp, VBP_UNLISTED_MAX, "Table 16B")):
        if count > cap:
            raise ValueError(f"{count} estimated hospitals are not in {where} (at most {cap} on the pinned files): "
                             "look at the new ones before raising the cap")


def hospital_json(row):
    """One hospital's JSON, a camelCase projection of its `hospital_row`: `{ccn, status, cut, hrrpListed, vbpListed}`,
    and for an "estimated" row also its cases, Medicare bills, the two factors it took (1 where the program file does
    not list it), the whole-dollar figures, its `stratum` and `parts`."""
    unlisted = {"hacListed": False} if row.get("hac_listed") is False else {}
    if row["status"] != "estimated":
        return {**{name: row[key] for key, name in BARE_FIELDS}, **unlisted}
    return {**{name: row[key] for key, name in ESTIMATED_FIELDS},
            "parts": {name: row[key] for key, name in PART_FIELDS}, **unlisted}


def totals_json(nat):
    """A `dollars.national` dict, camelCase (its `parts` too)."""
    return {**{camel(k): v for k, v in nat.items()}, "parts": {camel(k): v for k, v in nat["parts"].items()}}


def yes_count(site, manifest):
    """The number of hospitals the HACRP site's emitted file `site` marks Yes, refused unless the file was built from
    the HACRP pin as `manifest` now has it (`require_current`, and the HACRP pin is among its sources). Otherwise the
    count is of an older file than the rows it is held against."""
    return sum(h["paymentReduction"] == "Yes" for h in checked_hacrp_site(site, manifest)["hospitals"])


def site_yes_count(fy):
    """The number of hospitals the HACRP site's emitted file (built from the same pin by the site's own reader) marks
    Yes. The `hac_count` check holds the rows here against it, so the rows are not checked against themselves."""
    return sum(h["paymentReduction"] == "Yes" for h in read_hacrp_site(fy, read_manifest())["hospitals"])


def hac_unlisted_records(records, fy, states):
    """Records, shaped as `read_hacrp`'s, for the hospitals the year's HRRP supplemental file or Table 16B lists and the
    HACRP file does not, sorted by CCN: not cut, not decided, not scored, `hac_listed` False. `states` is {ccn: state},
    from the hospital master. A CCN the master lacks raises; more than HAC_UNLISTED_MAX raises, so new ones are looked
    at. The family estimate prices every hospital in any of the three program files, not only the HACRP file's."""
    listed = {r["ccn"] for r in records}
    extra = sorted((set(hrrp_factors(fy)) | set(vbp_factors(fy))) - listed)
    if len(extra) > HAC_UNLISTED_MAX:
        raise ValueError(f"{len(extra)} hospitals in the HRRP or value-based purchasing file are not in the HACRP file (at "
                         f"most {HAC_UNLISTED_MAX} on the pinned files): look at the new ones before raising the cap")
    missing = [c for c in extra if c not in states]
    if missing:
        raise ValueError(f"not in the hospital master: {missing}; run `make emit`")
    return [{"ccn": c, "state": states[c], "cut": False, "decided": False, "scored": False, "hac_listed": False}
            for c in extra]


def master_states():
    """{ccn: state} from the committed hospital master."""
    return {h["ccn"]: h["state"] for h in read_json(emit_hospital.committed_path())["hospitals"]}


def build_from_pins(built_at):
    hacrp = read_hacrp()
    fy, records = hacrp["fy"], hacrp["records"]
    if fy != FY:
        raise ValueError(f"the HACRP file is for FY{fy}, the rates and impact file for FY{FY}")
    records = records + hac_unlisted_records(records, fy, master_states())
    built = [{**row, "hac_listed": False} if r.get("hac_listed") is False else row
             for row, r in zip(priced_rows(records, fy), records)]
    enforce_caps(built)
    ranges = backtest_dollars.bands_json()
    headline = [row for row, r in zip(built, records) if r["scored"] and r["decided"]]
    national = dollars.national(built)
    table = rates(fy)  # the rates the rows were priced with: the checks read the pool and the targets from them
    checks = dollars.checks(national, hacrp_yes=site_yes_count(fy), rates=table) + backtest_dollars.checks(ranges)
    return {
        **envelope(SCHEMA_VERSION, METHODS_VERSION, SOURCES, read_manifest(), built_at, fy),
        "assumptions": {"ratesFy": FY, "volumeFy": ipps.rates_year(table).volume_fy, "mdhEnd": dollars.MDH_END,
                        "lowVolumeEnd": LOW_VOLUME_END, "ntap": NTAP},
        "national": totals_json(national),
        # CMS's estimate of the year's value-based incentive pool (Table 16B's footnote) beside the same 2% of the base
        # payments modeled here for the hospitals Table 16B lists (`national.vbpBase`): how the modeled base compares.
        "vbpPool": {"cms": vbp_pool(fy), "modeled": round(dollars.VBP_WITHHOLD * national["vbp_base"]),
                    "hospitals": sum(1 for r in built if r["status"] == "estimated" and r["vbp_listed"])},
        "headline": totals_json(dollars.national(headline)),
        "checks": checks,
        "hospitals": [hospital_json(row) for row in built],
        "bands": ranges,
    }


def emitted_path(fy):
    return EMITTED_DIR / "dollars" / f"fy{fy}" / "dollars.json"


def committed_path():
    """Where the dollars for the HACRP file's year live."""
    return emitted_path(read_hacrp()["fy"])


def main():
    """Build, hold the national sums against the checks, and only then write. A failing check writes nothing (the
    committed file stays as it was), lists the failures and returns 1: a file that fails its own checks is not
    published, and nothing downstream reads it half-trusted."""
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    fresh = build_from_pins(now)
    path = emitted_path(fresh["fy"])
    failed = [c for c in fresh["checks"] if not c["pass"]]
    if failed:
        print(f"not written ({path.relative_to(REPO_ROOT)} left as it was); checks failing: "
              + "; ".join(f"{c['id']} {c['value']} outside {c['low']} to {c['high']}" for c in failed), file=sys.stderr)
        return 1
    out = write_emitted(path, fresh, SCHEMA)
    print(f"wrote {path.relative_to(REPO_ROOT)}: {len(out['hospitals'])} hospitals, built_at {out['built_at']}; "
          "checks failing: none")
    return 0
