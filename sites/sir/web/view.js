// The infections program page's view: everything the page draws, derived from the emitted SIR file (schemas/sir.schema.json)
// in one place, so the figures stay drawing code. Pure: the file and the atlas in, the view out.
import { median } from '../../../engine/js/stats.js';
import { US_MAP_CODES, stateShapes } from '../../../web/charts/geo.js';
import { isoDate, shortIsoDate } from '../../../web/render/format.js';
import { hacrpYear, hvbpData, programsOf } from '../../../web/sir/rules.js';
import { withReason } from './asset.js';
import { CALLS, EXCESS_REACH, HACRP_IDS, HVBP_DATA, HVBP_MAX_POINTS, LEAD, MEASURES, MEASURE_IDS, RULE_YEARS, SAFETY_WEIGHT, TPS_MAX } from './constants.js';
import { fill } from './copy.js';
import { payKey } from './figures/every-view.js';
import { countText } from './words.js';

const KINDS = { acute: 'acute', critical_access: 'cah', va: 'va', dod: 'dod' };
const gridOf = (rows) => Object.fromEntries(CALLS.map((a, i) => [a, Object.fromEntries(CALLS.map((b, j) => [b, rows[i][j]]))]));

// A hospital row of the file as the page's hospital object.
function hospitalOf(row) {
  const m = Object.fromEntries(MEASURE_IDS.map((id, i) => {
    const e = row.m[i];
    return [id, e ? withReason({ obs: e.o, pred: e.p, sir: e.sir, lo: e.lo, hi: e.hi, exp: e.exp, call: e.call, fn: e.fn, prior: e.prior ? { sir: e.prior.sir, call: e.prior.call, obs: e.prior.o } : null }) : null];
  }));
  return {
    ccn: row.ccn, name: row.name, city: row.city ?? '', state: row.state, beds: row.beds, teach: row.teach, kind: KINDS[row.kind] ?? row.kind,
    ...programsOf(row), hac: row.hac, vbp: row.vbp, m,
  };
}

// The over-prediction histogram's bins: one infection wide, centered on whole numbers from −reach to +reach (the end bins hold
// everything past them), and each bin's words for a tooltip or a table head.
const binOf = (x) => Math.max(-EXCESS_REACH, Math.min(EXCESS_REACH, Math.round(x))) + EXCESS_REACH;
function binRange(j) {
  const c = j - EXCESS_REACH;
  if (c === -EXCESS_REACH) return fill('rangeUnder', { v: countText(EXCESS_REACH - 0.5) });
  if (c === EXCESS_REACH) return fill('rangeOver', { v: countText(EXCESS_REACH - 0.5) });
  if (c === 0) return fill('rangeNear', {});
  return c > 0 ? fill('rangeBetween', { a: countText(c - 0.5), b: countText(c + 0.5) }) : fill('rangeBetweenUnder', { a: countText(-c - 0.5), b: countText(-c + 0.5) });
}

// A year's reported rate, per `per` units of the measure's exposure (the file's is per 1,000).
const FILE_PER = 1000;

// HVBP: a hospital's infection points ({ sum, n }: its points and how many Safety measures CMS scored) as total performance
// score points: over the Safety domain's possible points (ten for each measure scored), times the domain's weight.
export const tpsPoints = (v) => (v.sum / (HVBP_MAX_POINTS * v.n)) * (SAFETY_WEIGHT * TPS_MAX);

export function programView(file, { atlas }) {
  const hospitals = file.hospitals.map(hospitalOf);
  const byCcn = new Map(hospitals.map((h) => [h.ccn, h]));
  const meta = {
    cy: file.meta.cy, baseline: file.meta.baseline, old: file.meta.prior.baseline, prior: file.meta.prior.cy,
    modified: file.meta.modified, released: file.meta.released, releasedText: isoDate(file.meta.released), releasedShort: shortIsoDate(file.meta.released), window: { start: file.meta.start, end: file.meta.end },
    fileN: file.meta.ccns, historyYears: [file.years[0].cy, file.meta.prior.cy], control: [file.meta.prior.cy - 1, file.meta.prior.cy],
  };
  const withSir = (id) => hospitals.filter((h) => h.m[id] && h.m[id].sir !== null);
  const measures = MEASURE_IDS.map((id, i) => {
    const nat = file.national.measures[i];
    const list = withSir(id);
    const bins = new Array(2 * EXCESS_REACH + 1).fill(0);
    for (const h of list) bins[binOf(h.m[id].obs - h.m[id].pred)] += 1;
    return {
      id, n: nat.n, better: nat.better, same: nat.same, worse: nat.worse, obs: nat.obs, pred: nat.pred, pooled: nat.pooled, median: nat.median,
      over: nat.over1, medianExcess: nat.excess, within1: nat.within1 / nat.n, excessBins: bins,
      points: id === LEAD ? list.map((h) => ({ obs: h.m[id].obs, pred: h.m[id].pred, call: h.m[id].call })) : null,
    };
  });
  const byId = Object.fromEntries(measures.map((m) => [m.id, m]));
  // The whole numbers of infections that bracket every measure's median over prediction (the deck's and Step 2's words).
  const excessSpan = [Math.floor(Math.min(...measures.map((m) => m.medianExcess))), Math.ceil(Math.max(...measures.map((m) => m.medianExcess)))];
  // The scatter's table: hospitals by reported count, in bands, by CMS's call.
  const lead = byId[LEAD];
  const bands = [[0, 0], [1, 4], [5, 9], [10, 24], [25, 49], [50, 99], [100, Infinity]];
  lead.scatterRows = bands.map(([a, b]) => {
    const inBand = lead.points.filter((p) => p.obs >= a && p.obs <= b);
    return { label: b === Infinity ? `${countText(a)}+` : a === b ? countText(a) : `${countText(a)}–${countText(b)}`, ...Object.fromEntries(CALLS.map((c) => [c, inBand.filter((p) => p.call === c).length])) };
  });

  const outside = Object.values(file.national.outsideHacrp).reduce((s, n) => s + n, 0);
  const byKind = { acute: 0, cah: 0, va: 0, dod: 0 };
  for (const h of hospitals) {
    if (!Object.hasOwn(byKind, h.kind)) throw new RangeError(`sir view: a hospital of a kind the page has no words for: ${JSON.stringify(h.kind)}`);
    byKind[h.kind] += 1;
  }
  // The hospitals tagged "No payment effect" (payKey, the tag's and the payment menu's rule). Part 1 names who they are:
  // critical access, VA, military and territory hospitals. An acute hospital in a state or DC among them would make those
  // words wrong.
  const noEffect = hospitals.filter((h) => payKey(h) === 'none');
  const stray = noEffect.find((h) => h.kind === 'acute' && US_MAP_CODES.includes(h.state));
  if (stray) throw new RangeError(`sir view: an acute hospital in a state with no payment effect, which Part 1's words don't cover: ${stray.ccn}`);
  const totals = {
    hospitals: file.national.hospitals, obs: file.national.obs, pred: file.national.pred, worseCalls: file.national.worse, worseHospitals: file.national.worseHospitals,
    noEffect: noEffect.length, betterCalls: file.national.better, betterHospitals: hospitals.filter((h) => MEASURE_IDS.some((id) => h.m[id]?.call === 'better')).length, byKind, outside,
  };

  // The years: one row per calendar year from the first to this one, a year with no file kept as a gap (no rate, no SIR).
  const firstYear = file.years[0].cy;
  const yearList = Array.from({ length: meta.cy - firstYear + 1 }, (_, i) => firstYear + i);
  const gapYear = yearList.find((y) => !file.years.some((r) => r.cy === y)) ?? null;
  const trend = Object.fromEntries(MEASURES.map((m, i) => [m.id, yearList.map((y) => {
    const r = file.years.find((x) => x.cy === y);
    return r ? { year: y, rate: r.m[i].rate === null ? null : (r.m[i].rate * m.per) / FILE_PER, sir: r.m[i].pooled, baseline: r.baseline } : { year: y, rate: null, sir: null, baseline: meta.old };
  })]));
  const yr = (y) => file.years.find((r) => r.cy === y);
  const [now, before] = [yr(meta.cy), yr(meta.prior)];
  const predPer = (r, i) => r.m[i].pred / r.m[i].exp;
  const rateFell = (i) => now.m[i].rate < before.m[i].rate;
  const predFellMore = (i) => predPer(now, i) / predPer(before, i) < now.m[i].rate / before.m[i].rate;
  const fell = MEASURE_IDS.filter((_, i) => rateFell(i)).length;
  // Of the measures whose reported rate fell, those whose predicted rate fell by more (Part 1's "even more on … of them").
  const further = MEASURE_IDS.filter((_, i) => rateFell(i) && predFellMore(i)).length;

  const brk = Object.fromEntries(MEASURE_IDS.map((id, i) => [id, { n: file.break[i].n, medBefore: file.break[i].med24, medAfter: file.break[i].med25, grid: gridOf(file.break[i].grid), control: gridOf(file.break[i].control.grid) }]));
  const medianRose = MEASURE_IDS.filter((id) => brk[id].medAfter > brk[id].medBefore).length;
  const states = Object.fromEntries(MEASURE_IDS.map((id, i) => [id, file.states.map((s) => ({ code: s.st, sir: s.m[i].sir, lo: s.m[i].lo, hi: s.m[i].hi, fn: s.m[i].fn }))]));

  const hacrp = { fy: file.meta.hacrpFy, cut: file.hacrpLink.cut, drivers: Object.fromEntries(HACRP_IDS.map((id) => [id, file.hacrpLink.drivers[id]])), dataYears: hacrpYear(file.meta.hacrpFy).years };
  // HVBP: each hospital's infection points as total performance score points (tpsPoints). "Most" assumes all six Safety
  // measures scored (five infection measures and SEP-1); "mostAlone" is the most for a hospital scored on infection
  // measures alone (no SEP-1 score), every one at the top: the whole domain's weight. Assumes every domain is scored (a
  // hospital missing one has its weights rescaled), so the figure's aggregate, not any one hospital's score.
  const points = hospitals.filter((h) => h.vbp && h.vbp.n > 0 && h.vbp.sum !== null).map((h) => tpsPoints(h.vbp)).sort((a, b) => a - b);
  const hvbp = {
    fy: file.meta.hvbpFy, dataYear: hvbpData(file.meta.hvbpFy).cy, points,
    median: median(points),
    most: tpsPoints({ sum: HVBP_MAX_POINTS * HVBP_DATA.infections, n: HVBP_DATA.infections + 1 }),
    mostAlone: tpsPoints({ sum: HVBP_MAX_POINTS * HVBP_DATA.infections, n: HVBP_DATA.infections }),
  };

  return {
    meta, hospitals, byCcn, measures, byId, excessSpan, totals, fell, further, medianRose, trend, gapYear, break: brk, states, hacrp, hvbp, binRange,
    example: byCcn.get(file.example.ccn), exampleSteps: file.example.steps, shapes: stateShapes(atlas), ruleYears: RULE_YEARS,
  };
}
