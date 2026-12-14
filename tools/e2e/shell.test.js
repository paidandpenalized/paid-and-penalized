// The shell's script (web/client/shell.js) in a real browser, on a phone and on a desktop: the sticky header stays
// modest on a phone (at most MAX_STICKY px, on hub pages, a program page and a hospital's page), every bar holds a search, the
// find button is there exactly when it does and that search opens and closes by touch and by Escape, the followed
// hospital in ?h= fills the chip and points the header's links (All Programs and every program map link, the map never
// opened) and the wordmark at it (and a malformed, markup or unknown value changes nothing), its place is held from the
// first paint so nothing under the header moves as it fills, a hospital's own page shows
// its chip from the server and its links carry it, a long name gives way in the chip's own row at every width,
// the family search on a hub page opens a state, a hospital's page across the programs answers 200 from the family
// search's result and from the chip's name, the theme button flips the theme and says so (and a hub page's own
// stylesheet, linked after the shared one, follows it, the system's dark setting and print), the choice carries to the
// tab's next pages from their first frame (a new tab, or a browser that blocks storage, follows the device), and the
// header's group tabs and the dropdown each opens (web/render/shell.js groupTabs) and the phone's program map
// (programMap): the row fits and marks the current group, each group's tab opens only its own dropdown, under that tab,
// pressed again closes it and another tab switches to its own, Escape and a click elsewhere close it, the keyboard goes
// from a tab through its dropdown's links and back to that tab, screen readers hear each tab by its group's name, the
// phone's Menu opens the full map as a sheet with the extras, a tablet to 56em (896 px) wears the phone's header, the
// right-most dropdown stays in the window near that split, a followed hospital's chip ends the tab row under the search
// (or takes a row of its own under the tabs, never over them; its name at least 120 px from 897 to 1440 px) with the
// extras always in the bar, the standalone sites show a ↗, with scripts off a tab
// still opens and closes its dropdown, and in a browser without popovers (simulated) the header stays its usual height
// with no dropdown or map in it.
// Runs against dist/ (make build) or any URL (E2E_BASE_URL); see site.js. CI's logs are public, so no message or assertion
// here prints a hospital's name, CCN or figure: they say what was checked.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STATUS_CODES } from '../../web/client/hub-asset.js';
import { money } from '../../web/client/format.js';
import { tabHref, withFollow } from '../../web/client/follow.js';
import { FOLLOW_LINKS } from '../../web/client/shell.js';
import { COPY } from '../../web/copy.js';
import { COPY as NAV, glossOf } from '../../web/nav-copy.js';
import { LISTED_PROGRAMS, PHYSICIAN_ADVISORS_PATH, SITE, STANDALONE_SITES, abBeside, hospitalPathOf, navGroups, navState, programById } from '../../web/site.js';
import { PROGRAM_PATH } from '../ci/page-types.js';
import { CONCURRENCY, ENGINE, TAB_KEYS, assertAnswered, assertNoSideways, assertQuiet, clickInPlace, eventually, fetchesOf, fontOf, fontSkip, newPage, popoverOpen, settle, useBrowser, useContext, visit, withPage } from './lib.js';
import { hospitalSample, hubHospitalSample } from './site.js';

const shared = useBrowser();

// The tallest the sticky header (the bar, the followed hospital's row, a program's "you are here" line and its section
// menu) may be on a phone: the spec's modest total (about 128 px, with room for a pixel's rounding and a taller section
// menu), raised on purpose by round 2's "you are here" line, which on a phone always stands on a slim row of its own
// (spec Round 2 #2: about 22 px): 151 px measured on macOS (Chromium and Firefox, a hospital followed). On Linux CI,
// which measures text a little differently, a text line's more room (about 16 px): a line that wraps there and not here
// (the "you are here" line wraps inside its row on a phone) must not fail the build, while a row that doubles (the bar,
// the chip's row, the section menu) still does.
const MAX_STICKY = process.env.CI ? 170 : 154;
// The one-row bar a phone's header has: 50 px, with a pixel for rounding.
const BAR = 51;
const PHONE = { width: 390, height: 844 };

// A hospital's page on a program site (one CMS cut): its header follows the hospital.
const HOSPITAL = hospitalSample('hospital-cut').path;
// The front page (its story fetches the hub's asset to draw its dots), another hub page, a placeholder for a program
// without a site here, the program page and a hospital's page there: each wears the same header, [the name a test's
// title gives it, path].
const PLACEHOLDER = programById('hvbp').path;
const PATHS = [['hub page', '/'], ['hub page', SITE.pages.about], ['placeholder', PLACEHOLDER], ['program page', PROGRAM_PATH], ['hospital page', HOSPITAL]];

// The hub's asset as the page's header names it, fetched in the page: its fiscal year and its rows as { ccn, name, net,
// inHrrp, status }, so the test needs no hospital of its own (and prints none). Call it after any check that the asset was
// not fetched.
const hubRows = (page) => page.evaluate(async () => {
  const asset = await (await fetch(document.querySelector('.topbar').dataset.hubSrc)).json();
  const at = (c) => asset.cols.indexOf(c);
  return { fy: asset.fy, rows: asset.rows.map((r) => ({ ccn: r[at('ccn')], name: r[at('name')], net: r[at('net')], inHrrp: r[at('inHrrp')], status: r[at('status')] })) };
});

// The header's groups as it shows them (each shown group's label and its live and under-construction programs), and
// those programs in the map's order.
const GROUPS = navGroups();
const MAP_PROGRAMS = GROUPS.flatMap((g) => g.programs);

// The header's links that follow a hospital (FOLLOW_LINKS: the group row's All Programs, each group dropdown's programs,
// then the program map's All Programs and its programs, all in group order), as the page holds them, any popover open
// or not.
const hrefsOf = (page) => page.evaluate((selector) => [...document.querySelectorAll(selector)].map((a) => a.getAttribute('href')), FOLLOW_LINKS);
// Those links, All Programs' address all and each program's program(p), in that order.
const followLinks = (all, program) => [all, ...MAP_PROGRAMS.map(program), all, ...MAP_PROGRAMS.map(program)];
// Those links as the server writes them with no hospital followed.
const UNFOLLOWED = followLinks('/', (p) => p.path);
// The links' names in that order, for a failure to say which link is wrong without printing its address (a followed
// hospital's CCN).
const LINK_NAMES = ['the row\'s All Programs', ...MAP_PROGRAMS.map((p) => `the dropdown's ${p.id}`), 'the map\'s All Programs', ...MAP_PROGRAMS.map((p) => `the map's ${p.id}`)];
// Asserts the header's links (hrefsOf) are want, naming the links that differ, never their addresses.
const assertLinks = (got, want, what) => {
  assert.equal(got.length, want.length, `${what}: ${got.length} links, not ${want.length}`);
  const wrong = LINK_NAMES.filter((_, i) => got[i] !== want[i]);
  assert.deepEqual(wrong, [], `${what}: links not where they should go`);
};
// How many times the page has fetched the hub's asset.
const assetFetches = (page) => fetchesOf(page, 'hub-hospitals');

// What the header shows: its height, the bar's, whether the find button shows and whether the bar holds a search form.
const headerFacts = (page) => page.evaluate(() => {
  const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
  return {
    header: box('.topbar').height,
    bar: box('.fam__bar').height,
    find: document.querySelector('.fam__find').checkVisibility(),
    barSearch: document.querySelector('.fam__end form#omni') !== null,
  };
});

// Whether the program map is open.
const mapOpen = (page) => popoverOpen(page, 'pmap');
// What an open popover shows (the program map, or a group's dropdown: id): the labels over its parts and its links,
// each { program (data-program, or null), href, height }, as a reader sees them (hidden ones left out); and its box
// against the window.
const mapShows = (page, id = 'pmap') => page.evaluate((i) => {
  const map = document.getElementById(i);
  const shown = (el) => el.checkVisibility();
  const box = map.getBoundingClientRect();
  return {
    labels: [...map.querySelectorAll(':scope > p, section > p')].filter(shown).map((p) => p.textContent),
    links: [...map.querySelectorAll('a')].filter(shown).map((a) => ({ program: a.dataset.program ?? null, href: a.getAttribute('href'), height: a.getBoundingClientRect().height, current: a.getAttribute('aria-current') })),
    box: { top: box.top, left: box.left, right: box.right, bottom: box.bottom },
    window: { width: window.innerWidth, height: window.innerHeight },
    sideways: map.scrollWidth > map.clientWidth + 0.5,
  };
}, id);
// The groups whose dropdown is open (their ids), in the row's order.
const openMenus = (page) => page.evaluate(() => [...document.querySelectorAll('.gmenu')].filter((m) => m.matches(':popover-open')).map((m) => m.id.slice(2)));
// A group's tab, as a locator.
const tabOf = (page, g) => page.locator(`.groups button[data-group="${g.id}"]`);
// A point in the page that is no control and not in an open popover, for a click elsewhere: on the bar's empty stretch
// (a phone's map is a sheet down to the window's foot) or, on a wider screen, under the open popover. Throws when there
// is none.
const outsidePoint = (page) => page.evaluate(() => {
  const bar = document.querySelector('.fam__bar').getBoundingClientRect();
  const open = document.querySelector('[popover]:popover-open')?.getBoundingClientRect() ?? bar;
  const rows = [bar.top + bar.height / 2, Math.min(open.bottom + 24, window.innerHeight - 8)];
  for (const y of rows) {
    for (let x = 8; x < window.innerWidth - 8; x += 12) {
      const el = document.elementFromPoint(x, y);
      if (el && !el.closest('a, button, input, label, select, textarea, summary, [tabindex], [popover]')) return { x, y };
    }
  }
  throw new Error('no point outside the popover to click');
});
const clickOutside = async (page) => {
  const { x, y } = await outsidePoint(page);
  await page.mouse.click(x, y);
};
// Presses a button or follows a link from the keyboard (focus, then Enter), which every engine's automation delivers, for
// the tests whose subject is not the pointer.
const pressKey = async (locator) => {
  await locator.focus();
  await locator.page().keyboard.press('Enter');
};

describe('the header on a phone', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, PHONE);

  for (const [name, path] of PATHS) {
    it(`${name}: the sticky header is at most ${MAX_STICKY} px tall, the bar one row, and the find button shows exactly when the bar holds a search, which every page's bar does; with no ?h= only the front page's story fetches the hub's asset`, () => withPage(tabs, { path, watched: true }, async (page, { seen }) => {
      const facts = await headerFacts(page);
      assert.ok(facts.header <= MAX_STICKY, `the header is ${facts.header} px tall`);
      assert.ok(facts.bar <= BAR, `the bar is ${facts.bar} px tall, not one row`);
      assert.equal(facts.barSearch, true, 'the bar holds a search');
      assert.equal(facts.find, facts.barSearch, 'the find button shows iff the bar holds a search form');
      await assertNoSideways(page, name);
      // A hub page's family search loads its list on first focus, and only a ?h= makes the shell look a hospital up; the
      // front page's story fetches the asset once, to draw.
      assert.equal(await assetFetches(page), path === '/' ? 1 : 0, 'the hub asset fetched only by the story');
      await assertQuiet(seen, 'header');
    }));
  }

  for (const [name, path] of [['program page', PROGRAM_PATH], ['hub page', SITE.pages.about]]) it(`${name}: the bar's search is behind the find button, which opens it as a row under the bar and closes it again, by touch and by Escape`, () => withPage(tabs, { path, watched: true }, async (page, { seen }) => {
    const find = page.locator('.fam__find');
    const bar = page.locator('.fam__end form#omni');
    const input = bar.getByRole('combobox');
    assert.equal(await find.isVisible(), true);
    assert.equal(await bar.isVisible(), false, 'the search waits behind the button');
    assert.equal(await find.getAttribute('aria-expanded'), 'false');
    const before = await find.boundingBox();
    assert.ok(before.width >= 44 && before.height >= 44, 'a 44 px target');

    await find.click();
    assert.equal(await find.getAttribute('aria-expanded'), 'true');
    assert.equal(await bar.isVisible(), true);
    assert.equal(await input.evaluate((el) => document.activeElement === el), true, 'the box has focus');
    const open = await find.boundingBox();
    assert.deepEqual([open.x, open.y], [before.x, before.y], 'the button stays where it was');
    assert.ok((await bar.boundingBox()).y > open.y + open.height - 1, 'the search is a row of its own under the button');

    // The first Escape closes the box's list, as it does anywhere; the next closes the row and returns to the button.
    await input.pressSequentially('a');
    await page.waitForFunction(() => document.querySelector('.fam__end form#omni [role="combobox"]').getAttribute('aria-expanded') === 'true');
    await page.keyboard.press('Escape');
    assert.equal(await input.getAttribute('aria-expanded'), 'false');
    assert.equal(await find.getAttribute('aria-expanded'), 'true', 'the list closed, not the row');
    await page.keyboard.press('Escape');
    assert.equal(await find.getAttribute('aria-expanded'), 'false');
    assert.equal(await bar.isVisible(), false);
    assert.equal(await find.evaluate((el) => document.activeElement === el), true, 'focus returns to the button');
    await find.click();
    await find.click();
    assert.equal(await bar.isVisible(), false, 'the button closes it too');
    await assertQuiet(seen, 'phone search');
  }));

  // No tab row and no extras in a phone's bar: the Menu button opens the one program map as a sheet under the bar, its
  // whole list a reader's to scroll: All Programs, each shown group's label over its programs, then For Physician
  // Advisors and the standalone sites under their label, each line a 44 px target. The current program is marked. The
  // Menu button, Escape and a tap on the bar each close it.
  it('the Menu button opens the program map as a sheet: All Programs, each group\'s programs, the extras; Menu, Escape and a tap on the bar close it', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const menu = page.locator('.fam__menu');
    assert.equal(await page.locator('.groups').isVisible(), false, 'no tab row on a phone');
    assert.equal(await page.locator('.fam__extras').isVisible(), false, 'no extras in the bar');
    assert.equal(await menu.isVisible(), true, 'the Menu button shows');
    assert.equal((await menu.textContent()).trim(), NAV.menu);
    const button = await menu.boundingBox();
    assert.ok(button.width >= 44 && button.height >= 44, 'a 44 px target');
    assert.equal(await mapOpen(page), false, 'the map starts closed');

    await clickInPlace(menu);
    await eventually(() => mapOpen(page), 'the Menu button opens the map');
    const f = await mapShows(page);
    assert.deepEqual(f.labels, [...GROUPS.map((g) => g.label), NAV.standaloneSites], 'each group\'s label, then the standalone sites\'');
    assert.deepEqual(f.links.map((l) => l.href), ['/', ...MAP_PROGRAMS.map((p) => p.path), PHYSICIAN_ADVISORS_PATH, ...STANDALONE_SITES.map((s) => s.url)], 'All Programs, the programs in group order, For Physician Advisors, the standalone sites');
    assert.deepEqual(f.links.filter((l) => l.height < 44).map((l) => l.href), [], 'every line a 44 px target');
    assert.equal(await page.locator('#pmap a[aria-current="page"]').getAttribute('data-program'), 'hacrp', 'the current program is marked');
    assert.ok(f.box.left >= -0.5 && f.box.right <= f.window.width + 0.5 && !f.sideways, 'the sheet stays inside the window and nothing in it runs sideways');
    assert.ok(f.box.top >= (await page.locator('.fam__bar').boundingBox()).y + 40, 'the sheet hangs under the bar');
    assert.equal(await page.locator('#pmap a[target="_blank"]').count(), STANDALONE_SITES.length, 'the standalone sites open in a new tab');

    await clickInPlace(menu);
    await eventually(async () => !(await mapOpen(page)), 'the Menu button closes it');
    await clickInPlace(menu);
    await eventually(() => mapOpen(page), 'and opens it again');
    await page.keyboard.press('Escape');
    await eventually(async () => !(await mapOpen(page)), 'Escape closes it');
    await clickInPlace(menu);
    await eventually(() => mapOpen(page), 'and opens it again');
    await clickOutside(page);
    await eventually(async () => !(await mapOpen(page)), 'a tap on the bar closes it');
    await assertNoSideways(page, 'the phone menu');
    await assertQuiet(seen, 'the phone menu');
  }));

  // The Readmissions program page's menu runs past a phone's width by its third item, so opening there scrolls the menu.
  it('a program page opened at its third section: the section menu marks that item and scrolls it whole into view, and the page stays at the section', async () => {
    const path = programById('hrrp').path;
    await withPage(tabs, { path, watched: true }, async (page, { seen }) => {
      const third = await page.evaluate(() => document.querySelectorAll('.topbar .nav a[data-nav]')[2]?.dataset.nav);
      assert.ok(third, 'the menu has a third item');
      await page.goto('about:blank');
      await visit(page, tabs.base, `${path}#${third}`);
      await settle(page);
      const facts = () => page.evaluate((id) => {
        const nav = document.querySelector('.topbar .nav');
        const marked = nav.querySelector('a[aria-current="true"]');
        const n = nav.getBoundingClientRect();
        const m = marked.getBoundingClientRect();
        const sticky = parseFloat(document.documentElement.style.getPropertyValue('--sticky-top'));
        return { marked: marked.dataset.nav, left: m.left - n.left, right: n.right - m.right, scrollLeft: nav.scrollLeft, y: window.scrollY, top: document.getElementById(id).getBoundingClientRect().top - sticky };
      }, third);
      const f = await facts();
      assert.equal(f.marked, third, 'the third item is marked');
      assert.ok(f.scrollLeft > 0, 'the menu scrolled sideways to it');
      assert.ok(f.left >= -0.5 && f.right >= -0.5, `the marked item is whole in the menu (${Math.round(f.left)} px from its left, ${Math.round(f.right)} px from its right)`);
      assert.ok(Math.abs(f.top) <= 2, `the section's top stays under the header (${f.top.toFixed(1)} px off)`);
      await settle(page);
      await settle(page);
      assert.equal((await facts()).y, f.y, 'the menu\'s scroll leaves the page where it was');
      await assertQuiet(seen, 'a program page opened at its third section');
    });
  });
});

// A keyboard in the header on a phone: it passes the Menu button (the closed map's links take no focus) and goes through
// a program's numbered section menu, the one row that scrolls sideways there, where each item that takes the focus is
// scrolled whole into its row, so the ring and the words show (WCAG 2.4.11). At 390 and at 320 px (a desktop zoomed to
// 400%).
for (const width of [390, 320]) {
  describe(`the header by keyboard at ${width} px`, () => {
    const tabs = useContext(shared, { width, height: 844 });
    it('the focus passes the Menu button, not the closed map, and every section link it reaches is whole in its row', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
      const seenIn = { menu: 0, map: 0, nav: 0 };
      let entered = false;
      for (let k = 0; k < 40; k++) {
        await page.keyboard.press(TAB_KEYS.next);
        const f = await page.evaluate(() => {
          const a = document.activeElement;
          if (a?.closest('#pmap')) return { inHeader: true, at: 'map' };
          if (a?.matches('.fam__menu')) return { inHeader: true, at: 'menu' };
          const row = a?.closest('.nav');
          if (!row) return { inHeader: Boolean(a?.closest('header.fam')) };
          const r = row.getBoundingClientRect();
          const b = a.getBoundingClientRect();
          return { inHeader: true, at: 'nav', name: a.textContent.trim(), left: b.left - r.left, right: r.right - b.right };
        });
        // From the skip link into the header, through it, and out into the page.
        if (!f.inHeader && entered) break;
        entered = entered || f.inHeader;
        if (!f.at) continue;
        seenIn[f.at] += 1;
        if (f.at === 'nav') assert.ok(f.left >= -0.5 && f.right >= -0.5, `"${f.name}" in the section menu: ${Math.round(f.left)} px from its left, ${Math.round(f.right)} px from its right`);
      }
      assert.ok(seenIn.menu === 1 && seenIn.map === 0 && seenIn.nav >= 4, `the focus passed the Menu button once, no map link, and the section menu (${JSON.stringify(seenIn)})`);
      await assertQuiet(seen, `the header by keyboard at ${width} px`);
    }));
  });
}

// The narrowest phones (320 px, or a desktop zoomed to 400%): the chip is a row of its own under the bar and gives the
// hospital's name the room, its net on a line under it, so a long name still reads as more than a few letters; the bar
// stays one row.
describe('the chip on a 320 px phone', () => {
  const tabs = useContext(shared, { width: 320, height: 640 });
  it('names the hospital in more than a few letters, its net under the name, the chip one row of its own under a one-row bar', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const { rows } = await hubRows(page);
    const row = rows.find((r) => r.status === STATUS_CODES.estimated && r.name.length >= 30);
    await visit(page, tabs.base, `${PROGRAM_PATH}?h=${row.ccn}`);
    const chip = page.locator('[data-chip]');
    await chip.waitFor({ state: 'visible' });
    const f = await page.evaluate(() => {
      const box = (sel) => document.querySelector(sel).getBoundingClientRect();
      const t = box('.chip__t');
      const v = box('.chip__v');
      return { name: t.width, nameBottom: t.bottom, netTop: v.top, chip: box('.chip').height, chipTop: box('.chip').top, bar: box('.fam__bar').height, barBottom: box('.fam__bar').bottom };
    });
    assert.ok(f.name >= 90, `the name has ${Math.round(f.name)} px (some ten letters or more)`);
    assert.ok(f.netTop >= f.nameBottom - 1, 'the net sits under the name');
    assert.ok(f.chip <= 46, `the chip (${Math.round(f.chip)} px) stays one row`);
    assert.ok(f.chipTop >= f.barBottom - 0.5, 'the chip is a row of its own under the bar');
    assert.ok(f.bar <= BAR, `the bar (${Math.round(f.bar)} px) is one row`);
    await assertNoSideways(page, 'the chip at 320 px');
    await assertQuiet(seen, 'the chip at 320 px');
  }));
});

// The group row's facts: whether it fits (no tab runs past its end; the row's own scroll width counts the full-bleed rule
// drawn under it, so it is not read), whether its tabs stand on one row
// (their feet on the rule, a pixel's rounding apart: the current tab rises 2 px above the others, so tops differ), the
// tabs whose words run past their own box, and the current marks in the row ('all' or a group's id, with the mark's
// kind), in the map (a link's data-program, else its address) and among the bar's extras.
const rowFacts = (page) => page.evaluate(() => {
  const row = document.querySelector('.groups');
  const r = row.getBoundingClientRect();
  const tabs = [...row.querySelectorAll(':scope > .tab')];
  const boxes = tabs.map((t) => t.getBoundingClientRect());
  const mark = (el) => `${el.dataset.group ?? el.dataset.program ?? (el.matches('.groups > a') ? 'all' : el.getAttribute('href'))}:${el.getAttribute('aria-current')}`;
  return {
    tabs: tabs.length,
    shown: tabs.filter((t) => t.checkVisibility()).length,
    past: boxes.filter((b) => b.left < r.left - 0.5 || b.right > r.right + 0.5).length,
    feet: Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.bottom)),
    spill: tabs.filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.textContent),
    row: tabs.filter((t) => t.hasAttribute('aria-current')).map(mark),
    map: [...document.querySelectorAll('#pmap [aria-current]')].map(mark),
    menu: [...document.querySelectorAll('.gmenu [aria-current]')].map(mark),
    extras: [...document.querySelectorAll('.fam__extras [aria-current]')].map(mark),
  };
});
// Asserts the group row fits whole on one row (rowFacts), on a page named what.
const assertRowWhole = (f, what) => {
  assert.equal(f.shown, f.tabs, `${what}: every tab shows`);
  assert.equal(f.past, 0, `${what}: no tab runs past the row's end`);
  assert.ok(f.feet <= 1.5, `${what}: the tabs stand on one row (their feet ${f.feet.toFixed(1)} px apart)`);
  assert.deepEqual(f.spill, [], `${what}: tabs whose words run past their box`);
};

// The pages that mark something current, and what they mark: the family's own pages All Programs (in the row and the
// map), a program's pages (its folder, its placeholder while under construction, a HACRP hospital's page) its group's tab
// ("true": a button, no page) and the program in the map and its group's dropdown ("page"), a hospital's page across the
// programs All Programs,
// a placeholder for a program under consideration (in neither the tabs nor the map) nothing, and the page for physician
// advisors its own link, in the bar and in the map.
const HUB_HOSPITAL = hubHospitalSample('hub-hospital-cut').path;
const CONSIDERED = SITE.programs.find((p) => navState(p) === 'hidden');
const FAMILY = { row: ['all:page'], map: ['hub:page'], menu: [], extras: [] };
const CURRENT = [
  ['the front page', '/', FAMILY],
  ['a hub page', SITE.pages.about, FAMILY],
  ...MAP_PROGRAMS.map((p) => [`${p.id}'s ${navState(p) === 'building' ? 'placeholder' : 'page'}`, p.path, { row: [`${p.group}:true`], map: [`${p.id}:page`], menu: [`${p.id}:page`], extras: [] }]),
  ['a HACRP hospital page', HOSPITAL, { row: ['penalties:true'], map: ['hacrp:page'], menu: ['hacrp:page'], extras: [] }],
  ['a hospital page across the programs', HUB_HOSPITAL, FAMILY],
  ['a program under consideration', CONSIDERED.path, { row: [], map: [], menu: [], extras: [] }],
  ['the page for physician advisors', PHYSICIAN_ADVISORS_PATH, { row: [], map: [`${PHYSICIAN_ADVISORS_PATH}:page`], menu: [], extras: [`${PHYSICIAN_ADVISORS_PATH}:page`] }],
];

// The names an accessibility snapshot gives a locator's links and buttons, [role, name], in order: the snapshot's own
// model of the page, in every engine (Playwright's, not the browser's tree). Engines differ in the spaces they put around
// the screen-reader-only parts; a reader hears none of them.
const namesIn = async (locator) => [...(await locator.ariaSnapshot()).matchAll(/^\s*- (link|button) "([^"]*)"/gm)]
  .map(([, role, name]) => [role, name.replace(/\s+/g, ' ').replace(/ ,/g, ',')]);
// A program map link's name: the program's name, "Under construction" for one whose page is not built yet, then its line:
// its abbreviation unless the name holds it (a scenario's then says so), and what it does (the dot the eye sees between
// them is hidden from a screen reader, which hears a comma).
const linkName = (p) => [p.name, navState(p) === 'building' ? NAV.underConstruction : null, abBeside(p) ?? (p.scenario ? NAV.scenario : null), glossOf(p.id)].filter(Boolean).join(', ');

// On a desktop the group row (All Programs, then a tab per shown group) fits whole on one row on every kind of page and
// marks what the page is; each tab opens only its own dropdown, under that tab; pressed again it closes it, another tab
// switches to its own; Escape and a click elsewhere close it.
describe('the group tabs and their dropdowns on a desktop', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, { width: 1280 });

  for (const [name, path, want] of CURRENT) {
    it(`${name}: the row fits on one row and marks ${want.row.length ? want.row.join(', ') : 'no tab'}; the map marks ${want.map.length ? want.map.join(', ') : 'nothing'}, the dropdowns ${want.menu.length ? want.menu.join(', ') : 'nothing'}`, () => withPage(tabs, { path, watched: true }, async (page, { seen }) => {
      const f = await rowFacts(page);
      assert.equal(f.tabs, GROUPS.length + 1, 'All Programs and a tab per shown group');
      assertRowWhole(f, name);
      assert.deepEqual({ row: f.row, map: f.map, menu: f.menu, extras: f.extras }, want, `${name}: what is marked current`);
      await assertQuiet(seen, name);
    }));
  }

  // A screen reader hears the row as links and buttons named by what they show (the group's label), and each program in
  // a dropdown by its name, its abbreviation unless the name holds it, and "Under construction" while its page is.
  it('names the row\'s tabs by their words and each dropdown link by its program, abbreviation and state', () => withPage(tabs, { path: PROGRAM_PATH }, async (page) => {
    const row = page.getByRole('navigation', { name: COPY.programs });
    assert.deepEqual(await namesIn(row), [['link', COPY.allPrograms], ...GROUPS.map((g) => ['button', g.label])], 'closed dropdowns are heard as nothing');
    for (const g of GROUPS) {
      await pressKey(tabOf(page, g));
      await eventually(async () => (await openMenus(page)).join() === g.id, `${g.id}'s tab opens its dropdown`);
      assert.deepEqual(await namesIn(page.locator(`#g-${g.id}`)), g.programs.map((p) => ['link', linkName(p)]), g.id);
    }
  }));

  // Review Focus 1's pointer half: each tab opens its own group alone, hung from that tab's foot on the rule (from its
  // left edge, or ending at its right edge where the window has no room), inside the window, the group's label over its
  // programs with the current one marked; pressed again it closes; another tab, one open, switches to its own; Escape
  // and a click elsewhere close it.
  it('each group\'s tab opens only its own dropdown, under that tab; pressed again it closes; another tab switches; Escape and a click elsewhere close it', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    for (const g of GROUPS) {
      const tab = await tabOf(page, g).boundingBox();
      await clickInPlace(tabOf(page, g));
      await eventually(async () => (await openMenus(page)).join() === g.id, `${g.id}'s tab opens its own dropdown alone`);
      const f = await mapShows(page, `g-${g.id}`);
      assert.deepEqual(f.labels, [g.label], `${g.id}: its label`);
      assert.deepEqual(f.links.map((l) => l.program), g.programs.map((p) => p.id), `${g.id}: its programs, no others`);
      assert.deepEqual(f.links.filter((l) => l.current).map((l) => l.program), g.programs.some((p) => p.id === 'hacrp') ? ['hacrp'] : [], `${g.id}: the current program marked`);
      assert.ok(Math.abs(f.box.top - (tab.y + tab.height)) <= 3, `${g.id}: it hangs from its tab (${Math.round(f.box.top - tab.y - tab.height)} px off)`);
      assert.ok(Math.abs(f.box.left - tab.x) <= 1 || Math.abs(f.box.right - (tab.x + tab.width)) <= 1, `${g.id}: under its tab, from one of its edges`);
      assert.ok(f.box.left >= -0.5 && f.box.right <= f.window.width + 0.5 && f.box.bottom <= f.window.height + 0.5 && !f.sideways, `${g.id}: inside the window`);
      await clickInPlace(tabOf(page, g));
      await eventually(async () => (await openMenus(page)).length === 0, `${g.id}'s tab, pressed again, closes it`);
    }
    const [first, second] = GROUPS;
    await clickInPlace(tabOf(page, first));
    await eventually(async () => (await openMenus(page)).join() === first.id, 'the first tab opens its dropdown');
    await clickInPlace(tabOf(page, second));
    await eventually(async () => (await openMenus(page)).join() === second.id, 'another tab, one open, switches to its own alone');
    await settle(page);
    assert.deepEqual(await openMenus(page), [second.id], 'and stays so');
    await page.keyboard.press('Escape');
    await eventually(async () => (await openMenus(page)).length === 0, 'Escape closes it');
    await clickInPlace(tabOf(page, first));
    await eventually(async () => (await openMenus(page)).join() === first.id, 'it opens again');
    await clickOutside(page);
    await eventually(async () => (await openMenus(page)).length === 0, 'a click elsewhere closes it');
    // The keyboard does the same: Enter on an open dropdown's tab closes it.
    await pressKey(tabOf(page, first));
    await eventually(async () => (await openMenus(page)).join() === first.id, 'Enter opens it');
    await page.keyboard.press('Enter');
    await eventually(async () => (await openMenus(page)).length === 0, 'Enter again closes it');
    assert.equal(await mapOpen(page), false, 'the phone\'s map never opens on a desktop');
    await assertQuiet(seen, 'the group dropdowns');
  }));

  // The bar's extras on a desktop: For Physician Advisors, and the Tools button, which opens the standalone sites under
  // their label, each opening in a new tab, with a ↗ the eye sees and a screen reader does not hear.
  it('the bar\'s extras: For Physician Advisors and the Tools list of standalone sites', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const extras = page.locator('.fam__extras');
    assert.equal(await extras.getByRole('link', { name: NAV.forPhysicianAdvisors }).getAttribute('href'), PHYSICIAN_ADVISORS_PATH);
    await pressKey(extras.getByRole('button', { name: NAV.tools }));
    const list = page.locator('#ptools');
    await eventually(() => list.evaluate((el) => el.matches(':popover-open')), 'Tools opens its list');
    assert.equal((await list.locator('p').textContent()).trim(), NAV.standaloneSites);
    const links = await list.locator('a').evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href'), target: a.target, shown: a.checkVisibility() })));
    assert.deepEqual(links, STANDALONE_SITES.map((s) => ({ href: s.url, target: '_blank', shown: true })));
    assert.deepEqual(await arrows(list), STANDALONE_SITES.map(() => true), 'each standalone site shows a ↗');
    assert.deepEqual(await namesIn(list), STANDALONE_SITES.map((s) => ['link', `${s.name}${COPY.newTab}`]), 'and its name has no arrow in it');
    await page.keyboard.press('Escape');
    await eventually(async () => !(await list.evaluate((el) => el.matches(':popover-open'))), 'Escape closes it');
    await assertQuiet(seen, 'the Tools list');
  }));
});

// Whether each link under a locator ends in the ↗ (a standalone site's cue, drawn after its words).
const arrows = (locator) => locator.locator('a').evaluateAll((as) => as.map((a) => getComputedStyle(a, '::after').content.includes('\u2197')));

// Review Focus 1, a keyboard alone, in every engine: Tab to a group's tab, Enter opens its dropdown alone, Tab goes
// through its links and on out of it, Shift+Tab back in, Escape from inside closes it and puts the focus back on its
// tab; Enter on another tab, one open, opens that one alone.
describe('a group\'s dropdown by keyboard', () => {
  const tabs = useContext(shared, { width: 1280 });
  // What has the focus: a group's tab, a dropdown's link (its program) or something else.
  const focused = (page) => page.evaluate(() => {
    const a = document.activeElement;
    if (a?.closest('.gmenu')) return `menu:${a.dataset.program}`;
    if (a?.matches('.groups button[data-group]')) return `tab:${a.dataset.group}`;
    if (a?.matches('.groups > a')) return 'tab:all';
    return `other:${a?.localName}`;
  });
  for (const at of [0, GROUPS.length - 1]) {
    const g = GROUPS[at];
    const other = GROUPS[at === 0 ? 1 : 0];
    it(`${g.label}: Tab to its tab, Enter opens its dropdown, Tab walks its links, Escape closes it and the focus is back on the tab; another tab's Enter switches`, () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
      await page.locator('.groups > a.tab').focus();
      for (let k = 0; k <= at; k++) await page.keyboard.press(TAB_KEYS.next);
      assert.equal(await focused(page), `tab:${g.id}`, 'Tab reaches the group\'s tab (closed dropdowns take no focus)');
      await page.keyboard.press('Enter');
      await eventually(async () => (await openMenus(page)).join() === g.id, 'Enter opens its dropdown alone');
      // From the tab, Tab goes into the open dropdown and through its links, then on out of it.
      const walk = [];
      let after = null;
      for (let k = 0; k < g.programs.length + 2; k++) {
        await page.keyboard.press(TAB_KEYS.next);
        after = await focused(page);
        if (!after.startsWith('menu:')) break;
        walk.push(after.slice(5));
      }
      assert.deepEqual(walk, g.programs.map((p) => p.id), 'Tab walks its links in order');
      if (at < GROUPS.length - 1) {
        assert.equal(after, `tab:${GROUPS[at + 1].id}`, 'and goes on to the next tab');
      } else {
        // The last tab's dropdown: Tab on out of the row closes it, so the focus is never under it (WCAG 2.2 2.4.11).
        assert.ok(!after.startsWith('tab:'), `the focus leaves the tab row (${after})`);
        await eventually(async () => (await openMenus(page)).length === 0, 'Tab out of the row closes the dropdown');
        assert.equal(await focusSeen(page), true, 'the focused element is not under a dropdown');
        await page.keyboard.press(TAB_KEYS.back);
        assert.equal(await focused(page), `tab:${g.id}`, 'Shift+Tab comes back to its tab, the dropdown closed');
        await page.keyboard.press('Enter');
        await eventually(async () => (await openMenus(page)).join() === g.id, 'Enter opens it again');
        for (let k = 0; k < g.programs.length; k++) await page.keyboard.press(TAB_KEYS.next);
        // Shift+Tab from its last link stays in the row (its previous link, or its tab), so the dropdown stays open.
        await page.keyboard.press(TAB_KEYS.back);
        assert.deepEqual(await openMenus(page), [g.id], 'Shift+Tab within the row keeps it open');
      }
      await page.keyboard.press(at < GROUPS.length - 1 ? TAB_KEYS.back : TAB_KEYS.next);
      assert.equal(await focused(page), `menu:${g.programs.at(-1).id}`, 'the focus is back on its last link');
      assert.deepEqual(await openMenus(page), [g.id], 'moving within the row keeps it open');
      await page.keyboard.press('Escape');
      await eventually(async () => (await openMenus(page)).length === 0, 'Escape closes it');
      assert.equal(await focused(page), `tab:${g.id}`, 'the focus is back on its tab');
      // Open again, then another tab's Enter: that one opens and the first closes.
      await page.keyboard.press('Enter');
      await eventually(async () => (await openMenus(page)).join() === g.id, 'Enter opens it again');
      await tabOf(page, other).focus();
      await page.keyboard.press('Enter');
      await eventually(async () => (await openMenus(page)).join() === other.id, 'another tab\'s Enter opens its own and closes the first');
      await assertQuiet(seen, `the dropdown by keyboard from ${g.id}`);
    }));
  }
  // The first group's dropdown open, the keyboard Tabs on through the other tabs and out of the row into the section
  // menu: the dropdown closes as the focus leaves the row, so no section link is under it.
  it(`${GROUPS[0].label} open, Tab on out of the tab row: the dropdown closes and the focused section is in sight`, () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    await pressKey(tabOf(page, GROUPS[0]));
    await eventually(async () => (await openMenus(page)).join() === GROUPS[0].id, 'Enter opens its dropdown');
    let at = await focused(page);
    for (let k = 0; k < 20 && (at.startsWith('tab:') || at.startsWith('menu:')); k++) {
      await page.keyboard.press(TAB_KEYS.next);
      at = await focused(page);
      if (at.startsWith('tab:') || at.startsWith('menu:')) assert.deepEqual(await openMenus(page), [GROUPS[0].id], `still open at ${at}`);
    }
    assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest('.nav'))), true, `the focus is in the section menu (${at})`);
    await eventually(async () => (await openMenus(page)).length === 0, 'the dropdown closed');
    assert.equal(await focusSeen(page), true, 'the focused section link is not under a dropdown');
    await assertQuiet(seen, 'Tab out of the tab row');
  }));
});

// Whether the focused element is the one a point at its centre hits (no popover lies over it).
const focusSeen = (page) => page.evaluate(() => {
  const a = document.activeElement;
  const r = a.getBoundingClientRect();
  return a.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
});

// What a screen reader hears of a group's tab, from the browser's own accessibility tree (Chromium's, read through its
// protocol; Playwright's snapshot, which every engine has, models no popover's state): its name is its group's label, and
// its expanded state follows its own dropdown (a popovertarget button is expanded while its popover is open), never an
// aria-expanded a script must keep. Chromium only: the other engines' trees can't be read from a test.
describe('a group\'s tab to a screen reader', { skip: ENGINE !== 'chromium' && 'the browser\'s accessibility tree is read through Chromium\'s protocol' }, () => {
  const tabs = useContext(shared, { width: 1280 });
  it('is a button named by its group, collapsed while its dropdown is closed and expanded while it is open', () => withPage(tabs, { path: PROGRAM_PATH }, async (page) => {
    const cdp = await page.context().newCDPSession(page);
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const heard = async (group) => {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `.groups button[data-group="${group}"]` });
      const [node] = (await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes;
      const expanded = node.properties?.find((p) => p.name === 'expanded')?.value.value ?? null;
      return { role: node.role.value, name: node.name.value, expanded };
    };
    for (const g of GROUPS) assert.deepEqual(await heard(g.id), { role: 'button', name: g.label, expanded: false }, `${g.id}, its dropdown closed`);
    await page.locator('.groups > a.tab').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await eventually(async () => (await openMenus(page)).join() === GROUPS[0].id, 'its dropdown opens');
    assert.deepEqual(await heard(GROUPS[0].id), { role: 'button', name: GROUPS[0].label, expanded: true }, 'the tab whose dropdown is open');
    assert.equal((await heard(GROUPS[1].id)).expanded, false, 'another group\'s tab stays collapsed');
    await page.keyboard.press('Escape');
    await eventually(async () => (await openMenus(page)).length === 0, 'its dropdown closes');
    assert.equal((await heard(GROUPS[0].id)).expanded, false, 'collapsed again');
  }));
});

// Review Focus 5: to 56em (896 px at the default size) a tablet wears the phone's header: no tab row and no extras in the
// bar, the Menu button opening the full program map with the extras at its end. Just past it (897 px) the tab row and the
// extras are in the bar and the Menu button is gone.
describe('the header on a tablet', () => {
  const tabs = useContext(shared, { width: 641 });
  it('at 641, 800 and 896 px the phone\'s header: the Menu opens the full map, the extras at its end; at 897 px the tab row and the extras', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    for (const width of [641, 800, 896]) {
      const at = `${width} px`;
      await page.setViewportSize({ width, height: 800 });
      await settle(page);
      assert.equal(await page.locator('.groups').isVisible(), false, `${at}: no tab row`);
      assert.equal(await page.locator('.fam__extras').isVisible(), false, `${at}: no extras in the bar`);
      const menu = page.locator('.fam__menu');
      assert.equal(await menu.isVisible(), true, `${at}: the Menu button shows`);
      await pressKey(menu);
      await eventually(() => mapOpen(page), `${at}: the Menu opens the map`);
      const f = await mapShows(page);
      assert.deepEqual(f.links.map((l) => l.href), ['/', ...MAP_PROGRAMS.map((p) => p.path), PHYSICIAN_ADVISORS_PATH, ...STANDALONE_SITES.map((s) => s.url)], `${at}: All Programs, the programs, For Physician Advisors, the standalone sites`);
      assert.ok(f.box.left >= -0.5 && f.box.right <= f.window.width + 0.5 && !f.sideways, `${at}: the sheet inside the window`);
      await page.keyboard.press('Escape');
      await eventually(async () => !(await mapOpen(page)), `${at}: Escape closes it`);
      await assertNoSideways(page, at);
    }
    await page.setViewportSize({ width: 897, height: 800 });
    await settle(page);
    assert.equal(await page.locator('.fam__extras').isVisible(), true, '897 px: the extras in the bar');
    assert.equal(await page.locator('.fam__menu').isVisible(), false, '897 px: no Menu button');
    assertRowWhole(await rowFacts(page), 'the row at 897 px');
    await assertQuiet(seen, 'the header on a tablet');
  }));

  // The right-most group's dropdown, where the window has least room beside it: just past the split it ends at its tab's
  // right edge (flip-inline), inside the window.
  it('at 900, 960 and 1000 px the last group\'s dropdown opens under its tab, inside the window', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const last = GROUPS.at(-1);
    for (const width of [900, 960, 1000]) {
      const at = `${width} px`;
      await page.setViewportSize({ width, height: 800 });
      await settle(page);
      const tab = await tabOf(page, last).boundingBox();
      await pressKey(tabOf(page, last));
      await eventually(async () => (await openMenus(page)).join() === last.id, `${at}: the last group's tab opens its dropdown`);
      const f = await mapShows(page, `g-${last.id}`);
      assert.deepEqual(f.links.map((l) => l.href), last.programs.map((p) => p.path), `${at}: its programs`);
      assert.ok(Math.abs(f.box.top - (tab.y + tab.height)) <= 3, `${at}: it hangs from its tab`);
      assert.ok(Math.abs(f.box.left - tab.x) <= 1 || Math.abs(f.box.right - (tab.x + tab.width)) <= 1, `${at}: under its tab, from one of its edges`);
      assert.ok(f.box.left >= -0.5 && f.box.right <= f.window.width + 0.5 && f.box.bottom <= f.window.height + 0.5 && !f.sideways, `${at}: inside the window, nothing running sideways`);
      await page.keyboard.press('Escape');
      await eventually(async () => (await openMenus(page)).length === 0, `${at}: Escape closes it`);
      await assertNoSideways(page, at);
    }
    await assertQuiet(seen, 'the last dropdown near the split');
  }));
});

// Review Focus 4: on a desktop a followed hospital's chip sits at the right end of the tab row, under the search box;
// where the tabs and the chip don't fit one row it takes a slim row of its own under the tabs. Never over a tab or the
// search; its name shows at least 120 px of itself (or all of it, when shorter); the extras stay in the bar, the bar one
// row. On a program page with ?h=, a hub page with ?h= and the hospital's own page, from 897 to 1440 px; at 1280 px the
// chip shares the tabs' row. The hospital: the one with the longest name in the hub's asset.
describe('the chip in the tab row on a desktop', () => {
  const WIDTHS = [897, 960, 1024, 1100, 1200, 1280, 1440];
  const FLOOR = 120;
  const tabs = useContext(shared, { width: WIDTHS[0] });
  it(`the chip ends the tab row or takes its own under it, never over the tabs or the search, the name at least ${FLOOR} px, the extras in the bar, at ${WIDTHS.join(', ')} px`, () => withPage(tabs, { path: SITE.pages.about, watched: true }, async (page, { seen }) => {
    const { rows } = await hubRows(page);
    const row = rows.filter((r) => r.status === STATUS_CODES.estimated).reduce((a, b) => (b.name.length > a.name.length ? b : a));
    const paths = [`${programById('hrrp').path}?h=${row.ccn}`, `${SITE.pages.about}?h=${row.ccn}`, hospitalPathOf('hub', row.ccn)];
    for (const [k, path] of paths.entries()) {
      const what = ['a program page with ?h=', 'a hub page with ?h=', 'the hospital\'s own page'][k];
      const response = await visit(page, tabs.base, path);
      assert.ok(response.ok() || response.status() === 304, `${what}: the page answers`);
      await page.locator('[data-chip]').waitFor({ state: 'visible' });
      for (const width of WIDTHS) {
        const at = `${what} at ${width} px`;
        await page.setViewportSize({ width, height: 800 });
        await settle(page);
        const f = await page.evaluate(() => {
          const box = (el) => el.getBoundingClientRect();
          const t = document.querySelector('.chip__t');
          const chip = box(document.querySelector('.chip'));
          const tabs = [...document.querySelectorAll('.groups > .tab')].map(box);
          const groups = box(document.querySelector('.groups'));
          const search = box(document.querySelector('.fam__end form#omni'));
          const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          return {
            name: t.clientWidth,
            full: t.scrollWidth,
            extras: document.querySelector('.fam__extras').checkVisibility(),
            bar: box(document.querySelector('.fam__bar')).height,
            sideways: document.documentElement.scrollWidth > window.innerWidth,
            sameRow: chip.top < groups.bottom - 0.5,
            rightOfTabs: chip.left >= tabs.at(-1).right - 0.5,
            underTabs: chip.top >= groups.bottom - 0.5,
            underSearch: chip.top >= search.bottom - 0.5 && chip.left < search.right && chip.right > search.left,
            overTabs: tabs.some((b) => over(b, chip)),
            overSearch: over(search, chip),
          };
        });
        assert.ok(f.name >= Math.min(FLOOR, f.full), `${at}: the name shows ${f.name} px of ${f.full}`);
        assert.equal(f.overTabs, false, `${at}: the chip is over no tab`);
        assert.equal(f.overSearch, false, `${at}: the chip is not over the search`);
        assert.equal(f.underSearch, true, `${at}: the chip sits under the search box`);
        assert.ok(f.sameRow ? f.rightOfTabs : f.underTabs, `${at}: the chip ${f.sameRow ? 'right of the last tab' : 'on a row of its own under the tabs'}`);
        if (width >= 1280) assert.equal(f.sameRow, true, `${at}: the chip shares the tabs' row`);
        assert.equal(f.extras, true, `${at}: the extras stay in the bar`);
        assert.ok(f.bar <= 63, `${at}: the bar is one row (${f.bar} px)`);
        assert.equal(f.sideways, false, `${at}: no sideways scroll`);
      }
      await page.setViewportSize({ width: WIDTHS[0], height: 800 });
    }
    await assertQuiet(seen, 'the chip in the tab row');
  }));
});

// A browser without popovers (Safari before 17) draws no popover as one: without shell.css's @supports rule the map, the
// group dropdowns and the Tools list would sit in the sticky header itself, hundreds of pixels tall, and their buttons
// would do nothing. Every
// engine here has popovers, so the test makes one that hasn't: it drops the popover attributes (the map then draws in
// place, as such a browser draws it: the header grows, which the test checks first) and applies the stylesheet's rules for
// a browser without popovers, which this one skips. The header is then its usual height, with no map, no dropdown, no
// Tools list and no button that would open one; All Programs stays, and nothing scrolls sideways.
describe('the header in a browser without popovers', () => {
  const phone = useContext(shared, PHONE);
  const desktop = useContext(shared, { width: 1280 });
  const without = (page) => page.evaluate(() => {
    const rules = [];
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) if (rule instanceof CSSSupportsRule && rule.conditionText.includes(':popover-open')) rules.push(...[...rule.cssRules].map((r) => r.cssText));
    }
    const before = document.querySelector('.topbar').getBoundingClientRect().height;
    for (const el of document.querySelectorAll('[popover]')) el.removeAttribute('popover');
    const drawn = document.querySelector('.topbar').getBoundingClientRect().height;
    const sheet = document.styleSheets[0];
    for (const r of rules) sheet.insertRule(r, sheet.cssRules.length);
    return { rules: rules.length, before, drawn };
  });
  const facts = (page) => page.evaluate(() => ({
    header: document.querySelector('.topbar').getBoundingClientRect().height,
    shown: [...document.querySelectorAll('#pmap, #ptools, .gmenu, .fam [popovertarget]')].filter((el) => el.checkVisibility()).map((el) => el.id || el.className || el.getAttribute('popovertarget')),
    all: document.querySelector('.groups > a.tab').checkVisibility(),
    sideways: document.documentElement.scrollWidth > window.innerWidth,
  }));
  for (const [name, held, path] of [['a desktop, a program page', desktop, PROGRAM_PATH], ['a desktop, a hub page', desktop, SITE.pages.about], ['a phone, a program page', phone, PROGRAM_PATH]]) {
    it(`${name}: the header stays its usual height, with no map and no button that opens one`, () => withPage(held, { path, watched: true }, async (page, { seen }) => {
      const s = await without(page);
      assert.equal(s.rules, 1, 'the stylesheet has one rule for a browser without popovers');
      assert.ok(s.drawn > s.before + 150, `without that rule the popovers draw in the header (${Math.round(s.before)} to ${Math.round(s.drawn)} px)`);
      await settle(page);
      const f = await facts(page);
      assert.ok(f.header <= s.before + 1, `the header is ${Math.round(f.header)} px, not over its usual ${Math.round(s.before)}`);
      assert.deepEqual(f.shown, [], 'no map, no dropdown, no Tools list, no button that would open one');
      if (held === desktop) assert.equal(f.all, true, 'All Programs stays');
      assert.equal(f.sideways, false, 'no sideways scroll');
      await assertQuiet(seen, `${name} without popovers`);
    }));
  }
});

// With scripts off (or failed) the dropdowns and the map are still the native popovers their buttons open: a group's tab
// opens its own dropdown (pressed again, Escape and a click elsewhere close it), its links are real addresses, and on a
// phone the Menu button opens and closes the map.
describe('the dropdowns and the program map with scripts off', () => {
  const desktop = useContext(shared, { width: 1280, javaScript: false });
  const phone = useContext(shared, { ...PHONE, javaScript: false });
  // Not watched: the watch waits on animation frames, which a page with scripts off never runs.
  it('on a desktop: a group\'s tab opens its own dropdown; pressed again, Escape and a click elsewhere close it', () => withPage(desktop, { path: PROGRAM_PATH }, async (page) => {
    const g = GROUPS.at(-1);
    const tab = tabOf(page, g);
    await clickInPlace(tab);
    await eventually(async () => (await openMenus(page)).join() === g.id, 'the tab opens its dropdown');
    const f = await mapShows(page, `g-${g.id}`);
    assert.deepEqual(f.links.map((l) => l.href), g.programs.map((p) => p.path), 'its programs, at their own addresses');
    await clickInPlace(tab);
    await eventually(async () => (await openMenus(page)).length === 0, 'pressed again it closes');
    await clickInPlace(tab);
    await eventually(async () => (await openMenus(page)).join() === g.id, 'it opens again');
    await page.keyboard.press('Escape');
    await eventually(async () => (await openMenus(page)).length === 0, 'Escape closes it');
    await clickInPlace(tab);
    await eventually(async () => (await openMenus(page)).join() === g.id, 'it opens again');
    await clickOutside(page);
    await eventually(async () => (await openMenus(page)).length === 0, 'a click elsewhere closes it');
  }));
  it('on a phone: the Menu button opens it, with All Programs and the extras, and closes it', () => withPage(phone, { path: PROGRAM_PATH }, async (page) => {
    const menu = page.locator('.fam__menu');
    await clickInPlace(menu);
    await eventually(() => mapOpen(page), 'Menu opens the map');
    const f = await mapShows(page);
    assert.deepEqual(f.links.map((l) => l.href), ['/', ...MAP_PROGRAMS.map((p) => p.path), PHYSICIAN_ADVISORS_PATH, ...STANDALONE_SITES.map((s) => s.url)]);
    assert.ok(f.box.top >= (await page.locator('.fam__bar').boundingBox()).y + 40, 'the sheet hangs under the bar, the Menu button in reach');
    await clickInPlace(menu);
    await eventually(async () => !(await mapOpen(page)), 'Menu closes it');
  }));
});

describe('the followed hospital', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, PHONE);

  it('a ?h= naming a hospital fills the chip, points the header\'s links (the map never opened) and the wordmark at it, and the × stops following', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    // Two estimated hospitals, one with a Readmissions page and one without.
    const { rows } = await hubRows(page);
    const pick = (flag) => rows.find((r) => r.status === STATUS_CODES.estimated && r.inHrrp === flag);
    for (const [row, inHrrp] of [[pick(1), true], [pick(0), false]]) {
      // Lowercase on purpose: a CCN is accepted in either case.
      await visit(page, tabs.base, `${PROGRAM_PATH}?x=1&h=${row.ccn.toLowerCase()}`);
      const chip = page.locator('[data-chip]');
      await chip.waitFor({ state: 'visible' });
      assert.equal(await chip.locator('.chip__t').textContent(), row.name, 'the chip names the hospital');
      assert.match(await chip.locator('.chip__v').textContent(), /^Estimated FY\d{4} net:\s*[+−]?\$[\d.,]+[KMB]?$/);
      assert.equal(await chip.locator('.chip__n').getAttribute('href'), tabHref(null, row.ccn));
      assertLinks(await hrefsOf(page), followLinks(tabHref(null, row.ccn), (p) => tabHref(p.id, row.ccn, { inHrrp })), 'the followed hospital');
      assert.equal(await page.locator('a.wordmark').getAttribute('href'), `/?h=${row.ccn}`);
      assert.ok((await headerFacts(page)).header <= MAX_STICKY, 'the header stays modest with the chip');
      await assertNoSideways(page, 'the page with the chip');
    }
    // The × goes to the same page without ?h= and keeps the rest of the address.
    assert.equal(await page.locator('.chip__x').getAttribute('href'), `${PROGRAM_PATH}?x=1`);
    await page.locator('.chip__x').click();
    await page.waitForURL((url) => url.pathname === PROGRAM_PATH && url.search === '?x=1');
    assert.equal(await page.locator('[data-chip]').isHidden(), true, 'no hospital is followed');
    assertLinks(await hrefsOf(page), UNFOLLOWED, 'no hospital followed');
    await assertQuiet(seen, 'followed hospital');
  }));

  it('a malformed, markup, repeated or unknown ?h= changes nothing: no chip, no rewritten link, no markup, no error', async () => {
    const junk = [
      ['markup', '?h=%3Cimg%20src%3Dx%20onerror%3Dwindow.pwned%3D1%3E', false],
      ['too short', '?h=99', false],
      ['too long', '?h=9900011', false],
      ['letters and a space', '?h=abc%20123', false],
      ['empty', '?h=', false],
      ['first is junk', '?h=abc&h=', false],
      ['well formed, unknown', '?h=zzzzzz&h=zzzzzz', true],
    ];
    for (const [what, search, mayFetch] of junk) {
      await withPage(tabs, { path: PROGRAM_PATH + search, watched: true }, async (page, { seen }) => {
        assert.equal(await page.locator('[data-chip]').isHidden(), true, `${what}: no chip`);
        assertLinks(await hrefsOf(page), UNFOLLOWED, `${what}: the links as written`);
        assert.equal(await page.locator('a.wordmark').getAttribute('href'), '/', `${what}: the wordmark`);
        const state = await page.evaluate(() => ({
          imgs: document.querySelectorAll('main img, header img').length,
          pwned: window.pwned ?? null,
        }));
        assert.deepEqual([state.imgs, state.pwned], [0, null], `${what}: no markup from the value`);
        // No chip's place is held: never for a value that is no CCN, and given back for one the asset doesn't have.
        await eventually(() => page.evaluate(() => !document.documentElement.classList.contains('pp-following')), `${what}: no chip's place held`);
        assert.equal(await page.locator('.fam__row').evaluate((row) => row.getBoundingClientRect().height < 50), true, `${what}: the tab row alone`);
        if (!mayFetch) assert.equal(await assetFetches(page), 0, `${what}: the hub's asset is not fetched for a value that is no CCN`);
        await assertQuiet(seen, what);
      });
    }
  });

  // Review Focus 1, on another program's page (Readmissions): every map link carries the hospital before the map is ever
  // opened, and a link chosen from the opened map lands on that program's page for it, which follows it in turn.
  it('on the Readmissions page, every map link carries the hospital before the map opens, and one chosen from it opens that program for the hospital', () => withPage(tabs, { path: programById('hrrp').path, watched: true }, async (page, { seen }) => {
    const { rows } = await hubRows(page);
    const row = rows.find((r) => r.status === STATUS_CODES.estimated && r.inHrrp === 1);
    await visit(page, tabs.base, `${programById('hrrp').path}?h=${row.ccn}`);
    await page.locator('[data-chip]').waitFor({ state: 'visible' });
    assert.equal(await mapOpen(page), false, 'the map has not been opened');
    assertLinks(await hrefsOf(page), followLinks(tabHref(null, row.ccn), (p) => tabHref(p.id, row.ccn, { inHrrp: true })), 'the map never opened');
    await pressKey(page.locator('.fam__menu'));
    await eventually(() => mapOpen(page), 'the Menu opens the map');
    const target = programById('infections');
    await Promise.all([
      page.waitForURL((url) => url.pathname === target.path && url.search === `?h=${row.ccn}`),
      pressKey(page.locator(`#pmap a[data-program="${target.id}"]`)),
    ]);
    await page.waitForLoadState('networkidle');
    const chip = page.locator('[data-chip]');
    await chip.waitFor({ state: 'visible' });
    assert.ok(await chip.locator('.chip__t').textContent() === row.name, 'the program\'s page follows the hospital');
    assertLinks(await hrefsOf(page), followLinks(tabHref(null, row.ccn), (p) => tabHref(p.id, row.ccn, { inHrrp: true })), 'there too');
    await assertQuiet(seen, 'a map link with a followed hospital');
  }));
});

// A ?h= holds the followed hospital's place from the first paint (the head's script marks <html>; shell.css keeps the
// empty chip's place, as wide as the widest chip): with the hub's asset held back, the page's main content starts where
// it will once the chip is filled, on a phone (the chip's row under the bar), at 1000 px (its row under the tabs) and at
// 1100 px, where a short name's chip would fit beside the tabs but the widest would not. The shortest and the longest
// estimated names, picked by length.
describe('the followed hospital\'s place from the first paint', { concurrency: CONCURRENCY }, () => {
  for (const width of [PHONE.width, 1000, 1100]) {
    const tabs = useContext(shared, { width, height: PHONE.height });
    it(`${width} px: the main content does not move when the chip fills`, async () => {
      const page = await newPage(tabs.context, 'light', tabs.base);
      try {
        await visit(page, tabs.base, SITE.pages.about);
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains('pp-following')), false, 'no ?h=, no place held');
        const { rows } = await hubRows(page);
        const named = rows.filter((r) => r.status === STATUS_CODES.estimated).sort((a, b) => a.name.length - b.name.length);
        for (const [what, row] of [['the shortest name', named[0]], ['the longest name', named.at(-1)]]) {
          let release;
          const held = new Promise((resolve) => { release = resolve; });
          await page.route('**/*hub-hospitals*', async (route) => { await held; await route.continue(); });
          await page.goto(new URL(`${PROGRAM_PATH}?h=${row.ccn}`, tabs.base).href, { waitUntil: 'load' });
          await page.evaluate(() => document.fonts.ready.then(() => {}));
          const top = () => page.evaluate(() => document.querySelector('main').getBoundingClientRect().top);
          const first = await top();
          assert.equal(await page.locator('[data-chip]').isHidden(), true, `${what}: the chip is not filled yet`);
          release();
          await page.locator('[data-chip]').waitFor({ state: 'visible' });
          await settle(page);
          const filled = await top();
          assert.ok(Math.abs(filled - first) < 2, `${what}: the main content moved ${(filled - first).toFixed(1)} px as the chip filled`);
          await page.unroute('**/*hub-hospitals*');
        }
      } finally {
        await page.close();
      }
    });
  }
});

describe('a hospital\'s own page', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, PHONE);

  it('the server\'s chip names it with its estimated net; the script points the folder links and the wordmark at it and fetches nothing, and a map link opens another program for it', () => withPage(tabs, { path: HOSPITAL, watched: true }, async (page, { seen }) => {
    const ccn = await page.locator('.topbar').getAttribute('data-hospital');
    assert.ok(ccn && HOSPITAL.includes(ccn.toLowerCase()), 'the header names the page\'s hospital');
    const chip = page.locator('[data-chip]');
    assert.equal(await chip.isVisible(), true, 'the chip shows without waiting for a script');
    assert.equal(await assetFetches(page), 0, 'no hub asset fetched');
    // The header's links and the wordmark carry the hospital to every program's folder and the front page; its HACRP link
    // is this page, All Programs its page across the programs and Readmissions its page when the Readmissions site has the
    // hospital (the hub's asset says). Compared without printing an address, so a failure prints no CCN.
    const { fy, rows } = await hubRows(page);
    const row = rows.find((r) => r.ccn === ccn);
    assert.ok(row, 'the hospital is in the hub\'s asset');
    const own = hospitalPathOf('hub', ccn);
    const tabFor = (p) => (p.id === 'hacrp' ? HOSPITAL : p.id === 'hrrp' && row.inHrrp === 1 ? hospitalPathOf('hrrp', ccn, { inHrrp: true }) : withFollow(p.path, ccn));
    assertLinks(await hrefsOf(page), followLinks(own, tabFor), 'the hospital\'s own page');
    assert.ok(await page.locator('a.wordmark').getAttribute('href') === withFollow('/', ccn), 'the wordmark follows the hospital');
    // The chip's name opens the hospital's page across the programs.
    assert.ok(await chip.locator('a.chip__n').getAttribute('href') === own, 'the name links the hospital\'s page');
    assert.equal(await page.locator('.chip__x').getAttribute('href'), '/hacrp/', 'the × opens the program page');
    assert.ok(await chip.locator('.chip__t').textContent() === row.name, 'the chip\'s name is the hub\'s');
    const value = chip.locator('.chip__v');
    if (row.net === null) assert.equal(await value.count(), 0, 'no figure without an estimate');
    else assert.ok(await value.textContent() === `Estimated FY${fy} net: ${money(row.net, { sign: true })}`, 'the chip\'s net is the hub\'s estimate');
    // The map, opened from the Menu: its Readmissions link opens that program's page for the hospital.
    await pressKey(page.locator('.fam__menu'));
    await eventually(() => mapOpen(page), 'the Menu opens the map');
    const hrrp = tabFor(programById('hrrp'));
    await Promise.all([
      page.waitForURL((url) => `${url.pathname}${url.search}` === hrrp),
      pressKey(page.locator('#pmap a[data-program="hrrp"]')),
    ]);
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('[data-chip]').isVisible(), true, 'the Readmissions page follows the hospital');
    await assertQuiet(seen, 'hospital page');
  }));
});

// A very long name in the chip, from a phone to a desktop: the chip's row (its own under a phone's bar, the tab row's end
// on a desktop) holds it whole, the name giving way (cut short with an ellipsis), never its net or its ×; the bar stays
// one row with nothing past its edge. One page, its name lengthened once, measured at each width in turn.
describe('the chip with a long name', () => {
  const WIDTHS = [390, 641, 800, 896, 897, 1024, 1280];
  const tabs = useContext(shared, { width: WIDTHS[0], height: 600 });
  it(`the chip's row whole, only the name giving way, the bar one row, at ${WIDTHS.join(', ')} px`, () => withPage(tabs, { path: HOSPITAL }, async (page) => {
    // A name six times as long as this one stands for the longest: the chip is at its widest, its name cut short even in
    // a tablet's whole row.
    await page.evaluate(() => {
      const name = document.querySelector('.chip__t');
      name.textContent = name.textContent.repeat(6);
    });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 600 });
      await settle(page);
      const f = await page.evaluate(() => {
        const bar = document.querySelector('.fam__bar');
        const b = bar.getBoundingClientRect();
        const row = document.querySelector('.fam__row');
        const r = row.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(row).paddingRight);
        const whole = (el) => el.scrollWidth <= el.clientWidth;
        const chip = document.querySelector('.chip').getBoundingClientRect();
        const t = document.querySelector('.chip__t');
        const v = document.querySelector('.chip__v');
        const x = document.querySelector('.chip__x');
        return {
          bar: b.height,
          barPast: [...bar.querySelectorAll('*')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > b.right + 0.5).length,
          chipPast: chip.left < r.left - 0.5 || chip.right > r.right - pad + 0.5,
          underBar: chip.top >= b.bottom - 0.5,
          ellipsis: getComputedStyle(t).textOverflow === 'ellipsis' && getComputedStyle(t).whiteSpace === 'nowrap' && t.scrollWidth > t.clientWidth,
          name: t.clientWidth,
          value: !v || whole(v),
          x: x.getBoundingClientRect().width,
          sideways: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      assert.ok(f.bar <= 63, `${width} px: the bar is ${f.bar} px tall, not one row`);
      assert.equal(f.barPast, 0, `${width} px: nothing in the bar reaches past its edge`);
      assert.equal(f.chipPast, false, `${width} px: the chip stays inside its row`);
      assert.equal(f.underBar, true, `${width} px: the chip is under the bar`);
      assert.equal(f.ellipsis, true, `${width} px: the name is cut short with an ellipsis`);
      assert.ok(f.name >= 120, `${width} px: the name shows ${f.name} px`);
      assert.equal(f.value, true, `${width} px: the net shows whole`);
      assert.ok(f.x >= 30, `${width} px: the × is ${f.x} px wide`);
      assert.equal(f.sideways, false, `${width} px: no sideways scroll`);
    }
  }));
});

// The bar's search shows its whole placeholder ("Hospital, city or state", the family's and HACRP's alike) at every width
// a desktop's header has (above 56em; below it the search is behind the find button): on a hub page, a hospital's page across the programs (the followed hospital's chip
// beside it), HACRP's program page and a HACRP hospital's page (its chip too).
describe('the bar\'s family search', () => {
  const tabs = useContext(shared, { width: 897 });
  it('shows its whole placeholder from 897 to 1440 px', () => withPage(tabs, { path: SITE.pages.about }, async (page) => {
    const PAGES = [['a hub page', SITE.pages.about], ['a hospital page', hubHospitalSample('hub-hospital-cut').path], ['HACRP\'s program page', PROGRAM_PATH], ['a HACRP hospital page', HOSPITAL]];
    for (const [name, path] of PAGES) {
      await visit(page, tabs.base, path);
      for (const width of [897, 960, 1024, 1100, 1199, 1200, 1440]) {
        await page.setViewportSize({ width, height: 600 });
        await settle(page);
        const fit = await page.evaluate(() => {
          const input = document.querySelector('.fam__end form#omni input');
          const cs = getComputedStyle(input);
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          // The box's own width (Firefox's clientWidth leaves out room it keeps for the clear button, which an empty box
          // doesn't show).
          const inner = input.getBoundingClientRect().width - ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((sum, k) => sum + parseFloat(cs[k]), 0);
          return { room: inner, need: ctx.measureText(input.placeholder).width };
        });
        assert.ok(fit.need <= fit.room, `${name} at ${width} px: the placeholder needs ${Math.ceil(fit.need)} px of ${Math.floor(fit.room)}`);
      }
    }
  }));
});

// The wordmark link's name starts with what it shows (WCAG 2.5.3, label in name): the compact P&P mark on a phone (to
// 640 px), the words elsewhere, a followed hospital or not (its chip is out of the bar).
describe('the wordmark\'s name', () => {
  const tabs = useContext(shared, { width: 390 });
  it('is "P&P, Paid & Penalized" where the P&P mark shows, and "Paid & Penalized" where the words do', () => withPage(tabs, { path: HOSPITAL }, async (page) => {
    for (const [width, path, name] of [[390, SITE.pages.about, 'P&P, Paid & Penalized'], [390, HOSPITAL, 'P&P, Paid & Penalized'], [800, HOSPITAL, 'Paid & Penalized'], [800, SITE.pages.about, 'Paid & Penalized'], [1280, HOSPITAL, 'Paid & Penalized']]) {
      await page.setViewportSize({ width, height: 600 });
      await visit(page, tabs.base, path);
      const shows = await page.locator('a.wordmark .wordmark__short').isVisible() ? 'mark' : 'words';
      // Where the words show, a space stands between them (on a tablet the link is a flex box, which drops the space in
      // the markup: a gap stands in for it).
      if (shows === 'words') {
        const space = await page.evaluate(() => {
          const lead = document.querySelector('.wordmark__lead').getBoundingClientRect();
          const pen = document.querySelector('.wordmark > .wordmark__pen').getBoundingClientRect();
          return (pen.left - lead.right) / parseFloat(getComputedStyle(document.querySelector('.wordmark')).fontSize);
        });
        assert.ok(space >= 0.25 && space <= 0.4, `${width} px: a space between the words (${space.toFixed(2)} em)`);
      }
      // The snapshot's first line only: the link's address can carry a followed hospital's CCN, which CI's logs never print.
      // Engines differ in the spaces they put around the screen-reader-only parts; a reader hears none of them.
      const line = (await page.locator('a.wordmark').ariaSnapshot()).split('\n')[0].replace(/\s+/g, ' ').replace(/ ,/g, ',');
      assert.equal(line, `- link "${name}":`, `${width} px, the ${shows}: the link's name`);
    }
  }));
});

describe('the family search on a hub page', () => {
  const tabs = useContext(shared);

  it('a state\'s name lists the state, and choosing it opens the front page at that state', () => withPage(tabs, { path: SITE.pages.about, watched: true }, async (page, { seen }) => {
    const box = page.locator('.topbar form#omni[data-hub]').getByRole('combobox');
    assert.equal(await box.isVisible(), true, 'the bar\'s search shows');
    await box.pressSequentially('Ohio');
    const option = page.locator('.topbar form#omni [role="option"]').filter({ hasText: 'Ohio' }).first();
    await option.waitFor();
    assert.match(await option.textContent(), /State/, 'the state is listed as a state');
    await option.click();
    await page.waitForURL((url) => url.pathname === '/' && url.hash === '#state=OH');
    await assertQuiet(seen, 'family search');
  }));

  // A press anywhere on the list keeps the box's focus and the list (web/client/omnibox.js): its edge, where a scrollbar
  // would take the press, and its "No matches" row, pressed with the real mouse, in every engine. So leaving the box can close the list at once: a
  // press on the list never leaves it.
  it('a press on the list\'s edge or its "No matches" row keeps the list and the box\'s focus; leaving the box closes it at once', () => withPage(tabs, { path: SITE.pages.about, watched: true }, async (page, { seen }) => {
    const form = page.locator('.topbar form#omni[data-hub]');
    const box = form.getByRole('combobox');
    const list = form.getByRole('listbox');
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute('role') === 'combobox');
    const press = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); };
    await box.pressSequentially('Ohio');
    await form.locator('[role="option"]').first().waitFor();
    // The list's own edge (its border: the list itself is the target, as on a scrollbar, which macOS overlays on the
    // options instead of beside them).
    const edge = await list.boundingBox();
    const [x, y] = [edge.x + 1, edge.y + edge.height / 2];
    assert.equal(await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.getAttribute('role'), [x, y]), 'listbox', 'the press lands on the list itself');
    await press(x, y);
    await settle(page);
    assert.deepEqual([await list.isVisible(), await focused()], [true, true], 'the list\'s edge');
    await box.fill('zzqxv');
    const empty = form.locator('.omni__empty');
    await empty.waitFor();
    const row = await empty.boundingBox();
    await press(row.x + row.width / 2, row.y + row.height / 2);
    await settle(page);
    assert.deepEqual([await list.isVisible(), await focused()], [true, true], '"No matches"');
    // Leaving the box: the list goes in the same frame.
    const gone = await page.evaluate(() => {
      document.activeElement.blur();
      return document.querySelector('.topbar form#omni [role="listbox"]').hidden;
    });
    assert.equal(gone, true, 'closed at once on leaving');
    await assertQuiet(seen, 'the list kept by a press');
  }));
});

// A tap on an option picks it with no delay to wait on: the tap's own mousedown keeps the box's focus, as a click's does.
// Touch is emulated in Chromium and WebKit (Playwright's Firefox has no touch).
describe('the family search under touch', { skip: ENGINE === 'firefox' && 'no touch in Firefox' }, () => {
  const held = useContext(shared, { width: 390, height: 800, options: { hasTouch: true, isMobile: true } });
  it('a tap on an option opens it', () => withPage(held, { path: SITE.pages.about, watched: true }, async (page, { seen }) => {
    const form = page.locator('.topbar form#omni[data-hub]');
    const box = form.getByRole('combobox');
    if (!(await box.isVisible())) await page.locator('.fam__find').tap();
    await box.tap();
    await box.pressSequentially('Ohio');
    const option = form.locator('[role="option"]').filter({ hasText: 'Ohio' }).first();
    await option.waitFor();
    await option.tap();
    await page.waitForURL((url) => url.pathname === '/' && url.hash === '#state=OH');
    await assertQuiet(seen, 'a tap on an option');
  }));
});

// The pages a hospital's links open: the family search's result and the followed hospital's chip both open its page
// across the programs, which the hub builds for every hospital in its asset, with an estimate or not.
describe('a hospital\'s page across the programs, from the search and the chip', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared);
  // An estimated hospital and one without an estimate, from the hub's asset.
  const picks = (rows) => [rows.find((r) => r.status === STATUS_CODES.estimated), rows.find((r) => r.status !== STATUS_CODES.estimated)];

  it('a hospital the family search finds by its CCN opens its page, which answers 200 and names it', () => withPage(tabs, { path: SITE.pages.about, watched: true }, async (page, { seen }) => {
    const { rows } = await hubRows(page);
    for (const [i, row] of picks(rows).entries()) {
      if (i) await visit(page, tabs.base, SITE.pages.about);
      const box = page.locator('.topbar form#omni[data-hub]').getByRole('combobox');
      await box.pressSequentially(row.ccn);
      const option = page.locator('.topbar form#omni [role="option"]').first();
      await option.waitFor();
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.request().isNavigationRequest() && new URL(r.url()).pathname === hospitalPathOf('hub', row.ccn)),
        option.click(),
      ]);
      assertAnswered(response, `result ${i + 1}: the page`);
      await page.waitForURL((url) => url.pathname === hospitalPathOf('hub', row.ccn));
      await page.waitForLoadState('networkidle');
      assert.ok((await page.locator('main h1').innerText()).trim() === row.name, `result ${i + 1}: the page is the hospital's`);
    }
    await assertQuiet(seen, 'search to a hospital page');
  }));

  it('the ?h= chip\'s name opens the hospital\'s page, which answers 200 (or 304, unchanged)', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const { rows } = await hubRows(page);
    for (const [i, row] of picks(rows).entries()) {
      await visit(page, tabs.base, `${PROGRAM_PATH}?h=${row.ccn}`);
      const name = page.locator('[data-chip] a.chip__n');
      await name.waitFor({ state: 'visible' });
      assert.ok(await name.getAttribute('href') === hospitalPathOf('hub', row.ccn), `chip ${i + 1}: the name links the hospital's page`);
      const [response] = await Promise.all([page.waitForResponse((r) => r.request().isNavigationRequest()), name.click()]);
      assertAnswered(response, `chip ${i + 1}: the page`);
      await page.waitForLoadState('networkidle');
    }
    await assertQuiet(seen, 'chip to a hospital page');
  }));
});

describe('the theme button', () => {
  const tabs = useContext(shared);

  it('flips the theme, keeps aria-pressed in step, says so on the document, and keeps only the choice, in the tab\'s session storage', () => withPage(tabs, { path: SITE.pages.about, watched: true }, async (page, { seen }) => {
    await page.evaluate(() => {
      window.themeEvents = [];
      document.addEventListener('pp-theme', (e) => window.themeEvents.push(e.detail.dark));
    });
    const toggle = page.locator('.theme-toggle:visible');
    const dark = await toggle.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
    assert.equal(await toggle.getAttribute('aria-pressed'), String(dark));
    await toggle.click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), dark ? 'light' : 'dark');
    assert.equal(await toggle.getAttribute('aria-pressed'), String(!dark));
    await toggle.click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), dark ? 'dark' : 'light');
    assert.deepEqual(await page.evaluate(() => window.themeEvents), [!dark, dark]);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, sessionStorage.getItem('pp-theme'), document.cookie]), [0, 1, dark ? 'dark' : 'light', '']);
    await assertQuiet(seen, 'theme');
  }));

  // The choice made with the button lasts for the visit: the next page in the tab wears it from its first frame (the
  // head's classic script puts it on <html> before the body is parsed), and its buttons show it pressed. A recorder
  // installed before the next page's own scripts reads the theme when the body appears and at the first animation
  // frame, which runs before the first paint, and the paper's color there.
  for (const scheme of ['light', 'dark']) {
    const other = scheme === 'light' ? 'dark' : 'light';
    it(`a ${other} choice made on a ${scheme} device carries to the next pages, with no ${scheme} frame first`, () => withPage(tabs, { path: SITE.pages.about, scheme, watched: true }, async (page, { seen }) => {
      const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const devicePaper = await paper();
      await page.locator('.theme-toggle:visible').click();
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), other);
      const chosenPaper = await paper();
      assert.notEqual(chosenPaper, devicePaper, 'the two themes\' papers differ');
      await page.addInitScript(() => {
        const looks = (window.firstLooks = []);
        const look = (when) => looks.push({ when, theme: document.documentElement?.getAttribute('data-theme') ?? null, paper: when === 'frame' ? getComputedStyle(document.body).backgroundColor : null });
        new MutationObserver((_, observer) => {
          if (!document.body) return;
          look('body');
          observer.disconnect();
        }).observe(document, { childList: true, subtree: true });
        requestAnimationFrame(() => look('frame'));
      });
      for (const path of [SITE.pages.privacy, '/', PROGRAM_PATH]) {
        await visit(page, tabs.base, path);
        const looks = await page.evaluate(() => window.firstLooks);
        assert.deepEqual(looks.map((l) => [l.when, l.theme]), [['body', other], ['frame', other]], `${path}: ${other} before the body and at the first frame`);
        assert.equal(looks[1].paper, chosenPaper, `${path}: the first frame's paper is the ${other} one`);
        assert.equal(await paper(), chosenPaper, `${path}: and stays so`);
        assert.equal(await page.locator('.theme-toggle:visible').getAttribute('aria-pressed'), String(other === 'dark'), `${path}: the button shows the choice`);
      }
      // A new tab starts from the device's setting: the choice was this tab's, for this visit.
      const fresh = await newPage(tabs.context, scheme, tabs.base);
      try {
        await visit(fresh, tabs.base, SITE.pages.privacy);
        assert.deepEqual(await fresh.evaluate(() => [document.documentElement.dataset.theme ?? null, sessionStorage.length]), [null, 0], 'a new tab: no choice');
        assert.equal(await fresh.evaluate(() => getComputedStyle(document.body).backgroundColor), devicePaper, 'a new tab: the device\'s paper');
        assert.equal(await fresh.locator('.theme-toggle:visible').getAttribute('aria-pressed'), String(scheme === 'dark'));
      } finally {
        await fresh.close();
      }
      await assertQuiet(seen, `a ${other} choice across pages`);
    }));
  }

  // A browser that blocks site data throws on reading window.sessionStorage: the button still flips the page it is on,
  // the next page follows the device, and nothing errors.
  it('with storage blocked, the button still flips the page, the next page follows the device, and nothing errors', () => withPage(tabs, { path: SITE.pages.about, watched: true }, async (page, { seen }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
    });
    await visit(page, tabs.base, SITE.pages.about);
    assert.equal(await page.evaluate(() => { try { return sessionStorage.length; } catch (e) { return e.name; } }), 'SecurityError', 'storage is blocked');
    await page.locator('.theme-toggle:visible').click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await visit(page, tabs.base, SITE.pages.privacy);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme ?? null), null, 'the next page: the device decides');
    await assertQuiet(seen, 'theme with storage blocked');
  }));

  // The hub's page styles are a stylesheet of their own (hub/styles.css), linked after the shared one, and read the tokens;
  // the tokens' dark values, their copy for this button and the print block are the shared stylesheet's. A placeholder
  // page's waiting band (.cm__wait: border var(--pen); its words on var(--paper)) is drawn by the hub's rules.
  it('a hub page\'s own stylesheet follows the theme button, the system\'s dark setting and print, through the shared stylesheet\'s tokens', () => withPage(tabs, { path: PLACEHOLDER, watched: true }, async (page, { seen }) => {
    const sheets = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => new URL(l.href).pathname));
    assert.equal(sheets.length, 2, 'the shared stylesheet and the hub\'s');
    assert.match(sheets[0], /^\/assets\/site\.[0-9a-f]{8}\.css$/);
    assert.match(sheets[1], /^\/assets\/hub\.[0-9a-f]{8}\.css$/);
    // The band's colors, and the tokens' own values now (a probe painted with them).
    const colors = () => page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('div'));
      probe.style.background = 'var(--paper)';
      probe.style.borderTop = '1px solid var(--pen)';
      const band = document.querySelector('.cm__wait');
      const out = {
        words: getComputedStyle(band.querySelector('p')).backgroundColor, border: getComputedStyle(band).borderRightColor,
        paper: getComputedStyle(probe).backgroundColor, pen: getComputedStyle(probe).borderTopColor,
      };
      probe.remove();
      return out;
    });
    const same = (c, state) => {
      assert.equal(c.words, c.paper, `${state}: the band's words sit on the paper token`);
      assert.equal(c.border, c.pen, `${state}: the band's border is the pen token`);
    };
    const light = await colors();
    same(light, 'light');
    await page.locator('.theme-toggle:visible').click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    const dark = await colors();
    same(dark, 'dark by the button');
    assert.notEqual(dark.words, light.words, 'the dark paper differs from the light');
    assert.notEqual(dark.border, light.border, 'the dark pen differs from the light');
    // Print forces the light tokens (paper white), whatever the theme.
    await page.emulateMedia({ media: 'print' });
    const print = await colors();
    same(print, 'print');
    assert.equal(print.border, light.border, 'print takes the light pen');
    assert.notEqual(print.words, dark.words, 'print leaves the dark paper');
    // The system's dark setting, with no button pressed: the tokens' dark media block.
    await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
    await page.emulateMedia({ media: 'screen', colorScheme: 'dark' });
    const system = await colors();
    same(system, 'dark by the system');
    assert.deepEqual(system, dark, 'the system\'s dark is the button\'s');
    await page.emulateMedia({ colorScheme: 'light' });
    await assertQuiet(seen, 'hub stylesheet and theme');
  }));
});

// The footer's program names and codes ("Readmissions HRRP", "Work requirement Medicaid") never part at a phone's
// width, on a page of each family (the 11-10 build report's launch fix-up); and at a folded phone's 280 px a long name
// wraps inside its row rather than running past it.
describe('the footer on a phone', { concurrency: CONCURRENCY }, () => {
  // The lines an element's words sit on: its text boxes' tops, a new line wherever one sits half a line below the last
  // (WebKit sets a smaller span's box a fraction of a pixel off its line's).
  const linesOf = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const half = parseFloat(getComputedStyle(el).lineHeight) / 2;
    const tops = [...range.getClientRects()].map((r) => r.top).sort((a, b) => a - b);
    return tops.filter((top, i) => i === 0 || top - tops[i - 1] > half).length;
  };
  const tabs = useContext(shared, { width: 390 });
  for (const path of ['/', ...LISTED_PROGRAMS.map((p) => p.path)]) it(`${path} at 390 px: every program's name and code are on one line`, () => withPage(tabs, { path }, async (page) => {
    const links = await page.evaluate(`[...document.querySelectorAll('footer .ft__list a')].map((el) => [el.textContent, (${linesOf})(el)])`);
    assert.ok(links.length >= 3, 'the footer lists its programs');
    assert.deepEqual(links.filter(([, lines]) => lines !== 1), [], 'names and codes broken across lines');
    await assertNoSideways(page, `${path} at 390 px`);
  }));
  const folded = useContext(shared, { width: 280 });
  it('/ at 280 px: every program row stays inside the footer', () => withPage(folded, { path: '/' }, async (page) => {
    const over = await page.evaluate(() => [...document.querySelectorAll('footer .ft__list li')]
      .flatMap((li) => [...li.children].filter((el) => el.getBoundingClientRect().right > li.getBoundingClientRect().right + 0.5).map((el) => el.textContent)));
    assert.deepEqual(over, [], 'past the row\'s edge');
  }));
  // Round 2 (12-14): at 320 px, with the default font and a 24 px one (Chromium only: lib.js defaultFontSize), the
  // groups stand one under another inside the programs field, and nothing scrolls sideways.
  const narrow = useContext(shared, { width: 320 });
  for (const px of [16, 24]) {
    it(`/ at 320 px with a ${px} px default font: the groups one under another inside field 1, no sideways scroll`, { skip: fontSkip(px) }, () => withPage(narrow, { path: '/', prepare: fontOf(px) }, async (page) => {
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), `${px}px`, 'the default font took');
      const f = await page.evaluate(() => {
        const field = document.querySelector('.ft__progs').getBoundingClientRect();
        const boxes = [...document.querySelectorAll('.ft__g')].map((g) => g.getBoundingClientRect());
        return {
          stacked: boxes.every((b, i) => i === 0 || b.top >= boxes[i - 1].bottom - 0.5),
          outside: boxes.filter((b) => b.left < field.left - 0.5 || b.right > field.right + 0.5).length,
          count: boxes.length,
        };
      });
      assert.equal(f.count, navGroups().length, 'a column per group');
      assert.ok(f.stacked, 'the groups one under another');
      assert.equal(f.outside, 0, 'no group past the programs field');
      await assertNoSideways(page, `/ at 320 px, ${px} px font`);
    }));
  }
});

// Round 2 (Dalton's review 12-14: the programs box had grown too tall): at 1280 px the programs field spans the form's
// width, its groups side by side in the header's order, and the site, the as-of and the feedback fields stand in one row
// under it. The footer is shorter than before (440 px at 16401824 in Chromium on macOS, where it was measured; 438 px
// after): checked there, strictly; on Linux CI, whose text measures a little differently (the repo's layout checks give it
// about 40 px), only that it is no taller than the old footer by more than that, which a programs field stacked group
// under group (hundreds of px) still fails.
describe('the footer on a laptop', { concurrency: CONCURRENCY }, () => {
  const FOOT_BEFORE = 440;
  const FOOT_MAX = process.env.CI ? FOOT_BEFORE + 40 : FOOT_BEFORE;
  const wide = useContext(shared, { width: 1280 });
  for (const path of ['/', LISTED_PROGRAMS[0].path]) it(`${path} at 1280 px: field 1 across the top, its groups in a row; fields 2–4 in a row under it`, () => withPage(wide, { path }, async (page) => {
    const f = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const form = box(document.querySelector('.ft'));
      const [progs, ...rest] = [...document.querySelectorAll('.ft > .ft__f')].map(box);
      const groups = [...document.querySelectorAll('.ft__g')];
      return {
        form, progs, rest: rest.map((r) => ({ top: r.top, left: r.left, right: r.right })),
        groups: groups.map((g) => ({ label: g.querySelector('.ft__gh').textContent, top: box(g).top, left: box(g).left, right: box(g).right })),
        foot: box(document.querySelector('.foot')).height,
      };
    });
    // The form's own border is its top and left edge; each field draws its right and bottom one.
    assert.ok(Math.abs(f.progs.right - f.form.right) <= 1 && f.progs.left - f.form.left <= 3, `field 1 spans the form (${f.progs.left}–${f.progs.right} of ${f.form.left}–${f.form.right})`);
    assert.equal(f.rest.length, 3, 'three fields under it');
    assert.ok(f.rest.every((r) => Math.abs(r.top - f.rest[0].top) <= 0.5 && r.top >= f.progs.bottom - 0.5), 'fields 2–4 in one row under field 1');
    assert.ok(f.rest.every((r, i) => i === 0 || r.left >= f.rest[i - 1].right - 0.5), 'fields 2–4 left to right');
    assert.deepEqual(f.groups.map((g) => g.label), navGroups().map((g) => g.label), 'a column per group, in the header\'s order');
    assert.ok(f.groups.every((g) => Math.abs(g.top - f.groups[0].top) <= 0.5), 'the groups side by side');
    assert.ok(f.groups.every((g, i) => i === 0 || g.left >= f.groups[i - 1].right), 'the groups left to right, none over another');
    if (ENGINE === 'chromium') assert.ok(f.foot < FOOT_MAX, `the footer ${f.foot} px tall, under ${FOOT_MAX} px (${FOOT_BEFORE} px before)`);
    await assertNoSideways(page, `${path} at 1280 px`);
  }));
});
