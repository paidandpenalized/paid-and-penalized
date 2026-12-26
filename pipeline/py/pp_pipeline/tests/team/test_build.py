"""The TEAM build (pp_engine.team, pp_pipeline.emit_team): the method's units on synthetic inputs with invented CCNs,
then the whole build from the pins, recounted rule by rule here. Failure messages name no hospital, CCN or dollar
figure."""
import functools
import math
import operator
import unittest
from collections import Counter
from fractions import Fraction

from pp_engine.schema import validate
from pp_engine.team import episodes, quality, status
from pp_engine.team.build import MEASURES, default_ccn, division_of, other_ipps, participant_quality, quality_tables
from pp_pipeline.emit_team import QUALITY, quality_periods
from pp_pipeline.files import load_schemas, read_pinned_csv
from pp_pipeline.tests.team.helpers import fresh, pins


def pins_quality_rows():
    """The quality pin's rows as read (measure, start, end and the rest)."""
    return read_pinned_csv(QUALITY)


def price_rows(cells):
    """Price rows from (category, drg, division, price, average_row) tuples."""
    return [{"category": c, "drg": d, "division": v, "price": p, "average_row": a} for c, d, v, p, a in cells]


class Episodes(unittest.TestCase):
    SPINAL = ("402", "426", "427", "428", "429", "430", "447", "448", "450", "451", "523", "524", "525")
    DRG_CATEGORY = {**{d: "SPINAL" for d in SPINAL}, "469": "LEJR"}

    def test_redrawn_drgs_move_by_cmss_shares_and_the_count_stays_whole(self):
        # A hospital with as many cases as CMS counted in 455 (table at 89 FR 69046) gets CMS's own split, its
        # several-level cases then split again by the FY2027 counts (91 FR 49603).
        alloc = episodes.allocate({"455": 8787 + 7855 + 345}, self.DRG_CATEGORY)["SPINAL"]
        self.assertEqual(alloc["402"], 8787)
        self.assertEqual(alloc["430"], 345)
        self.assertEqual(alloc["428"], Fraction(7855 * 7498, 7847))
        self.assertEqual(alloc["525"], Fraction(7855 * 349, 7847))
        # The same for 459 (89 FR 69050): several levels, then the rest, none of it moved again.
        alloc = episodes.allocate({"459": 3152, "460": 28698}, self.DRG_CATEGORY)["SPINAL"]
        self.assertEqual(alloc, {"447": 2069, "450": 1083, "448": 14677, "451": 14021})
        cells = {"453": 11, "454": 13, "455": 17, "459": 11, "426": 12, "427": 19, "469": 40, "999": 50}
        alloc = episodes.allocate(cells, self.DRG_CATEGORY)
        self.assertEqual(alloc["LEJR"], {"469": 40})
        self.assertEqual(alloc["SPINAL"]["447"], Fraction(11 * 2069, 3152))
        self.assertEqual(episodes.episode_count(alloc["SPINAL"]), 11 + 13 + 17 + 11 + 12 + 19)
        self.assertIsInstance(episodes.episode_count(alloc["SPINAL"]), int)
        with self.assertRaises(ValueError):
            episodes.episode_count({"447": 5.5})

    def test_the_case_counts_reconcile_with_cmss_own_totals(self):
        # FY2025 rule: each DRG's sorted cases (69046), the new DRGs' totals (69047-69049).
        old = episodes.CASES_FY2025
        self.assertEqual([sum(old[d].values()) for d in ("453", "454", "455")], [4042, 20370, 16987])
        into = Counter()
        for drg in ("453", "454", "455"):
            into.update(old[drg])
        self.assertEqual(dict(into), {"402": 16059, "426": 2664, "427": 12498, "428": 7855, "429": 587, "430": 1736})
        # 459 and 460: all their cases (69050); 447 and 448 by severity (2,069 with MCC, 8,695 with CC and 5,982 without)
        # and together (16,746), both at 69051.
        self.assertEqual([sum(old[d].values()) for d in ("459", "460")], [3152, 28698])
        self.assertEqual((old["459"]["447"], old["460"]["448"]), (2069, 8695 + 5982))
        self.assertEqual(old["459"]["447"] + old["460"]["448"], 16746)
        # The one-level share is what the several-level one leaves: CMS's own one-level counts (1,098 and 14,058) also hold
        # the cases that report both. Those cases' average cost, solved from the table's averages, is a plausible one.
        for whole, avg, several, avg_several, one, avg_one in ((3152, 53192, 2069, 57209, 1098, 46031),
                                                               (28698, 32586, 14677, 36932, 14058, 28110)):
            both = several + one - whole
            self.assertIn(both, (15, 37))
            cost = (several * avg_several + one * avg_one - whole * avg) / both
            self.assertTrue(avg < cost < 2 * avg, cost)
        # FY2027 rule: every case in 426-428 (49603), and no more to 523-525 than the rule's totals for them (49606).
        new = episodes.CASES_FY2027
        self.assertEqual({d: sum(t.values()) for d, t in new.items()}, {"426": 3123, "427": 13359, "428": 7847})
        # With what 456-458 sent (671, 1,519 and 168; 49604), what is left is under the 516 cases of the other five.
        moved = [1613 - 859 - 671, 3997 - 220 - 2000 - 1519, 692 - 349 - 168]
        self.assertTrue(all(n >= 0 for n in moved))
        self.assertEqual(sum(moved), 96 + 66 + 258 + 40 + 56)

    def test_456_to_458_are_outside_team(self):
        for drg in ("456", "457", "458"):
            self.assertNotIn(drg, episodes.REMAPS)
            self.assertEqual(episodes.allocate({drg: 30}, self.DRG_CATEGORY), {})

    def test_every_remap_target_is_a_priced_drg_of_one_category(self):
        _, _, drg_category, _ = episodes.price_tables(pins().price_rows)
        for source, targets in episodes.REMAPS.items():
            self.assertEqual(sum(targets.values()), 1)  # exact fractions
            self.assertTrue(set(targets) <= set(drg_category), source)
            self.assertEqual(len({drg_category[t] for t in targets}), 1, source)
            self.assertIn(drg_category.get(source), (None, *{drg_category[t] for t in targets}), source)

    def test_hidden_counts_the_source_cells_absent_from_the_file(self):
        sources = episodes.source_drgs(self.DRG_CATEGORY)
        # The priced DRGs but 523-525 (new in FY2027: no data year counts cases under them), and the five deleted or
        # redefined ones that lead to them; never 456-458, whose cases are not counted.
        self.assertEqual(set(sources["SPINAL"]), set(self.SPINAL) - {"523", "524", "525"} | {"453", "454", "455", "459", "460"})
        hidden = episodes.hidden_cells({"426": 12, "456": 30}, sources)
        self.assertEqual(hidden["SPINAL"], len(sources["SPINAL"]) - 1)
        self.assertEqual(hidden["LEJR"], 1)

    def test_low_volume_scales_two_years_to_three(self):
        threshold, factor = episodes.LOW_VOLUME_THRESHOLD, episodes.BASELINE_SCALE
        self.assertTrue(episodes.is_low_volume(0, 0))
        below = (threshold / factor) - 1
        self.assertTrue(episodes.is_low_volume(below, 0))
        self.assertFalse(episodes.is_low_volume(threshold, 0))
        self.assertFalse(episodes.is_low_volume(10, 11))  # 21 x 1.5 = 31.5
        self.assertTrue(episodes.is_low_volume(10, 10))  # 20 x 1.5 = 30
        self.assertTrue(episodes.is_low_volume(10.5, 10))  # 20.5 x 1.5 = 30.75 (split counts)

    def test_category_price_is_episode_weighted_and_falls_back_to_the_average(self):
        prices = {"447": {"1": 100.0}, "450": {"1": 200.0}}
        self.assertAlmostEqual(episodes.category_price({"447": 3, "450": 1}, prices, "1", 999.0), 125.0)
        self.assertEqual(episodes.category_price({}, prices, "1", 999.0), 999.0)

    def test_sums_are_correctly_rounded_so_every_python_version_agrees(self):
        # Python 3.12 made the builtin sum() compensate float rounding; 3.9's adds left to right. Half-episode counts
        # put products on half cents, where those last bits decide the rounding: on this case a plain left-to-right
        # sum rounds a cent higher than the correctly rounded one (math.fsum), which the build must use.
        prices = {"447": {"1": 78.35}, "450": {"1": 57.39}, "451": {"1": 15.81}}
        alloc = {"447": 0.5, "450": 0.5, "451": 1.5}
        terms = [k * prices[d]["1"] for d, k in alloc.items()]
        exact = math.fsum(terms)
        self.assertNotEqual(round(functools.reduce(operator.add, terms), 2), round(exact, 2), "the case is adversarial")
        backwards = dict(reversed(list(alloc.items())))
        for a in (alloc, backwards):
            self.assertEqual(episodes.target_amount({"SPINAL": a}, prices, "1"), round(exact, 2))
            self.assertEqual(episodes.category_price(a, prices, "1", 0.0),
                             round(exact / math.fsum(alloc.values()), episodes.CATEGORY_PRICE_PLACES))

    def test_price_tables_keep_cms_averages_and_derive_a_missing_one(self):
        rows = price_rows([("LEJR", "469", "1", "100.004", "0"), ("LEJR", "470", "1", "50", "0"),
                           ("LEJR", "All", "1", "70.5", "1"), ("SPINAL", "447", "1", "300", "0"),
                           ("SPINAL", "450", "1", "100", "0")])
        prices, avg, drg_category, derived = episodes.price_tables(rows)
        self.assertEqual(prices["469"], {"1": 100.0})  # to the cent
        self.assertEqual(avg["LEJR"], {"1": 70.5})
        self.assertEqual(avg["SPINAL"], {"1": 200.0})  # a pure {division: price} map: no flag among the prices
        self.assertEqual(derived, ["SPINAL"])
        self.assertEqual(drg_category, {"469": "LEJR", "470": "LEJR", "447": "SPINAL", "450": "SPINAL"})


class Quality(unittest.TestCase):
    def test_lower_is_better_and_ties_take_the_higher_percentile(self):
        cohort = [1.0, 2.0, 2.0, 3.0]
        pct = functools.partial(quality.percentile, cohort=sorted(cohort))
        self.assertEqual(pct(1.0), 100)  # every other hospital is worse
        self.assertEqual(pct(2.0), 66)  # one worse and one tied, of three others
        self.assertEqual(pct(3.0), 0)

    def test_a_value_outside_the_cohort_is_ranked_against_all_of_it(self):
        self.assertEqual(quality.percentile(2.5, sorted([1.0, 2.0, 3.0, 4.0]), in_cohort=False), 50)

    def test_percentiles_for_a_cohort(self):
        self.assertEqual(quality.percentiles({"990001": 5.0, "990002": 5.0}), {"990001": 100, "990002": 100})

    def test_the_cohort_is_the_hospitals_team_could_include(self):
        # Every open IPPS hospital with a value, outside Maryland and leaving out IHS and tribal hospitals (the hospitals
        # TEAM's rules could make participants, closer to CMS's cohort); a hospital outside it is still ranked against it.
        kept = hosp("990001")
        left_out = [hosp("990002", state="MD"), hosp("990003", types=["IHS"]), hosp("990004", ownDetail="Tribal"),
                    hosp("990005", inactive=True), hosp("990006", ipps=False)]
        values = {m: {h["ccn"]: 1.0 + i for i, h in enumerate([kept, *left_out])} for m in MEASURES}
        values = {m: {**v, "990007": 9.0} for m, v in values.items()}
        tables = quality_tables(values, [kept, *left_out, hosp("990007")])
        for m in MEASURES:
            cohort, pcts = tables[m]
            self.assertEqual(cohort, [1.0, 9.0])
            self.assertEqual(set(pcts), {"990001", "990007"})
        # A hospital outside the cohort is ranked against all of it: 990003's 3.0 beats one of the two.
        self.assertEqual(participant_quality("990003", values, tables)["hybrid_hwr"], {"value": 3.0, "pct": 50})

    def test_a_measure_with_no_other_hospital_to_rank_against_is_null(self):
        # A cohort of one (the hospital itself), or an empty one, leaves no percentile: the measure is null, as for a
        # hospital with no public value, never {value, pct: null}.
        values = {m: {} for m in MEASURES}
        values["hybrid_hwr"]["990001"] = 5.0
        values["iscmr"]["990002"] = 7.0  # not IPPS, so outside the cohort, which is then empty
        hospitals = [hosp("990001"), hosp("990002", ipps=False)]
        tables = quality_tables(values, hospitals)
        self.assertEqual(participant_quality("990001", values, tables), {"hybrid_hwr": None, "iscmr": None})
        self.assertEqual(participant_quality("990002", values, tables), {"hybrid_hwr": None, "iscmr": None})


def hosp(ccn, **kw):
    base = {"ccn": ccn, "state": "ZZ", "kind": "acute", "ipps": True, "types": [], "ownDetail": None, "urban": True}
    return {**base, **kw}


class Status(unittest.TestCase):
    AREA = status.Area(counties={"99001"}, states={"ZZ"})

    def code(self, h, listed=None, cjrx=(), place="99001"):
        return status.status_of(h, listed, set(cjrx), {h["ccn"]: place} if place else {}, self.AREA)

    def test_the_list_comes_first(self):
        on = {"participation": "mandatory", "start": "2026-01-01", "end": "2030-12-31"}
        self.assertEqual(self.code(hosp("990001"), on), ["in", "mandatory"])
        self.assertEqual(self.code(hosp("990001"), {**on, "start": status.PY2_START}), ["in27", status.PY2_START])
        self.assertEqual(self.code(hosp("990001"), {**on, "end": "2026-02-01"}), ["ended", "2026-02-01"])

    def test_a_leaver_on_the_cjrx_list_keeps_both(self):
        ended = {"participation": "mandatory", "start": "2026-01-01", "end": "2026-02-01"}
        self.assertEqual(self.code(hosp("990001"), ended, cjrx=["990001"]), ["cjrx", ["ended", "2026-02-01"]])

    def test_a_current_participant_on_the_cjrx_list_fails_the_build(self):
        on = {"participation": "mandatory", "start": "2026-01-01", "end": "2030-12-31"}
        for listed in (on, {**on, "start": status.PY2_START}):
            with self.assertRaises(ValueError):
                self.code(hosp("990001"), listed, cjrx=["990001"])

    def test_reasons_off_the_list(self):
        self.assertEqual(self.code(hosp("990001", state="MD")), ["maryland", None])
        self.assertEqual(self.code(hosp("990001"), place="99002"), ["outside", "acute"])
        self.assertEqual(self.code(hosp("990001", kind="psychiatric", ipps=False)), ["in_area_kind", "psychiatric"])
        # An acute or unknown kind that isn't IPPS-paid (closed, converted): the kind is no reason, so a code of its own.
        self.assertEqual(self.code(hosp("990001", ipps=False)), ["in_area_other", "acute"])
        self.assertEqual(self.code(hosp("990001", kind="unknown", ipps=False)), ["in_area_other", "unknown"])
        self.assertEqual(self.code(hosp("990001", types=["IHS"])), ["ihs", None])
        self.assertEqual(self.code(hosp("990001", ownDetail="Tribal")), ["ihs", None])
        self.assertEqual(self.code(hosp("990001")), ["unlisted", None])

    def test_an_unplaced_county_is_outside_only_where_its_state_has_no_area(self):
        self.assertEqual(self.code(hosp("990001"), place=None), ["area_unknown", None])
        self.assertEqual(self.code(hosp("990001", state="YY", kind="critical_access"), place=None),
                         ["outside", "critical_access"])

    def test_cjrx_wraps_the_reason(self):
        self.assertEqual(self.code(hosp("990001"), cjrx=["990001"], place="99002"), ["cjrx", ["outside", "acute"]])
        self.assertEqual(self.code(hosp("990001"), cjrx=["990001"]), ["cjrx", ["unlisted", None]])

    PARTICIPANTS = [{"ccn": "990001", "cbsa": "11110", "participation": "mandatory"},  # a metro with divisions
                    {"ccn": "990002", "cbsa": "22220", "participation": "mandatory"},  # a micropolitan area
                    {"ccn": "990003", "cbsa": "33330", "participation": "voluntary"}]
    CROSSWALK = [{"fips": f"9900{i}", "state": "ZZ" if i < 5 else "YY"} for i in range(1, 8)]
    # The delineation's CBSA for each county: 99001-99002 two divisions of 11110, 99003-99004 the micropolitan
    # area's central and outlying counties, 99005 the voluntary participant's CBSA; 99006 and 99007 in no CBSA.
    CBSA_OF = {"99001": "11110", "99002": "11110", "99003": "22220", "99004": "22220", "99005": "33330"}

    def test_a_selected_area_is_every_county_the_delineation_puts_in_a_selected_cbsa(self):
        placed = {"990001": "99001", "990002": "99003", "990003": "99005"}
        area = status.selected_area(self.PARTICIPANTS, self.CROSSWALK, self.CBSA_OF, placed,
                                    {"990001": "ZZ", "990002": "ZZ", "990003": "YY"})
        # Another division's county and an outlying micropolitan county are in; not 99005 (voluntary only).
        self.assertEqual(area.counties, {"99001", "99002", "99003", "99004"})
        self.assertEqual(area.states, {"ZZ"})
        self.assertEqual(status.list_cbsa_mismatches(self.PARTICIPANTS, self.CBSA_OF, placed), [])

    def test_a_participant_the_delineation_places_elsewhere_still_counts_its_county(self):
        # A mandatory participant is in TEAM by definition: its own county counts as in its list CBSA even where the
        # delineation puts that county in another CBSA, or in none. The check names it.
        placed = {"990001": "99006", "990002": "99003"}
        area = status.selected_area(self.PARTICIPANTS, self.CROSSWALK, self.CBSA_OF, placed, {})
        self.assertEqual(area.counties, {"99001", "99002", "99003", "99004", "99006"})
        self.assertEqual(status.list_cbsa_mismatches(self.PARTICIPANTS, self.CBSA_OF, placed), ["990001"])
        voluntary_elsewhere = {"990003": "99007"}  # only mandatory participants are checked
        self.assertEqual(status.list_cbsa_mismatches(self.PARTICIPANTS, self.CBSA_OF, voluntary_elsewhere), [])


class ProgramPage(unittest.TestCase):
    def test_other_ipps_hospitals_are_open_acute_ipps_ones_outside_maryland_and_not_in_team(self):
        hospitals = [hosp("990001"), hosp("990002"), hosp("990003", inactive="2025-01-01"), hosp("990004", state="MD"),
                     hosp("990005", kind="critical_access", ipps=False), hosp("990006"), hosp("990007"),
                     hosp("990008")]
        codes = {"990001": ["in", "mandatory"], "990002": ["in27", "2027-01-01"], "990003": ["unlisted", None],
                 "990004": ["maryland", None], "990005": ["outside", "critical_access"],
                 "990006": ["ended", "2026-02-01"], "990007": ["cjrx", ["outside", "acute"]],
                 "990008": ["outside", "acute"]}
        # In TEAM (in, in27) is filled on the map, so not here; a leaver, a CJR-X hospital and one outside every area are.
        self.assertEqual(other_ipps(hospitals, codes), ["990006", "990007", "990008"])


class Divisions(unittest.TestCase):
    def test_territories_take_the_pacific_division_and_an_unknown_state_raises(self):
        pacific = division_of("CA")
        for territory in ("AS", "GU", "MP", "PR", "VI"):
            self.assertEqual(division_of(territory), pacific, territory)
        self.assertEqual(division_of("ME"), 1)
        with self.assertRaises(ValueError):
            division_of("ZZ")


class Placement(unittest.TestCase):
    def test_counties_by_fips_name_then_city(self):
        crosswalk = [{"fips": "99001", "county": "SAINT LUCIE", "state": "ZZ", "cbsa": ""},
                     {"fips": "99002", "county": "OTHER", "state": "ZZ", "cbsa": ""}]
        hospitals = [hosp("990001", fips="99002", county="Other County", city="A"),
                     hosp("990002", fips=None, county="St. Lucie County", city="B"),
                     hosp("990003", fips=None, county="Old County", city="A"),
                     hosp("990004", fips=None, county=None, city="Nowhere", lat=None, lon=None)]
        placed, routes = status.place_counties(hospitals, crosswalk, shapes=None)
        self.assertEqual(placed, {"990001": "99002", "990002": "99001", "990003": "99002"})
        self.assertEqual(routes, {"990001": "fips", "990002": "name", "990003": "city"})


@functools.lru_cache(maxsize=None)
def allocations():
    """{ccn: {category: {FY2027 DRG: episodes}}} for the latest data year (the target's episodes)."""
    p = pins()
    _, _, drg_category, _ = episodes.price_tables(p.price_rows)
    return {r["ccn"]: episodes.allocate(p.latest.get(r["ccn"], {}), drg_category) for r in p.participants}


class WholeBuild(unittest.TestCase):
    def test_the_schema_validates_and_every_code_is_in_its_enum(self):
        schemas = load_schemas()
        schema = schemas["team.schema.json"]
        self.assertEqual(validate(schema, fresh(), schemas), [])
        code_schema = schema["$defs"]["statusCode"]
        for code, arg in fresh()["status"].values():
            inner = arg[0] if code == "cjrx" else code
            self.assertEqual(validate(code_schema, code, schemas) + validate(code_schema, inner, schemas), [])

    def test_category_averages_are_prices_only_and_the_derived_ones_are_listed(self):
        doc = fresh()
        for cat, by_div in doc["categoryAvg"].items():
            for div, price in by_div.items():
                self.assertRegex(div, r"^[1-9]$", cat)
                self.assertIsInstance(price, float, cat)
        cms = {r["category"] for r in pins().price_rows if r["average_row"] == "1"}
        self.assertEqual(doc["categoryAvgDerived"], [c for c in episodes.CATEGORIES if c not in cms])
        schemas = load_schemas()
        flagged = {**doc, "categoryAvg": {**doc["categoryAvg"], "SPINAL": {**doc["categoryAvg"]["SPINAL"], "derived": True}}}
        self.assertNotEqual(validate(schemas["team.schema.json"], flagged, schemas), [])

    def test_every_master_hospital_has_one_status(self):
        master = pins().hospitals
        self.assertEqual(set(fresh()["status"]), {h["ccn"] for h in master})
        self.assertEqual(sum(Counter(c for c, _ in fresh()["status"].values()).values()), len(master))

    def test_each_codes_count_equals_a_recount_by_its_rule(self):
        p = pins()
        listed = {r["ccn"]: r for r in p.participants}
        by_ccn = {h["ccn"]: h for h in p.hospitals}
        on_list = [listed[c] for c in by_ccn if c in listed]
        start = status.PY2_START
        expect, cjrx = Counter(), Counter()
        ended = [r for r in on_list if r["end"] < start]
        expect["ended"] = sum(r["ccn"] not in p.cjrx for r in ended)
        cjrx["ended"] = expect["cjrx"] = len(ended) - expect["ended"]
        expect["in27"] = sum(r["end"] >= start and r["start"] >= start for r in on_list)
        expect["in"] = sum(r["end"] >= start and r["start"] < start for r in on_list)
        # Off the list: the area is recomputed here from the pins (the delineation's county CBSAs, the selected CBSAs,
        # the mandatory participants' counties); county placement is the build's (tested above on synthetic rows).
        placed, _ = status.place_counties(p.hospitals, p.crosswalk, p.shapes)
        mandatory = [r for r in p.participants if r["participation"] == "mandatory"]
        selected = {r["cbsa"] for r in mandatory}
        area = {x["fips"] for x in p.delineation if x["cbsa"] in selected} | {
            placed[r["ccn"]] for r in mandatory if r["ccn"] in placed}
        state_of = {x["fips"]: x["state"] for x in p.crosswalk}
        area_states = {state_of[f] for f in area} | {by_ccn[r["ccn"]]["state"] for r in mandatory if r["ccn"] in by_ccn}
        for ccn, h in by_ccn.items():
            if ccn in listed:
                continue
            f = placed.get(ccn)
            if h["state"] == "MD":
                reason = "maryland"
            elif f is None:
                reason = "outside" if h["state"] not in area_states else "area_unknown"
            elif f not in area:
                reason = "outside"
            elif not (h["kind"] == "acute" and h["ipps"]):
                reason = "in_area_other" if h["kind"] in ("acute", "unknown") else "in_area_kind"
            elif "IHS" in h["types"] or h["ownDetail"] == "Tribal":
                reason = "ihs"
            else:
                reason = "unlisted"
            if ccn in p.cjrx:
                cjrx[reason] += 1
                reason = "cjrx"
            expect[reason] += 1
        got = Counter(c for c, _ in fresh()["status"].values())
        self.assertEqual(dict(got), dict(+expect))
        got_cjrx = Counter(arg[0] for c, arg in fresh()["status"].values() if c == "cjrx")
        self.assertEqual(dict(got_cjrx), dict(+cjrx))

    def test_every_mandatory_participants_county_is_in_its_list_cbsa(self):
        # The delineation and CMS's list agree: the county each mandatory participant is placed in is, by the
        # delineation, in the participant's list CBSA. Failure messages give counts only.
        p = pins()
        placed, _ = status.place_counties(p.hospitals, p.crosswalk, p.shapes)
        cbsa_of = {x["fips"]: x["cbsa"] for x in p.delineation}
        mandatory = [r for r in p.participants if r["participation"] == "mandatory"]
        differ = sum(r["ccn"] in placed and cbsa_of.get(placed[r["ccn"]]) != r["cbsa"] for r in mandatory)
        self.assertEqual(differ, 0, f"{differ} mandatory participant(s) placed in a county outside their list CBSA")
        checked = sum(r["ccn"] in placed for r in mandatory)
        self.assertGreater(checked, 0, "no mandatory participant placed")

    def test_ended_participants_are_not_active(self):
        for r in fresh()["participants"]:
            self.assertEqual(r["active"], r["end"] >= status.PY2_START, "a participant's active flag")

    def test_every_active_target_is_the_sum_of_episodes_times_price(self):
        doc = fresh()
        prices = doc["prices"]
        allocated = allocations()
        checked = 0
        for r in doc["participants"]:
            if not r["active"]:
                continue
            by_category = sum(c["n"] * c["price"] for c in r["cats"].values())
            by_drg = sum(n * prices[d][str(r["division"])] for alloc in allocated[r["ccn"]].values()
                         for d, n in alloc.items())
            self.assertAlmostEqual(r["target"], by_category, delta=0.01, msg="target vs categories")
            self.assertAlmostEqual(r["target"], by_drg, delta=0.01, msg="target vs DRGs")
            checked += 1
        self.assertGreater(checked, 0)

    def test_a_category_without_episodes_carries_the_category_average(self):
        doc = fresh()
        for r in doc["participants"]:
            for cat, c in r["cats"].items():
                if c["n"] == 0:
                    self.assertEqual(c["price"], doc["categoryAvg"][cat][str(r["division"])], "an empty category's price")

    def test_the_default_hospital_follows_the_rule(self):
        doc = fresh()
        pool = sorted((r for r in doc["participants"]
                       if r["participation"] == "mandatory" and r["active"] and not r["track2Flags"]
                       and sum(c["n"] > 0 for c in r["cats"].values()) >= 4),
                      key=lambda r: (r["target"], r["ccn"]))
        self.assertTrue(pool)
        self.assertEqual(doc["defaultCcn"], pool[(len(pool) - 1) // 2]["ccn"])
        self.assertEqual(default_ccn(doc["participants"]), doc["defaultCcn"])

    def test_each_participant_carries_its_list_cbsa_name(self):
        listed = {r["ccn"]: r["cbsa_name"] for r in pins().participants}
        named = 0
        for r in fresh()["participants"]:
            self.assertEqual(r["cbsaName"], listed[r["ccn"]], "a participant's CBSA name")
            named += bool(r["cbsaName"])
        self.assertGreater(named, 0, "no participant has a CBSA name")

    def test_a4_every_listed_ccn_is_a_participant_or_a_recorded_miss(self):
        doc = fresh()
        listed = {r["ccn"] for r in pins().participants}
        got = {r["ccn"] for r in doc["participants"]}
        self.assertEqual(got | set(doc["a4"]["teamMissing"]), listed)
        self.assertEqual(got & set(doc["a4"]["teamMissing"]), set())
        master = {h["ccn"] for h in pins().hospitals}
        self.assertEqual(doc["a4"]["cjrxMissing"], len(pins().cjrx - master))

    def test_quality_values_and_percentiles(self):
        doc = fresh()
        for r in doc["participants"]:
            for measure in ("hybrid_hwr", "iscmr"):
                q = r["quality"][measure]
                self.assertEqual(q is None, r["ccn"] not in pins().quality[measure], "a missing value is null")
                if q is not None:
                    self.assertTrue(0 <= q["pct"] <= 100)

    def test_the_program_pages_counts_come_from_the_pins(self):
        doc, p = fresh(), pins()
        self.assertEqual(doc["counts"]["listed"], len(p.participants))
        self.assertEqual(doc["counts"]["listed"], len(doc["participants"]) + len(doc["a4"]["teamMissing"]))
        self.assertEqual(doc["counts"]["selectedAreas"],
                         len({r["cbsa"] for r in p.participants if r["participation"] == "mandatory"}))
        self.assertEqual(doc["counts"]["cjrxListed"], len(p.cjrx))
        self.assertEqual(doc["otherIpps"], other_ipps(p.hospitals, doc["status"]))
        self.assertTrue(set(doc["otherIpps"]) <= set(doc["status"]))

    def test_the_method_block_states_the_builds_own_choices_and_checks(self):
        # What Methods prints from the file rather than typing: the DRG remaps and the low-volume scale (the engine's
        # constants), each measure's cohort size and the public file's period, and the list-CBSA check's counts.
        doc, p = fresh(), pins()
        method = doc["method"]
        self.assertEqual(method["remaps"], {d: {t: float(x) for t, x in to.items()} for d, to in episodes.REMAPS.items()})
        self.assertEqual(method["baselineScale"], episodes.BASELINE_SCALE)
        # The cohort, recounted: open IPPS hospitals outside Maryland, neither IHS nor tribal.
        cohort = {h["ccn"] for h in p.hospitals if h["ipps"] and not h.get("inactive") and h["state"] != "MD"
                  and "IHS" not in h["types"] and h.get("ownDetail") != "Tribal"}
        for m in MEASURES:
            self.assertEqual(method["cohort"][m], sum(c in cohort for c in p.quality[m]), m)
            self.assertGreater(method["cohort"][m], 0, m)
        rows = pins_quality_rows()
        for m in MEASURES:
            periods = {(r["start"], r["end"]) for r in rows if r["measure"] == m}
            self.assertEqual(periods, {(method["qualityPeriods"][m]["start"], method["qualityPeriods"][m]["end"])}, m)
        placed, _ = status.place_counties(p.hospitals, p.crosswalk, p.shapes)
        cbsa_of = {x["fips"]: x["cbsa"] for x in p.delineation}
        mandatory = [r for r in p.participants if r["participation"] == "mandatory"]
        self.assertEqual(method["areaCheck"], {
            "mandatory": len(mandatory),
            "placed": sum(r["ccn"] in placed for r in mandatory),
            "mismatched": len(status.list_cbsa_mismatches(p.participants, cbsa_of, placed)),
        })

    def test_one_period_per_measure_or_the_build_stops(self):
        rows = [{"measure": "hybrid_hwr", "start": "2024-07-01", "end": "2025-06-30"},
                {"measure": "hybrid_hwr", "start": "2023-07-01", "end": "2025-06-30"}]
        with self.assertRaises(ValueError):
            quality_periods(rows)
        self.assertEqual(quality_periods(rows[:1]), {"hybrid_hwr": {"start": "2024-07-01", "end": "2025-06-30"}})

    def test_meta_comes_from_the_manifest(self):
        meta = fresh()["meta"]
        self.assertEqual(meta["mupYears"], sorted(meta["mupYears"]))
        self.assertEqual(len(meta["mupYears"]), 2)
        for key in ("listAsOf", "cjrxAsOf", "pricesDated", "qualityReleased"):
            self.assertRegex(meta[key], r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")


if __name__ == "__main__":
    unittest.main()
