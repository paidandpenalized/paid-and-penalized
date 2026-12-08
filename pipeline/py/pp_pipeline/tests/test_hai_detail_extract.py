"""The HAI detail extracts: the interval, exposure, comparison and footnote the SIR extract leaves out, plus the CY2025
state file and the HVBP Safety file pinned beside them."""
import csv
import functools
import hashlib
import io
import os
import re
import unittest
import zipfile
from pathlib import Path

from pp_pipeline.files import PINNED_DIR, read_manifest, read_pinned_bytes, read_pinned_csv
from pp_pipeline.hai_detail_extract import (CALLS, COLUMNS, FIELDS, MEASURES, PIN_ID_PATTERN, derive, extract,
                                            lost_footnotes)
from pp_pipeline import hai_extract

HEADER_NEW = ["Facility ID", "Facility Name", "Address", "City/Town", "State", "ZIP Code", "County/Parish",
              "Telephone Number", "Measure ID", "Measure Name", "Compared to National", "Score", "Footnote",
              "Start Date", "End Date"]
HEADER_2017 = ["Provider ID", "Hospital Name", "Address", "City", "State", "ZIP Code", "County Name", "Phone Number",
               "Measure Name", "Measure ID", "Compared to National", "Score", "Footnote", "Measure Start Date",
               "Measure End Date"]
BETTER, SAME = "Better than the National Benchmark", "No Different than National Benchmark"
HAI_CY_SHA256 = {  # the SIR extracts' pins, held here so the companion work cannot change them unseen
    "hai-cy2017": "e809ce51e104793aeef3a0ce2490908b98004c3fb32d76ae5feb20fdcd31957f",
    "hai-cy2018": "149eeee894c04645c40f167762c6977b476e33c96db899032a28a2237bc1a6a8",
    "hai-cy2019": "7c1d42343b4401c7218c568695fb62e185e695ec18c611639ce3e5cc58e735b2",
    "hai-cy2021": "12fcfaf5331d6d0cc145a0ca9bd93327ca500bb36585a2daa4f569d2b1e57c4a",
    "hai-cy2022": "5aa2f9e8ceac22113e149a577bd094773761a9c0b6d6b2d9e5335edf99e71d9b",
    "hai-cy2023": "ce05c248f8823d8bf4fa367ed820ff69c8c304a8129f88ac32913e8334c2ea25",
    "hai-cy2024": "4c6847c44370bca2e70c85a7edf456ad8086e36d64dc0466b6d5bbe55d78e0e6",
    "hai-cy2025": "2e9531b294715885935c6c0b55d0c6884fef8e7bce9646a7dd669f1885a948ae",
}


def raw(rows, header=HEADER_NEW, start="01/01/2024", end="12/31/2024", eol="\r\n"):
    """Synthetic raw text: header plus rows given as (ccn, measure id, score, call, footnote)."""
    out = io.StringIO()
    w = csv.writer(out, lineterminator=eol, quoting=csv.QUOTE_ALL)
    w.writerow(header)
    for ccn, measure, score, call, footnote in rows:
        cells = {"Facility ID": ccn, "Provider ID": ccn, "Measure ID": measure, "Score": score,
                 "Compared to National": call, "Footnote": footnote, "Facility Name": "INVENTED HOSPITAL",
                 "Start Date": start, "Measure Start Date": start, "End Date": end, "Measure End Date": end,
                 "Measure Name": "invented"}
        w.writerow([cells.get(h, "x") for h in header])
    return out.getvalue()


def parsed(text):
    return list(csv.reader(io.StringIO(text)))


def measure_rows(ccn, k=1, sep="_", call=SAME, **scores):
    """The six row types of one measure; `scores` override the defaults (a plain interval, 100 days). With sep="-",
    the 2017 file's spellings."""
    values = {"SIR": "0.900", "NUMERATOR": "3", "ELIGCASES": "3.300", "CILOWER": "0.200", "CIUPPER": "2.100",
              "DOPC": "100"} | scores
    spelled = {"CILOWER": "CI-LOWER", "CIUPPER": "CI-UPPER", "DOPC": "DOPC-DAYS"} if sep == "-" else {}
    return [(ccn, f"HAI{sep}{k}{sep}{spelled.get(kind, kind)}", score, call, "") for kind, score in values.items()]


def with_footnotes(rows, **footnotes):
    """The rows with the footnote given for a row type (a measure ID suffix) replacing the blank."""
    return [(c, m, s, call, footnotes.get(re.sub(r"^HAI[_-]\d[_-]", "", m).replace("-", "").replace("_", "")
                                          .replace("DAYS", ""), f)) for c, m, s, call, f in rows]


def one(text):
    return dict(zip(COLUMNS, parsed(text)[1]))


class Extract(unittest.TestCase):
    def test_columns_are_ccn_period_then_five_fields_per_measure(self):
        self.assertEqual(FIELDS, ("lower", "upper", "exposure", "call", "footnote"))
        self.assertEqual(len(COLUMNS), 3 + 5 * len(MEASURES))
        self.assertEqual(COLUMNS[:8], ("ccn", "start", "end", "hai_1_lower", "hai_1_upper", "hai_1_exposure",
                                       "hai_1_call", "hai_1_footnote"))
        self.assertEqual(COLUMNS[-5:], ("hai_6_lower", "hai_6_upper", "hai_6_exposure", "hai_6_call",
                                        "hai_6_footnote"))

    def test_maps_the_interval_exposure_and_call_sorts_by_ccn_and_writes_iso_dates(self):
        rows = measure_rows("990002", k=1) + measure_rows("00001F", k=1, call=BETTER) + measure_rows("990002", k=4)
        text = extract(raw(rows))
        table = parsed(text)
        self.assertEqual(table[0], list(COLUMNS))
        self.assertEqual([r[0] for r in table[1:]], ["00001F", "990002"])  # leading zeros kept; sorted as text
        first, second = (dict(zip(COLUMNS, r)) for r in table[1:])
        self.assertEqual((first["start"], first["end"]), ("2024-01-01", "2024-12-31"))
        self.assertEqual((first["hai_1_lower"], first["hai_1_upper"], first["hai_1_exposure"], first["hai_1_call"]),
                         ("0.200", "2.100", "100", BETTER))
        self.assertEqual((second["hai_4_lower"], second["hai_4_upper"], second["hai_4_exposure"],
                          second["hai_4_call"]), ("0.200", "2.100", "100", SAME))
        self.assertTrue(text.endswith("\n") and "\r" not in text)

    def test_text_is_kept_verbatim(self):
        for limit in ("--", "N/A", "Not Available", "0.000"):
            with self.subTest(limit):
                row = one(extract(raw(measure_rows("990001", CILOWER=limit, DOPC="Not Available"))))
                self.assertEqual((row["hai_1_lower"], row["hai_1_exposure"]), (limit, "Not Available"))

    def test_absent_measure_is_blank(self):
        row = one(extract(raw(measure_rows("990001", k=3))))
        self.assertEqual(row["hai_3_upper"], "2.100")
        self.assertEqual([row[c] for c in COLUMNS[3:] if not c.startswith("hai_3_")], [""] * (len(COLUMNS) - 8))

    def test_2017_names_give_the_same_extract(self):
        new = extract(raw(measure_rows("990001") + measure_rows("990002", k=6)))
        old = extract(raw(measure_rows("990001", sep="-") + measure_rows("990002", k=6, sep="-"), header=HEADER_2017,
                          eol="\n"))
        self.assertEqual(old, new)

    def test_header_case_and_spacing_do_not_matter(self):
        plain = raw(measure_rows("990001"))
        shouted = plain.replace('"Facility ID"', '" facility   id "', 1).replace('"Footnote"', '"FOOTNOTE"', 1)
        self.assertNotEqual(shouted, plain)
        self.assertEqual(extract(shouted), extract(plain))

    def test_period_must_match_the_requested_year(self):
        text = raw(measure_rows("990001"))
        self.assertTrue(extract(text, year=2024))
        with self.assertRaisesRegex(ValueError, "not calendar year 2023"):
            extract(text, year=2023)


class Footnotes(unittest.TestCase):
    def test_the_sir_rows_footnote_is_kept(self):
        rows = with_footnotes(measure_rows("990001", SIR="Not Available"), SIR="13", CILOWER="13", NUMERATOR="5")
        self.assertEqual(one(extract(raw(rows)))["hai_1_footnote"], "13")

    def test_the_2017_spelled_out_text_is_kept_as_written(self):
        text = "3 - Results are based on a shorter time period than required., 13 - Results cannot be calculated."
        rows = with_footnotes(measure_rows("990001", sep="-"), SIR=text)
        self.assertEqual(one(extract(raw(rows, header=HEADER_2017, eol="\n")))["hai_1_footnote"], text)

    def test_what_keeping_the_sir_rows_drops_is_reported(self):
        rows = with_footnotes(measure_rows("990001"), SIR="13", CILOWER="8, 13", NUMERATOR="3, 13", DOPC="")
        self.assertEqual(dict(lost_footnotes(raw(rows))), {("lower", (8,)): 1, ("observed", (3,)): 1})
        self.assertEqual(dict(lost_footnotes(raw(measure_rows("990001")))), {})

    def test_the_2017_spelling_is_read_by_number(self):
        rows = with_footnotes(measure_rows("990001", sep="-"), SIR="13 - Results cannot be calculated.",
                              CILOWER="8 - The lower limit cannot be calculated., 13 - Results cannot be calculated.")
        self.assertEqual(dict(lost_footnotes(raw(rows, header=HEADER_2017, eol="\n"))), {("lower", (8,)): 1})

    def test_a_measure_with_rows_but_no_sir_row_raises(self):
        rows = [r for r in measure_rows("990001") if not r[1].endswith("_SIR")]
        with self.assertRaisesRegex(ValueError, "990001 measure 1 has rows but no SIR row"):
            extract(raw(rows))

    def test_an_unexpected_footnote_raises(self):
        for footnote in ("see note", "13;5", "13,5", " 13"):
            with self.subTest(footnote):
                with self.assertRaisesRegex(ValueError, "unexpected footnote"):
                    extract(raw(with_footnotes(measure_rows("990001"), SIR=footnote)))


class Call(unittest.TestCase):
    def test_a_call_that_differs_between_a_measures_rows_raises(self):
        for kind in ("SIR", "NUMERATOR", "CILOWER", "DOPC"):
            with self.subTest(kind):
                rows = [(c, m, s, BETTER if m.endswith(kind) else call, f) for c, m, s, call, f in measure_rows("990001")]
                with self.assertRaisesRegex(ValueError, "990001 measure 1 has different comparisons"):
                    extract(raw(rows))

    def test_different_calls_on_different_measures_are_fine(self):
        text = extract(raw(measure_rows("990001", k=1) + measure_rows("990001", k=2, call=BETTER)))
        row = one(text)
        self.assertEqual((row["hai_1_call"], row["hai_2_call"]), (SAME, BETTER))

    def test_an_unexpected_call_raises(self):
        for call in ("Worse", "", "worse than the national benchmark"):
            with self.subTest(call):
                with self.assertRaisesRegex(ValueError, "unexpected comparison"):
                    extract(raw(measure_rows("990001", call=call)))
        self.assertIn("Not Available", CALLS)


class Refusals(unittest.TestCase):
    def test_an_unknown_header_variant_raises(self):
        for old, new, role in (("Compared to National", "Comparison", "call"), ("Footnote", "Footnotes", "footnote"),
                               ("Facility ID", "CCN", "ccn"), ("Score", "Value", "score"),
                               ("Start Date", "Period Start", "start")):
            with self.subTest(old):
                header = [new if h == old else h for h in HEADER_NEW]
                with self.assertRaisesRegex(ValueError, f"no {role} column"):
                    extract(raw([], header=header))

    def test_ambiguous_header_raises(self):
        with self.assertRaisesRegex(ValueError, "more than one call column"):
            extract(raw([], header=[*HEADER_NEW, "Compared to National"]))
        with self.assertRaisesRegex(ValueError, "more than one footnote column"):
            extract(raw([], header=[*HEADER_NEW, "Footnote"]))

    def test_an_unknown_measure_id_raises(self):
        for measure in ("HAI_7_SIR", "HAI_1_SIRX", "HAI_1_CI", "COMP_HIP_KNEE", "", "HAI_1a_SIR", "HAI_0_DOPC"):
            with self.subTest(measure):
                with self.assertRaisesRegex(ValueError, "unexpected measure ID"):
                    extract(raw([("990001", measure, "1.000", SAME, "")]))

    def test_every_id_the_shared_reader_knows_is_accepted(self):
        for measure in sorted(hai_extract.MEASURE_IDS):
            with self.subTest(measure):
                rows = [("990001", f"HAI_{measure[4]}_SIR", "1.000", SAME, ""), ("990001", measure, "1", SAME, "")]
                extract(raw(rows[:1] if measure.endswith("_SIR") else rows))

    def test_unexpected_score_text_raises(self):
        for kind in ("CILOWER", "CIUPPER", "DOPC", "SIR"):
            for score in ("Too Few to Report", "", "1,000", "-0.5", " 1.000", "1e3"):
                with self.subTest(kind=kind, score=score):
                    with self.assertRaisesRegex(ValueError, "unexpected score"):
                        extract(raw(measure_rows("990001", **{kind: score})))

    def test_only_the_limits_may_read_dash_or_na(self):
        extract(raw(measure_rows("990001", CILOWER="--", CIUPPER="N/A")))
        for kind in ("DOPC", "SIR", "NUMERATOR"):
            with self.subTest(kind):
                with self.assertRaisesRegex(ValueError, "unexpected score"):
                    extract(raw(measure_rows("990001", **{kind: "--"})))

    def test_duplicate_row_raises_whatever_its_spelling(self):
        rows = measure_rows("990001")
        with self.assertRaisesRegex(ValueError, "more than one HAI_1_SIR"):
            extract(raw(rows + [rows[0]]))
        with self.assertRaisesRegex(ValueError, "more than one HAI_1_CI_LOWER"):
            extract(raw(rows + [("990001", "HAI_1_CI_LOWER", "0.200", SAME, "")]))
        with self.assertRaisesRegex(ValueError, "more than one HAI_1_DOPC_DAYS"):
            extract(raw(rows + [("990001", "HAI-1-DOPC-DAYS", "100", SAME, "")]))

    def test_dates_that_differ_within_a_file_raise(self):
        second = raw(measure_rows("990002"), end="12/30/2024").split("\r\n", 1)[1]
        with self.assertRaisesRegex(ValueError, "more than one measure period"):
            extract(raw(measure_rows("990001")) + second)

    def test_bad_dates_malformed_ccns_and_ragged_rows_raise(self):
        with self.assertRaisesRegex(ValueError, "date"):
            extract(raw(measure_rows("990001"), start="13/01/2024"))
        with self.assertRaisesRegex(ValueError, "malformed CCN"):
            extract(raw(measure_rows("99001")))
        with self.assertRaisesRegex(ValueError, "line 8 has 2 cells"):
            extract(raw(measure_rows("990001")) + '"990002","INVENTED"\r\n')

    def test_empty_and_header_only_raise(self):
        with self.assertRaisesRegex(ValueError, "empty"):
            extract("")
        with self.assertRaisesRegex(ValueError, "no data rows"):
            extract(raw([]))


class Derive(unittest.TestCase):
    MEMBER = "folder/Healthcare_Associated_Infections-Hospital.csv"

    def zipped(self, text):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr(self.MEMBER, text.encode("cp1252"))
        return buf.getvalue()

    def source(self, data, **changes):
        return {"file": "invented.zip", "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
                "member": self.MEMBER, **changes}

    def test_derives_the_member_and_checks_the_year(self):
        text = raw(measure_rows("990001"))
        data = self.zipped(text)
        self.assertEqual(derive(data, self.source(data), 2024), (extract(text, 2024).encode("utf-8"), "ascii"))
        with self.assertRaisesRegex(ValueError, "not calendar year 2021"):
            derive(data, self.source(data), 2021)

    def test_refuses_a_zip_that_is_not_the_one_named(self):
        data = self.zipped(raw(measure_rows("990001")))
        with self.assertRaisesRegex(ValueError, "not the file the manifest names"):
            derive(data, self.source(data, sha256="0" * 64), 2024)

    def test_a_source_without_a_member_is_the_csv_itself(self):
        text = raw(measure_rows("990001"))
        data = text.encode("ascii")
        source = {k: v for k, v in self.source(data).items() if k != "member"}
        self.assertEqual(derive(data, source, 2024), (extract(text, 2024).encode("utf-8"), "ascii"))

    def test_a_recorded_member_hash_is_checked(self):
        text = raw(measure_rows("990001"))
        data = self.zipped(text)
        member = text.encode("cp1252")
        good = {"memberBytes": len(member), "memberSha256": hashlib.sha256(member).hexdigest()}
        self.assertEqual(derive(data, self.source(data, **good), 2024)[0], extract(text, 2024).encode("utf-8"))
        with self.assertRaisesRegex(ValueError, "not the file the manifest names"):
            derive(data, self.source(data, **{**good, "memberSha256": "0" * 64}), 2024)


@functools.lru_cache(maxsize=None)
def manifest():
    return read_manifest()


@functools.lru_cache(maxsize=None)
def pinned_rows(pin_id):
    """A pin's rows as lists of cells, header first (read once per run)."""
    return parsed(read_pinned_bytes(pin_id).decode("utf-8"))


def by_id(pin_id):
    return next(e for e in manifest() if e["id"] == pin_id)


def detail_entries():
    return [e for e in manifest() if PIN_ID_PATTERN.fullmatch(e["id"])]


class Committed(unittest.TestCase):
    def test_the_sir_extracts_pins_are_unchanged(self):
        for pin_id, sha in HAI_CY_SHA256.items():
            with self.subTest(pin_id):
                self.assertEqual(by_id(pin_id)["sha256"], sha)
                read_pinned_bytes(pin_id)  # raises unless the file is the entry's bytes

    def test_there_is_one_companion_per_sir_extract(self):
        self.assertEqual([e["id"] for e in detail_entries()], [i.replace("hai-cy", "hai-detail-cy") for i in HAI_CY_SHA256])

    def test_manifest_entries_are_well_formed_and_come_from_the_sir_extracts_member(self):
        for entry in detail_entries():
            year = PIN_ID_PATTERN.fullmatch(entry["id"]).group(1)
            sibling = by_id(f"hai-cy{year}")
            with self.subTest(entry["id"]):
                self.assertEqual(entry["path"], f"{entry['id']}/hai_detail_cy{year}.csv")
                self.assertEqual(entry["derivedBy"], "pipeline/py/pp_pipeline/hai_detail_extract.py")
                self.assertEqual(entry["derivedFrom"], sibling["derivedFrom"])
                self.assertEqual(entry["landingPage"], sibling["landingPage"])
                self.assertEqual(entry["retrieved"], "2026-12-07")
                self.assertLess(entry["bytes"], 10 * 1024 * 1024)
                self.assertRegex(entry["sha256"], r"[0-9a-f]{64}")
                self.assertEqual(sorted(entry), sorted(sibling))  # read by the hospital-infections file: not staged

    def test_extract_shape_values_and_agreement_with_the_sir_extract(self):
        for entry in detail_entries():
            year = PIN_ID_PATTERN.fullmatch(entry["id"]).group(1)
            with self.subTest(entry["id"]):
                text = read_pinned_bytes(entry["id"]).decode("utf-8")
                self.assertNotIn("\r", text)
                rows = parsed(text)
                self.assertEqual(rows[0], list(COLUMNS))
                self.assertTrue(all(len(r) == len(COLUMNS) for r in rows))
                sir_rows = pinned_rows(f"hai-cy{year}")
                self.assertEqual([r[:3] for r in rows], [r[:3] for r in sir_rows])  # same CCNs, same period
                number = re.compile(r"[0-9]+(\.[0-9]+)?")
                bad = []
                for r in rows[1:]:
                    row = dict(zip(COLUMNS, r))
                    for n, _ in MEASURES:
                        lower, upper, exposure, call = (row[f"hai_{n}_{f}"] for f in FIELDS[:4])
                        if not (all(number.fullmatch(c) or c in ("Not Available", "--", "N/A") for c in (lower, upper))
                                and (number.fullmatch(exposure) or exposure == "Not Available")
                                and call in CALLS
                                and (not (number.fullmatch(lower) and number.fullmatch(upper))
                                     or float(lower) <= float(upper))):
                            bad.append((row["ccn"], n))
                self.assertEqual(bad, [])

    def test_a_calls_measure_has_a_sir_only_when_the_call_is_not_na_in_the_2025_file(self):
        rows = pinned_rows("hai-detail-cy2025")
        sir = {r[0]: dict(zip(hai_extract.COLUMNS, r)) for r in pinned_rows("hai-cy2025")[1:]}
        wrong = [(r[0], n) for r in rows[1:] for n, _ in MEASURES
                 if dict(zip(COLUMNS, r))[f"hai_{n}_call"] != "Not Available"
                 and sir[r[0]][f"hai_{n}_sir"] == "Not Available"]
        self.assertEqual(wrong, [])

    @unittest.skipUnless(os.environ.get("PP_HAI_ZIP_DIR"),
                         "set PP_HAI_ZIP_DIR to a folder holding the raw CMS zips and CSVs to re-derive the extracts")
    def test_extracts_rederive_from_the_zips_and_the_footnote_loss_is_what_the_files_show(self):
        files = {}
        for p in Path(os.environ["PP_HAI_ZIP_DIR"]).iterdir():
            if p.is_file():
                files.setdefault(p.stat().st_size, []).append(p)
        allowed = {("lower", (8,)), ("observed", (5,)), ("predicted", (5,))}
        for entry in detail_entries():
            source = entry["derivedFrom"]
            with self.subTest(entry["id"]):
                found = [p for p in files.get(source["bytes"], [])
                         if hashlib.sha256(p.read_bytes()).hexdigest() == source["sha256"]]
                self.assertTrue(found, f"no file in PP_HAI_ZIP_DIR matches {source['file']}")
                data = found[0].read_bytes()
                year = int(PIN_ID_PATTERN.fullmatch(entry["id"]).group(1))
                out, _ = derive(data, source, year)
                self.assertEqual(out, (PINNED_DIR / entry["path"]).read_bytes())
                text, _ = hai_extract.decode(hai_extract.source_csv(data, source))
                self.assertLessEqual(set(lost_footnotes(text)), allowed)  # the SIR row keeps every other footnote


class WholeFilePins(unittest.TestCase):
    ARCHIVE = "hospitals_2026-11-12.zip"
    PINS = {"hai-state-cy2025": ("k2ze-bqvw_2026-10-19_Healthcare_Associated_Infections-State.csv", "k2ze-bqvw"),
            "hvbp-safety-fy2026": ("dgmq-aat3_2026-04-28_hvbp_safety.csv", "dgmq-aat3")}

    def test_each_is_the_archive_member_byte_for_byte_and_named_like_its_siblings(self):
        sir_source = by_id("hai-cy2025")["derivedFrom"]
        for pin_id, (member, dataset) in self.PINS.items():
            entry = by_id(pin_id)
            with self.subTest(pin_id):
                self.assertEqual(entry["memberOf"], {k: sir_source[k] for k in ("file", "bytes", "sha256", "downloadUrl")}
                                 | {"member": member})
                self.assertEqual(entry["path"], f"{pin_id}/{member.split('_', 2)[2]}")
                self.assertEqual(entry["landingPage"], f"https://data.cms.gov/provider-data/dataset/{dataset}")
                self.assertEqual((entry["pdcReleased"], entry["retrieved"]), ("2026-11-12", "2026-12-07"))
                self.assertEqual(entry["pdcModified"], re.match(r"[^_]+_(\d{4}-\d{2}-\d{2})_", member).group(1))
                self.assertLess(entry["bytes"], 10 * 1024 * 1024)
                self.assertNotIn("derivedFrom", entry)
                read_pinned_bytes(pin_id)

    def test_the_state_file_is_the_calendar_year_2025_six_measures(self):
        rows = read_pinned_csv("hai-state-cy2025")
        self.assertEqual({(r["Start Date"], r["End Date"]) for r in rows}, {("01/01/2025", "12/31/2025")})
        self.assertEqual({re.match(r"HAI_(\d)_", r["Measure ID"]).group(1) for r in rows}, set("123456"))

    @unittest.skipUnless(os.environ.get("PP_HAI_ZIP_DIR"), "set PP_HAI_ZIP_DIR to the folder holding the raw CMS zips")
    def test_pins_equal_their_archive_members(self):
        archive = next((p for p in Path(os.environ["PP_HAI_ZIP_DIR"]).iterdir() if p.name == self.ARCHIVE), None)
        self.assertIsNotNone(archive, f"{self.ARCHIVE} is not in PP_HAI_ZIP_DIR")
        with zipfile.ZipFile(archive) as zf:
            for pin_id, (member, _) in self.PINS.items():
                with self.subTest(pin_id):
                    self.assertEqual(zf.read(member), read_pinned_bytes(pin_id))


if __name__ == "__main__":
    unittest.main()
