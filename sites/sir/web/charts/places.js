// The page's state and peer charts:
//   sirMap      every state shaded by its SIR on one measure, as a reader expects ink to mean "worse": a state under 1.0 is
//               near-paper with its outline (lighter the further under, never dark), a state over 1.0 takes a step of the
//               penalty ramp. Nothing dark means "good". A state whose interval clears 1.0 carries a heavier outline when the
//               page asks (`firm`). Each state is a mark with its tooltip.
//   peerStrips  one measure's SIRs for each peer group as columns of dots on a shared scale (binned, a dot per hospital or per
//               `per` hospitals in a crowded group, so a big group reads as a shape, not a smear), the group's median marked
//               and the example hospital's ▲ under its row.
import { scaleLinear } from 'd3-scale';
import { html } from '../../../../web/render/html.js';
import { STATE_NAMES } from '../../../../engine/js/states.js';
import { axis } from '../../../../web/charts/axis.js';
import { dotsPath, unitHistogram } from '../../../../web/charts/dots.js';
import { US_MAP_CODES, usPaths } from '../../../../web/charts/geo.js';
import { frame, hatchDefs, hatchFill, mark, r2, text, triangle } from '../../../../web/charts/svg.js';

// ---------- the map ----------
//   states   { [code]: { value (SIR) | null, label (tooltip words), firm (interval clears 1.0) } } for every code in US_MAP_CODES
//   under    the edges of the steps under 1.0, ascending: a value takes step k, the number of edges at or under it (step 0
//            is the plainest paper, the lowest SIRs; the step just under 1.0 is the faintest tint)
//   over     the edges of the steps at or over 1.0, ascending from 1 (step 1 is the lightest red)
const underStep = (v, under) => under.filter((e) => v >= e).length;
const overStep = (v, over) => Math.max(1, over.filter((e) => v >= e).length);

export function sirMap({ id, shapes, states, under, over, width }) {
  const { height, paths } = usPaths(shapes, width);
  const marks = US_MAP_CODES.filter((code) => paths.get(code)).map((code) => {
    const s = states[code];
    const d = paths.get(code);
    const v = s.value;
    const cls = v === null ? 'sir-map__none' : v >= 1 ? `sir-map__over sir-map__over-${overStep(v, over)}` : `sir-map__under sir-map__under-${underStep(v, under)}`;
    return html`${mark({ tip: `${STATE_NAMES[code]}: ${s.label}`, value: v, data: { state: code, firm: s.firm ? 'yes' : 'no' }, hit: null, body: html`<path class="chart-geo-state ${cls}${s.firm ? ' sir-map__firm' : ''}"${v === null ? html` fill="${hatchFill(id)}"` : ''} d="${d}"/>` })}
`;
  });
  return frame({ kind: 'sir-map', width, height, body: html`${hatchDefs(id)}${marks}` });
}

// ---------- peer strips ----------
//   rows    [{ label, sub, values: [sir], median (null: no value, no median line), at (the example's SIR, or null) }]
//   max     the scale's top: a value past it is drawn in the last bin (the axis says so)
//   step    the bins' width in SIR
//   labels  { ticks, format, one (the 1.0 line's caption), mark: (row) -> the example's label }
export function peerStrips({ rows, max, step, labels, width }) {
  const narrow = width < 400;
  const left = 6;
  const right = 10;
  const pitch = narrow ? 3.2 : 4;
  const stripH = narrow ? 40 : 44;
  const rowH = stripH + (narrow ? 46 : 34);
  const top = 18;
  const x = scaleLinear().domain([0, max]).range([left, width - right]);
  const bins = Math.round(max / step);
  const binW = (width - left - right) / bins;
  const cols = Math.max(1, Math.floor(binW / pitch));
  const height = top + rows.length * rowH + 22;
  const body = rows.map((row, i) => {
    const y0 = top + i * rowH + (narrow ? 30 : 18);
    const base = y0 + stripH;
    const counts = new Array(bins).fill(0);
    for (const v of row.values) counts[Math.min(bins - 1, Math.floor(Math.min(v, max) / step))] += 1;
    const tallest = Math.max(...counts.map((c) => Math.ceil(c / cols)));
    const per = Math.max(1, Math.ceil((tallest * pitch) / stripH));
    const dots = counts.flatMap((c, bin) => Array.from({ length: Math.ceil(c / per) }, () => ({ bin })));
    const pts = unitHistogram(dots, { x0: (b) => x(b * step), binW, cols, base, pitch });
    const med = row.median === null ? null : r2(x(Math.min(row.median, max)));
    const ax = x(Math.min(row.at ?? 0, max));
    const right = ax > width - 60;
    const at = row.at === null ? '' : html`${triangle(ax, base + 4, 'chart-this')}${text({ x: right ? ax - 9 : ax + 9, y: base + 14, anchor: right ? 'end' : 'start', cls: 'chart-label', body: labels.mark(row) })}`;
    return html`<g>${text({ x: left, y: narrow ? y0 - 16 : y0 - 4, anchor: 'start', cls: 'chart-label', body: row.label })}${text({ x: narrow ? left : width - right, y: narrow ? y0 - 3 : y0 - 4, anchor: narrow ? 'start' : 'end', cls: 'chart-note', body: per > 1 ? `${row.sub} · ${labels.per(per)}` : row.sub })}
<rect class="sir-strip" x="${left}" y="${r2(y0)}" width="${width - left - right}" height="${stripH}"/>
<line class="chart-ref" x1="${r2(x(1))}" x2="${r2(x(1))}" y1="${r2(y0)}" y2="${r2(base)}"/>
${dotsPath(pts, 'sir-strip-dot', pitch - 0.6)}
${med === null ? '' : mark({ tip: row.medianTip, value: row.median, hit: { x: med - 4, y: y0, width: 8, height: stripH }, body: html`<line class="chart-median" x1="${med}" x2="${med}" y1="${r2(y0 - 2)}" y2="${r2(base + 2)}"/>` })}
${at}</g>`;
  });
  const one = r2(x(1));
  return frame({
    kind: 'sir-peers', width, height, body: html`
${text({ x: one, y: 10, cls: 'chart-cap', body: labels.one })}
${body}
<g transform="translate(0 ${top + rows.length * rowH})">${axis({ scale: x, ticks: labels.ticks, format: labels.format })}</g>`,
  });
}
