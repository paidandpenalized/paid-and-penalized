// The frame every chart sits in (DES-31): "Figure N." and a one-sentence takeaway, the chart as an image named by
// alt, the source line (led by the claim level, as words, when the values are not CMS's own), and a "Show table" toggle holding every
// plotted value in a table (web/client/figure.js adds column sort, said in the words the table carries in
// data-sorted-up and data-sorted-down, a CSV download and a tooltip layer). The build
// fails if a value the chart plots is missing from the table.
//   n            the figure's number on its page (a positive integer)
//   takeaway     the finding, in a sentence built from data (text, or Safe markup: e.g. the text in a span a script
//                rewrites); source: the source line (text or Safe)
//   capTag       optional: a tag (Safe markup, e.g. the scenario tag) set after the takeaway, the figure's one tag for
//                what all its numbers are
//   svg          a chart from this kit (Safe, starting <svg), drawn about phone wide
//   svgWide      optional: the same chart drawn on a wider viewBox for screens 560px and up (charts-map.css shows one
//                of the two), so its text keeps its size instead of growing with the chart
//   chart        in place of svg: a chart that is not a kit SVG (Safe HTML, e.g. the what-if's live bars, which
//                name their own parts); alt is then not used, and its marks carry no data-value to check
//   note         optional: a short line under the chart (text or Safe), e.g. what the chart leaves out that the table holds
//   key          optional: [{ swatch, label }], a one-line key above the chart naming marks it doesn't label itself;
//                swatch is one of KEY_SWATCHES (drawn in CSS like the chart's own mark), label the caller's words
//   claimLevel   'official' (CMS's values; nothing is said), 'recomputed', 'estimate' or 'hypothetical'
//   table        { columns: [{ name, numeric }], rows: [[cell]] }; the first cell of a row is its header. A cell is
//                text, or { text, value, data }; a numeric cell's value is its raw text (CMS's, with a hyphen-minus),
//                shown with a true minus, kept in data-value for sorting and the CSV (value null or absent: none);
//                data: optional { name: text } data-* attributes, hooks for a script that updates the cell
//   csvName      the download's file name without .csv (default figure-N)
import { has } from '../../engine/js/has.js';
import { numberOrNaN } from '../../engine/js/stats.js';
import { COPY } from '../copy.js';
import { printout } from '../render/components.js';
import { cmsText } from '../render/format.js';
import { Safe, html } from '../render/html.js';
import { WIDTH } from './svg.js';

const CLAIMS = { official: null, recomputed: COPY.claimRecomputed, estimate: COPY.claimEstimate, hypothetical: COPY.claimHypothetical };
const NAME = /^[a-z0-9][a-z0-9-]*$/;
// 'bar-dark' and 'bar-light': the pen ramp's dark step, and its light one outlined.
export const KEY_SWATCHES = ['this', 'median', 'same', 'bar-dark', 'bar-light'];

function cellOf(cell, numeric) {
  if (cell !== null && typeof cell === 'object') return { text: String(cell.text), value: cell.value == null ? null : String(cell.value), data: cell.data ?? {} };
  const s = String(cell);
  return numeric ? { text: cmsText(s), value: s, data: {} } : { text: s, value: null, data: {} };
}

const isChart = (svg) => svg instanceof Safe && svg.text.startsWith('<svg ');

function checkArgs({ n, takeaway, svg, svgWide, chart, source, claimLevel, table, alt, csvName, note, key }) {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`figure: n must be a positive integer, got ${n}`);
  if (!(typeof takeaway === 'string' || takeaway instanceof Safe) || !String(takeaway)) throw new TypeError(`figure ${n}: a takeaway is required`);
  if (chart !== null) {
    if (!(chart instanceof Safe) || svg !== undefined) throw new TypeError(`figure ${n}: chart must be Safe markup, given in place of svg`);
  } else if (typeof alt !== 'string' || !alt) throw new TypeError(`figure ${n}: alt text is required`);
  if (!(source instanceof Safe) && (typeof source !== 'string' || !source)) throw new TypeError(`figure ${n}: a source line is required`);
  if (chart === null && !isChart(svg)) throw new TypeError(`figure ${n}: svg must be a chart from web/charts`);
  if (svgWide !== null && !isChart(svgWide)) throw new TypeError(`figure ${n}: svgWide must be a chart from web/charts`);
  if (!has(CLAIMS, claimLevel)) throw new RangeError(`figure ${n}: unknown claimLevel "${claimLevel}"`);
  if (note !== null && !(note instanceof Safe) && (typeof note !== 'string' || !note)) throw new TypeError(`figure ${n}: a note must be text`);
  if (key !== null && !(Array.isArray(key) && key.length && key.every((k) => KEY_SWATCHES.includes(k?.swatch) && typeof k.label === 'string' && k.label))) {
    throw new TypeError(`figure ${n}: a key is a list of { swatch, label } with swatch one of ${KEY_SWATCHES.join(', ')}`);
  }
  if (!NAME.test(csvName)) throw new RangeError(`figure ${n}: bad csvName "${csvName}"`);
  const { columns, rows } = table ?? {};
  if (!columns?.length || !rows?.length) throw new RangeError(`figure ${n}: a table with columns and rows is required`);
  rows.forEach((row, i) => {
    if (row.length !== columns.length) throw new RangeError(`figure ${n}: table row ${i + 1} has ${row.length} cells, not ${columns.length}`);
  });
}

// Every number the chart plots (its marks' data-value) must be finite and some numeric cell's value. A cell counts only
// when its raw value is a finite number written as non-empty text (Number('') is 0, and NaN would match NaN).
function checkPlotted(n, svg, columns, cells) {
  const inTable = new Set(cells.flatMap((row) => row.filter((c, j) => columns[j].numeric && c.value !== null)
    .map((c) => numberOrNaN(c.value)).filter(Number.isFinite)));
  for (const [, list] of svg.text.matchAll(/data-value="([^"]*)"/g)) {
    for (const v of list.split(' ')) {
      const x = numberOrNaN(v);
      if (!Number.isFinite(x) || !inTable.has(x)) throw new RangeError(`figure ${n}: plotted value "${v}" is not in the table`);
    }
  }
}

const NAME_DATA = /^[a-z][a-z0-9-]*$/;
const tableCell = (cell, column, j) => {
  // No data-value without a raw value: the browser then sorts and writes the cell's text (and sorts it last).
  const data = Object.entries(cell.data).map(([k, v]) => {
    if (!NAME_DATA.test(k) || k === 'value') throw new RangeError(`figure: bad data attribute name "${k}"`);
    return html` data-${k}="${v}"`;
  });
  const value = html`${column.numeric ? html` class="num"${cell.value === null ? '' : html` data-value="${cell.value}"`}` : ''}${data}`;
  return j === 0 ? html`<th scope="row"${value}>${cell.text}</th>` : html`<td${value}>${cell.text}</td>`;
};

// Numbers in page order: each call gives the next (a page's figures, a part's steps), so a figure left out takes no
// number and none is typed by hand.
export const counter = (from = 1) => {
  let n = from - 1;
  return () => ++n;
};

// A table cell that shows text and keeps a raw value (for sorting, the CSV and the plotted-value check).
export const num = (text, value) => ({ text, value });
// The wide variant's default viewBox width, for screens 560px and up; PAGE: the width of a figure the page sets across
// its whole width (a chart of the money, drawn larger).
export const WIDE = 560;
export const PAGE = 1040;
// A chart drawn twice, on the kit's narrow viewBox and a wide one, as figure() takes them: { svg, svgWide }.
export const drawn = (draw, wide = WIDE) => ({ svg: draw(WIDTH), svgWide: draw(wide) });

// The chart as an image named by alt; fit: 'narrow' or 'wide' when the figure carries both variants.
// alt null: a drawing that repeats words beside it, hidden from screen readers.
export const imageOf = (svg, alt, fit) => new Safe(html`<svg ${alt === null ? html`aria-hidden="true"` : html`role="img" aria-label="${alt}"`}${fit ? html` data-fit="${fit}"` : ''} `.text + svg.text.slice('<svg '.length));

// A chart's two drawings ({ svg, svgWide }, as drawn() makes them) as the two images CSS shows one at a time.
export const imagePair = ({ svg, svgWide }, alt) => html`${imageOf(svg, alt, 'narrow')}
${imageOf(svgWide, alt, 'wide')}`;

export function figure({ n, takeaway, capTag = null, svg, svgWide = null, chart = null, source, claimLevel = 'official', table, alt, csvName = `figure-${n}`, note = null, key = null, tableHidden = false }) {
  checkArgs({ n, takeaway, svg, svgWide, chart, source, claimLevel, table, alt, csvName, note, key });
  if (capTag !== null && !(capTag instanceof Safe)) throw new TypeError(`figure ${n}: a caption's tag must be Safe markup`);
  const { columns, rows } = table;
  const cells = rows.map((row) => row.map((c, j) => cellOf(c, columns[j].numeric)));
  if (chart === null) checkPlotted(n, svg, columns, cells);
  if (svgWide) checkPlotted(n, svgWide, columns, cells);
  const claim = CLAIMS[claimLevel];
  const image = chart ?? (svgWide ? imagePair({ svg, svgWide }, alt) : imageOf(svg, alt, null));
  return html`<figure class="fig" id="figure-${n}" data-figure>
<figcaption class="fig__cap" id="figure-${n}-cap"><span class="fig__n">${COPY.figure} ${n}.</span> ${takeaway}${capTag ? html` ${capTag}` : ''}</figcaption>
${key && html`<ul class="fig__key" role="list">${key.map((k) => html`<li><span class="fig__swatch fig__swatch--${k.swatch}" aria-hidden="true"></span>${k.label}</li>`)}</ul>
`}${image}
${note && html`<p class="small muted fig__note">${note}</p>
`}<p class="source fig__source">${claim && html`<span class="fig__claim">${claim}</span> · `}${source}</p>
<details class="fig__table"${tableHidden ? html` hidden` : ''}><summary>${COPY.showTable}</summary>
${printout(html`<table class="gb" aria-labelledby="figure-${n}-cap" data-sorted-up="${COPY.sortedUp}" data-sorted-down="${COPY.sortedDown}">
<thead><tr>${columns.map((c) => html`<th scope="col"${c.numeric ? html` data-numeric` : ''}>${c.name}</th>`)}</tr></thead>
<tbody>${cells.map((row) => html`<tr>${row.map((c, j) => tableCell(c, columns[j], j))}</tr>`)}</tbody>
</table>`)}
<p class="fig__actions"><button type="button" class="fig__btn" data-figure-csv="${csvName}.csv" hidden>${COPY.downloadCsv}</button></p>
</details>
</figure>`;
}

// A figure's keyboard hint (the caller's words), placed right after figure n: web/client/figure.js names it as the
// chart's description once it makes the chart focusable. Hidden, so it is never read in the page's flow, nor said
// where the keys do nothing (without JavaScript). keysHintFor: the same for a figure whose element id is id (one
// without a figure number).
export const keysHintFor = (id, text) => html`<p id="${id}-keys" hidden>${text}</p>`;
export const keysHint = (n, text) => keysHintFor(`figure-${n}`, text);
