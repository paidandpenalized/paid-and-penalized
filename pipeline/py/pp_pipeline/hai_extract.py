"""Derive the committed HAI extracts from Care Compare's "Healthcare Associated Infections - Hospital" file.

One calendar year of the six hospital-onset infection measures (HAI_1 CLABSI, HAI_2 CAUTI, HAI_3 SSI colon, HAI_4 SSI
abdominal hysterectomy, HAI_5 MRSA bacteremia, HAI_6 C. difficile), one row per CCN: the standardized infection ratio
(SIR), the observed count and the predicted count, each exactly as CMS wrote the Score cell ("Not Available" stays
that text). The raw file is 38 to 48 MB, over the repo's 10 MiB limit, so the repo pins this subset. The manifest
entry's `derivedFrom` records the source's size, SHA-256 and CMS URL: for an archived year, a zip and the member it
holds (with the member's own size and SHA-256 when recorded, `memberBytes`/`memberSha256`); for the year Care Compare
shows now, the CSV itself (no `member`). Anyone with that file can re-run this and get
the same bytes:

    python3 -I pipeline/py/run.py extract-hai <path to the zip or CSV> <pin id, e.g. hai-cy2024>

CMS changed the file between years, and `extract` accepts exactly the variants seen so far: the CCN column is
"Provider ID" (2017) or "Facility ID"; the dates are "Measure Start Date"/"Measure End Date" (2017) or "Start
Date"/"End Date"; the measure IDs are "HAI-1-SIR" (2017) or "HAI_1_SIR". Anything else fails loudly. `read_rows`
reads and checks the file's rows for this extract and its companion, `hai_detail_extract.py`.
"""
import csv
import datetime
import hashlib
import io
import re
import zipfile
from pathlib import Path

from pp_engine.sir import NO_LIMIT, NOT_AVAILABLE, NUMBER
from pp_pipeline.files import manifest_entry, write_derived_pin

PIN_ID_PATTERN = re.compile(r"hai-cy(\d{4})")
MEASURES = ((1, "CLABSI"), (2, "CAUTI"), (3, "SSI colon"), (4, "SSI hysterectomy"), (5, "MRSA"), (6, "CDI"))
# CMS measure-ID suffix -> output field. Observed cases are the NUMERATOR rows, predicted cases the ELIGCASES rows.
FIELDS = (("SIR", "sir"), ("NUMERATOR", "observed"), ("ELIGCASES", "predicted"))
COLUMNS = ("ccn", "start", "end",
           *(f"hai_{n}_{field}" for n, _ in MEASURES for _, field in FIELDS))
KEPT = {field for _, field in FIELDS}

# Header name (lower-cased, spaces collapsed) variants by role. Exactly one of each role read must be present: the
# first five always (ROLES), the comparison and footnote when the companion extract asks for them.
HEADER_VARIANTS = {
    "ccn": ("facility id", "provider id"),
    "measure": ("measure id",),
    "score": ("score",),
    "start": ("start date", "measure start date"),
    "end": ("end date", "measure end date"),
    "call": ("compared to national",),
    "footnote": ("footnote",),
}
ROLES = ("ccn", "measure", "score", "start", "end")
# Measure ID, upper-cased with "-" read as "_" -> (measure number, field): the SIR and counts this extract keeps, and the
# confidence limits and exposure (device days, procedures or patient days; 2017 spells them CI_LOWER, DOPC_DAYS) the
# companion keeps. An unknown ID raises.
SPELLINGS = {**{kind: field for kind, field in FIELDS}, "CILOWER": "lower", "CI_LOWER": "lower",
             "CIUPPER": "upper", "CI_UPPER": "upper", "DOPC": "exposure", "DOPC_DAYS": "exposure"}
MEASURE_IDS = {f"HAI_{n}_{spelling}": (n, field) for n, _ in MEASURES for spelling, field in SPELLINGS.items()}
# What a Score can read besides a number: "Not Available", and for a confidence limit also "--" or "N/A".
NO_SCORE = {field: (NOT_AVAILABLE, *NO_LIMIT) if field in ("lower", "upper") else (NOT_AVAILABLE,)
            for field in SPELLINGS.values()}
CCN = re.compile(r"[0-9A-Z]{6}")
# (pattern, positions of year, month, day in its groups): CMS's MM/DD/YYYY, and ISO in case CMS switches
DATE_FORMS = ((re.compile(r"(\d{1,2})/(\d{1,2})/(\d{4})"), (2, 0, 1)),
              (re.compile(r"(\d{4})-(\d{2})-(\d{2})"), (0, 1, 2)))


def decode(data):
    """(text, encoding name) for the raw bytes: ASCII, UTF-8 (with or without a BOM), else Windows-1252.

    Windows-1252 is what CMS has used for other files; its five unassigned bytes raise rather than guess.
    """
    if data.isascii():
        return data.decode("ascii"), "ascii"
    try:
        return data.decode("utf-8-sig"), "utf-8"
    except UnicodeDecodeError:
        return data.decode("cp1252"), "cp1252"


def _parse_date(text, what):
    for pattern, (y, m, d) in DATE_FORMS:
        found = pattern.fullmatch(text.strip())
        if found:
            parts = found.groups()
            try:
                return datetime.date(int(parts[y]), int(parts[m]), int(parts[d]))
            except ValueError:
                break
    raise ValueError(f"HAI file: {what} {text!r} is not a MM/DD/YYYY or YYYY-MM-DD date")


def _column_indexes(header, roles):
    names = [re.sub(r"\s+", " ", h.strip()).lower() for h in header]
    found = {}
    for role in roles:
        variants = HEADER_VARIANTS[role]
        hits = [i for i, name in enumerate(names) if name in variants]
        if not hits:
            raise ValueError(f"HAI file: no {role} column (expected one of {', '.join(variants)}); header is {header}")
        if len(hits) > 1:
            raise ValueError(f"HAI file: more than one {role} column in the header: {header}")
        found[role] = hits[0]
    return found


def read_rows(raw_text, year=None, extra=()):
    """([(line, ccn, measure ID, n, field, (score, *extra cells))], (start, end)): every data row of the file, checked
    (the header's columns, each row's cell count, CCN, measure ID and Score, no CCN with two rows of one measure and
    field, one measure period, and with `year` that period January 1 through December 31 of that year). `extra` names
    more columns to read (`call`, `footnote`); their cells come back as CMS wrote them."""
    reader = csv.reader(io.StringIO(raw_text))
    try:
        header = next(reader)
    except StopIteration:
        raise ValueError("HAI file: empty") from None
    col = _column_indexes(header, (*ROLES, *extra))
    seen = set()  # (CCN, measure number, field) of every row, so a repeated row is caught whatever its spelling
    periods = set()
    rows = []
    for line, r in enumerate(reader, start=2):
        if not r:
            continue  # a blank line
        if len(r) != len(header):
            raise ValueError(f"HAI file: line {line} has {len(r)} cells, the header has {len(header)}")
        ccn = r[col["ccn"]].strip()
        if not CCN.fullmatch(ccn):
            raise ValueError(f"HAI file: line {line} has a malformed CCN {ccn!r}")
        measure = r[col["measure"]].strip().upper().replace("-", "_")
        if measure not in MEASURE_IDS:
            raise ValueError(f"HAI file: line {line} has an unexpected measure ID {r[col['measure']]!r}")
        n, field = MEASURE_IDS[measure]
        if (ccn, n, field) in seen:
            raise ValueError(f"HAI file: CCN {ccn} has more than one {measure} row")
        seen.add((ccn, n, field))
        periods.add((_parse_date(r[col["start"]], f"line {line} start date"),
                     _parse_date(r[col["end"]], f"line {line} end date")))
        score = r[col["score"]]
        if score not in NO_SCORE[field] and not NUMBER.fullmatch(score):
            raise ValueError(f"HAI file: line {line} ({ccn}, {measure}) has the unexpected score {score!r}")
        rows.append((line, ccn, measure, n, field, (score, *(r[col[role]] for role in extra))))
    if not periods:
        raise ValueError("HAI file: no data rows")
    if len(periods) > 1:
        raise ValueError(f"HAI file: more than one measure period: {sorted(periods)}")
    (start, end), = periods
    if year is not None and (start, end) != (datetime.date(year, 1, 1), datetime.date(year, 12, 31)):
        raise ValueError(f"HAI file: measure period {start} to {end}, not calendar year {year}")
    return rows, (start, end)


def extract(raw_text, year=None):
    """The extract's text: COLUMNS for every CCN in the file, sorted by CCN, '\\n' line ends.

    Dates are written as YYYY-MM-DD; scores are CMS's text, untouched; a measure the CCN has no row for is ''.
    With `year`, the file's measure period must be January 1 through December 31 of that year.
    """
    rows, (start, end) = read_rows(raw_text, year)
    cells = {}
    for _, ccn, _, n, field, (score,) in rows:
        if field in KEPT:
            cells.setdefault(ccn, {})[f"hai_{n}_{field}"] = score
    out = io.StringIO()
    w = csv.writer(out, lineterminator="\n")
    w.writerow(COLUMNS)
    for ccn in sorted(cells):
        w.writerow([ccn, start.isoformat(), end.isoformat(), *(cells[ccn].get(c, "") for c in COLUMNS[3:])])
    return out.getvalue()


def source_csv(source_bytes, source):
    """The raw CSV's bytes from the source file's bytes and the manifest's derivedFrom record; checks the file first.
    With a `member`, the source is a zip holding the CSV; without one, it is the CSV."""
    if (len(source_bytes), hashlib.sha256(source_bytes).hexdigest()) != (source["bytes"], source["sha256"]):
        raise ValueError(f"not the file the manifest names ({source['file']}, {source['sha256']})")
    if "member" not in source:
        return source_bytes
    with zipfile.ZipFile(io.BytesIO(source_bytes)) as zf:
        raw = zf.read(source["member"])  # zipfile checks the member's CRC-32 as it reads
    if "memberSha256" in source and (len(raw), hashlib.sha256(raw).hexdigest()) != (source["memberBytes"],
                                                                                   source["memberSha256"]):
        raise ValueError(f"{source['member']} in {source['file']} is not the file the manifest names")
    return raw


def derive(source_bytes, source, year, extractor=extract):
    """(extract bytes, raw encoding) from the source file's bytes and the manifest's derivedFrom record; checks the
    file first. `extractor` makes the extract's text (this module's, or its companion's)."""
    text, encoding = decode(source_csv(source_bytes, source))
    return extractor(text, year).encode("utf-8"), encoding


def main(source_path, pin_id, pattern=PIN_ID_PATTERN, like="hai-cy2024", deriver=derive):
    """Derive and write the pin `pin_id` (matching `pattern`, a pin id like `like`) with `deriver`: this extract's, or
    its companion's (hai_detail_extract.main)."""
    found = pattern.fullmatch(pin_id)
    if not found:
        print(f"{pin_id!r} is not a pin id like {like}")
        return 2
    entry = manifest_entry(pin_id)
    try:
        out, encoding = deriver(Path(source_path).read_bytes(), entry["derivedFrom"], int(found.group(1)))
    except (ValueError, KeyError, zipfile.BadZipFile) as err:
        print(f"{source_path}: {err}")
        return 1
    return write_derived_pin(entry, out, note=f" (raw text: {encoding})")
