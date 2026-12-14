// Layout facts a reader sees at a glance, in a real browser (light): the HACRP hospital page's record card at 1280, 390
// and 320 px (as tall as the verdict beside it, the whole state's outline behind its fields, the dot well clear of every
// line of their words and of every rule); at 1280 px, the end of the placeholder pages, a hub hospital page and the Readmissions program and hospital pages (no
// wide empty band before the footer); and with scripts off, a hospital
// page that offers no what-if it cannot run and an HACRP record card that shows the state without its dot; every
// sampled page at 320 px with a 16, 20 and 24 px default font, no sideways scroll; and the header's group tabs just past
// the phone's header (56em: 896 px at the default size, wider with a larger font) with each of those fonts, whole on one
// row with a followed hospital's chip never over them, and a phone's bar and Menu at 320 px, with and without a followed
// hospital. Pages are
// picked by type (site.js) or by state, never named. Runs against dist/ (make build) or any URL; see site.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readNewestEmitted } from '../../sites/hacrp/pipeline/build.js';
import { navGroups, programById } from '../../web/site.js';
import { PROGRAM_PATH, hospitalPath } from '../ci/page-types.js';
import { CONCURRENCY, ENGINE, assertNoSideways, assertQuiet, defaultFontSize, eventually, popoverOpen, settle, useBrowser, useContext, withPage } from './lib.js';
import { samplePages } from './site.js';

const shared = useBrowser();
const PAGES = samplePages();
const ofType = (type) => PAGES.find((p) => p.type === type);
const HACRP_PAGES = PAGES.filter((p) => p.type.startsWith('hospital-'));
// The footer's own room above its rule (web/styles/shell.css .foot's margin), and what a page may add to it.
const FOOT_ROOM = 88;
const SLACK = 24;

// The HACRP record card's checks, read in the page: whether the card is as tall as the verdict beside it (two columns),
// the state's outline behind the fields (the watermark spanning the card below its title, the map at least 0.45 of its
// size there, and the whole outline inside it), and the dot inside the watermark and well clear of every line of the
// fields' words (its edge 16 px and its halo's 12 px at the least) and clear of the rules, shown once placed: read after
// the outline's fade-in (a 0.25 s opacity transition from data-placed) has finished, since mid-fade it reads below 1.
const recordCard = (page) => page.evaluate(async () => {
  const card = document.querySelector('.hosp__id');
  const verdict = document.querySelector('.hosp__verdict');
  const wm = card.querySelector('.hosp__wm');
  const box = (el) => el.getBoundingClientRect();
  const c = box(card);
  const out = { stretched: Math.abs(c.bottom - box(verdict).bottom) <= 1, map: Boolean(wm) };
  if (!wm) return out;
  await Promise.all(wm.getAnimations().map((a) => a.finished));
  const w = box(wm);
  const s = box(wm.querySelector('svg'));
  const o = box(wm.querySelector('.chart-geo-state'));
  const d = box(wm.querySelector('.chart-geo-dot'));
  const halo = box(wm.querySelector('.chart-geo-halo')).width / 2;
  const dot = { x: (d.left + d.right) / 2, y: (d.top + d.bottom) / 2, r: d.width / 2 };
  const within = (r, room) => Math.hypot(dot.x - Math.max(r.left, Math.min(dot.x, r.right)), dot.y - Math.max(r.top, Math.min(dot.y, r.bottom))) < room;
  const range = document.createRange();
  const lines = [...card.querySelectorAll(':is(.form__title, .field__label, .field__value, .field__note)')].flatMap((el) => {
    range.selectNodeContents(el);
    return [...range.getClientRects()].filter((r) => r.width > 0).map((r) => ({ r, el: el.className }));
  });
  const rules = [...card.querySelectorAll('.field')].flatMap((f) => {
    const r = box(f);
    return [{ left: r.right - 2, right: r.right, top: r.top, bottom: r.bottom }, { left: r.left, right: r.right, top: r.bottom - 2, bottom: r.bottom }];
  });
  Object.assign(out, {
    behind: wm === card.firstElementChild && w.top - c.top < 48 && c.bottom - w.bottom < 16 && (s.height >= 0.45 * w.height - 1 || s.width >= 0.45 * w.width - 1),
    whole: o.left >= w.left - 1 && o.right <= w.right + 1 && o.top >= w.top - 1 && o.bottom <= w.bottom + 1,
    inside: dot.x - dot.r >= w.left && dot.x + dot.r <= w.right && dot.y - dot.r >= w.top && dot.y + dot.r <= w.bottom,
    onWords: [...new Set(lines.filter(({ r }) => within(r, halo + 12) || within(r, dot.r + 16)).map(({ el }) => el))],
    onRules: rules.filter((r) => within(r, dot.r + 2)).length,
    shown: getComputedStyle(wm).opacity === '1',
  });
  return out;
});

// The record card's samples: the three sample hospitals (site.js), and the first hospital in the file in a small state,
// a wide one, a tall one, a large one and Alaska, so the dot lands in different places on the card.
const HACRP_ALL = readNewestEmitted().hospitals;
const RECORD_PAGES = [
  ...HACRP_PAGES.map((p) => [p.name, p.path]),
  ...['RI', 'TN', 'CA', 'TX', 'AK'].map((st) => [`the first hospital in ${st}`, hospitalPath(HACRP_ALL.find((h) => h.state === st).ccn)]),
];

for (const [width, two] of [[1280, true], [390, false], [320, false]]) {
  describe(`the HACRP record card at ${width} px`, { concurrency: CONCURRENCY }, () => {
    const tabs = useContext(shared, { width, height: width < 600 ? 844 : 900 });
    for (const [name, path] of RECORD_PAGES) {
      it(`${name}: ${two ? 'as tall as the verdict, ' : ''}the whole state behind the fields, the dot well clear of every line of words and of every rule`, () => withPage(tabs, { path, watched: true }, async (page, { seen }) => {
        await page.waitForFunction(() => !document.querySelector('.hosp__wm') || document.querySelector('.hosp__wm').hasAttribute('data-placed'));
        const s = await recordCard(page);
        if (two) assert.equal(s.stretched, true, 'the card as tall as the verdict beside it: no space under it');
        if (s.map) {
          assert.equal(s.behind, true, 'the outline behind the whole card, below its title');
          assert.equal(s.whole, true, 'the whole outline inside the card');
          assert.equal(s.inside, true, 'the dot inside the card');
          assert.deepEqual(s.onWords, [], 'the dot well clear of every line of the fields\' words');
          assert.equal(s.onRules, 0, 'the dot clear of the rules');
          assert.equal(s.shown, true, 'the outline shows once placed');
        }
        await assertNoSideways(page, name);
        await assertQuiet(seen, name);
      }));
    }
  });
}

// A phone at the default font and with a larger one: every sampled page at 320 px with a 16, 20 and 24 px default font,
// no sideways scroll (20 and 24 in Chromium only: lib.js defaultFontSize).
const FONTS = [16, 20, 24];
// The prepare that sets a default font size: none for the browsers' own 16 px, which every engine has.
const fontOf = (px) => (px === 16 ? null : defaultFontSize(px));
const fontSkip = (px) => px !== 16 && ENGINE !== 'chromium' && 'a Chromium setting (CDP)';
for (const px of FONTS) {
  describe(`at 320 px with a ${px} px default font`, { concurrency: CONCURRENCY, skip: fontSkip(px) }, () => {
    const tabs = useContext(shared, { width: 320, height: 800 });
    for (const { type, path } of PAGES) {
      it(`${type} (${path}): no sideways scroll`, () => withPage(tabs, { path, prepare: fontOf(px) }, async (page) => {
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), `${px}px`, 'the default font took');
        await assertNoSideways(page, `${path} at ${px} px`);
      }));
    }
  });
}

// Review Focus 3 and 4: the header's group row (All Programs and a tab per shown group) from just past 56em, where the
// phone's header ends (896 px at the default size: 1120 px with a 20 px default font, 1344 px with 24 px), through the
// widths where the tagline is still out of the bar, with a 16, 20 and 24 px default font: no tab runs past the row's end,
// its tabs stand on one row (a tab's words wrap inside it, never past it), a followed hospital's chip is over no tab, and
// the page does not scroll sideways. Just under 56em there is no tab row at all. On a program's page (its group's tab
// current, which is drawn heavier) and a hospital's page across the programs (the followed hospital's chip in the tab
// row), each measured at every width in turn.
const groupWidths = (px) => [Math.floor(56 * px) + 1, Math.round(60 * px), Math.round(64 * px), Math.round(68.75 * px)];
const groupRow = (page) => page.evaluate(() => {
  const row = document.querySelector('.groups');
  const r = row.getBoundingClientRect();
  const tabs = [...row.querySelectorAll(':scope > .tab')];
  const boxes = tabs.map((t) => t.getBoundingClientRect());
  const chip = document.querySelector('.chip:not([hidden])')?.getBoundingClientRect();
  const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  return {
    tabs: tabs.length,
    shown: tabs.filter((t) => t.checkVisibility()).length,
    past: boxes.filter((b) => b.left < r.left - 0.5 || b.right > r.right + 0.5).length,
    feet: Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.bottom)),
    spill: tabs.filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.dataset.group ?? 'all'),
    chipOver: chip ? boxes.some((b) => over(b, chip)) : false,
  };
});
for (const px of FONTS) {
  const widths = groupWidths(px);
  describe(`the group tabs from ${widths[0]} to ${widths.at(-1)} px with a ${px} px default font`, { concurrency: CONCURRENCY, skip: fontSkip(px) }, () => {
    const tabs = useContext(shared, { width: widths[0], height: 800 });
    for (const [name, path] of [['a program page', PROGRAM_PATH], ['a hospital page', ofType('hub-hospital-cut').path]]) {
      it(`${name}: no tab row at ${widths[0] - 1} px; the row whole on one row at ${widths.join(', ')} px, no sideways scroll`, () => withPage(tabs, { path, prepare: fontOf(px) }, async (page) => {
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), `${px}px`, 'the default font took');
        await page.setViewportSize({ width: widths[0] - 1, height: 800 });
        await settle(page);
        assert.equal(await page.locator('.groups').isVisible(), false, `${name} at ${widths[0] - 1} px, ${px} px font: the phone's header, no tab row`);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 800 });
          await settle(page);
          const f = await groupRow(page);
          const at = `${name} at ${width} px, ${px} px font`;
          assert.equal(f.tabs, navGroups().length + 1, `${at}: All Programs and a tab per group`);
          assert.equal(f.shown, f.tabs, `${at}: every tab shows`);
          assert.equal(f.past, 0, `${at}: no tab runs past the row's end`);
          assert.ok(f.feet <= 1.5, `${at}: the tabs stand on one row (their feet ${f.feet.toFixed(1)} px apart)`);
          assert.deepEqual(f.spill, [], `${at}: tabs whose words run past their box`);
          assert.equal(f.chipOver, false, `${at}: the chip is over no tab`);
          await assertNoSideways(page, at);
        }
      }));
    }
  });
}

// A phone at 320 px with each font: no tab row, and the bar's Menu button whole in the window, with and without a
// followed hospital (beside whose chip the bar may take a second row: ruling R13); the Menu opens the map, which runs
// nothing sideways.
for (const px of FONTS) {
  describe(`the phone's bar at 320 px with a ${px} px default font`, { concurrency: CONCURRENCY, skip: fontSkip(px) }, () => {
    const tabs = useContext(shared, { width: 320, height: 800 });
    for (const [name, path] of [['a program page', PROGRAM_PATH], ['a hospital page', ofType('hub-hospital-cut').path]]) {
      it(`${name}: the Menu button whole in the window; the map it opens runs nothing sideways`, () => withPage(tabs, { path, prepare: fontOf(px) }, async (page) => {
        const menu = page.locator('.fam__menu');
        assert.equal(await page.locator('.groups').isVisible(), false, 'no tab row on a phone');
        const box = await menu.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= 320.5 && box.width >= 44 && box.height >= 44, `${name}: the Menu button whole, a 44 px target`);
        // Opened from the keyboard (focus, Enter), which every engine's automation delivers; shell.test.js covers the tap.
        await menu.focus();
        await page.keyboard.press('Enter');
        await eventually(() => popoverOpen(page, 'pmap'), `${name}: the map opens`);
        const map = await page.evaluate(() => {
          const el = document.getElementById('pmap');
          const b = el.getBoundingClientRect();
          return { left: b.left, right: b.right, sideways: el.scrollWidth > el.clientWidth + 0.5, past: [...el.querySelectorAll('a, p')].filter((x) => x.checkVisibility() && x.getBoundingClientRect().right > b.right + 0.5).length };
        });
        assert.ok(map.left >= -0.5 && map.right <= 320.5, `${name}: the map inside the window`);
        assert.equal(map.sideways, false, `${name}: nothing in the map runs sideways`);
        assert.equal(map.past, 0, `${name}: no link or label past the map's edge`);
        await assertNoSideways(page, `${name} at 320 px, ${px} px font, the map open`);
      }));
    }
  });
}

// Review Focus 3: a program's section row starts with the "you are here" line where the line and the whole row of
// sections fit side by side, and otherwise the line stands on a slim row of its own above them (a pure CSS wrap); on a
// phone it is always its own row. Measured in the page: the line and the first and last section's boxes, the row's
// room, and the last section once the sections' own row is scrolled to its end (the sideways-scrolling row a narrow
// window has; the page itself never scrolls sideways). "fits": the line and the sections' row, each at its own width,
// in the row's room.
const hereRow = (page) => page.evaluate(() => {
  const line = document.querySelector('.fam__here');
  const row = document.querySelector('.fam__line');
  const nav = row.querySelector('.nav');
  const links = [...nav.querySelectorAll('a[data-nav]')];
  const box = (el) => el.getBoundingClientRect();
  const l = box(line);
  const first = box(links[0]);
  const r = box(row);
  const pad = getComputedStyle(row);
  const room = { left: r.left + parseFloat(pad.paddingLeft), width: r.width - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) };
  const fits = l.width + nav.querySelector('ol').scrollWidth <= room.width + 0.5;
  const out = {
    shown: line.checkVisibility(),
    beside: l.right <= first.left + 0.5 && l.top < first.bottom && first.top < l.bottom,
    above: l.bottom <= first.top + 0.5,
    lineLeft: Math.abs(l.left - room.left) <= 0.5,
    fits,
  };
  nav.scrollLeft = nav.scrollWidth;
  const last = box(links.at(-1));
  out.lastReached = last.right <= Math.min(box(nav).right, window.innerWidth) + 0.5 && last.left >= box(nav).left - 0.5;
  nav.scrollLeft = 0;
  return out;
});
const HERE_PROGRAMS = ['hrrp', 'hacrp', 'infections', 'team', 'work-requirement'].map((id) => programById(id).path);
describe('the "you are here" line at the head of the section row', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, { width: 1280, height: 800 });
  for (const path of HERE_PROGRAMS) {
    it(`${path} at 1280 px: beside the sections where both fit, above them otherwise; every section shown`, () => withPage(tabs, { path }, async (page) => {
      const f = await hereRow(page);
      assert.equal(f.shown, true, 'the line shows');
      assert.equal(f.beside, f.fits, `the line ${f.fits ? 'starts the section row' : 'sits on its own row'}`);
      assert.equal(f.above, !f.fits, 'above the sections when it does not fit beside them');
      assert.equal(f.lastReached, true, 'the last section in reach');
      await assertNoSideways(page, `${path} at 1280 px`);
    }));
  }
  // HACRP's sections leave the line room at 1280 px (the line beside them, the rule between): measured 12-14, the only
  // program page whose do at the default font (the others stand under the line at every desktop width, the page's
  // column being 1180 px at most).
  it('the HACRP page at 1280 px: the line starts the section row', () => withPage(tabs, { path: programById('hacrp').path }, async (page) => {
    assert.equal((await hereRow(page)).beside, true);
  }));
  const wr = programById('work-requirement').path;
  it(`${wr} from 900 to 1240 px: the line on its own row above the sections, the last section in reach, no sideways scroll`, () => withPage(tabs, { path: wr }, async (page) => {
    for (const width of [900, 1000, 1100, 1240]) {
      await page.setViewportSize({ width, height: 800 });
      await settle(page);
      const f = await hereRow(page);
      assert.deepEqual({ above: f.above, beside: f.beside, lastReached: f.lastReached }, { above: true, beside: false, lastReached: true }, `${width} px`);
      await assertNoSideways(page, `${wr} at ${width} px`);
    }
  }));
  for (const path of HERE_PROGRAMS) {
    it(`${path} at 390 px: the line a row of its own, the last section in reach`, () => withPage(tabs, { path }, async (page) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await settle(page);
      const f = await hereRow(page);
      assert.deepEqual({ shown: f.shown, above: f.above, lineLeft: f.lineLeft, lastReached: f.lastReached }, { shown: true, above: true, lineLeft: true, lastReached: true });
      await assertNoSideways(page, `${path} at 390 px`);
    }));
  }
});
describe('the "you are here" line with a 24 px default font', { concurrency: CONCURRENCY, skip: fontSkip(24) }, () => {
  const tabs = useContext(shared, { width: 1100, height: 800 });
  const wr = programById('work-requirement').path;
  it(`${wr} at 1100 and 320 px: the line above the sections, the last in reach, no sideways scroll`, () => withPage(tabs, { path: wr, prepare: fontOf(24) }, async (page) => {
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), '24px', 'the default font took');
    for (const width of [1100, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await settle(page);
      const f = await hereRow(page);
      assert.deepEqual({ shown: f.shown, above: f.above, lastReached: f.lastReached }, { shown: true, above: true, lastReached: true }, `${width} px`);
      await assertNoSideways(page, `${wr} at ${width} px, 24 px font`);
    }
  }));
});

describe('at 1280 px', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared);

  // The space between a page's last words and the footer's rule: the footer's own room, give or take.
  const endBand = (page) => page.evaluate(() => {
    const leaves = [...document.querySelector('main').querySelectorAll('*')]
      .filter((el) => el.children.length === 0 && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    const last = Math.max(...leaves.map((el) => el.getBoundingClientRect().bottom));
    return Math.round(document.querySelector('.foot > .wrap').getBoundingClientRect().top - last);
  });
  for (const [what, path] of [['a placeholder page', programById('pi').path], ['the HVBP placeholder', ofType('coming').path], ['a hospital page', ofType('hub-hospital-cut').path], ['a Readmissions hospital page', ofType('hrrp-hospital-cut').path], ['the Readmissions program page', ofType('hrrp-program').path]]) {
    it(`${what} ends without a wide empty band before the footer`, () => withPage(tabs, { path }, async (page) => {
      const band = await endBand(page);
      assert.ok(band <= FOOT_ROOM + SLACK, `${band} px between its last words and the footer's rule`);
    }));
  }
});

describe('a hospital page with scripts off', () => {
  const tabs = useContext(shared, { javaScript: false });
  it('offers no what-if it cannot run: no button to it, the section headed by what it shows, what needs JavaScript said', () => withPage(tabs, { path: ofType('hub-hospital-cut').path }, async (page) => {
    const s = await page.evaluate(() => ({
      button: document.querySelector('.hh__wbtn').checkVisibility(),
      heading: document.getElementById('whatif-h').innerText.trim(),
      kicker: document.querySelector('.hh__sechead .kicker').checkVisibility(),
      lines: [...document.querySelectorAll('.hh__noscript')].filter((p) => p.checkVisibility()).length,
    }));
    assert.deepEqual(s, { button: false, heading: 'Every program, among its peers', kicker: false, lines: 2 });
  }));

  // With scripts off nothing moves the state's outline clear of the words (sites/hacrp/client/record.js), so the HACRP
  // record card shows the outline and leaves out the dot and its halo rather than let them sit on a field's words.
  for (const sample of HACRP_PAGES) {
    it(`the HACRP record card (${sample.name}) shows the state's outline without its dot`, () => withPage(tabs, { path: sample.path }, async (page) => {
      const s = await page.evaluate(() => {
        const wm = document.querySelector('.hosp__wm');
        const shown = (el) => el !== null && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
        return wm && { outline: shown(wm.querySelector('.chart-geo-state')), dot: shown(wm.querySelector('.chart-geo-dot')), halo: shown(wm.querySelector('.chart-geo-halo')), seen: getComputedStyle(wm).opacity };
      });
      if (s) assert.deepEqual(s, { outline: true, dot: false, halo: false, seen: '1' });
    }));
  }
});
