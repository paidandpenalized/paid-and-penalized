// The infections pages' method constants: the six measures in CMS's order, the two baselines, which data year and baseline
// each release and program year uses (the calendar, and `iso`, how its dates print), and the drawing constants a figure's
// words name. Every date and year here is a rule from a CMS or CDC source; its claim id (sites/sir/CLAIMS.md) is beside it.

// The site's claim-id prefix (sites/sir/CLAIMS.md), the method constants the copy gate checks, and each one's claim.
export const CLAIM_PREFIX = 'SIR';
export const METHOD_CONSTANTS = Object.freeze({ OLD_BASELINE: 'number', NEW_BASELINE: 'number', MIN_PREDICTED: 'number', CI_LEVEL: 'number', HACRP_CUT: 'number', TPS_MAX: 'number', SAFETY_WEIGHT: 'number', HVBP_MAX_POINTS: 'number', CALENDAR: 'object', FOOTNOTES: 'object', MEASURES: 'object' });

// The rules the hub's infections section shares (the measures, baselines, footnotes, HACRP and HVBP scales and the
// calendar) live in web/sir/rules.js; the site's pages read them from here.
export {
  CALENDAR, CALLS, FOOTNOTES, HACRP_CUT, HACRP_FIRST_NEW, HACRP_IDS, HACRP_NOT_INFECTION, HVBP_DATA, HVBP_FIRST_NEW, HVBP_MAX_POINTS,
  MEASURES, MEASURE_IDS, MIN_PREDICTED, NEW_BASELINE, OLD_BASELINE, SAFETY_WEIGHT, TPS_MAX, calendarRow, iso,
} from '../../../web/sir/rules.js';
// The measure the page leads with: the one the baseline change moved most, and the one with the most hospitals.
export const LEAD = 'cdiff';
// CMS's interval around each SIR, and its call: better or worse only when the whole interval sits under or over 1.0. SIR-08.
export const CI_LEVEL = 95;
// Step 1's illustration of a ratio CMS usually calls no different: this many predicted, this many reported.
export const EXAMPLE_PAIR = Object.freeze({ pred: 2, obs: 4 });
// HACRP: the number in the name of its one measure that is not an infection (PSI 90). SIR-15.
export const HACRP_PSI = '90';
// The IPPS final rules the calendar cites (FY2026's and FY2027's). SIR-48.
export const RULE_YEARS = Object.freeze([2026, 2027]);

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

// CDC's same-data comparison of the two baselines (SIR-11, SIR-33): the measures whose SIRs came out generally higher on
// the new one. For the others CDC found them about the same.
export const CDC_HIGHER = Object.freeze(['cauti', 'clabsi', 'cdiff']);
