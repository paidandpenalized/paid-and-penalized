// Part 5, "Where infections cost money": where each infection measure reaches Medicare payments. Three subsections, each
// its words beside its figure: which year, which baseline (the calendar of Care Compare releases and HACRP and HVBP program
// years), five of HACRP's six measures are infections (of the hospitals HACRP cut, how many had each measure as the one
// that added most to their score, under a head naming what the bars and their numbers count),
// and up to a fifth of value-based purchasing's score (hospitals by the score points their infection measures earned).
// The HACRP and HVBP numbers are FY2026's, on the old baseline; each figure says so.
import { barRows } from '../../../../web/charts/barRows.js';
import { columns } from '../../../../web/charts/columns.js';
import { drawn, figure, imagePair, num } from '../../../../web/charts/figure.js';
import { WIDTH } from '../../../../web/charts/svg.js';
import { count, decimal, isoDate, numberWord, pct } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { calendar } from '../charts/calendar.js';
import { CALENDAR, HACRP_CUT, HACRP_PSI, TPS_MAX, HACRP_FIRST_NEW, HACRP_IDS, HACRP_NOT_INFECTION, HVBP_DATA, HVBP_FIRST_NEW, HVBP_MAX_POINTS, NEW_BASELINE, OLD_BASELINE, calendarRow, iso } from '../constants.js';
import { fill, t } from '../copy.js';
import { HACRP_PATH } from '../links.js';
import { sub } from '../pages/parts.js';
import { calendarLabel } from '../words.js';

const SIDE = 600;
const HACRP_NAMES = Object.fromEntries(HACRP_IDS.map((id) => [id, id === HACRP_NOT_INFECTION ? fill('hacrpPsi', { n: HACRP_PSI }) : t(`hacrp${id}`)]));

function calendarFigure(view, n) {
  const { meta } = view;
  const rows = CALENDAR.map((r) => {
    const label = calendarLabel(r);
    const tip = r.baselinePeriod
      ? fill('calTipBaseline', { row: label, a: isoDate(iso(r.baselinePeriod.start)), b: isoDate(iso(r.baselinePeriod.end)), c: isoDate(iso(r.data.start)), d: isoDate(iso(r.data.end)), base: String(r.data.baseline) })
      : fill('calTipData', { row: label, a: isoDate(iso(r.data.start)), b: isoDate(iso(r.data.end)), base: String(r.data.baseline) });
    return {
      label, group: r.group,
      data: { start: r.data.start, end: r.data.end, baseline: r.data.baseline, tip },
      pay: r.pay ? { start: r.pay.start, end: r.pay.end, tip: fill('calTipPay', { row: label, a: isoDate(iso(r.pay.start)), b: isoDate(iso(r.pay.end)) }) } : null,
    };
  });
  const cy = [[meta.cy, 1, 1], [meta.cy, 12, 31]];
  const labels = { year: (y, short) => (short ? `’${String(y).slice(2)}` : String(y)), shade: fill('fig12Shade', { cy: String(meta.cy) }), shadeSub: t('fig12ShadeSub') };
  const draw = (width) => calendar({ id: width < 400 ? 'cal-n' : 'cal-w', rows, newBaseline: NEW_BASELINE, shade: cy, labels, width });
  const h28 = calendarRow('hacrpFyFirst');
  const v29 = calendarRow('hvbpFyFirst');
  return figure({
    n,
    takeaway: fill('fig12Takeaway', { hacrpNew: String(h28.fy), hacrpStart: isoDate(iso(h28.pay.start)), hvbpNew: String(v29.fy), hvbpStart: isoDate(iso(v29.pay.start)) }),
    chart: imagePair({ svg: draw(WIDTH), svgWide: draw(SIDE) }, t('fig12Alt')),
    note: fill('fig12Key', { old: String(OLD_BASELINE), baseline: String(NEW_BASELINE) }),
    source: fill('srcCalendar', { a: String(view.ruleYears[0]), b: String(view.ruleYears[1]) }),
    table: {
      columns: [{ name: t('calTitle'), numeric: false }, { name: t('cardWindow'), numeric: false }, { name: t('cardBaseline'), numeric: true }, { name: t('fig12Pay'), numeric: false }],
      rows: rows.map((r) => [r.label, `${isoDate(iso(r.data.start))} – ${isoDate(iso(r.data.end))}`, num(String(r.data.baseline), r.data.baseline), r.pay ? `${isoDate(iso(r.pay.start))} – ${isoDate(iso(r.pay.end))}` : '']),
    },
    csvName: 'baseline-calendar',
  });
}

// The cut hospitals' split in words (key: 'driversMost' or 'fig13Takeaway'): an infection measure added most to the score
// (inf), or PSI 90 did (psiN). With no PSI 90 hospital, the words without the PSI clause (key + 'All').
export function driverText(hacrp, key) {
  const psiN = hacrp.drivers[HACRP_NOT_INFECTION];
  const words = { fy: String(hacrp.fy), cut: count(hacrp.cut) };
  if (psiN === 0) return fill(`${key}All`, words);
  return fill(key, { ...words, inf: count(hacrp.cut - psiN), psiN: count(psiN), psi: HACRP_NAMES[HACRP_NOT_INFECTION] });
}

function driversFigure(view, n) {
  const { hacrp } = view;
  const ids = [...HACRP_IDS].sort((a, b) => hacrp.drivers[b] - hacrp.drivers[a]);
  const rows = ids.map((id) => ({ label: HACRP_NAMES[id], value: hacrp.drivers[id], valueText: count(hacrp.drivers[id]), tip: fill('fig13Tip', { measure: HACRP_NAMES[id], n: count(hacrp.drivers[id]) }), pen: false }));
  const max = Math.max(...rows.map((r) => r.value));
  const pair = drawn((width) => barRows({ rows, max, width }), SIDE);
  const alt = fill('fig13Alt', { fy: String(hacrp.fy), cut: count(hacrp.cut) });
  return figure({
    n,
    takeaway: driverText(hacrp, 'fig13Takeaway'),
    chart: html`<p class="cap sir-bars__head" aria-hidden="true"><span>${t('fig13ColMeasure')}</span><span>${t('fig13ColN')}</span></p>
${imagePair(pair, alt)}`,
    // Passed next to chart so figure() checks what the bars plot against the table (both drawings plot the same rows).
    svgWide: pair.svgWide,
    alt,
    note: fill('fig13Note', { fy: String(hacrp.fy), a: String(hacrp.dataYears[0]), b: String(hacrp.dataYears[1]), old: String(OLD_BASELINE), baseline: String(NEW_BASELINE), hacrpNew: String(HACRP_FIRST_NEW) }),
    claimLevel: 'recomputed',
    source: fill('srcHacrp', { fy: String(hacrp.fy) }),
    table: { columns: [{ name: t('fig13ColMeasure'), numeric: false }, { name: t('fig13ColN'), numeric: true }], rows: rows.map((r) => [r.label, num(r.valueText, r.value)]) },
    csvName: 'hacrp-added-most',
  });
}

// The histogram runs to the most any hospital can earn (a hospital scored on its infection measures alone), or to the
// highest hospital's points should that ever be more; a hospital at the top falls in the last bin.
const HVBP_STEP = 1;
const HVBP_TICK = 5;
function hvbpFigure(view, n) {
  const { hvbp } = view;
  const top = Math.ceil(Math.max(hvbp.mostAlone, ...hvbp.points));
  const nBins = top / HVBP_STEP;
  const counts = new Array(nBins).fill(0);
  for (const p of hvbp.points) counts[Math.min(nBins - 1, Math.floor(p / HVBP_STEP))] += 1;
  const bins = counts.map((k, i) => {
    const x0 = i * HVBP_STEP;
    const x1 = x0 + HVBP_STEP;
    return { x0, x1, n: k, cls: hvbp.median >= x0 && hvbp.median < x1 ? 'chart-col' : 'sir-col', tip: fill('fig14Tip', { n: count(k), a: decimal(x0, 0), b: decimal(x1, 0) }) };
  });
  const ticks = Array.from({ length: Math.floor(top / HVBP_TICK) + 1 }, (_, i) => i * HVBP_TICK);
  const draw = (width) => columns({ bins, domain: [0, top], ticks, format: (v) => String(v), width, height: width < 400 ? 150 : 190 });
  return figure({
    n,
    takeaway: fill('fig14Takeaway', { median: decimal(hvbp.median, 1), most: decimal(hvbp.most, 1), k: numberWord(HVBP_DATA.infections + 1), alone: decimal(hvbp.mostAlone, 1), fy: String(hvbp.fy) }),
    svg: draw(WIDTH), svgWide: draw(SIDE),
    alt: fill('fig14Alt', { fy: String(hvbp.fy) }),
    note: `${fill('fig14MedianNote', { v: decimal(hvbp.median, 1) })} ${fill('fig14Note', { fy: String(hvbp.fy), old: String(OLD_BASELINE) })}`,
    claimLevel: 'recomputed',
    source: fill('srcHvbp', { fy: String(hvbp.fy) }),
    table: { columns: [{ name: t('colPoints'), numeric: false }, { name: t('everyHospital'), numeric: true }], rows: bins.map((b) => [`${decimal(b.x0, 0)}–${decimal(b.x1, 0)}`, num(count(b.n), b.n)]) },
    csvName: 'hvbp-infection-points',
  });
}

export function moneyPart(view, { figure: nextFigure }) {
  const { meta, hacrp, hvbp } = view;
  const f12 = calendarFigure(view, nextFigure());
  const f13 = driversFigure(view, nextFigure());
  const f14 = hvbpFigure(view, nextFigure());
  const old = (key) => calendarRow(key).fy;
  return html`<p class="part__intro">${fill('moneyIntro', { hacrp: t('hacrpName') })}</p>
${sub({
    id: 'money-calendar', heading: t('calTitle'),
    text: html`<p>${fill('calText', { cy: String(meta.cy), old: String(OLD_BASELINE), hacrpOld: String(old('hacrpFyLast')), hvbpOld: String(old('hvbpFy')), baseline: String(NEW_BASELINE), hacrpNew: String(HACRP_FIRST_NEW) })}</p>
<p>${fill('calLag', { hvbpNew: String(HVBP_FIRST_NEW), cy: String(meta.cy) })}</p>`,
    fig: f12,
  })}
${sub({
    id: 'money-hacrp', heading: t('driversTitle'),
    text: html`<p>${fill('driversText', { pct: pct(HACRP_CUT, 0), psi: HACRP_PSI })}</p>
<p>${driverText(hacrp, 'driversMost')}</p>
<p><a href="${HACRP_PATH}">${t('hacrpName')}</a></p>`,
    fig: f13,
  })}
${sub({
    id: 'money-hvbp', heading: t('hvbpTitle'),
    text: html`<p>${fill('hvbpText', { max: count(HVBP_MAX_POINTS) })}</p>
<p>${fill('hvbpSum', { most: decimal(hvbp.most, 1), k: numberWord(HVBP_DATA.infections + 1), alone: decimal(hvbp.mostAlone, 1), tps: count(TPS_MAX), median: decimal(hvbp.median, 1), fy: String(hvbp.fy) })}</p>`,
    fig: f14,
  })}`;
}
