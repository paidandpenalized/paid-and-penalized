# Methods log

One heading per site methods version. A change that moves a site's emitted numbers for any reason other than
new source data bumps that site's `methods_version` and adds its heading here; a fix of an error gets a dated
entry under `corrections/` instead. CI's change gate looks for one of these (or a re-pin) whenever emitted data
changes, and a test requires the newest heading to match the emitted `methods_version`.

## hacrp methods_version 1 (2026-10-20)
- `data/emitted/hacrp/fy2026/hacrp.json` holds CMS's published FY2026 values for every hospital in the file,
  unchanged: numbers parsed from CMS's text, the text itself kept verbatim.
- It adds the model the what-if and solver use (measure parameters fit from CMS's own value and z pairs; the
  line between CMS's No and Yes decisions) and the per-measure estimate tag.

## hacrp methods_version 2 (2026-10-20)
- No number changes. `source_manifest` now hashes only each pinned input's id and SHA-256, so fixing a
  manifest entry's dates, title or URLs no longer changes the emitted file.

## hacrp-history methods_version 1 (2026-10-22)
- `data/emitted/hacrp-history/fy2026/hacrp_history.json` holds CMS's HACRP hospital file for every program year,
  FY2015 to FY2026, one row per hospital in one shape, CMS's text kept as written: CCN, state, Total HAC Score,
  payment reduction, each listed measure's part (a z-score from FY2018 on; a score in tenths before) and, for years
  scored in domains (FY2015 to FY2019), the two domain scores.
- Earlier years come from CMS's archives: the Provider Data Catalog's quarterly hospital snapshots (FY2019 to FY2025)
  and the Wayback Machine's copies of retired Hospital Compare zips (FY2015 to FY2018). For each year the pin is the
  last version CMS published (several years were reissued with corrections); each member is pinned byte for byte with
  the zip it came from recorded in the manifest (`memberOf`).
- FY2015 and FY2016 files have no payment column; their decisions come from CMS's cut lists (FY2015 IPPS final rule
  Table 17; the FY2016 HAC results file). Hospitals on a cut list that the year's hospital file leaves out are added
  with the list's own total and decision and no parts.
- Period dates are written MM/DD/YYYY whatever form the file used (DD-MON-YY in FY2015, MMDDYYYY in FY2016 and
  FY2017). FY2019's "Not Available" decision is written N/A, as in later years.
- `footnoted` lists, per year, the CCNs whose score or parts CMS footnoted or marked with asterisks. The self-check
  lets a recomputed score miss CMS's only on these rows, and only where CMS used a part its file withholds: a part
  missing from the file, footnoted in its own column, that the published total works out to a valid score for (in its
  year's published range and, in a year scored in tenths, a whole score from 1 to 10). FY2016 has 1 such row, FY2017
  44, most of them Maryland's; they are counted, and any other miss fails the build.
- FY2023 is the year CMS scored no hospital: every total is 0.0000 with no parts, and the pages read it as no score.
- `infections` sums Care Compare's per-hospital infection results for each calendar year with a full-year file
  (CY2017 to CY2019 and CY2021 to CY2024; extracts pinned by `pipeline/py/pp_pipeline/hai_extract.py`): per measure,
  the hospitals with an SIR and their median, and the observed and predicted infections over hospitals with both counts.

## hrrp methods_version 1 (2026-11-04)
- `data/emitted/hrrp/fy2027/hrrp.json` is the first emission of the Readmissions data. Its method is Thirty Day
  Readmissions' at `33d1959` (`pipeline/build_data.py`), unchanged: CMS's FY2027 supplemental file at full precision
  from the Excel workbook, checked against the tab-delimited export and Table 15; ratios, payment weights, the
  neutrality modifier and the peer medians stored with the fewest decimals (at least 6) that reproduce every payment
  adjustment factor and print CMS's 4-decimal values; the base-payment estimate from the impact file and Tables 1A-1B,
  with the Medicare-dependent hospital add-on for the part of the year the status lasts; the FY2013-FY2026 history
  from that site's derived files.
- The body equals that site's own output on `meta` (less `sources` and `whatsNew`), `conditions`, every hospital and
  `history` (a test holds it). Names, locations, beds, teaching, ownership, provider types and Medicare status come
  from the hospital master, which already equals that site's values for every hospital.

## hrrp methods_version 2 (2026-11-04)
- What changed: the Medicare-dependent hospital (MDH) add-on now prices the hospital-specific side with the impact
  file's `CMIV44`, the case mix its variable notes call "generally applicable for SCH and MDH providers paid under
  their Hospital Specific Payment rate". Version 1 used the transfer-adjusted `TACMIV44` on both sides. The federal
  side keeps `TACMIV44`.
- Why: `CMIV44` is the case mix the impact file gives for the payment being compared.
- What did not change: both sides still use the transfer-adjusted case count `CASETA44` (the family dollar estimate
  makes the same assumption, `dollars.hsp_payment`), and the hospital-specific payment is still compared with the
  federal DRG payment alone, as in version 1. The family dollar estimate compares it with the full federal operating
  payment (with IME, DSH and outliers); moving this site to that method is a later change.
- Size: only MDHs' `base` and `pen` move, and the national totals they sum into. The modeled national penalty rises by
  about $5 thousand of $342 million. Of the 101 MDHs whose base moves, 100 rise and one falls; no MDH's base or
  penalty moves by more than 0.7%. 101 of the 164 MDHs now get an add-on, 5 more than in version 1.
- `meta.dollarCheck` is unchanged: Thirty Day Readmissions ran that check on version 1's base estimates, and no base
  has moved by more than 0.7% since.
- Version 1 equals Thirty Day Readmissions' output on every field; a test holds that a build with `TACMIV44` in this one
  place still does, so the case mix is the only difference.

## hrrp methods_version 3 (2026-11-13)
- What changed: the hospital master moved to Care Compare's fall 2026 Hospital General Information file
  (`hgi-2026-11`; hospital methods_version 3), and the star ratings come from it too. The July file (`hgi-2026-07`)
  stays an input: a hospital the newer file dropped keeps its July row and rating, as in the master (no Readmissions
  hospital is in that case now).
- New optional field `careCompareUnlisted: true`: the current Care Compare file doesn't list the hospital, so its page
  has no Care Compare link. One hospital carries it now, 420117, which no Care Compare file lists; its page linked to a
  profile that doesn't exist.
- What moves: names, aliases, ownership, ZIP codes and map points, for the hospitals whose Care Compare row changed
  (hospital methods_version 3 says which points); and the count of map points placed by address, ZIP or county. No
  ratio, factor, penalty or dollar estimate moves.
- Thirty Day Readmissions was built on the July file and keeps its names until its own refresh. The tests compare
  this file with that site's on a build from the July file, which must still match as before; and they hold that the
  newer file moves only the fields Care Compare feeds, and only for the hospitals whose row changed.

## hrrp methods_version 4 (2026-12-15)
- What changed, 1: Medicare-dependent hospital (MDH) status now ends March 31, 2027 (`dollars.MDH_END`), not December
  31, 2026. Section 307 of Division D of H.R. 1520 (the Further Continuing Appropriations, Legislative Branch, Military
  Construction and Veterans Affairs, and Extensions Act, 2027, signed December 12, 2026) put "April 1, 2027" in SSA
  1886(d)(5)(G) in place of "January 1, 2027". The add-on now counts for 182 of FY2027's 365 days, not 92.
- What changed, 2: the MDH add-on compares the hospital-specific payment with the federal operating payment (the federal
  DRG payment plus IME, DSH, operating outliers and uncompensated care; `hrrp.est_federal_operating`), not the federal
  DRG payment alone. That is how the cost report compares them (Worksheet E, Part A, line 47 against line 48; HRRP-31)
  and how the family dollar estimate has always done it (`dollars._parts`, F), so the two estimates now use one formula.
  The IME, DSH and outlier fractions and Factor 3 are the FY2027 impact file's (`TCHOP`, `DSHOPP`, `OUTFACT_F`,
  `UCP_ADJ`, read by `ipps.read_estimate_inputs`); the pool is the FY2027 rule's $7,939,472,850 (91 FR 49821). The
  federal DRG payment the HRRP cut applies to is unchanged: 42 CFR 412.152 keeps IME, DSH and outliers out of the base;
  only the size of the MDH difference moves.
- Size, each against the step before: the new comparison alone moves 95 MDHs' bases, $15.5 million lower in all, and
  the modeled penalty $53,457 lower (no MDH's by more than $5,934). The later end date then raises the base $31.9
  million and the penalty $111,176. Together: base $90.962 billion to $90.978 billion, modeled penalty $341.623 million
  to $341.681 million; 68 of the 164 MDHs get an add-on (101 before). The largest shortfall a full year of status would
  leave falls from 33% to 19%.
- Not changed: every ratio, factor and peer value, and every non-MDH hospital. `meta.dollarCheck` is Thirty Day
  Readmissions' check on version 1's bases and is not rerun. A test still holds that a build with that site's MDH
  method (the transfer-adjusted case mix, the DRG payment alone on the federal side, the December 31, 2026 end date)
  equals that site's file on every field.

## hrrp methods_version 5 (2027-01-01)
- What changed: Medicare-dependent hospital (MDH) status now ends December 31, 2027 (`dollars.MDH_END`), not March 31,
  2027. Section 206 of the Health Care Extenders and Improvement Act (Division A of H.R. 2290, signed December 29, 2026)
  put "January 1, 2028" in SSA 1886(d)(5)(G) in place of "April 1, 2027". FY2027 ends before that, so the add-on now
  counts for all 365 of its days, not 182.
- Size: the base rises $64.9 million, $90.978 billion to $91.043 billion, and the modeled penalty $226,062, $341.681
  million to $341.907 million. The 68 MDHs with an add-on move, of 164; no hospital's penalty rises by more than
  $37,459. `meta.mdh.maxShortfall` is 0: the year is whole, so no extension can add to it.
- Not changed: every ratio, factor and peer value, and every other hospital.

## hospital methods_version 1 (2026-10-20)
- `data/emitted/hospital/fy2027/hospital_master.json` holds one record per CCN listed in Care Compare's Hospital
  General Information, the FY2027 IPPS impact file, or a program file (HACRP FY2026; HRRP FY2027 from Thirty Day
  Readmissions). `fy` is the impact file's year. Name, address, ownership and kind come from Care Compare first,
  then the impact file and the Provider of Services file; IPPS statuses (MDH, SCH, RRC, EACH, IHS), teaching level
  and urban/rural from the impact file; certified beds from Provider of Services, else the impact file's beds.
- Each program gets `inProgram` (CMS's file for that year lists the CCN) and, when not, the first reason that
  applies: a hospital kind not paid under IPPS (`critical_access`, `psychiatric`, `childrens`, `long_term`,
  `rural_emergency`, `federal` for VA and Defense hospitals), `maryland`, `inactive` (Provider of Services shows
  Medicare participation ended), else `not_listed` (CMS's file leaves it out without saying why).
- No location fields yet (coordinates, county, CBSA, region); they come in methods_version 2.

## hospital methods_version 2 (2026-10-20)
- Every record gains a location: `lat`/`lon` (4 decimals), `geo` (where the point came from), `county`, `fips`,
  `cbsa`, `cbsaName`, `region`, `division`. The rules are Thirty Day Readmissions' (pipeline/build_data.py at
  80f3659), so its hospitals' values equal the master's (a test checks every one).
  - **Point:** a geocoded street address (U.S. Census Bureau Geocoder, benchmark Public_AR_Current: TDR's points,
    then one batch request on 2026-10-20 for the hospitals TDR doesn't cover, with the Care Compare address first and
    the Provider of Services address as a second try); else the 2024 ZCTA centroid of the hospital's ZIP; else the
    centroid of the county Care Compare names; else the centroid of the impact file's county (us-atlas 3.0.1).
  - **Stray check:** a street-address point more than 40 km outside the impact file's county is set aside; a ZIP or
    county point that far out is replaced by the impact-file county's centroid and name. Counties missing from the
    atlas aren't checked.
  - **County:** Care Compare's county in the atlas's spelling with its legal suffix (County, Parish, City for an
    independent city; none in AK, DC and the territories), or the impact file's county when Care Compare's name is
    unknown or a kept street address puts the hospital elsewhere. Counties the rules can't check are listed by the
    build, which fails above a set number.
  - **CBSA:** the impact file's geographic labor market area when it is a 5-digit CBSA, named from the FY2027
    county-to-CBSA crosswalk. **Region/division:** the Census Bureau's, from the state.
  - **State** falls back to the impact file's FIPS state when neither Care Compare nor Provider of Services gives one.
  - One change from TDR's rule: American Samoa, Guam, the Northern Mariana Islands and the Virgin Islands take no
    "County" suffix (TDR lists no hospital there).
- `inProgram` now means the hospital is subject to the program's payment adjustment for that file year. HACRP's
  FY2026 file lists Maryland's 43 hospitals with Payment Reduction "N/A"; they are now `inProgram: false` with reason
  `maryland`, as in HRRP (3,012 of 3,055 listed hospitals are in HACRP).
- `schema_version` 2 (the record's new fields are required).

## hospital methods_version 3 (2026-11-13)
- Care Compare's fall 2026 Hospital General Information file (`hgi-2026-11`, released 2026-11-12) replaces the July
  file as the first source of name, address, county, ownership and kind. The universe is unchanged in rule: every CCN
  in the newer Care Compare file, the impact file or a program file.
- **Dropped hospitals keep their last row.** The July file (`hgi-2026-07`) stays an input. A hospital the newer file
  no longer lists, most often one that closed, keeps its July Care Compare row while the impact file or a program
  file still lists it, so a closed hospital in a program file keeps its kind, county and ownership (18 hospitals). The
  earlier file adds no hospital: one that no file lists any more leaves the master (4 critical access hospitals, none
  with a page).
- **Map points.** One Census Geocoder request on 2026-11-13 (`run.py geocode --changed`) for the hospitals outside
  Thirty Day Readmissions' coverage that the newer file added (38) or gave a new address (22): matches replace their
  rows, and a re-addressed hospital with no match drops to its ZIP's centroid rather than keep a point for an address
  Care Compare no longer gives. Every other point is unchanged. A hospital whose point is Thirty Day Readmissions'
  keeps it until that site folds in, even when Care Compare moved its address.
- **New kind, `cancer`.** The newer file adds the type "Dedicated Cancer Care": the hospitals excluded from IPPS as
  cancer hospitals (42 CFR 412.23(f)). They are not paid under IPPS, so neither program applies; their reason code
  is `cancer`, tried with the other kinds before `federal`.
- The county gate allows 38 unchecked counties, one more than before: a DC hospital new in the newer file whose county
  "THE DISTRICT" takes the impact file's name, as its DC neighbors' do.

## hospital methods_version 4 (2026-12-15)
- **What changed.** Every record gains two fields from the FY2027 IPPS impact file, and `schema_version` moves to 3:
  - `sec401`: the impact file's "Section 401 Hospital" flag (true when Y): a hospital CMS reclassifies as rural for
    payment under 42 CFR 412.103, wherever it sits. Null for a hospital the impact file doesn't list.
  - `bedsCr`: the impact file's own bed count, from the cost report (null when absent or zero), kept beside `beds`,
    which stays the Provider of Services certified count first.
- **Why.** `urban` is geographic (URGEO), so a hospital in an urban county that CMS pays as rural read as plain
  "Urban" on its page; with `sec401` the page can say it is paid as rural. Certified beds can exceed the bed count CMS
  uses for a Medicare-dependent hospital's 100-bed limit (42 CFR 412.108(a)(1)(ii), beds as counted under 412.105(b)),
  so a page needs the impact file's count to say the two differ.
- **What moves.** No existing field changes. 884 hospitals carry `sec401` true, 866 of them in an urban area (the 18
  others already read rural); 3,075 carry `bedsCr`, which differs from `beds` for 2,668. No other emitted file copies
  these fields.
- **Also: five more hospitals.** The master now also takes every CCN in the family dollar estimate's year's
  Readmissions supplemental file and value-based purchasing Table 16B (FY2026: `hrrp-supplemental-fy2026`,
  `hvbp-table16b-fy2026`, new sources), because the estimate now prices those hospitals too (dollars methods_version 5)
  and every priced hospital needs a record. Five were in no other source (010102, 110153, 200052, 330144, 450498): their
  names, places and status come from the Provider of Services file like any hospital Care Compare doesn't list. The
  master goes from 5,482 records to 5,487; no existing record changes.

## hospital methods_version 5 (2026-12-26)
- **What changed.** One hospital's ownership, 340002 (Memorial Mission Hospital, Asheville), is now For-profit, not
  Nonprofit. Care Compare's file still lists it as "Voluntary non-profit - Private". HCA, a for-profit company, bought
  its health system in 2019 (North Carolina Department of Justice, December 14, 2023), and the hospital's own cost
  reports give a for-profit corporation as its type of control every year from FY2019.
- **How.** A documented override keyed by CCN (`pp_engine/master.py` OWNERSHIP_OVERRIDES), with its sources beside it.
  The pinned Care Compare file is untouched. The build fails when Care Compare's value for the hospital changes, so the
  override is removed then. Every other hospital's ownership is still Care Compare's, which can lag a sale.
- **What moves.** The record's `own` and `ownDetail`, here and in the Readmissions file; the hospital's `own` in the
  Medicaid scenario file, and that file's nonprofit and for-profit roll-ups, by this one hospital (2,634 nonprofit
  hospitals, from 2,635; 741 for-profit, from 740). No penalty, factor, dollar estimate or scenario result of any
  hospital moves.

## hospital methods_version 6 (2026-12-26)
- **What changed.** Five more hospitals' ownership is now For-profit, not Nonprofit: 340087 (McDowell, Marion), 341316
  (Highlands-Cashiers), 341319 (Transylvania Regional, Brevard), 341326 (Angel, Franklin) and 341329 (Blue Ridge Regional,
  Spruce Pine), all in North Carolina. Care Compare's file still lists each as "Voluntary non-profit - Private". HCA bought
  them with 340002 (version 5) on February 1, 2019.
- **How.** Five entries in the same table (`pp_engine/master.py` OWNERSHIP_OVERRIDES), with the sources beside it: CMS's
  Hospital Change of Ownership file gives each a new owner on that date, its Hospital All Owners file gives HCA Healthcare
  Inc 100% of each new owner, and each hospital's type of control in its cost reports is 4 every year from FY2019.
- **What moves.** The records' `own` and `ownDetail`; the same fields of 340087 in the Readmissions file (the other four are
  critical access hospitals, in neither penalty program); and in the Medicaid scenario file the five hospitals' `own` and the
  nonprofit and for-profit roll-ups (2,629 nonprofit hospitals, from 2,634; 746 for-profit, from 741). No penalty, factor,
  dollar estimate or scenario result of any hospital moves.

## hospital methods_version 7 (2026-12-26)
- **What changed.** 181 more hospitals' ownership is no longer Care Compare's: 97 from For-profit to Nonprofit, 61 from Nonprofit
  to For-profit, 11 from Government to Nonprofit, 7 from For-profit to Government, 4 from Nonprofit to Government and 1 from
  Government to For-profit. For each, the hospital's own filings with CMS point to a type other than Care Compare's: its
  record in the Hospital Enrollments file (for 490107, the Hospital All Owners file) and its newest cost report. The
  enrollment file marks a hospital only as for-profit or nonprofit, and government hospitals carry the nonprofit mark, so
  where either type is Government the owner named in CMS's file and the cost report decide.
- **How.** The corrections move out of `pp_engine/master.py` to `data/curated/ownership.json`, a row per hospital with Care
  Compare's value, the value used, the date of the change where one is known, and its sources
  (`schemas/ownership.schema.json`). The six earlier ones (versions 5 and 6) are in it, now citing CMS's 2026-11-12 files. As
  before, the build stops when Care Compare gives anything but the value a row replaces. The pages link the list
  (`/methods/owner-types.csv`), and each listed hospital's pages say Care Compare differs.
- **What moves.** The records' `own` and `ownDetail`; the same fields of 147 of them in the Readmissions file; and in the
  Medicaid scenario file the `own` of 180 and the roll-ups by owner (2,671 nonprofit hospitals, from 2,629; 706
  for-profit, from 746; 950 government, from 952). No penalty, factor, dollar estimate or scenario result of any hospital moves.

## dollars methods_version 1 (2026-10-22)
- `data/emitted/dollars/fy2026/dollars.json` is the first emission of the dollar estimates. It is shared by the sites that
  show dollars, so it sits beside the sites' folders, not under one. For every hospital in the HACRP file it holds a
  model, not a bill, of what Medicare pays the hospital for the year's inpatient care (`base`, `total`, and `parts`:
  the federal DRG payment, the Medicare-dependent hospital add-on, indirect medical education, disproportionate share,
  operating outliers, the sole community hospital difference, the low-volume adjustment, capital and uncompensated care)
  and what the three programs move: HRRP and HVBP (each the base payment times its adjustment factor minus 1), then
  the HAC Reduction Program's 1% cut of the payment after both (`atStake` for every hospital; `hac` for a hospital CMS
  cuts), and their `net`. Dollars are whole dollars that add exactly: the parts are rounded and every sum is built from
  the rounded parts, so a reader adding up a row or a column gets the figure shown.
- Inputs: the FY2026 final rule's impact file (cases, case-mix, wage index and the add-on factors; the volume is FY2024
  claims), Tables 1A-1E (rates), the HRRP supplemental file (factors), Table 16B (HVBP factors) and the HACRP file
  (who is cut). The year of the HACRP file must equal the rates' year, or the build stops.
- `status`: `estimated`, or why there is no estimate and no dollar keys: `maryland` (the state's own payment model; no
  HRRP, HVBP or HAC adjustment), `parhm` (Pennsylvania Rural Health Model participants; CMS publishes no FY2026
  participant file with CCNs, so none yet), `no-inputs` (no usable row in the impact file). On the pinned files 41
  hospitals are `no-inputs`, 9 of them cut by CMS; the national dollars cover estimated hospitals only, and the 9 are
  counted (`yesUnestimated`).
- A hospital missing from the HRRP file or from Table 16B takes factor 1 (`hrrpListed`, `vbpListed` say which). Hospitals
  outside HVBP are common and legitimate. On the pinned files 43 estimated hospitals are not in the HRRP file and 524 are
  not in Table 16B; the build fails if a later file has more.
- `national` sums the estimated hospitals; `headline` sums the hospitals CMS scored and marked Yes or No, the population
  the HACRP site counts, so its `yes` equals the site's headline count (one Yes carries no score and is outside it).
  Cut hospitals with an estimate are `cut`; the rest of `yes` are `yesUnestimated`.
- `checks` hold the sums against what CMS publishes, with ranges none of which is fitted to the estimate:
  HRRP dollars over the base payment of the penalized hospitals within 0.40% to 0.48% (CMS's 0.44%; the denominator CMS
  uses is unconfirmed: its text says all hospitals, the pinned files reproduce the figure only over the penalized ones);
  the net HVBP dollars within a tenth of the 2% pool (the program is budget-neutral); HAC dollars over everyone's payment
  within 0.20% to 0.30% (a quarter of hospitals cut by 1%); the cut count equal to the HACRP file's Yes count; and at most
  9 cut hospitals without an estimate.
- `assumptions` states the years (rates FY2026, volume FY2024), the end of Medicare-dependent hospital status and of the
  expanded low-volume tiers (2026-12-31, from the Consolidated Appropriations Act, 2026), and that NTAP is excluded.
- `bands` is null; ranges from a back-test come in methods_version 2.
- Where the rule allows more than one reading, the model chooses; each choice, as marked ASSUMPTION in the engine
  (`pp_engine/dollars.py`):
  - New-technology add-on payments are in no figure: they are not published per hospital, so the base, the HRRP and HVBP
    dollars and `atStake` run slightly low for a hospital that receives them.
  - The IME and DSH add-on factors apply to the federal DRG payment, not to the Medicare-dependent add-on or the sole
    community difference; DSH is after the 75% reduction in section 1886(r).
  - The operating outlier factor applies to the federal payment plus IME plus DSH (the file does not say whether the DRG
    payment alone); a blank factor is no outliers.
  - A sole community hospital is paid the higher of its federal operating payment and its hospital-specific rate (FY2026
    final rule: "the higher of the applicable Federal rate, or the hospital-specific rate"). The federal operating
    payment is the federal DRG payment plus IME, DSH, operating outliers and uncompensated care, so the comparison is
    not against the bare DRG payment, and a hospital paid its hospital-specific rate is paid that amount in all, with
    nothing on top. The rule's text confirms DSH sits on the federal side; that IME, outliers and uncompensated care do is
    an assumption to verify. The difference is `schDiff`, not part of the base HRRP and HVBP adjust (42 CFR 412.152
    excludes it from the SCH base operating DRG payment amount; a Medicare-dependent hospital's includes its add-on).
    The comparison is made once, on the year's totals, not claim by claim, which can only understate the difference. A
    blank or zero hospital-specific rate is no usable rate; the comparison uses the case-mix the file gives for
    hospital-specific-rate hospitals and the same transfer-adjusted cases.
  - A Medicare-dependent hospital is paid its federal operating payment (the same terms) plus 75% of the amount by which
    its hospital-specific payment exceeds it ("the higher of the Federal rate, or the Federal rate plus 75 percent of the
    difference"). The impact file's rate for these hospitals is the FY2025 one (the FY2026 rule modeled the status
    expiring), so it is multiplied by 1 plus the FY2026 update for the hospital's quality and EHR scenario, the update
    Tables 1A and 1B state in their headings (2.6, 0.125, 1.775 or -0.7 percent). That hospital-specific rates are updated
    by that percentage is an assumption to verify. The file's sole community rates are already updated to FY2026.
  - The low-volume adjustment is a percentage add-on to total per-discharge payments, "including capital, DSH, IME, and
    outlier payments": the federal payment, the Medicare-dependent add-on, IME, DSH, operating outliers, the sole
    community difference and capital, not uncompensated care (the rule's list does not name it; to verify against 42 CFR
    412.101).
  - Uncompensated care is the per-claim amount times the file's Medicare bills (FY2024); the amount's own denominator is
    a three-year average of claims the file does not carry.
  - HRRP and HVBP each adjust the base operating payment only (not IME, DSH, capital or the rest); the HAC cut is 1% of
    everything the hospital is paid after both.

## dollars methods_version 2 (2026-10-23)
- No estimate changes: every hospital's figures and the national and headline sums are as in methods_version 1. What
  is new is `bands`, the likely ranges on the figures, from a back-test, and `stratum` on each estimated hospital (the
  row of `bands` its ranges come from). `schema_version` is 2 (`bands` is an object, not null). The back-test's pins
  join `sources`: the FY2024 HACRP file, the FY2024 final rule's impact file, Tables 1A-1E, HRRP supplemental file and
  Table 16B, and an extract of CMS's HCRIS cost reports for FY2024.
- The back-test (`pipeline/py/pp_pipeline/backtest_dollars.py`, `run.py backtest`; statistics in `pp_engine/bands.py`)
  runs the same estimate (the same functions and assumptions: new-technology payments left out, the year's rates, the
  impact file's volume, which for FY2024 is FY2022 claims) on the FY2024 rule's files and the FY2024 HACRP decisions,
  and sets each hospital's figures beside its FY2024 Medicare cost report. The readers take the rule's year, which
  picks the impact file's column names (FY2024: `CASETA41`, `TACMIV41`, `CMIV41`, `FY 2024 Wage Index`; Medicare-
  dependent hospitals are provider types 14 and 15, their rate the `HSP Rate`, already updated to FY2024, so not
  updated again; the low-volume multiplier is `Low Volume Hospital Adjustment`) and Table 16B's factor heading. FY2024's
  Table 1C writes its updates without the word "Percent"; the rates reader takes both forms.
- The cost reports: CMS's HCRIS file `HOSP10FY2024.ZIP` (Form CMS-2552-10; reports beginning 2023-10-01 to
  2024-09-30), 136 MB, too large for the repo. The pin `hcris-fy2024-wse` is an extract
  (`pipeline/py/pp_pipeline/hcris_extract.py`, `run.py extract-hcris`): one row per report, its identity and status,
  whether it has Worksheet E Part A and the Pennsylvania Rural Health Model's worksheet, and the Part A lines read.
  CMS regenerates the HCRIS zips as reports are filed and settled (this copy's Last-Modified is 2026-10-05), so the
  manifest's SHA-256 is of the copy retrieved on 2026-10-23. No archive copy is published.
- Ground truth, Worksheet E Part A (Provider Reimbursement Manual, Part 2, chapter 40, Transmittal 25, 4030.1), each
  line summing its columns 1 and 1.01: the federal DRG payment, lines 1.01 + 1.02; HRRP, line 70.94 + 70.91 (the
  Medicare-dependent hospital's part); HVBP, 70.93 + 70.90; the HAC cut, 70.99 (positive; line 71 subtracts it); the
  net, 70.93 + 70.94 + 70.90 + 70.91 - 70.99. Over all 6,113 reports in the file, 70.94 is negative on 2,452 and
  positive on 10, 70.91 negative on all 74, 70.99 positive on 866 and negative on 3, and 70.93 and 70.90 go both ways,
  as the chapter's line 71 implies. The model's figures: `fed` (lines 1.01 and 1.02 do not hold a Medicare-dependent
  hospital's add-on, which B does), `hrrp`, `hvbp`, `atStake` for the hospitals CMS cut, and `net`.
- The comparison set (`bands.comparison`): reports covering exactly the federal year, 2023-10-01 to 2024-09-30, so the
  program lines hold FY2024's factors only; with Worksheet E Part A; not Maryland's or Puerto Rico's; without the
  Pennsylvania Rural Health Model's worksheet; for a hospital in the FY2024 HACRP file that the estimate prices. Each
  report left out is counted by the first rule it fails: of 6,113, 5,249 cover another period, 358 have no Part A,
  0 are Maryland's, 2 Puerto Rico's, 0 the model's, 3 are not in the HACRP file and 3 have no estimate; 498 hospitals
  remain, one report each (246 as submitted, 93 settled without audit, 159 amended), 134 of them cut by CMS.
- Per hospital and measure, the error is log(model / actual) where both are nonzero and of one sign. Opposite signs,
  a zero on the cost report, a zero in the model, and both zero are counted (`pairs`), not dropped silently. The HAC
  cut is tested on the cut hospitals only: 131 compared, 1 of opposite sign, 2 with no line 70.99. The net is tested
  on every hospital with a nonzero net on its cost report.
- Strata: the impact file's bed count (from cost reports) under 100, 100 to 299, 300 or more, crossed with whether the
  hospital is a sole community or Medicare-dependent hospital. A stratum with fewer than 30 hospitals for a measure
  takes the percentiles of its bed band (both kinds pooled), and a band with fewer than 30 takes every hospital's;
  `pool` records which, `poolN` how many.
- Bands: per stratum and measure, the 10th and 90th percentiles of the errors (linear interpolation between order
  statistics, as Excel's PERCENTILE.INC), rounded to 4 places, and the multipliers exp(-p90) and exp(-p10), also to 4
  places. A hospital's range is its estimate times the two: as wide as the middle 80% of its stratum's errors (or its
  pool's) in the back-test. The ranges are fitted on the same hospitals, so how many of a stratum's own a range holds
  measures the fit, not how often a later actual lands inside; the Methods page gives each stratum's count (the
  points' cost-report figures inside their ranges, as the pages work them out). Each stratum's own median error (its
  bias) and the overall median are reported beside the bands; the point estimates are not corrected for them. The
  net's band is back-tested directly, not built from the others.
- The national range: the sum of the cut hospitals' estimates times the 10th and 90th percentiles of sum(actual) /
  sum(model) over the 131 compared cut hospitals, resampled with replacement 10,000 times (a bootstrap of hospitals;
  Python's Mersenne Twister, seed 20261023). It reflects one year's back-test, not how the next year's will move.
- On the pages (the HACRP site): a hospital's range is its estimate times its stratum's multipliers, the HAC cut's for
  its dollars at stake and the net's for its net (no range on a net of $0); the nation's is the headline cut times the
  bootstrap's two percentiles; a state's or metro area's is its cut hospitals' ranges added up, low ends and high ends,
  as wide as if every hospital's estimate erred the same way (wider than the resampled national range). `bands.volumeFy`
  is the claims year of the back-test's volume (FY2022: the FY2024 impact file's README, "FY 2022 MEDPAR").
- Checks, set before any error was computed: the HAC cut's overall median error within -0.25 to 0.25 (a factor of
  1.28 either way would mean a structural mistake, not drift); at least 180 hospitals in the comparison set (six strata
  of 30) and at least 90 cut hospitals compared (three bed bands of 30). A failing check writes nothing, as the national
  checks do. On these pins: median 0.0233, 498 hospitals, 131 cut hospitals.
- Limits: one year; whole-year October reports only, so hospitals with other fiscal years are not tested; the FY2024
  impact file's wage index is the final rule's, before the correction notice (CMS-1785-CN, which corrected wage index
  tables for some hospitals and posted no corrected impact file); the cost reports are as CMS holds them today, many
  not yet settled.

## dollars methods_version 3 (2026-10-23)
- The payment the HAC cut is taken on (`total`, so `after`, `atStake`, `hac` and `net`) now includes the indirect medical
  education (IME) Medicare pays a teaching hospital on its Medicare Advantage stays, a new part, `imeMa`
  (`schema_version` 3). Methods_version 2's model left it out, and its back-test showed the cost. Among the compared
  cut hospitals that are neither sole community nor Medicare-dependent, the HAC cut's error less the error of the
  model's total payment against lines 47 + 50 (operating without line 29.01, and capital) was -0.069 at the median
  for the 42 whose cost report has line 29.01 and -0.0002 for the 56 without: line 70.99's base holds something line
  47 does not. (These two figures come from a one-off run of methods_version 2's model, made before the pinned extract
  held line 29.01; `run.py backtest` prints only the current model's figures, so it does not reproduce them.) And the
  national range sat entirely above the national estimate.
- Why it is in the base: the cost report's HAC worksheet (Provider Reimbursement Manual, Part 2, chapter 40, Exhibit 5)
  lists "Operating IME payments for Medicare Advantage patients" among the payments "required to calculate the HAC
  reduction adjustment"; its line 15 is Worksheet E, Part A, line 49, which adds line 29.01 ("Total IME Payment -
  Managed Care") to the federal operating payment.
- How it is modeled: the hospital's operating IME factor (`TCHOP`) times the impact file's Medicare Advantage cases and
  case-mix for teaching hospitals paid IME on them (`IME_CASETA43` and `IME_TACMIV43`; FY2024's `IME_CASETA41` and
  `IME_TACMIV41`) times the same wage-adjusted rate pair as the hospital's own stays (Worksheet E, Part A, line 22.01:
  the IME factor "times line 3", the managed care simulated payments). Blank columns, as for every non-teaching hospital,
  are none.
- It enters `total` only: not the base the readmissions and value-based programs adjust, not the federal payment an
  SCH's or MDH's hospital-specific payment is compared with (line 49 adds line 29.01 after the comparison), and not the
  low-volume adjustment's base (a percentage of payments per traditional Medicare discharge). Assumed: the section 422
  IME add-on for these stays (line 28.01) is in `TCHOP` as it is for the hospital's own stays. The back-test does not
  contradict it: the 39 comparison-set hospitals whose line 29.01 includes line 28.01 run at 0.74 of their line 29.01
  at the median, the 140 without at 0.72.
- On the pinned FY2024 files the modeled IME on Medicare Advantage stays is 0.70 of what the cost reports record on
  line 29.01, dollar-weighted (0.72 at the median), over the 179 comparison-set hospitals with both; 22 have the line
  and no modeled amount, 5 the reverse. The model's figure comes from the impact file's Medicare Advantage counts, two
  years before the payment year; growth in Medicare Advantage stays since then is one likely cause, which this
  back-test cannot separate from others. The HAC back-test carries the gap in its errors. Every other rule of
  methods_version 2 stands.
- The back-test with it: the HAC cut's median error is 0.0384 (p10 -0.123, p90 0.2694) over the same 131 cut hospitals;
  the national ratio of the cut hospitals' cost reports to the estimate is 0.9981, resampled 0.9785 to 1.0175, so the
  national range holds the national estimate. The checks pass as set (median within 0.25; 498 hospitals; 131 cut).
- What matched to 0.06%, and what did not: for the same 42 hospitals with line 29.01, the HAC cut's error less the
  error of the model's total payment against lines 49 + 50 (both now with the Medicare Advantage teaching payments) is
  -0.0006 at the median (-0.0002 for the 56 without). That says the cut is now figured on the cost report's base:
  1% of the same parts. It does not say those parts are the right size. Less the DRG payments' error instead (the
  volume drift alone), the 42 run -0.039 at the median against -0.009 for the 56, in line with the short Medicare
  Advantage teaching payments above. The FY2026 estimate models them the same way, from the FY2026 impact file's
  counts two years back, so teaching hospitals' FY2026 estimates can still run a little low; their ranges come from
  errors that include this gap. `run.py backtest` prints each of these figures; `test_backtest_dollars` pins them.
- The HCRIS extract (`hcris-fy2024-wse`) now also holds lines 28.01 and 29.01, read only for those figures; it was
  re-derived from the same zip and re-pinned (576,678 bytes), and nothing the back-test computes changed.
- A hospital the impact file gives no bed count (blank or 0) is still estimated: its stratum is `all`, and its ranges
  take each measure's `overall` band, which now carries its multipliers (`low`, `high`) beside its percentiles. The
  back-test's comparison set still needs a bed count; a report for such a hospital is left out and counted
  (`comparison.excluded.noBeds`). Neither pinned impact file has such a row, so no figure changed.
- The pages: a hospital page says "plus the teaching payments Medicare makes on its Medicare Advantage patients' stays"
  wherever the hospital's payment includes them, and its statement and worksheet show them as a line of their own. The
  CSV gains the HAC cut's likely range (`hac_dollars_low_modeled`, `hac_dollars_high_modeled`; CSV schema_version 3).

## dollars methods_version 4 (2026-10-23)
- An accuracy pass held each term of the estimate against primary sources: the FY2026 IPPS/LTCH PPS final rule (90 FR
  36536), the Provider Reimbursement Manual, Part 2, chapter 40 (Form CMS-2552-10, section 4030.1, Transmittal 25) and
  42 CFR part 412. Five corrections move the figures and two changes do not. None is a correction toward the back-test:
  point estimates are still never scaled to it. Each effect below is over the 2,971 estimated hospitals, applied in this
  order, each against the step before. The readmissions and value-based dollars move only through the
  Medicare-dependent hospital add-on, the one part of the base these corrections touch.
  1. **Operating outliers are a share of the federal DRG payment alone.** Methods_versions 1 to 3 applied the impact
     file's `OUTFACT_F` to the DRG payment plus IME and DSH. The rule sets outliers at 5.1 percent of "total “operating
     DRG payments,” which does not include IME and DSH payments" (90 FR 37214) and divides "total outlier payments by
     total operating Federal payments plus total outlier payments" (90 FR 37227); on the wider base the file's factors
     came to 6.05%, past the statute's 6% ceiling. Effect: outliers -$995.3 million, the sole community difference
     +$20.2 million (a smaller federal side), total -$974.9 million; the HAC cut $2.79 million smaller; readmissions
     -$1,837, value-based +$414; net +$2.78 million.
  2. **Capital outliers are a share of the capital federal payment alone**, beside capital IME and DSH rather than on top
     of them: the rule's capital outlier share is 3.84 percent "of capital payments based on the Federal rate" (90 FR
     37228). Effect: capital -$53.5 million, total the same; the HAC cut $148,722 smaller; net +$148,722.
  3. **A Medicare-dependent hospital's rate takes the rule's budget-neutrality factors as well as the update.** The
     FY2026 impact file gives the FY2025 rate. The rule adjusts a hospital-specific rate "by the MS-DRG reclassification
     and recalibration budget neutrality factor" (0.998580) and, for an SCH, by the 10-percent cap factor (0.999897)
     (90 FR 37218, 37232), and applies the same updates to MDHs if the law extended the program (90 FR 37231), which it
     did. CMS's FY2027 impact file implies 1.0244375 for the full-update scenario against 1.026 x 0.998580 x 0.999897 =
     1.0244376. Effect: the MDH add-on -$1.01 million, total -$1.03 million; the HAC cut $3,040 smaller; readmissions
     +$3,871, value-based -$2,956; net +$3,955. FY2024's file gives the MDH rate "updated to FY 2024 for SCH & MDH
     providers", so the back-test takes no factor, as before.
  4. **The low-volume adjustment is a percentage of every other part of the payment.** The cost report's low-volume
     worksheet (Exhibit 4) multiplies the federal and hospital-specific payments, outliers, IME, "Operating IME payments
     for Medicare Advantage patients", DSH, "Uncompensated care payments", ESRD, capital and new-technology payments by
     the percentage. Methods_version 1 left uncompensated care out of the base, and methods_version 3 the IME on
     Medicare Advantage stays ("not the low-volume adjustment's base"); both are in it now. Effect: low volume +$36.9
     million, total the same; the HAC cut $85,915 larger; net -$85,915.
  5. **Uncompensated care is each hospital's full-year payment as CMS sets it**: its Factor 3 (the impact file's
     `UCP_ADJ`) times the year's pool, Factor 1 x Factor 2, "$12,412,500,000 * 0.6214 = $ 7,713,127,500" (90 FR 36889).
     "Factor 3 is applied to the product of Factor 1 and Factor 2 to determine the amount of the uncompensated care
     payment that each eligible hospital will receive" (90 FR 36889-36890), and the cost report carries that amount
     (Worksheet E, Part A, line 35.02, "multiplying line 35 by line 35.01"). Methods_version 1 multiplied the per-claim
     amount by the file's FY2024 Medicare cases, but CMS divided that amount by a three-year claims average the file
     does not carry, and claims are falling. A hospital with no Factor 3 whose per-claim amount is not zero is paid the
     IHS or Tribal supplemental payment alone; it keeps the per-claim reading (26 estimated hospitals, $15.0 million).
     FY2024's pool for the back-test is "$10,015,191,021.88 * 0.5929 = $5,938,006,756.87" (88 FR 59001). Effect:
     uncompensated care +$328.1 million ($7.394 billion to $7.722 billion), total +$328.7 million; the HAC cut $727,285
     larger; readmissions +$9,142, value-based -$3,447; net -$721,590.
  6. **No program applies in Puerto Rico, and a program file that lists a Puerto Rico hospital stops the build**: each
     program is for "subsection (d) hospitals", which SSA 1886(d)(1)(B) limits to the fifty states and the District of
     Columbia. Neither year's HACRP file, HRRP supplemental file or Table 16B lists one, so the engine's Table 1C branch
     was dead and is gone (Table 1C's rates equal Table 1B's for the scenarios it lists). No figure moves.
  7. **Labels and citations.** HRRP and HVBP adjusting the base, each on its own, is the regulation (42 CFR
     412.154(b)(1), 412.162(b)(2)), not an assumption; only what the base leaves out (new-technology payments) is. The
     readmissions check cites Table I.G.7.-01 at 90 FR 37265-37266; CMS's footnote describes its denominator as all the
     eligible hospitals' payments, while its rows reproduce on the penalized hospitals' payments, which the check keeps.
     The section 422 IME add-on is in no figure: `TCHOP` equals the base formula, 1.35 x ((1 + resident-to-bed
     ratio)^0.405 - 1), on every teaching row of both impact files, so methods_version 3's "Assumed: the section 422 IME
     add-on for these stays (line 28.01) is in `TCHOP`" does not hold, for Medicare Advantage stays or a hospital's own.
     No figure moves.
- Together, nationally: total payment $129,772,818,726 to $129,108,924,630 (-0.51%); the HAC cut -$308,317,722 to
  -$306,193,136; readmissions -$336,618,373 to -$336,607,197; value-based -$3,141,656 to -$3,147,645; net
  -$648,077,751 to -$645,947,978. The headline (the hospitals CMS scored and marked Yes or No): the HAC cut
  -$308,230,282 to -$306,105,696, net -$647,860,213 to -$645,730,440, total $129,650,847,418 to $128,982,544,363.
- Two checks join `checks` (their ranges set before either was computed on the new base): `outlier_share`, operating
  outliers over the federal DRG payment plus operating outliers, within 4.6% to 5.6% (the rule's 5.1%, half a point
  either way, short of the 6% ceiling), 5.03% on these pins; and `uc_pool`, uncompensated care over the rule's pool,
  within 95% to 102% (short only by the hospitals outside the estimate, over only by the per-claim supplemental
  payments), 100.12%. `schema_version` stays 3: the file's shape is unchanged, and the schema's list of check ids gains
  the two.
- The back-test, re-run with the same rules, checks and thresholds: the HAC cut's median error is 0.0509 (p10 -0.1226,
  p90 0.2949) over the same 131 cut hospitals, from 0.0384; the national ratio of the cut hospitals' cost reports to
  the estimate is 0.9988, resampled 0.9779 to 1.0192 (from 0.9981), so the national range still holds the estimate.
  By item, the median moved -0.0020 (outliers), -0.0004 (capital), 0 (the MDH rate), +0.0085 (low volume, all of it in
  the under-100-bed sole community and Medicare-dependent group, 0.119 to 0.138) and +0.0064 (uncompensated care,
  FY2024's $5.55 billion by the old reading against $5.93 billion as CMS sets it). The cost reports carry the full
  Factor 3 amount, so the model's uncompensated care now matches what they record, and the estimate's remaining run
  above them is the volume of claims two years older than the payment year (the DRG payments alone run 7.6% above
  lines 1.01 and 1.02 at the median), which the old reading had partly offset. The ranges carry it; the estimates are
  not corrected for it. For the compared cut hospitals neither SCH nor MDH, the HAC error less the total payment's
  error is -0.0006 with line 29.01 and -0.0001 without, and less the DRG payments' error -0.0388 and -0.0038.
- Not changed: new-technology add-on payments, ESRD payments and credits for replaced devices stay unpriced (no file
  gives them by hospital). The federal DRG payment summed over the impact file's hospitals outside Maryland,
  $87.24 billion, is 6.1% above the "total operating Federal payments" in the rule's outlier simulation
  ($82,262,071,135, 90 FR 37227); FY2024's is 6.8% above (FY2024 rule, $79,484,223,474, 88 FR 59353). The cause is
  not established, so nothing is changed for it; the readmissions share and the value-based pool checks, which test
  the base's relative sizes, pass.
- Corrected: the v1 entry says comparing a sole community or Medicare-dependent hospital's rates on the year's totals
  "can only understate the difference". The FY2026 rule pays whichever rate yields "the greatest aggregate payment"
  (90 FR 37231; HACRP-92), and the cost report settles it on the period's totals, so the year's totals are the rule's
  own comparison, not an understatement. The code was already making that comparison; only the description changes.

## dollars methods_version 5 (2026-12-15)
- **What changed, 1: hospitals the HACRP file doesn't list.** The estimate covered only the hospitals in the HACRP file.
  It now also prices every hospital the same year's Readmissions supplemental file or Table 16B lists that the HACRP
  file doesn't (`emit_dollars.hac_unlisted_records`): eight on the FY2026 files. Every row now carries `hacListed`;
  theirs is false, and they are never cut by the HAC program. Three have an FY2026 impact-file row and are
  estimated (200041, 330211, 420117); five have none and take the status `no-inputs` (010102, 110153, 200052, 330144,
  450498). A cap (`HAC_UNLISTED_MAX`, 8) stops the build when a later file has more. Effect on the national sums:
  three more estimated hospitals (2,974), $15.1 million more modeled pay, HVBP -$5,600 (420117's cut), HRRP and HAC
  unchanged; `VBP_UNLISTED_MAX` rises from 524 to 526 for the two of them Table 16B doesn't list.
- **What changed, 2: the HVBP pool beside CMS's.** New top-level `vbpPool`: CMS's estimate of the year's value-based
  incentive pool, read from Table 16B's footnote ($1.79 billion for FY2026, `ipps.read_vbp_pool`), beside the same 2%
  of the base payments modeled here for the 2,448 estimated hospitals Table 16B lists ($1.64 billion, 8% less). Nothing
  is fitted to it: the family Methods page states the comparison, so a reader knows the HVBP dollars may run low by
  about that much. New-technology add-on payments (excluded, about 1.9% of the base) explain part of the gap.
- **What changed, 3: the end dates.** `assumptions.mdhEnd` and `lowVolumeEnd` move from 2026-12-31 to 2027-03-31
  (sections 306 and 307 of Division D of H.R. 1520, signed December 12, 2026; hrrp methods_version 4). Both fall after
  FY2026 ends, so no FY2026 figure moves.
- **Not changed:** every existing row's figures.

## dollars methods_version 6 (2027-01-01)
- **What changed: the end dates.** `assumptions.mdhEnd` and `lowVolumeEnd` move from 2027-03-31 to 2027-12-31 (sections
  206 and 207 of Division A of H.R. 2290, signed December 29, 2026; hrrp methods_version 5). Both already fell after
  FY2026 ends, so no FY2026 figure moves.

## hcris methods_version 1 (2026-11-05)
- `data/emitted/hcris/fy<YYYY>/hcris.json`, FY2011 to FY2026, is the first emission of the HCRIS layer: Medicare
  hospital cost reports (Form CMS-2552-10) as one row per acute or critical access hospital (CCN ranges 0001 to 0879
  and 1300 to 1399) and HCRIS year. CMS's HCRIS year is the federal fiscal year a cost reporting period begins in
  ("cost reports beginning in FY2024"); each row carries its period dates.
- Built from `data/pinned/hcris-fy<YYYY>/hcris_fy<YYYY>_cells.csv`, one row per report with the 41 cells in
  `pp_engine/hcris/cells.py` (Worksheets S-3 Part I, G-3, S-10 Parts I and II, by worksheet, line and column per
  PRM-II chapter 40), derived from CMS's zip of the 2026-10-05 posting (`pipeline/py/pp_pipeline/hcris/pins.py`).
  S-10 before Part II existed (worksheet code S100000) reads as Part I. Nine ratios are derived on the row.
- A hospital with more than one report in a year: periods that don't overlap and cover at most 366 days are added up
  (flows summed, stocks from the last period); otherwise (a change of fiscal year, overlapping periods) the row keeps
  the report covering the most days, alone. `shape` and `basis` say which.
- Every row keeps CMS's status codes and a label: "settled" (codes 2, 3, 4) when every report behind it is, else "as
  filed" (1, 5). A year under 80% settled is `early`: its S-10 figures move most at settlement. `stillFiling` marks a
  year whose reports are not all due yet (42 CFR 413.24(f)(2)(i)).
- Checked against CMS's Hospital Provider Cost Report PUF: on every report the two share (same record number), all 24
  compared cells are equal (FY2011 to FY2024; a pinned 2% sample runs in the tests).

## hcris methods_version 2 (2026-11-05)
- Twenty-one cells added, so each year's pinned cells table is re-derived from the same zips and every
  `data/emitted/hcris/fy<YYYY>/hcris.json` gains columns (`schema_version` 2; 61 cells in all, not the 41 the entry
  above says: it had 40):
  - Worksheet G-3 lines 6 to 24, one cell each (contributions, investment income, the fifteen ancillary-income lines
    8 to 22, governmental appropriations, other). Line 24's subscripts (24.01 to 24.49 other, 24.51 to 24.60 other
    COVID-19 funding) are not read one by one; they stay inside line 25.
  - Worksheet S-3 Part I column 7 (title XIX) on line 13 (nursery days, inside line 14) and line 32 (labor and
    delivery inpatient days, outside line 14).
- New derived columns: `other_operating_income` (G-3 lines 8 to 22), `medicaid_days_maternity` (S-3 I lines 13 + 32,
  column 7) and `patient_margin` (line 5 ÷ line 3, the column v1 called `operating_margin`). `operating_margin` is now
  (line 5 + lines 8 to 22) ÷ (line 3 + lines 8 to 22): operating other income counts, donations (6), investment
  income (7), governmental appropriations (23) and line 24 with its subscripts, COVID-19 funding among them, don't
  (DATA-B-03, decided 2026-11-05). Blank lines 8 to 22 count as zero.
- The early line is read on the settled share rounded to a whole percent (DATA-B-04, decided 2026-11-05). FY2022, at
  79.86%, rounds to 80% and is no longer early. No other year moves.
- No cell from v1 changes value.

## hcris methods_version 3 (2026-11-05)
- G-3 line 24 ("other (specify)") and its subscripts 24.01 to 24.49 are sorted entry by entry by the hospital's own
  label (DATA-B-03, decided 2026-11-05, later). Each year gains a second pinned table,
  `data/pinned/hcris-fy<YYYY>/hcris_fy<YYYY>_g3_line24.csv` (report, line, label from the alphanumeric file, amount),
  from the same zips. `pipeline/py/pp_pipeline/hcris/other_income_rules.csv` holds the keyword rules, in order, first
  match wins; each emitted file records its SHA-256 (`otherIncomeRules`), so a rules change is a methods change.
- Operating: physician and professional, pharmacy (340B and contract pharmacy among it), grant income (sponsored
  research read as grant income), the kinds of income lines 8 to 22 already hold, and labels the hospital itself
  calls operating ("other operating revenue" and its variants). Out of the operating margin:
  investment-type income (interest, dividends, gains, unrealized gains, equity in affiliates), contributions,
  appropriations and taxes, relief funding, labels the hospital calls non-operating, and every entry the rules
  can't sort (generic labels such as "other revenue" or "miscellaneous income", blank labels, and named kinds the
  decision doesn't place: Medicaid supplemental payments, capitation, services sold, transfers from affiliates).
- New columns (`schema_version` 3): `line24_operating`, `line24_non_operating`, `line24_unclassified`, each report's
  line-24 dollars by class. `other_operating_income` is now lines 8 to 22 plus `line24_operating`, so
  `operating_margin` moves for every hospital with an operating line-24 entry. FY2023: $31.3B of line 24's $94.5B
  sorts as operating (33%), $16.6B as non-operating (18%), $46.6B unclassified (49%).
- Scope: CCNs ending 0880 to 0899 count as acute (`kind` 0001 to 0899). CMS's numbering table and the State
  Operations Manual (ch. 2, sec. 2779A1) reserve the block for "hospitals participating in ORD demonstration
  project"; the only ones in HCRIS are eleven Texas CCNs (450880 to 450894), which CMS's provider file codes as
  short-term hospitals, eight of them paid under the IPPS in the FY2026 final rule's impact file. Every year's cells
  table is re-derived from the same zips; it gains those hospitals' reports (8 to 11 hospital-years a year through
  FY2025, none yet in FY2026) and no other row changes.
- For hospitals already in v2, no value changes except `other_operating_income` and `operating_margin` (about 1,900
  hospitals a full year). Settled shares move by 0.04 points at most; no year's early flag changes.

## medicaid methods_version 1 (2026-11-10)
- `data/emitted/medicaid/fy2023/medicaid.json` holds the Medicaid work-requirement scenarios: a modeled loss of hospital
  Medicaid revenue for each active acute-care or critical access hospital, from its FY2023 cost report, in 2023 dollars.
  It is modeled, not reported. `fy` is the HCRIS base year. It is built by `run.py medicaid build` (also run by
  `run.py emit`) from the pinned state inputs (CMS-64 VIII spending, the FMR check, Urban's enrollment declines, the state
  MIUR cuts) and the repo's emitted HCRIS layer, hospital master and dollar estimates.
- Method, per hospital (`pp_engine/medicaid/exposure.py`):
  1. Revenue at risk: Medicaid net revenue (S-10 I line 2) times its expansion share, the state's VIII share of Medicaid
     spending scaled by the hospital's non-maternity share of Medicaid days over its state's (capped at 1). A hospital
     under 200 Medicaid days keeps the state's share unchanged (DATA-B-03, decided 2026-11-05).
  2. Revenue lost: step 1 times the state's decline in expansion enrollment under the scenario, times the reader's use
     rate (75% to 125%, default 100%).
  3. The lost patients' care, costed at the hospital's Medicaid cost per dollar of Medicaid revenue (capped at 5), splits:
     93% become uninsured (CBO, 2034), of whom 56% still use care (it becomes uncompensated care) and 44% do not
     (cost removed); the rest find other coverage that is taken to pay the care's cost.
  4. Margins after: operating margin (G-3 line 5 plus other operating income over line 3 plus the same) and total margin
     (line 29 over line 3 plus line 25), before and after. Filing errors and operating-margin outliers (outside 2
     interquartile ranges) stay in the dollar sums and leave the margin sums.
- Scenarios: low, middle and high losses are Urban Institute and RWJF's (March 2026, Appendix Table A.2) work-requirement
  declines under high, medium and low state mitigation. Middle is the default. The official federal estimates (CMS's
  interim final rule, CBO) line up with the low case.
- Decisions that shape the numbers: the method (FY2023 base, S-10 line 2, the scenario inputs, no projection, the
  use-rate what-if; DATA-B-03, decided 2026-11-04); cost reports through the HCRIS layer as filed, nothing annualized,
  the hospital-specific share and its 200-day floor, and line 24's operating entries in the operating margin (DATA-B-03,
  decided 2026-11-05); "as filed" and "settled" labels on measured cost-report numbers (DATA-B-04, decided 2026-11-04);
  Maryland not modeled because of all-payer rates (DATA-B-03, decided 2026-11-06), its hospitals out of the national,
  group and sensitivity roll-ups (class `all_payer`). A state's roll-up is null unless the state has a scenario, so no
  state without one shows a dollar figure. Non-expansion states and Wisconsin (no VIII group) have no scenario; a
  hospital without a base-year cost report has none either.
- State classes: every state or territory in the hospital master has an entry in `states`. Classes: `scenario`,
  `no_viii_group` (Wisconsin), `not_expansion`, `all_payer` (Maryland) and `territory` (Puerto Rico, Guam, the U.S.
  Virgin Islands, American Samoa, the Northern Mariana Islands: not in Urban's table, not modeled, roll-up null; Puerto
  Rico's CMS-64 VIII share is kept as information only). Their hospitals carry the same class (55 `territory` rows) and
  no `share_factor`. Territories had no loss, so no total moved. `viii_basis` is `ffy2023` for all but North Carolina and
  South Dakota, which are `latest4`: CMS-64 has no complete FFY2023 for them, so their latest four quarters stand in,
  and their next-year and net-of-DSH sensitivities equal the base share.
- Which roll-up to quote: `national` and the groups cover every hospital with a cost report outside Maryland, including
  the ones in states with no scenario (`national.hospitals` counts them all, 4,327). Dollar totals and counts come from
  `national`. Any percent or margin headline comes from `groups.expansion_states`: added uncompensated care is +24.8%
  of those hospitals' uncompensated cost, but +13.4% over `national`, because `national` spreads it over hospitals with
  no loss. 21 acute hospitals with a cost report have no urban/rural flag (`urban` null) and are in neither the `rural`
  nor the `urban` group.
- `middle_lost` is 0 for a hospital scored out as a filing error and for one with no Medicaid revenue; the reason is in
  its `flags`. A page shows the reason, never "$0".
- Groups: critical access, acute, rural (critical access or non-urban), urban, expansion states, our safety-net flag (the
  Medicaid DSH deeming tests read from the cost report; not an official list), and (added in this version) public,
  nonprofit and for-profit from the master's ownership field (Government, Nonprofit, For-profit; Unknown and blank are
  in none), fewer than 50 beds, and 300 or more beds. Sensitivities: lines 2 + 5, next year's share, share net of DSH,
  use rate at its ends, state share only.
- FY2023 results, national, Maryland out (4,327 hospitals with a cost report, 3,044 in scenario states):

  | Scenario | Revenue lost | Added uncompensated care | Lose 1 point of operating margin | Total margin positive to negative |
  |---|---|---|---|---|
  | Low | $4.83B | $3.36B | 94 | 16 |
  | Middle | $7.93B | $5.51B | 234 | 36 |
  | High | $11.49B | $7.97B | 395 | 50 |

- Each hospital's row carries its base fields rounded (dollars to whole dollars; ratios and shares to 6 places), so a
  browser rerun matches the roll-ups to rounding, not exactly. The cost reports are early: FY2023 is under 80% settled
  (the HCRIS layer's flag), and the page re-bases to FY2024 at about 80% settled.

## team methods_version 1 (2026-11-19)
- `data/emitted/team/fy2027/team.json` holds the data behind the TEAM pages (the Transforming Episode Accountability
  Model, 42 CFR 512 subpart E): CMS's preliminary performance year 2 target prices, an episode estimate, target amount
  and quality percentiles for each hospital on CMS's TEAM list, and a status for every hospital in the hospital master.
  It is estimated from public files, not CMS's own episode attribution. `fy` is 2027: performance year 2 is calendar
  2027, priced with FY2027 MS-DRGs. Built by `pp_pipeline/emit_team.py` (run by `run.py emit`) from the six TEAM pins
  (`data/pinned/team-py2/`), OMB's July 2023 CBSA delineation (`data/pinned/omb-delineation-2023/`), the FY2027
  county-to-CBSA crosswalk, the us-atlas county shapes and the emitted hospital master. Method: `pp_engine/team/`.
- Prices: CMS's preliminary PY2 target prices, rounded to the cent, by MS-DRG and census division (the territories are
  priced with division 9, as CMS's workbook does). Category averages are CMS's own rows; spinal fusion has none, so its
  average is the plain mean of its DRG prices in each division, and `categoryAvgDerived` lists it.
- Episodes: a participant's Medicare fee-for-service inpatient discharges under each category's DRGs in the latest
  data year (CMS's Medicare Inpatient Hospitals by Provider and Service file, data year 2024). Discharges under DRGs the
  FY2027 grouper no longer has move to their successors: 453-455 to 426-428 and 456-458 to the new 523-525, all of
  them; 459 and 460 split evenly between 447 and 450, and between 448 and 451 (the public file has no procedure codes to
  split them as CMS does). Both halves of each split land in one category, so every category count stays whole; only
  the mix of DRG prices behind a count is an even guess. The counts are a floor: CMS leaves out any hospital-DRG cell under
  11 discharges (`hidden` counts the category's absent cells), outpatient joint replacement and spinal fusion are not
  in the file, and CMS attributes episodes after exclusions the file cannot apply.
- Price and target: a category's price is the episode-weighted mean of the hospital's division DRG prices, or the
  category average when it has no episodes; the target is episodes times price summed over the five categories, to the
  cent (equal, within a cent, to the sum over DRGs). Low volume (§ 512.550(c)(9), fewer than 31 episodes in the 3-year
  baseline) is approximated as the two data years' (2023 and 2024) episodes times 3/2 under 31.
- Quality: Hybrid hospital-wide readmission and surgical-complication mortality (ISCMR) values from the Provider Data
  Catalog. A participant's percentile per measure is the share of the other hospitals in the cohort with a worse
  (higher) value or the same value, floored to a whole percent; ties take the higher percentile (§ 512.547(b)(1)(i)(A)).
  The cohort, an approximation of CMS's, is every open IPPS hospital in the master with a value, outside Maryland and
  leaving out Indian Health Service and tribal hospitals: the hospitals TEAM's rules could include, as CMS's cohort is
  (`build.in_quality_cohort`). A participant outside it is ranked against all of it. No value, or no other hospital in
  the cohort to rank against: null (the calculator then uses 50, § 512.547(b)(1)(i)(D)).
  - 2026-11-19, before release: the cohort was every IPPS hospital with a value; leaving out Maryland, IHS and tribal,
    and closed hospitals moves it closer to CMS's. 313 of the 720 participants' percentiles moved, each by one point
    at most (289 on hybrid hospital-wide readmission, 40 on ISCMR); the default hospital is unchanged.
- Track 2 flags: SCH, MDH and EACH from the master's special statuses, and `rural` when the impact file classes it
  rural (its urban flag is false; a hospital the file doesn't class gets no `rural`). Safety-net status is not public, so an empty list does not rule Track 2 out.
- Default hospital: the lower median, by target then CCN, of mandatory participants active in PY2 with no Track 2 flag
  and episodes in 4 or more categories.
- Status, in rule order: on the TEAM list (`in`; `in27` for a start on or after 2027-01-01; `ended` for an end before
  it), Maryland, then for everyone else the county's place. The selected areas are the CBSAs on the list that hold a
  mandatory participant. A county is in one when OMB's July 2023 delineation (OMB Bulletin 23-01, the Census Bureau's
  List 1, pinned as `omb-delineation-2023`) puts it in a selected CBSA. The FY2027 crosswalk's FY2025 CBSA column follows
  that delineation for every county but one: Stanly County, NC (37167), which the crosswalk puts in Charlotte (16740) and
  the delineation in the Albemarle micropolitan area (10620); the delineation decides. The delineation names every county of a CBSA, so a metro's every metropolitan division and a
  micropolitan area's outlying counties are placed directly; the crosswalk, which gives divisions in place of their
  CBSA and leaves micropolitan counties blank, is used only for placing a hospital's county. A mandatory participant
  is in TEAM by definition, so its own county counts as in its list CBSA even where the delineation disagrees. The
  build reports how many disagree and the file records it (`method.areaCheck`), but neither stops on one: the check is
  a Python test (`test_every_mandatory_participants_county_is_in_its_list_cbsa`), which holds the count at none. In this
  build each of the 710 placed mandatory participants sits in a county the delineation puts in its list CBSA; one is
  not placed. (The master's own `cbsa` is not used.) A hospital's county is
  the master's FIPS code, else its county name matched in the crosswalk, else the county shape holding its map point,
  else the county of the other hospitals in its city. Off the list: `outside` (county in no selected area),
  `in_area_kind` (a kind the master marks not paid under the IPPS), `in_area_other` (acute or of unknown kind, yet not
  IPPS-paid: closed, converted and the like), `ihs` (Indian Health Service or tribal), `unlisted` (acute, IPPS, in an
  area, yet not on the list), and `area_unknown` (county not placed, in a state that has a selected area; a state with
  none makes it `outside`). A hospital on the CJR-X list carries `cjrx` around its reason, or around `ended` for one
  that left TEAM; a current participant on the CJR-X list fails the build.
- The list as of 2026-08-18 has 721 CCNs; the master has 720 of them (`a4.teamMissing`). Across the 5,482 master
  hospitals: in 715, in27 2, ended 3, maryland 56, outside 2,134, in_area_kind 338, in_area_other 3, ihs 4,
  unlisted 8, area_unknown 6 (Connecticut hospitals under an old county name; the crosswalk has the state's planning
  regions), cjrx 2,213 (outside 2,204, in_area_other 5, ihs 2, unlisted 2).
- `method`: the numbers the Methods page states rather than types: the DRG remaps and the low-volume scale (the engine's
  `REMAPS` and `BASELINE_SCALE`), each quality measure's cohort size (the cohort above with a value: 2,896 for hybrid
  hospital-wide readmission, 2,269 for ISCMR) and the period its public values cover (one per measure, or the build
  stops), and the list-CBSA check above (711 mandatory participants, 710 placed, none outside their list CBSA).

## team methods_version 2 (2026-11-20)
- `method.cjrSpread`, new: how far hospitals' years in CJR, Medicare's joint-replacement bundle (2016 to 2024), ended
  from target, the evidence for the calculator's default band of ±5% (`schema_version` 2: the field is required). The
  TEAM file gains two inputs: `cjr-reconciliation`, CMS's CJR final reconciliation workbook for performance years 1 to
  7 (one row per hospital and year: the final quality category, episode count, reconciliation amount and whether the
  hospital met CJR's rural definition that year; derived by `pp_pipeline/team/cjr.py`, the raw workbook not in git), and `cjr-target-averages`, the CJR-wide average target
  price per episode in each year, transcribed from the "Overall Average" line of Exhibit IV-9 (p. 48) of the CJR
  evaluation's seventh annual report (The Lewin Group, 2025; the PDF not in git). Method: `pp_engine/team/cjr.py`.
- The derivation keeps every row whose first cell is a CCN. It checks each year's rows against the workbook's own
  Totals row (the episode count exactly, the amount to half a cent; every year matches) and refuses any other row
  under the table that carries an episode count, an amount, a quality category or a rural flag (and a sheet without exactly one
  Totals row), so a hospital whose CCN is stored some other way can't
  drop out unseen. The workbook's "Average row" is skipped.
- CMS published no hospital's target price, so a row's spending against target is approximate: minus its final
  reconciliation amount per episode, over that year's average target price. One average stands in for every
  hospital's own target (its mix of fracture and elective cases, its region), which moves a result most where it sits
  far from target; near target, where the band is, the count holds up.
- The reconciliation amount is also not target minus spending alone. It carries CMS's other adjustments, among them
  the recoupment for high post-episode spending (42 CFR 510.305(j): when a hospital's average Medicare spending in
  the 30 days after its episodes runs more than three standard deviations above its region's average, the excess
  comes off a later reconciliation), which CMS applies after the stop-loss limit. A hospital that owed one reads further over target than its episodes put it. The seventh annual report (p. 52; Exhibit D-46 for the share
  of hospitals) puts these recoupments at 0.1% of all repayments in performance year 7, but up to 29.2% of a hospital's
  repayments that year (6.3% on average) and up to 69.2% in performance year 6 (22.8% on average); 3.4%, 2.8% and
  2.5% of hospitals owed one in performance years 4, 6 and 7. Methods #band says this in words, without the figures.
- Counted: performance years 4, 6 and 7. Years 1 to 3 had lower stop-loss and stop-gain limits (none on a loss in
  year 1); the limits reached 20% in year 4 and stayed there, through performance year 8 (calendar 2024, CJR's
  last), which CMS's workbook (years 1 to 7) does not yet cover. Performance year 5 (the pin's 5.1 and 5.2), which had
  the same limits, is left out because CMS reconciled it under its COVID-19 extreme and uncontrollable circumstances
  policy: the workbook's own column of episodes capped at target counts 14% and 19% of the two parts' episodes,
  against 0.4%, 4.3% and 2.5% in years 4, 6 and 7 (capped for an area's disaster, or from year 6 also for a COVID-19
  diagnosis), from each year's Totals row. The file records the year left out (`eucYear`) so the page names it from data. Only rows of 20
  episodes or more count.
- A zero that hides a result is left out: a hospital rated "Below Acceptable" on quality could not be paid, so its
  zero may stand for a year under target; a zero with no quality category may be a year CMS never reconciled (the pin
  has one, in performance year 1); and every performance year 1 zero, a year with no repayment (none of those years is
  counted).
- A rural hospital's year is left out (`rural`). In performance years 4 and 6 to 8, a hospital that met CJR's rural
  definition (42 CFR 510.2), a sole community hospital, a Medicare-dependent hospital and a rural referral center
  repaid at most 5% of its target, not 20% (42 CFR 510.305(e)(1)(v)(C) and (m)(1)(vii)(C)), so a year far over target
  can end near it in CMS's file and read as inside the band. The pin carries the workbook's own per-year column
  "Meets CJR Rural definition (42 CFR 510.2) for PY<n>" (every year's sheet has it, Y or N on every hospital row; the
  derivation refuses a sheet with none or two, and any other value). CMS's file flags no sole community hospital,
  Medicare-dependent hospital or rural referral center as such, so those that are not rural had the same 5% limit but
  remain in the count; Methods #band says so. Of the 133 rural rows of 20 episodes or more left out, 85 (63.9%) ended
  within 5% of target and 123 (92.5%) within 10%, against 43.9% and 71.0% of the rows counted: the cap's mark.
- The exclusions apply in this order, each row left out under the first that fits: a zero that hides a result, a rural
  hospital's year, a year under 20 episodes. In this build: 1,111 rows in those years with an episode, 34 such zeros
  out (all "Below Acceptable"; 3 of them rural), 138 rural years out, 188 rows under 20 episodes out, 751 counted. Of
  them, 330 ended within 5% of target either way and 533 within 10% (43.9% and 71.0%; 44% and 71% on the page). Before
  the rural years were left out (this entry's first version), 884 were counted (193 under 20 episodes out), 415 within
  5% and 656 within 10% (46.9% and 74.2%; 47% and 74% on the page). A hospital with two rows in a year counts twice, as
  CMS's file has it. The calculator's "why?" and Methods #band print these counts and their shares.
- "Below Acceptable" is censored on one side only. Its zeros are dropped but its repayments stay: 58 of the 751
  counted rows are "Below Acceptable", every one a repayment, so that group enters the count only where it ended over
  target, and the pool leans over target (374 counted rows over target and 377 under; without the group, 316 over and
  377 under). The shares move little either way: leaving out every "Below Acceptable" row in the counted years leaves
  693 rows, 304 within 5% of target (43.9%, against 43.9%; 44% either way on the page) and 499 within 10% (72.0%,
  against 71.0%; 72% against 71%). The page keeps the method above; these figures are recorded here only.

## team methods_version 3 (2026-12-25)
- Spinal fusion episodes reach CMS's priced MS-DRGs by the national case counts CMS published, in place of three
  whole-DRG moves that were wrong (`pp_engine/team/episodes.py`: `CASES_FY2025`, `CASES_FY2027`, `EVEN_SPLITS`; the
  shares, chained as exact fractions, are the file's `method.remaps`). The public file has no procedure codes, so a
  hospital's true mix can differ from these shares, and Methods says so. `schema_version` stays 2.
  1. 456-458 are out. They were moved whole to 523-525, but they are still MS-DRGs in FY2027 and outside TEAM (42 CFR
     512.525(d)(4)). 36% of their cases (2,358 of 6,542 in FY2025 MedPAR; 91 FR 49604), mainly extensive fusions, did
     move to 523-525, and the file can't show whose, so none is counted: a floor for the hospitals that treat them.
     Hidden cells no longer count these three MS-DRGs.
  2. 453-455 split by CMS's FY2023 case counts (89 FR 69046, repeated at 69047-69049), not all to 426-428: 453 to 402 /
     426 / 429 as 791 / 2,664 / 587; 454 to 402 / 427 / 430 as 6,481 / 12,498 / 1,391; 455 to 402 / 428 / 430 as 8,787 /
     7,855 / 345. 453 is the MCC level, so its cervical cases are 429's (with MCC) and the other two's are 430's; the rule's
     table for 429 and 430 (587 and 1,736) agrees. The rule's prose gives 455 as 9,763 / 6,879 / 345. That is an error in
     the rule: only the table's figures give its totals for 402 (16,059) and 428 (7,855), and its average cost for 455.
  3. Then 426-428 give up the cases the FY2027 rule moved to 523-525 (FY2025 cases, 91 FR 49603): 426 keeps 2,044 and sends
     859 to 523 and 220 to 524; 427 keeps 11,359 and sends 2,000 to 524; 428 keeps 7,498 and sends 349 to 525. The rule
     gives the severity of all but 100 of 426's movers (49605); they go to 524, and its total for 523 (1,613, at 49606) allows at
     most 33 of them in 523. The same shares apply to 426's cases that came from 453, all of which had an MCC; the
     average price comes out within about 1% of splitting those apart.
  4. Not moved: the cases that left 402 (96 of 15,344), 447 (66 of 2,428), 448 (258 of 13,835), 450 (40 of 1,141) and
     451 (56 of 12,475), because the rule doesn't give their severity by MS-DRG. The average price is slightly low
     for it: about 87 of the active participants' 17,911 spinal episodes.
  5. 459 and 460 keep the assumed even split.
- In this build, of the 715 participants active in PY2, 158 have a new target amount (156 lower, 2 higher), and 27 of
  them fewer spinal episodes. Spinal episodes go from 18,798 to 17,911 and spinal target dollars from $1,037.5 million to
  $885.1 million: 456-458 out, -$107.8 million; 453-455 split, -$71.5 million; the FY2027 moves, +$26.9 million. No
  low-volume flag, no other category and not the default hospital changes.
- `episodes.episode_count` now refuses a category count that isn't whole. The Medicare inpatient pins keep their 456-458
  rows (`derive.UNCOUNTED_DRGS`), which the build reads past.

## team methods_version 4 (2026-12-26)
- Spinal fusion cases under MS-DRGs 459 and 460 split by the national case counts CMS published, in place of the assumed
  even split (version 3, item 5). `pp_engine/team/episodes.py` `CASES_FY2025` holds them; `EVEN_SPLITS` is gone, so every
  share now comes from CMS's counts. `schema_version` stays 2.
  1. The counts are FY2023 cases, in the table at 89 FR 69050. 459 (with MCC): 3,152 cases, 2,069 of several levels and
     1,098 of one. 460 (without MCC): 28,698, 14,677 and 14,058. The prose at 69051 repeats the counts by levels, not the
     3,152 and 28,698. The several-level counts are the rule's totals for 447 and 448 (69051-69052). It prints no such
     total for 450 or 451.
  2. The two kinds add to 15 and 37 more than all the cases, so that many cases report both. They go to several levels,
     which rank higher in the final surgical hierarchy (table at 69100). So 459 goes to 447 / 450 as 2,069 /
     1,083 (65.6% / 34.4%) and 460 to 448 / 451 as 14,677 / 14,021 (51.1% / 48.9%).
  3. Not applied, in version 3 or here, and now said on the Methods page: the rule also raised cases with a named
     custom-made interbody device to higher-priced MS-DRGs (table at 69058, final at 69060). They are 460's (26 of several
     levels to 447 and at most 38 of one to 450, of 28,698) and 454's of several levels (101 of 20,370, from 427 to 426).
     FY2027 then moved that device's cases on to 523-525, and this site doesn't move them there from these MS-DRGs, so the
     average price is slightly low. With every one priced as 524, the highest they could reach (none had an MCC), spinal
     target dollars would be $1.54 million (0.17%) higher.
- In this build, of the 715 participants active in PY2, 170 have a new target amount, all higher. Spinal target dollars go from
  $885.1 million to $886.6 million (+$1.48 million) on the same 17,911 spinal episodes. No episode count, hidden cell, low-volume
  flag or other category changes.

## sir methods_version 1 (2026-12-07)
- `data/emitted/sir/cy2025/sir.json` holds the data behind the hospital-infections pages: CMS's standardized infection
  ratios (SIRs) for Care Compare's six healthcare-associated infection measures (CLABSI, CAUTI, SSI after colon surgery,
  SSI after abdominal hysterectomy, MRSA bacteremia, C. difficile) in calendar year 2025, the first year on CDC's 2022
  baseline, with CY2024 (2015 baseline) beside it and CY2017 to CY2025 as a series (CY2020 was not published). Care
  Compare's results are by calendar year, so the file sits in a `cy<YYYY>` folder and its `fy` is the calendar year,
  2025. Built by `pp_pipeline/emit_sir.py` (run by `run.py emit`) from the SIR extracts (`hai-cy<YYYY>`: SIR, observed,
  predicted) and their companions (`hai-detail-cy<YYYY>`: 95% interval, exposure, CMS's call, footnote), CMS's CY2025
  state file (`hai-state-cy2025`), the HVBP FY2026 Safety file (`hvbp-safety-fy2026`), the emitted hospital master and
  the HACRP site's emitted FY2026 file. Method: `pp_engine/sir.py`.
- Hospitals: one row for each hospital with at least one numeric CY2025 SIR (2,810 of the 4,787 CCNs in CMS's file),
  with the master's name, city, state, beds, teaching status and kind. All six measures are kept for each, with CMS's
  counts even where there is no SIR (footnote 13: fewer than 1.0 infection predicted), so the page can give CMS's
  reason. CY2024's SIR, call and observed count (`prior`) are each null where CMS gave none that year, never 0; the
  observed count is kept wherever CMS gives one, so it can be a number beside a null SIR (e.g. fewer than 1.0 predicted).
  `prior` is null when the hospital had no row in CY2024's file.
- CMS's call is its own "Compared to National" text, never recomputed: better, same (no different) or worse than the
  national benchmark, or null (no call; it comes exactly where the SIR does, or the build stops). Recomputing observed
  over predicted matches CMS's SIR to half a unit of its third decimal for every numeric SIR in every year; the only
  third-decimal differences are exact halves (e.g. 2 / 1.28 = 1.5625, published 1.563), which CMS rounds up.
- Footnotes: CMS's codes as integers, ascending. CY2017's file spells them out ("13 - Results cannot be calculated
  ...") and joins several with a comma; each is reduced to its leading number. The detail extract keeps the SIR row's
  footnote; footnote 8 (no lower limit) sits on CMS's lower-limit row, so it is added where the SIR is numeric and
  observed is 0, which is exactly where CMS gives it.
- National, per measure (CY2025, hospitals with a numeric SIR on the measure): the count, CMS's better, same and worse
  calls, observed and predicted sums (`math.fsum`, 3 decimals) and their ratio (the pooled SIR), the median SIR, how
  many have an SIR over 1, the median of observed minus predicted among them, and how many sit within one infection of
  predicted either way. Across measures: 61,043 observed and 83,372.676 predicted over every hospital-measure with a
  numeric SIR; worse and better calls; hospitals with a worse call; and hospitals with an SIR outside HACRP FY2026 (no
  row in its file) by master kind.
- The series (`years`): per year and measure, hospitals with a numeric SIR, and, over every hospital in that year's
  file with counts (observed, predicted and exposure; a hospital has all three or none, but for a few exposure-only
  rows, which are left out), the observed, predicted and exposure sums, the pooled SIR and the reported rate (observed
  per 1,000 central-line days, catheter days, procedures or patient days). The rate is not risk-adjusted, so it alone
  runs across the baseline change; SIRs on the two baselines are not comparable. The series' pooled SIR pools more
  hospitals than the national figure above (those with counts but no SIR too), so the two differ slightly (C. diff,
  CY2025: 0.710 against 0.709).
- The break (`break`): per measure, hospitals with a numeric SIR in both CY2024 and CY2025, their median SIR each year,
  and the 3x3 grid of CMS's calls (rows CY2024's, columns CY2025's), with the same grid for CY2023 to CY2024 (one
  baseline) as a control.
- States: CMS's state file as published (56 states and territories; SIR and 95% limits, null with footnote 5 where CMS
  has none). It has no national row (CMS's national SIR is 1 by definition), so none is carried.
- HACRP FY2026, for a hospital with a row in the HACRP site's file: each measure's contribution to the Total HAC Score,
  its z-score over the number of measures with one (the score is their equal-weight mean), to 6 decimals; the total;
  and CMS's decision (yes, no, or na for Maryland). The contributions' sum must equal CMS's total within 0.0001 (both
  published to 4 decimals) for every hospital, or the build stops. `hacrpLink`: among hospitals CMS cut (a total and a
  Yes; 718), how many had each measure as the one that added most (the largest z-score, ties to the first in PSI 90,
  CLABSI, CAUTI, SSI, CDI, MRSA order, as the HACRP page counts it).
- HVBP FY2026, for a hospital with a row in CMS's Safety file: the points (0-10) CMS gave each infection measure
  (CLABSI, CAUTI, SSI combined, MRSA, C. diff; null when not scored) and their sum, SEP-1's points, and how many Safety
  measures CMS scored (the five and SEP-1), so the page can put the infection points over the domain's possible points
  (10 per scored measure).
- The example hospital (`example`): the lowest CCN that passes, in order: not in Virginia (`SKIP_STATE`, the same state
  as web/skip-state.js `DEFAULT_SKIP_STATE`, which no page picks a hospital for the reader from); 200 to 400 beds; a
  numeric CY2025 SIR on all six measures; in HACRP FY2026 and in HVBP FY2026; at least one better and one worse CY2025
  call; 8 to 20 C. diff infections predicted in CY2025; C. diff called better in CY2024 and no different in CY2025, with
  a CY2025 SIR over 1. No hospital passing stops the build. The file records how many pass each step; in this build
  2742, 822, 150, 143, 17, 7 and 1.
