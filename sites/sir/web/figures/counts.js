// Part 1, "Over prediction": the two callouts (new for the year; who reports), then four steps, each its words beside its
// figure: an SIR is reported over predicted (the scatter), counting the extra infections (the over-prediction
// rows), "no different" is the usual call (the call bars), and the worksheet (the example's six intervals,
// with Worksheet I under both and a box that swaps in another hospital).
import { drawn, figure, num } from '../../../../web/charts/figure.js';
import { count } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { searchForm } from '../../../../web/render/shell.js';
import { callBars, excessRows, forest } from '../charts/rows.js';
import { scatter } from '../charts/scatter.js';
import { CALLS, CI_LEVEL, EXAMPLE_PAIR, EXCESS_REACH, LEAD, MEASURE_IDS, MOSTLY_SAME, WITHIN } from '../constants.js';
import { fill, t } from '../copy.js';
import { step } from '../pages/parts.js';
import { ONE, callLong, callShort, excessWords, measureName, measureShort, overText, predText, shareText, sirText, sourceHospital } from '../words.js';
import { worseCount, worseIds } from './every-view.js';
import { worksheet } from './worksheet.js';

const CI = `${CI_LEVEL}%`;

// ---------- the callouts ----------
// "Infections fell": the measures whose reported rate fell (fell), and of those, the ones whose predicted rate fell more
// (further). "All of them" only for two or more; with none fell, the callout's title would be wrong, so the build stops.
export function roseText({ meta, fell, further }) {
  if (fell === 0) throw new RangeError('no measure\'s reported rate fell: reword Part 1\'s "Ratios rose, infections fell" callout');
  return fill('newRoseText', {
    prior: String(meta.prior), cy: String(meta.cy),
    fell: fell === MEASURE_IDS.length ? t('allSix') : count(fell),
    further: fell > 1 && further === fell ? t('allSix') : count(further),
  });
}

function callouts(view) {
  const { meta, totals } = view;
  return html`<div class="hgrid">
<aside class="callout" aria-labelledby="callout-new-h">
<p class="cap callout__title" id="callout-new-h">${fill('newTitle', { cy: String(meta.cy) })}</p>
<ul>
<li><strong>${t('newYardstick')}</strong>${fill('newYardstickText', { baseline: String(meta.baseline) })}</li>
<li><strong>${t('newRose')}</strong>${roseText(view)}</li>
</ul>
</aside>
<aside class="callout callout--ink" aria-labelledby="callout-who-h">
<p class="cap callout__title" id="callout-who-h">${t('whoTitle')}</p>
<p>${fill('whoText', { n: count(totals.hospitals), file: count(meta.fileN), acute: count(totals.byKind.acute), cah: count(totals.byKind.cah), va: count(totals.byKind.va), dod: count(totals.byKind.dod), out: count(totals.noEffect) })}</p>
</aside>
</div>`;
}

// ---------- Figure: the scatter ----------
const SCATTER_TICKS = [0, 5, 10, 25, 50, 100, 200];
function scatterFigure(view, n) {
  const lead = view.byId[LEAD];
  const ex = view.example.m[LEAD];
  const max = SCATTER_TICKS[SCATTER_TICKS.length - 1];
  const labels = { x: t('fig1X'), y: t('fig1Y'), line: fill('fig1Line', { one: ONE }), mark: t('fig1Mark'), mark2: fill('fig1Mark2', { obs: count(ex.obs), pred: predText(ex.pred) }) };
  const draw = (width) => scatter({ points: lead.points, max, ticks: width < 400 ? [0, 10, 50, 200] : SCATTER_TICKS, at: ex.sir === null ? null : { obs: ex.obs, pred: ex.pred }, labels, width });
  return figure({
    n,
    takeaway: fill('fig1Takeaway', { n: count(lead.n), over: count(lead.over), worse: count(lead.worse) }),
    ...drawn(draw, 600),
    alt: t('fig1Alt'),
    note: t('fig1Note'),
    source: sourceHospital(view.meta),
    table: {
      columns: [{ name: t('fig1Y'), numeric: false }, { name: callShort('better'), numeric: true }, { name: callShort('same'), numeric: true }, { name: callShort('worse'), numeric: true }],
      rows: lead.scatterRows.map((r) => [r.label, num(count(r.better), r.better), num(count(r.same), r.same), num(count(r.worse), r.worse)]),
    },
    csvName: 'reported-vs-predicted-cdiff',
  });
}

// ---------- Figure: over prediction, six rows ----------
function excessFigure(view, n) {
  const edges = Array.from({ length: 2 * EXCESS_REACH + 1 }, (_, i) => i - EXCESS_REACH - 0.5);
  const rows = view.measures.map((m) => ({
    label: measureShort(m.id), sub: count(m.n), bins: m.excessBins,
    right: fill('fig2Over', { n: count(m.over) }), right2: fill('fig2Median', { v: predText(m.medianExcess) }), right2Short: fill('fig2MedianShort', { v: predText(m.medianExcess) }),
    tips: m.excessBins.map((c, j) => fill('fig2Tip', { measure: measureName(m.id), n: count(c), range: view.binRange(j) })),
  }));
  const ext = (k) => view.measures.reduce((a, b) => (k(b) > k(a) ? b : a));
  const lo = view.measures.reduce((a, b) => (b.medianExcess < a.medianExcess ? b : a));
  const hi = ext((m) => m.medianExcess);
  const ticks = [-6, -4, -2, 0, 2, 4, 6];
  const draw = (width) => excessRows({ rows, edges, step: 1, band: [-WITHIN, WITHIN], labels: { band: t('fig2Band'), ticks, format: (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0') }, width });
  return figure({
    n,
    takeaway: fill('fig2Takeaway', { lo: predText(lo.medianExcess), loM: measureName(lo.id), hi: predText(hi.medianExcess), hiM: measureName(hi.id) }),
    ...drawn(draw, 600),
    alt: t('fig2Alt'),
    note: fill('fig2Note', { reach: count(EXCESS_REACH) }),
    source: html`<span class="fig__claim">${t('ownArithmetic')}</span> · ${sourceHospital(view.meta)}`,
    table: {
      columns: [{ name: t('wsMeasure'), numeric: false }, ...edges.map((e, j) => ({ name: view.binRange(j), numeric: true }))],
      rows: rows.map((r) => [r.label, ...r.bins.map((c) => num(count(c), c))]),
    },
    csvName: 'over-prediction',
  });
}

// ---------- Figure: CMS's calls ----------
function callsFigure(view, n) {
  const rows = view.measures.map((m) => ({
    label: measureShort(m.id), sub: count(m.n), better: m.better, same: m.same, worse: m.worse, n: m.n,
    tips: Object.fromEntries(CALLS.map((k) => [k, fill('fig3Tip', { measure: measureName(m.id), n: count(m[k]), call: callLong(k).toLowerCase(), pct: shareText(m[k] / m.n) })])),
  }));
  const all = view.measures.reduce((s, m) => ({ n: s.n + m.n, better: s.better + m.better, worse: s.worse + m.worse }), { n: 0, better: 0, worse: 0 });
  const draw = (width) => callBars({ rows, labels: { better: callShort('better'), same: callShort('same'), worse: callShort('worse'), pct: shareText, betterSmall: (v) => fill('fig3BetterSmall', { v }) }, width });
  return figure({
    n,
    takeaway: fill('fig3Takeaway', { worse: shareText(all.worse / all.n), better: shareText(all.better / all.n) }),
    ...drawn(draw, 600),
    alt: t('fig3Alt'),
    source: sourceHospital(view.meta),
    table: {
      columns: [{ name: t('wsMeasure'), numeric: false }, { name: callLong('better'), numeric: true }, { name: callLong('same'), numeric: true }, { name: callLong('worse'), numeric: true }, { name: t('everyHospital'), numeric: true }],
      rows: view.measures.map((m) => [measureName(m.id), num(count(m.better), m.better), num(count(m.same), m.same), num(count(m.worse), m.worse), num(count(m.n), m.n)]),
    },
    csvName: 'cms-calls',
  });
}

// ---------- Figure: the example's six intervals ----------
function forestRows(h) {
  return MEASURE_IDS.map((id) => {
    const r = h.m[id];
    const has = r && r.sir !== null;
    return {
      label: measureShort(id), sir: has ? r.sir : null, lo: has ? r.lo : null, hi: has ? r.hi : null, call: has ? r.call : null,
      value: has ? sirText(r.sir, 2) : (r ? r.reasonText : t('noResult')),
      tip: has ? (r.lo === null ? fill('fig4TipNoLo', { measure: measureName(id), sir: sirText(r.sir), obs: count(r.obs), hi: r.hi === null ? '' : sirText(r.hi), call: callLong(r.call).toLowerCase() })
        : fill('fig4Tip', { measure: measureName(id), sir: sirText(r.sir), lo: sirText(r.lo), hi: sirText(r.hi), call: callLong(r.call).toLowerCase() })) : '',
    };
  });
}

const FOREST_MAX = 4;
export function forestFigure(h, { n, meta }) {
  const rows = forestRows(h);
  const over = MEASURE_IDS.filter((id) => h.m[id]?.sir !== null && h.m[id]?.obs > h.m[id]?.pred).length;
  const worse = worseCount(h);
  const draw = (width) => forest({ rows, max: FOREST_MAX, labels: { one: fill('fig4One', { one: ONE }), ticks: [0, 1, 2, 3, 4], format: (v) => (v === FOREST_MAX ? `${v}+` : String(v)) }, width });
  return figure({
    n,
    takeaway: fill('fig4Takeaway', { name: h.name, over: count(over), worse: count(worse) }),
    ...drawn(draw, 600),
    alt: fill('fig4Alt', { one: ONE }),
    note: fill('fig4Key', { ci: CI }),
    source: sourceHospital(meta),
    table: {
      columns: [{ name: t('wsMeasure'), numeric: false }, { name: t('colSir'), numeric: true }, { name: t('colLower'), numeric: true }, { name: t('colUpper'), numeric: true }, { name: t('wsCall'), numeric: false }],
      rows: rows.map((r, i) => {
        const v = (x) => (x === null ? { text: '–', value: null } : num(sirText(x), x));
        return r.sir === null ? [measureName(MEASURE_IDS[i]), { text: r.value, value: null }, v(null), v(null), ''] : [measureName(MEASURE_IDS[i]), v(r.sir), v(r.lo), v(r.hi), callLong(r.call)];
      }),
    },
    csvName: 'example-intervals',
  });
}

// ---------- Step 4's words ----------
// What the worksheet's hospital shows (the example's at build time; the page's script, another's after the box swaps it
// in): its C. diff reported over predicted and why CMS calls it as it does, then its "worse" calls. Plain text.
function leadWords(r) {
  if (!r || r.sir === null) return fill('step4NoRatio', { reason: r ? r.reasonText : t('noResult') });
  if (r.call === 'same' && r.obs > r.pred && r.lo !== null) {
    return fill('step4Example', { obs: count(r.obs), pred: predText(r.pred), over: overText(r.obs - r.pred), sir: sirText(r.sir, 2), lo: sirText(r.lo, 2) });
  }
  return fill('step4Lead', { obs: count(r.obs), pred: predText(r.pred), sir: sirText(r.sir, 2), call: callLong(r.call).toLowerCase() });
}
export function step4Words(h) {
  const ids = worseIds(h);
  const worseLine = ids.length === 1
    ? fill('step4Worse', { measure: measureName(ids[0]), obs: count(h.m[ids[0]].obs), pred: predText(h.m[ids[0]].pred) })
    : ids.length ? fill('step4WorseMany', { list: ids.map(measureName).join(', ') }) : '';
  const lead = leadWords(h.m[LEAD]);
  return worseLine ? `${lead} ${worseLine}` : lead;
}

// ---------- the Part ----------
export function countsPart(view, { figure: nextFigure, hospitalsUrl }) {
  const { meta } = view;
  const ex = view.example;
  const loW = view.measures.reduce((a, b) => (b.within1 < a.within1 ? b : a));
  const hiW = view.measures.reduce((a, b) => (b.within1 > a.within1 ? b : a));
  const mostSame = view.measures.filter((m) => m.same / m.n > MOSTLY_SAME).length;
  const f1 = scatterFigure(view, nextFigure());
  const f2 = excessFigure(view, nextFigure());
  const f3 = callsFigure(view, nextFigure());
  const f4n = nextFigure();
  const pick = hospitalsUrl ? searchForm({ id: 'ws-pick', src: hospitalsUrl, label: t('step4Pick'), find: t('searchFind'), findRest: t('step4Pick'), placeholder: t('step4PickPlaceholder') }) : '';
  return html`<p class="part__intro">${fill('countsIntro', { cy: String(meta.cy) })}</p>
${callouts(view)}
${step({
    n: 1, id: 'step-1', heading: t('step1Title'),
    text: html`<p>${t('step1Text')}</p>
<p class="hstep__aside">${fill('step1Aside', { k: count(view.byId[LEAD].points.filter((q) => q.obs > 2 * q.pred).length), w: count(view.byId[LEAD].points.filter((q) => q.obs > 2 * q.pred && q.call === 'worse').length) })}</p>
<p>${fill('step1Line', { a: count(EXAMPLE_PAIR.pred), b: count(EXAMPLE_PAIR.obs), ratio: sirText(EXAMPLE_PAIR.obs / EXAMPLE_PAIR.pred, 1) })}</p>`,
    fig: f1,
  })}
${step({
    n: 2, id: 'step-2', heading: t('step2Title'),
    text: html`<p>${fill('step2Text', excessWords(view))}</p>
<p>${fill('step2Band', { lo: shareText(loW.within1), loM: measureName(loW.id), hi: shareText(hiW.within1), hiM: measureName(hiW.id) })}</p>
<p class="small muted">${t('step2Own')}</p>`,
    fig: f2,
  })}
${step({
    n: 3, id: 'step-3', heading: t('step3Title'),
    text: html`<p>${fill('step3Text', { ci: CI, one: ONE })}</p>
<p>${fill('step3Most', { k: count(mostSame) })}</p>`,
    fig: f3,
  })}
${step({
    n: 4, id: 'step-4', heading: t('step4Title'),
    text: html`<p>${t('step4Text')}</p>
<p data-ws-words>${step4Words(ex)}</p>
${pick}`,
    fig: html`<div class="ws-fig" data-figure-n="${String(f4n)}">${forestFigure(ex, { n: f4n, meta })}</div>`,
    below: html`<div class="ws-holder" id="worksheet" data-meta="${JSON.stringify({ ...meta, source: sourceHospital(meta) })}">${worksheet(ex, { meta })}</div>`,
  })}`;
}
