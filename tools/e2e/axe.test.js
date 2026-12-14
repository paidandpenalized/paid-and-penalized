// The axe run's controls and the page states the per-page run (pages.test.js) does not reach: axe flags what it should
// and reports text it cannot judge, the paper it judges text on is the grain's measured worst, the program page passes
// with its search list open and with the header's program map open (a group marked, a program current) or its Tools list,
// light and dark, and the tables that stack on a phone keep their column heads. axe.js has how a page is
// judged. Runs against dist/ (make build) or any URL (E2E_BASE_URL); see site.js.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM_PATH, METHODS_PATH } from '../ci/page-types.js';
import { AXE_WIDTHS, audit, grainWorst, runAxe } from './axe.js';
import { CONCURRENCY, SCHEMES, SEARCH_BOXES, eventually, popoverOpen, searchIn, useBrowser, useContext, withPage } from './lib.js';

const shared = useBrowser();

describe('axe finds what it should (a positive control)', () => {
  // A page of our own in a context like the real ones, audited the way the real pages are.
  async function control(body) {
    const context = await shared.browser.newContext();
    try {
      const page = await context.newPage();
      await page.setContent(`<!doctype html><html lang="en"><title>control</title><main><h1>control</h1>${body}</main>`);
      return await runAxe(page);
    } finally {
      await context.close();
    }
  }
  const GIF = 'url(data:image/gif;base64,R0lGODlhAQABAAAAACw=)';

  it('flags a missing alternative, a nameless button and low contrast', async () => {
    const { violations, passes } = await control(`<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><button></button><p style="color:#ccc;background:#fff">faint words</p>`);
    assert.ok(passes > 0, 'axe checked rules');
    const ids = violations.map((v) => v.id);
    for (const id of ['image-alt', 'button-name', 'color-contrast']) assert.ok(ids.includes(id), `${id} not among ${ids}`);
  });

  it('reports text over an image, a gradient or under a pseudo-element as unjudged (what flatten exists to avoid)', async () => {
    const { unjudgedDrawnOver } = await control(`<style>#over { position: relative } #over::after { content: ''; position: absolute; top: 0; right: 0; bottom: 0; width: 100%; background: linear-gradient(to right, transparent, #fff) }</style>
<p id="img" style="background-image:${GIF}">over an image</p><p id="grad" style="background-image:linear-gradient(#fff,#ddd)">over a gradient</p><p id="over">under a pseudo-element</p>`);
    assert.deepEqual(unjudgedDrawnOver.sort(), ['#grad', '#img', '#over']);
  });
});

// The colour the run lays under the text is measured, not the flat paper: the grain darkens the light paper and lightens
// the dark one. Both colours are printed with the run.
describe('the paper axe judges text on is the grain\'s worst pixel', () => {
  const total = (rgb) => rgb.match(/\d+/g).slice(0, 3).map(Number).reduce((a, b) => a + b);
  const tabs = useContext(shared);
  for (const scheme of SCHEMES) {
    it(scheme, (t) => withPage(tabs, { path: '/', scheme }, async (page) => {
      const { paper, worst } = await grainWorst(page);
      t.diagnostic(`${scheme}: the paper is ${paper}; the grain's worst pixel for text is ${worst}`);
      assert.notEqual(worst, paper, 'the grain changes the paper');
      if (scheme === 'light') assert.ok(total(worst) < total(paper), `the light paper's worst pixel ${worst} is darker than ${paper}`);
      else assert.ok(total(worst) > total(paper), `the dark paper's worst pixel ${worst} is lighter than ${paper}`);
    }));
  }
});

// The list the search shows under its box, open with the first match active: in the top bar, and in the program page's
// hero (the larger box, on top of the page's own content).
for (const scheme of SCHEMES) {
  for (const width of AXE_WIDTHS) {
    describe(`the program page with a search list open, ${scheme}, ${width} px wide`, { concurrency: CONCURRENCY }, () => {
      const tabs = useContext(shared, { width });
      for (const [where, container] of SEARCH_BOXES) {
        it(`in ${where}`, () => withPage(tabs, { path: PROGRAM_PATH, scheme }, async (page) => {
          const { box, list } = searchIn(page, container);
          // On a phone the bar's search is behind the find button, which opens it as a row under the bar.
          const find = page.locator(`${container} .fam__find`);
          if (await find.isVisible()) await find.click();
          await box.pressSequentially('hosp');
          await list.first().waitFor();
          await box.press('ArrowDown');
          await audit(page, `${PROGRAM_PATH} with the list open in ${where}`);
        }));
      }
    });
  }
}

// Review Focus 5: the header's popovers open on a program's page, in light and dark: their labels, their rules, the
// current program's bar and the "Under construction" slips meet contrast, and nothing else in them fails. A group's
// dropdown opened by its tab on a desktop, wide and just past the phone's header (the current program's group's, then, if
// it has no slip, a group's that has one), the program map by the Menu button on a phone (All Programs and the extras in
// it); and the bar's Tools list.
for (const scheme of SCHEMES) {
  describe(`the header's dropdowns and program map open, ${scheme}`, { concurrency: CONCURRENCY }, () => {
    for (const width of [1280, 960, 390]) {
      const tabs = useContext(shared, { width });
      it(`${width} px`, () => withPage(tabs, { path: PROGRAM_PATH, scheme }, async (page) => {
        // Opened from the keyboard (focus, Enter), which every engine's automation delivers; shell.test.js covers the
        // pointer.
        const phone = await page.evaluate(() => matchMedia('screen and (max-width: 56em)').matches);
        // The phone's Menu, or on a desktop the group holding the current program (its tab is the one marked current).
        const opener = page.locator(phone ? '.fam__menu' : '.groups button[aria-current]').first();
        const id = await opener.getAttribute('popovertarget');
        await opener.focus();
        await page.keyboard.press('Enter');
        await eventually(() => popoverOpen(page, id), 'it opens');
        assert.equal(await page.locator(`#${id} a[aria-current="page"]`).count(), 1, 'the program is current');
        // The list just opened, audited while it is the one open.
        await audit(page, `${PROGRAM_PATH} at ${width} px, ${scheme}, ${id === 'pmap' ? 'the program map' : 'the current group\'s dropdown'} open`);
        // An "Under construction" slip must be audited too: the map holds every group's, so on a phone it is in the list
        // just audited; a group's dropdown holds one only if one of its programs is under construction (read from the DOM,
        // not assumed by position), else another group's dropdown that holds one is opened and audited in its turn.
        const slips = await page.locator(`#${id} .pmap__tag`).count();
        if (phone || slips) {
          assert.ok(slips >= 1, 'an "Under construction" slip is in it');
          return;
        }
        const other = page.locator('.groups button[data-group]:not([aria-current])');
        let target = null;
        for (let n = 0; n < await other.count() && target === null; n++) {
          const candidate = await other.nth(n).getAttribute('popovertarget');
          if ((await page.locator(`#${candidate} .pmap__tag`).count()) >= 1) target = { tab: other.nth(n), id: candidate };
        }
        assert.ok(target, 'some group holds an "Under construction" slip');
        await page.keyboard.press('Escape');
        await eventually(async () => !(await popoverOpen(page, id)), 'the current group\'s dropdown closes');
        await target.tab.focus();
        await page.keyboard.press('Enter');
        await eventually(() => popoverOpen(page, target.id), 'a group with a slip opens');
        await audit(page, `${PROGRAM_PATH} at ${width} px, ${scheme}, a group with an "Under construction" slip open`);
      }));
    }
    const desktop = useContext(shared, { width: 1280 });
    it('1280 px, the Tools list', () => withPage(desktop, { path: PROGRAM_PATH, scheme }, async (page) => {
      await page.locator('.fam__extras button[popovertarget="ptools"]').focus();
      await page.keyboard.press('Enter');
      await eventually(() => popoverOpen(page, 'ptools'), 'the Tools list opens');
      await audit(page, `${PROGRAM_PATH} at 1280 px, ${scheme}, the Tools list open`);
    }));
  });
}

// Below 600 px three Methods tables stack their rows and clip their column heads (sites/hacrp/web/styles.css). A head
// removed with display: none would leave the stacked cells without the names axe never asks for. Playwright's snapshot of
// the accessibility tree leaves out what is display: none and keeps what is only clipped, in every engine; it models the
// tree from the page rather than reading the browser's own (Chrome's real tree, read through the protocol, has the heads
// too, and loses them with display: none). Each table must show every head it has, and a control shows the check bite.
describe('the tables that stack on a phone keep their column heads', () => {
  const STACKED = ['.receipt--dollars table', 'table.takes', 'table.receipts'];
  const heads = async (table) => ((await table.ariaSnapshot()).match(/^\s*- columnheader\b/gm) ?? []).length;
  const tabs = useContext(shared, { width: 390 });

  it('on the Methods page, each one, and the control', () => withPage(tabs, { path: METHODS_PATH }, async (page) => {
    for (const selector of STACKED) {
      const table = page.locator(selector);
      const expected = await table.locator('thead th').count();
      assert.ok(expected >= 3, `${selector} has its column heads in the markup`);
      assert.equal(await heads(table), expected, `${selector}: column heads in the accessibility tree`);
    }
    // The control: one table's head removed the way the page once did.
    const [first] = STACKED;
    await page.locator(`${first} thead`).evaluate((thead) => thead.style.setProperty('display', 'none', 'important'));
    assert.equal(await heads(page.locator(first)), 0, `${first}: the check does not see a head removed with display: none`);
  }));
});
