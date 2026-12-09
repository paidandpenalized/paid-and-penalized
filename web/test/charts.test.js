import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { scaleLinear } from 'd3-scale';
import { parseCsv } from '../../engine/js/csv.js';
import { mulberry32 } from '../../engine/js/test/prng.js';
import { axis } from '../charts/axis.js';
import { contribBars } from '../charts/contribBars.js';
import { ruler } from '../charts/ruler.js';
import { scoreRule } from '../charts/scoreRule.js';
import { readPlaces, slideRule } from '../charts/slideRule.js';
import { textWidth } from '../charts/text.js';
import { capsWidth } from '../charts/svg.js';
import { figure } from '../charts/figure.js';
import { histogram, histogramBins } from '../charts/histogram.js';
import { ramp } from '../charts/ramp.js';
import { GRID, TILES } from '../charts/states.js';
import { tileMap } from '../charts/tileMap.js';
import { compareRows, scrollState, tableCsv } from '../client/figure.js';
import { citation } from '../render/components.js';
import { Safe } from '../render/html.js';

// Synthetic inputs only: no real hospital, measure values chosen by hand.
const BARS = {
  id: 'c1',
  rows: [
    { id: 'a', label: 'Measure A', value: 0.25 },
    { id: 'b', label: 'Measure B', value: -0.125 },
    { id: 'c', label: 'Measure C <&>', value: 0.5, assigned: true },
  ],
};
const RULER = { id: 'r1', domain: [0, 2.4], counts: [1, 4, 6, 3, 1, 0, 2], value: 1.2, floor: 0.4, cap: 2, median: 0.9, format: String, labels: { median: 'median 0.9', value: 'This hospital', same: 'Scores the same', note: null } };
const RAMP = { domain: [-1, 1], actual: 0.3, band: [-0.05, 0.05], labels: { actual: 'This hospital', line: "CMS's line" } };
const HIST = { values: [-0.9, -0.5, -0.45, -0.1, 0, 0.12, 0.2, 0.61, 0.9], bins: 4, boundary: 0.05, markLabel: "CMS's line" };
const STATES = Object.fromEntries(Object.keys(TILES).map((st, i) => [st, { value: (i % 5) / 4, label: `${st} label` }]));
STATES.MD = { value: null, label: 'not subject to the reduction', hatched: true };
const MAP = { id: 'm1', states: STATES, ramp: [0.2, 0.4, 0.6, 0.8], legend: { title: 'Share', high: '1', zero: 'none cut' } };
const TABLE = { columns: [{ name: 'Measure', numeric: false }, { name: 'Part', numeric: true }], rows: [['Measure A', '0.25'], ['Measure B', '-0.125'], ['Measure C', '0.5']] };
const FIG = { n: 1, takeaway: 'Measure C adds the most.', svg: contribBars(BARS), source: 'Synthetic source.', table: TABLE, alt: 'Three bars.' };

const OUTPUTS = () => ({
  axis: axis({ scale: scaleLinear().domain([0, 1]).range([0, 100]), orient: 'bottom', ticks: 2 }),
  contribBars: contribBars(BARS),
  ruler: ruler(RULER),
  ramp: ramp(RAMP),
  histogram: histogram(HIST),
  tileMap: tileMap(MAP),
  figure: figure(FIG),
});

test('every chart part returns Safe markup with no hex color in it', () => {
  for (const [name, out] of Object.entries(OUTPUTS())) {
    assert.ok(out instanceof Safe, name);
    assert.doesNotMatch(String(out), /#[0-9a-fA-F]{3,8}\b/, name);
  }
});

test('each chart is a responsive SVG: a viewBox, width 100%, no fixed height in CSS terms, marks with a tooltip', () => {
  for (const [name, out] of Object.entries(OUTPUTS())) {
    if (name === 'axis' || name === 'figure') continue;
    const s = String(out);
    assert.match(s, /^<svg class="chart chart--[a-z-]+" viewBox="0 0 (\d+) \d+" width="100%" focusable="false" style="--vb: \1">/, name);
    const marks = s.match(/<g class="chart-mark[^"]*" data-mark/g) ?? [];
    const titles = s.match(/<g class="chart-mark[^"]*" data-mark[^>]*><title>[^<]+<\/title>/g) ?? [];
    assert.ok(marks.length > 0, name);
    assert.equal(titles.length, marks.length, `${name}: every mark carries its tooltip`);
  }
});

test('the hatch is an SVG pattern in currentColor with an id from the caller, so two charts never share one', () => {
  const a = String(contribBars(BARS));
  const b = String(contribBars({ ...BARS, id: 'c2' }));
  assert.match(a, /<pattern id="chart-c1-hatch"[^>]*patternTransform="rotate\(45\)"[^>]*><rect[^>]*fill="currentColor"\/><\/pattern>/);
  assert.ok(b.includes('id="chart-c2-hatch"') && !b.includes('chart-c1-hatch'));
  assert.throws(() => contribBars({ ...BARS, id: 'Bad id' }), /id/);
});

test('mark tooltips and labels escape hostile text', () => {
  const s = String(contribBars(BARS));
  assert.ok(s.includes('Measure C &lt;&amp;&gt;'));
  assert.ok(!s.includes('<&>'));
});

test('contribBars keeps the given order, hatches assigned rows, and keeps every bar at most 24px thick', () => {
  const s = String(contribBars(BARS));
  const order = [...s.matchAll(/data-row="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['a', 'b', 'c']);
  const assigned = /data-row="c"[\s\S]*?<\/g>/.exec(s)[0];
  assert.match(assigned, /fill="url\(#chart-c1-hatch\)"/);
  assert.doesNotMatch(/data-row="a"[\s\S]*?<\/g>/.exec(s)[0], /hatch/);
  // A bar's path starts at its top edge on the zero line, runs along it (H) to the data end and closes along its
  // bottom edge (the last A's y); its thickness is bottom - top.
  const path = (id) => new RegExp(`data-row="${id}"[\\s\\S]*?<path class="chart-bar[^"]*"[^>]* d="([^"]+)"`).exec(s)[1];
  for (const id of ['a', 'b', 'c']) {
    const d = path(id);
    const top = Number(/^M[\d.]+ ([\d.]+)/.exec(d)[1]);
    const bottom = Number(/ ([\d.]+)H[\d.]+Z$/.exec(d)[1]);
    assert.ok(bottom - top > 0 && bottom - top <= 24, `${id}: ${bottom - top}`);
  }
  // A negative part grows left from the zero line, a positive one right.
  const zero = Number(/class="chart-zero" x1="([\d.]+)"/.exec(s)[1]);
  const xs = (id) => [...path(id).matchAll(/H([\d.]+)/g)].map((m) => Number(m[1]));
  assert.ok(Math.min(...xs('b')) < zero && Math.max(...xs('a')) > zero && Math.max(...xs('c')) > Math.max(...xs('a')));
});

test('an assigned part of zero still shows a hatched stub at the zero line', () => {
  const s = String(contribBars({ id: 'z1', rows: [{ id: 'a', label: 'A', value: 0.5 }, { id: 'z', label: 'Z', value: 0, assigned: true }] }));
  const z = /data-row="z"[\s\S]*?<\/g>/.exec(s)[0];
  assert.match(z, /class="chart-bar-na" fill="url\(#chart-z1-hatch\)"/);
  assert.doesNotMatch(String(contribBars({ id: 'z2', rows: [{ id: 'z', label: 'Z', value: 0 }] })), /chart-bar/);
});

test('histogramBins puts each value in exactly one bin, with CMS\'s line as a bin edge', () => {
  const rand = mulberry32(11);
  for (let trial = 0; trial < 200; trial++) {
    const n = 1 + Math.floor(rand() * 60);
    const values = Array.from({ length: n }, () => Math.round((rand() * 4 - 2) * 1e4) / 1e4);
    const boundary = Math.round((rand() * 3 - 1.5) * 1e4) / 1e4;
    const bins = histogramBins(values, 1 + Math.floor(rand() * 25), boundary);
    assert.equal(bins.reduce((t, b) => t + b.count, 0), n);
    for (const v of values) {
      const holding = bins.filter((b, i) => v >= b.x0 && (v < b.x1 || (i === bins.length - 1 && v <= b.x1)));
      assert.equal(holding.length, 1, `value ${v} in ${holding.length} bins`);
    }
    for (let i = 1; i < bins.length; i++) assert.equal(bins[i].x0, bins[i - 1].x1);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    if (boundary > lo && boundary < hi) assert.ok(bins.some((b) => Math.abs(b.x0 - boundary) < 1e-9), 'the line is an edge');
    for (const b of bins) assert.equal(b.above, b.x0 >= boundary - 1e-9);
  }
  // One value: the bins run from the line to it, and it sits in the last one, above the line.
  const one = histogramBins([0.5], 10, 0);
  assert.equal(one[0].x0, 0);
  assert.deepEqual([one.at(-1).count, one.at(-1).above, one.reduce((t, b) => t + b.count, 0)], [1, true, 1]);
  assert.deepEqual(histogramBins([2], 4, 2).map((b) => [b.count, b.above]), [[1, true]]);
  assert.throws(() => histogramBins([1, Number.NaN], 4, 0), /finite/);
});

test('a boundary outside the data is still a bin edge, and the histogram draws its line inside the chart', () => {
  for (const boundary of [10, -10, 3, 1]) {
    const values = [1, 1.5, 2, 2.5, 3];
    const bins = histogramBins(values, 10, boundary);
    assert.ok(bins.some((b) => b.x0 === boundary) || bins.at(-1).x1 === boundary, `edge at ${boundary}`);
    assert.equal(bins.reduce((t, b) => t + b.count, 0), values.length);
    for (const b of bins) assert.equal(b.above, b.x0 >= boundary);
    assert.ok(bins.length <= 30, `${bins.length} bins`);
    // Every value at or past the boundary is in a bin drawn above the line.
    for (const v of values.filter((x) => x >= boundary)) assert.ok(bins.find((b) => v >= b.x0 && v <= b.x1 && b.count).above, `${v}`);
    const s = String(histogram({ values, bins: 10, boundary, markLabel: 'Line' }));
    const x = Number(/class="chart-boundary" x1="([-\d.]+)"/.exec(s)[1]);
    assert.ok(x >= 0 && x <= 300, `line at ${x}`);
  }
});

test('histogram fills bins above the line in pen and the rest neutral, and annotates the line', () => {
  const s = String(histogram(HIST));
  const bins = histogramBins(HIST.values, HIST.bins, HIST.boundary);
  const cols = [...s.matchAll(/<path class="(chart-col[^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(cols, bins.filter((b) => b.count > 0).map((b) => (b.above ? 'chart-col chart-col--pen' : 'chart-col')));
  assert.match(s, /class="chart-boundary"/);
  assert.ok(s.includes(">CMS&#39;s line</text>"));
});

test('histogram: optional axis titles, and a direct label on each side of the line that never sits on a column', () => {
  const s = String(histogram({ ...HIST, xTitle: 'Score <x>', yTitle: 'Count', groups: { below: 'Below: 5', above: 'Above: 4' } }));
  assert.match(s, /viewBox="0 0 300 216"/, 'room under the axis for its title');
  assert.ok(s.includes('class="chart-axis__title" x="162" y="208" text-anchor="middle">Score &lt;x&gt;</text>'));
  assert.ok(s.includes('class="chart-axis__title" x="0" y="14" text-anchor="start">Count</text>'));
  const labels = [...s.matchAll(/<text class="chart-label chart-label--halo" x="([\d.]+)" y="([\d.]+)" text-anchor="(start|end)">([^<]+)<\/text>/g)];
  assert.deepEqual(labels.map((m) => m[4]), ['Below: 5', 'Above: 4']);
  // Each label's baseline is above every column under its estimated span.
  const cols = [...s.matchAll(/<rect class="chart-hit" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*\/><path class="chart-col[^"]*" d="M[\d.]+ [\d.]+V([\d.]+)/g)]
    .map((m) => ({ l: Number(m[1]), r: Number(m[1]) + Number(m[2]), top: Number(m[3]) - 4 }));
  for (const [, x, y, anchor, body] of labels) {
    const w = body.length * 7;
    const [l, r] = anchor === 'end' ? [Number(x) - w, Number(x)] : [Number(x), Number(x) + w];
    for (const c of cols.filter((c) => c.r > l && c.l < r)) assert.ok(Number(y) < c.top, `${body} clears the column at ${c.l}`);
  }
  assert.ok(!String(histogram(HIST)).includes('chart-axis__title'), 'no titles unless given');
});

test('the tile grid holds the 50 states, DC and PR, one cell each', () => {
  const codes = ('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK '
    + 'OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR').split(' ');
  assert.deepEqual(Object.keys(TILES).sort(), [...codes].sort());
  const cells = Object.values(TILES).map(([c, r]) => `${c},${r}`);
  assert.equal(new Set(cells).size, cells.length);
  for (const [c, r] of Object.values(TILES)) assert.ok(c >= 0 && c < GRID.cols && r >= 0 && r < GRID.rows);
});

test('tileMap draws a code with no data hatched with its label, never as zero, and refuses a missing or unknown code', () => {
  const s = String(tileMap(MAP));
  const md = /<g class="chart-mark[^"]*" data-mark data-state="MD"[\s\S]*?<\/g>/.exec(s)[0];
  assert.match(md, /fill="url\(#chart-m1-hatch\)"/);
  assert.ok(md.includes('<title>MD: not subject to the reduction</title>'));
  assert.ok(!md.includes('data-value'));
  assert.ok(s.includes('>Not subject to the reduction</text>'), 'the hatch has a legend label, in sentence case');
  const { CA, ...missing } = STATES;
  assert.throws(() => tileMap({ ...MAP, states: missing }), /CA/);
  assert.throws(() => tileMap({ ...MAP, states: { ...STATES, ZZ: { value: 1, label: 'x' } } }), /ZZ/);
  assert.throws(() => tileMap({ ...MAP, states: { ...STATES, CA: { value: null, label: 'x' } } }), /CA/);
});

test('tileMap draws nothing-to-show as an empty dashed tile, apart from the hatch, each with its own legend swatch', () => {
  const s = String(tileMap({ ...MAP, states: { ...STATES, PR: { empty: true, label: 'none in the file' } } }));
  assert.match(s, /data-state="PR"><title>PR: none in the file<\/title><rect class="chart-tile-empty" x="[\d.]+" y="[\d.]+" width="[\d.]+" height="[\d.]+"\/>/);
  assert.match(s, /<rect class="chart-tile-na" fill="url\(#chart-m1-hatch\)" x="0" y="[\d.]+" width="12" height="12"\/><text[^>]*>Not subject to the reduction<\/text>/);
  assert.match(s, /<rect class="chart-tile-empty" x="0" y="[\d.]+" width="12" height="12"\/><text[^>]*>None in the file<\/text>/);
  assert.throws(() => tileMap({ ...MAP, states: { ...STATES, PR: { empty: true, hatched: true, label: 'x' } } }), /hatched or empty/);
});

test('tileMap: the legend is one stepped bar with each threshold under its edge; showValues prints each valued tile\'s text', () => {
  const s = String(tileMap(MAP));
  const legend = /<g class="chart-legend">([\s\S]*)<\/g>/.exec(s)[1];
  assert.equal(legend.match(/<rect class="chart-tile chart-seq-\d" x="[\d.]+" y="[\d.]+" width="44" height="10"\/>/g).length, 5);
  assert.deepEqual([...legend.matchAll(/class="chart-legend__label" x="([\d.]+)" y="[\d.]+" text-anchor="middle">([^<]+)</g)].map((m) => [m[1], m[2]]),
    [['44', '0.2'], ['88', '0.4'], ['132', '0.6'], ['176', '0.8']]);
  // Its title above it, and the two ends labelled: zero under the left end, legend.high beside the right end.
  assert.match(legend, /<text class="chart-legend__title" x="0" y="[\d.]+" text-anchor="start">Share<\/text>/);
  assert.match(legend, /x="0" y="[\d.]+" text-anchor="start">0<\/text>/);
  assert.match(legend, /x="226" y="[\d.]+" text-anchor="start">1<\/text>/);
  assert.ok(!s.includes('chart-tile__value'), 'no values unless asked');
  const states = { ...STATES, CA: { value: 0.3, label: 'CA label', text: '30.0% <b>' } };
  const shown = String(tileMap({ ...MAP, states, showValues: true }));
  assert.match(shown, /data-state="CA"[\s\S]*?<text class="chart-tile__value[^"]*"[^>]*>30\.0% &lt;b&gt;<\/text>/);
  assert.doesNotMatch(/data-state="MD"[\s\S]*?<\/g>/.exec(shown)[0], /chart-tile__value/, 'a hatched tile prints no value');
});

test('tileMap steps follow the ramp thresholds, and text on a dark step uses the on-mark ink', () => {
  const s = String(tileMap(MAP));
  const step = (st) => new RegExp(`data-state="${st}"[^>]*>[\\s\\S]*?class="chart-tile chart-seq-(\\d)"`).exec(s)[1];
  const code = Object.keys(TILES);
  const at = (v) => code.find((st) => STATES[st].value === v && st !== 'MD');
  assert.equal(step(at(0.25)), '2');
  assert.equal(step(at(0.5)), '3');
  assert.equal(step(at(1)), '5');
});

test('tileMap: a zero share takes the neutral mark, never a ramp step, keyed in the legend; few cases get a dashed inner outline', () => {
  const s = String(tileMap(MAP));
  const zero = Object.keys(TILES).find((st) => STATES[st].value === 0);
  const tile = new RegExp(`data-state="${zero}"[^>]*>[\\s\\S]*?</g>`).exec(s)[0];
  assert.match(tile, /<rect class="chart-tile chart-tile-zero"/);
  assert.doesNotMatch(tile, /chart-seq-/);
  assert.match(s, /<rect class="chart-tile chart-tile-zero" x="0" y="[\d.]+" width="12" height="12"\/><text[^>]*>None cut<\/text>/, 'sentence case');
  assert.throws(() => tileMap({ ...MAP, legend: {} }), /legend\.zero/);
  assert.throws(() => tileMap({ ...MAP, legend: { ...MAP.legend, title: '' } }), /legend\.title/);
  assert.throws(() => tileMap({ ...MAP, legend: { ...MAP.legend, high: undefined } }), /legend\.high/);
  const states = { ...STATES, CA: { value: 0.9, label: 'CA', few: true, text: '4 of 6' } };
  assert.throws(() => tileMap({ ...MAP, states }), /legend\.few/);
  const few = String(tileMap({ ...MAP, states, showValues: true, legend: { ...MAP.legend, few: 'few decisions' } }));
  const ca = /data-state="CA"[\s\S]*?<\/g>/.exec(few)[0];
  assert.match(ca, /<rect class="chart-tile-few chart-tile-few--on"/, 'on a dark step the outline takes the on-mark ink');
  assert.ok(ca.includes('>4 of 6</text>'));
  assert.match(few, />Few decisions<\/text>/);
});

test('tile codes are centered by charts.css, not an attribute on each of the 52 tiles', () => {
  assert.doesNotMatch(String(tileMap(MAP)), /class="chart-tile__code[^"]*"[^>]*text-anchor/);
  const css = readFileSync(new URL('../styles/charts.css', import.meta.url), 'utf8');
  assert.match(css, /\.chart-tile__code \{[^}]*text-anchor: middle;/);
});

test('ramp marks CMS\'s line and this hospital where the what-if ramp would, and clamps a far hypothetical with an arrow', () => {
  const s = String(ramp(RAMP));
  assert.match(s, /class="chart-line"/);
  assert.match(s, /class="chart-this"/);
  assert.ok(!s.includes('chart-hyp'));
  const far = String(ramp({ ...RAMP, hypothetical: 5, labels: { ...RAMP.labels, hypothetical: 'Hypothetical' } }));
  assert.match(far, /class="chart-hyp"/);
  assert.ok(far.includes('>▶</text>'));
});

test('figure: Figure N. and the takeaway, the SVG as an image named by alt, the source, and a Show table toggle', () => {
  const s = String(figure(FIG));
  assert.match(s, /^<figure class="fig" id="figure-1" data-figure>/);
  assert.match(s, /<figcaption class="fig__cap" id="figure-1-cap"><span class="fig__n">Figure 1\.<\/span> Measure C adds the most\.<\/figcaption>/);
  assert.match(s, /<table class="gb" aria-labelledby="figure-1-cap" data-sorted-up="Sorted by \{column\}, ascending" data-sorted-down="Sorted by \{column\}, descending">/, 'the table is named by the caption and carries its sort words');
  assert.match(s, /<svg role="img" aria-label="Three bars\." class="chart chart--bars"/);
  assert.ok(s.includes('<p class="source fig__source">Synthetic source.</p>'));
  assert.match(s, /<details class="fig__table"><summary>Show table<\/summary>/);
  assert.ok(s.includes('<button type="button" class="fig__btn" data-figure-csv="figure-1.csv" hidden>Download CSV</button>'));
  assert.ok(!s.includes('fig__claim'), 'official values carry no claim level');
});

test('figure: the table marks numeric columns and keeps the raw value beside the display text (true minus)', () => {
  const s = String(figure(FIG));
  assert.ok(s.includes('<th scope="col">Measure</th><th scope="col" data-numeric>Part</th>'));
  assert.ok(s.includes('<td class="num" data-value="-0.125">−0.125</td>'));
  assert.ok(s.includes('<th scope="row">Measure B</th>'));
});

test('figure: a numeric cell with no raw value keeps no data-value, so the browser falls back to its text', () => {
  const rows = [...TABLE.rows, ['Measure D', { text: 'Not Available', value: null }], ['Measure E', { text: 'N/A' }]];
  const s = String(figure({ ...FIG, table: { ...TABLE, rows } }));
  assert.ok(s.includes('<td class="num">Not Available</td>'));
  assert.ok(s.includes('<td class="num">N/A</td>'));
  assert.ok(!s.includes('data-value="null"') && !s.includes('data-value=""'));
});

test('figure: a claim level other than official leads the source line, as words; an unknown one throws', () => {
  for (const [level, text] of [['recomputed', 'This site recomputes'], ['estimate', 'Estimate'], ['hypothetical', 'Hypothetical']]) {
    const s = String(figure({ ...FIG, claimLevel: level }));
    assert.ok(s.includes(`<p class="source fig__source"><span class="fig__claim">${text}</span> · Synthetic source.</p>`), level);
    assert.ok(!s.includes('class="pill"'), `${level}: not a badge`);
  }
  assert.throws(() => figure({ ...FIG, claimLevel: 'guess' }), /claimLevel/);
});

test('figure: an optional note sits under the chart, as text; a blank or non-text note throws', () => {
  const s = String(figure({ ...FIG, note: 'Not drawn: <b> & co.' }));
  assert.ok(s.includes('</svg>\n<p class="small muted fig__note">Not drawn: &lt;b&gt; &amp; co.</p>\n'));
  assert.ok(!String(figure(FIG)).includes('fig__note'));
  for (const note of ['', 3, {}]) assert.throws(() => figure({ ...FIG, note }), /note/, String(note));
});

test('figure: an optional key names marks above the chart, as text; a bad key throws', () => {
  const s = String(figure({ ...FIG, key: [{ swatch: 'this', label: 'This <one>' }, { swatch: 'same', label: 'Range' }] }));
  assert.ok(s.includes('</figcaption>\n<ul class="fig__key" role="list"><li><span class="fig__swatch fig__swatch--this" aria-hidden="true"></span>This &lt;one&gt;</li>'));
  assert.ok(s.indexOf('fig__key') < s.indexOf('<svg'), 'the key comes before the chart');
  assert.ok(!String(figure(FIG)).includes('fig__key'));
  for (const key of [[], [{ swatch: 'nope', label: 'x' }], [{ swatch: 'this', label: '' }], 'this']) {
    assert.throws(() => figure({ ...FIG, key }), /key/, JSON.stringify(key));
  }
});

test('figure: an optional wide variant rides beside the phone one, both named by alt, both checked against the table', () => {
  const wide = contribBars({ ...BARS, width: 560 });
  const s = String(figure({ ...FIG, svgWide: wide }));
  assert.equal(s.match(/<svg role="img" aria-label="Three bars\." data-fit="(narrow|wide)"/g).length, 2);
  assert.ok(s.indexOf('data-fit="narrow"') < s.indexOf('data-fit="wide"'));
  assert.ok(!String(figure(FIG)).includes('data-fit'), 'one chart, no variants');
  assert.throws(() => figure({ ...FIG, svgWide: 'x' }), /svgWide/);
  const extra = new Safe('<svg class="chart"><g data-mark data-value="9"></g></svg>');
  assert.throws(() => figure({ ...FIG, svgWide: extra }), /not in the table/);
});

test('figure: a chart that is not a kit SVG frames as given, in place of svg, with no alt or plotted-value check', () => {
  const chart = new Safe('<div class="live">bars</div>');
  const s = String(figure({ ...FIG, svg: undefined, alt: undefined, chart }));
  assert.ok(s.includes('</figcaption>\n<div class="live">bars</div>'));
  assert.ok(!s.includes('role="img"'));
  assert.ok(s.includes('<details class="fig__table">'), 'still a table');
  assert.throws(() => figure({ ...FIG, chart }), /in place of svg/);
  assert.throws(() => figure({ ...FIG, svg: undefined, chart: '<div>' }), /Safe/);
});

test('figure: every plotted value must be in the table, or the figure refuses to build', () => {
  for (const svg of [contribBars(BARS), ruler(RULER), ramp(RAMP), histogram(HIST), tileMap(MAP)]) {
    const values = [...String(svg).matchAll(/data-value="([^"]+)"/g)].flatMap((m) => m[1].split(' '));
    assert.ok(values.length > 0);
    const table = { columns: [{ name: 'Value', numeric: true }], rows: values.map((v) => [v]) };
    assert.doesNotThrow(() => figure({ ...FIG, svg, table }));
    const without = table.rows.filter(([v]) => Number(v) !== Number(values[0]));
    assert.throws(() => figure({ ...FIG, svg, table: { ...table, rows: without } }), /not in the table/);
  }
  // CMS's text with its trailing zero matches the plotted number.
  assert.doesNotThrow(() => figure({ ...FIG, table: { ...TABLE, rows: [['A', '0.2500'], ['B', '-0.1250'], ['C', '0.50']] } }));
  assert.throws(() => figure({ ...FIG, table: { ...TABLE, rows: [] } }), /table/);
});

test('figure: a blank or non-numeric cell never vouches for a plotted value, and a plotted value must be finite', () => {
  const plot = (values) => new Safe(`<svg class="chart"><g data-mark data-value="${values}"></g></svg>`);
  const cols = [{ name: 'Value', numeric: true }];
  const build = (svg, rows) => () => figure({ ...FIG, svg, table: { columns: cols, rows } });
  // Number('') and Number(' ') are 0: a blank cell must not stand in for a plotted 0.
  assert.throws(build(plot('0'), [[{ text: '—', value: '' }]]), /not in the table/);
  assert.throws(build(plot('0'), [[{ text: '—', value: ' ' }]]), /not in the table/);
  assert.doesNotThrow(build(plot('0'), [['0.0000']]));
  // NaN is not a value: neither a NaN cell nor a NaN plotted value passes.
  assert.throws(build(plot('NaN'), [['NaN']]), /not in the table/);
  assert.throws(build(plot('abc'), [['abc']]), /not in the table/);
  assert.throws(build(plot('Infinity'), [['Infinity']]), /not in the table/);
  assert.throws(build(plot(''), [['0']]), /not in the table/);
});

test('figure: hostile takeaway, alt, source and cells render as text', () => {
  const evil = '"><script>x</script>';
  const s = String(figure({ ...FIG, takeaway: evil, alt: evil, source: evil, table: { ...TABLE, rows: [[evil, '0.25'], ['B', '-0.125'], ['C', '0.5']] } }));
  assert.ok(!s.includes('<script>'));
  assert.equal(s.match(/&quot;&gt;&lt;script&gt;/g).length, 4);
});

test('figure refuses a missing number, takeaway, alt, source or SVG, and a bad CSV name', () => {
  assert.throws(() => figure({ ...FIG, n: 0 }), /n/);
  assert.throws(() => figure({ ...FIG, takeaway: '' }), /takeaway/);
  assert.throws(() => figure({ ...FIG, alt: '' }), /alt/);
  assert.throws(() => figure({ ...FIG, source: '' }), /source/);
  assert.throws(() => figure({ ...FIG, csvName: '../x' }), /csvName/);
  assert.throws(() => figure({ ...FIG, svg: '<svg>' }), /svg/);
});

test('the citation block escapes its text and hides its Copy button until the cite script shows it', () => {
  const block = citation({ heading: 'Cite', text: 'A & B', button: 'Copy', copied: 'Copied', failed: 'Not copied' });
  assert.ok(String(block).includes('<p class="cite__text" data-cite-text>A &amp; B</p>'));
  assert.ok(String(block).includes('data-cite-copy hidden>Copy</button>'));
});

// A stand-in for a rendered table: just what tableCsv and compareRows read.
const cell = (text, value) => ({ textContent: text, getAttribute: (k) => (k === 'data-value' ? value ?? null : null), hasAttribute: (k) => k === 'data-numeric' && value === 'numeric' });
const row = (...cells) => ({ cells });
function fakeTable(head, body) {
  return { tHead: { rows: [row(...head)] }, tBodies: [{ rows: body }] };
}

test('the browser CSV comes from the table: column names, raw values over display text, and the formula guard', () => {
  const table = fakeTable([cell('Name'), cell('Score', 'numeric')], [
    row(cell('=Hospital'), cell('−0.2580', '-0.2580')),
    row(cell('Plain, "quoted"'), cell('N/A')),
  ]);
  const text = tableCsv(table);
  assert.equal(text.split('\r\n')[0], 'Name,Score');
  assert.deepEqual(parseCsv(text), [{ Name: "'=Hospital", Score: '-0.2580' }, { Name: 'Plain, "quoted"', Score: 'N/A' }]);
});

test('column sort: numbers by value with non-numbers last either way; text by locale; ties keep their order', () => {
  const rows = [['b', '2'], ['a', '-1'], ['c', 'N/A'], ['a2', '10'], ['d', '2']].map(([t, v]) => row(cell(t), cell(v, v)));
  const names = (list) => list.map((r) => r.cells[0].textContent);
  assert.deepEqual(names([...rows].sort(compareRows(1, true, 1))), ['a', 'b', 'd', 'a2', 'c']);
  assert.deepEqual(names([...rows].sort(compareRows(1, true, -1))), ['a2', 'b', 'd', 'a', 'c']);
  assert.deepEqual(names([...rows].sort(compareRows(0, false, 1))), ['a', 'a2', 'b', 'c', 'd']);
});

test('a scroll box is a region while its table overflows, and fades while more lies to the right', () => {
  const box = (scrollWidth, clientWidth, scrollLeft) => scrollState({ scrollWidth, clientWidth, scrollLeft });
  assert.deepEqual(box(300, 264, 0), { region: true, more: true });
  assert.deepEqual(box(300, 264, 36), { region: true, more: false });
  assert.deepEqual(box(264.5, 264, 0), { region: false, more: false });
});

test('the figure script, which every figure page loads, imports neither render/ nor the copy: its words are on the page', () => {
  const src = readFileSync(new URL('../client/figure.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /from '\.\.\/(render\/|copy\.js)/);
});

// Inline snapshots: the exact markup for the fixed synthetic inputs above. A change here is a visible change to every
// figure; look at it in the browser before updating a snapshot.
const SNAPSHOTS = {
  axis: `<g class="chart-axis"><line class="chart-axis__line" x1="0" x2="100" y1="0" y2="0"/><line class="chart-axis__tick" x1="0" x2="0" y1="0" y2="4"/><text class="chart-axis__label" x="0" y="16" text-anchor="middle">0.0</text><line class="chart-axis__tick" x1="50" x2="50" y1="0" y2="4"/><text class="chart-axis__label" x="50" y="16" text-anchor="middle">0.5</text><line class="chart-axis__tick" x1="100" x2="100" y1="0" y2="4"/><text class="chart-axis__label" x="100" y="16" text-anchor="middle">1.0</text></g>`,
  axisLeft: `<g class="chart-axis"><line class="chart-axis__line" x1="0" x2="0" y1="50" y2="0"/><line class="chart-grid" x1="0" x2="80" y1="50" y2="50"/><line class="chart-axis__tick" x1="-4" x2="0" y1="50" y2="50"/><text class="chart-axis__label" x="-7" y="50" dy="0.32em" text-anchor="end">0</text><line class="chart-grid" x1="0" x2="80" y1="0" y2="0"/><line class="chart-axis__tick" x1="-4" x2="0" y1="0" y2="0"/><text class="chart-axis__label" x="-7" y="0" dy="0.32em" text-anchor="end">10</text></g>`,
  contribBars: `<svg class="chart chart--bars" viewBox="0 0 300 92" width="100%" focusable="false" style="--vb: 300"><defs><pattern id="chart-c1-hatch" class="chart-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><rect width="1.5" height="6" fill="currentColor"/></pattern></defs>
<g class="chart-mark" data-mark data-row="a" data-value="0.25"><title>Measure A: 0.25</title><rect class="chart-hit" x="0" y="4" width="300" height="28"/><text class="chart-label" x="0" y="22" text-anchor="start">Measure A</text><path class="chart-bar" d="M174 10H201A4 4 0 0 1 205 14V22A4 4 0 0 1 201 26H174Z"/><text class="chart-value" x="300" y="22" text-anchor="end">0.25</text></g>
<g class="chart-mark" data-mark data-row="b" data-value="-0.125"><title>Measure B: −0.125</title><rect class="chart-hit" x="0" y="32" width="300" height="28"/><text class="chart-label" x="0" y="50" text-anchor="start">Measure B</text><path class="chart-bar" d="M174 38H162.5A4 4 0 0 0 158.5 42V50A4 4 0 0 0 162.5 54H174Z"/><text class="chart-value" x="300" y="50" text-anchor="end">−0.125</text></g>
<g class="chart-mark" data-mark data-row="c" data-value="0.5"><title>Measure C &lt;&amp;&gt;: 0.5</title><rect class="chart-hit" x="0" y="60" width="300" height="28"/><text class="chart-label" x="0" y="78" text-anchor="start">Measure C &lt;&amp;&gt;</text><path class="chart-bar-na" fill="url(#chart-c1-hatch)" d="M174 66H232A4 4 0 0 1 236 70V78A4 4 0 0 1 232 82H174Z"/><text class="chart-value" x="300" y="78" text-anchor="end">0.5</text></g>
<line class="chart-zero" x1="174" x2="174" y1="0" y2="92"/></svg>`,
  ramp: `<svg class="chart chart--ramp" viewBox="0 0 300 91" width="100%" focusable="false" style="--vb: 300"><rect class="chart-zone" x="150" y="14" width="135" height="26"/>
<g transform="translate(0 40)"><g class="chart-axis"><line class="chart-axis__line" x1="15" x2="285" y1="0" y2="0"/><line class="chart-axis__tick" x1="15" x2="15" y1="0" y2="4"/><text class="chart-axis__label" x="15" y="14" text-anchor="middle">−1.0</text><line class="chart-axis__tick" x1="82.5" x2="82.5" y1="0" y2="4"/><text class="chart-axis__label" x="82.5" y="14" text-anchor="middle">−0.5</text><line class="chart-axis__tick" x1="150" x2="150" y1="0" y2="4"/><text class="chart-axis__label" x="150" y="14" text-anchor="middle">0.0</text><line class="chart-axis__tick" x1="217.5" x2="217.5" y1="0" y2="4"/><text class="chart-axis__label" x="217.5" y="14" text-anchor="middle">0.5</text><line class="chart-axis__tick" x1="285" x2="285" y1="0" y2="4"/><text class="chart-axis__label" x="285" y="14" text-anchor="middle">1.0</text></g></g>
<g class="chart-mark" data-mark data-value="-0.05 0.05"><title>CMS&#39;s line (−0.05, 0.05)</title><rect class="chart-hit" x="144" y="4" width="12" height="44"/><line class="chart-line" x1="150" x2="150" y1="12" y2="44"/></g>
<text class="chart-label" x="150" y="10" text-anchor="middle">CMS&#39;s line</text>
<g class="chart-mark" data-mark data-value="0.3"><title>This hospital: 0.3</title><rect class="chart-hit" x="181.5" y="55" width="18" height="18"/><path class="chart-this" d="M190.5 59l6 11h-12z"/></g>
<text class="chart-label" x="190.5" y="85" text-anchor="middle">This hospital</text></svg>`,
  histogram: `<svg class="chart chart--histogram" viewBox="0 0 300 200" width="100%" focusable="false" style="--vb: 300"><g transform="translate(36 0)"><g class="chart-axis"><line class="chart-axis__line" x1="0" x2="0" y1="174" y2="30"/><line class="chart-grid" x1="0" x2="252" y1="174" y2="174"/><line class="chart-axis__tick" x1="-4" x2="0" y1="174" y2="174"/><text class="chart-axis__label" x="-7" y="174" dy="0.32em" text-anchor="end">0</text><line class="chart-grid" x1="0" x2="252" y1="126" y2="126"/><line class="chart-axis__tick" x1="-4" x2="0" y1="126" y2="126"/><text class="chart-axis__label" x="-7" y="126" dy="0.32em" text-anchor="end">1</text><line class="chart-grid" x1="0" x2="252" y1="78" y2="78"/><line class="chart-axis__tick" x1="-4" x2="0" y1="78" y2="78"/><text class="chart-axis__label" x="-7" y="78" dy="0.32em" text-anchor="end">2</text><line class="chart-grid" x1="0" x2="252" y1="30" y2="30"/><line class="chart-axis__tick" x1="-4" x2="0" y1="30" y2="30"/><text class="chart-axis__label" x="-7" y="30" dy="0.32em" text-anchor="end">3</text></g></g>
<g class="chart-mark" data-mark data-value="2"><title>−0.95 – −0.45: 2</title><rect class="chart-hit" x="36" y="30" width="63" height="144"/><path class="chart-col" d="M55.5 174V82A4 4 0 0 1 59.5 78H75.5A4 4 0 0 1 79.5 82V174Z"/></g>
<g class="chart-mark" data-mark data-value="3"><title>−0.45 – 0.05: 3</title><rect class="chart-hit" x="99" y="30" width="63" height="144"/><path class="chart-col" d="M118.5 174V34A4 4 0 0 1 122.5 30H138.5A4 4 0 0 1 142.5 34V174Z"/></g>
<g class="chart-mark" data-mark data-value="2"><title>0.05 – 0.55: 2</title><rect class="chart-hit" x="162" y="30" width="63" height="144"/><path class="chart-col chart-col--pen" d="M181.5 174V82A4 4 0 0 1 185.5 78H201.5A4 4 0 0 1 205.5 82V174Z"/></g>
<g class="chart-mark" data-mark data-value="2"><title>0.55 – 1.05: 2</title><rect class="chart-hit" x="225" y="30" width="63" height="144"/><path class="chart-col chart-col--pen" d="M244.5 174V82A4 4 0 0 1 248.5 78H264.5A4 4 0 0 1 268.5 82V174Z"/></g>
<g transform="translate(0 174)"><g class="chart-axis"><line class="chart-axis__line" x1="36" x2="288" y1="0" y2="0"/><line class="chart-axis__tick" x1="92.7" x2="92.7" y1="0" y2="4"/><text class="chart-axis__label" x="92.7" y="16" text-anchor="middle">−0.5</text><line class="chart-axis__tick" x1="155.7" x2="155.7" y1="0" y2="4"/><text class="chart-axis__label" x="155.7" y="16" text-anchor="middle">0.0</text><line class="chart-axis__tick" x1="218.7" x2="218.7" y1="0" y2="4"/><text class="chart-axis__label" x="218.7" y="16" text-anchor="middle">0.5</text><line class="chart-axis__tick" x1="281.7" x2="281.7" y1="0" y2="4"/><text class="chart-axis__label" x="281.7" y="16" text-anchor="middle">1.0</text></g></g>
<line class="chart-boundary" x1="162" x2="162" y1="18" y2="174"/>
<text class="chart-label" x="162" y="14" text-anchor="middle">CMS&#39;s line</text></svg>`,
  figure: `<figure class="fig" id="figure-1" data-figure>
<figcaption class="fig__cap" id="figure-1-cap"><span class="fig__n">Figure 1.</span> Measure C adds the most.</figcaption>
<svg role="img" aria-label="Three bars." class="chart chart--bars" viewBox="0 0 300 92" width="100%" focusable="false" style="--vb: 300"><defs><pattern id="chart-c1-hatch" class="chart-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><rect width="1.5" height="6" fill="currentColor"/></pattern></defs>
<g class="chart-mark" data-mark data-row="a" data-value="0.25"><title>Measure A: 0.25</title><rect class="chart-hit" x="0" y="4" width="300" height="28"/><text class="chart-label" x="0" y="22" text-anchor="start">Measure A</text><path class="chart-bar" d="M174 10H201A4 4 0 0 1 205 14V22A4 4 0 0 1 201 26H174Z"/><text class="chart-value" x="300" y="22" text-anchor="end">0.25</text></g>
<g class="chart-mark" data-mark data-row="b" data-value="-0.125"><title>Measure B: −0.125</title><rect class="chart-hit" x="0" y="32" width="300" height="28"/><text class="chart-label" x="0" y="50" text-anchor="start">Measure B</text><path class="chart-bar" d="M174 38H162.5A4 4 0 0 0 158.5 42V50A4 4 0 0 0 162.5 54H174Z"/><text class="chart-value" x="300" y="50" text-anchor="end">−0.125</text></g>
<g class="chart-mark" data-mark data-row="c" data-value="0.5"><title>Measure C &lt;&amp;&gt;: 0.5</title><rect class="chart-hit" x="0" y="60" width="300" height="28"/><text class="chart-label" x="0" y="78" text-anchor="start">Measure C &lt;&amp;&gt;</text><path class="chart-bar-na" fill="url(#chart-c1-hatch)" d="M174 66H232A4 4 0 0 1 236 70V78A4 4 0 0 1 232 82H174Z"/><text class="chart-value" x="300" y="78" text-anchor="end">0.5</text></g>
<line class="chart-zero" x1="174" x2="174" y1="0" y2="92"/></svg>
<p class="source fig__source"><span class="fig__claim">Estimate</span> · Synthetic source.</p>
<details class="fig__table"><summary>Show table</summary>
<div class="printout"><div class="printout__scroll"><table class="gb" aria-labelledby="figure-1-cap" data-sorted-up="Sorted by {column}, ascending" data-sorted-down="Sorted by {column}, descending">
<thead><tr><th scope="col">Measure</th><th scope="col" data-numeric>Part</th></tr></thead>
<tbody><tr><th scope="row">Measure A</th><td class="num" data-value="0.25">0.25</td></tr><tr><th scope="row">Measure B</th><td class="num" data-value="-0.125">−0.125</td></tr><tr><th scope="row">Measure C</th><td class="num" data-value="0.5">0.5</td></tr></tbody>
</table></div></div>
<p class="fig__actions"><button type="button" class="fig__btn" data-figure-csv="figure-1.csv" hidden>Download CSV</button></p>
</details>
</figure>`,
  tileMapEnds: `<svg class="chart chart--tile-map" viewBox="0 0 300 318" width="100%" focusable="false" style="--vb: 300"><defs><pattern id="chart-m1-hatch" class="chart-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><rect width="1.5" height="6" fill="currentColor"/></pattern></defs>
<g class="chart-mark" data-mark data-state="AK" data-value="0"><title>AK: AK label</title><rect class="chart-tile chart-tile-zero" x="0" y="0" width="25.27" height="25.27" rx="2"/><text class="chart-tile__code" x="12.64" y="16.64">AK</text></g>
<g class="chart-mark" data-mark data-state="ME" data-value="0.25"><title>ME: ME label</title><rect class="chart-tile chart-seq-2" x="272.73" y="0" width="25.27" height="25.27" rx="2"/><text class="chart-tile__code" x="285.36" y="16.64">ME</text></g>
<g class="chart-legend"><text class="chart-legend__title" x="0" y="236.18" text-anchor="start">Share</text><rect class="chart-tile chart-seq-1" x="0" y="244.18" width="44" height="10"/><rect class="chart-tile chart-seq-2" x="44" y="244.18" width="44" height="10"/><rect class="chart-tile chart-seq-3" x="88" y="244.18" width="44" height="10"/><rect class="chart-tile chart-seq-4" x="132" y="244.18" width="44" height="10"/><rect class="chart-tile chart-seq-5" x="176" y="244.18" width="44" height="10"/><text class="chart-legend__label" x="44" y="266.18" text-anchor="middle">0.2</text><text class="chart-legend__label" x="88" y="266.18" text-anchor="middle">0.4</text><text class="chart-legend__label" x="132" y="266.18" text-anchor="middle">0.6</text><text class="chart-legend__label" x="176" y="266.18" text-anchor="middle">0.8</text><text class="chart-legend__label" x="0" y="266.18" text-anchor="start">0</text><text class="chart-legend__label" x="226" y="253.18" text-anchor="start">1</text><rect class="chart-tile chart-tile-zero" x="0" y="278.18" width="12" height="12"/><text class="chart-legend__label" x="18" y="288.18" text-anchor="start">None cut</text><rect class="chart-tile-na" fill="url(#chart-m1-hatch)" x="0" y="298.18" width="12" height="12"/><text class="chart-legend__label" x="18" y="308.18" text-anchor="start">Not subject to the reduction</text></g></svg>`,
};

test('each chart part matches its inline snapshot', () => {
  assert.equal(String(axis({ scale: scaleLinear().domain([0, 1]).range([0, 100]), orient: 'bottom', ticks: 2 })), SNAPSHOTS.axis, 'axis');
  assert.equal(String(axis({ scale: scaleLinear().domain([0, 10]).range([50, 0]), orient: 'left', ticks: [0, 10], grid: 80 })), SNAPSHOTS.axisLeft, 'axisLeft');
  assert.equal(String(contribBars(BARS)), SNAPSHOTS.contribBars, 'contribBars');
  assert.equal(String(ramp(RAMP)), SNAPSHOTS.ramp, 'ramp');
  assert.equal(String(histogram(HIST)), SNAPSHOTS.histogram, 'histogram');
  assert.equal(String(figure({ ...FIG, claimLevel: 'estimate' })), SNAPSHOTS.figure, 'figure');
  // The tile map's 52 tiles are alike: its snapshot holds the frame, the first two tiles and the legend.
  const lines = String(tileMap(MAP)).split('\n');
  assert.equal(lines.length, Object.keys(TILES).length + 2);
  assert.equal([...lines.slice(0, 3), lines.at(-1)].join('\n'), SNAPSHOTS.tileMapEnds, 'tileMap');
});

test('figure: a table cell may carry data-* hooks for a script that updates it; a bad name throws', () => {
  const table = { columns: [{ name: 'M' }, { name: 'Part', numeric: true }], rows: [['A', { text: 'same', value: '0.25', data: { part: 'a', same: '' } }], ['B', '0.5'], ['C', '-0.125']] };
  const s = String(figure({ ...FIG, table }));
  assert.ok(s.includes('<td class="num" data-value="0.25" data-part="a" data-same="">same</td>'));
  assert.throws(() => figure({ ...FIG, table: { ...table, rows: [['A', { text: 'x', value: '0.25', data: { 'Bad name': 1 } }], ...table.rows.slice(1)] } }), /data attribute/);
  assert.throws(() => figure({ ...FIG, table: { ...table, rows: [['A', { text: 'x', value: '0.25', data: { value: '1' } }], ...table.rows.slice(1)] } }), /data attribute/);
});

test('scoreRule: the average mark stands where the sorted scores cross zero, named on its right; none unasked or with no crossing', () => {
  const labels = { low: 'Lowest', high: 'Highest', line: 'Line', cut: 'Cut' };
  const scores = [-1, -0.5, -0.1, 0, 0.4, 1, 2, 3];
  const svg = String(scoreRule({ scores, cut: 2, labels: { ...labels, average: 'Average' }, width: 800 }));
  // Eight slots of 100: the crossing is at rank 3's left edge.
  assert.match(svg, /<line class="chart-rule__avg" x1="300" x2="300" [^>]*\/>\n<text class="chart-cap" x="305"[^>]*>Average<\/text>/);
  assert.doesNotMatch(String(scoreRule({ scores, cut: 2, labels, width: 800 })), /chart-rule__avg/);
  assert.doesNotMatch(String(scoreRule({ scores: [0.1, 0.2], cut: 1, labels: { ...labels, average: 'Average' }, width: 800 })), /chart-rule__avg/, 'all above zero');
  assert.doesNotMatch(String(scoreRule({ scores: [-0.2, -0.1], cut: 0, labels: { ...labels, average: 'Average' }, width: 800 })), /chart-rule__avg/, 'all below zero');
});

test('scoreRule: a cut count too long for the room right of the line wraps there, and the rule moves down a line for it', () => {
  const labels = { low: 'Lowest', high: 'Highest', line: 'Line' };
  const scores = [-1, -0.5, -0.1, 0, 0.4, 1, 2, 3];
  const draw = (cut) => String(scoreRule({ scores, cut: 2, labels: { ...labels, cut }, width: 300 }));
  const pens = (svg) => [...svg.matchAll(/<text class="chart-cap chart-cap--pen" x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g)].map((m) => [Number(m[1]), Number(m[2]), m[3]]);
  const bar = (svg) => Number(/<rect class="chart-rule__bar" x="0" y="([\d.]+)"/.exec(svg)[1]);
  const height = (svg) => Number(/viewBox="0 0 \d+ ([\d.]+)"/.exec(svg)[1]);
  // Six slots of 50 left of the line at 225: 69 units of room.
  const short = draw('Two cut');
  assert.deepEqual(pens(short).map(([, , t]) => t), ['Two cut']);
  const long = draw('Two of nine hundred here');
  const lines = pens(long);
  assert.deepEqual(lines.map(([, , t]) => t).join(' '), 'Two of nine hundred here', 'every word, in order');
  assert.ok(lines.length > 1, 'wrapped');
  for (const [x, , t] of lines) assert.ok(x + capsWidth(t) <= 300, `"${t}" fits`);
  assert.deepEqual(lines.map(([, y]) => y), lines.map((_, i) => lines[0][1] + i * 12), 'a line apart');
  assert.equal(bar(long) - bar(short), (lines.length - 1) * 12, 'the rule moves down a line for each line past the first');
  assert.equal(height(long) - height(short), (lines.length - 1) * 12);
});

// Every shared stylesheet, the hub's and each site's own, read from their folders so a new sheet is checked too.
const STYLESHEETS = (() => {
  const shared = new URL('../styles/', import.meta.url);
  const sites = new URL('../../sites/', import.meta.url);
  return [
    ...readdirSync(shared).filter((f) => f.endsWith('.css')).map((f) => new URL(f, shared)),
    new URL('../../hub/styles.css', import.meta.url),
    ...readdirSync(sites).map((s) => new URL(`${s}/web/styles.css`, sites)).filter((u) => existsSync(u)),
  ];
})();
const sheetName = (file) => file.pathname.split('/').slice(-2).join('/');

test('every "safe" alignment in the stylesheets has the plain one just before it, for a browser that does not know safe', () => {
  let seen = 0;
  for (const file of STYLESHEETS) {
    const css = readFileSync(file, 'utf8');
    for (const m of css.matchAll(/([\w-]+):\s*safe\s+([\w-]+)\s*;/g)) {
      seen += 1;
      const before = css.slice(0, m.index).trimEnd();
      assert.ok(before.endsWith(`${m[1]}: ${m[2]};`), `${sheetName(file)}: "${m[0]}" has no "${m[1]}: ${m[2]};" before it`);
    }
  }
  assert.ok(seen > 0, 'the stylesheets hold a safe alignment to check');
});

test('every generated content with alternative text ("x" / "") has the plain "x" just before it, for a browser that does not know the alt-text form', () => {
  // A browser without CSS's alternative text for content drops the whole declaration, and the mark with it.
  let seen = 0;
  for (const file of STYLESHEETS) {
    const css = readFileSync(file, 'utf8');
    for (const m of css.matchAll(/content:\s*("(?:[^"\\]|\\.)*")\s*\/\s*"(?:[^"\\]|\\.)*"\s*;/g)) {
      seen += 1;
      const before = css.slice(0, m.index).trimEnd();
      assert.ok(before.endsWith(`content: ${m[1]};`), `${sheetName(file)}: "${m[0]}" has no "content: ${m[1]};" before it`);
    }
  }
  assert.ok(seen > 0, 'the stylesheets hold a content with alternative text to check');
});

test('scoreRule: with no hospital past the line, the cut caption stays on one line and the rule keeps its place', () => {
  const scores = [-0.2, -0.1, 0.1, 0.3];
  const labels = { cut: 'none cut here at all', kept: 'not cut' };
  const none = String(scoreRule({ scores, cut: 0, labels, width: 300 }));
  const some = String(scoreRule({ scores, cut: 1, labels: { ...labels, cut: 'one' }, width: 300 }));
  const height = (svg) => /viewBox="0 0 \d+(?:\.\d+)? (\d+(?:\.\d+)?)"/.exec(svg)?.[1];
  assert.ok(height(none));
  assert.equal(height(none), height(some), 'no extra lines for a caption with no room to wrap into');
});

// ---------- the slide rule's readings ----------

// A synthetic line: a caption at the left end and a word over the average, as slideRule lays them out (top 34).
const LINE = { top: 34, words: [[4, 42], [80, 134]] };
const READ_W = (s) => textWidth(s, 12, { mono: true });
const span = (cur, x, s) => [cur + x - READ_W(s) / 2, cur + x + READ_W(s) / 2];
const touches = ([a, b], words) => words.some(([c, d]) => b > c && a < d);

test('readPlaces: on a clear stretch both readings sit centered over the hairline, the value on the words\' line', () => {
  assert.deepEqual(readPlaces({ cur: 200, value: '0.559', z: '−0.11', width: 300, ...LINE }), { x: 0, y: 22, zx: 0 });
});

test('readPlaces: at the drawing\'s ends both readings move in, so neither runs past it', () => {
  for (const cur of [10, 290]) {
    const got = readPlaces({ cur, value: '0.559', z: '−1.41', width: 300, top: 34, words: [] });
    for (const [x, s] of [[got.x, '0.559'], [got.zx, '−1.41']]) {
      const [a, b] = span(cur, x, s);
      assert.ok(a >= 0 && b <= 300 && x !== 0, `${s} at ${cur}: ${a} to ${b}`);
    }
  }
});

test('readPlaces: a value reading that would touch the average\'s word sits beside it, on the hairline\'s side, when there is room', () => {
  const wide = { top: 34, words: [[4, 42], [170, 224]], width: 640 };
  const left = readPlaces({ cur: 183, value: '0.559', z: '−0.11', ...wide });
  const [a, b] = span(183, left.x, '0.559');
  assert.equal(left.y, 22, 'on the words\' line');
  assert.ok(b <= 170 && b > 160 && a > 42, `left of the word, close to it: ${a} to ${b}`);
  const right = readPlaces({ cur: 210, value: '0.559', z: '−0.11', ...wide });
  const [c] = span(210, right.x, '0.559');
  assert.ok(right.y === 22 && c >= 224 && c < 234, `the hairline right of the word's middle: right of it, ${c}`);
  assert.equal(readPlaces({ cur: 197, value: '0.559', z: '0', ...wide }).x > 0, true, 'on the middle: the right');
});

test('readPlaces: with no room beside the word (a phone\'s caption on the other side), the value reading rises a line, over the hairline', () => {
  const got = readPlaces({ cur: 90, value: '0.559', z: '−0.11', width: 300, ...LINE });
  assert.deepEqual(got, { x: 0, y: 12, zx: 0 });
  const end = readPlaces({ cur: 10, value: '0.000', z: '−1.41', width: 300, ...LINE });
  assert.equal(end.y, 12, 'at the left end, on the caption: up');
  assert.ok(span(10, end.x, '0.000')[0] >= 0, 'and inside the drawing');
});

test('readPlaces, the whole way along: the value reading on the words\' line never touches a word, and neither reading leaves the drawing', () => {
  const seen = new Set();
  for (const [width, words] of [[300, LINE.words], [640, [[4, 42], [170, 224]]], [300, [[4, 42], [240, 294]]]]) {
    for (let cur = 10; cur <= width - 10; cur += 0.5) {
      const got = readPlaces({ cur, value: '0.5590', z: '−1.41', width, top: 34, words });
      seen.add(got.y === 12 ? 'up' : Math.abs(got.x) > 0.01 && cur > 30 && cur < width - 30 ? 'beside' : 'over');
      const v = span(cur, got.x, '0.5590');
      assert.ok(v[0] >= 0 && v[1] <= width, `${width}: the value at ${cur}`);
      const z = span(cur, got.zx, '−1.41');
      assert.ok(z[0] >= 0 && z[1] <= width, `${width}: the z-score at ${cur}`);
      if (got.y === 22) assert.ok(!touches([v[0] - 4, v[1] + 4], words), `${width}: at ${cur} the value is clear of the words (${v})`);
      else assert.ok(Math.abs(got.x - (Math.min(width - READ_W('0.5590') / 2, Math.max(READ_W('0.5590') / 2, cur)) - cur)) < 0.01, `${width}: at ${cur}, up a line, centered (inside the drawing)`);
    }
  }
  assert.deepEqual([...seen].sort(), ['beside', 'over', 'up'], 'the sweep meets each place');
});

test('slideRule: the cursor carries its line, and the readings stand where readPlaces puts them for the cursor\'s value', () => {
  const p = { floor: 0, cap: 1.6, mean: 0.6, sd: 0.43 };
  const draw = (value, width) => String(slideRule({ p, domain: [0, 2], value, labels: { value: 'Value', z: 'z-score', mean: 'average' }, format: (v) => v.toFixed(3), zFormat: (z) => z.toFixed(2), width, valueTicks: [0, 0.5, 1, 1.5, 2], zTicks: [-1, 0, 1, 2] }));
  for (const width of [300, 640]) {
    for (const value of [0, 0.55, 0.6, 0.65, 2]) {
      const svg = draw(value, width);
      const cursor = /<g class="chart-slide__cursor" data-cursor data-line="([^"]*)" transform="translate\(([\d.]+) 0\)">/.exec(svg);
      const line = JSON.parse(cursor[1].replaceAll('&quot;', '"'));
      const cur = Number(cursor[2]);
      const read = /<text class="chart-slide__read" x="([^"]*)" y="([^"]*)"[^>]*data-read="value">([^<]*)</.exec(svg);
      const z = /<text class="chart-slide__read chart-slide__read--z" x="([^"]*)"[^>]*data-read="z">([^<]*)</.exec(svg);
      const want = readPlaces({ cur, value: read[3], z: z[2], width, ...line });
      assert.deepEqual({ x: Number(read[1]), y: Number(read[2]), zx: Number(z[1]) }, want, `${value} at ${width}`);
      assert.equal(line.top, 34);
      // The line's words are the caption and the average's word: the average's centered on its mark.
      const meanX = Number(/<line class="chart-slide__mean" x1="([\d.]+)"/.exec(svg)[1]);
      assert.equal(line.words.length, 2);
      assert.ok(Math.abs((line.words[1][0] + line.words[1][1]) / 2 - meanX) < 0.01 && line.words[0][0] === 4);
    }
  }
});
