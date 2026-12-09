// The infections program page (and its Methods) in a real browser: at 400 px no sideways scroll, with the figures, the
// worksheet and the every-hospital table held in their own boxes; in dark and in forced colors no invisible marks (the
// hero's two silhouettes, the map's states, the pressed switch button); every figure but the last has its table; the
// hero box and the bar's box find a hospital by name, city and CCN and open its infections section; Figure 5's switch
// moves the grid, the takeaway and the pressed button together; the worksheet's box swaps in another hospital; and the
// every-hospital table finds, shows and sorts a hospital CMS gave no ratio for, takes a measure, filters and a sort into its
// rows and the address (a reload restores them), sorts rows with no value last, and on phones prints a measure's counts in
// each card (axe passing with the menus shown). Hospitals and states are picked by property from the built hospitals asset,
// never named. axe and the load checks over both pages are pages.test.js's (site.js samplePages).
// Runs against dist/ (make build); see site.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MEASURE_IDS } from '../../sites/sir/web/constants.js';
import { decodeHospitals } from '../../sites/sir/web/asset.js';
import { METHODS_PATH, PROGRAM_PATH, hospitalHref } from '../../sites/sir/web/links.js';
import { normalize } from '../../web/client/search.js';
import { DIST_DIR } from '../../pipeline/files.js';
import { audit } from './axe.js';
import { CONCURRENCY, ENGINE, SCHEMES, assertNoSideways, assertQuiet, eventually, forceColors, useBrowser, useContext, withPage } from './lib.js';

const shared = useBrowser();

// The built hospitals asset the page's boxes read (the first data-src on the page), decoded.
const assetSrc = /data-src="(\/assets\/sir-hospitals\.[^"]+\.json)"/.exec(readFileSync(join(DIST_DIR, 'infections', 'index.html'), 'utf8'))?.[1];
if (!assetSrc) throw new Error('sir.test: no hospitals asset on the infections page (run make build)');
const HOSPITALS = decodeHospitals(JSON.parse(readFileSync(join(DIST_DIR, assetSrc), 'utf8')));

const must = (found, what) => {
  if (!found) throw new Error(`sir.test: no ${what} in the infections data`);
  return found;
};
const plain = (h) => /^[A-Za-z ]+$/.test(h.name) && /^[A-Za-z ]+$/.test(h.city);
const hay = (h) => normalize(`${h.name} ${h.city} ${h.state}`).split(' ');
// How many hospitals a typed phrase lists (every word a prefix of one of the hospital's words), as the boxes match.
const matches = (q) => HOSPITALS.filter((h) => normalize(q).split(' ').every((w) => hay(h).some((x) => x.startsWith(w)))).length;
const rated = (h) => MEASURE_IDS.filter((id) => h.m[id] && h.m[id].sir !== null).length;

// A hospital with a name of two or more words that lists, by name and by city, among the ten the box shows.
const FOUND = must(HOSPITALS.find((h) => plain(h) && h.name.split(' ').length >= 2 && rated(h) > 0 && matches(h.name) <= 5 && matches(h.city) <= 8), 'hospital with a two-word name and a city that lists it');
// Two other hospitals with ratings, for the worksheet's box to swap to.
const SWAP = must(HOSPITALS.find((h) => h.ccn !== FOUND.ccn && plain(h) && rated(h) === MEASURE_IDS.length && matches(h.name) <= 5), 'hospital with all six ratings to swap to');
// A hospital with at least one measure CMS gave no ratio for, and at least one it did.
const NO_RATIO = must(HOSPITALS.find((h) => plain(h) && MEASURE_IDS.some((id) => h.m[id] && h.m[id].sir === null) && rated(h) > 0), 'hospital with a measure that has no ratio');
const NO_RATIO_NONE = MEASURE_IDS.filter((id) => NO_RATIO.m[id] && NO_RATIO.m[id].sir === null).length;
// The every-hospital table's states, by property (never Virginia): one with two or more hospitals CMS rated worse than
// national on C. diff, and one small enough for a page (at most 25 hospitals) with C. diff ratios, hospitals without one,
// and a hospital with no C. diff reported count (so both sorted columns have empty cells).
const cdiffRatio = (h) => Boolean(h.m.cdiff) && h.m.cdiff.sir !== null;
const inState = (st) => HOSPITALS.filter((h) => h.state === st);
const STATES = [...new Set(HOSPITALS.map((h) => h.state))].filter((st) => st !== 'VA').sort();
const WORSE_STATE = must(STATES.find((st) => inState(st).filter((h) => h.m.cdiff?.call === 'worse').length >= 2), 'state with two C. diff "worse" calls');
const MIXED_STATE = must(STATES.find((st) => inState(st).length <= 25 && inState(st).filter(cdiffRatio).length >= 3 && inState(st).some((h) => !cdiffRatio(h)) && inState(st).some((h) => !h.m.cdiff || h.m.cdiff.obs === null)), 'small state with and without C. diff ratios and counts');

// ---------- 400 px ----------
describe('at 400 px', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, { width: 400, height: 844 });
  for (const [name, path] of [['the program page', PROGRAM_PATH], ['Methods', METHODS_PATH]]) {
    for (const scheme of SCHEMES) {
      it(`${name} (${scheme}) does not scroll sideways`, () => withPage(tabs, { path, scheme, watched: true }, async (page, { seen }) => {
        await page.waitForLoadState('load');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: scrollWidth over innerWidth`);
        await assertNoSideways(page, name);
        await assertQuiet(seen, name);
      }));
    }
  }

  it('the figures, the worksheet and the every-hospital table sit inside the screen, scrolling in their own boxes', () => withPage(tabs, { path: PROGRAM_PATH }, async (page) => {
    await page.locator('#every-q').waitFor({ state: 'attached' });
    const got = await page.evaluate(() => {
      const edge = window.innerWidth + 0.5;
      const name = (el) => `${el.localName}${el.id ? `#${el.id}` : ''}${[...el.classList].map((c) => `.${c}`).join('')}`;
      const boxes = [...document.querySelectorAll('main figure.fig, main .every__scroll, main .ws-holder, main .ws')];
      const past = boxes.filter((el) => el.getBoundingClientRect().right > edge).map((el) => `${name(el)} to ${Math.round(el.getBoundingClientRect().right)}`);
      const scroll = document.querySelector('.every__scroll');
      return { past, n: boxes.length, tableScrolls: ['auto', 'scroll'].includes(getComputedStyle(scroll).overflowX), scrollable: scroll.scrollWidth >= scroll.clientWidth };
    });
    assert.ok(got.n > 15, 'the figures, the worksheet and the table were found');
    assert.deepEqual(got.past, [], 'no figure, worksheet or table runs past the screen');
    assert.ok(got.tableScrolls && got.scrollable, 'the every-hospital table scrolls in its own box');
  }));
});

// ---------- dark and forced colors ----------
// What the marks the reader must see are painted with, read in the page. visible: the element is laid out (the page draws a
// narrow and a wide copy of each chart and shows one).
const marks = (page) => page.evaluate(() => {
  const shown = (sel) => [...document.querySelectorAll(sel)].filter((el) => el.checkVisibility() && el.getBoundingClientRect().width > 0);
  const ground = getComputedStyle(document.body).backgroundColor;
  const paint = (el) => {
    const c = getComputedStyle(el);
    return { fill: c.fill, fillOpacity: c.fillOpacity, bg: c.backgroundColor, stroke: c.stroke, strokeW: c.strokeWidth, name: `${el.localName}.${[...el.classList].join('.')}` };
  };
  const probe = document.createElement('i');
  probe.style.cssText = 'background: Canvas; color: CanvasText; position: absolute';
  document.body.append(probe);
  const canvas = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const pressed = shown('.sir-switch .btn[aria-pressed="true"]');
  return {
    ground, canvas,
    ink: shown('.sir-hero .chart-rule__ink').map(paint),
    pen: shown('.sir-hero .chart-rule__pen').map(paint),
    over: shown('.chart--sir-map .chart-geo-state[class*="sir-map__over"]').map(paint),
    under: shown('.chart--sir-map .chart-geo-state[class*="sir-map__under"]').map(paint),
    states: shown('.chart--sir-map .chart-geo-state').length,
    pressed: pressed.map(paint),
  };
});

const clear = (c) => c === 'none' || c === 'transparent' || /^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)$/.test(c);
// A mark is seen when its fill (or, for an outline, its stroke) is painted and is not the colour behind it.
const seen = (p, ground) => (!clear(p.fill) && p.fill !== ground && Number(p.fillOpacity) > 0) || (!clear(p.stroke) && p.stroke !== ground && parseFloat(p.strokeW) > 0);

describe('dark mode and forced colors: no invisible marks', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared);

  it('dark: the hero\'s two silhouettes, the map\'s states and the pressed button differ from the page', () => withPage(tabs, { path: PROGRAM_PATH, scheme: 'dark' }, async (page) => {
    await page.locator('.sir-switch').first().waitFor({ state: 'visible' });
    const m = await marks(page);
    assert.ok(m.ink.length && m.pen.length, 'both hero silhouettes are drawn');
    for (const p of [...m.ink, ...m.pen]) assert.ok(!clear(p.fill) && p.fill !== m.ground && Number(p.fillOpacity) > 0, `hero silhouette ${p.name}: fill ${p.fill} against the page ${m.ground}`);
    assert.notEqual(m.ink[0].fill, m.pen[0].fill, 'the two silhouettes are two colors');
    assert.ok(m.states >= 51, `the map draws its states (${m.states})`);
    // Every state is seen, by fill or by outline; the states over 1.0 by fill.
    for (const p of [...m.over, ...m.under]) assert.ok(seen(p, m.ground), `map state ${p.name}: fill ${p.fill}, stroke ${p.stroke} ${p.strokeW} against the page ${m.ground}`);
    for (const p of m.over) assert.ok(!clear(p.fill) && p.fill !== m.ground, `map state over 1.0 ${p.name}: fill ${p.fill}`);
    assert.ok(m.pressed.length, 'a switch button is pressed');
    for (const p of m.pressed) assert.ok(!clear(p.bg) && p.bg !== m.ground, `pressed button: background ${p.bg} against the page ${m.ground}`);
  }));

  it('forced colors: the same marks are painted, and none is the canvas', (t) => withPage(tabs, { path: PROGRAM_PATH }, async (page) => {
    if (!(await forceColors(page))) return t.skip(`${ENGINE} does not put the page in forced colors`);
    await page.locator('.sir-switch').first().waitFor({ state: 'visible' });
    const m = await marks(page);
    assert.ok(m.ink.length && m.pen.length, 'both hero silhouettes are drawn');
    for (const p of [...m.ink, ...m.pen]) assert.ok(!clear(p.fill) && p.fill !== m.canvas, `hero silhouette ${p.name}: fill ${p.fill} against Canvas ${m.canvas}`);
    assert.ok(m.states >= 51, `the map draws its states (${m.states})`);
    for (const p of [...m.over, ...m.under]) assert.ok(seen(p, m.canvas), `map state ${p.name}: fill ${p.fill}, stroke ${p.stroke} ${p.strokeW} against Canvas ${m.canvas}`);
    for (const p of m.over) assert.ok(!clear(p.fill) && p.fill !== m.canvas, `map state over 1.0 ${p.name}: fill ${p.fill} against Canvas`);
    for (const p of m.pressed) assert.ok(!clear(p.bg) && p.bg !== m.canvas, `pressed button: background ${p.bg} against Canvas ${m.canvas}`);
  }));
});

// ---------- every figure has its table ----------
describe('the figures', () => {
  const tabs = useContext(shared);

  it('each figure but the every-hospital table has a table alternative with rows; the hero is named', () => withPage(tabs, { path: PROGRAM_PATH }, async (page) => {
    const got = await page.evaluate(() => {
      const figs = [...document.querySelectorAll('main figure.fig')];
      const missing = figs.filter((f) => f.id !== 'figure-15').filter((f) => {
        const t = f.querySelector('details.fig__table table');
        return !t || t.querySelectorAll('tr').length < 2;
      }).map((f) => f.id);
      const hero = document.querySelector('figure.sir-hero');
      const label = hero.getAttribute('aria-labelledby') && document.getElementById(hero.getAttribute('aria-labelledby'))?.textContent.trim();
      const svg = [...hero.querySelectorAll('svg')].find((s) => s.checkVisibility());
      return { n: figs.length, missing, label, svgName: svg?.getAttribute('aria-label') ?? '', svgRole: svg?.getAttribute('role') };
    });
    assert.equal(got.n, 15, 'fifteen figures');
    assert.deepEqual(got.missing, [], 'every figure has a table with rows');
    assert.ok(got.label, 'the hero figure is named by its caption');
    assert.ok(got.svgRole === 'img' && got.svgName.length > 20, 'the hero chart has an accessible name');
  }));
});

// ---------- search ----------
const exactly = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
const optionFor = (page, list, h) => list.getByRole('option').filter({ has: page.locator('.omni__t', { hasText: exactly(h.name) }) }).filter({ hasText: new RegExp(h.city, 'i') });

describe('search', () => {
  const tabs = useContext(shared);
  for (const [where, input, list] of [['the hero box', '#hero-q', '#hero-list'], ['the bar\'s box', '#omni-q', '#omni-list']]) {
    for (const [how, query] of [['name', FOUND.name], ['city', FOUND.city], ['CCN', FOUND.ccn]]) {
      it(`${where}: a hospital's ${how} lists it, and choosing it opens /hospital/<ccn>/#infections`, () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
        const box = page.locator(input);
        await box.waitFor({ state: 'visible' });
        await box.fill(query);
        const option = optionFor(page, page.locator(list), FOUND);
        await eventually(async () => (await option.count()) >= 1, `${where} lists no option for the ${how}`);
        assert.equal(await option.count(), 1, 'the hospital is listed once');
        await option.first().click();
        await page.waitForURL((url) => url.pathname + url.hash === hospitalHref(FOUND.ccn), { timeout: 10000 });
        await assertQuiet(seen, `${where} (${how})`);
      }));
    }
  }
});

// ---------- the switches ----------
describe('the switches', () => {
  const tabs = useContext(shared);

  it('Figure 5: a measure button shows its grid and takeaway, hides the others, and moves the pressed state', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const fig = page.locator('#figure-5');
    const buttons = fig.locator('.sir-switch button[data-key]');
    await buttons.first().waitFor({ state: 'visible' });
    const keys = await buttons.evaluateAll((bs) => bs.map((b) => b.dataset.key));
    assert.equal(keys.length, MEASURE_IDS.length, 'one button per measure');
    const state = () => fig.evaluate((f) => ({
      pressed: [...f.querySelectorAll('.sir-switch button')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.key),
      shown: [...new Set([...f.querySelectorAll('[data-switch-of="grid"]')].filter((v) => !v.hidden && v.checkVisibility()).map((v) => v.dataset.key))],
      hiddenCount: [...f.querySelectorAll('[data-switch-of="grid"]')].filter((v) => v.hidden).length,
      total: f.querySelectorAll('[data-switch-of="grid"]').length,
      takeaway: [...f.querySelectorAll('.fig__cap [data-switch-of="grid"]')].filter((v) => !v.hidden).map((v) => v.textContent.trim()),
    }));
    assert.deepEqual((await state()).pressed, [keys[0]], 'the first measure starts pressed');
    const seenTakeaways = new Set();
    for (const key of [keys[2], keys[5], keys[1], keys[0]]) {
      await fig.locator(`.sir-switch button[data-key="${key}"]`).click();
      const s = await state();
      assert.deepEqual(s.pressed, [key], `only ${key} is pressed`);
      assert.deepEqual(s.shown, [key], `only ${key}'s grid and takeaway are shown`);
      assert.equal(s.takeaway.length, 1, 'one takeaway shown');
      assert.ok(s.hiddenCount >= s.total - 3, 'the other measures are hidden');
      seenTakeaways.add(s.takeaway[0]);
    }
    assert.equal(seenTakeaways.size, 4, 'each measure has its own takeaway');
    await assertQuiet(seen, 'Figure 5 switch');
  }));
});

// ---------- the worksheet's box ----------
describe('the worksheet\'s box', () => {
  const tabs = useContext(shared);

  it('choosing another hospital swaps Worksheet I and names it in Figure 4\'s takeaway', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const input = page.locator('#ws-pick-q');
    await input.scrollIntoViewIfNeeded();
    await input.waitFor({ state: 'visible' });
    const ccn = () => page.locator('#worksheet .ws').getAttribute('data-ccn');
    const cap = () => page.locator('#figure-4-cap').textContent();
    const was = { ccn: await ccn(), cap: await cap() };
    assert.notEqual(was.ccn, SWAP.ccn, 'the page opens on another hospital');
    await input.fill(SWAP.name);
    const option = optionFor(page, page.locator('#ws-pick-list'), SWAP);
    await eventually(async () => (await option.count()) >= 1, 'the worksheet\'s box lists no option for the hospital');
    await option.first().click();
    await eventually(async () => (await ccn()) === SWAP.ccn, 'Worksheet I did not swap to the chosen hospital');
    await eventually(async () => (await cap()).includes(SWAP.name), 'Figure 4\'s takeaway does not name the chosen hospital');
    assert.notEqual(await cap(), was.cap, 'the takeaway changed');
    assert.match(await cap(), /^Figure 4\./, 'the caption keeps its figure number');
    await assertQuiet(seen, 'worksheet swap');
  }));
});

// ---------- the every-hospital table ----------
describe('the every-hospital table', () => {
  const tabs = useContext(shared);

  it('a hospital with a measure that has no ratio is found by the filter and shows the glyph\'s "no result" box', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const q = page.locator('#every-q');
    await q.scrollIntoViewIfNeeded();
    await q.waitFor({ state: 'visible' });
    await q.fill(NO_RATIO.ccn);
    const row = page.locator(`[data-every-rows] tr[data-ccn="${NO_RATIO.ccn}"]`);
    await eventually(async () => (await row.count()) === 1 && (await page.locator('[data-every-rows] tr').count()) === 1, 'the filter does not find the hospital by its CCN');
    assert.equal(await row.locator('.glyph__b--none').count(), NO_RATIO_NONE, 'one "no result" box per measure with no ratio');
    assert.match(await row.locator('.glyph').getAttribute('aria-label'), /no result/, 'the glyph\'s words say "no result"');
    assert.match(await row.locator('td.num').innerText(), new RegExp(`^\\d+ of ${rated(NO_RATIO)}$`), 'its count cell counts only the measures with a ratio');
    await q.fill(NO_RATIO.name);
    await eventually(async () => (await row.count()) === 1, 'the filter does not find the hospital by its name');
    await assertQuiet(seen, 'every-hospital filter');
  }));

  it('sorting by "Worse than national" puts no row without a number above rows with one, in both directions', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const sort = page.locator('button[data-sort="worse"]');
    await sort.scrollIntoViewIfNeeded();
    await sort.waitFor({ state: 'visible' });
    // The table's rows once the asset has loaded: the filter box takes a hospital with no ratio to prove the script is wired.
    await page.locator('#every-q').fill(NO_RATIO.ccn);
    await eventually(async () => (await page.locator(`[data-every-rows] tr[data-ccn="${NO_RATIO.ccn}"]`).count()) === 1, 'the table\'s script is not wired');
    await page.locator('#every-q').fill('');
    const cells = () => page.locator('[data-every-rows] tr td[data-col="worse"]').evaluateAll((tds) => tds.map((td) => ({ text: td.textContent.trim(), value: td.dataset.value })));
    for (const direction of ['ascending', 'descending']) {
      await sort.click();
      await eventually(async () => (await sort.locator('xpath=ancestor::th').getAttribute('aria-sort')) === direction, `the column does not sort ${direction}`);
      const got = await cells();
      assert.ok(got.length >= 10, 'rows are listed');
      const lacking = got.filter((c) => !/\d/.test(c.text) || !/^\d+$/.test(c.value ?? ''));
      assert.deepEqual(lacking, [], `a count cell without a number (${direction})`);
      const values = got.map((c) => Number(c.value));
      const sorted = [...values].sort((a, b) => (direction === 'ascending' ? a - b : b - a));
      assert.deepEqual(values, sorted, `the rows run ${direction} by their count`);
    }
    await assertQuiet(seen, 'every-hospital sort');
  }));

  const rowCcns = (page) => page.locator('[data-every-rows] tr').evaluateAll((trs) => trs.map((tr) => tr.dataset.ccn));
  const values = (page, col) => page.locator(`[data-every-rows] td[data-col="${col}"]`).evaluateAll((tds) => tds.map((td) => td.dataset.value));
  const sortOf = (page, col) => page.locator(`button[data-sort="${col}"]`).locator('xpath=ancestor::th').getAttribute('aria-sort');

  it('a measure, two filters and a sort: the columns, the rows and the address follow, and a reload restores the view', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const measure = page.locator('#every-m');
    await measure.scrollIntoViewIfNeeded();
    await measure.waitFor({ state: 'visible' });
    assert.equal(await page.locator('[data-every-field="rating"]').isVisible(), false, 'no rating menu on "All six"');
    assert.equal(await page.locator('th[data-every-mcol]:visible').count(), 0, 'no measure columns on "All six"');
    await measure.selectOption('cdiff');
    await eventually(async () => (await page.locator('[data-every-rows] td[data-col="obs"]').count()) > 0, 'picking C. diff adds its columns to the rows');
    assert.deepEqual(await page.locator('th[data-every-mcol]').evaluateAll((ths) => ths.map((th) => th.checkVisibility() && th.querySelector('button').textContent)), ['Reported', 'Predicted', 'Over prediction', 'CMS rating'], 'the measure\'s four columns');
    await page.locator('#every-state').selectOption(WORSE_STATE);
    await page.locator('#every-rating').selectOption('worse');
    await eventually(async () => (await page.locator('[data-every-status]').textContent()).startsWith('CMS rating: Worse than national.'), 'a filter change says what changed');
    const expected = inState(WORSE_STATE).filter((h) => h.m.cdiff?.call === 'worse').map((h) => h.ccn).sort();
    await eventually(async () => JSON.stringify([...(await rowCcns(page))].sort()) === JSON.stringify(expected), 'the rows are the state\'s C. diff "worse" hospitals');
    const over = page.locator('button[data-sort="over"]');
    await over.click();
    await eventually(async () => (await sortOf(page, 'over')) === 'ascending', 'over prediction sorts ascending');
    await over.click();
    await eventually(async () => (await sortOf(page, 'over')) === 'descending', 'and then descending');
    assert.equal(await sortOf(page, 'name'), null, 'aria-sort on the sorted head alone');
    const got = (await values(page, 'over')).map(Number);
    assert.deepEqual(got, [...got].sort((a, b) => b - a), 'the rows run down by over prediction');
    assert.match(await page.locator('[data-every-status]').textContent(), new RegExp(`Sorted by Over prediction \\(C\\. diff\\), descending\\. Showing ${expected.length} of ${expected.length} hospitals\\.`));
    const query = `?m=cdiff&state=${WORSE_STATE}&rating=worse&sort=over&dir=desc`;
    await eventually(async () => new URL(page.url()).search === query, 'the address carries the view');
    const order = await rowCcns(page);
    const history = await page.evaluate(() => window.history.length);
    await assertQuiet(seen, 'every-hospital menus');

    // A reload: the page's own requests were judged above (a reload's are a second page load's).
    await page.reload();
    await page.locator('#every-m').waitFor({ state: 'visible' });
    await eventually(async () => JSON.stringify(await rowCcns(page)) === JSON.stringify(order), 'a reload restores the rows in their order');
    assert.deepEqual(await page.evaluate(() => ['m', 'state', 'rating'].map((k) => document.getElementById(`every-${k}`).value)), ['cdiff', WORSE_STATE, 'worse']);
    assert.equal(await sortOf(page, 'over'), 'descending');
    assert.equal(await page.evaluate(() => window.history.length), history, 'the view writes no history entries');

    await page.locator('#every-m').selectOption('');
    await eventually(async () => new URL(page.url()).search === `?state=${WORSE_STATE}`, '"All six" drops the measure, its rating filter and its sort from the address');
    assert.equal(await page.locator('[data-every-field="rating"]').isVisible(), false);
    assert.equal(await page.locator('[data-every-rows] td[data-col="obs"]').count(), 0);
    assert.equal(await sortOf(page, 'name'), 'ascending', 'back to name order');
    await page.locator('button[data-sort="worse"]').click();
    await eventually(async () => new URL(page.url()).search === `?state=${WORSE_STATE}&sort=worse`, 'a sort on "All six"');
    await page.locator('[data-every-clear]').click();
    await eventually(async () => new URL(page.url()).search === '', '"Clear filters" empties the address, the sort too');
    assert.equal(await sortOf(page, 'name'), 'ascending', 'back to name order');
  }));

  it('a query the menus don\'t offer is dropped from the address, and its text reaches only the box', () => withPage(tabs, { path: `${PROGRAM_PATH}?m=sepsis&state=ZZ&sort=rank&q=${encodeURIComponent('<img src=x id=planted>')}`, watched: true }, async (page, { seen }) => {
    await page.locator('#every-m').waitFor({ state: 'visible' });
    await eventually(async () => new URL(page.url()).search === `?q=${encodeURIComponent('<img src=x id=planted>').replace(/%20/g, '+')}`, 'only the text stays in the address');
    assert.equal(await page.locator('#every-q').inputValue(), '<img src=x id=planted>');
    assert.equal(await page.locator('#planted').count(), 0, 'no markup from the address');
    assert.deepEqual(await page.evaluate(() => ['m', 'state'].map((k) => document.getElementById(`every-${k}`).value)), ['', '']);
    assert.match(await page.locator('[data-every-status]').textContent(), /^No hospital with a result matches ["“]<img src=x id=planted>["”]\.$/);
    await assertQuiet(seen, 'every-hospital bad query');
  }));

  it('sorting a measure\'s column puts the hospitals with no value last, in both directions', () => withPage(tabs, { path: `${PROGRAM_PATH}?m=cdiff&state=${MIXED_STATE}`, watched: true }, async (page, { seen }) => {
    await page.locator('#every-m').waitFor({ state: 'visible' });
    const n = inState(MIXED_STATE).length;
    await eventually(async () => (await page.locator('[data-every-rows] td[data-col="over"]').count()) === n, 'the state\'s rows with C. diff\'s columns');
    for (const col of ['over', 'obs']) {
      for (const direction of ['ascending', 'descending']) {
        await page.locator(`button[data-sort="${col}"]`).click();
        await eventually(async () => (await sortOf(page, col)) === direction, `${col} sorts ${direction}`);
        const got = await values(page, col);
        const firstEmpty = got.indexOf('');
        assert.ok(firstEmpty > 0, `${col}: rows with and without a value`);
        assert.ok(got.slice(firstEmpty).every((v) => v === ''), `${col} ${direction}: a row without a value above a number`);
        const nums = got.slice(0, firstEmpty).map(Number);
        assert.deepEqual(nums, [...nums].sort((a, b) => (direction === 'ascending' ? a - b : b - a)), `${col} ${direction}: in order`);
      }
    }
    assert.ok(await page.locator('[data-every-rows] td[data-col="call"][data-call="none"]').count() > 0, 'CMS\'s reason in the rating cell');
    await assertQuiet(seen, 'every-hospital measure sort');
  }));
});

// ---------- the every-hospital table on phones ----------
describe('the every-hospital table on phones', { concurrency: CONCURRENCY }, () => {
  for (const width of [400, 320]) {
    const tabs = useContext(shared, { width, height: 844 });
    it(`at ${width} px, a picked measure's counts sit in each card under their words, and axe passes with the menus shown`, () => withPage(tabs, { path: `${PROGRAM_PATH}?m=cdiff&rating=same`, watched: true }, async (page, { seen }) => {
      await page.locator('#every-rating').waitFor({ state: 'visible' });
      await eventually(async () => (await page.locator('[data-every-rows] td[data-col="obs"]').count()) > 0, 'the cards have C. diff\'s counts');
      const card = await page.locator('[data-every-rows] tr').first().evaluate((tr) => ['obs', 'pred', 'over', 'call', 'worse'].map((col) => {
        const td = tr.querySelector(`td[data-col="${col}"]`);
        return { label: getComputedStyle(td, '::before').content, text: td.textContent.trim(), shown: td.checkVisibility() && td.getBoundingClientRect().width > 0 };
      }));
      assert.deepEqual(card.map((c) => c.label), ['"C. diff reported"', '"Predicted"', '"Over prediction"', '"CMS rating"', '"Worse than national, all measures"'], 'every number in the card says what it is');
      assert.ok(card.every((c) => c.shown && c.text !== ''), JSON.stringify(card));
      assert.match(card[0].text, /^\d/, 'a count');
      assert.match(card[4].text, /^\d+ of \d+$/, 'the six-measure count');
      await assertNoSideways(page, `the every-hospital cards at ${width} px`);
      await audit(page, `${PROGRAM_PATH} at ${width} px with a measure picked and the menus shown`);
      await assertQuiet(seen, 'every-hospital cards');
    }));
  }
});
