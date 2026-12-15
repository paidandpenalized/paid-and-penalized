// The placeholder pages (hub/coming.js): one at the folder of each program with no page here, from the registry, and the
// physician-advisor page's. They say the page is not built (or, for a program on its way, under construction) and
// promise no page and no date. Built from the real dollar file for HVBP's figure; no hospital is named here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContext } from '../../pipeline/site/context.js';
import { ASSETS, headerOf, footerOf, mapOf, withTemp } from '../../pipeline/test/helpers.js';
import { textOf } from '../../pipeline/site/html.js';
import { programDek } from '../../web/programs.js';
import { money } from '../../web/render/format.js';
import { escapeHtml } from '../../web/render/html.js';
import { feedbackFor } from '../../web/render/layout.js';
import { COPY as NAV } from '../../web/nav-copy.js';
import { NAV_GROUPS, PHYSICIAN_ADVISORS_PATH, PLACEHOLDER_PROGRAMS, navState, underConstruction } from '../../web/site.js';
import { advisorsPage, comingPage } from '../coming.js';
import { COPY } from '../coming/copy.js';
import { loadHub } from '../data.js';
import { hubHospitals, storyFacts } from '../model.js';
import { generateHub } from '../pages.js';
import { NOINDEX, element, mainOf } from './helpers.js';

const HUB = loadHub();
const FACTS = storyFacts(hubHospitals(HUB));
const FY = String(ASSETS.shell.fy);
const esc = (text) => escapeHtml(text);
const cardOf = (page) => element(mainOf(page), '<div class="form rd__sum cm__card">', 'div');
const render = (program, facts = FACTS) => comingPage({ program, facts, assets: ASSETS, robots: 'noindex' });
const HVBP = PLACEHOLDER_PROGRAMS.find((p) => p.id === 'hvbp');
const OTHERS = PLACEHOLDER_PROGRAMS.filter((p) => !p.inData);
const groupLabel = (p) => NAV_GROUPS.find((g) => g.id === p.group).label;
const ADVISORS = advisorsPage({ assets: ASSETS, robots: 'noindex' });

test('the registry holds HVBP, in the data, and five programs that are not; each has a placeholder page', () => {
  assert.deepEqual(PLACEHOLDER_PROGRAMS.map((p) => p.id), ['hvbp', 'wage-index', 'dsh', 'ime', 'iqr', 'pi']);
  assert.deepEqual(PLACEHOLDER_PROGRAMS.filter((p) => p.inData).map((p) => p.id), ['hvbp']);
});

test('the build writes a placeholder page at each program\'s folder: noindex, one h1; HVBP\'s tab current, and no tab for a program under consideration', () =>
  withTemp('pp-coming-', async (dir) => {
    const ctx = createContext({ outDir: dir, env: 'production', assets: ASSETS });
    await generateHub(ctx, { hospitals: [] });
    for (const p of PLACEHOLDER_PROGRAMS) {
      const text = readFileSync(join(dir, p.path, 'index.html'), 'utf8');
      assert.equal(text.match(/<h1[\s>]/g)?.length, 1, `${p.id}: one h1`);
      assert.ok(text.includes(NOINDEX), `${p.id}: never indexed`);
      assert.ok(!ctx.indexable.includes(p.path), `${p.id}: not in the sitemap's list`);
      assert.ok(text.includes(`<title>${esc(p.name)} · Paid &amp; Penalized</title>`), `${p.id}: title`);
      // A program under construction is in the program map, current here with its group's tab; one under consideration
      // is in neither, so nothing is current.
      const shown = navState(p) !== 'hidden';
      if (shown) assert.match(headerOf(text), new RegExp(`<a href="${p.path}" data-program="${p.id}" aria-current="page">`), `${p.id}: current in the map`);
      else assert.ok(!headerOf(text).includes(`href="${p.path}"`), `${p.id}: not in the map`);
      assert.equal(mapOf(headerOf(text)).match(/aria-current="page"/g)?.length ?? 0, shown ? 1 : 0, `${p.id}: its map link, or nothing`);
      assert.equal(headerOf(text).match(new RegExp(`data-group="${p.group}" aria-current="true"`, 'g'))?.length ?? 0, shown ? 1 : 0, `${p.id}: its group tab, or nothing`);
      assert.ok(text.includes(`href="${esc(feedbackFor({ path: p.path }))}"`), `${p.id}: the prefilled feedback link`);
      assert.doesNotMatch(text, /NaN|undefined|Infinity|\[object/, `${p.id}: no stray value`);
    }
  }));

test('the page: kicker with the abbreviation, the group (the header\'s tab label) and the status ("Under construction" for a program on its way: HVBP, in the estimates, and Local Wages, the next built; "Under consideration" for the rest); the name as the display-face h1; the dek', () => {
  for (const p of PLACEHOLDER_PROGRAMS) {
    const main = mainOf(render(p));
    const status = underConstruction(p) ? 'Under construction' : 'Under consideration';
    assert.ok(main.includes(`<p class="cap kicker rd__kicker">${esc(p.ab)} · ${esc(groupLabel(p))} · ${status}</p>`), `${p.id}: kicker`);
    assert.ok(main.includes(`<h1 class="rd__title">${esc(p.name)}</h1>`), `${p.id}: h1`);
    assert.ok(main.includes(`<p class="dek">${esc(programDek(p.id))}</p>`), `${p.id}: dek`);
    assert.ok(main.indexOf('class="cap kicker"') < main.indexOf('<h1'), `${p.id}: the kicker over the h1`);
  }
  assert.ok(mainOf(render(PLACEHOLDER_PROGRAMS.find((p) => p.id === 'wage-index'))).includes('<p class="cap kicker rd__kicker">Wage index · Payments &amp; Finances · Under construction</p>'), 'Local Wages, as the map says');
});

test('two buttons: back to all programs, and to the live programs on the front page', () => {
  for (const p of PLACEHOLDER_PROGRAMS) {
    const main = mainOf(render(p));
    assert.ok(main.includes('<p class="rd__go cm__acts"><a href="/"><span class="ico ico--arrow cm__back" aria-hidden="true"></span> All Programs</a><a href="/#programs">The live programs</a></p>'), `${p.id}: the buttons`);
  }
});

test('the status card: a title bar (with the year only beside a figure), a hatched band, the CMS name, the figures, the stamp (under construction for a program on its way, with or without data)', () => {
  for (const p of PLACEHOLDER_PROGRAMS) {
    const main = mainOf(render(p));
    const year = p.inData ? `<span>FY${FY}</span>` : '';
    assert.ok(main.includes(`<p class="form__title"><span>${esc(p.ab)} · Page status</span>${year}</p>`), `${p.id}: title bar`);
    const band = underConstruction(p) ? 'This program’s page is under construction.' : 'This program’s page isn’t built yet.';
    assert.ok(main.includes(`<div class="cm__wait"><p>${band}</p></div>`), `${p.id}: the hatched band`);
    assert.ok(main.includes(`<p class="field__label"><span class="field__no">1</span>Program</p>`), `${p.id}: field 1`);
    assert.ok(main.includes(`<p class="field__value field__value--text">${esc(p.long)}</p>`), `${p.id}: CMS's name`);
    assert.ok(main.includes(`<p class="field__label"><span class="field__no">2</span>Figures</p>`), `${p.id}: field 2`);
    // The stamp is decoration (the band and the kicker say it), so a screen reader skips it.
    const stamp = underConstruction(p) ? 'Under construction' : 'Not built';
    assert.ok(main.includes(`<div class="cm__stamp" aria-hidden="true"><p class="stamp stamp--ink">${stamp}</p></div>`), `${p.id}: the stamp`);
  }
});

test('HVBP\'s figure is what the data moves between hospitals, estimated, with the estimate tag; the others have none', () => {
  assert.ok(FACTS.vbpBonus > 0, 'the data moves some money');
  const card = cardOf(render(HVBP));
  assert.ok(textOf(card).includes(`${money(FACTS.vbpBonus)} moved between hospitals, estimated FY${FY}`), 'the figure, in words');
  assert.ok(card.includes(`<b>${esc(money(FACTS.vbpBonus))}</b>`), 'the amount stands out');
  assert.ok(card.includes('<a class="est-tag" href="/methods/#estimate"'), 'carries the estimate tag, linked to how it is estimated');
  assert.ok(!textOf(card).includes('Not estimated here'), 'HVBP has a figure');
  // The figure follows the data it is given.
  assert.ok(textOf(cardOf(render(HVBP, { ...FACTS, vbpBonus: 5e6 }))).includes(`${money(5e6)} moved between hospitals, estimated FY${FY}`));
  for (const p of OTHERS) {
    const card = cardOf(render(p));
    assert.ok(textOf(card).includes('Not estimated here'), `${p.id}: none`);
    assert.ok(!card.includes('est-tag') && !card.includes('moved between hospitals') && !card.includes('$'), `${p.id}: no figure, no tag`);
    assert.doesNotMatch(card, /FY\d/, `${p.id}: no fiscal year on a card with no figure`);
  }
});

test('"Want this one?" links to the feedback form prefilled with this page: one in the main, one in the footer', () => {
  for (const p of PLACEHOLDER_PROGRAMS) {
    const page = render(p);
    const main = mainOf(page);
    const href = feedbackFor({ path: p.path });
    assert.ok(textOf(main).includes('Want this one? Say so on the feedback form'), `${p.id}: the sentence`);
    assert.equal(main.split(`href="${esc(href)}"`).length - 1, 1, `${p.id}: one feedback link in the main`);
    assert.match(main, new RegExp(`Want this one\\? Say so on the <a href="${esc(href).replace(/[?.]/g, '\\$&')}" target="_blank" rel="noopener">feedback form`), `${p.id}: opens in a new tab`);
    assert.equal(footerOf(page).match(/href="https:\/\/docs\.google\.com\/forms\//g)?.length, 1, `${p.id}: the footer keeps its own single feedback link`);
  }
});

test('a program in the data with no figure to show is an error', () => {
  assert.throws(() => render({ ...OTHERS[0], inData: true }), /no figure/);
  assert.throws(() => render(HVBP, { ...FACTS, vbpBonus: Number.NaN }), RangeError);
});

test('a program in a group the header has no tab for is an error that names the program and the group', () => {
  assert.throws(() => render({ ...OTHERS[0], group: 'elsewhere' }), (e) => e instanceof RangeError && e.message.includes(`"${OTHERS[0].id}"`) && e.message.includes('"elsewhere"'));
});

// The words' own guards (no digit, the house words, no promise of a program, page or date, of a reply, fix or deletion)
// are the shared ones, which scan hub/coming/copy.js (copy-gate.test.js, web/test/house-words.test.js); the whole rendered
// page's promise words, hub/test/promises.test.js. What only the page can break:
test('the page itself promises no date and no turnaround, and judges and ranks no one', () => {
  for (const p of PLACEHOLDER_PROGRAMS) {
    const text = textOf(mainOf(render(p)));
    assert.doesNotMatch(text, /\b(will launch|by (next|the end)|in (a|the next) (week|month|few)|best|worst|rank(s|ed|ing)?|should)\b/i, p.id);
  }
});

// ---------- the physician-advisor page: the same masthead and status card, for a section not built ----------

test('the build writes the physician-advisor page at its folder: noindex, not in the sitemap, one h1; its own links current and nothing else', () =>
  withTemp('pp-advisors-', async (dir) => {
    const ctx = createContext({ outDir: dir, env: 'production', assets: ASSETS });
    await generateHub(ctx, { hospitals: [] });
    const text = readFileSync(join(dir, PHYSICIAN_ADVISORS_PATH, 'index.html'), 'utf8');
    assert.equal(text.match(/<h1[\s>]/g)?.length, 1);
    assert.ok(text.includes(NOINDEX), 'never indexed');
    assert.ok(!ctx.indexable.includes(PHYSICIAN_ADVISORS_PATH), 'not in the sitemap\'s list');
    assert.ok(!readFileSync(join(dir, 'sitemap.xml'), 'utf8').includes(PHYSICIAN_ADVISORS_PATH), 'not in the sitemap');
    assert.ok(text.includes('<title>For Physician Advisors · Paid &amp; Penalized</title>'));
    assert.equal(headerOf(text).match(/aria-current/g)?.length, 2, 'the bar\'s link and the map\'s, nothing else');
    assert.ok(text.includes(`href="${esc(feedbackFor({ path: PHYSICIAN_ADVISORS_PATH }))}"`), 'the prefilled feedback link');
    assert.doesNotMatch(text, /NaN|undefined|Infinity|\[object/);
  }));

test('the physician-advisor page: its kicker says it is not built, its h1 is the bar\'s link words, its dek says what the section is for; a status card stamped "Not built"', () => {
  const main = mainOf(ADVISORS);
  assert.ok(main.includes(`<p class="cap kicker rd__kicker">${COPY.advisorsKicker}</p>`), 'kicker');
  assert.equal(COPY.advisorsKicker, 'Physician advisors · Not built');
  assert.ok(main.includes(`<h1 class="rd__title">${NAV.forPhysicianAdvisors}</h1>`), 'h1: the same words as the link to it');
  assert.ok(main.includes(`<p class="dek">${COPY.advisorsDek}</p>`), 'the dek');
  assert.match(textOf(main), /directory of resources for physician advisors/);
  assert.ok(main.includes('<p class="rd__go cm__acts"><a href="/"><span class="ico ico--arrow cm__back" aria-hidden="true"></span> All Programs</a></p>'), 'one way back');
  const card = cardOf(ADVISORS);
  assert.ok(card.includes('<p class="form__title"><span>Page status</span></p>'), 'title bar, no year');
  assert.ok(card.includes('<div class="cm__wait"><p>This page isn’t built yet.</p></div>'), 'the hatched band');
  assert.ok(card.includes(`<p class="field__label"><span class="field__no">1</span>${COPY.advisorsSectionLabel}</p>`), 'field 1');
  assert.ok(card.includes('<div class="cm__stamp" aria-hidden="true"><p class="stamp stamp--ink">Not built</p></div>'), 'the stamp');
  assert.ok(textOf(main).includes('Say so on the feedback form'), 'the ask');
});

test('the physician-advisor page promises no date and no turnaround, and names no figure', () => {
  const text = textOf(mainOf(ADVISORS));
  assert.doesNotMatch(text, /\b(will|by (next|the end)|in (a|the next) (week|month|few)|best|worst|rank(s|ed|ing)?|should)\b/i);
  // The card's field number aside (its form's box), no digit: no number, no year, no date.
  assert.doesNotMatch(textOf(mainOf(ADVISORS).replace(/<span class="field__no">1<\/span>/, '')), /\d/, 'no number, no year, no date');
});
