"""pp_engine.sir on synthetic rows: parsing CMS's cells, the year join, the HACRP and HVBP entries, the HACRP link,
the state file and the example rule. The pinned data's anchors are pp_pipeline/tests/test_sir_golden.py."""
import unittest

from pp_engine import sir

SPELLED = ("3 - Results are based on a shorter time period than required., "
           "13 - Results cannot be calculated for this reporting period.")


def sir_row(ccn, cells, start="2025-01-01", end="2025-12-31"):
    """An SIR extract row; cells: six (sir, observed, predicted) texts."""
    row = {"ccn": ccn, "start": start, "end": end}
    for i, (s, o, p) in enumerate(cells, 1):
        row.update({f"hai_{i}_sir": s, f"hai_{i}_observed": o, f"hai_{i}_predicted": p})
    return row


def detail_row(ccn, cells, start="2025-01-01", end="2025-12-31"):
    """A detail extract row; cells: six (lower, upper, exposure, call, footnote) texts."""
    row = {"ccn": ccn, "start": start, "end": end}
    for i, (lo, hi, e, c, f) in enumerate(cells, 1):
        row.update({f"hai_{i}_lower": lo, f"hai_{i}_upper": hi, f"hai_{i}_exposure": e, f"hai_{i}_call": c,
                    f"hai_{i}_footnote": f})
    return row


NA = "Not Available"
SAME = "No Different than National Benchmark"
SCORED = ("0.500", "2", "4.000")
SCORED_DETAIL = ("0.084", "1.652", "1000", SAME, "")
NONE = (NA, NA, NA)
NONE_DETAIL = (NA, NA, NA, NA, "5")


class Cells(unittest.TestCase):
    def test_no_value_texts_are_none_and_anything_else_unnumeric_is_refused(self):
        for text in ("Not Available", "--", "N/A", ""):
            self.assertIsNone(sir.number(text, "x"))
        self.assertEqual(sir.number("0.840", "x"), 0.84)
        with self.assertRaises(ValueError):
            sir.number("1.2x", "x")
        with self.assertRaises(ValueError):
            sir.whole("2.5", "x")

    def test_calls_are_cms_texts_mapped_and_an_unknown_text_is_refused(self):
        self.assertEqual([sir.call(t, "x") for t in sir.CALLS], ["better", "same", "worse", None])
        self.assertIsNone(sir.call("", "x"))  # a measure the hospital has no row for
        with self.assertRaises(ValueError):
            sir.call("Better than national", "x")

    def test_footnotes_are_codes_from_numbers_or_cy2017_spelled_out_text(self):
        self.assertEqual(sir.footnote_codes("", "x"), [])
        self.assertEqual(sir.footnote_codes("13", "x"), [13])
        self.assertEqual(sir.footnote_codes("3, 13, 29", "x"), [3, 13, 29])
        self.assertEqual(sir.footnote_codes(SPELLED, "x"), [3, 13])
        with self.assertRaises(ValueError):
            sir.footnote_codes("see note", "x")


class YearJoin(unittest.TestCase):
    def test_a_numeric_sir_with_observed_zero_gains_footnote_8(self):
        cells = [("0.000", "0", "2.500"), *[SCORED] * 5]
        details = [(NA, "1.198", "800", SAME, ""), *[SCORED_DETAIL] * 5]
        out, span = sir.year_measures([sir_row("990001", cells)], [detail_row("990001", details)], 2025)
        self.assertEqual(span, ("2025-01-01", "2025-12-31"))
        self.assertEqual(out["990001"][0], {"o": 0, "p": 2.5, "sir": 0, "lo": None, "hi": 1.198, "exp": 800,
                                            "call": "same", "fn": [8]})
        self.assertEqual(out["990001"][1]["fn"], [])

    def test_a_measure_without_an_sir_keeps_its_counts_and_footnote(self):
        cells = [(NA, "1", "0.840"), *[SCORED] * 5]
        details = [(NA, NA, "90", NA, "13"), *[SCORED_DETAIL] * 5]
        cell = sir.year_measures([sir_row("990001", cells)], [detail_row("990001", details)], 2025)[0]["990001"][0]
        self.assertEqual((cell["sir"], cell["o"], cell["p"], cell["exp"], cell["call"], cell["fn"]),
                         (None, 1, 0.84, 90, None, [13]))

    def test_a_measure_the_hospital_has_no_rows_for_is_all_null(self):
        cells = [("", "", ""), *[SCORED] * 5]
        details = [("", "", "", "", ""), *[SCORED_DETAIL] * 5]
        cell = sir.year_measures([sir_row("990001", cells)], [detail_row("990001", details)], 2025)[0]["990001"][0]
        self.assertEqual(cell, {"o": None, "p": None, "sir": None, "lo": None, "hi": None, "exp": None, "call": None,
                                "fn": []})

    def test_a_pool_with_nothing_in_its_denominator_is_null(self):
        self.assertIsNone(sir.ratio(0, 0))
        self.assertEqual(sir.ratio(1, 4, 1000), 250)
        years = {cy: {"990001": [{"o": None, "p": None, "exp": None, "sir": None}] * 6} for cy in sir.YEARS}
        self.assertEqual(sir.series(years)[0]["m"][0], {"n": 0, "obs": 0, "pred": 0, "exp": 0, "pooled": None,
                                                        "rate": None})

    def test_an_sir_without_a_call_or_a_mismatched_pair_of_extracts_is_refused(self):
        rows = [sir_row("990001", [SCORED] * 6)]
        no_call = detail_row("990001", [("0.1", "1.6", "1000", NA, "")] + [SCORED_DETAIL] * 5)
        with self.assertRaises(ValueError):
            sir.year_measures(rows, [no_call], 2025)
        with self.assertRaises(ValueError):
            sir.year_measures(rows, [detail_row("990002", [SCORED_DETAIL] * 6)], 2025)
        with self.assertRaises(ValueError):
            sir.year_measures([sir_row("990001", [SCORED] * 6, start="2024-01-01")],
                              [detail_row("990001", [SCORED_DETAIL] * 6, start="2024-01-01")], 2025)


def hacrp(ccn, z, total, decision="No"):
    return {"ccn": ccn, "total": total, "paymentReduction": decision,
            "measures": {m: {"z": v} for m, v in zip(sir.HACRP_MEASURES, z)}}


class Hacrp(unittest.TestCase):
    def test_contributions_are_z_over_the_measures_scored_and_must_reproduce_the_total(self):
        entry = sir.hacrp_entry(hacrp("990001", [0.3, None, -0.1, 0.4, None, 0.2], 0.2, "Yes"))
        self.assertEqual(entry, {"c": [0.075, None, -0.025, 0.1, None, 0.05], "total": 0.2, "cut": "yes"})
        self.assertEqual(sir.hacrp_entry(hacrp("990001", [0.3] * 6, 0.30009))["cut"], "no")  # within rounding
        with self.assertRaises(ValueError):
            sir.hacrp_entry(hacrp("990001", [0.3] * 6, 0.3002))

    def test_a_total_with_no_z_score_is_refused(self):
        with self.assertRaises(ValueError):
            sir.hacrp_entry(hacrp("990001", [None] * 6, 0.1))

    def test_no_total_gives_no_contributions_and_na_is_not_applicable(self):
        self.assertEqual(sir.hacrp_entry(hacrp("990001", [0.3] * 6, None, "N/A")),
                         {"c": [None] * 6, "total": None, "cut": "na"})
        with self.assertRaises(ValueError):
            sir.hacrp_entry(hacrp("990001", [0.3] * 6, 0.3, "Maybe"))

    def test_the_link_counts_cut_hospitals_by_largest_z_ties_to_the_first(self):
        rows = [hacrp("990001", [0.5, 0.5, 0, 0, 0, 0], 1, "Yes"), hacrp("990002", [None, 0.1, 0.9, 0, 0, 0], 1, "Yes"),
                hacrp("990003", [2, 0, 0, 0, 0, 0], 1, "No"), hacrp("990004", [2, 0, 0, 0, 0, 0], None, "Yes")]
        self.assertEqual(sir.hacrp_link(rows), {"cut": 2, "drivers": {"PSI90": 1, "CLABSI": 0, "CAUTI": 1, "SSI": 0,
                                                                     "CDI": 0, "MRSA": 0}})


def hvbp(scores, sep1, fy="2026"):
    return {"Facility ID": "990001", "Fiscal Year": fy, **dict(zip(sir.HVBP_INFECTION, scores)), sir.HVBP_SEP1: sep1}


class Hvbp(unittest.TestCase):
    def test_points_sum_and_the_scored_measure_count_include_sep1(self):
        entry = sir.hvbp_entry(hvbp(["5 out of 10", NA, "0 out of 10", NA, "10 out of 10"], "4 out of 10"))
        self.assertEqual(entry, {"s": [5, None, 0, None, 10], "sum": 15, "sep1": 4, "n": 4})
        self.assertEqual(sir.hvbp_entry(hvbp([NA] * 5, NA)), {"s": [None] * 5, "sum": None, "sep1": None, "n": 0})

    def test_another_year_or_text_is_refused(self):
        with self.assertRaises(ValueError):
            sir.hvbp_entry(hvbp([NA] * 5, NA, fy="2025"))
        with self.assertRaises(ValueError):
            sir.hvbp_entry(hvbp(["11 out of 10", *[NA] * 4], NA))


def state_rows(st, skip=None):
    out = []
    for i in range(1, 7):
        for kind, score in (("CILOWER", "0.5"), ("CIUPPER", "1.5"), ("SIR", "1.0")):
            if (i, kind) != skip:
                out.append({"State": st, "Measure ID": f"HAI_{i}_{kind}", "Score": score, "Footnote": "",
                            "Start Date": "01/01/2025", "End Date": "12/31/2025"})
    return out


class States(unittest.TestCase):
    def test_each_state_has_six_measures_and_a_missing_row_is_refused(self):
        out = sir.states(state_rows("ZZ") + state_rows("YY"), "2025-01-01", "2025-12-31")
        self.assertEqual([s["st"] for s in out], ["YY", "ZZ"])
        self.assertEqual(out[0]["m"][5], {"sir": 1.0, "lo": 0.5, "hi": 1.5, "fn": []})
        with self.assertRaises(ValueError):
            sir.states(state_rows("ZZ", skip=(3, "SIR")), "2025-01-01", "2025-12-31")
        with self.assertRaises(ValueError):
            sir.states(state_rows("ZZ"), "2024-01-01", "2024-12-31")

    def test_a_date_that_does_not_exist_is_refused(self):
        self.assertEqual(sir.us("02/28/2025"), "2025-02-28")
        for bad in ("13/45/2025", "02/30/2025", "2025-01-01"):
            with self.assertRaises(ValueError):
                sir.us(bad)


def example_row(ccn, state="TX", beds=300, cdiff_p=10.0, call24="better", call="same", cdiff_sir=1.2):
    m = [{"sir": 0.5, "p": 5.0, "call": c, "prior": {"call": "same"}} for c in ("better", "worse", "same", "same", "same")]
    m.append({"sir": cdiff_sir, "p": cdiff_p, "call": call, "prior": call24 and {"call": call24}})
    return {"ccn": ccn, "state": state, "beds": beds, "m": m, "hac": {}, "vbp": {}}


class Example(unittest.TestCase):
    def test_the_lowest_passing_ccn_and_the_count_after_each_step(self):
        rows = [example_row("990003"), example_row("990002"), example_row("990001", beds=401),
                example_row("990004", cdiff_p=7.9), example_row("990005", cdiff_sir=1.0),
                example_row("990006", call24=None),  # no CY2024 row
                example_row("990000", state=sir.SKIP_STATE)]  # passes every other step
        self.assertEqual(sir.example(rows), {"ccn": "990002", "steps": [6, 5, 5, 5, 5, 4, 2]})

    def test_no_hospital_passing_stops_the_build(self):
        with self.assertRaises(ValueError):
            sir.example([example_row("990001", call24="same")])


if __name__ == "__main__":
    unittest.main()
