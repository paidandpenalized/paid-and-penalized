// Part 3, "States": the map of state SIRs from CMS's state file (a switch for the six measures, and a toggle that keeps only
// the states whose interval clears 1.0), then "Which states differ from 1.0": the highest and lowest states with their
// intervals, and the example hospital's state, beside its words.
import { figure, imagePair, num } from '../../../../web/charts/figure.js';
import { US_MAP_CODES } from '../../../../web/charts/geo.js';
import { WIDTH } from '../../../../web/charts/svg.js';
import { STATE_NAMES } from '../../../../engine/js/states.js';
import { count } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { forest } from '../charts/rows.js';
import { sirMap } from '../charts/places.js';
import { LEAD, MAP_OVER, MAP_UNDER, MEASURE_IDS } from '../constants.js';
import { fill, t } from '../copy.js';
import { sub } from '../pages/parts.js';
import { ONE, measureName, measureShort, sirText } from '../words.js';
import { switchChart, switchText } from './switch.js';

// The wide map's drawn width: shown at it, not stretched across the page, so the map stays about a quarter shorter than
// the page is wide and leaves room for its legend beside it (styles.css).
const MAP_WIDE = 860;
const SIDE = 600;
// The forest's rows: this many highest and lowest states (the example's state is added when it is not among them).
const ENDS = 6;
const order = [LEAD, ...MEASURE_IDS.filter((id) => id !== LEAD)];
const firm = (s) => s.sir !== null && s.lo !== null && s.hi !== null && (s.lo > 1 || s.hi < 1);

const statesOf = (rows) => {
  const byCode = new Map(rows.map((r) => [r.code, r]));
  return Object.fromEntries(US_MAP_CODES.map((code) => {
    const s = byCode.get(code);
    if (!s || s.sir === null) return [code, { value: null, label: t('mapTipNone'), firm: false }];
    return [code, { value: s.sir, label: fill('mapTip', { v: sirText(s.sir, 2), lo: s.lo === null ? '–' : sirText(s.lo, 2), hi: s.hi === null ? '–' : sirText(s.hi, 2) }), firm: firm(s) }];
  }));
};

const swatch = (cls) => html`<svg class="usmap__chip" viewBox="0 0 14 14" aria-hidden="true" focusable="false"><rect class="${cls}" width="14" height="14"/></svg>`;
const legend = (id) => {
  const e = (v) => sirText(v, 2);
  const under = [[`sir-map__under sir-map__under-0`, fill('mapLegendUnder', { v: e(MAP_UNDER[0]) })], ...MAP_UNDER.map((lo, i) => [`sir-map__under sir-map__under-${i + 1}`, fill('mapLegendRange', { a: e(lo), b: e((MAP_UNDER[i + 1] ?? 1) - 0.01) })])];
  const over = MAP_OVER.map((lo, i) => [`sir-map__over sir-map__over-${i + 1}`, i === MAP_OVER.length - 1 ? fill('mapLegendOver', { v: e(lo) }) : fill('mapLegendRange', { a: e(lo), b: e(MAP_OVER[i + 1] - 0.01) })]);
  return html`<ul class="usmap__lg" role="list"><li class="usmap__lgt">${fill('mapLegendTitle', { measure: measureName(id) })}</li>${[...under, ...over, ['sir-map__none usmap__chip--hatch', t('mapLegendNone')]].map(([cls, words]) => html`<li>${swatch(cls)}${words}</li>`)}</ul>`;
};

function summary(rows) {
  const valued = rows.filter((r) => r.sir !== null && US_MAP_CODES.includes(r.code));
  const lo = valued.reduce((a, b) => (b.sir < a.sir ? b : a));
  const hi = valued.reduce((a, b) => (b.sir > a.sir ? b : a));
  return { n: valued.length, lo, hi, under: valued.filter((r) => firm(r) && r.hi < 1).length, over: valued.filter((r) => firm(r) && r.lo > 1).length };
}

function mapFigure(view, n) {
  const { meta } = view;
  const variants = order.map((id) => {
    const states = statesOf(view.states[id]);
    const draw = (width) => sirMap({ id: `map-${id}-${width < 400 ? 'n' : 'w'}`, shapes: view.shapes, states, under: MAP_UNDER, over: MAP_OVER, width });
    return { key: id, label: measureShort(id), image: html`${imagePair({ svg: draw(WIDTH), svgWide: draw(MAP_WIDE) }, fill('fig8Alt', { measure: measureName(id), one: ONE }))}${legend(id)}`, sum: summary(view.states[id]) };
  });
  const chart = html`<div class="usmap" data-firm="off">
${switchChart({ name: 'map', label: t('mapMeasures'), variants })}
<div class="usmap__controls" hidden><label class="check"><input type="checkbox" data-firm>${fill('mapFirm', { one: ONE })}</label></div>
</div>`;
  return figure({
    n,
    takeaway: switchText('map', variants.map((v) => ({ key: v.key, text: fill('fig8Takeaway', { measure: measureName(v.key), lo: sirText(v.sum.lo.sir, 2), loState: STATE_NAMES[v.sum.lo.code], hi: sirText(v.sum.hi.sir, 2), hiState: STATE_NAMES[v.sum.hi.code], under: v.sum.under ? count(v.sum.under) : t('noneWord'), n: count(v.sum.n), baseline: String(meta.baseline), over: v.sum.over ? count(v.sum.over) : t('noneWord') }) }))),
    chart,
    note: fill('mapNote', { one: ONE }),
    source: fill('srcState', { cy: String(meta.cy) }),
    table: {
      columns: [{ name: t('colState'), numeric: false }, ...order.flatMap((id) => [{ name: fill('colSirOf', { measure: measureShort(id) }), numeric: true }])],
      rows: [...new Set(view.states[LEAD].map((r) => r.code))].map((code) => [STATE_NAMES[code] ?? code, ...order.map((id) => {
        const s = view.states[id].find((r) => r.code === code);
        return s && s.sir !== null ? num(sirText(s.sir), s.sir) : { text: t('mapTipNone'), value: null };
      })]),
    },
    csvName: 'state-sirs',
  });
}

function forestFigure(view, n) {
  const { meta } = view;
  const exState = view.example.state;
  const variants = order.map((id) => {
    const valued = view.states[id].filter((r) => r.sir !== null && US_MAP_CODES.includes(r.code)).sort((a, b) => b.sir - a.sir || (a.code < b.code ? -1 : 1));
    const top = valued.slice(0, ENDS);
    const bottom = valued.slice(-ENDS);
    const ex = valued.find((r) => r.code === exState);
    const pick = [...top, ...(ex && !top.includes(ex) && !bottom.includes(ex) ? [ex] : []), ...bottom];
    const rows = pick.map((r) => ({
      label: STATE_NAMES[r.code], sir: r.sir, lo: r.lo, hi: r.hi, call: firm(r) ? (r.lo > 1 ? 'worse' : 'better') : 'same', value: sirText(r.sir, 2),
      tip: fill('mapTip', { v: sirText(r.sir, 2), lo: r.lo === null ? '–' : sirText(r.lo, 2), hi: r.hi === null ? '–' : sirText(r.hi, 2) }),
    }));
    const max = Math.max(2, Math.ceil(Math.max(...rows.map((r) => r.hi ?? r.sir)) * 2) / 2);
    const draw = (width) => forest({ rows, max, labels: { one: fill('fig9One', { one: ONE, baseline: String(meta.baseline) }), ticks: Array.from({ length: max * 2 + 1 }, (_, i) => i / 2), format: (v) => sirText(v, 1) }, width });
    return { key: id, label: measureShort(id), image: imagePair({ svg: draw(WIDTH), svgWide: draw(SIDE) }, fill('fig9Alt', { measure: measureName(id), one: ONE })), valued };
  });
  return figure({
    n,
    takeaway: switchText('forest', variants.map((v) => ({ key: v.key, text: fill('fig9Takeaway', { measure: measureName(v.key), state: STATE_NAMES[exState] }) }))),
    chart: switchChart({ name: 'forest', label: t('mapMeasures'), variants }),
    note: fill('fig9Key', { one: ONE }),
    source: fill('srcState', { cy: String(meta.cy) }),
    table: {
      columns: [{ name: t('colState'), numeric: false }, { name: t('wsMeasure'), numeric: false }, { name: t('colSir'), numeric: true }, { name: t('colLower'), numeric: true }, { name: t('colUpper'), numeric: true }],
      rows: variants.flatMap((v) => v.valued.map((r) => [STATE_NAMES[r.code], measureName(v.key), num(sirText(r.sir), r.sir), r.lo === null ? { text: '–', value: null } : num(sirText(r.lo), r.lo), r.hi === null ? { text: '–', value: null } : num(sirText(r.hi), r.hi)])),
    },
    csvName: 'state-intervals',
  });
}

// The states over 1.0 on the lead measure, named, and how many of them CMS's interval separates from 1.0.
function overStates(view) {
  const over = view.states[LEAD].filter((r) => r.sir !== null && r.sir >= 1 && US_MAP_CODES.includes(r.code)).sort((a, b) => b.sir - a.sir);
  if (!over.length) return fill('forestAsideNone', { one: ONE, measure: measureName(LEAD) });
  const list = over.map((r) => `${STATE_NAMES[r.code]} (${sirText(r.sir, 2)})`).join(', ');
  const k = over.filter(firm).length;
  return k ? fill('forestAsideFirm', { one: ONE, measure: measureName(LEAD), list, firm: count(k) }) : fill('forestAside', { one: ONE, measure: measureName(LEAD), list });
}

export function statesPart(view, { figure: nextFigure }) {
  const { meta } = view;
  const f8 = mapFigure(view, nextFigure());
  const f9 = forestFigure(view, nextFigure());
  return html`<p class="part__intro">${fill('statesIntro', { one: ONE, baseline: String(meta.baseline) })}</p>
<div class="sir-wide">${f8}</div>
${sub({
    id: 'states-differ', heading: fill('forestTitle', { one: ONE }),
    text: html`<p>${fill('forestText', { one: ONE })}</p>
<p>${t('forestRest')}</p>
<p class="hstep__aside">${overStates(view)}</p>`,
    fig: f9,
  })}`;
}
