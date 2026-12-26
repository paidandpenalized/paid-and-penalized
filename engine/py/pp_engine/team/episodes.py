"""Episode estimates and target amounts from public files.

A participant's episodes per category are its Medicare fee-for-service inpatient discharges under the category's
MS-DRGs, from CMS's Medicare Inpatient Hospitals by Provider and Service file. Each category's price is the
episode-weighted mean of CMS's preliminary target prices for those DRGs in the hospital's census division, and the
target amount is episodes times price, summed. These are estimates: the file omits any hospital-DRG cell under 11
discharges, has no outpatient cases (TEAM also covers outpatient joint replacement and spinal fusion), and counts
discharges, not CMS's attributed episodes.

Every float sum is math.fsum, which is correctly rounded on every Python version: the builtin sum() compensates
float rounding from Python 3.12 on and adds left to right before it, and fractional episode counts put products near
half cents, where those last bits move a rounded target by a cent. The episode counts themselves are exact fractions.
"""
from collections import defaultdict
from fractions import Fraction
from math import fsum

# Display order of the five episode categories (the price pin's codes).
CATEGORIES = ("LEJR", "SHFFT", "SPINAL", "CABG", "BOWEL")

# How the data years' spinal fusion cases reach the MS-DRGs CMS prices. The public file has no procedure codes, so each
# MS-DRG's cases move by a share, not by CMS's grouper: national shares, so one hospital's true mix can differ.
#
# FY2025: 453-455 (combined anterior and posterior fusion) were deleted. CMS's counts of FY2023 MedPAR cases, by where
# each went (FY2025 IPPS final rule, table at 89 FR 69046; the same counts again at 69047-69049): one level, not cervical
# -> 402; several levels, not cervical -> 426 (with MCC), 427 (with CC), 428 (without); cervical -> 429 (with MCC) or 430
# (without MCC). 453 was "with MCC", 454 "with CC" and 455 "without", so 453's cervical cases are all of 429 (587) and
# 454's and 455's all of 430 (1,391 + 345 = 1,736, as the rule's own table has it). For 455 the prose at 69046 prints
# 9,763 and 6,879 where the table has 8,787 and 7,855; the table's figures are the ones that equal the rule's later
# totals (16,059 for 402; 7,855 for 428) and its average cost for all of 455, so they are used. The 92 cases of 41,491
# the rule sorts to other spinal fusion MS-DRGs, without saying which, are left out of the shares.
#
# FY2025 also deleted 459 (with MCC) and 460 (without MCC), the other fusions, not cervical: several levels -> 447
# (with MCC) or 448 (without), one level -> 450 (with MCC) or 451 (without). CMS's counts of FY2023 cases are in the
# table at 89 FR 69050 (the prose at 69051 repeats those by levels, not the totals). 459: 3,152 cases, 2,069 reporting
# several levels and 1,098 one. 460: 28,698 cases, 14,677 and 14,058. Those parts are 15 and 37 more than the whole,
# the cases that report both. A case with both goes to several levels: 447-448 sit above 450-451 in the final surgical
# hierarchy (table at 69100), and the rule's totals for 447 and 448 (2,069 and 14,677; 69051-69052) are the full
# several-level counts. So one level gets the rest, 1,083 and 14,021.
#
# Left out, and said so on the Methods page: the final rule also raised cases with a named custom-made device, 427's
# (454's with several levels, 101 cases) to 426 and 460's (26 of several levels, at most 38 of one) to the "with MCC"
# 447 and 450 (69058-69060). FY2027 then moved that device's cases to 523-525, priced above the 427, 448 and 451 used
# here, so the average price is slightly low: by at most 0.17% of spinal target dollars, with every one of them priced
# as 524 (none had an MCC).
CASES_FY2025 = {
    "453": {"402": 791, "426": 2664, "429": 587},
    "454": {"402": 6481, "427": 12498, "430": 1391},
    "455": {"402": 8787, "428": 7855, "430": 345},
    "459": {"447": 2069, "450": 3152 - 2069},
    "460": {"448": 14677, "451": 28698 - 14677},
}
# FY2027: extensive fusions, and fusions with either of two named devices, moved out of 426-428 to the new 523 (with
# MCC), 524 (with CC) and 525 (without). CMS's counts of FY2025 MedPAR cases (FY2027 IPPS final rule, table at 91 FR
# 49603): the cases that stay are its "All other cases" rows. 427's movers have a CC and 428's neither. 426 also held
# cases with a CC and one of the devices (49605): of its 1,079 movers, 837 without that device and 22 with it had an MCC
# (523) and 120 had a CC (524). The rule does not split the other 100 (the device with a second reason to move); they
# go to 524, because its MCC total for 523 (1,613, at 49606) leaves room for at most 33 of them.
CASES_FY2027 = {
    "426": {"426": 2044, "523": 859, "524": 220},
    "427": {"427": 11359, "524": 2000},
    "428": {"428": 7498, "525": 349},
}
# Left as they are, and said so on the Methods page: the few cases that moved to 523-525 from 402, 447, 448, 450 and 451
# (96, 66, 258, 40 and 56 cases, 0.4% to 3.5% of each; 91 FR 49603-49604), because the rule does not give their severity
# by MS-DRG; and 456-458, which are not in REMAPS: they are still MS-DRGs in FY2027 and outside TEAM (42 CFR
# 512.525(d)(4)). 36% of their cases (2,358 of 6,542; 91 FR 49604) moved to 523-525 and so into TEAM; the file can't
# show whose, so none is counted.


def _remaps():
    """{data-year DRG: {FY2027 DRG: share of its cases}}: the FY2025 shares, then the FY2027 ones applied to what they
    give, as exact fractions, so each DRG's shares sum to exactly 1 and a hospital's count stays whole."""
    second = {drg: _shares(cases) for drg, cases in CASES_FY2027.items()}
    out = dict(second)
    for drg, cases in CASES_FY2025.items():
        chained = defaultdict(Fraction)
        for mid, share in _shares(cases).items():
            for target, part in second.get(mid, {mid: Fraction(1)}).items():
                chained[target] += share * part
        out[drg] = dict(chained)
    return {drg: dict(sorted(targets.items())) for drg, targets in sorted(out.items())}


def _shares(cases):
    total = sum(cases.values())
    return {drg: Fraction(n, total) for drg, n in cases.items()}


REMAPS = _remaps()
# FY2027 DRGs created by the FY2027 rule: no data year counts cases under them, so their cells are not "hidden".
NEW_DRGS = frozenset({"523", "524", "525"})

# § 512.550(c)(9): a category with fewer than 31 episodes in the 3-year baseline period is low volume (its spending is
# capped at the target price). The public file has two data years, so their sum is scaled by 3/2 to stand in for
# three baseline years.
LOW_VOLUME_THRESHOLD = 31
BASELINE_SCALE = 1.5

PRICE_PLACES = 2  # target prices to the cent
CATEGORY_PRICE_PLACES = 6  # a weighted mean, kept fine enough that n x price sums to the target within a cent


def price_tables(rows):
    """(prices {drg: {division: price}}, category averages {category: {division: price}}, {drg: category}, derived)
    from the price pin's rows. CMS's per-division category-average rows (average_row 1) are the averages; a category
    without them gets the plain mean of its DRG prices in each division and is listed in `derived` (sorted)."""
    prices, avg, drg_category = defaultdict(dict), defaultdict(dict), {}
    for r in rows:
        price = round(float(r["price"]), PRICE_PLACES)
        if r["average_row"] == "1":
            avg[r["category"]][r["division"]] = price
            continue
        if drg_category.setdefault(r["drg"], r["category"]) != r["category"]:
            raise ValueError("price pin: a DRG sits in two categories")
        prices[r["drg"]][r["division"]] = price
    derived = sorted(set(drg_category.values()) - set(avg))
    for cat in derived:
        by_div = defaultdict(list)
        for drg, c in drg_category.items():
            if c == cat:
                for div, p in prices[drg].items():
                    by_div[div].append(p)
        avg[cat] = {div: round(fsum(ps) / len(ps), PRICE_PLACES) for div, ps in sorted(by_div.items())}
    return dict(prices), dict(avg), drg_category, derived


def source_drgs(drg_category):
    """{category: the DRGs a data year counts the category's cases under}: its FY2027 DRGs that existed before FY2027,
    plus the retired DRGs REMAPS sends into it (456-458 are neither: they stay outside TEAM)."""
    out = defaultdict(set)
    for drg, cat in drg_category.items():
        if drg not in NEW_DRGS:
            out[cat].add(drg)
    for old, targets in REMAPS.items():
        cats = {drg_category[t] for t in targets if t in drg_category}
        for cat in cats:
            out[cat].add(old)
    return {cat: tuple(sorted(drgs)) for cat, drgs in out.items()}


def allocate(cells, drg_category):
    """{category: {FY2027 DRG: episodes}} from one hospital's {drg: discharges} in a data year: direct DRGs as they
    are, the ones CMS has since redrawn through REMAPS (exact fractions). DRGs outside TEAM are ignored."""
    out = defaultdict(lambda: defaultdict(Fraction))
    for drg, n in cells.items():
        for target, share in (REMAPS.get(drg) or {drg: 1}).items():
            cat = drg_category.get(target)
            if cat is not None:
                out[cat][target] += n * share
    return {cat: dict(alloc) for cat, alloc in out.items()}


def episode_count(alloc):
    """A category's episodes, a whole number: each data-year DRG's shares sum to 1 and land in one category."""
    n = sum(alloc.values())
    if n != int(n):
        raise ValueError("episodes: a category's count is not whole")
    return int(n)


def hidden_cells(cells, sources):
    """{category: how many of its source DRG cells are absent from the file} (each absent cell is 0 to 10
    discharges)."""
    return {cat: sum(1 for d in drgs if d not in cells) for cat, drgs in sources.items()}


def is_low_volume(n_prior, n_latest):
    """§ 512.550(c)(9), approximated: the two data years' episodes, scaled to three years, under the threshold."""
    return (n_prior + n_latest) * BASELINE_SCALE < LOW_VOLUME_THRESHOLD


def category_price(alloc, prices, division, average):
    """The episode-weighted mean of the division's DRG prices over `alloc` ({drg: episodes}); `average` (the category
    average) when there are no episodes."""
    n = fsum(alloc.values())
    if not n:
        return average
    return round(fsum(k * prices[d][division] for d, k in alloc.items()) / n, CATEGORY_PRICE_PLACES)


def target_amount(allocs, prices, division):
    """Σ episodes x price over every category's DRGs ({category: {drg: episodes}}), to the cent."""
    return round(fsum(k * prices[d][division] for alloc in allocs.values() for d, k in alloc.items()), PRICE_PLACES)
