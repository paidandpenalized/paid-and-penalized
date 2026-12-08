"""Derive the committed HAI detail extracts from Care Compare's "Healthcare Associated Infections - Hospital" file.

The companion of `hai_extract.py`, from the same CSV member of the same archive: where that extract keeps each
hospital's SIR, observed and predicted counts, this one keeps what the first leaves out, for the same six measures and
one row per CCN: CMS's 95% confidence interval (lower and upper limits), the exposure the SIR is measured against (the
`_DOPC` rows: device days, procedures or patient days), CMS's "Compared to National" text, and CMS's footnote. Every
value is CMS's text untouched ("Not Available", "--", "N/A" and the spelled-out footnotes of the 2017 file stay as
written); a measure the CCN has no row for is ''. Anyone with the archive can re-run this and get the same bytes:

    python3 -I pipeline/py/run.py extract-hai-detail <path to the zip or CSV> <pin id, e.g. hai-detail-cy2024>

Two values are per measure but written on every row of it, so they are read across the rows:
- "Compared to National" is the same on every row of a hospital's measure in all eight years' files; a row that
  disagrees raises.
- A footnote belongs to its row, and the rows differ (the lower limit carries footnote 8, "cannot be calculated when
  zero infections were observed"; a count row can carry 5 where the SIR row carries 13). The extract keeps the SIR
  row's footnote, the one that says why the SIR is or is not shown, and `lost_footnotes` reports what that drops, so a
  test can hold the loss to the cases the real files show.

Header and measure-ID variants are those of `hai_extract.py` plus the two columns this one reads: "Compared to
National" and "Footnote". Anything else fails loudly.
"""
import collections
import csv
import datetime
import io
import re
import zipfile
from pathlib import Path

from pp_pipeline.files import manifest_entry, write_derived_pin
from pp_pipeline.hai_extract import (CCN, DROPPED_IDS, HEADER_VARIANTS, MEASURES, NOT_AVAILABLE, NUMBER, USED_IDS,
                                     _column_indexes, _parse_date, decode, source_csv)

PIN_ID_PATTERN = re.compile(r"hai-detail-cy(\d{4})")
# CMS measure-ID suffix -> field, after "-" is read as "_" and the CI/DOPC spellings are folded together
KINDS = {"SIR": "sir", "NUMERATOR": "observed", "ELIGCASES": "predicted",
         "CILOWER": "lower", "CIUPPER": "upper", "DOPC": "exposure"}
FIELDS = ("lower", "upper", "exposure", "call", "footnote")
COLUMNS = ("ccn", "start", "end", *(f"hai_{n}_{field}" for n, _ in MEASURES for field in FIELDS))
KIND_PATTERN = re.compile(r"HAI_[1-6]_(.+)")

DETAIL_HEADER_VARIANTS = {**HEADER_VARIANTS, "call": ("compared to national",), "footnote": ("footnote",)}
# What a lower limit's Score can read besides a number: CMS writes "--" (2018 to 2022) and "N/A" (2023, 2024) where the
# limit cannot be calculated. A SIR-style "Not Available" is the usual text.
LIMIT_TEXTS = (NOT_AVAILABLE, "--", "N/A")
CALLS = (NOT_AVAILABLE, "Better than the National Benchmark", "No Different than National Benchmark",
         "Worse than the National Benchmark")
# a footnote is empty, or footnote numbers joined by ", " ("3, 13"); the 2017 file spells each out ("13 - Results ...")
FOOTNOTE = re.compile(r"\d+(?:, \d+)*|\d+ - .+")
FOOTNOTE_CODE = re.compile(r"(?:^|, )(\d+)(?= - |,|$)")


def _kind(measure):
    """('n', field) of a measure ID already known to be one of CMS's (upper-cased, '-' read as '_')."""
    return int(measure[4]), KINDS[KIND_PATTERN.fullmatch(measure).group(1).replace("_", "").replace("DAYS", "")]


def _read(raw_text):
    """({(ccn, n): {field: (score, call, footnote)}}, (start, end)) for every row of the file, checked."""
    reader = csv.reader(io.StringIO(raw_text))
    try:
        header = next(reader)
    except StopIteration:
        raise ValueError("HAI file: empty") from None
    col = _column_indexes(header, DETAIL_HEADER_VARIANTS)
    seen = set()
    periods = set()
    rows = collections.defaultdict(dict)
    for line, r in enumerate(reader, start=2):
        if not r:
            continue  # a blank line
        if len(r) != len(header):
            raise ValueError(f"HAI file: line {line} has {len(r)} cells, the header has {len(header)}")
        ccn = r[col["ccn"]].strip()
        if not CCN.fullmatch(ccn):
            raise ValueError(f"HAI file: line {line} has a malformed CCN {ccn!r}")
        measure = r[col["measure"]].strip().upper().replace("-", "_")
        if measure not in USED_IDS and measure not in DROPPED_IDS:
            raise ValueError(f"HAI file: line {line} has an unexpected measure ID {r[col['measure']]!r}")
        n, field = _kind(measure)
        if (ccn, n, field) in seen:
            raise ValueError(f"HAI file: CCN {ccn} has more than one {measure} row")
        seen.add((ccn, n, field))
        periods.add((_parse_date(r[col["start"]], f"line {line} start date"),
                     _parse_date(r[col["end"]], f"line {line} end date")))
        score, call, footnote = r[col["score"]], r[col["call"]], r[col["footnote"]]
        if field in ("lower", "upper"):
            ok = NUMBER.fullmatch(score) or score in LIMIT_TEXTS
        else:
            ok = NUMBER.fullmatch(score) or score == NOT_AVAILABLE
        if not ok:
            raise ValueError(f"HAI file: line {line} ({ccn}, {measure}) has the unexpected score {score!r}")
        if call not in CALLS:
            raise ValueError(f"HAI file: line {line} ({ccn}, {measure}) has the unexpected comparison {call!r}")
        if footnote and not FOOTNOTE.fullmatch(footnote):
            raise ValueError(f"HAI file: line {line} ({ccn}, {measure}) has the unexpected footnote {footnote!r}")
        rows[(ccn, n)][field] = (score, call, footnote)
    if not periods:
        raise ValueError("HAI file: no data rows")
    if len(periods) > 1:
        raise ValueError(f"HAI file: more than one measure period: {sorted(periods)}")
    return rows, next(iter(periods))


def _call_of(ccn, n, cells):
    calls = {call for _, call, _ in cells.values()}
    if len(calls) > 1:
        raise ValueError(f"HAI file: CCN {ccn} measure {n} has different comparisons on its rows: {sorted(calls)}")
    return calls.pop()


def _sir_footnote(ccn, n, cells):
    if "sir" not in cells:
        raise ValueError(f"HAI file: CCN {ccn} measure {n} has rows but no SIR row")
    return cells["sir"][2]


def extract(raw_text, year=None):
    """The extract's text: COLUMNS for every CCN in the file, sorted by CCN, '\\n' line ends.

    Dates are written as YYYY-MM-DD; every other value is CMS's text, untouched; a measure the CCN has no row for is ''.
    With `year`, the file's measure period must be January 1 through December 31 of that year.
    """
    rows, (start, end) = _read(raw_text)
    if year is not None and (start, end) != (datetime.date(year, 1, 1), datetime.date(year, 12, 31)):
        raise ValueError(f"HAI file: measure period {start} to {end}, not calendar year {year}")
    by_ccn = collections.defaultdict(dict)
    for (ccn, n), cells in rows.items():
        out_cells = by_ccn[ccn]
        for f in ("lower", "upper", "exposure"):
            out_cells[f"hai_{n}_{f}"] = cells[f][0] if f in cells else ""
        out_cells[f"hai_{n}_call"] = _call_of(ccn, n, cells)
        out_cells[f"hai_{n}_footnote"] = _sir_footnote(ccn, n, cells)
    out = io.StringIO()
    w = csv.writer(out, lineterminator="\n")
    w.writerow(COLUMNS)
    for ccn in sorted(by_ccn):
        w.writerow([ccn, start.isoformat(), end.isoformat(), *(by_ccn[ccn].get(c, "") for c in COLUMNS[3:])])
    return out.getvalue()


def lost_footnotes(raw_text):
    """{(row type, footnote numbers the SIR row lacks): measure count}: what keeping the SIR row's footnote drops. The
    row type is the extract's field name (lower, upper, observed, predicted, exposure)."""
    rows, _ = _read(raw_text)
    lost = collections.Counter()
    for cells in rows.values():
        if "sir" not in cells:
            continue
        kept = set(FOOTNOTE_CODE.findall(cells["sir"][2]))
        for field, (_, _, footnote) in cells.items():
            extra = tuple(sorted(set(FOOTNOTE_CODE.findall(footnote)) - kept, key=int))
            if extra:
                lost[(field, extra)] += 1
    return lost


def derive(source_bytes, source, year):
    """(extract bytes, raw encoding) from the source file's bytes and the manifest's derivedFrom record; checks the
    file first."""
    text, encoding = decode(source_csv(source_bytes, source))
    return extract(text, year).encode("utf-8"), encoding


def main(source_path, pin_id):
    found = PIN_ID_PATTERN.fullmatch(pin_id)
    if not found:
        print(f"{pin_id!r} is not a pin id like hai-detail-cy2024")
        return 2
    entry = manifest_entry(pin_id)
    try:
        out, encoding = derive(Path(source_path).read_bytes(), entry["derivedFrom"], int(found.group(1)))
    except (ValueError, KeyError, zipfile.BadZipFile) as err:
        print(f"{source_path}: {err}")
        return 1
    return write_derived_pin(entry, out, note=f" (raw text: {encoding})")
