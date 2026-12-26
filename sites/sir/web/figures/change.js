// Part 2, "What changed in CY<cy>": three subsections, each its words beside its figure. The ratings moved (CMS's calls in the
// prior year against this one, a grid per measure, C. diff first); only C. diff moved this much (the share of hospitals with the
// same rating across the change against the year before); fewer infections, not more (the reported rate as one line across
// every year, above two separate SIR panels, one per baseline). No SIR from one baseline shares an axis with one from the other.
import { figure, imagePair, num } from '../../../../web/charts/figure.js';
import { WIDTH } from '../../../../web/charts/svg.js';
import { count, decimal } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { breakLines, callGrid, sameShare } from '../charts/break.js';
import { CALLS, CDC_HIGHER, LEAD, MEASURE_IDS, MEASURES } from '../constants.js';
import { fill, t } from '../copy.js';
import { sub } from '../pages/parts.js';
import { callLong, callShort, measureName, measureShort, shareText, sirText, unitWord } from '../words.js';
import { switchChart, switchText } from './switch.js';

const WIDE = 600;
const order = [LEAD, ...MEASURE_IDS.filter((id) => id !== LEAD)];
const lost = (g) => g.better.same + g.better.worse;
const kept = (g) => CALLS.reduce((s, c) => s + g[c][c], 0);
const total = (g) => CALLS.reduce((s, a) => s + CALLS.reduce((u, b) => u + g[a][b], 0), 0);

function gridFigure(view, n) {
  const { meta } = view;
  const years = { prior: String(meta.prior), cy: String(meta.cy) };
  const labels = {
    rows: fill('fig5Rows', { prior: years.prior, old: String(meta.old) }), cols: fill('fig5Cols', { cy: years.cy, baseline: String(meta.baseline) }),
    heads: { better: callShort('better'), same: callShort('same'), worse: callShort('worse') }, short: { better: callShort('better'), same: t('callSameShort'), worse: callShort('worse') }, total: t('fig5Total'), count,
    tip: (a, b, k) => fill('fig5Tip', { n: count(k), from: callLong(a).toLowerCase(), to: callLong(b).toLowerCase(), ...years }),
  };
  const ORDER = { better: 0, same: 1, worse: 2 };
  const pen = (a, b) => ORDER[b] > ORDER[a];
  const variants = order.map((id) => {
    const g = view.break[id].grid;
    const draw = (width) => callGrid({ grid: g, labels, pen, width });
    return { key: id, label: measureShort(id), image: imagePair({ svg: draw(WIDTH), svgWide: draw(WIDE) }, fill('fig5Alt', years)), g };
  });
  return figure({
    n,
    takeaway: switchText('grid', variants.map((v) => ({ key: v.key, text: fill('fig5Takeaway', { lost: count(lost(v.g)), measure: measureName(v.key), same: count(kept(v.g)) }) }))),
    chart: switchChart({ name: 'grid', label: t('mapMeasures'), variants }),
    note: fill('fig5Note', years),
    source: fill('srcBoth', { ...years, old: String(meta.old), baseline: String(meta.baseline) }),
    table: {
      columns: [{ name: t('wsMeasure'), numeric: false }, ...CALLS.flatMap((a) => CALLS.map((b) => ({ name: `${callShort(a)} → ${callShort(b)}`, numeric: true })))],
      rows: order.map((id) => [measureName(id), ...CALLS.flatMap((a) => CALLS.map((b) => num(count(view.break[id].grid[a][b]), view.break[id].grid[a][b])))]),
    },
    csvName: 'ratings-before-after',
  });
}

function sameFigure(view, n) {
  const { meta } = view;
  const rows = MEASURE_IDS.map((id) => {
    const b = view.break[id];
    const now = kept(b.grid) / total(b.grid);
    const then = kept(b.control) / total(b.control);
    return { id, label: measureShort(id), now, then, tip: fill('fig6Tip', { measure: measureName(id), now: shareText(now), then: shareText(then) }) };
  });
  const lead = rows.find((r) => r.id === LEAD);
  const draw = (width) => sameShare({ rows, labels: { ticks: [0.5, 0.6, 0.7, 0.8, 0.9, 1], format: shareText }, width });
  return {
    lead,
    fig: figure({
      n,
      takeaway: fill('fig6Takeaway', { now: shareText(lead.now), then: shareText(lead.then) }),
      svg: draw(WIDTH), svgWide: draw(WIDE),
      alt: t('fig6Alt'),
      note: fill('fig6Note', { ctlFrom: String(meta.control[0]), ctlTo: String(meta.control[1]), prior: String(meta.prior), cy: String(meta.cy) }),
      source: html`<span class="fig__claim">${t('ownArithmetic')}</span> · ${fill('srcRange', { first: String(meta.control[0]), cy: String(meta.cy) })}`,
      table: {
        columns: [{ name: t('wsMeasure'), numeric: false }, { name: fill('fig6Then', { ctlFrom: String(meta.control[0]), ctlTo: String(meta.control[1]) }), numeric: true }, { name: fill('fig6Now', { prior: String(meta.prior), cy: String(meta.cy) }), numeric: true }],
        rows: rows.map((r) => [measureName(r.id), num(shareText(r.then), r.then), num(shareText(r.now), r.now)]),
      },
      csvName: 'same-rating-share',
    }),
  };
}

function linesFigure(view, n) {
  const { meta } = view;
  const variants = order.map((id) => {
    const m = MEASURES.find((x) => x.id === id);
    const years = view.trend[id];
    const per = count(m.per);
    const unit = unitWord(id);
    const labels = {
      rate: fill('fig7Rate', { measure: measureName(id), per, unit }), rateSub: t('fig7RateSub'),
      sir: (b) => fill('fig7Sir', { baseline: String(b) }), gap: fill('fig7Gap', { year: String(view.gapYear) }), year: (y) => `’${String(y).slice(2)}`,
      rateFmt: (v) => decimal(v, 1), sirFmt: (v) => decimal(v, 1), sirFmt2: (v) => decimal(v, 2),
      tip: (r, which) => (which === 'rate' ? fill('fig7TipRate', { year: String(r.year), v: decimal(r.rate, 2), per, unit }) : fill('fig7TipSir', { year: String(r.year), v: sirText(r.sir), baseline: String(r.baseline) })),
    };
    const draw = (width) => breakLines({ years, baselines: [meta.old, meta.baseline], labels, width });
    const first = years.find((r) => r.rate !== null);
    const last = years[years.length - 1];
    return {
      key: id, label: measureShort(id), years, first, last, per, unit,
      image: imagePair({ svg: draw(WIDTH), svgWide: draw(WIDE) }, fill('fig7Alt', { first: String(first.year), cy: String(meta.cy) })),
    };
  });
  return {
    variants,
    fig: figure({
      n,
      takeaway: switchText('lines', variants.map((v) => ({ key: v.key, text: fill(CDC_HIGHER.includes(v.key) ? 'fig7Takeaway' : 'fig7TakeawaySame', { measure: measureName(v.key), per: v.per, unit: v.unit, a: decimal(v.first.rate, 1), first: String(v.first.year), b: decimal(v.last.rate, 1), cy: String(meta.cy) }) }))),
      chart: switchChart({ name: 'lines', label: t('mapMeasures'), variants }),
      note: t('fig7Note'),
      source: html`<span class="fig__claim">${t('ownArithmetic')}</span> · ${fill('srcYears', { first: String(variants[0].first.year), cy: String(meta.cy), gap: String(view.gapYear) })}`,
      table: {
        columns: [{ name: t('wsMeasure'), numeric: false }, { name: t('colYear'), numeric: true }, { name: t('fig7RateSub'), numeric: true }, { name: t('colSir'), numeric: true }, { name: t('cardBaseline'), numeric: true }],
        rows: variants.flatMap((v) => v.years.filter((r) => r.rate !== null).map((r) => [measureName(v.key), num(String(r.year), r.year), num(decimal(r.rate, 2), r.rate), r.sir === null ? '' : num(sirText(r.sir), r.sir), num(String(r.baseline), r.baseline)])),
      },
      csvName: 'reported-rate-and-sir-by-year',
    }),
  };
}

export function changePart(view, { figure: nextFigure }) {
  const { meta } = view;
  const g = view.break[LEAD].grid;
  const f5 = gridFigure(view, nextFigure());
  const same = sameFigure(view, nextFigure());
  const lines = linesFigure(view, nextFigure());
  const leadLines = lines.variants.find((v) => v.key === LEAD);
  return html`<p class="part__intro">${fill('changeIntro', { old: String(meta.old), baseline: String(meta.baseline), k: count(view.medianRose) })}</p>
${sub({
    id: 'change-grid', heading: t('gridTitle'),
    text: html`<p>${fill('gridText', { better: count(CALLS.reduce((s, b) => s + g.better[b], 0)), prior: String(meta.prior), lost: count(lost(g)), cy: String(meta.cy), toSame: count(g.better.same), toWorse: count(g.better.worse) })}</p>
<p>${t('gridCategory')}</p>
<p class="hstep__aside">${fill('gridAside', { n: count(MEASURE_IDS.reduce((s, id) => s + lost(view.break[id].grid), 0)), m: count(lost(g)) })}</p>`,
    fig: f5,
  })}
${sub({
    id: 'change-same', heading: t('sameTitle'),
    text: html`<p>${fill('sameText', { ctlFrom: String(meta.control[0]), ctlTo: String(meta.control[1]), cdiffThen: shareText(same.lead.then), cdiffNow: shareText(same.lead.now) })}</p>`,
    fig: same.fig,
  })}
${sub({
    id: 'change-lines', heading: fill('linesTitle', { measure: measureName(LEAD) }),
    text: html`<p>${fill('linesText', { measure: measureName(LEAD), per: leadLines.per, unit: leadLines.unit, a: decimal(leadLines.first.rate, 1), first: String(leadLines.first.year), b: decimal(leadLines.last.rate, 1), cy: String(meta.cy) })}</p>
<p>${t('linesSir')}</p>`,
    fig: lines.fig,
  })}`;
}
