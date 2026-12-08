// The infection measures' rules the infections program page (sites/sir) and the infections section on a hospital's page
// across the programs (hub/hospital/infections.js) both use: the six measures in CMS's order, CMS's calls, the two
// baselines, CMS's footnotes, a hospital's payment programs, which data year and baseline each release and program year
// uses (the calendar), and the HACRP and HVBP scales. Every date and year here is a rule from a CMS or CDC source; its claim id (sites/sir/CLAIMS.md) is beside it.
// The site's constants (sites/sir/web/constants.js) re-export these and name them for the copy gate.

// The six measures, in CMS's order (HAI_1 to HAI_6), each with the measure CMS's HACRP and HVBP files score it under
// (both programs score the two surgical-site measures as one SSI measure), and the exposure its reported rate is per.
//   id     this site's key; hacrp: the HACRP file's measure id; unit: the exposure CMS's file counts (copy names it)
//   per    the rate's multiplier: reported per `per` units of exposure
export const MEASURES = Object.freeze([
  { id: 'clabsi', n: 1, hacrp: 'CLABSI', hvbp: 'clabsi', unit: 'lineDays', per: 1000 },
  { id: 'cauti', n: 2, hacrp: 'CAUTI', hvbp: 'cauti', unit: 'catheterDays', per: 1000 },
  { id: 'ssiColon', n: 3, hacrp: 'SSI', hvbp: 'ssi', unit: 'procedures', per: 100 },
  { id: 'ssiHyst', n: 4, hacrp: 'SSI', hvbp: 'ssi', unit: 'procedures', per: 100 },
  { id: 'mrsa', n: 5, hacrp: 'MRSA', hvbp: 'mrsa', unit: 'patientDays', per: 10000 },
  { id: 'cdiff', n: 6, hacrp: 'CDI', hvbp: 'cdi', unit: 'patientDays', per: 10000 },
]);
export const MEASURE_IDS = Object.freeze(MEASURES.map((m) => m.id));

// CMS's calls ("Compared to National"), in order: the emitted file's words for them and the order its grids follow.
export const CALLS = Object.freeze(['better', 'same', 'worse']);

// HACRP's measures in its file's order (sites/hacrp), and the one that is not an infection.
export const HACRP_IDS = Object.freeze(['PSI90', 'CLABSI', 'CAUTI', 'SSI', 'CDI', 'MRSA']);
export const HACRP_NOT_INFECTION = 'PSI90';

// The baselines: the year of national data CDC's prediction models were fit to. SIR-03, SIR-04.
export const OLD_BASELINE = 2015;
export const NEW_BASELINE = 2022;

// An SIR is the reported count over the predicted one; CDC computes none when fewer than this many are predicted. SIR-06.
export const MIN_PREDICTED = 1;
// CMS's footnote numbers the pages explain in words (pdc-footnotes). SIR-07.
export const FOOTNOTES = Object.freeze({ shortPeriod: 3, notAvailable: 5, noLower: 8, notApplicable: 12, fewPredicted: 13, notInReporting: 19, exception: 28, partialException: 29 });

// Maryland's hospitals: scored by HACRP but paid under the state's own system, so its cut doesn't apply. SIR-35.
export const MARYLAND = 'MD';
// A row of the emitted file's hospitals as its payment programs: in HACRP (a HACRP entry, outside Maryland), in HVBP (an
// HVBP entry), or Maryland's (a HACRP entry, the state's own system). A hospital none of the three is outside both programs.
export const programsOf = ({ state, hac, vbp }) => ({
  inHacrp: hac !== null && state !== MARYLAND, inHvbp: vbp !== null, maryland: hac !== null && state === MARYLAND,
});

// HACRP: the cut (a share of a hospital's IPPS payments) for the quarter with the highest Total HAC Scores. SIR-15.
export const HACRP_CUT = 0.01;
// HVBP: the total performance score's scale, and the Safety domain's weight in it. SIR-17.
export const TPS_MAX = 100;
export const SAFETY_WEIGHT = 0.25;

// HVBP FY2026, the year the pages' HVBP numbers come from: its performance period's calendar year, how many of its Safety
// measures are infection measures (the sixth is SEP-1; SIR-39), and its baseline (2015's until FY2029; SIR-48). Its
// performance period (CY2024, SIR-52) has no row in the calendar (SIR-47 gives FY2027's on).
export const HVBP_DATA = Object.freeze({ fy: 2026, cy: 2024, infections: 5, baseline: OLD_BASELINE });
// HVBP_DATA for the infections file's HVBP year (meta.hvbpFy); throws for any other, whose data year and baseline these
// rules don't hold.
export function hvbpData(fy) {
  if (fy !== HVBP_DATA.fy) throw new RangeError(`SIR: the HVBP rules are FY${HVBP_DATA.fy}'s, not FY${fy}'s`);
  return HVBP_DATA;
}

// HVBP's infection measure scores: each 0 to 10 points (the greater of achievement and improvement). SIR-18.
export const HVBP_MAX_POINTS = 10;

// A calendar date [year, month, day] as YYYY-MM-DD.
export const iso = ([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// The calendar (Figure: which year, which baseline): each release or program year, the infection data it uses, on which
// baseline, and the fiscal year whose payments it changes. Dates are [year, month, day]. Each row's claim is beside it.
const CY = (y) => ({ start: [y, 1, 1], end: [y, 12, 31] });
const CYS = (a, b) => ({ start: [a, 1, 1], end: [b, 12, 31] });
const FY = (y) => ({ start: [y - 1, 10, 1], end: [y, 9, 30] });
export const CALENDAR = Object.freeze([
  { group: 'cc', key: 'ccFall', release: 2026, data: { ...CY(2025), baseline: NEW_BASELINE }, pay: null, claim: 'SIR-03' },
  { group: 'hacrp', key: 'hacrpFy', fy: 2026, data: { ...CYS(2023, 2024), baseline: OLD_BASELINE }, pay: FY(2026), claim: 'SIR-22' },
  { group: 'hacrp', key: 'hacrpFyLast', fy: 2027, data: { ...CYS(2024, 2025), baseline: OLD_BASELINE }, pay: FY(2027), claim: 'SIR-46' },
  { group: 'hacrp', key: 'hacrpFyFirst', fy: 2028, data: { ...CYS(2025, 2026), baseline: NEW_BASELINE }, pay: FY(2028), claim: 'SIR-24' },
  { group: 'hvbp', key: 'hvbpFy', fy: 2027, data: { ...CY(2025), baseline: OLD_BASELINE }, pay: FY(2027), claim: 'SIR-25' },
  { group: 'hvbp', key: 'hvbpFyLast', fy: 2028, data: { ...CY(2026), baseline: OLD_BASELINE }, pay: FY(2028), claim: 'SIR-47' },
  { group: 'hvbp', key: 'hvbpFyFirst', fy: 2029, data: { ...CY(2027), baseline: NEW_BASELINE }, pay: FY(2029), baselinePeriod: CY(2025), claim: 'SIR-27' },
]);
// A calendar row by its key.
export const calendarRow = (key) => CALENDAR.find((r) => r.key === key);
// The first program years on the new baseline (from the calendar).
export const HACRP_FIRST_NEW = calendarRow('hacrpFyFirst').fy;
export const HVBP_FIRST_NEW = calendarRow('hvbpFyFirst').fy;
// A HACRP program year's infection data, from its calendar row: the calendar years it scores ([first, last]) and their
// baseline. Throws for a year the calendar lacks.
export function hacrpYear(fy) {
  const row = CALENDAR.find((r) => r.group === 'hacrp' && r.fy === fy);
  if (!row) throw new RangeError(`SIR: the calendar has no HACRP FY${fy}`);
  return { years: [row.data.start[0], row.data.end[0]], baseline: row.data.baseline };
}
