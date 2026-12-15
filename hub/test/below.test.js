// What sits below the home page's story (hub/home/below.js, hub/client/story/worksheet.js): the program directory (a card
// per program with data, each with its national figure and a histogram, then the programs under consideration as dashed
// slips), the methods in brief with a worksheet that adds up one hospital's estimate, and the invitation. Built from the
// real data; no hospital is named here (the worksheet's is the example, read from the data by its CCN; synthetic rows use
// invented CCNs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pctOf, programDollars } from '../../engine/js/dollars/whatif.js';
import { tags, textOf } from '../../pipeline/site/html.js';
import { ASSETS, footerOf } from '../../pipeline/test/helpers.js';
import { HAC_TOP_SHARE, programDek } from '../../web/programs.js';
import { copyText } from '../../web/render/components.js';
import { count, factorText, fractionWord, money, moneyRange, numberWord, pct } from '../../web/render/format.js';
import { escapeHtml } from '../../web/render/html.js';
import { feedbackFor } from '../../web/render/layout.js';
import { NAV_GROUPS, SITE, abBeside, hospitalPathOf, underConstruction } from '../../web/site.js';
import { paintWorksheet, worksheetModel } from '../client/story/worksheet.js';
import { loadHub } from '../data.js';
import { BIN_POINTS, directory, programBins } from '../home/below.js';
import { COPY } from '../home/copy.js';
import { simpleFraction } from '../home/claims.js';
import { homePage } from '../home/page.js';
import { EXAMPLE_CCN, hubHospitals, stateTotals, storyFacts } from '../model.js';
import { decodedHub, element, elements } from './helpers.js';

const hub = loadHub();
const hospitals = hubHospitals(hub);
const facts = storyFacts(hospitals);
const fy = hub.fy;
const assets = { ...ASSETS, shell: { ...ASSETS.shell, fy } };
const out = homePage({ hospitals, facts, states: stateTotals(hospitals), shapes: hub.shapes, bands: hub.dollars.bands, assets, robots: 'noindex' });
const estimated = hospitals.filter((h) => h.est);
const example = hospitals.find((h) => h.ccn === EXAMPLE_CCN);

const words = (html) => textOf(html).trim();

const PROGRAMS = { hrrp: { key: 'hrrp', listed: 'hrrpListed' }, hacrp: { key: 'hac', listed: 'hacListed' }, hvbp: { key: 'hvbp', listed: 'vbpListed' } };
// The hospitals with an estimate that are in a program's file, and each one's dollars as a percent of its pay.
const inProgram = (id) => estimated.filter((h) => !PROGRAMS[id].listed || h.est[PROGRAMS[id].listed]);
const percentOf = (h, id) => (h.est[PROGRAMS[id].key] * 100) / h.est.total;

test('the directory: #programs with its kicker, a heading that counts the programs live, under construction (with data, no page here) and under consideration, and the gross figure in its lede', () => {
  const section = element(out, '<section class="bsec" id="programs"', 'section');
  assert.match(section, /^<section class="bsec" id="programs" aria-labelledby="programs-h">/);
  assert.ok(words(section).startsWith('The programs'), 'the kicker');
  // A scenario (no payment) is neither live nor under consideration: it has a card of its own. Under construction: the
  // programs on their way (HVBP, in the estimates, and Local Wages, the next built), as the header's map says; under
  // consideration: the rest with no page here.
  const live = SITE.programs.filter((p) => p.stage === 'live' && !p.scenario).length;
  const building = SITE.programs.filter(underConstruction).length;
  assert.equal(building, 2, 'HVBP and Local Wages');
  const considered = SITE.programs.filter((p) => p.stage === 'soon' && !underConstruction(p)).length;
  assert.equal(words(element(section, '<h2 id="programs-h"', 'h2')), `${numberWord(live).replace(/^./, (c) => c.toUpperCase())} live, ${numberWord(building)} under construction, ${numberWord(considered)} under consideration.`);
  const lede = words(element(section, '<p class="bsec__lede"', 'p'));
  assert.ok(lede.includes(money(facts.gross)), lede);
  assert.ok(lede.includes(`FY${fy}`) && lede.includes('estimated'), lede);
  // The estimate is the penalty and bonus programs' alone (TEAM, live here, is outside it): the lede names their group by
  // its tab label, never a count of programs (a count goes stale, and "three" next to "four live" reads as taking TEAM
  // in), never TEAM, and never "quality program(s)" (round 2: the group is Penalties & Bonuses).
  const number = '(?:one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
  assert.doesNotMatch(lede, new RegExp(`\\bthese\\s+${number}\\b|\\b(?:${number}|both)\\s+(?:\\w+\\s+)?(?:programs|cards)\\b`, 'i'), `the lede counts no programs: ${lede}`);
  assert.doesNotMatch(lede, /TEAM|surgical|episode/i, 'TEAM is outside the estimate sentence');
  assert.ok(lede.startsWith(`Under ${NAV_GROUPS.find((g) => g.id === 'penalties').label},`), `the lede names the group: ${lede}`);
  assert.doesNotMatch(words(section), /quality programs?/i, 'the directory never says "quality program(s)"');
  assert.ok(SITE.programs.some((p) => !p.inData && p.stage === 'live' && !p.scenario), 'a live program outside the estimates (TEAM) is on the page');
  // It sits below the story, in the page's main.
  assert.ok(out.indexOf('id="programs"') > out.indexOf('<div class="story" data-story>'));
  assert.ok(out.indexOf('id="programs"') < out.indexOf('</main>'));
});

test('a card per program with data: name, abbreviation, dek, the national figure with its tag and year, and the way to its page', () => {
  const cards = elements(out, '<article class="pc"', 'article');
  const expected = [
    ['hrrp', money(facts.hrrpSum), `not paid to hospitals nationally, FY${fy}`],
    ['hacrp', money(facts.hacSum), `not paid to hospitals nationally, FY${fy}`],
    ['hvbp', `${money(facts.vbpBonus)} moved`, `net ${money(facts.vbpNet)} nationally, FY${fy}`],
  ];
  assert.equal(cards.length, expected.length);
  cards.forEach((card, i) => {
    const [id, figure, sub] = expected[i];
    const p = SITE.programs.find((x) => x.id === id);
    assert.match(card, new RegExp(`<h3><span>${p.name}</span> <abbr class="ab" title="${p.long}">${p.ab}</abbr></h3>`), id);
    assert.equal(words(element(card, '<p class="pc__dek"', 'p')), programDek(id), id);
    const big = element(card, '<p class="pc__big"', 'p');
    assert.ok(words(big).startsWith(figure), `${id}: ${words(big)}`);
    assert.match(big, /<a class="est-tag" href="\/methods\/#estimate" aria-label="[^"]+">Estimate<\/a>/, id);
    assert.equal(words(element(card, '<p class="pc__sub"', 'p')), sub, id);
    // The way to its page: the program's short name, the same on every card (so the three read evenly on one line), with
    // its name said to a screen reader after it; a program whose page is under construction says so.
    const link = underConstruction(p)
      ? `<a class="go" href="${p.path}" aria-label="${p.ab}: under construction, ${p.name}">${p.ab}: under construction`
      : `<a class="go" href="${p.path}" aria-label="Open ${p.ab}, ${p.name}">Open ${p.ab}`;
    assert.ok(card.includes(`${link}<span class="ico ico--arrow" aria-hidden="true"></span></a>`), id);
  });
  assert.deepEqual(cards.map((c) => /<a class="go" href="([^"]+)"/.exec(c)[1]), ['/hrrp/', '/hacrp/', '/hvbp/']);
});

test('each card\'s takeaway is the data\'s: Readmissions\' share at $0, the HAC step, value-based purchasing\'s two sides', () => {
  const [hrrp, hac, vbp] = elements(out, '<article class="pc"', 'article').map((c) => words(element(c, '<figcaption', 'figcaption')));
  const zero = inProgram('hrrp').filter((h) => h.est.hrrp === 0).length / inProgram('hrrp').length;
  const near = simpleFraction(zero);
  assert.equal(hrrp, near?.part === 1 ? `Most cuts are small; about one hospital in ${numberWord(near.whole)} pays $0.` : hrrp);
  assert.match(hrrp, /^Most cuts are small; /);
  assert.equal(hac, `One flat step: ${fractionWord(HAC_TOP_SHARE, 'the')} with the highest scores take the 1% cut; the rest pay $0.`);
  assert.equal(vbp, 'One pool, two sides: the cuts on the left pay for the bonuses on the right.');
  // Value-based purchasing's dek already says budget-neutral; the takeaway does not say it again.
  assert.doesNotMatch(vbp, /budget-neutral/i);
});

test('programBins bins each hospital\'s percent of pay as its estimate carries it (est.pct, the engine\'s one rule)', () => {
  // Synthetic rows (invented CCNs) that carry only their percents: the bins follow est.pct, not arithmetic of their own.
  const row = (ccn, hrrp) => ({ ccn, est: { hrrpListed: true, vbpListed: true, pct: { hrrp, hac: 0, hvbp: 0, net: hrrp } } });
  assert.deepEqual(programBins([row('990001', -0.5), row('990002', -0.45), row('990003', 0), { ccn: '990004', est: null }], 'hrrp'), {
    n: 3, zero: 1, cut: 2, bonus: 0, bins: [{ lo: -3 * BIN_POINTS, n: 2 }],
  });
});

test('each card\'s histogram: bins of 0.2 points whose counts add to the program\'s hospitals, $0 apart, one path per ink, two labels', () => {
  assert.equal(BIN_POINTS, 0.2);
  const cards = elements(out, '<article class="pc"', 'article');
  for (const [i, id] of ['hrrp', 'hacrp', 'hvbp'].entries()) {
    const members = inProgram(id);
    const { zero, bins, n } = programBins(hospitals, id);
    assert.equal(n, members.length, `${id}: the program's hospitals`);
    assert.equal(zero + bins.reduce((sum, b) => sum + b.n, 0), members.length, `${id}: the bars add to the program's hospitals`);
    assert.equal(zero, members.filter((h) => h.est[PROGRAMS[id].key] === 0).length, `${id}: $0 in its own gutter`);
    // Every hospital away from $0 is in the bin that holds its percent; no bin straddles $0.
    for (const b of bins) {
      assert.ok(b.n > 0);
      assert.ok(b.lo >= 0 || b.lo + BIN_POINTS <= 1e-9, `${id}: a bin straddles $0`);
      const inside = members.filter((h) => { const v = percentOf(h, id); return v !== 0 && v >= b.lo - 1e-9 && v < b.lo + BIN_POINTS - 1e-9; }).length;
      assert.equal(inside, b.n, `${id}: the bin from ${b.lo}`);
    }
    // The drawing: an image with its takeaway, a path per ink whose bars are the bins (cuts in pen, bonuses in rew, $0
    // neutral), and two labels.
    const svg = element(cards[i], '<svg class="st pc__hist"', 'svg');
    assert.match(svg, /role="img" aria-label="[^"]+"/);
    const label = /aria-label="([^"]+)"/.exec(svg)[1];
    assert.ok(label.includes(count(members.length)), label);
    // Natural words: the program's full name (no abbreviation to spell out), and only the groups it has (no "0 with a
    // bonus" for a program that pays none, no "0 at $0").
    const p = SITE.programs.find((x) => x.id === id);
    assert.ok(label.startsWith(`${count(members.length)} hospitals in the ${p.long}, `), label);
    assert.ok(!label.includes(p.ab), `${id}: the label spells out its abbreviation`);
    assert.doesNotMatch(label, /(?:^|\D)0 (?:cut|at|with)/, `${id}: a group of none`);
    const cutCount = members.filter((h) => h.est[PROGRAMS[id].key] < 0).length;
    const bonusCount = members.filter((h) => h.est[PROGRAMS[id].key] > 0).length;
    const parts = [cutCount && `${count(cutCount)} cut`, zero && `${count(zero)} at $0`, bonusCount && `${count(bonusCount)} with a bonus`].filter(Boolean);
    assert.ok(label.endsWith(`: ${parts.join(', ')}.`), label);
    const bars = (ink) => [...tags(svg, { names: ['path'] })].filter(({ attrs }) => attrs.class === `st__d st__d--${ink}`);
    const subpaths = (ink) => bars(ink).reduce((total, { attrs }) => total + attrs.d.split('M').length - 1, 0);
    assert.ok(bars('pen').length <= 1 && bars('rew').length <= 1 && bars('neu').length <= 1, `${id}: one path per ink`);
    assert.equal(subpaths('pen'), bins.filter((b) => b.lo < 0).length, `${id}: a bar per cut bin`);
    assert.equal(subpaths('rew'), bins.filter((b) => b.lo >= 0).length, `${id}: a bar per bonus bin`);
    assert.equal(subpaths('neu'), zero ? 1 : 0, `${id}: the $0 bar`);
    for (const { attrs } of [...bars('pen'), ...bars('rew'), ...bars('neu')]) assert.doesNotMatch(attrs.d, /\.\d\d/, 'coordinates rounded to a tenth');
    const labels = [...svg.matchAll(/<text class="st__out"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
    const cutN = members.filter((h) => h.est[PROGRAMS[id].key] < 0).length;
    const bonusN = members.filter((h) => h.est[PROGRAMS[id].key] > 0).length;
    assert.deepEqual(labels, [`${count(cutN)} cut`, bonusN ? `${count(bonusN)} bonus` : `${count(zero)} at $0`], id);
  }
});

// The directory's grouping is the header's: one heading per group, the four tab labels in order, each over its
// programs in the registry's order, every program in exactly one (the cards first, then the slips).
const section = element(out, '<section class="bsec" id="programs"', 'section');
const groupsOf = (html) => elements(html, '<div class="dg"', 'div');
const hrefsOf = (html, open, name) => elements(html, open, name).map((x) => /<a class="(?:go|slip)" href="([^"]+)"/.exec(x)[1]);

test('the directory\'s groups are the header\'s: the four tab labels in order, each over its programs in registry order, cards then slips', () => {
  const groups = groupsOf(section);
  assert.deepEqual(groups.map((g) => words(element(g, '<p class="grp cap"', 'p'))), [`${NAV_GROUPS[0].label} Estimated FY${fy}`, ...NAV_GROUPS.slice(1).map((g) => g.label)]);
  assert.ok(groups[0].includes('<p class="grp cap"><span>Penalties &amp; Bonuses</span><span>Estimated FY'), 'the estimates\' year beside the group that holds them');
  groups.forEach((g, i) => {
    const { id } = NAV_GROUPS[i];
    const members = SITE.programs.filter((p) => p.group === id);
    assert.match(g, new RegExp(`^<div class="dg" data-group="${id}">`));
    const cards = hrefsOf(g, '<article class="pc', 'article');
    const slips = hrefsOf(g, '<a class="slip"', 'a');
    const order = (paths) => members.map((p) => p.path).filter((path) => paths.includes(path));
    assert.deepEqual(cards, order(cards), `${id}: cards in registry order`);
    assert.deepEqual(slips, order(slips), `${id}: slips in registry order`);
    assert.deepEqual([...cards, ...slips].sort(), members.map((p) => p.path).sort(), `${id}: every member, once`);
    if (slips.length && cards.length) assert.ok(g.indexOf('<a class="slip"') > g.lastIndexOf('<article'), `${id}: the slips after the cards`);
  });
  assert.doesNotMatch(section, /Quality programs<|Measures, not payments|Scenarios, not payments|Episode payment|Price adjustments|Reporting rules/, 'no second grouping');
});

test('a program in a group the header has no tab for fails the directory, naming the program and the group, rather than dropping it', () => {
  const programs = SITE.programs.map((p) => (p.id === 'dsh' ? { ...p, group: 'elsewhere' } : p));
  assert.throws(() => directory({ programs, figures: assets.shell.programs, facts, fy, hospitals }), (e) => e instanceof RangeError && e.message.includes('"dsh"') && e.message.includes('"elsewhere"'));
});

test('a registry with no program in the dollar estimates fails the directory with a named error, rather than a TypeError in its lede', () => {
  const programs = SITE.programs.map((p) => ({ ...p, inData: false }));
  assert.throws(() => directory({ programs, figures: assets.shell.programs, facts, fy, hospitals }), (e) => e instanceof RangeError && /dollar estimates/.test(e.message));
});

test('a slip for each program with no figure: its abbreviation, name and dek over a band that says under construction (Local Wages, as the map says) or under consideration', () => {
  const slips = elements(section, '<a class="slip"', 'a');
  const unlisted = SITE.programs.filter((p) => !p.inData && p.stage === 'soon');
  assert.equal(slips.length, unlisted.length);
  for (const p of unlisted) {
    const s = slips.find((x) => x.includes(`href="${p.path}"`));
    assert.ok(s.includes(`<abbr class="ab" title="${escapeHtml(p.long)}">${escapeHtml(p.ab)}</abbr><b>${escapeHtml(p.name)}</b>`), p.id);
    assert.ok(words(s).includes(programDek(p.id)), p.id);
    const band = underConstruction(p) ? 'under construction' : 'under consideration';
    assert.match(s, new RegExp(`<span class="hh__nextbox slip__none"><span>${band}</span></span></a>$`), p.id);
  }
  assert.ok(slips.find((x) => x.includes('href="/wage-index/"')).includes('<span>under construction</span>'), 'Local Wages');
});

// The home page and the shell agree on every program: one the footer lists with a figure has a card in the directory
// and no slip; one under its figures (under construction or under consideration) has a slip saying the same, and no card.
test('the directory and the footer agree on every program: a figure means a card; under construction or consideration, a slip that says so', () => {
  const foot = footerOf(out);
  // The footer's programs sit in a column per group (round 2): its lists, and its lines by their words, across them all.
  const hrefs = (part) => [...part.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
  const listedInFoot = new Set(elements(foot, '<ul class="ft__list"', 'ul').flatMap(hrefs));
  const lines = elements(foot, '<p class="ft__soon"', 'p').flatMap((p) => p.split('<br>'));
  const linesOf = (words) => new Set(lines.filter((line) => line.includes(words)).flatMap(hrefs));
  const [building, considered] = [linesOf('Under construction:'), linesOf('Under consideration:')];
  assert.ok(building.size > 0 && considered.size > 0, 'the footer has programs under construction and under consideration');
  const slips = elements(section, '<a class="slip"', 'a');
  const cardHrefs = new Set(hrefsOf(section, '<article class="pc', 'article'));
  for (const p of SITE.programs) {
    const listed = listedInFoot.has(p.path);
    assert.equal([listed, building.has(p.path), considered.has(p.path)].filter(Boolean).length, 1, `${p.id}: the footer has it once`);
    assert.equal(cardHrefs.has(p.path), listed, `${p.id}: a card exactly when the footer lists it`);
    const slip = slips.find((x) => x.includes(`href="${p.path}"`));
    assert.equal(Boolean(slip), !listed, `${p.id}: a slip exactly when the footer has no figure for it`);
    if (slip) assert.ok(slip.includes(building.has(p.path) ? '<span>under construction</span>' : '<span>under consideration</span>'), `${p.id}: the slip says what the footer says`);
  }
});

test('a payment model live here outside the estimates (TEAM): a card under its group with the footer\'s count, its dek and the way to its page', () => {
  const group = groupsOf(section).find((g) => g.includes('data-group="models"'));
  const card = elements(group, '<article class="pc pc--model"', 'article').find((c) => c.includes('href="/team/"'));
  assert.ok(card, 'the TEAM card sits under Models & What-Ifs');
  assert.ok(group.startsWith('<div class="dg" data-group="models">\n<p class="grp cap"><span>Models &amp; What-Ifs</span></p>'));
  assert.ok(card.includes(`<p class="pc__big">${count(assets.shell.programs.team.count)} hospitals</p>`));
  assert.ok(words(card).includes(programDek('team')));
  assert.match(card, /<a class="go" href="\/team\/"/);
  assert.doesNotMatch(card, /est-tag|histogram|<figure/, 'no estimate and no histogram');
  assert.throws(() => directory({ programs: SITE.programs, figures: { ...assets.shell.programs, team: undefined }, facts, fy, hospitals }), /team/);
});

test('the infection measures (SIR), live here outside the estimates: a card under "Quality Measures" with the hospitals that have a result, the file\'s year, its dek and the way to its page', () => {
  const group = groupsOf(section).find((g) => g.includes('data-group="measures"'));
  const card = element(group, '<article class="pc pc--model"', 'article');
  assert.ok(card.includes('href="/infections/"'), 'the infections card sits under Quality Measures');
  assert.ok(group.startsWith('<div class="dg" data-group="measures">\n<p class="grp cap"><span>Quality Measures</span></p>'));
  const { count: results, values: { cy } } = assets.shell.programs.infections;
  assert.ok(card.includes(`<p class="pc__big">${count(results)} hospitals</p>`));
  assert.ok(words(card).includes(`With an infection result for CY${cy}.`), 'the file\'s calendar year');
  assert.ok(words(card).includes(programDek('infections')));
  assert.match(card, /<a class="go" href="\/infections\/"/);
  assert.doesNotMatch(card, /est-tag|histogram|<figure/, 'no estimate and no histogram');
  assert.ok(!words(card).includes('Its dollar figures on this site are scenarios'), 'not TEAM\'s sub-line');
  assert.throws(() => directory({ programs: SITE.programs, figures: { ...assets.shell.programs, infections: undefined }, facts, fy, hospitals }), /infections/);
});

test('the scenarios, not payments: under Models & What-Ifs, a card per scenario with its name, statutory name, dek, national range of revenue lost with its tag, and the way to its page; never a slip', () => {
  const scenarios = SITE.programs.filter((p) => p.scenario);
  assert.deepEqual(scenarios.map((p) => p.id), ['work-requirement']);
  const group = groupsOf(section).find((g) => g.includes('data-group="models"'));
  const cards = elements(group, '<article class="pc pc--scen"', 'article');
  assert.equal(cards.length, scenarios.length);
  cards.forEach((card, i) => {
    const p = scenarios[i];
    const { year, lost } = assets.shell.programs[p.id].scenario;
    // Its name already holds its abbreviation ("Medicaid Work Requirement"), so none follows it (web/site.js abBeside).
    assert.equal(abBeside(p), null, p.id);
    assert.ok(card.includes(`<h3><span>${escapeHtml(p.name)}</span></h3>`), p.id);
    assert.ok(words(card).includes(programDek(p.id)), p.id);
    assert.ok(card.includes(`<p class="pc__big">${moneyRange(lost.low, lost.high)} <span class="scen-tag">SCENARIO · ${year} $</span></p>`), p.id);
    assert.match(card, new RegExp(`<a class="go" href="${p.path}"`), p.id);
  });
  for (const p of scenarios) assert.ok(!elements(section, '<a class="slip"', 'a').some((s) => s.includes(`href="${p.path}"`)), `${p.id}: no slip`);
  // The scenario's figure comes from the shell's facts: a directory without them stops.
  assert.throws(() => directory({ programs: SITE.programs, figures: { ...assets.shell.programs, 'work-requirement': undefined }, facts, fy, hospitals }), /work-requirement/);
});

test('methods in brief: its kicker, heading, a paragraph with the back-test from the data, three numbered points and the way to the methods', () => {
  const section = element(out, '<section class="bsec ests" id="estimate"', 'section');
  assert.ok(words(section).startsWith('Methods, in brief'));
  assert.equal(words(element(section, '<h2 id="estimate-h"', 'h2')), 'Every dollar here is an estimate, and is labeled one.');
  // The back-test's count and its median miss, as the HACRP Methods page reads it (exp of the log ratio, less one).
  const { n, median } = hub.dollars.bands.measures.hac.overall;
  const para = words(element(section, '<p>', 'p'));
  assert.ok(para.includes(`Tested against ${count(n)} cut hospitals’ FY${hub.dollars.bands.fy} cost reports`), para);
  assert.ok(para.includes(`ran ${pct(Math.abs(Math.exp(median) - 1), 1)} ${median >= 0 ? 'above' : 'below'} what they recorded`), para);
  assert.ok(para.includes('ranges set from CMS’s published figures'), para);
  const steps = element(section, '<ol class="nsteps"', 'ol');
  const items = elements(steps, '<li', 'li');
  assert.equal(items.length, 3);
  items.forEach((li, i) => assert.ok(li.startsWith(`<li><span class="field__no">${i + 1}</span>`), li));
  assert.ok(words(items[0]).includes(`estimated Medicare inpatient pay for FY${fy}`));
  assert.match(section, /<a class="more" href="\/methods\/">Read the methods<span class="ico ico--arrow" aria-hidden="true"><\/span><\/a>/);
});

// The worksheet says its table roles outright: on the narrowest phones its rows are laid out as a grid, and a browser
// can drop a table's own semantics when its parts change display (WebKit does), so the roles keep it a table of six
// rows, each a number, a row header and an amount.
test('the worksheet keeps its table roles whatever its layout', () => {
  const ws = element(out, '<div class="form wsx" data-worksheet', 'div');
  assert.match(ws, /<table class="wst" role="table"><caption class="vh">[^<]+<\/caption><tbody role="rowgroup">/);
  const rows = [...ws.matchAll(/<tr\b([^>]*)>(.*?)<\/tr>/gs)];
  assert.equal(rows.length, 6);
  for (const [, attrs, inside] of rows) {
    assert.match(attrs, /role="row"/);
    const cells = [...inside.matchAll(/<(td|th)\b([^>]*)>/g)].map((m) => `${m[1]} ${/role="([a-z]+)"/.exec(m[2])?.[1]}`);
    assert.deepEqual(cells, ['td cell', 'th rowheader', 'td cell']);
  }
});

// A worksheet amount as a number: "−$69,238" is -69238. "Not in this program" (or Readmissions' "Not in CMS’s file") is null.
const amount = (text) => (/^[−+]?\$[\d,]+$/.test(text) ? Number(text.replace('−', '-').replace(/[$,+]/g, '')) : null);
const LINE_KEYS = ['total', 'base', 'hrrp', 'hac', 'hvbp', 'net'];

test('the worksheet adds up the example\'s estimate: line 6 = 3 + 4 + 5 = its net, every line the emitted dollars', () => {
  const ws = element(out, '<div class="form wsx" data-worksheet', 'div');
  assert.match(ws, new RegExp(`^<div class="form wsx" data-worksheet data-src="${assets.shell.hubUrl}" data-ccn="${EXAMPLE_CCN}">`));
  // Lines 1 to 6, numbered in order, each amount in its own cell.
  assert.deepEqual([...ws.matchAll(/<td role="cell"><span class="field__no">(\d)<\/span><\/td>/g)].map((m) => m[1]), ['1', '2', '3', '4', '5', '6']);
  const cells = Object.fromEntries([...ws.matchAll(/<td role="cell" data-ws="([a-z]+)"( data-na)?>([^<]*)<\/td>/g)].map((m) => [m[1], m[3]]));
  assert.deepEqual(Object.keys(cells), LINE_KEYS);
  const d = programDollars(example.est);
  const v = Object.fromEntries(LINE_KEYS.map((k) => [k, amount(cells[k])]));
  assert.equal(v.total, example.est.total);
  assert.equal(v.base, example.est.base);
  for (const k of ['hrrp', 'hac', 'hvbp', 'net']) assert.equal(v[k], d[k], k);
  assert.equal(v.hrrp + v.hac + v.hvbp, v.net, 'line 6 = 3 + 4 + 5');
  // Lines 3 to 5 are named as the header, the footer and the directory name their programs (the registry's names).
  for (const id of ['hrrp', 'hacrp', 'hvbp']) assert.ok(ws.includes(`<th scope="row" role="rowheader">${SITE.programs.find((p) => p.id === id).name}<small`), id);
  assert.equal(v.net, example.est.net);
  // Its words: the year and "estimated", the hospital, the estimate tag on the net, the stamp, the find line, its page.
  const said = words(ws);
  assert.ok(said.startsWith(`Worksheet · FY${fy} · An example CCN ${EXAMPLE_CCN}`), said);
  assert.ok(ws.includes(`<b data-ws="name">${escapeHtml(example.name)}</b>, <span data-ws="place">${escapeHtml(`${example.city}, ${example.state}`)}</span>: estimated Medicare inpatient pay`), 'line 1 names the hospital');
  assert.match(element(ws, '<tr role="row" class="wst__net"', 'tr'), /<a class="est-tag" href="\/methods\/#estimate"/);
  const sign = example.est.net < 0 ? 'cut' : example.est.net > 0 ? 'bonus' : 'zero';
  const stamps = [...ws.matchAll(/<p class="stamp[^"]*" data-sign="([a-z]+)"( hidden)?>([^<]*)<\/p>/g)].map((m) => [m[1], Boolean(m[2]), m[3]]);
  assert.deepEqual(stamps, [['cut', sign !== 'cut', 'Net cut'], ['bonus', sign !== 'bonus', 'Net bonus'], ['zero', sign !== 'zero', 'No net change']]);
  assert.ok(said.includes('Find your hospital above and this worksheet fills in for it.'));
  assert.ok(ws.includes(`<a data-ws="go" href="${hospitalPathOf('hub', EXAMPLE_CCN)}">Its hospital page</a>`));
});

test('the worksheet claims no more than its rounding allows: each line rounded on its own, so the arithmetic can be off by a dollar', () => {
  const ws = words(element(out, '<div class="form wsx" data-worksheet', 'div'));
  // Line 3 is the factor times the unrounded base, so worked from the printed line 2 it can be a dollar away.
  assert.ok(ws.includes('each line rounded on its own, so the arithmetic can be off by a dollar'), ws);
  assert.ok(!ws.includes('to the dollar'), 'no claim that the lines agree to the dollar');
});

test('worksheetModel: every hospital\'s lines add to its net; outside a program reads "Not in this program" (Readmissions: "Not in CMS’s file"), never $0', () => {
  for (const h of estimated) {
    const m = worksheetModel(h);
    const d = programDollars(h.est);
    for (const [k, id] of [['hrrp', 'hrrpListed'], ['hvbp', 'vbpListed']]) {
      if (h.est[id]) assert.equal(amount(m.text[k]), d[k], `${h.ccn} ${k}`);
      else assert.equal(m.text[k], k === 'hrrp' ? 'Not in CMS’s file' : 'Not in this program', `${h.ccn} ${k}`);
    }
    assert.equal(amount(m.text.hac), d.hac);
    assert.equal((amount(m.text.hrrp) ?? 0) + amount(m.text.hac) + (amount(m.text.hvbp) ?? 0), amount(m.text.net), h.ccn);
    assert.equal(amount(m.text.net), h.est.net, h.ccn);
    assert.equal(m.sign, h.est.net < 0 ? 'cut' : h.est.net > 0 ? 'bonus' : 'zero');
    assert.deepEqual(m.show, { hrrp: h.est.hrrpListed, vbp: h.est.vbpListed, cut: h.est.cut, nocut: !h.est.cut });
  }
  // An invented hospital outside both factor programs, in the HAC cut: 1% of its pay after lines 3 and 5.
  const est = { base: 1000000, total: 1200000, hrrp: 0, hvbp: 0, hac: -12000, net: -12000, after: 1200000, atStake: 12000,
    hrrpFactor: 1, vbpFactor: 1, cut: true, hrrpListed: false, vbpListed: false };
  const m = worksheetModel({ ccn: '990001', name: 'Invented General', city: 'Nowhere', state: 'ZZ', est });
  assert.deepEqual(m.text, { ccn: '990001', name: 'Invented General', place: 'Nowhere, ZZ', total: '$1,200,000', base: '$1,000,000',
    hrrp: 'Not in CMS’s file', hrrpF: '1.0000', hac: '−$12,000', hvbp: 'Not in this program', vbpF: '1.0000', net: '−$12,000' });
  assert.equal(m.href, hospitalPathOf('hub', '990001'));
  assert.equal(worksheetModel({ ccn: '990002', name: 'B', city: null, state: 'ZZ', est }).text.place, 'ZZ');
  // A factor as precise as the dollar file prints it, at least CMS's four places, so line 2 times it gives the line.
  assert.equal(factorText(0.995), '0.9950');
  assert.equal(factorText(1), '1.0000');
  assert.equal(factorText(1.0014638299), '1.0014638299');
  assert.equal(factorText(0.99876), '0.99876');
});

test('the browser\'s worksheet for a hospital is the server\'s, word for word', () => {
  const { byCcn } = decodedHub(hub);
  for (const h of [example, estimated.find((x) => !x.est.vbpListed), estimated.find((x) => x.est.cut), estimated.find((x) => x.est.net > 0)]) {
    assert.ok(h, 'a hospital of each kind');
    const { text, show, sign, href } = worksheetModel(h);
    const browser = worksheetModel(byCcn.get(h.ccn));
    assert.deepEqual({ text: browser.text, show: browser.show, sign: browser.sign, href: browser.href }, { text, show, sign, href });
  }
});

test('paintWorksheet writes a found hospital into the worksheet\'s own elements (text only) and shows its notes and stamp', () => {
  const ws = element(out, '<div class="form wsx" data-worksheet', 'div');
  // A stand-in for the page's elements: each element the script touches, with its data attributes and hidden state.
  const els = [...tags(ws, { names: null })].filter(({ attrs }) => Object.keys(attrs).some((a) => /^data-(ws|ws-if|ws-ex|sign)$/.test(a)))
    .map(({ attrs }) => ({
      attrs, hidden: 'hidden' in attrs, textContent: null, href: attrs.href ?? null,
      dataset: { ws: attrs['data-ws'], wsIf: attrs['data-ws-if'], sign: attrs['data-sign'] },
      setAttribute(name, value) { assert.equal(name, 'href'); this.href = value; },
      toggleAttribute(name, on) { assert.equal(name, 'data-na'); if (on) this.attrs[name] = ''; else delete this.attrs[name]; },
    }));
  const root = { dataset: { ccn: EXAMPLE_CCN }, querySelectorAll: (sel) => els.filter((el) => `data-${/\[data-([a-z-]+)\]/.exec(sel)[1]}` in el.attrs) };
  const found = estimated.find((h) => h.ccn !== EXAMPLE_CCN && h.est.cut && !h.est.vbpListed);
  const m = worksheetModel(found);
  paintWorksheet(root, m);
  assert.equal(root.dataset.ccn, found.ccn);
  for (const el of els.filter((x) => x.dataset.ws && x.dataset.ws !== 'go')) assert.equal(el.textContent, m.text[el.dataset.ws], el.dataset.ws);
  assert.equal(els.find((x) => x.dataset.ws === 'go').href, hospitalPathOf('hub', found.ccn));
  for (const el of els.filter((x) => x.dataset.wsIf)) assert.equal(el.hidden, !m.show[el.dataset.wsIf], el.dataset.wsIf);
  for (const el of els.filter((x) => x.dataset.sign)) assert.equal(el.hidden, el.dataset.sign !== m.sign, el.dataset.sign);
  assert.equal(els.find((x) => 'data-ws-ex' in x.attrs).hidden, true, 'no longer "An example"');
  // A program it is not in: the amount's words, marked so they may wrap; one it is in: a figure.
  assert.ok('data-na' in els.find((x) => x.dataset.ws === 'hvbp').attrs, 'outside value-based purchasing');
  assert.ok(!('data-na' in els.find((x) => x.dataset.ws === 'hrrp').attrs) || !found.est.hrrpListed);
  // Every key the markup names is one the model fills.
  for (const el of els.filter((x) => x.dataset.ws && x.dataset.ws !== 'go')) assert.ok(el.dataset.ws in m.text, el.dataset.ws);
});

test('your turn: the dashed box, its words, the prefilled form in a new tab, "Opens a Google Form.", no email address', () => {
  const box = element(out, '<section class="ask"', 'section');
  const said = words(box);
  assert.ok(said.startsWith('Your turn'));
  assert.equal(words(element(box, '<h2 id="ask-h"', 'h2')), 'What should I build next?');
  assert.ok(said.includes('Which Medicare program, question or dataset would you want to see explained next? Spotted a number that looks wrong? Say so on the same form.'));
  const href = feedbackFor({ path: '/' });
  assert.ok(box.includes(`<a href="${escapeHtml(href)}" target="_blank" rel="noopener">Suggest an idea<span class="ico ico--arrow" aria-hidden="true"></span><span class="vh"> (opens in a new tab)</span></a>`), box);
  const prefill = new URL(href);
  assert.equal(prefill.searchParams.get(SITE.feedback.siteEntry), SITE.name);
  assert.equal(prefill.searchParams.get(SITE.feedback.pageEntry), `${SITE.origin}/`);
  assert.ok(said.includes('Opens a Google Form.'));
  assert.doesNotMatch(box, /@|mailto:/);
  // The footer keeps exactly one feedback link of its own.
  assert.equal(footerOf(out).split(`<a href="${SITE.feedback.url}`).length - 1, 1);
});

test('the claims the directory\'s words make stop the build when the data no longer bear them out', () => {
  // A changed estimate carries the percents of its changed dollars, as the model's do.
  const changed = (change, est) => {
    const e = change({ ...est });
    return { ...e, pct: pctOf(e) };
  };
  const render = (change) => directory({ programs: SITE.programs, figures: assets.shell.programs, facts, fy, hospitals: hospitals.map((h) => (h.est ? { ...h, est: changed(change, h.est) } : h)) });
  // Most Readmissions cuts are small; the HAC program is one step (a cut or $0); value-based purchasing has both sides.
  assert.throws(() => render((e) => ({ ...e, hrrp: e.hrrp * 20 })), /no longer bear out/);
  assert.throws(() => render((e) => ({ ...e, hac: e.hac === 0 ? 1 : e.hac })), /no longer bear out/);
  // "The quarter with the highest scores": the share the program cuts stays near the rule's quarter.
  assert.throws(() => render((e) => ({ ...e, hac: e.hac === 0 ? -1 : e.hac })), /no longer bear out/);
  assert.throws(() => render((e) => ({ ...e, hvbp: -Math.abs(e.hvbp) })), /no longer bear out/);
  assert.doesNotThrow(() => render((e) => e));
});

test('a histogram whose labels would count hospitals its bars do not draw stops the build', () => {
  // A percent no bin can hold (not a number) is counted on the bonus side by the label's arithmetic but drawn in no bar:
  // the labels and the aria words would claim a bonus hospital the drawing does not show.
  let broken = false;
  const changed = hospitals.map((h) => {
    if (broken || !h.est?.hrrpListed || h.est.hrrp >= 0) return h;
    broken = true;
    return { ...h, est: { ...h.est, pct: { ...h.est.pct, hrrp: Number.NaN } } };
  });
  assert.ok(broken);
  assert.throws(() => directory({ programs: SITE.programs, figures: assets.shell.programs, facts, fy, hospitals: changed }), /labels do not count its bars/);
  assert.doesNotThrow(() => directory({ programs: SITE.programs, figures: assets.shell.programs, facts, fy, hospitals }));
});

test('the words below the story carry no digit: every number arrives through a placeholder', () => {
  for (const [key, entry] of Object.entries(COPY)) assert.doesNotMatch(copyText(entry), /\d/, key);
});

test('the Readmissions card says which year its pages show while it differs from the estimates\', and nothing once they agree', () => {
  const card = (out) => /<article class="pc">[\s\S]*?<\/article>/.exec(out)[0];
  const later = String(directory({ programs: SITE.programs, figures: assets.shell.programs, facts, fy, hospitals, hrrpFy: fy + 1 }));
  assert.ok(card(later).includes(`<p class="pc__yr">Its pages show CMS’s FY${fy + 1} file. This card uses FY${fy}, the latest year all three programs share.</p>`));
  assert.equal(later.split('class="pc__yr"').length - 1, 1, 'under the Readmissions card only');
  assert.doesNotMatch(String(directory({ programs: SITE.programs, figures: assets.shell.programs, facts, fy, hospitals, hrrpFy: fy })), /pc__yr/);
  assert.doesNotMatch(String(directory({ programs: SITE.programs, figures: assets.shell.programs, facts, fy, hospitals })), /pc__yr/, 'no year given: the estimates\'');
});
