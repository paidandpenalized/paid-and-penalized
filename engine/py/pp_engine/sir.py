"""Hospital infections: CMS's standardized infection ratios (SIRs) for the six healthcare-associated infection measures
Care Compare publishes, on calendar year 2025 (the first year on CDC's 2022 baseline) and the years before it.

Pure functions only (no file, network or clock access). `year_measures` joins one year's SIR extract (SIR, observed,
predicted) to its companion detail extract (interval, exposure, CMS's call, footnote); `build` lays out the emitted
file's body: one row per hospital with a CY2025 SIR, the national figures, the 2024 -> 2025 baseline break, the per-year
series, CMS's state SIRs, the HACRP link and the example hospital. Every call is CMS's own "Compared to National"
text, never recomputed. Method: docs/METHODS-LOG.md, `sir`.
"""
import datetime
import math
import re
import statistics

# CMS's measure ids in Care Compare order: CLABSI, CAUTI, SSI colon, SSI abdominal hysterectomy, MRSA bacteremia,
# C. difficile. Every per-measure list in the file follows this order.
MEASURES = ("HAI_1", "HAI_2", "HAI_3", "HAI_4", "HAI_5", "HAI_6")
CDIFF = MEASURES.index("HAI_6")
CY, BASELINE, PRIOR, PRIOR_BASELINE = 2025, 2022, 2024, 2015
CONTROL = 2023  # the same-baseline pair beside the break: CY2023 -> CY2024
YEARS = (2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025)  # CY2020 was not published (COVID-19 exception)
# The program years joined to each hospital. They are fixed here: a HACRP or HVBP refresh to a new fiscal year needs
# them moved (and the HVBP Safety pin re-pinned), or this file keeps joining the old year (refresh_sites.py lists it).
HACRP_FY = HVBP_FY = 2026

# The HACRP measures in the order CMS's file and sites/hacrp/web/program-data.js (`drivers`) use; ties for the measure
# that added most go to the first.
HACRP_MEASURES = ("PSI90", "CLABSI", "CAUTI", "SSI", "CDI", "MRSA")
HACRP_CUT = {"Yes": "yes", "No": "no", "N/A": "na"}
# Each HACRP total is CMS's mean of the measures' z-scores, both published to 4 decimals: the mean of the rounded
# z-scores is within half a unit of each rounding (0.00005 + 0.00005) of the total.
HACRP_TOLERANCE = 0.0001

# HVBP Safety-domain measure score columns: the five infection measures in the file's order (SSI combined), then sepsis.
HVBP_INFECTION = ("HAI-1 Measure Score", "HAI-2 Measure Score", "Combined SSI Measure Score", "HAI-5 Measure Score",
                  "HAI-6 Measure Score")
HVBP_SEP1 = "SEP-1 Measure Score"
POINTS = re.compile(r"(\d+) out of 10")

# CMS's words in Care Compare's infection files, read here and by the extracts that pin them (pp_pipeline.hai_extract,
# hai_detail_extract). The no-value set is exactly CMS's texts in these files, not parse.MISSING: that set also takes
# ".", "na" and "too few to report", in any case, which these files never use, so a new text here stops the build.
NOT_AVAILABLE = "Not Available"
NO_LIMIT = ("--", "N/A")  # a confidence limit CMS could not calculate (CY2018-2022 and CY2023-2024 spellings)
NO_VALUE = {NOT_AVAILABLE, *NO_LIMIT, ""}  # "" is a measure the hospital has no row for
CALLS = {"Better than the National Benchmark": "better", "No Different than National Benchmark": "same",
         "Worse than the National Benchmark": "worse", NOT_AVAILABLE: None}
CALL_ORDER = ("better", "same", "worse")
NUMBER = re.compile(r"[0-9]+(\.[0-9]+)?")  # a Score as CMS writes it: never negative, never an exponent
FOOTNOTE = re.compile(r"(\d+)( - .+)?")  # "13", or CY2017's spelled-out "13 - Results cannot be calculated ..."
NO_LOWER = 8  # CMS's footnote 8: no lower limit (observed 0); kept on the lower-limit row, which the extract drops
SIR_DECIMALS = 3  # CMS publishes SIRs to 3 decimals


def number(text, what):
    """A cell as a float; None for CMS's no-value texts. Anything else is refused."""
    if text in NO_VALUE:
        return None
    if not NUMBER.fullmatch(text):
        raise ValueError(f"{what}: not a number: {text!r}")
    return float(text)


def whole(text, what):
    """A count cell as an int (None for no value); a fraction is refused."""
    v = number(text, what)
    if v is not None and v != int(v):
        raise ValueError(f"{what}: not a whole number: {text!r}")
    return None if v is None else int(v)


def call(text, what):
    """CMS's "Compared to National" text as better / same / worse, or None when CMS made no call."""
    if text == "":
        return None  # a measure the hospital has no row for
    if text not in CALLS:
        raise ValueError(f"{what}: unknown comparison {text!r}")
    return CALLS[text]


def footnote_codes(text, what):
    """CMS's footnote cell as its codes, ascending: "3, 13" and CY2017's spelled-out "3 - Results ..., 13 - ..." both
    give [3, 13]; an empty cell gives []."""
    if text == "":
        return []
    codes = []
    for part in re.split(r", (?=\d)", text):
        m = FOOTNOTE.fullmatch(part)
        if not m:
            raise ValueError(f"{what}: footnote not understood: {text!r}")
        codes.append(int(m.group(1)))
    return sorted(set(codes))


def year_measures(sir_rows, detail_rows, cy):
    """({ccn: [six measure dicts]}, (start, end)) for one year: o (observed, int), p (predicted, as CMS wrote it), sir, lo, hi, exp
    (exposure: device days, procedures or patient days), call, fn (footnote codes; 8 added where the SIR is numeric and
    observed is 0, CMS's no-lower-limit footnote that sits on a row the extract does not keep). The two extracts must
    list the same hospitals over one calendar-year period; a numeric SIR without a call (or a call without one) is
    refused."""
    details = {r["ccn"]: r for r in detail_rows}
    if not sir_rows or [r["ccn"] for r in sir_rows] != [r["ccn"] for r in detail_rows]:
        raise ValueError(f"CY{cy}: the SIR and detail extracts list different hospitals, or none")
    span = (f"{cy}-01-01", f"{cy}-12-31")
    out = {}
    for row in sir_rows:
        ccn, d = row["ccn"], details[row["ccn"]]
        if (row["start"], row["end"]) != span or (d["start"], d["end"]) != span:
            raise ValueError(f"CY{cy} {ccn}: measure period {row['start']}..{row['end']} is not calendar {cy}")
        cells = []
        for i in range(1, len(MEASURES) + 1):
            what = f"CY{cy} {ccn} HAI_{i}"
            m = {"o": whole(row[f"hai_{i}_observed"], what), "p": number(row[f"hai_{i}_predicted"], what),
                 "sir": number(row[f"hai_{i}_sir"], what), "lo": number(d[f"hai_{i}_lower"], what),
                 "hi": number(d[f"hai_{i}_upper"], what), "exp": whole(d[f"hai_{i}_exposure"], what),
                 "call": call(d[f"hai_{i}_call"], what), "fn": footnote_codes(d[f"hai_{i}_footnote"], what)}
            if (m["sir"] is None) != (m["call"] is None):
                raise ValueError(f"{what}: a numeric SIR and CMS's call must come together")
            if m["sir"] is not None and (m["o"] is None or m["p"] is None):
                raise ValueError(f"{what}: a numeric SIR without its counts")
            if (m["o"] is None) != (m["p"] is None):
                raise ValueError(f"{what}: observed and predicted must come together")
            if m["sir"] is not None and m["o"] == 0 and NO_LOWER not in m["fn"]:
                m["fn"] = sorted([*m["fn"], NO_LOWER])
            cells.append(m)
        out[ccn] = cells
    return out, span


def ratio(num, den, scale=1):
    """num / den x scale to 6 decimals; None when den is 0 (no hospital with counts)."""
    return round(num / den * scale, 6) if den else None


def median(values, digits=6):
    return round(statistics.median(values), digits) if values else None


def fsum3(values):
    """A sum of 3-decimal counts (CMS's predicted infections) by math.fsum, to 3 decimals."""
    return round(math.fsum(values), 3)


def hacrp_entry(row):
    """A hospital's HACRP FY2026 entry: each measure's contribution to the Total HAC Score (its z-score over the number
    of measures with one; null for a measure without one, all null when CMS gave no total), the total, and CMS's
    decision. A total that the contributions don't reproduce within the file's rounding stops the build."""
    z = [row["measures"][m]["z"] for m in HACRP_MEASURES]
    total = row["total"]
    k = sum(v is not None for v in z)
    if total is not None and k == 0:
        raise ValueError(f"HACRP {row['ccn']}: a total with no z-score")
    if total is None:
        shares = [None] * len(z)
    else:
        exact = [None if v is None else v / k for v in z]
        if abs(math.fsum(s for s in exact if s is not None) - total) > HACRP_TOLERANCE + 1e-12:
            raise ValueError(f"HACRP {row['ccn']}: the z-scores' mean does not reproduce the total {total}")
        shares = [None if s is None else round(s, 6) for s in exact]
    if row["paymentReduction"] not in HACRP_CUT:
        raise ValueError(f"HACRP {row['ccn']}: unknown payment decision {row['paymentReduction']!r}")
    return {"c": shares, "total": total, "cut": HACRP_CUT[row["paymentReduction"]]}


def points(text, what):
    if text == NOT_AVAILABLE:
        return None
    m = POINTS.fullmatch(text)
    if not m or int(m.group(1)) > 10:
        raise ValueError(f"{what}: not a measure score: {text!r}")
    return int(m.group(1))


def hvbp_entry(row):
    """A hospital's HVBP FY2026 Safety entry: the five infection measures' points (CLABSI, CAUTI, SSI combined, MRSA,
    C. diff; null when not scored), their sum (null when none is), SEP-1's points, and how many Safety measures CMS
    scored (the five and SEP-1): the denominator of the domain's points."""
    if row["Fiscal Year"] != str(HVBP_FY):
        raise ValueError(f"HVBP Safety {row['Facility ID']}: fiscal year {row['Fiscal Year']}")
    s = [points(row[c], f"HVBP {row['Facility ID']} {c}") for c in HVBP_INFECTION]
    sep1 = points(row[HVBP_SEP1], f"HVBP {row['Facility ID']} {HVBP_SEP1}")
    scored = [v for v in s if v is not None]
    return {"s": s, "sum": sum(scored) if scored else None, "sep1": sep1,
            "n": len(scored) + (sep1 is not None)}


def hospital_row(ccn, master, cy25, cy24, hacrp, hvbp):
    """One hospital: the master's facts, its six measures (CY2025 with CY2024's SIR, call and observed count beside as
    `prior`, null when it had no row that year), its HACRP and HVBP entries."""
    if master is None:
        raise ValueError(f"{ccn}: not in the hospital master")
    prior = cy24 or [None] * len(MEASURES)
    m = [{**cell, "prior": None if p is None else {"sir": p["sir"], "call": p["call"], "o": p["o"]}}
         for cell, p in zip(cy25, prior)]
    return {"ccn": ccn, "name": master["name"], "city": master["city"], "state": master["state"],
            "beds": master["beds"], "teach": master["teach"], "kind": master["kind"], "m": m, "hac": hacrp_entry(hacrp) if hacrp else None, "vbp": hvbp_entry(hvbp) if hvbp else None}


def national(rows):
    """CY2025 national figures per measure over the hospitals with a numeric SIR on it, and totals across measures."""
    scored = [[c for c in r["m"] if c["sir"] is not None] for r in rows]  # each row's measures with a numeric SIR
    per = []
    for i in range(len(MEASURES)):
        cells = [r["m"][i] for r in rows if r["m"][i]["sir"] is not None]
        over = [c for c in cells if c["sir"] > 1]
        obs, pred = sum(c["o"] for c in cells), fsum3(c["p"] for c in cells)
        per.append({"n": len(cells), **{k: sum(c["call"] == k for c in cells) for k in CALL_ORDER},
                    "obs": obs, "pred": pred, "pooled": ratio(obs, pred),
                    "median": median([c["sir"] for c in cells]), "over1": len(over),
                    "excess": median([round(c["o"] - c["p"], 3) for c in over], 4),
                    "within1": sum(round(abs(c["o"] - c["p"]), 3) <= 1 for c in cells)})
    worse = [sum(c["call"] == "worse" for c in cs) for cs in scored]
    cells = [c for cs in scored for c in cs]
    outside = {}
    for r in rows:
        if r["hac"] is None:
            outside[r["kind"]] = outside.get(r["kind"], 0) + 1
    return {"measures": per, "hospitals": len(rows), "obs": sum(c["o"] for c in cells),
            "pred": fsum3(c["p"] for c in cells), "better": sum(c["call"] == "better" for c in cells),
            "worse": sum(worse), "worseHospitals": sum(w > 0 for w in worse),
            "outsideHacrp": dict(sorted(outside.items(), key=lambda kv: (-kv[1], kv[0])))}


def grid(before, after, i):
    """(hospitals with a numeric SIR on measure i in both years, the 3x3 grid of CMS's calls: rows the earlier year's
    better / same / worse, columns the later year's)."""
    both = [c for c in before if c in after and before[c][i]["sir"] is not None and after[c][i]["sir"] is not None]
    g = [[0] * 3 for _ in CALL_ORDER]
    for c in both:
        g[CALL_ORDER.index(before[c][i]["call"])][CALL_ORDER.index(after[c][i]["call"])] += 1
    return both, g


def baseline_break(years):
    """Per measure, CY2024 (2015 baseline) -> CY2025 (2022 baseline) over hospitals with a numeric SIR in both: the
    count, each year's median SIR, the grid of CMS's calls, and the same grid for CY2023 -> CY2024 (one baseline)."""
    out = []
    for i in range(len(MEASURES)):
        both, g = grid(years[PRIOR], years[CY], i)
        control, cg = grid(years[CONTROL], years[PRIOR], i)
        out.append({"n": len(both), "med24": median([years[PRIOR][c][i]["sir"] for c in both]),
                    "med25": median([years[CY][c][i]["sir"] for c in both]), "grid": g,
                    "control": {"n": len(control), "grid": cg}})
    return out


def series(years):
    """Per year and measure: hospitals with a numeric SIR; and over every hospital in the file with counts (observed,
    predicted and exposure), the observed, predicted and exposure sums, the pooled SIR (observed over predicted) and
    the reported rate per 1,000 units of exposure (not risk-adjusted)."""
    out = []
    for cy in YEARS:
        per = []
        for i in range(len(MEASURES)):
            cells = [h[i] for h in years[cy].values()]
            counted = [c for c in cells if c["o"] is not None and c["exp"] is not None]
            obs, pred, exp = sum(c["o"] for c in counted), fsum3(c["p"] for c in counted), sum(c["exp"] for c in counted)
            per.append({"n": sum(c["sir"] is not None for c in cells), "obs": obs, "pred": pred, "exp": exp,
                        "pooled": ratio(obs, pred), "rate": ratio(obs, exp, 1000)})
        out.append({"cy": cy, "baseline": BASELINE if cy >= CY else PRIOR_BASELINE, "ccns": len(years[cy]), "m": per})
    return out


STATE_ID = re.compile(r"HAI_([1-6])_(SIR|CILOWER|CIUPPER)")
STATE_FIELD = {"SIR": "sir", "CILOWER": "lo", "CIUPPER": "hi"}


def us(date):
    """MM/DD/YYYY (the state file's dates) as YYYY-MM-DD; anything else, or a day that doesn't exist, is refused."""
    try:
        if not re.fullmatch(r"\d{2}/\d{2}/\d{4}", date):
            raise ValueError
        return datetime.datetime.strptime(date, "%m/%d/%Y").date().isoformat()
    except ValueError:
        raise ValueError(f"not a MM/DD/YYYY date: {date!r}") from None


def states(state_rows, start, end):
    """CMS's state file: per state (and territory), per measure, the SIR and its 95% limits (null where CMS has none)
    and the footnote codes on the measure's rows. Every state must have all 18 rows, over the CY2025 period."""
    by = {}
    for r in state_rows:
        m = STATE_ID.fullmatch(r["Measure ID"])
        if not m or (us(r["Start Date"]), us(r["End Date"])) != (start, end):
            raise ValueError(f"state file {r['State']}: unexpected row {r['Measure ID']} {r['Start Date']}")
        cell = by.setdefault(r["State"], [dict(fn=set()) for _ in MEASURES])[int(m.group(1)) - 1]
        field = STATE_FIELD[m.group(2)]
        if field in cell:
            raise ValueError(f"state file {r['State']}: {r['Measure ID']} twice")
        cell[field] = number(r["Score"], f"state {r['State']} {r['Measure ID']}")
        cell["fn"] |= set(footnote_codes(r["Footnote"], f"state {r['State']} {r['Measure ID']}"))
    out = []
    for st in sorted(by):
        if any(len(c) != 4 for c in by[st]):
            raise ValueError(f"state file {st}: a measure is missing a row")
        out.append({"st": st, "m": [{"sir": c["sir"], "lo": c["lo"], "hi": c["hi"], "fn": sorted(c["fn"])}
                                    for c in by[st]]})
    return out


def hacrp_link(hacrp_rows):
    """Among hospitals CMS cut (a total and a "Yes"), how many had each measure as the one that added most to the score:
    the largest z-score, ties to the first in HACRP_MEASURES order (as the HACRP page's `drivers`)."""
    drivers = dict.fromkeys(HACRP_MEASURES, 0)
    cut = [r for r in hacrp_rows if r["total"] is not None and r["paymentReduction"] == "Yes"]
    for r in cut:
        z = [r["measures"][m]["z"] for m in HACRP_MEASURES]
        best = -1
        for i, v in enumerate(z):
            if v is not None and (best < 0 or v > z[best]):
                best = i
        if best < 0:
            raise ValueError(f"HACRP {r['ccn']}: a total with no z-score")
        drivers[HACRP_MEASURES[best]] += 1
    return {"cut": len(cut), "drivers": drivers}


# The state the example is never drawn from: the family's rule for any hospital a page picks for the reader, the same as
# web/skip-state.js DEFAULT_SKIP_STATE (a test holds the two equal).
SKIP_STATE = "VA"

# The example hospital's rule, in order: each step keeps the hospitals that pass it. The first drops SKIP_STATE's
# hospitals, as every page that picks a hospital for the reader does.
EXAMPLE_RULE = (
    ("outside SKIP_STATE", lambda r: r["state"] != SKIP_STATE),
    ("200 to 400 beds", lambda r: r["beds"] is not None and 200 <= r["beds"] <= 400),
    ("a numeric SIR on all six measures", lambda r: all(c["sir"] is not None for c in r["m"])),
    ("in HACRP and in HVBP", lambda r: r["hac"] is not None and r["vbp"] is not None),
    ("at least one better and one worse call",
     lambda r: any(c["call"] == "better" for c in r["m"]) and any(c["call"] == "worse" for c in r["m"])),
    ("8 to 20 C. diff infections predicted", lambda r: 8 <= r["m"][CDIFF]["p"] <= 20),
    ("C. diff better in CY2024, no different in CY2025, SIR over 1",
     lambda r: (r["m"][CDIFF]["prior"] or {}).get("call") == "better" and r["m"][CDIFF]["call"] == "same"
     and r["m"][CDIFF]["sir"] > 1),
)


def example(rows):
    """The example hospital: the lowest CCN passing every step of EXAMPLE_RULE (the first: not in SKIP_STATE, mirroring
    web/skip-state.js DEFAULT_SKIP_STATE), and how many pass each step."""
    left, steps = rows, []
    for _, test in EXAMPLE_RULE:
        left = [r for r in left if test(r)]
        steps.append(len(left))
    if not left:
        raise ValueError("no hospital passes the example rule")
    return {"ccn": min(r["ccn"] for r in left), "steps": steps}


def build(years, start, end, master, hacrp_rows, hvbp_rows, state_rows):
    """The file's body. years: {cy: {ccn: six measure dicts}} (year_measures); start, end: CY2025's period; master: {ccn: master record}; hacrp_rows: the HACRP FY2026
    file's hospitals; hvbp_rows: the HVBP FY2026 Safety file's rows; state_rows: CMS's state file's rows."""
    hacrp = {r["ccn"]: r for r in hacrp_rows}
    hvbp = {r["Facility ID"]: r for r in hvbp_rows}
    if len(hacrp) != len(hacrp_rows) or len(hvbp) != len(hvbp_rows):
        raise ValueError("a hospital appears twice in the HACRP or HVBP file")
    cy25, cy24 = years[CY], years[PRIOR]
    rows = [hospital_row(ccn, master.get(ccn), cells, cy24.get(ccn), hacrp.get(ccn), hvbp.get(ccn))
            for ccn, cells in sorted(cy25.items()) if any(c["sir"] is not None for c in cells)]
    return {"measures": list(MEASURES), "national": national(rows),
            "break": baseline_break(years), "years": series(years), "states": states(state_rows, start, end),
            "hacrpLink": hacrp_link(hacrp_rows), "example": example(rows), "hospitals": rows}
