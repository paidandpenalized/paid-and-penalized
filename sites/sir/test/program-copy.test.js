// The program page's words that state a fact about the data: Part 1's "Who reports" callout (the no-payment-effect count
// is the tag's own rule, and the kinds it names are the kinds in that set), Step 2's typical over prediction (the words
// bracket every measure's median), Figure 13 (what it counts, its program year and data years, never this page's data
// year) and the map's size (Figure 8). Rows are picked by property, never by name or CCN.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counter } from '../../../web/charts/figure.js';
import { textOf } from '../../../pipeline/site/html.js';
import { US_STATES } from '../../../engine/js/states.js';
import { count, spelled } from '../../../web/render/format.js';
import { HACRP_NOT_INFECTION, NEW_BASELINE, OLD_BASELINE } from '../web/constants.js';
import { loadAtlas, loadSir } from '../web/data.js';
import { countsPart } from '../web/figures/counts.js';
import { moneyPart } from '../web/figures/money.js';
import { statesPart } from '../web/figures/states.js';
import { programView } from '../web/view.js';
import { programNames } from '../web/words.js';

const file = loadSir();
const atlas = loadAtlas();
const view = programView(file, { atlas });
const STATE_CODES = new Set(US_STATES.map(([code]) => code));

test('Part 1\'s "Who reports": its count is the "No payment effect" tag\'s own rule, and names who they are', () => {
  const tagged = view.hospitals.filter((h) => !h.maryland && programNames(h).length === 0);
  assert.equal(view.totals.noEffect, tagged.length, 'the callout counts what the table tags');
  // The callout names critical access, VA, military and territory hospitals: no acute hospital in a state or DC is among them.
  const kinds = new Set(tagged.map((h) => (h.kind === 'acute' ? (STATE_CODES.has(h.state) ? 'acute in a state' : 'territory') : h.kind)));
  assert.ok([...kinds].every((k) => ['cah', 'va', 'dod', 'territory'].includes(k)), [...kinds].join(', '));
  const text = textOf(String(countsPart(view, { figure: counter(), hospitalsUrl: null })));
  assert.ok(text.includes(`${count(view.totals.noEffect)} hospitals with a ratio are in neither`), 'the count, in the callout');
  // Maryland's hospitals paid under the state's own system are in neither program too; the words set them aside.
  const neither = view.hospitals.filter((h) => !h.inHacrp && !h.inHvbp);
  assert.equal(neither.length, view.totals.noEffect + view.hospitals.filter((h) => h.maryland).length, 'neither program = no payment effect + Maryland\'s own system');
  assert.ok(text.includes(`Leaving aside the Maryland hospitals paid under the state’s own system, ${count(view.totals.noEffect)} hospitals`), 'Maryland set aside');
  assert.ok(text.includes('critical access, VA, military and territory hospitals'), 'who they are');
  assert.ok(!text.includes('outside both payment programs'), 'the old words are gone');
});

test('the view refuses an acute hospital in a state with no payment program (the callout\'s words would be wrong)', () => {
  const copy = structuredClone(file);
  const row = copy.hospitals.find((h) => h.kind === 'acute' && STATE_CODES.has(h.state) && h.state !== 'MD' && h.hac !== null);
  assert.ok(row, 'an acute hospital in a state that HACRP scores');
  row.hac = null;
  row.vbp = null;
  assert.throws(() => programView(copy, { atlas }), /no payment effect/);
});

test('Step 2: the typical over prediction, in words that bracket every measure\'s median', () => {
  // The words say "between {lo} and {hi}": honest only while the medians sit within one whole-number step.
  const [a, b] = view.excessSpan;
  assert.equal(b - a, 1, `the medians span ${a} to ${b}: reword Step 2 and the deck`);
  const [lo, hi] = [spelled(a), spelled(b)];
  const text = textOf(String(countsPart(view, { figure: counter(), hospitalsUrl: null })));
  assert.ok(text.includes(`Reported minus predicted is the number of extra infections. On every measure, the median hospital above its prediction (the middle one) had between ${lo} and ${hi} extra.`), text.slice(text.indexOf('Reported minus'), text.indexOf('Reported minus') + 200));
  assert.ok(!text.includes('anyone can picture'), 'the old words are gone');
});

test('Figure 13 says what it counts, names FY and its data years and baseline, and never this page\'s data year', () => {
  const html = String(moneyPart(view, { figure: counter(12) }));
  const fig = /<figure class="fig" id="figure-13"[\s\S]*?<\/figure>/.exec(html)[0];
  const text = textOf(fig);
  const { hacrp } = view;
  const psi = hacrp.drivers[HACRP_NOT_INFECTION];
  assert.ok(text.includes(`Of the ${count(hacrp.cut)} hospitals HACRP cut in FY${hacrp.fy}`), 'the cut hospitals and the program year');
  assert.ok(text.includes(`${count(hacrp.cut - psi)}`) && text.includes(`${count(psi)}`), 'infection and PSI 90 counts');
  assert.ok(text.includes(`CY${hacrp.dataYears[0]}`) && text.includes(`CY${hacrp.dataYears[1]}`) && text.includes(`${OLD_BASELINE} baseline`), 'its data years and baseline');
  assert.ok(!text.includes(`CY${view.meta.cy}`), 'no word of this page\'s data year');
  assert.ok(text.includes('Measure that added most to the score') && text.includes('Cut hospitals'), 'the chart\'s label words');
  assert.ok(text.includes(`${NEW_BASELINE} baseline first`), 'when the new baseline first scores HACRP');
  // The table (Figure 13 passes chart:, so figure() doesn't check what it plots): one row per measure, its value the file's.
  const values = [.../<tbody>([\s\S]*?)<\/tbody>/.exec(fig)[1].matchAll(/data-value="([^"]*)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(values.sort((x, y) => x - y), Object.values(hacrp.drivers).sort((x, y) => x - y));
});

test('Part 1\'s "New for" callout: the predicted rate fell further only on measures whose reported rate fell', () => {
  assert.ok(view.further <= view.fell, `${view.further} of ${view.fell}`);
  const copy = structuredClone(file);
  const i = copy.years.findIndex((r) => r.cy === view.meta.cy);
  const prior = copy.years.find((r) => r.cy === view.meta.prior);
  // Make the first measure's reported rate rise: it can no longer count as falling "even more".
  copy.years[i].m[0].rate = prior.m[0].rate * 2;
  const v = programView(copy, { atlas });
  assert.equal(v.fell, view.fell - 1);
  assert.ok(v.further <= v.fell);
});

test('copy fixes from review: forestText hedges, countsIntro doesn\'t call counts new, driversText says measures', () => {
  const states = textOf(String(statesPart(view, { figure: counter(8) })));
  assert.ok(states.includes('so its interval is narrower, often narrow enough to rule out'), 'forestText');
  const counts = textOf(String(countsPart(view, { figure: counter(), hospitalsUrl: null })));
  assert.ok(counts.includes(`CMS publishes each hospital’s infection counts as well as its ratios. This part starts from the CY${view.meta.cy} counts.`), 'countsIntro');
  const money = textOf(String(moneyPart(view, { figure: counter(12) })));
  assert.ok(money.includes('the two surgical-site infection measures counted as one'), 'driversText');
});

test('Figure 8: the wide map is drawn at about 900 px, a quarter shorter than the page-wide one', () => {
  const html = String(statesPart(view, { figure: counter(8) }));
  const vb = [...html.matchAll(/<svg [^>]*data-fit="wide"[^>]*class="chart chart--sir-map" viewBox="0 0 (\d+) (\d+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(vb.length >= 6, 'a wide map per measure');
  for (const [w] of vb) assert.ok(w >= 840 && w <= 900, `width ${w}`);
});
