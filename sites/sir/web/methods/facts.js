// The counts the infections Methods page states, read from the program page's view (view.js programView) and the
// manifest's entries for the SIR file's pins (data.js loadSources). Pure.
import { US_STATES } from '../../../../engine/js/states.js';
import { EXCESS_REACH, FOOTNOTES, MEASURE_IDS } from '../constants.js';
import { t } from './copy.js';

// Every measure entry of every hospital on the page (six per hospital; an entry is null only where CMS has no row).
const entriesOf = (view) => view.hospitals.flatMap((h) => MEASURE_IDS.map((id) => h.m[id]).filter(Boolean));

// ---------- the sources ----------

// The SIR file's pins in the page's three tables: Care Compare's hospital infection files by year (each year's ratios and
// counts, then its detail companion), CMS's state and HVBP Safety files, and the rest (the hospital list's, the map's and
// HACRP's file's pins), each kept in the file's order.
const HAI = /^hai-(detail-)?cy(\d{4})$/;
const OTHER = /^(hai-state-|hvbp-)/;
export function sourceGroups(sources) {
  const hai = sources.filter((e) => HAI.test(e.id)).sort((a, b) => {
    const [, da, ya] = HAI.exec(a.id);
    const [, db, yb] = HAI.exec(b.id);
    return ya === yb ? Number(Boolean(da)) - Number(Boolean(db)) : Number(ya) - Number(yb);
  });
  const other = sources.filter((e) => OTHER.test(e.id));
  const shared = sources.filter((e) => !HAI.test(e.id) && !OTHER.test(e.id));
  return { hai, other, shared };
}

// The date a pin's source gives it: CMS's release date, else its last change, else the date in the name of the CMS
// archive it was taken from; null when the source gives none. { kind: 'released' | 'modified' | 'archive', date }.
const ARCHIVE_DATE = /_(\d{4}-\d{2}-\d{2})\.zip$/;
export function pinDate(e) {
  if (e.pdcReleased) return { kind: 'released', date: e.pdcReleased };
  if (e.pdcModified) return { kind: 'modified', date: e.pdcModified };
  const archive = ARCHIVE_DATE.exec(e.derivedFrom?.file ?? e.memberOf?.file ?? '');
  return archive ? { kind: 'archive', date: archive[1] } : null;
}

// Where a pin is published: its landing page, else the file's own address, else the address of the file it was taken from.
export const pinHref = (e) => e.landingPage ?? e.downloadUrl ?? e.derivedFrom?.downloadUrl ?? e.memberOf?.downloadUrl ?? null;

// ---------- the ratio ----------

// CMS publishes its SIRs to three decimals; a recomputed ratio matches when it is within half a unit of the third.
const CMS_DECIMALS = 3;
const HALF_UNIT = 0.5 * 10 ** -CMS_DECIMALS;
// A floating-point allowance for an exact half (2 / 1.28 = 1.5625, which CMS rounds up).
const EPSILON = 1e-9;
// Reported over predicted against CMS's SIR, for every ratio on the page: { n, k } (k: those that match).
export function sirCheck(view) {
  const ratios = entriesOf(view).filter((e) => e.sir !== null);
  return { n: ratios.length, k: ratios.filter((e) => Math.abs(e.obs / e.pred - e.sir) <= HALF_UNIT + EPSILON).length };
}

// ---------- CMS's footnotes ----------

// The table of CMS's reasons: one row for each reason the page gives a measure with no ratio (the words.js reasonText the
// entry carries), in the order the page prefers them, then footnote 8 (which comes with a ratio), then no footnote the page
// explains. Each row: { code (or null), few (the footnote-13 row whose prediction is under the minimum), shows (the page's
// words), mean (the methods copy key of CMS's meaning), n (hospital-measures) }.
const NO_RATIO = [
  { code: FOOTNOTES.fewPredicted, few: true, shows: 'fnFew', mean: 'fnMeanFew' },
  { code: FOOTNOTES.fewPredicted, shows: 'fn13', mean: 'fnMean13' },
  ...['notInReporting', 'notApplicable', 'notAvailable', 'exception', 'partialException', 'shortPeriod'].map((k) => ({ code: FOOTNOTES[k], shows: `fn${FOOTNOTES[k]}`, mean: `fnMean${FOOTNOTES[k]}` })),
];
export function reasonRows(view) {
  const entries = entriesOf(view);
  const missing = entries.filter((e) => e.sir === null);
  const rows = [...NO_RATIO, { code: null, shows: 'noResult', mean: 'fnMeanNone' }].map((r) => ({ few: false, ...r, n: missing.filter((e) => e.reasonText === t(r.shows)).length }));
  const noLower = { code: FOOTNOTES.noLower, few: false, shows: `fn${FOOTNOTES.noLower}`, mean: `fnMean${FOOTNOTES.noLower}`, n: entries.filter((e) => e.sir !== null && e.fn.includes(FOOTNOTES.noLower)).length };
  const counted = rows.reduce((s, r) => s + r.n, 0);
  if (counted !== missing.length) throw new RangeError(`SIR Methods: ${missing.length - counted} measures with no ratio give a reason the table lacks`);
  return { rows: [...rows.slice(0, -1), noLower, rows[rows.length - 1]], entries: entries.length, missing: missing.length };
}

// ---------- ratings ----------

// CMS's ratings across the six measures, and how many SIRs over 1 it rates no different.
export function ratingCounts(view) {
  const sum = (k) => view.measures.reduce((s, m) => s + m[k], 0);
  const over = entriesOf(view).filter((e) => e.sir !== null && e.sir > 1);
  return { better: sum('better'), same: sum('same'), worse: sum('worse'), over: over.length, overSame: over.filter((e) => e.call === 'same').length };
}

// ---------- over prediction ----------

// Hospital-measures in the histograms' end columns (more than EXCESS_REACH − ½ infections over or under), all measures.
export const endBinCount = (view) => view.measures.reduce((s, m) => s + m.excessBins[0] + m.excessBins[2 * EXCESS_REACH], 0);

// ---------- who is outside ----------

const IN_STATES = new Set(US_STATES.map(([code]) => code));
// The hospitals the page tags "No payment effect" (a row in neither HACRP's nor HVBP's file: Maryland's VA and military
// hospitals among them), by kind and outside the states and D.C.; and the Maryland hospitals HACRP scores, which the page
// tags apart.
export function outsideCounts(view) {
  const out = view.hospitals.filter((h) => !h.inHacrp && !h.inHvbp && !h.maryland);
  const byKind = { acute: 0, cah: 0, va: 0, dod: 0 };
  for (const h of out) byKind[h.kind] += 1;
  return { n: out.length, byKind, territories: out.filter((h) => !IN_STATES.has(h.state)).length, maryland: view.hospitals.filter((h) => h.maryland).length };
}

// The states and territories in CMS's state file, and its state-measures with no SIR.
export function stateCounts(view) {
  const rows = Object.values(view.states);
  return { n: rows[0].length, none: rows.reduce((s, list) => s + list.filter((r) => r.sir === null).length, 0) };
}
