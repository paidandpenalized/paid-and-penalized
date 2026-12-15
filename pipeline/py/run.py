"""Python entry point: `python3 -I pipeline/py/run.py <command>`.

Isolated mode (-I) keeps the working directory and user site-packages off sys.path; the two package roots are added
here instead, so nothing needs installing. Commands: `test`, `emit` (the hospital master, the Readmissions data,
the dollar estimates, the HCRIS layer, the Medicaid scenarios, the TEAM file, then the hospital-infections file), `backtest` (prints the dollar estimates' back-test
against hospitals' cost reports; see pp_pipeline/backtest_dollars.py), `extract-pos <raw POS csv>`,
`derive-team <raw directory> --retrieved <date> [--repin]` (the TEAM source pins; see pp_pipeline/team/derive.py),
`derive-cjr <workbook> --retrieved <date> --last-modified <date> [--repin]` (CMS's CJR reconciliation results, the TEAM
calculator band's evidence; see pp_pipeline/team/cjr.py), `extract-hai <zip or csv> <pin id>` (see pp_pipeline/hai_extract.py), `extract-hai-detail <zip or csv> <pin id>` (the companion pins: interval, exposure, CMS's call and footnote; see pp_pipeline/hai_detail_extract.py), `extract-hcris <HCRIS zip>` (see
pp_pipeline/hcris_extract.py), `medicaid build` (the Medicaid work-requirement scenarios; see
pp_pipeline/emit_medicaid.py), `medicaid conformance` (the JS port's cases; see pp_pipeline/medicaid/conformance.py),
`hcris <command> ...` (the HCRIS layer: pin, emit, downloads, puf-check, puf-sample, archive-plan; see
pp_pipeline/hcris/cli.py), and two that call the network, run by hand only: `geocode [--changed]`, the U.S. Census Bureau
Geocoder (see pp_pipeline/geocode.py), and
`refresh <site> [--pr]` (`make refresh SITE=<site> [PR=1]`), which fetches the site's CMS files from data.cms.gov, pins
them, rebuilds and checks, and with --pr opens a draft pull request (see pp_pipeline/refresh.py).
"""
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
PACKAGES = {"pp_engine": REPO_ROOT / "engine" / "py", "pp_pipeline": REPO_ROOT / "pipeline" / "py"}  # name -> root
sys.path[:0] = [str(root) for root in PACKAGES.values()]


def run_tests():
    suite = unittest.TestSuite()
    for package, root in PACKAGES.items():
        suite.addTests(unittest.defaultTestLoader.discover(str(root / package / "tests"), top_level_dir=str(root)))
    return 0 if unittest.TextTestRunner(verbosity=1).run(suite).wasSuccessful() else 1


def emit():
    """Run every emitter, so one that reports a failure does not hide the next; the exit code is the worst of them.
    (The dollars read the HACRP file, the HACRP site's emitted file and the committed master, which `emit_hospital`
    writes first; `make emit` runs the HACRP site's emitter before these. The HCRIS layer reads only its own pins; the Medicaid scenarios read
    the layer's, the master's and the dollars' emitted files, so they run after them. The TEAM file reads the master;
    the hospital-infections file reads the master and the HACRP site's file.)"""
    from pp_pipeline import emit_dollars, emit_hospital, emit_hrrp, emit_medicaid, emit_sir, emit_team
    from pp_pipeline.hcris import emit as emit_hcris
    # Each has a main() that returns its exit code. Order matters: Readmissions reads the master's committed file.
    EMITTERS = (emit_hospital, emit_hrrp, emit_dollars, emit_hcris, emit_medicaid, emit_team, emit_sir)
    return max([emitter.main() for emitter in EMITTERS])


def main(argv):
    command, args = (argv[0], argv[1:]) if argv else (None, [])
    if command == "test" and not args:
        return run_tests()
    if command == "emit" and not args:
        return emit()
    if command == "geocode" and args in ([], ["--changed"]):
        from pp_pipeline import geocode
        return geocode.main(only_changed=bool(args))
    if command == "extract-pos" and len(args) == 1:
        from pp_pipeline import pos_extract
        return pos_extract.main(args[0])
    if command == "backtest" and not args:
        from pp_pipeline import backtest_dollars
        return backtest_dollars.main()
    if command == "extract-hcris" and len(args) == 1:
        from pp_pipeline import hcris_extract
        return hcris_extract.main(args[0])
    if command == "hcris" and args:  # `emit` also runs with the other emitters
        from pp_pipeline.hcris import cli
        return cli.main(args)
    if command == "medicaid" and args == ["build"]:  # `emit` also runs with the other emitters
        from pp_pipeline import emit_medicaid
        return emit_medicaid.main()
    if command == "medicaid" and args == ["conformance"]:  # the JS port's shared cases
        from pp_pipeline.medicaid import conformance
        return conformance.main()
    if command == "refresh" and len(args) in (1, 2) and args[1:] in ([], ["--pr"]):
        from pp_pipeline import refresh
        return refresh.main(args[0], pr=len(args) == 2)
    if command == "derive-team" and args:
        from pp_pipeline.team import derive
        return derive.main(args)
    if command == "derive-cjr" and args:
        from pp_pipeline.team import cjr
        return cjr.main(args)
    if command == "extract-hai" and len(args) == 2:
        from pp_pipeline import hai_extract
        return hai_extract.main(args[0], args[1])
    if command == "extract-hai-detail" and len(args) == 2:
        from pp_pipeline import hai_detail_extract
        return hai_detail_extract.main(args[0], args[1])
    print(__doc__.strip(), file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
