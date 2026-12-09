// The shell's script (web/client/shell.js) in a real browser, on a phone and on a desktop: the sticky header stays
// modest on a phone (at most 132 px, on hub pages, a program page and a hospital's page), every bar holds a search, the
// find button is there exactly when it does and that search opens and closes by touch and by Escape, the followed
// hospital in ?h= fills the chip and points the tabs at it (and a malformed, markup or unknown value changes nothing), a
// hospital's own page shows its chip from the server and its tabs carry it, the chip leaves the bar whole between a
// phone's width and a desktop's, the family search on a hub page opens a state, a hospital's page across the programs
// answers 200 from the family search's result and from the chip's name, the theme button flips the theme and
// says so (and a hub page's own stylesheet, linked after the shared one, follows it, the system's dark setting and
// print), the choice carries to the tab's next pages from their first frame (a new tab, or a browser that blocks
// storage, follows the device), and the tab row scrolls its current tab into view and fades while more lie to the right (on a phone; on a
// desktop it fits whole).
// Runs against dist/ (make build) or any URL (E2E_BASE_URL); see site.js. CI's logs are public, so no message or assertion
// here prints a hospital's name, CCN or figure: they say what was checked.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STATUS_CODES } from '../../web/client/hub-asset.js';
import { money } from '../../web/client/format.js';
import { tabHref, withFollow } from '../../web/client/follow.js';
import { LISTED_PROGRAMS, SITE, hospitalPathOf, programById } from '../../web/site.js';
import { PROGRAM_PATH } from '../ci/page-types.js';
import { CONCURRENCY, ENGINE, TAB_KEYS, assertAnswered, assertNoSideways, assertQuiet, fetchesOf, newPage, settle, useBrowser, useContext, visit, withPage } from './lib.js';
import { hospitalSample, hubHospitalSample } from './site.js';

const shared = useBrowser();

// The tallest the sticky header (the bar, the program tabs and a program's section menu) may be on a phone: the spec's
// modest total (about 128 px, with room for a pixel's rounding and a taller section menu).
const MAX_STICKY = 132;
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

// The tab links, as the page holds them.
const hrefsOf = (page) => page.evaluate(() => [...document.querySelectorAll('.tabs__scroll a')].map((a) => a.getAttribute('href')));
// How many times the page has fetched the hub's asset.
const assetFetches = (page) => fetchesOf(page, 'hub-hospitals');

// What the header shows: its height, the bar's, whether the find button shows, whether the bar holds a search form, the
// tab row's fade and scroll, and the current tab's place against the row's.
const headerFacts = (page) => page.evaluate(() => {
  const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
  const row = box('.tabs__scroll');
  const current = box('.tabs__scroll [aria-current="page"]');
  return {
    header: box('.topbar').height,
    bar: box('.fam__bar').height,
    find: document.querySelector('.fam__find').checkVisibility(),
    barSearch: document.querySelector('.fam__end form#omni') !== null,
    more: document.querySelector('.tabs').classList.contains('tabs--more'),
    scrollLeft: document.querySelector('.tabs__scroll').scrollLeft,
    row: { left: row.left, right: row.right },
    current: current && { left: current.left, right: current.right },
  };
});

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

  it('the tab row: it scrolls the current tab into view clear of the fade, and the fade shows while more tabs lie to the right and goes at the end', async () => {
    const last = LISTED_PROGRAMS.at(-1).path;
    await withPage(tabs, { path: last }, async (page) => {
      const f = await headerFacts(page);
      assert.ok(f.scrollLeft > 0, 'the row scrolled to the last tab');
      assert.ok(f.current.left >= f.row.left && f.current.right <= f.row.right + 0.5, 'the current tab is whole');
      assert.equal(f.more, false, 'nothing more lies to the right');
    });
    await withPage(tabs, { path: PROGRAM_PATH }, async (page) => {
      const f = await headerFacts(page);
      assert.ok(f.current.left >= f.row.left && f.current.right <= f.row.right - 40, 'the current tab is whole and clear of the fade');
      assert.equal(f.more, true, 'more tabs lie to the right');
      await page.evaluate(() => { const row = document.querySelector('.tabs__scroll'); row.scrollLeft = row.scrollWidth; });
      await settle(page);
      assert.equal((await headerFacts(page)).more, false, 'at the end the fade goes');
      await page.evaluate(() => { document.querySelector('.tabs__scroll').scrollLeft = 0; });
      await settle(page);
      assert.equal((await headerFacts(page)).more, true, 'and comes back');
    });
  });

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

// A keyboard in the rows that scroll sideways on a phone (the program tabs, a program's numbered section menu): each item
// that takes the focus is scrolled whole into its row, so the ring and the words show (WCAG 2.4.11). At 390 and at 320 px
// (a desktop zoomed to 400%).
for (const width of [390, 320]) {
  describe(`the header's sideways rows by keyboard at ${width} px`, () => {
    const tabs = useContext(shared, { width, height: 844 });
    it('every tab and section link the focus reaches is whole in its row', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
      const seenIn = { tabs: 0, nav: 0 };
      let entered = false;
      for (let k = 0; k < 40; k++) {
        await page.keyboard.press(TAB_KEYS.next);
        const f = await page.evaluate(() => {
          const a = document.activeElement;
          const row = a?.closest('.tabs__scroll, .nav');
          if (!row) return { inHeader: Boolean(a?.closest('header.fam')) };
          const r = row.getBoundingClientRect();
          const b = a.getBoundingClientRect();
          return { inHeader: true, row: row.classList.contains('nav') ? 'nav' : 'tabs', name: a.textContent.trim(), left: b.left - r.left, right: r.right - b.right, scrolls: row.scrollWidth > row.clientWidth };
        });
        // From the skip link into the header, through it, and out into the page.
        if (!f.inHeader && entered) break;
        entered = entered || f.inHeader;
        if (!f.row) continue;
        seenIn[f.row] += 1;
        assert.ok(f.left >= -0.5 && f.right >= -0.5, `"${f.name}" in the ${f.row} row: ${Math.round(f.left)} px from its left, ${Math.round(f.right)} px from its right`);
      }
      assert.ok(seenIn.tabs >= LISTED_PROGRAMS.length && seenIn.nav >= 4, `the focus went through both rows (${JSON.stringify(seenIn)})`);
      await assertQuiet(seen, `the sideways rows at ${width} px`);
    }));
  });
}

// The narrowest phones (320 px, or a desktop zoomed to 400%): the chip gives the hospital's name the room, its net on a
// line under it, so a long name still reads as more than a few letters, and the bar stays one row.
describe('the chip on a 320 px phone', () => {
  const tabs = useContext(shared, { width: 320, height: 640 });
  it('names the hospital in more than a few letters, its net under the name, in a bar of one row', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
    const { rows } = await hubRows(page);
    const row = rows.find((r) => r.status === STATUS_CODES.estimated && r.name.length >= 30);
    await visit(page, tabs.base, `${PROGRAM_PATH}?h=${row.ccn}`);
    const chip = page.locator('[data-chip]');
    await chip.waitFor({ state: 'visible' });
    const f = await page.evaluate(() => {
      const box = (sel) => document.querySelector(sel).getBoundingClientRect();
      const t = box('.chip__t');
      const v = box('.chip__v');
      return { name: t.width, nameBottom: t.bottom, netTop: v.top, chip: box('.chip').height, bar: box('.fam__bar').height };
    });
    assert.ok(f.name >= 90, `the name has ${Math.round(f.name)} px (some ten letters or more)`);
    assert.ok(f.netTop >= f.nameBottom - 1, 'the net sits under the name');
    assert.ok(f.chip <= 46 && f.bar <= BAR, `the chip (${Math.round(f.chip)} px) and the bar (${Math.round(f.bar)} px) stay one row`);
    await assertNoSideways(page, 'the chip at 320 px');
    await assertQuiet(seen, 'the chip at 320 px');
  }));
});

// On a desktop the row holds All programs and the programs with dollar estimates whole: it neither scrolls nor fades. A
// placeholder page for a program under consideration has no tab of its own, so none is current.
describe('the tab row on a desktop', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, { width: 1280 });
  it('fits without a scroll or a fade, and a program under consideration marks no tab', async () => {
    const considered = SITE.programs.find((p) => !LISTED_PROGRAMS.includes(p)).path;
    for (const path of ['/', PROGRAM_PATH, considered]) {
      await withPage(tabs, { path }, async (page) => {
        const f = await headerFacts(page);
        const fits = await page.evaluate(() => { const row = document.querySelector('.tabs__scroll'); return row.scrollWidth <= row.clientWidth; });
        assert.equal(fits, true, `${path}: the row fits`);
        assert.equal(f.more, false, `${path}: no fade`);
        assert.equal(!f.current, path === considered, `${path}: a current tab exactly where the page has one`);
      });
    }
  });

  // Every tab shows its program's name alone, so all of them fit at 1280 px on every kind of page: the front page, each
  // listed program's page, a hospital's page and a listed program's placeholder. The abbreviation stays in each link's
  // accessible name and its title.
  it('shows each program by name alone, fits on every kind of page, and keeps the abbreviation in the accessible name', async () => {
    const placeholder = LISTED_PROGRAMS.find((p) => p.stage === 'soon').path;
    const paths = ['/', ...LISTED_PROGRAMS.map((p) => p.path), HOSPITAL, placeholder];
    for (const path of [...new Set(paths)]) {
      await withPage(tabs, { path }, async (page) => {
        const row = await page.evaluate(() => { const r = document.querySelector('.tabs__scroll'); return { scroll: r.scrollWidth, client: r.clientWidth }; });
        assert.ok(row.scroll <= row.client, `${path}: the tab row fits (${row.scroll} > ${row.client})`);
        const nav = page.getByRole('navigation', { name: 'Programs' });
        for (const p of LISTED_PROGRAMS) {
          // Chrome puts a space before the hidden span ("Readmissions , HRRP").
          const link = nav.getByRole('link', { name: new RegExp(`^${p.name} ?, ${p.ab}$`) });
          assert.equal(await link.count(), 1, `${path}: ${p.id}'s tab is named with its abbreviation`);
          assert.equal(await link.evaluate((a) => [...a.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('')), p.name, `${path}: ${p.id}'s tab shows the name alone`);
          assert.equal(await link.getAttribute('title'), `${p.name}, ${p.ab}`, `${path}: ${p.id}'s tab titles its abbreviation`);
        }
      });
    }
  });
});

describe('the followed hospital', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, PHONE);

  it('a ?h= naming a hospital fills the chip, points the tabs and the wordmark at it, and the × stops following', () => withPage(tabs, { path: PROGRAM_PATH, watched: true }, async (page, { seen }) => {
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
      assert.deepEqual(await hrefsOf(page), [tabHref(null, row.ccn), ...LISTED_PROGRAMS.map((p) => tabHref(p.id, row.ccn, { inHrrp }))]);
      assert.equal(await page.locator('a.wordmark').getAttribute('href'), `/?h=${row.ccn}`);
      assert.ok((await headerFacts(page)).header <= MAX_STICKY, 'the header stays modest with the chip');
      await assertNoSideways(page, 'the page with the chip');
    }
    // The × goes to the same page without ?h= and keeps the rest of the address.
    assert.equal(await page.locator('.chip__x').getAttribute('href'), `${PROGRAM_PATH}?x=1`);
    await page.locator('.chip__x').click();
    await page.waitForURL((url) => url.pathname === PROGRAM_PATH && url.search === '?x=1');
    assert.equal(await page.locator('[data-chip]').isHidden(), true, 'no hospital is followed');
    assert.deepEqual(await hrefsOf(page), ['/', ...LISTED_PROGRAMS.map((p) => p.path)]);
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
        assert.deepEqual(await hrefsOf(page), ['/', ...LISTED_PROGRAMS.map((p) => p.path)], `${what}: the tabs are as written`);
        assert.equal(await page.locator('a.wordmark').getAttribute('href'), '/', `${what}: the wordmark`);
        const state = await page.evaluate(() => ({
          imgs: document.querySelectorAll('main img, header img').length,
          pwned: window.pwned ?? null,
        }));
        assert.deepEqual([state.imgs, state.pwned], [0, null], `${what}: no markup from the value`);
        if (!mayFetch) assert.equal(await assetFetches(page), 0, `${what}: the hub's asset is not fetched for a value that is no CCN`);
        await assertQuiet(seen, what);
      });
    }
  });
});

describe('a hospital\'s own page', { concurrency: CONCURRENCY }, () => {
  const tabs = useContext(shared, PHONE);

  it('the server\'s chip names it with its estimated net; the script points the folder tabs and the wordmark at it and fetches nothing', () => withPage(tabs, { path: HOSPITAL, watched: true }, async (page, { seen }) => {
    const ccn = await page.locator('.topbar').getAttribute('data-hospital');
    assert.ok(ccn && HOSPITAL.includes(ccn.toLowerCase()), 'the header names the page\'s hospital');
    const chip = page.locator('[data-chip]');
    assert.equal(await chip.isVisible(), true, 'the chip shows without waiting for a script');
    assert.equal(await assetFetches(page), 0, 'no hub asset fetched');
    // The tabs and the wordmark carry the hospital to every program's folder and the front page; its HACRP tab is this
    // page, All programs its page across the programs and Readmissions its page when the Readmissions site has the
    // hospital (the hub's asset says). Compared as one answer, so a failure prints no CCN.
    const { fy, rows } = await hubRows(page);
    const row = rows.find((r) => r.ccn === ccn);
    assert.ok(row, 'the hospital is in the hub\'s asset');
    const own = hospitalPathOf('hub', ccn);
    const tabFor = (p) => (p.id === 'hacrp' ? HOSPITAL : p.id === 'hrrp' && row.inHrrp === 1 ? hospitalPathOf('hrrp', ccn, { inHrrp: true }) : withFollow(p.path, ccn));
    const want = [own, ...LISTED_PROGRAMS.map(tabFor)];
    assert.ok(JSON.stringify(await hrefsOf(page)) === JSON.stringify(want), 'the tabs follow the hospital');
    assert.ok(await page.locator('a.wordmark').getAttribute('href') === withFollow('/', ccn), 'the wordmark follows the hospital');
    // The chip's name opens the hospital's page across the programs.
    assert.ok(await chip.locator('a.chip__n').getAttribute('href') === own, 'the name links the hospital\'s page');
    assert.equal(await page.locator('.chip__x').getAttribute('href'), '/hacrp/', 'the × opens the program page');
    assert.ok(await chip.locator('.chip__t').textContent() === row.name, 'the chip\'s name is the hub\'s');
    const value = chip.locator('.chip__v');
    if (row.net === null) assert.equal(await value.count(), 0, 'no figure without an estimate');
    else assert.ok(await value.textContent() === `Estimated FY${fy} net: ${money(row.net, { sign: true })}`, 'the chip\'s net is the hub\'s estimate');
    await assertQuiet(seen, 'hospital page');
  }));
});

// Between a phone's layout and the widest bar: the followed hospital's chip beside the program's search. The bar stays one
// row with nothing past its edge; the chip's name gives way (cut short with an ellipsis), never its net or its ×. One
// page, its name lengthened once, measured at each width in turn.
describe('the chip beside a program\'s search', () => {
  const WIDTHS = [641, 720, 800, 1024, 1280];
  const tabs = useContext(shared, { width: WIDTHS[0], height: 400 });
  it(`the bar is one row, whole, and only the name gives way, at ${WIDTHS.join(', ')} px`, () => withPage(tabs, { path: HOSPITAL }, async (page) => {
    // A name three times as long as this one stands for the longest: the chip is at its widest.
    await page.evaluate(() => {
      const name = document.querySelector('.chip__t');
      name.textContent = name.textContent.repeat(3);
    });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 400 });
      await settle(page);
      const f = await page.evaluate(() => {
        const bar = document.querySelector('.fam__bar');
        const box = bar.getBoundingClientRect();
        const whole = (el) => el.scrollWidth <= el.clientWidth;
        const t = document.querySelector('.chip__t');
        const v = document.querySelector('.chip__v');
        const x = document.querySelector('.chip__x');
        const toggle = bar.querySelector('.theme-toggle');
        const form = bar.querySelector('form#omni');
        return {
          bar: box.height,
          past: [...bar.querySelectorAll('*')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > box.right + 0.5).length,
          toggle: toggle.checkVisibility() && toggle.getBoundingClientRect().right <= box.right + 0.5,
          ellipsis: getComputedStyle(t).textOverflow === 'ellipsis' && getComputedStyle(t).whiteSpace === 'nowrap',
          value: !v || whole(v),
          x: x.getBoundingClientRect().width,
          search: form.getBoundingClientRect().width,
          sideways: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      assert.ok(f.bar <= 63, `${width} px: the bar is ${f.bar} px tall, not one row`);
      assert.equal(f.past, 0, `${width} px: nothing in the bar reaches past its edge`);
      assert.equal(f.toggle, true, `${width} px: the theme toggle shows whole`);
      assert.equal(f.ellipsis, true, `${width} px: the name is cut short with an ellipsis`);
      assert.equal(f.value, true, `${width} px: the net shows whole`);
      assert.ok(f.x >= 30, `${width} px: the × is ${f.x} px wide`);
      assert.ok(f.search >= 180, `${width} px: the search is ${f.search} px wide`);
      // On a wide screen the search keeps its full width beside the chip (the tagline steps aside).
      if (width >= 1200) assert.ok(f.search >= 360, `${width} px: the search is ${f.search} px wide`);
      assert.equal(f.sideways, false, `${width} px: no sideways scroll`);
    }
  }));
});

// The bar's search shows its whole placeholder ("Hospital, city or state", the family's and HACRP's alike) at every width
// from a tablet's to a desktop's: on a hub page, a hospital's page across the programs (the followed hospital's chip
// beside it), HACRP's program page and a HACRP hospital's page (its chip too).
describe('the bar\'s family search', () => {
  const tabs = useContext(shared, { width: 641 });
  it('shows its whole placeholder from 641 to 1440 px', () => withPage(tabs, { path: SITE.pages.about }, async (page) => {
    const PAGES = [['a hub page', SITE.pages.about], ['a hospital page', hubHospitalSample('hub-hospital-cut').path], ['HACRP\'s program page', PROGRAM_PATH], ['a HACRP hospital page', HOSPITAL]];
    for (const [name, path] of PAGES) {
      await visit(page, tabs.base, path);
      for (const width of [641, 720, 800, 1024, 1100, 1199, 1200, 1440]) {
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

// The wordmark link's name starts with what it shows (WCAG 2.5.3, label in name): the compact P&P mark on a phone and
// beside a followed hospital below 1100 px, the words elsewhere.
describe('the wordmark\'s name', () => {
  const tabs = useContext(shared, { width: 390 });
  it('is "P&P, Paid & Penalized" where the P&P mark shows, and "Paid & Penalized" where the words do', () => withPage(tabs, { path: HOSPITAL }, async (page) => {
    for (const [width, path, name] of [[390, SITE.pages.about, 'P&P, Paid & Penalized'], [390, HOSPITAL, 'P&P, Paid & Penalized'], [800, HOSPITAL, 'P&P, Paid & Penalized'], [800, SITE.pages.about, 'Paid & Penalized'], [1280, HOSPITAL, 'Paid & Penalized']]) {
      await page.setViewportSize({ width, height: 600 });
      await visit(page, tabs.base, path);
      const shows = await page.locator('a.wordmark .wordmark__short').isVisible() ? 'mark' : 'words';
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
});
