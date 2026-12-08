// The infections pages' method constants: the six measures in CMS's order, the two baselines, which data year and baseline
// each release and program year uses (the calendar, and `iso`, how its dates print), and the drawing constants a figure's
// words name. Every date and year here is a rule from a CMS or CDC source; its claim id (sites/sir/CLAIMS.md) is beside it.

// The site's claim-id prefix (sites/sir/CLAIMS.md), the method constants the copy gate checks, and each one's claim.
export const CLAIM_PREFIX = 'SIR';
export const METHOD_CONSTANTS = Object.freeze({ OLD_BASELINE: 'number', NEW_BASELINE: 'number', MIN_PREDICTED: 'number', CI_LEVEL: 'number', HACRP_CUT: 'number', TPS_MAX: 'number', SAFETY_WEIGHT: 'number', HVBP_MAX_POINTS: 'number', CALENDAR: 'object', FOOTNOTES: 'object', MEASURES: 'object' });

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
// The measure the page leads with: the one the baseline change moved most, and the one with the most hospitals.
export const LEAD = 'cdiff';

// HACRP's measures in its file's order (sites/hacrp), and the one that is not an infection.
export const HACRP_IDS = Object.freeze(['PSI90', 'CLABSI', 'CAUTI', 'SSI', 'CDI', 'MRSA']);
export const HACRP_NOT_INFECTION = 'PSI90';

// The baselines: the year of national data CDC's prediction models were fit to. SIR-03, SIR-04.
export const OLD_BASELINE = 2015;
export const NEW_BASELINE = 2022;

// An SIR is the reported count over the predicted one; CDC computes none when fewer than this many are predicted. SIR-06.
export const MIN_PREDICTED = 1;
// CMS's footnote numbers the page explains in words (pdc-footnotes). SIR-07.
export const FOOTNOTES = Object.freeze({ shortPeriod: 3, notAvailable: 5, noLower: 8, notApplicable: 12, fewPredicted: 13, notInReporting: 19, exception: 28, partialException: 29 });

// CMS's interval around each SIR, and its call: better or worse only when the whole interval sits under or over 1.0. SIR-08.
export const CI_LEVEL = 95;
// Step 1's illustration of a ratio CMS usually calls no different: this many predicted, this many reported.
export const EXAMPLE_PAIR = Object.freeze({ pred: 2, obs: 4 });

// HACRP: the cut (a share of a hospital's IPPS payments) for the quarter with the highest Total HAC Scores, and the number
// in the name of its one measure that is not an infection (PSI 90). SIR-15.
export const HACRP_CUT = 0.01;
export const HACRP_PSI = '90';
// HVBP: the total performance score's scale, and the Safety domain's weight in it. SIR-17.
export const TPS_MAX = 100;
export const SAFETY_WEIGHT = 0.25;

// HVBP FY2026, the year this page's HVBP numbers come from: its performance period's calendar year (2015 baseline) and
// how many of its Safety measures are infection measures (the sixth is SEP-1). SIR-47, SIR-39.
export const HVBP_DATA = Object.freeze({ fy: 2026, cy: 2024, infections: 5 });
// The IPPS final rules the calendar cites (FY2026's and FY2027's). SIR-48.
export const RULE_YEARS = Object.freeze([2026, 2027]);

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
// The first program years on the new baseline (from the calendar).
export const HACRP_FIRST_NEW = CALENDAR.find((r) => r.key === 'hacrpFyFirst').fy;
export const HVBP_FIRST_NEW = CALENDAR.find((r) => r.key === 'hvbpFyFirst').fy;

// Drawing constants a figure's words name.
// The hero's reach either way, in infections: a hospital further over or under is drawn to here, its hairline torn.
export const HERO_CLIP = 16;
// The over-prediction histograms' bins: one infection wide, the end bins holding everything past them.
export const EXCESS_REACH = 6;
// "Within one infection" of the prediction, either way.
export const WITHIN = 1;
// Step 3's "more than four in five": a measure counts as mostly "no different" when over this share of its hospitals
// are (this page's choice of words, not a CMS rule).
export const MOSTLY_SAME = 0.8;
// The peer strips and state chart's scale top (an SIR past it is drawn at it) and the strips' bin width.
export const PEER_MAX = 3;
export const PEER_STEP = 0.05;
// The map's steps: under 1.0 (each edge starts a lighter step, closer to 1.0) and at or over it.
export const MAP_UNDER = Object.freeze([0.6, 0.8]);
export const MAP_OVER = Object.freeze([1, 1.2]);

export const CLAIMS = Object.freeze({
  OLD_BASELINE: 'SIR-04', NEW_BASELINE: 'SIR-03', MIN_PREDICTED: 'SIR-06', CI_LEVEL: 'SIR-08', HACRP_CUT: 'SIR-15', TPS_MAX: 'SIR-17',
  SAFETY_WEIGHT: 'SIR-17', HVBP_MAX_POINTS: 'SIR-18', CALENDAR: 'SIR-22', FOOTNOTES: 'SIR-07', MEASURES: 'SIR-09',
});
