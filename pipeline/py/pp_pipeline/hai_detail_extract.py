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

The rows are read and checked by `hai_extract.read_rows` (its header and measure-ID variants), with the two columns
this one also reads: "Compared to National" and "Footnote". Anything else fails loudly.
"""
import collections
import csv
import io
import re
import zipfile
from pathlib import Path

from pp_engine.sir import CALLS, footnote_codes
from pp_pipeline.files import manifest_entry, write_derived_pin
from pp_pipeline.hai_extract import MEASURES, decode, read_rows, source_csv

PIN_ID_PATTERN = re.compile(r"hai-detail-cy(\d{4})")
RAW = ("lower", "upper", "exposure")  # the fields kept as their row's Score
FIELDS = (*RAW, "call", "footnote")
COLUMNS = ("ccn", "start", "end", *(f"hai_{n}_{field}" for n, _ in MEASURES for field in FIELDS))


def _read(raw_text, year=None):
    """({(ccn, n): {field: (score, call, footnote)}}, (start, end)) for every row of the file, checked: the rows as
    hai_extract.read_rows checks them, then each comparison is one of CMS's and each footnote reads as codes."""
    rows, period = read_rows(raw_text, year, extra=("call", "footnote"))
    out = collections.defaultdict(dict)
    for line, ccn, measure, n, field, (score, call, footnote) in rows:
        if call not in CALLS:
            raise ValueError(f"HAI file: line {line} ({ccn}, {measure}) has the unexpected comparison {call!r}")
        try:
            footnote_codes(footnote, measure)
        except ValueError:
            raise ValueError(f"HAI file: line {line} ({ccn}, {measure}) has the unexpected footnote {footnote!r}") \
                from None
        out[(ccn, n)][field] = (score, call, footnote)
    return out, period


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
    rows, (start, end) = _read(raw_text, year)
    by_ccn = collections.defaultdict(dict)
    for (ccn, n), cells in rows.items():
        out_cells = by_ccn[ccn]
        for f in RAW:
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
    """{(row type, footnote codes the SIR row lacks, as ints): measure count}: what keeping the SIR row's footnote drops. The
    row type is the extract's field name (lower, upper, observed, predicted, exposure)."""
    rows, _ = _read(raw_text)
    lost = collections.Counter()
    for cells in rows.values():
        if "sir" not in cells:
            continue
        kept = set(footnote_codes(cells["sir"][2], "SIR"))
        for field, (_, _, footnote) in cells.items():
            extra = tuple(c for c in footnote_codes(footnote, field) if c not in kept)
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
