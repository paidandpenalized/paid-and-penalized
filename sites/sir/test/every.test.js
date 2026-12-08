// The every-hospital table's view state (web/figures/every-view.js) and rows (web/figures/every.js): each filter alone and
// together, the measure's columns, every sort both ways with no row lacking a value above a number, the alphabetical
// opening order, the address's query there and back, and the query's bad values dropped. Synthetic hospitals (invented
// names), and the emitted file's hospitals picked by property.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textOf } from '../../../pipeline/site/html.js';
import { compareText } from '../../../web/client/format.js';
import { MEASURE_IDS } from '../web/constants.js';
import { fill, t } from '../web/copy.js';
import { loadAtlas, loadSir } from '../web/data.js';
import { PAGE_ROWS, everyPart, rowHtml } from '../web/figures/every.js';
import {
  MEASURE_COLS, OPENING, PAY_KEYS, Q_MAX, SORTS, cleanState, cleared, filterItems, isNarrowed, itemOf, payKey, paysOf, queryOf,
  readState, sortItems, sortedBy, statesOf, typesOf, withMeasure,
} from '../web/figures/every-view.js';
import { programView } from '../web/view.js';

// ---------- synthetic hospitals ----------
const entry = (obs, pred, sir, call, fn = []) => ({ obs, pred, sir, lo: null, hi: null, exp: null, call, fn, reasonText: sir === null ? 'not available' : null });
const none = () => entry(null, null, null, null, [5]);
const m6 = (cdiff) => Object.fromEntries(MEASURE_IDS.map((id) => [id, id === 'cdiff' ? cdiff : null]));
let next = 0;
const hosp = (o) => ({
  ccn: String(100000 + (next += 1)), name: `Testing Hospital ${next}`, city: 'Exampleton', state: 'TX', beds: 250, teach: 'none', kind: 'acute',
  inHacrp: true, inHvbp: true, maryland: false, m: m6(entry(5, 4, 1.25, 'same')), ...o,
});
const H = [
  hosp({ name: 'Alder General', state: 'TX', beds: 50, teach: 'major', m: m6(entry(12, 6, 2, 'worse')) }),
  hosp({ name: 'Birch Memorial', state: 'OK', beds: 150, kind: 'cah', inHacrp: false, inHvbp: false, m: m6(entry(0, 1.5, 0, 'same')) }),
  hosp({ name: 'Cedar Regional', state: 'MD', beds: 350, inHacrp: false, inHvbp: false, maryland: true, m: m6(entry(2, 8, 0.25, 'better')) }),
  hosp({ name: 'Dogwood Medical', state: 'TX', beds: 600, teach: 'minor', inHvbp: false, m: m6(none()) }),
  hosp({ name: 'Elm Valley', state: 'TX', beds: null, teach: null, kind: 'va', inHacrp: false, inHvbp: false, m: m6(entry(1, 0.6, null, null, [13])) }),
  hosp({ name: 'Fir Point', state: 'OK', beds: 120, kind: 'dod', inHacrp: false, inHvbp: false, m: m6(null) }),
  hosp({ name: 'Hospital 10', state: 'TX', m: m6(entry(9, 10, 0.9, 'same')) }),
  hosp({ name: 'Hospital 9', state: 'TX', m: m6(entry(30, 20, 1.5, 'worse')) }),
];
const ITEMS = H.map(itemOf);
const ALLOWED = { states: statesOf(H), types: typesOf(H), pays: paysOf(H) };
const names = (items) => items.map((it) => it.h.name);
const view = (o) => cleanState({ ...OPENING, ...o }, ALLOWED);
const shown = (o) => names(filterItems(sortItems(ITEMS, view(o)), view(o)));

test('the opening view is every hospital in name order, numbers in names compared as numbers', () => {
  assert.deepEqual(shown({}), ['Alder General', 'Birch Memorial', 'Cedar Regional', 'Dogwood Medical', 'Elm Valley', 'Fir Point', 'Hospital 9', 'Hospital 10']);
  assert.deepEqual(queryOf(OPENING), [], 'the opening view writes no query');
  assert.equal(isNarrowed(OPENING), false);
});

test('each filter alone keeps exactly the hospitals it names', () => {
  assert.deepEqual(shown({ state: 'OK' }), ['Birch Memorial', 'Fir Point']);
  assert.deepEqual(shown({ size: 'b0' }), ['Alder General']);
  assert.deepEqual(shown({ size: 'b1' }), ['Birch Memorial', 'Fir Point', 'Hospital 9', 'Hospital 10']);
  assert.deepEqual(shown({ size: 'b3' }), ['Dogwood Medical']);
  assert.deepEqual(shown({ teach: 'major' }), ['Alder General']);
  assert.deepEqual(shown({ teach: 'minor' }), ['Dogwood Medical']);
  assert.deepEqual(shown({ type: 'cah' }), ['Birch Memorial']);
  assert.deepEqual(shown({ type: 'va' }), ['Elm Valley']);
  assert.deepEqual(shown({ type: 'dod' }), ['Fir Point']);
  assert.deepEqual(shown({ pay: 'both' }), ['Alder General', 'Hospital 9', 'Hospital 10']);
  assert.deepEqual(shown({ pay: 'hacrp' }), ['Dogwood Medical']);
  assert.deepEqual(shown({ pay: 'md' }), ['Cedar Regional']);
  assert.deepEqual(shown({ pay: 'none' }), ['Birch Memorial', 'Elm Valley', 'Fir Point']);
  assert.deepEqual(shown({ m: 'cdiff', rating: 'worse' }), ['Alder General', 'Hospital 9']);
  assert.deepEqual(shown({ m: 'cdiff', rating: 'better' }), ['Cedar Regional']);
  assert.deepEqual(shown({ m: 'cdiff', rating: 'same' }), ['Birch Memorial', 'Hospital 10']);
  assert.deepEqual(shown({ m: 'cdiff', rating: 'none' }), ['Dogwood Medical', 'Elm Valley', 'Fir Point'], 'no ratio: footnoted, counts without a ratio, or no entry');
  assert.deepEqual(shown({ q: 'cedar' }), ['Cedar Regional']);
  assert.deepEqual(shown({ q: 'oklahoma' }), ['Birch Memorial', 'Fir Point'], 'the text matches a state by its name');
  assert.deepEqual(shown({ q: H[3].ccn }), ['Dogwood Medical'], 'and a hospital by its CCN');
});

test('filters combine: every one must hold', () => {
  assert.deepEqual(shown({ state: 'TX', pay: 'both', m: 'cdiff', rating: 'worse' }), ['Alder General', 'Hospital 9']);
  assert.deepEqual(shown({ state: 'TX', pay: 'both', m: 'cdiff', rating: 'worse', size: 'b1' }), ['Hospital 9']);
  assert.deepEqual(shown({ state: 'OK', type: 'acute' }), []);
  assert.deepEqual(shown({ state: 'TX', q: 'hospital' }), ['Hospital 9', 'Hospital 10']);
  assert.equal(isNarrowed(view({ state: 'TX' })), true);
});

test('the payment groups follow the tag\'s rule, one group for every hospital in the file', () => {
  assert.deepEqual(H.map(payKey), ['both', 'none', 'md', 'hacrp', 'none', 'none', 'both', 'both']);
  assert.equal(payKey({ maryland: false, inHacrp: false, inHvbp: true }), 'hvbp', 'HVBP alone is a group of its own');
  const file = programView(loadSir(), { atlas: loadAtlas() });
  const groups = paysOf(file.hospitals);
  assert.ok(groups.every((k) => PAY_KEYS.includes(k)));
  assert.equal(file.hospitals.filter((h) => groups.includes(payKey(h))).length, file.hospitals.length, 'no hospital falls outside the payment menu');
  assert.deepEqual(typesOf(file.hospitals), ['acute', 'cah', 'va', 'dod'], 'the file has all four hospital types');
});

test('every column sorts both ways, ties by name, and a row with no value sits last either way', () => {
  for (const sort of SORTS) {
    for (const dir of ['asc', 'desc']) {
      const v = view({ m: 'cdiff', sort, dir });
      assert.equal(v.sort, sort);
      const got = sortItems(ITEMS, v);
      assert.equal(got.length, ITEMS.length);
      if (!MEASURE_COLS.includes(sort)) continue;
      const values = got.map((it) => {
        const r = it.h.m.cdiff;
        const has = r && r.sir !== null;
        return { obs: r?.obs ?? null, pred: r?.pred ?? null, over: has ? r.obs - r.pred : null, call: has ? ['better', 'same', 'worse'].indexOf(r.call) : null }[sort];
      });
      const firstNull = values.indexOf(null);
      if (firstNull >= 0) assert.ok(values.slice(firstNull).every((x) => x === null), `${sort} ${dir}: a row without a value above a number`);
      const nums = values.filter((x) => x !== null);
      assert.deepEqual(nums, [...nums].sort((a, b) => (dir === 'asc' ? a - b : b - a)), `${sort} ${dir}: in order`);
    }
  }
  assert.deepEqual(names(sortItems(ITEMS, view({ m: 'cdiff', sort: 'over' }))), ['Cedar Regional', 'Birch Memorial', 'Hospital 10', 'Alder General', 'Hospital 9', 'Dogwood Medical', 'Elm Valley', 'Fir Point']);
  assert.deepEqual(names(sortItems(ITEMS, view({ m: 'cdiff', sort: 'over', dir: 'desc' }))), ['Hospital 9', 'Alder General', 'Hospital 10', 'Birch Memorial', 'Cedar Regional', 'Dogwood Medical', 'Elm Valley', 'Fir Point']);
  assert.deepEqual(names(sortItems(ITEMS, view({ m: 'cdiff', sort: 'obs' }))).slice(-2), ['Dogwood Medical', 'Fir Point'], 'no count: last');
  assert.deepEqual(names(sortItems(ITEMS, view({ m: 'cdiff', sort: 'obs', dir: 'desc' }))).slice(-2), ['Dogwood Medical', 'Fir Point'], 'no count: last, descending too');
  assert.deepEqual(names(sortItems(ITEMS, view({ sort: 'name', dir: 'desc' }))), [...shown({})].reverse());
  assert.deepEqual(names(sortItems(ITEMS, view({ sort: 'worse' }))), ['Birch Memorial', 'Cedar Regional', 'Dogwood Medical', 'Elm Valley', 'Fir Point', 'Hospital 10', 'Alder General', 'Hospital 9'], 'ties by name');
  assert.deepEqual(names(sortItems(ITEMS, view({ sort: 'worse', dir: 'desc' }))), ['Alder General', 'Hospital 9', 'Birch Memorial', 'Cedar Regional', 'Dogwood Medical', 'Elm Valley', 'Fir Point', 'Hospital 10'], 'ties by name, descending too');
  assert.deepEqual(names(sortItems(ITEMS, view({ sort: 'pay' }))), ['Alder General', 'Hospital 9', 'Hospital 10', 'Dogwood Medical', 'Cedar Regional', 'Birch Memorial', 'Elm Valley', 'Fir Point']);
  assert.deepEqual(names(sortItems(ITEMS, view({ sort: 'pay', dir: 'desc' }))), ['Birch Memorial', 'Elm Valley', 'Fir Point', 'Cedar Regional', 'Dogwood Medical', 'Alder General', 'Hospital 9', 'Hospital 10']);
});

test('a sort click starts ascending, flips on the same column, and starts over on another', () => {
  let v = view({ m: 'cdiff' });
  v = sortedBy(v, 'over');
  assert.deepEqual([v.sort, v.dir], ['over', 'asc']);
  v = sortedBy(v, 'over');
  assert.deepEqual([v.sort, v.dir], ['over', 'desc']);
  v = sortedBy(v, 'pred');
  assert.deepEqual([v.sort, v.dir], ['pred', 'asc']);
  assert.deepEqual([sortedBy(OPENING, 'name').sort, sortedBy(OPENING, 'name').dir], ['name', 'desc'], 'the name column opens ascending, so its first click flips it');
});

test('"All six" clears the rating filter and a sort on a measure\'s column; "Clear filters" keeps only the measure', () => {
  const v = view({ m: 'cdiff', rating: 'worse', sort: 'over', dir: 'desc', state: 'TX', q: 'alder' });
  const all = withMeasure(v, null);
  assert.equal(all.m, null);
  assert.equal(all.rating, null);
  assert.deepEqual([all.sort, all.dir], ['name', 'asc']);
  assert.equal(all.state, 'TX', 'the other filters stay');
  assert.equal(view({ rating: 'worse' }).rating, null, 'no rating filter without a measure');
  const other = withMeasure(v, 'clabsi');
  assert.deepEqual([other.m, other.rating, other.sort, other.dir], ['clabsi', 'worse', 'over', 'desc'], 'another measure keeps them');
  const c = cleared(v);
  assert.deepEqual(c, { ...OPENING, m: 'cdiff' }, 'every filter, the text and the sort back to the opening view');
  assert.equal(isNarrowed(c), false);
});

test('the address\'s query: a state there and back, and every bad value dropped', () => {
  const v = view({ m: 'cdiff', state: 'TX', size: 'b1', teach: 'none', type: 'acute', pay: 'both', rating: 'worse', sort: 'over', dir: 'desc', q: 'general' });
  const query = new URLSearchParams(queryOf(v)).toString();
  assert.equal(query, 'm=cdiff&state=TX&size=b1&teach=none&type=acute&pay=both&rating=worse&sort=over&dir=desc&q=general');
  assert.deepEqual(readState(`?${query}`, ALLOWED), v);
  assert.deepEqual(readState(new URLSearchParams(query), ALLOWED), v);
  assert.deepEqual(readState(`?${new URLSearchParams(queryOf(view({ dir: 'desc' })))}`, ALLOWED), view({ dir: 'desc' }), 'name, descending');
  const bad = readState('?m=sepsis&state=ZZ&size=b9&teach=some&type=clinic&pay=all&rating=awful&sort=rank&dir=sideways&q=%20%20', ALLOWED);
  assert.deepEqual(bad, OPENING, 'unknown values: the opening view');
  assert.equal(readState('?state=VA', ALLOWED).state, null, 'a state the list does not have');
  assert.equal(readState('?pay=hvbp', ALLOWED).pay, null, 'a payment group the list does not have');
  assert.deepEqual(readState('?rating=worse&sort=over&dir=desc', ALLOWED), OPENING, 'a rating or a measure\'s sort without a measure');
  assert.equal(readState('?m=constructor', ALLOWED).m, null);
  assert.equal(readState('?m=__proto__&state=toString', ALLOWED).state, null);
  for (const evil of ['"><img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)']) {
    const got = readState(`?${new URLSearchParams({ m: evil, state: evil, sort: evil, q: evil })}`, ALLOWED);
    assert.deepEqual({ ...got, q: '' }, OPENING, 'a menu value is only ever one the menus offer');
    assert.equal(got.q, evil, 'the text is kept as text (it reaches only the box\'s value)');
  }
  const long = readState(`?q=${'a'.repeat(Q_MAX * 3)}`, ALLOWED).q;
  assert.equal(long.length, Q_MAX, 'the text is cut to its longest');
  assert.equal(readState('?q=%20cedar%20', ALLOWED).q, 'cedar', 'and trimmed');
  assert.equal(readState('?m=cdiff&m=clabsi', ALLOWED).m, 'cdiff', 'a key\'s first value');
});

test('a row with a picked measure: its four cells, a dash (never a zero) where CMS has no value, and CMS\'s reason for no ratio', () => {
  const cells = (h, m) => [...String(rowHtml(h, m)).matchAll(/<td[^>]*data-col="(\w+)"[^>]*>(.*?)<\/td>/g)].map(([, col, body]) => [col, textOf(body)]);
  assert.deepEqual(cells(H[0], null), [['worse', fill('everyOf', { k: '1', n: '1' })]], 'all six: no measure columns');
  assert.deepEqual(cells(H[0], 'cdiff'), [['obs', '12'], ['pred', '6.0'], ['over', '+6.0'], ['call', 'Worse'], ['worse', fill('everyOf', { k: '1', n: '1' })]]);
  assert.deepEqual(cells(H[3], 'cdiff').slice(0, 4), [['obs', '—'], ['pred', '—'], ['over', '—'], ['call', 'not available']]);
  assert.deepEqual(cells(H[4], 'cdiff').slice(0, 4), [['obs', '1'], ['pred', '0.6'], ['over', '—'], ['call', 'not available']], 'counts without a ratio: the counts, no over prediction');
  assert.deepEqual(cells(H[5], 'cdiff').slice(0, 4), [['obs', '—'], ['pred', '—'], ['over', '—'], ['call', t('noResult')]]);
  assert.ok(!/data-col="over"[^>]*>[^<]*0\.0/.test(String(rowHtml(H[3], 'cdiff'))));
  const labels = [...String(rowHtml(H[0], 'cdiff')).matchAll(/data-col="(\w+)" data-l="([^"]+)"/g)].map(([, col, l]) => [col, l]);
  assert.deepEqual(labels, [['obs', 'C. diff reported'], ['pred', 'Predicted'], ['over', 'Over prediction'], ['call', 'CMS rating'], ['worse', 'Worse than national, all measures']], 'each card value says what it is, the measure\'s first with its name');
});

test('the built table: the menus hidden until the script, alphabetical first page, the measure columns hidden, and no rank column', () => {
  const file = programView(loadSir(), { atlas: loadAtlas() });
  const part = String(everyPart(file, { n: 15, hospitalsUrl: '/assets/x.json', csvUrl: '/assets/x.csv' }));
  assert.match(part, /<div class="every__menus"[^>]*data-every-menus hidden>/);
  for (const name of ['m', 'state', 'size', 'teach', 'type', 'pay', 'rating']) assert.match(part, new RegExp(`<label for="every-${name}">[^<]+</label><select id="every-${name}"`), `${name}: a visible label on a native select`);
  assert.match(part, /data-every-field="rating" hidden>/, 'the rating menu waits for a measure');
  assert.equal((part.match(/data-every-mcol hidden/g) ?? []).length, MEASURE_COLS.length);
  assert.equal((part.match(/aria-sort=/g) ?? []).length, 1, 'aria-sort on one head');
  assert.match(part, /<th scope="col" aria-sort="ascending"><span class="every__h" data-sort-label>Hospital/);
  const ccns = [...part.matchAll(/<tr data-ccn="(\w+)">/g)].map((x) => x[1]);
  const opening = [...file.hospitals].sort((a, b) => compareText(a.name, b.name) || (a.ccn < b.ccn ? -1 : 1)).slice(0, PAGE_ROWS).map((h) => h.ccn);
  assert.deepEqual(ccns, opening, 'the first page is the first rows of the whole list in name order');
  assert.ok(!/rank/i.test(textOf(part)), 'no rank');
  // The state menu lists the states the list has, by name; every option's value is one the query accepts.
  const states = [...part.matchAll(/<option value="([A-Z]{2})">/g)].map((x) => x[1]);
  assert.deepEqual(states, statesOf(file.hospitals));
});
