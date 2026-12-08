// What changed with the 2022 baseline, drawn so no SIR from one baseline ever shares an axis with one from the other:
//   callGrid    CMS's calls in one year against the next (a 3×3 grid; a square's area is its count). A call is a category, so
//               it may sit on both sides of the change; the cells that dropped from better are in the penalty ink.
//   sameShare   per measure, the share of hospitals whose CMS rating was the same both years: the change year against a
//               year on one baseline (dumbbells on a 0–100% scale)
//   breakLines  the reported rate (counts per exposure, never risk-adjusted) as one line across every year, above two
//               separate SIR panels, one per baseline, each with its own axis and its baseline in its title
import { scaleLinear } from 'd3-scale';
import { html } from '../../../../web/render/html.js';
import { axis } from '../../../../web/charts/axis.js';
import { frame, lineD, mark, r2, text } from '../../../../web/charts/svg.js';
import { CALLS } from '../../../../web/sir/rules.js';

// The last index in list where ok holds, or -1 (Array#findLastIndex is newer than the bundles' ES2020 target).
const lastIndex = (list, ok) => list.reduce((last, x, i) => (ok(x) ? i : last), -1);

// ---------- the call grid ----------
//   grid    grid[from][to]: counts, from and to each one of CALLS
//   labels  { rows (the row axis title), cols (the column axis title), heads: { better, same, worse }, total,
//             tip: (from, to, n) -> text, count: (n) -> text }
//   pen     (from, to) -> true for a cell in the penalty ink (a hospital that dropped from better)
export function callGrid({ grid, labels, pen, width }) {
  const narrow = width < 400;
  const left = narrow ? 92 : 124;
  const right = narrow ? 44 : 64;
  const top = 46;
  const cell = Math.min((width - left - right) / 3, 108);
  const height = top + cell * 3 + 34;
  const max = Math.max(...CALLS.flatMap((a) => CALLS.map((b) => grid[a][b])), 1);
  const side = (n) => (n ? Math.max(Math.sqrt(n / max) * (cell - (narrow ? 30 : 12)), 3) : 0);
  const rowsTotal = (a) => CALLS.reduce((s, b) => s + grid[a][b], 0);
  const colsTotal = (b) => CALLS.reduce((s, a) => s + grid[a][b], 0);
  const cells = CALLS.flatMap((a, i) => CALLS.map((b, j) => {
    const n = grid[a][b];
    const x0 = left + j * cell;
    const y0 = top + i * cell;
    const s = side(n);
    const cls = pen(a, b) ? 'sir-sq sir-sq--pen' : a === b ? 'sir-sq sir-sq--same' : 'sir-sq sir-sq--other';
    const big = s > 40 && !narrow;
    return mark({
      tip: labels.tip(a, b, n), value: n, hit: { x: x0, y: y0, width: cell, height: cell },
      body: html`<rect class="sir-grid__cell" x="${r2(x0)}" y="${r2(y0)}" width="${r2(cell)}" height="${r2(cell)}"/>${s ? html`<rect class="${cls}" x="${r2(x0 + (cell - s) / 2)}" y="${r2(y0 + (cell - s) / 2 - (big ? 0 : 7))}" width="${r2(s)}" height="${r2(s)}"/>` : ''}${big
        ? text({ x: x0 + cell / 2, y: y0 + cell / 2 + 4, cls: pen(a, b) || a === b ? 'chart-value sir-on-dark' : 'chart-value', body: labels.count(n) })
        : text({ x: x0 + cell / 2, y: y0 + cell - 8, cls: pen(a, b) ? 'chart-value chart-label--pen' : 'chart-value', body: labels.count(n) })}`,
    });
  }));
  return frame({
    kind: 'sir-grid', width, height, body: html`${text({ x: left + cell * 1.5, y: 12, cls: 'chart-cap', body: labels.cols })}
${CALLS.map((b, j) => text({ x: left + j * cell + cell / 2, y: top - 10, cls: narrow ? 'chart-note' : 'chart-label', body: narrow ? labels.short[b] : labels.heads[b] }))}
${text({ x: width, y: top - 10, anchor: 'end', cls: 'chart-note', body: labels.total })}
${CALLS.map((a, i) => html`${text({ x: left - 10, y: top + i * cell + cell / 2 + 4, anchor: 'end', cls: 'chart-label', body: labels.heads[a] })}${text({ x: width, y: top + i * cell + cell / 2 + 4, anchor: 'end', cls: 'chart-value', body: labels.count(rowsTotal(a)) })}`)}
${cells}
${CALLS.map((b, j) => text({ x: left + j * cell + cell / 2, y: top + cell * 3 + 18, cls: 'chart-value', body: labels.count(colsTotal(b)) }))}
${text({ x: left - 10, y: top + cell * 3 + 18, anchor: 'end', cls: 'chart-note', body: labels.total })}
<text class="chart-cap" text-anchor="middle" transform="translate(10 ${r2(top + cell * 1.5)}) rotate(-90)">${labels.rows}</text>`,
  });
}

// ---------- same rating, change year against a control year ----------
//   rows    [{ label, now, then, tip }] (shares 0..1: now across the baseline change, then the control pair)
//   labels  { ticks, format, now, then } (now/then: the right column's caption pieces)
export function sameShare({ rows, labels, width, domain = [0.4, 1] }) {
  const narrow = width < 400;
  const left = narrow ? 70 : 96;
  const right = narrow ? 40 : 56;
  const rowH = narrow ? 34 : 40;
  const top = 12;
  const x = scaleLinear().domain(domain).range([left, width - right]).clamp(true);
  const height = top + rows.length * rowH + 30;
  const body = rows.map((row, i) => {
    const y = r2(top + i * rowH + rowH / 2);
    return mark({
      tip: row.tip, value: [row.now, row.then], hit: { x: left, y: y - rowH / 2, width: width - left - right, height: rowH },
      body: html`${text({ x: 0, y: y + 4, anchor: 'start', cls: 'chart-label', body: row.label })}<line class="sir-stem${row.now < row.then - 0.1 ? ' sir-stem--pen' : ''}" x1="${r2(x(row.then))}" x2="${r2(x(row.now))}" y1="${y}" y2="${y}"/><circle class="sir-pt sir-pt--ring" cx="${r2(x(row.then))}" cy="${y}" r="5"/><circle class="sir-pt sir-pt--sm" cx="${r2(x(row.now))}" cy="${y}" r="5"/>${text({ x: width, y: y + 4, anchor: 'end', cls: 'chart-value', body: labels.format(row.now) })}`,
    });
  });
  const ticks = labels.ticks.map((t) => html`<line class="chart-grid" x1="${r2(x(t))}" x2="${r2(x(t))}" y1="${top}" y2="${top + rows.length * rowH}"/>`);
  return frame({
    kind: 'sir-same', width, height, body: html`${ticks}${body}
<g transform="translate(0 ${top + rows.length * rowH + 4})">${axis({ scale: x, ticks: labels.ticks, format: labels.format })}</g>`,
  });
}

// ---------- the break: one counted line, two SIR panels ----------
//   years    [{ year, rate, sir, baseline }] in order (rate and sir: null for a year with no file, which breaks both lines)
//   baselines [old, new]: the two baselines' years; a year's `baseline` says which panel its SIR is drawn in
//   labels   { rate (the rate panel's title), rateSub (its "not risk-adjusted" note), sir: (baseline) -> title, gap (the
//              missing year's note), year: (y) -> tick text, rateFmt, sirFmt, tip: (row, which) -> text }
export function breakLines({ years, baselines, labels, width }) {
  const narrow = width < 400;
  const left = 34;
  const right = 18;
  const gapW = narrow ? 18 : 26;
  const panelH = narrow ? 120 : 140;
  const top = narrow ? 46 : 34;
  const mid = top + panelH + 64;
  const height = mid + panelH + 30;
  const [old, nu] = baselines;
  const n = years.length;
  const slot = (width - left - right - gapW) / n;
  const firstNew = years.findIndex((r) => r.baseline === nu);
  const xOf = (i) => left + (i + 0.5) * slot + (i >= firstNew ? gapW : 0);
  const xr = (i) => left + (i + 0.5) * slot;
  const rates = years.map((r) => r.rate).filter((v) => v !== null);
  const yRate = scaleLinear().domain([0, Math.max(...rates) * 1.15]).nice(4).range([top + panelH, top]);
  const sirs = years.map((r) => r.sir).filter((v) => v !== null);
  const ySir = scaleLinear().domain([0, Math.max(1.05, ...sirs)]).nice(4).range([mid + panelH, mid]);
  const rateLine = lineD(years.map((r, i) => ({ x: i, y: r.rate })), xr, (v) => yRate(v));
  const oldLine = lineD(years.map((r, i) => ({ x: i, y: r.baseline === old ? r.sir : null })), xOf, (v) => ySir(v));
  const dot = (cx, cy, row, which, cls = 'sir-pt sir-pt--sm') => mark({ tip: labels.tip(row, which), value: row[which], hit: { x: cx - 8, y: cy - 8, width: 16, height: 16 }, body: html`<circle class="${cls}" cx="${r2(cx)}" cy="${r2(cy)}" r="3.5"/>` });
  const gapAt = years.findIndex((r) => r.rate === null);
  const breakX = r2(left + firstNew * slot + gapW / 2);
  return frame({
    kind: 'sir-break', width, height, body: html`${text({ x: left, y: 12, anchor: 'start', cls: 'chart-cap', body: labels.rate })}
${(narrow ? labels.rateSub.split('; ') : [labels.rateSub]).map((l, k) => text({ x: left, y: 25 + k * 11, anchor: 'start', cls: 'chart-note', body: l }))}
<g transform="translate(${left} 0)">${axis({ scale: yRate, orient: 'left', ticks: 4, grid: width - left - right, format: labels.rateFmt })}</g>
<path class="sir-line" d="${rateLine}"/>
${years.map((r, i) => (r.rate === null ? '' : dot(xr(i), yRate(r.rate), r, 'rate')))}
${gapAt < 0 ? '' : text({ x: xr(gapAt), y: top + panelH - 10, cls: 'chart-note', body: labels.gap })}
${text({ x: left, y: mid - 14, anchor: 'start', cls: 'chart-cap', body: labels.sir(old) })}
${text({ x: width - right, y: mid - 14, anchor: 'end', cls: 'chart-cap', body: labels.sir(nu) })}
<g transform="translate(${left} 0)">${axis({ scale: ySir, orient: 'left', ticks: 4, grid: breakX - left - gapW / 2, format: labels.sirFmt })}</g>
${ySir.ticks(4).map((v) => html`<line class="chart-grid" x1="${r2(breakX + 14)}" x2="${width - right}" y1="${r2(ySir(v))}" y2="${r2(ySir(v))}"/>${text({ x: width - 2, y: ySir(v) - 3, anchor: 'end', cls: 'chart-axis__label', body: labels.sirFmt(v) })}`)}
<line class="sir-break__wall" x1="${breakX}" x2="${breakX}" y1="${mid - 4}" y2="${mid + panelH}"/>
<path class="sir-line" d="${oldLine}"/>
${years.map((r, i) => (r.sir === null ? '' : dot(xOf(i), ySir(r.sir), r, 'sir', 'sir-pt sir-pt--sm')))}
${[years.findIndex((r) => r.sir !== null), lastIndex(years, (r) => r.sir !== null && r.baseline === old), lastIndex(years, (r) => r.sir !== null)].filter((i, k, all) => i >= 0 && all.indexOf(i) === k).map((i) => (years[i].baseline === nu ? text({ x: xOf(i) - 8, y: ySir(years[i].sir) + 4, anchor: 'end', cls: 'chart-value', body: labels.sirFmt2(years[i].sir) }) : text({ x: xOf(i), y: ySir(years[i].sir) - 9, cls: 'chart-value', body: labels.sirFmt2(years[i].sir) })))}
${[years.findIndex((r) => r.rate !== null), lastIndex(years, (r) => r.rate !== null)].map((i) => text({ x: xr(i), y: yRate(years[i].rate) - 9, cls: 'chart-value', body: labels.rateFmt(years[i].rate) }))}
${years.map((r, i) => text({ x: xOf(i), y: height - 8, cls: 'chart-axis__label', body: labels.year(r.year) }))}`,
  });
}
