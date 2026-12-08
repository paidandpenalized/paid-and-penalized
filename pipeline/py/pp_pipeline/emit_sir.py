"""Build the hospital-infections file, data/emitted/sir/cy2025/sir.json, from Care Compare's infection pins (the SIR
extracts `hai-cy<YYYY>` and their companions `hai-detail-cy<YYYY>`, CY2017 to CY2025 but CY2020), CMS's CY2025 state
file (`hai-state-cy2025`), the HVBP FY2026 Safety file (`hvbp-safety-fy2026`), the emitted hospital master and the
HACRP site's emitted FY2026 file.

    python3 -I pipeline/py/run.py emit        (runs every emitter; this one after the master)

The method is pp_engine.sir; this module reads the inputs and lays the result out. The data are by calendar year, so
the file sits in a cy<YYYY> folder and its `fy` is the calendar year, 2025. A re-pin of an input to the
hospital master or the HACRP file makes this file stale (`require_current`). The program years joined (HACRP and
HVBP FY2026, `sir.HACRP_FY` and `sir.HVBP_FY`) are fixed: a refresh of either to a new year needs them moved.
"""
import functools
import sys
from datetime import datetime, timezone

from pp_engine import sir
from pp_engine.contract import envelope
from pp_pipeline import emit_hospital
from pp_pipeline.files import (EMITTED_DIR, REPO_ROOT, manifest_entry, read_json, read_manifest, read_pinned_csv,
                               require_current, write_emitted)

SCHEMA_VERSION, METHODS_VERSION = 1, 1
SCHEMA = "sir.schema.json"
SIR_PINS = {cy: f"hai-cy{cy}" for cy in sir.YEARS}
DETAIL_PINS = {cy: f"hai-detail-cy{cy}" for cy in sir.YEARS}
STATE, HVBP = "hai-state-cy2025", "hvbp-safety-fy2026"
PINS = (*SIR_PINS.values(), *DETAIL_PINS.values(), STATE, HVBP)


@functools.lru_cache(maxsize=None)
def load_years():
    """({cy: {ccn: six measure dicts}}, CY2025's (start, end)): every year's two pins joined (sir.year_measures), read
    once per process and shared (callers must not modify it)."""
    joined = {cy: sir.year_measures(read_pinned_csv(SIR_PINS[cy]), read_pinned_csv(DETAIL_PINS[cy]), cy)
              for cy in sir.YEARS}
    return {cy: cells for cy, (cells, _) in joined.items()}, joined[sir.CY][1]


def meta(manifest, start, end, ccns):
    """The year, its baseline and measure period, CMS's dates for the CY2025 file, the prior year, the number of
    hospitals in CMS's file, the program years joined, and the methods version."""
    entry = manifest_entry(SIR_PINS[sir.CY], manifest)
    return {"cy": sir.CY, "baseline": sir.BASELINE, "start": start, "end": end, "released": entry["pdcReleased"],
            "modified": entry["pdcModified"], "prior": {"cy": sir.PRIOR, "baseline": sir.PRIOR_BASELINE},
            "ccns": ccns, "hacrpFy": sir.HACRP_FY, "hvbpFy": sir.HVBP_FY, "methods_version": METHODS_VERSION}


def build(built_at):
    manifest = read_manifest()
    master_file = read_json(emit_hospital.committed_path())
    require_current(master_file, manifest, "the hospital master")
    hacrp_file = emit_hospital.read_hacrp_site(sir.HACRP_FY, manifest)
    years, (start, end) = load_years()
    master = {h["ccn"]: h for h in master_file["hospitals"]}
    body = sir.build(years, start, end, master, hacrp_file["hospitals"], read_pinned_csv(HVBP),
                     read_pinned_csv(STATE))
    sources = list(dict.fromkeys([*PINS, *master_file["sources"], *hacrp_file["sources"]]))
    return {**envelope(SCHEMA_VERSION, METHODS_VERSION, sources, manifest, built_at, sir.CY),
            "meta": meta(manifest, start, end, len(years[sir.CY])), **body}


def emitted_path():
    return EMITTED_DIR / "sir" / f"cy{sir.CY}" / "sir.json"


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    path = emitted_path()
    try:
        out = write_emitted(path, build(now), SCHEMA)
    except (ValueError, KeyError, OSError) as err:
        print(f"sir: not written: {err}", file=sys.stderr)
        return 1
    n = out["national"]
    print(f"wrote {path.relative_to(REPO_ROOT)}: {n['hospitals']} hospitals with a CY{sir.CY} SIR of "
          f"{out['meta']['ccns']} in CMS's file, example {out['example']['ccn']} (steps {out['example']['steps']}), "
          f"{path.stat().st_size} bytes, built_at {out['built_at']}")
    return 0
