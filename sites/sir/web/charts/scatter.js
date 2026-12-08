// Reported against predicted: a dot for every hospital with a result on one measure, on square-root scales (so the
// many hospitals with a handful of infections spread out), and the diagonal where the two are equal (an SIR of 1.0).
// CMS's call sets each dot's ink: worse in the penalty ink, no different as a faint dot (so a crowd of them reads as
// density rather than a solid blot, the low-count corner's fix), better as a ring. Reported counts are whole numbers, so
// each dot is nudged up to `jitter` of an infection either way (a stable spread, the same every build) to keep equal
// counts from landing on one spot.
//   points   [{ obs, pred, call }] (call: 'better' | 'same' | 'worse')
//   max      the scales' top (both axes)
//   ticks    the axes' tick values
//   at       optional { obs, pred }: the example hospital, drawn as a ▲ with its label
//   labels   { x, y (axis titles), line (the diagonal's name), mark (the example's label), mark2 (its second line) }
import { scaleSqrt } from 'd3-scale';
import { html } from '../../../../web/render/html.js';
import { axis } from '../../../../web/charts/axis.js';
import { dotsPath, spread } from '../../../../web/charts/dots.js';
import { frame, r2, text, triangle } from '../../../../web/charts/svg.js';

const M = { top: 16, right: 12, bottom: 40, left: 40 };
const JITTER = 0.4;

export function scatter({ points, max, ticks, at = null, labels, width }) {
  const side = width - M.left - M.right;
  const height = M.top + side + M.bottom;
  const x = scaleSqrt().domain([0, max]).range([M.left, M.left + side]).clamp(true);
  const y = scaleSqrt().domain([0, max]).range([M.top + side, M.top]).clamp(true);
  const d = width < 400 ? 3 : 4.2;
  const byCall = { better: [], same: [], worse: [] };
  points.forEach((p, i) => {
    const o = Math.max(0, p.obs + (spread(i) - 0.5) * 2 * JITTER);
    byCall[p.call].push([x(p.pred), y(o)]);
  });
  const lineEnd = r2(x(max));
  const gx = ticks.map((t) => html`<line class="chart-grid" x1="${r2(x(t))}" x2="${r2(x(t))}" y1="${M.top}" y2="${M.top + side}"/><line class="chart-grid" x1="${M.left}" x2="${M.left + side}" y1="${r2(y(t))}" y2="${r2(y(t))}"/>`);
  // The diagonal: SIR 1.0, as many reported as predicted, drawn as a dashed reference with its name along it.
  const diag = html`<line class="chart-ref" x1="${M.left}" y1="${M.top + side}" x2="${lineEnd}" y2="${r2(y(max))}"/>`;
  const lineAt = max * 0.55;
  const angle = -45;
  const mark = at ? (() => {
    const mx = x(at.pred);
    const my = y(at.obs);
    // The label sits out at the right, clear of the crowd, with a hairline back to the mark.
    const lx = M.left + side;
    return html`<line class="chart-connector" x1="${r2(mx + 7)}" y1="${r2(my)}" x2="${r2(lx - (width < 400 ? 70 : 120))}" y2="${r2(my)}"/>
${triangle(mx, my - 6, 'chart-this chart-this--pen')}
${text({ x: lx, y: my - 4, anchor: 'end', cls: 'chart-label chart-label--halo', body: labels.mark })}
${labels.mark2 ? text({ x: lx, y: my + 10, anchor: 'end', cls: 'chart-note chart-label--halo', body: labels.mark2 }) : ''}`;
  })() : '';
  return frame({
    kind: 'sir-scatter', width, height, body: html`${gx}
<g transform="translate(0 ${M.top + side})">${axis({ scale: x, ticks, format: (t) => String(t) })}</g>
<g transform="translate(${M.left} 0)">${axis({ scale: y, orient: 'left', ticks, format: (t) => String(t) })}</g>
${diag}
${width < 400 ? '' : html`<text class="chart-cap" transform="translate(${r2(x(lineAt) + 6)} ${r2(y(lineAt) - 6)}) rotate(${angle})">${labels.line}</text>`}
${dotsPath(byCall.same, 'chart-dots--faint', d)}
${dotsPath(byCall.better, 'sir-dots--ring', d)}${dotsPath(byCall.better, 'sir-dots--hole', d * 0.5)}
${dotsPath(byCall.worse, 'chart-dots--pen', d)}
${mark}
${text({ x: M.left + side / 2, y: height - 4, cls: 'chart-axis__title', body: labels.x })}
<text class="chart-axis__title" text-anchor="middle" transform="translate(11 ${r2(M.top + side / 2)}) rotate(-90)">${labels.y}</text>`,
  });
}
