// The hero's rule: every hospital with a C. diff result as one hairline, sorted from the most infections under its prediction to the most
// over, hanging under the page's bold rule for fewer than predicted and rising above it, in the penalty ink, for more. A few
// hospitals sit far past the rest, so the drawing stops at ±clip and breaks the hairlines that run past it: the clipped run ends in a
// torn edge (a zigzag cut through it), not a flat plateau that would read as a real limit, and each end names its true extreme.
//   values   reported minus predicted, sorted ascending (a hospital each)
//   clip     the drawing's reach either way (a positive number)
//   labels   { under, over } (the two sides' counts, caps), { low, high } (the extremes' captions), { mark } (the example's caption)
//   at       optional: the example hospital's index in values (drawn as a ▲ under the rule)
//   width    the drawing's width
// The silhouettes are two filled shapes (svg.js silhouette), not a line per hospital, so the drawing stays small.
import { html } from '../../../../web/render/html.js';
import { frame, r2, silhouette, text, triangle } from '../../../../web/charts/svg.js';

const TOP = 30;
const BOTTOM = 26;
// The torn edge's teeth: how far apart and how deep, in viewBox units.
const TOOTH = 6;
const BITE = 5;

// A zigzag across [x0, x1] at y, teeth pointing toward `dir` (-1 up, 1 down): the line the clipped run is cut along.
function zigzag(x0, x1, y, dir) {
  const n = Math.max(2, Math.round((x1 - x0) / TOOTH));
  const step = (x1 - x0) / n;
  let d = `M${r2(x0)} ${r2(y)}`;
  for (let i = 1; i <= n; i++) d += `L${r2(x0 + (i - 0.5) * step)} ${r2(y + dir * BITE)}L${r2(x0 + i * step)} ${r2(y)}`;
  return d;
}

export function heroRule({ values, clip, labels, at = null, width, up = 84, down = 84 }) {
  const n = values.length;
  if (!n || !(clip > 0)) throw new RangeError('heroRule: values and a positive clip');
  const k = Math.min(up, down) / clip;
  const zero = TOP + up;
  const clipped = values.map((v) => Math.max(-clip, Math.min(clip, v)));
  const y = (v) => r2(zero - v * k);
  const slot = width / n;
  const x = (i) => (i + 0.5) * slot;
  const split = values.findIndex((v) => v > 0);
  const over = split < 0 ? n : split;
  const shape = (a, b) => silhouette(clipped, a, b, { x, x0: x(a) - slot / 2, x1: x(b - 1) + slot / 2, y, base: zero });
  // The runs past the clip at each end: [first, last) in rank order.
  const lowEnd = values.findIndex((v) => v > -clip);
  const highStart = values.findIndex((v) => v >= clip);
  const tear = (a, b, edgeY, dir) => (b > a ? html`<path class="sir-hero__tear" d="${zigzag(x(a) - slot / 2, x(b - 1) + slot / 2, edgeY, dir)}"/>` : '');
  const lineX = r2(over < n ? x(over) - slot / 2 : width);
  const height = zero + down + BOTTOM;
  return frame({
    kind: 'sir-hero', width, height, body: html`<path class="chart-rule__ink" d="${shape(0, over)}"/>
${over < n ? html`<path class="chart-rule__pen" d="${shape(over, n)}"/>` : ''}
${tear(0, lowEnd < 0 ? n : lowEnd, zero + down - BITE / 2, 1)}
${highStart < 0 ? '' : tear(highStart, n, TOP + BITE / 2, -1)}
<rect class="chart-rule__bar" x="0" y="${r2(zero - 2.5)}" width="${width}" height="5"/>
<line class="chart-rule__line" x1="${lineX}" x2="${lineX}" y1="${TOP - 14}" y2="${r2(zero + down)}"/>
${text({ x: lineX - 6, y: TOP - 6, anchor: 'end', cls: 'chart-cap', body: labels.under })}
${text({ x: lineX + 6, y: TOP - 6, anchor: 'start', cls: 'chart-cap chart-cap--pen', body: labels.over })}
${at === null ? '' : html`${triangle(x(at), zero + 6, 'chart-this')}
${text({ x: x(at) - 9, y: zero + 16, anchor: 'end', cls: 'chart-label', body: labels.mark })}`}
${text({ x: 0, y: height - 6, anchor: 'start', cls: 'chart-cap', body: labels.low })}
${text({ x: width, y: height - 6, anchor: 'end', cls: 'chart-cap', body: labels.high })}`,
  });
}
