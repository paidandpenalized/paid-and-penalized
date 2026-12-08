// The page's one-row-per-measure charts, each measure a labeled row on a shared scale:
//   excessRows  how far each hospital is over or under its prediction, as columns of hospitals (one per infection),
//               the band within one infection either way shaded, the over side in the penalty ink
//   callBars    CMS's calls as one 100% bar per measure: better (outlined), no different (gray), worse (penalty ink)
//   forest      one hospital's SIRs with CMS's 95% intervals against 1.0
// Every row names its measure on the left and its count or value on the right; nothing is colored without a word.
import { scaleLinear } from 'd3-scale';
import { html } from '../../../../web/render/html.js';
import { axis } from '../../../../web/charts/axis.js';
import { columnPath, frame, mark, r2, text } from '../../../../web/charts/svg.js';

// ---------- excess rows ----------
//   rows    [{ label, sub, bins: [count] (bins[i] counts hospitals whose excess rounds into edges[i]..edges[i+1]),
//             right, right2, tips: [text] }]
//   edges   the bins' left edges (the first and last bins also hold everything past them)
//   band    [lo, hi]: the "within one infection" band, in edge units
//   labels  { band (the band's caption), ticks: [value] }
export function excessRows({ rows, edges, step, band, labels, width }) {
  const narrow = width < 400;
  const left = narrow ? 74 : 104;
  const right = narrow ? 70 : 96;
  const rowH = narrow ? 44 : 52;
  const top = 18;
  const n = edges.length;
  const x = scaleLinear().domain([edges[0], edges[n - 1] + step]).range([left, width - right]);
  const colW = (x(edges[0] + step) - x(edges[0])) - 1.5;
  const height = top + rows.length * rowH + 24;
  const bandRect = html`<rect class="sir-band" x="${r2(x(band[0]))}" y="${top - 4}" width="${r2(x(band[1]) - x(band[0]))}" height="${rows.length * rowH + 4}"/>`;
  const body = rows.map((row, i) => {
    const base = top + (i + 1) * rowH - 8;
    const peak = Math.max(...row.bins, 1);
    const h = (c) => (c / peak) * (rowH - 14);
    const cols = row.bins.map((c, j) => {
      const x0 = x(edges[j]) + 0.75;
      const over = edges[j] >= 0.5;
      return mark({
        tip: row.tips[j], value: c, hit: { x: x0, y: base - (rowH - 14), width: colW, height: rowH - 14 },
        body: c ? html`<path class="${over ? 'chart-col--pen' : 'sir-col'}" d="${columnPath(x0, colW, base, base - Math.max(h(c), 1))}"/>` : '',
      });
    });
    return html`<g>${text({ x: 0, y: base - 18, anchor: 'start', cls: 'chart-label', body: row.label })}
${text({ x: 0, y: base - 4, anchor: 'start', cls: 'chart-note', body: row.sub })}
<line class="chart-baseline" x1="${left}" x2="${width - right}" y1="${r2(base)}" y2="${r2(base)}"/>
${cols}
${text({ x: width, y: base - 18, anchor: 'end', cls: 'chart-label chart-label--pen', body: row.right })}
${text({ x: width, y: base - 4, anchor: 'end', cls: 'chart-note', body: narrow ? row.right2Short : row.right2 })}</g>`;
  });
  const axisY = top + rows.length * rowH;
  return frame({
    kind: 'sir-excess', width, height, body: html`${bandRect}
${text({ x: r2((x(band[0]) + x(band[1])) / 2), y: top - 8, cls: 'chart-cap', body: labels.band })}
${body}
<g transform="translate(0 ${r2(axisY)})">${axis({ scale: x, ticks: labels.ticks, format: labels.format })}</g>`,
  });
}

// ---------- call bars ----------
//   rows    [{ label, sub, better, same, worse, n, tips: { better, same, worse } }] (counts)
//   labels  { better, same, worse (the three heads), pct: (share) -> text }
export function callBars({ rows, labels, width }) {
  const narrow = width < 400;
  const left = narrow ? 76 : 100;
  const right = narrow ? 34 : 44;
  const rowH = narrow ? 40 : 46;
  const top = 22;
  const barH = narrow ? 16 : 20;
  const w = width - left - right;
  const height = top + rows.length * rowH + 6;
  const body = rows.map((row, i) => {
    const y = top + i * rowH + 6;
    const share = (k) => row[k] / row.n;
    const xb = left;
    const xs = left + share('better') * w;
    const xw = left + (share('better') + share('same')) * w;
    const seg = (cls, x0, x1, k) => mark({
      tip: row.tips[k], value: row[k], hit: { x: x0, y, width: Math.max(x1 - x0, 2), height: barH },
      body: x1 - x0 > 0 ? html`<rect class="${cls}" x="${r2(x0)}" y="${y}" width="${r2(Math.max(x1 - x0 - 1, 0.5))}" height="${barH}"/>` : '',
    });
    const inside = (x0, x1, body, cls) => (x1 - x0 > 46 ? text({ x: x0 + 5, y: y + barH - 6, anchor: 'start', cls, body }) : '');
    return html`<g>${text({ x: 0, y: y + 9, anchor: 'start', cls: 'chart-label', body: row.label })}
${text({ x: 0, y: y + 23, anchor: 'start', cls: 'chart-note', body: row.sub })}
${seg('sir-better', xb, xs, 'better')}${seg('sir-same', xs, xw, 'same')}${seg('chart-col--pen', xw, left + w, 'worse')}
${xs - xb > 46 ? inside(xb, xs, labels.pct(share('better')), 'chart-value') : text({ x: xb, y: y + barH + 10, anchor: 'start', cls: 'chart-note', body: labels.betterSmall(labels.pct(share('better'))) })}${inside(xs, xw, labels.pct(share('same')), 'chart-value sir-on-same')}
${text({ x: width, y: y + barH - 6, anchor: 'end', cls: 'chart-label chart-label--pen', body: labels.pct(share('worse')) })}</g>`;
  });
  return frame({
    kind: 'sir-calls', width, height, body: html`${text({ x: left, y: 10, anchor: 'start', cls: 'chart-cap', body: labels.better })}
${text({ x: left + w / 2, y: 10, cls: 'chart-cap', body: labels.same })}
${text({ x: width, y: 10, anchor: 'end', cls: 'chart-cap chart-cap--pen', body: labels.worse })}
${body}`,
  });
}

// ---------- forest ----------
//   rows    [{ label, sir, lo, hi, call, tip, value (the right-hand text) }] (sir null: no ratio, its reason in value)
//   max     the scale's top; past it a value is drawn at the edge with an arrow-free cap and its number in the right column
//   labels  { one (the 1.0 line's caption), ticks: [value], format }
export function forest({ rows, max, labels, width }) {
  const narrow = width < 400;
  const left = narrow ? 68 : 100;
  const right = narrow ? 64 : 92;
  const rowH = narrow ? 28 : rows.length > 10 ? 29 : 36;
  const top = 26;
  const x = scaleLinear().domain([0, max]).range([left, width - right]).clamp(true);
  const height = top + rows.length * rowH + 26;
  const one = r2(x(1));
  const body = rows.map((row, i) => {
    const y = r2(top + i * rowH + rowH / 2);
    const pen = row.call === 'worse';
    const cls = pen ? 'chart-label chart-label--pen' : 'chart-label';
    const plot = row.sir === null ? '' : mark({
      tip: row.tip, value: [row.sir, ...(row.lo === null ? [] : [row.lo]), ...(row.hi === null ? [] : [row.hi])],
      hit: { x: left, y: y - rowH / 2, width: width - left - right, height: rowH },
      body: html`${row.hi === null ? '' : html`<line class="${pen ? 'sir-ci sir-ci--pen' : 'sir-ci'}" x1="${r2(x(row.lo ?? 0))}" x2="${r2(x(row.hi))}" y1="${y}" y2="${y}"/>${row.lo === null || x(row.hi) - x(row.lo) < 16 ? '' : html`<line class="${pen ? 'sir-ci sir-ci--pen' : 'sir-ci'}" x1="${r2(x(row.lo))}" x2="${r2(x(row.lo))}" y1="${y - 5}" y2="${y + 5}"/>`}${row.lo !== null && x(row.hi) - x(row.lo) < 16 ? '' : html`${row.lo !== null && x(row.hi) - x(row.lo) < 16 ? '' : html`<line class="${pen ? 'sir-ci sir-ci--pen' : 'sir-ci'}" x1="${r2(x(row.hi))}" x2="${r2(x(row.hi))}" y1="${y - 5}" y2="${y + 5}"/>`}`}`}<circle class="${pen ? 'sir-pt sir-pt--pen' : row.call === 'better' ? 'sir-pt sir-pt--ring' : 'sir-pt'}" cx="${r2(x(row.sir))}" cy="${y}" r="5"/>`,
    });
    return html`<g>${text({ x: 0, y: y + 4, anchor: 'start', cls, body: row.label })}${plot}
${text({ x: width, y: y + 4, anchor: 'end', cls: row.sir === null ? 'chart-note' : pen ? 'chart-value chart-label--pen' : 'chart-value', body: row.value })}</g>`;
  });
  return frame({
    kind: 'sir-forest', width, height, body: html`<line class="chart-ref" x1="${one}" x2="${one}" y1="${top - 6}" y2="${top + rows.length * rowH}"/>
${text({ x: one, y: top - 12, cls: 'chart-cap', body: labels.one })}
${body}
<g transform="translate(0 ${top + rows.length * rowH + 4})">${axis({ scale: x, ticks: labels.ticks, format: labels.format })}</g>`,
  });
}
