// Which year, which baseline: one row per release or program year, its infection data as a bar on a calendar axis (hatched
// on the 2015 baseline, solid ink on 2022) and, for a payment program, the fiscal year whose payments it changes (a thin
// penalty-ink bar). The data year both yardsticks score is shaded behind the rows. Groups of rows (Care Compare, HACRP,
// HVBP) are set apart by a rule.
//   rows     [{ label, group, data: { start, end, baseline, tip }, pay: { start, end, tip } | null }] (dates [y, m, d])
//   newBaseline  the baseline drawn solid
//   shade    optional [start, end]: a span to shade behind every row, with its caption (labels.shade)
//   labels   { year: (y, short) -> text, shade, shadeSub }
import { html } from '../../../../web/render/html.js';
import { frame, hatchDefs, hatchFill, isNarrow, mark, r2, text } from '../../../../web/charts/svg.js';
import { wrapText } from '../../../../web/charts/text.js';

const ROW = 26;
const BAR = 9;
const PAY = 5;
const TOP = 36;
const day = ([y, m, d]) => Date.UTC(y, m - 1, d) / 86400000;

export function calendar({ id, rows, newBaseline, shade = null, labels, width }) {
  const narrow = isNarrow(width);
  const labelW = narrow ? 118 : 214;
  const all = rows.flatMap((r) => [r.data.start, r.data.end, ...(r.pay ? [r.pay.start, r.pay.end] : [])].map(day));
  const y0 = new Date(Math.min(...all) * 86400000).getUTCFullYear();
  const y1 = new Date(Math.max(...all) * 86400000).getUTCFullYear() + 1;
  const lo = day([y0, 1, 1]);
  const hi = day([y1, 1, 1]);
  const x = (d) => labelW + ((d - lo) / (hi - lo)) * (width - labelW - 4);
  const lines = rows.map((r) => wrapText(r.label, labelW - 8, 12));
  let y = TOP;
  const placed = rows.map((r, i) => {
    const gap = i > 0 && r.group !== rows[i - 1].group ? 10 : 0;
    y += gap;
    const top = y;
    y += Math.max(ROW, lines[i].length * 14 + 8);
    return { r, top, mid: (top + y) / 2, lines: lines[i], rule: gap > 0 };
  });
  const base = y;
  const height = base + 24;
  const years = Array.from({ length: y1 - y0 }, (_, i) => y0 + i);
  const short = narrow || x(day([y0 + 1, 1, 1])) - x(lo) < 36;
  const grid = years.map((yr) => html`<line class="chart-grid" x1="${r2(x(day([yr, 1, 1])))}" x2="${r2(x(day([yr, 1, 1])))}" y1="${TOP - 6}" y2="${r2(base)}"/>`);
  const ticks = years.map((yr) => text({ x: (x(day([yr, 1, 1])) + x(day([yr + 1, 1, 1]))) / 2, y: base + 16, cls: 'chart-axis__label', body: labels.year(yr, short) }));
  const shadeBox = shade ? html`<rect class="sir-cal__shade" x="${r2(x(day(shade[0])))}" y="${TOP - 6}" width="${r2(x(day(shade[1]) + 1) - x(day(shade[0])))}" height="${r2(base - TOP + 6)}"/>
${text({ x: (x(day(shade[0])) + x(day(shade[1]) + 1)) / 2, y: 12, cls: 'chart-cap', body: labels.shade })}
${labels.shadeSub ? text({ x: (x(day(shade[0])) + x(day(shade[1]) + 1)) / 2, y: 24, cls: 'chart-note', body: labels.shadeSub }) : ''}` : '';
  const body = placed.map(({ r, top, mid, lines: ls, rule }) => {
    const xa = x(day(r.data.start));
    const xb = x(day(r.data.end) + 1);
    const solid = r.data.baseline === newBaseline;
    const data = mark({
      tip: r.data.tip, hit: { x: xa, y: top, width: xb - xa, height: mid - top + BAR / 2 },
      body: html`<rect class="${solid ? 'sir-cal__new' : 'sir-cal__old'}"${solid ? '' : html` fill="${hatchFill(id)}"`} x="${r2(xa)}" y="${r2(mid - BAR / 2 - (r.pay ? 3 : 0))}" width="${r2(xb - xa)}" height="${BAR}"/>`,
    });
    const pay = r.pay ? mark({
      tip: r.pay.tip, hit: { x: x(day(r.pay.start)), y: mid, width: x(day(r.pay.end) + 1) - x(day(r.pay.start)), height: ROW / 2 },
      body: html`<rect class="chart-periods__pay" x="${r2(x(day(r.pay.start)))}" y="${r2(mid + BAR / 2 - 1)}" width="${r2(x(day(r.pay.end) + 1) - x(day(r.pay.start)))}" height="${PAY}"/>`,
    }) : '';
    const words = ls.map((l, k) => text({ x: 0, y: mid + 4 - ((ls.length - 1) * 14) / 2 + k * 14, anchor: 'start', cls: 'chart-label', body: l.trimEnd() }));
    return html`<g>${rule ? html`<line class="chart-baseline" x1="0" x2="${width}" y1="${r2(top - 5)}" y2="${r2(top - 5)}"/>` : ''}${words}${data}${pay}</g>`;
  });
  return frame({ kind: 'sir-cal', width, height, body: html`${hatchDefs(id)}${shadeBox}${grid}${body}${ticks}` });
}
