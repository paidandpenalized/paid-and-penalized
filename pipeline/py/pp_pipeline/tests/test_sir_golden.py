"""The hospital-infections file (data/emitted/sir/cy2025/sir.json): a fresh build from the pins equals the committed
file, and the committed file reproduces CMS's own numbers (the anchors: CMS's files, counted). Hospitals are picked by
property, never by name or CCN."""
import functools
import io
import math
import unittest
from unittest import mock

from pp_engine import sir
from pp_engine.contract import format_emitted
from pp_pipeline import emit_hospital, emit_sir
from pp_pipeline.files import read_json, read_manifest, read_pinned_csv, require_current

EMITTED = emit_sir.emitted_path()
CDIFF, CLABSI = sir.MEASURES.index("HAI_6"), sir.MEASURES.index("HAI_1")


@functools.lru_cache(maxsize=None)
def fresh():
    return emit_sir.build("2000-01-01T00:00:00Z")


@functools.lru_cache(maxsize=None)
def committed():
    return read_json(EMITTED)


def year(cy):
    """{ccn: six measure dicts} from the year's two pins, as the engine joins them (the emitter's cached join)."""
    return emit_sir.load_years()[0][cy]


def rows():
    return committed()["hospitals"]


def cells():
    return [c for r in rows() for c in r["m"]]


def with_built_at(doc):
    return {**doc, "built_at": None}


class Golden(unittest.TestCase):
    def test_a_fresh_build_equals_the_committed_file(self):
        self.assertEqual(with_built_at(fresh()), with_built_at(committed()))

    def test_the_committed_file_was_built_from_the_current_pins(self):
        require_current(committed(), read_manifest(), "the hospital-infections file")

    def test_every_infection_pin_is_a_source(self):
        self.assertTrue(set(emit_sir.PINS) <= set(committed()["sources"]))

    def test_the_file_is_under_3_mib(self):
        self.assertLess(len(format_emitted(committed()).encode("utf-8")), 3 * 1024 * 1024)

    def test_its_fy_is_the_calendar_year_of_its_folder(self):
        self.assertEqual(EMITTED.parent.name, f"cy{committed()['fy']}")
        self.assertEqual((committed()["meta"]["cy"], committed()["meta"]["baseline"]), (2025, 2022))


class Hospitals(unittest.TestCase):
    def test_one_row_per_hospital_with_a_cy2025_sir_and_its_cells_equal_the_pins(self):
        pins = year(sir.CY)
        self.assertEqual([r["ccn"] for r in rows()],
                         sorted(c for c, ms in pins.items() if any(m["sir"] is not None for m in ms)))
        for r in rows():
            for cell, pin in zip(r["m"], pins[r["ccn"]]):
                self.assertEqual({k: cell[k] for k in pin}, pin)
        self.assertEqual(committed()["meta"]["ccns"], len(pins))

    def test_cy2024_values_are_the_pins_or_null_never_zero_for_no_result(self):
        pins = year(sir.PRIOR)
        for r in rows():
            prior = pins.get(r["ccn"])
            for i, cell in enumerate(r["m"]):
                want = None if prior is None else {"sir": prior[i]["sir"], "call": prior[i]["call"], "o": prior[i]["o"]}
                self.assertEqual(cell["prior"], want)

    def test_master_facts_come_from_the_master(self):
        master = {h["ccn"]: h for h in read_json(emit_hospital.committed_path())["hospitals"]}
        for r in rows():
            h = master[r["ccn"]]
            self.assertEqual((r["name"], r["city"], r["state"], r["beds"], r["teach"], r["kind"]),
                             (h["name"], h["city"], h["state"], h["beds"], h["teach"], h["kind"]))

    def test_calls_are_cms_own_column(self):
        details = {r["ccn"]: r for r in read_pinned_csv(emit_sir.DETAIL_PINS[sir.CY])}
        for r in rows():
            for i, cell in enumerate(r["m"], 1):
                self.assertEqual(cell["call"], sir.CALLS[details[r["ccn"]][f"hai_{i}_call"]])

    def test_observed_over_predicted_matches_cms_sir_to_its_rounding_in_every_year(self):
        for cy in sir.YEARS:
            for ms in year(cy).values():
                for m in ms:
                    if m["sir"] is not None:
                        self.assertLessEqual(abs(m["o"] / m["p"] - m["sir"]), 0.0005 + 1e-9, (cy, m))

    def test_no_sir_under_one_predicted_infection_and_footnote_13_keeps_the_counts(self):
        under = [c for c in cells() if c["p"] is not None and c["p"] < 1]
        self.assertTrue(under)
        self.assertTrue(all(c["sir"] is None and 13 in c["fn"] for c in under))
        thirteen = [c for c in cells() if 13 in c["fn"]]
        self.assertTrue(all(c["sir"] is None for c in thirteen))
        self.assertTrue(any(c["o"] is not None for c in thirteen))  # counts kept where CMS gives them

    def test_footnote_8_marks_every_numeric_sir_with_no_infections_and_no_lower_limit(self):
        zero = [c for c in cells() if c["sir"] is not None and c["o"] == 0]
        self.assertTrue(zero)
        self.assertTrue(all(8 in c["fn"] and c["lo"] is None for c in zero))
        self.assertEqual([c for c in cells() if 8 in c["fn"]], zero)

    def test_hacrp_contributions_add_up_to_cms_total(self):
        scored = [r["hac"] for r in rows() if r["hac"] and r["hac"]["total"] is not None]
        self.assertTrue(scored)
        for h in scored:
            self.assertLessEqual(abs(math.fsum(c for c in h["c"] if c is not None) - h["total"]), 0.0001 + 6e-6)


class Anchors(unittest.TestCase):
    """CMS's counts, as the research measured them from the same files."""

    def test_hospitals_and_infections_across_the_six_measures(self):
        n = committed()["national"]
        self.assertEqual((n["hospitals"], n["obs"], round(n["pred"])), (2810, 61043, 83373))
        self.assertEqual(n["worseHospitals"], 314)

    def test_the_c_diff_break(self):
        b = committed()["break"][CDIFF]
        self.assertEqual(b["n"], 2637)
        self.assertEqual((round(b["med24"], 2), round(b["med25"], 2)), (0.33, 0.61))
        better = b["grid"][0]
        self.assertEqual((sum(better), better[1], better[2]), (1761, 1060, 45))

    def test_hospitals_with_an_sir_outside_hacrp(self):
        out = committed()["national"]["outsideHacrp"]
        self.assertEqual(sum(out.values()), 348)
        self.assertEqual((out["critical_access"], out["va"], out["dod"]), (225, 76, 14))

    def test_the_hacrp_link(self):
        link = committed()["hacrpLink"]
        self.assertEqual((link["cut"], link["drivers"]["PSI90"]), (718, 168))
        self.assertEqual(sum(link["drivers"].values()) - link["drivers"]["PSI90"], 550)

    def test_national_per_measure(self):
        n = committed()["national"]["measures"]
        self.assertEqual([m["n"] for m in n], [1875, 2015, 1591, 540, 1711, 2698])
        self.assertEqual([m["median"] for m in n], [0.577, 0.574, 0.832, 0.892, 0.671, 0.606])
        c = n[CDIFF]
        self.assertEqual((round(c["better"] / c["n"] * 100), round(c["worse"] / c["n"] * 100)), (26, 4))
        self.assertEqual((c["over1"], round(c["excess"], 1), round(c["within1"] / c["n"] * 100)), (639, 2.0, 19))
        # Over hospitals with a numeric SIR the pooled C. diff SIR is 0.709; pooling every hospital with counts, as
        # the series does, gives CMS-file research's 0.710 (next test).
        self.assertEqual(round(c["pooled"], 3), 0.709)
        self.assertEqual([m["worse"] for m in n], [48, 42, 88, 44, 28, 103])

    def test_the_series(self):
        years = {y["cy"]: y for y in committed()["years"]}
        self.assertEqual(sorted(years), list(sir.YEARS))
        self.assertEqual([years[cy]["baseline"] for cy in sir.YEARS], [2015] * 7 + [2022])
        self.assertEqual([round(years[cy]["m"][CDIFF]["pooled"], 3) for cy in sir.YEARS],
                         [0.804, 0.710, 0.580, 0.498, 0.482, 0.416, 0.372, 0.710])
        self.assertEqual([years[cy]["m"][CDIFF]["n"] for cy in sir.YEARS],
                         [3084, 3080, 3026, 3027, 3012, 2973, 2969, 2698])
        self.assertEqual([years[cy]["m"][CLABSI]["n"] for cy in sir.YEARS],
                         [1995, 1977, 1952, 2147, 2080, 1989, 1949, 1875])
        self.assertEqual((years[2025]["m"][CDIFF]["obs"], round(years[2025]["m"][CDIFF]["pred"])), (27132, 38200))

    def test_states(self):
        states = committed()["states"]
        self.assertEqual(len(states), 56)
        self.assertEqual(sum(m["sir"] is None for s in states for m in s["m"]), 25)
        self.assertTrue(all(5 in m["fn"] for s in states for m in s["m"] if m["sir"] is None))


class Example(unittest.TestCase):
    # Its own copy of the rule, the Virginia step first (web/skip-state.js DEFAULT_SKIP_STATE).
    RULE = (lambda r: r["state"] != "VA",
            lambda r: r["beds"] is not None and 200 <= r["beds"] <= 400,
            lambda r: all(c["sir"] is not None for c in r["m"]),
            lambda r: r["hac"] is not None and r["vbp"] is not None,
            lambda r: {"better", "worse"} <= {c["call"] for c in r["m"]},
            lambda r: 8 <= r["m"][CDIFF]["p"] <= 20,
            lambda r: r["m"][CDIFF]["prior"] is not None and r["m"][CDIFF]["prior"]["call"] == "better"
            and r["m"][CDIFF]["call"] == "same" and r["m"][CDIFF]["sir"] > 1)

    def test_the_example_is_the_lowest_ccn_passing_every_step(self):
        left, steps = rows(), []
        for test in self.RULE:
            left = [r for r in left if test(r)]
            steps.append(len(left))
        self.assertEqual(committed()["example"], {"ccn": min(r["ccn"] for r in left), "steps": steps})


class NamedFailures(unittest.TestCase):
    def test_a_build_that_fails_prints_not_written_and_returns_1(self):
        with mock.patch.object(emit_sir, "build", side_effect=ValueError("no hospital passes the example rule")), \
                mock.patch.object(emit_sir, "write_emitted") as write, \
                mock.patch("sys.stderr", new_callable=io.StringIO) as err:
            self.assertEqual(emit_sir.main(), 1)
        write.assert_not_called()
        self.assertIn("sir: not written: no hospital passes the example rule", err.getvalue())


if __name__ == "__main__":
    unittest.main()
