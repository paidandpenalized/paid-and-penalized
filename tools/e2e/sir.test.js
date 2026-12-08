// The infections program page (and its Methods) in a real browser: at 400 px no sideways scroll, with the figures, the
// worksheet and the every-hospital table held in their own boxes; in dark and in forced colors no invisible marks (the
// hero's two silhouettes, the map's states, the pressed switch button); every figure but the last has its table; the
// hero box and the bar's box find a hospital by name, city and CCN and open its infections section; Figure 5's switch
// moves the grid, the takeaway and the pressed button together; the worksheet's box swaps in another hospital; and the
// every-hospital table finds, shows and sorts a hospital CMS gave no ratio for. Hospitals are picked by property from the
// built hospitals asset, never named. axe and the load checks over both pages are pages.test.js's (site.js samplePages).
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
import { CONCURRENCY, SCHEMES, assertNoSideways, assertQuiet, eventually, useBrowser, useContext, withPage } from './lib.js';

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

  it('forced colors: the same marks are painted, and none is the canvas', () => withPage(tabs, { path: PROGRAM_PATH }, async (page) => {
    await page.emulateMedia({ forcedColors: 'active' });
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
    const cells = () => page.locator('[data-every-rows] tr td.num').evaluateAll((tds) => tds.map((td) => ({ text: td.textContent.trim(), value: td.dataset.value })));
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
});
