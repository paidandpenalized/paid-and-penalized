import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REPO_ROOT } from '../../pipeline/files.js';
import { COPY as NAV, glossOf } from '../nav-copy.js';
import { LISTED_PROGRAMS, NAV_GROUPS, PHYSICIAN_ADVISORS_PATH, SITE, STANDALONE_SITES, UNLISTED_PROGRAMS, hospitalPathOf, navGroups, navState, underConstruction } from '../site.js';
import { cmsText, count, decimal, isoDate, isoMonth, longDate, pct, shown, signed } from '../render/format.js';
import { fillAround, fillCopy, fillCopyKeep, footnoteLegend, keepSigned, keepWhole, lastCall, pill, typeset } from '../render/components.js';
import { Safe, escapeHtml, html, jsonScript, raw } from '../render/html.js';
import { COPY } from '../copy.js';
import { externalLink, feedbackFor, feedbackHref, page } from '../render/layout.js';
import { CARD_SIZE, SHARE_CARDS, shareCardOf } from '../share-card.js';
import { footGroups, searchForm } from '../render/shell.js';
import { textOf } from '../../pipeline/site/html.js';
import { FUTURE_WORDS, chipOf, footerOf, headerOf, mapOf, readerWords, testAssets } from '../../pipeline/test/helpers.js';

const ASSETS = testAssets({ css: '/assets/site.aaaaaaaa.css', js: { shell: '/assets/shell.bbbbbbbb.js' } });
const PAGE = { title: 'A title', description: 'A description', path: '/hacrp/', body: html`<h1>Hello</h1>`, assets: ASSETS };

test('html escapes every interpolation in text and in attributes', () => {
  assert.equal(String(html`<p>${'<a & "b">'}</p>`), '<p>&lt;a &amp; &quot;b&quot;&gt;</p>');
  assert.equal(String(html`<a title='${`x" onmouseover='y`}'>`), '<a title=\'x&quot; onmouseover=&#39;y\'>');
});

test('html returns a Safe that passes through once, never twice', () => {
  const inner = html`<b>${'&'}</b>`;
  assert.ok(inner instanceof Safe);
  assert.equal(String(html`<p>${inner}</p>`), '<p><b>&amp;</b></p>');
  assert.equal(String(html`<p>${raw('<i>ok</i>')}</p>`), '<p><i>ok</i></p>');
});

test('html joins arrays, renders null, undefined and false as nothing, and numbers as digits', () => {
  assert.equal(String(html`${[html`<li>${'<'}</li>`, '<x>', null, 3]}`), '<li>&lt;</li>&lt;x&gt;3');
  assert.equal(String(html`[${null}${undefined}${false}]`), '[]');
  assert.equal(String(html`${0}|${12.5}`), '0|12.5');
  assert.equal(escapeHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;');
});

test('jsonScript never lets a value close the script element', () => {
  const out = String(jsonScript('data', { name: '</script><script>alert(1)</script>', note: '<!-- x', sep: ' ' }));
  assert.equal(out.match(/<\/script/g).length, 1);
  assert.ok(!out.includes('<!--'));
  const json = />(.*)<\/script>$/s.exec(out)[1];
  assert.deepEqual(JSON.parse(json), { name: '</script><script>alert(1)</script>', note: '<!-- x', sep: ' ' });
  assert.match(out, /^<script type="application\/json" id="data">/);
});

test('cmsText turns only a leading hyphen-minus on a number into a true minus', () => {
  assert.equal(cmsText('-0.2580'), '−0.2580');
  assert.equal(cmsText('0.2580'), '0.2580');
  assert.equal(cmsText('N/A'), 'N/A');
  assert.equal(cmsText('1-2'), '1-2');
  assert.equal(cmsText('-'), '-');
});

test('count, pct and signed', () => {
  assert.equal(count(1234567), '1,234,567');
  assert.equal(pct(0.1234, 1), '12.3%');
  assert.equal(pct(-0.05, 0), '−5%');
  assert.equal(signed(-0.5, 2), '−0.50');
  assert.equal(signed(1.234, 1), '+1.2');
  assert.equal(signed(0, 2), '0.00');
  assert.equal(signed(-0.0001, 2), '0.00');
  assert.equal(signed(-1234.5, 1), '−1,234.5');
});

test('shown is the number decimal and signed show, where toFixed rounds a tie the other way; never -0', () => {
  for (const x of [-0.24275, 0.29105, 0.19965, 1 / 6, -1234.56789, 0.00005]) {
    assert.equal(shown(x, 4), Number(decimal(x, 4).replace('−', '-').replaceAll(',', '')), String(x));
  }
  assert.equal(shown(-0.24275, 4), -0.2428);
  assert.notEqual(Number((-0.24275).toFixed(4)), -0.2428, 'toFixed splits this tie');
  assert.ok(Object.is(shown(-0.00001, 4), 0));
});

test('longDate and isoDate spell the month out and reject non-dates', () => {
  assert.equal(longDate('07/01/2022'), 'July 1, 2022');
  assert.equal(isoDate('2026-08-13'), 'August 13, 2026');
  assert.equal(isoDate('2024-02-29'), 'February 29, 2024');
  assert.throws(() => longDate('13/01/2022'), RangeError);
  assert.throws(() => longDate('2022-07-01'), RangeError);
  assert.throws(() => isoDate('2026-02-30'), RangeError);
  assert.throws(() => isoDate('August 13, 2026'), RangeError);
});

test('isoMonth gives the month and the year of a date as separate words, and rejects non-dates', () => {
  assert.deepEqual(isoMonth('2026-12-31'), { month: 'December', year: '2026' });
  assert.deepEqual(isoMonth('2027-01-01'), { month: 'January', year: '2027' });
  assert.deepEqual(isoMonth('2024-02-29'), { month: 'February', year: '2024' });
  assert.throws(() => isoMonth('2026-02-30'), RangeError);
  assert.throws(() => isoMonth('December 31, 2026'), RangeError);
});

test("page: og:type is website on the site's root and each program's hub page, article on every other page", () => {
  const type = (path) => /<meta property="og:type" content="(\w+)">/.exec(page({ ...PAGE, path }))[1];
  assert.equal(type('/'), 'website');
  for (const { path } of Object.values(SITE.sites)) assert.equal(type(path), 'website', path);
  for (const path of ['/hacrp/hospital/990001/', '/hacrp/data/', '/methods/', '/404.html']) assert.equal(type(path), 'article', path);
});

test('page: one header without an h1, one main, the body, canonical, skip link, byline and footer sentences', () => {
  const out = page(PAGE);
  assert.match(out, /^<!doctype html>\n<html lang="en">/);
  assert.equal(out.match(/<header[ >]/g).length, 1);
  assert.equal(out.match(/<main[ >]/g).length, 1);
  const header = headerOf(out);
  assert.ok(!/<h1/.test(header));
  assert.equal(out.match(/<h1/g).length, 1);
  assert.ok(out.includes('<meta charset="utf-8">'));
  assert.ok(out.includes('<meta name="viewport" content="width=device-width, initial-scale=1">'));
  assert.ok(out.includes(`<link rel="canonical" href="${SITE.origin}/hacrp/">`));
  assert.ok(out.includes('<title>A title</title>'));
  assert.ok(out.includes('<meta name="description" content="A description">'));
  // The share card: the same title, description and canonical URL, and the page's card image (shareCard tests below);
  // a program's hub page is a website.
  for (const tag of ['<meta property="og:type" content="website">', `<meta property="og:site_name" content="${SITE.name.replace('&', '&amp;')}">`,
    '<meta property="og:title" content="A title">', '<meta property="og:description" content="A description">',
    `<meta property="og:url" content="${SITE.origin}/hacrp/">`, '<meta name="twitter:card" content="summary_large_image">']) assert.ok(out.includes(tag), tag);
  assert.ok(out.includes('<link rel="icon" href="/favicon.svg"'));
  assert.ok(out.includes(`<link rel="stylesheet" href="${ASSETS.css}">`));
  assert.ok(out.indexOf('class="skip" href="#main"') < out.indexOf('<header'));
  assert.ok(out.includes('<main id="main">'));
  assert.ok(out.includes(escapeHtml(COPY.affiliation)));
  assert.ok(out.includes(COPY.builtWith));
  // The name and credentials never split; the byline may break after "Built by".
  assert.ok(out.includes(`Built by ${externalLink('https://www.linkedin.com/in/dalton-haslam', html`<span class="nw">Dalton Haslam, MD, MBA</span>`)}`));
  assert.ok(out.includes(`href="${SITE.feedback.url}?`));
  assert.ok(out.includes('href="https://creativecommons.org/licenses/by/4.0/"'));
  assert.ok(out.includes('href="/methods/"'));
  // No h1, no drawing and no inline style in the header or the footer: icons are CSS masks (tokens.css).
  for (const part of [header, footerOf(out)]) assert.doesNotMatch(part, /<h1|<svg|\sstyle=/);
});

// ---------- the shell: the family bar, the group tabs and program map, the section menu, the short footer (render/shell.js) ----------
// A tag's attributes, by name (a bare attribute is '').
const attrsOf = (tag) => Object.fromEntries([...tag.matchAll(/\s([\w-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? '']));
// The words of some markup, tags dropped.
const wordsOf = (markup) => markup.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&');
// The group tabs' row, and its entries in order: [tag, attributes, words].
const groupsOf = (out) => /<nav class="groups"[\s\S]*?<\/nav>/.exec(headerOf(out))?.[0] ?? '';
// A group's dropdown (a popover right after its tab, in the row): [whole markup, id, label, list markup].
const MENU = /<div id="(g-[^"]+)" class="gmenu pop" popover><p>([^<]*)<\/p><ul>([\s\S]*?)<\/ul><\/div>/g;
const menusOf = (out) => [...groupsOf(out).matchAll(MENU)];
const tabsOf = (out) => [...groupsOf(out).replace(MENU, '').matchAll(/<(a|button)(\s[^>]*)>([\s\S]*?)<\/\1>/g)].map(([, tag, attrs, inner]) => [tag, attrsOf(attrs), wordsOf(inner)]);
// Every group dropdown's links, in order: [attributes, words, markup inside].
const menuLinksOf = (out) => menusOf(out).flatMap(([, , , list]) => [...list.matchAll(/<a(\s[^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, inner]) => [attrsOf(attrs), wordsOf(inner), inner]));
// The program map (one popover), and its links in order: [attributes, words, markup inside].
const mapLinksOf = (out) => [...mapOf(out).matchAll(/<a(\s[^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, inner]) => [attrsOf(attrs), wordsOf(inner), inner]);
// What aria-current marks in the header: the group tab (its data-group, or 'all' for All Programs) and the map's link
// (its data-program). All Programs, a link to the page shown, and a map link are the current page ("page"); a group's
// button is no page, so it is the current one of its row ("true").
const currentOf = (out) => ({
  tab: tabsOf(out).filter(([tag, a]) => a['aria-current'] === (tag === 'a' ? 'page' : 'true')).map(([, a]) => a['data-group'] ?? 'all'),
  map: mapLinksOf(out).filter(([a]) => a['aria-current'] === 'page').map(([a]) => a['data-program']),
  menu: menusOf(out).flatMap(([, id, , list]) => (list.includes('aria-current="page"') ? [`${id}:${/data-program="([^"]+)" aria-current/.exec(list)[1]}`] : [])),
});
// An invented hospital the shell follows (no real name or CCN).
const FOLLOWED = { ccn: '990001', name: 'Exampleton <General> & Sons', net: -58430, inHrrp: true };
const SECTIONS = [{ id: 'how', label: 'How it works', href: '/hacrp/#how' }, { id: 'list', label: 'Every <one>', href: '/hacrp/#list' }];

test('shell: one header, the skip link before it; the family bar runs wordmark, tagline, extras, then the phone\'s find and Menu buttons, search and the theme toggle; then the tab row (the group tabs, then the chip) and the map', () => {
  const out = page(PAGE);
  assert.equal(out.match(/<header[ >]/g).length, 1);
  assert.ok(out.indexOf('<a class="skip" href="#main">') < out.indexOf('<header'));
  const header = headerOf(out);
  assert.match(header, /^<header class="topbar fam" data-hub-src="\/assets\/hub-hospitals\.test\.json">/);
  // The wordmark: the compact mark a phone shows instead of the words, then the two words. Where the mark shows, the
  // link's name starts with what it shows ("P&P, Paid & Penalized": WCAG 2.5.3, label in name); where the words show,
  // the mark is not displayed and the name is the words.
  assert.ok(header.includes('<a class="wordmark" href="/"><span class="wordmark__short">P&amp;<span class="wordmark__pen">P</span><span class="vh">, </span></span><span class="wordmark__lead">Paid &amp;</span> <span class="wordmark__pen">Penalized</span></a>'));
  assert.ok(header.includes('<p class="fam__tag">Public Medicare data, made visible.</p>'));
  assert.ok(header.includes('<button type="button" class="fam__find" aria-expanded="false" aria-controls="omni" hidden><span class="ico ico--search" aria-hidden="true"></span><span class="vh">Find a hospital or state</span></button>'));
  assert.ok(header.includes('<button type="button" class="theme-toggle" aria-pressed="false" hidden><span class="ico ico--theme" aria-hidden="true"></span><span class="vh">Dark mode</span></button>'));
  const at = (s) => header.indexOf(s);
  // The Menu button right after the find button, so both stay on the bar's row when the search opens under it.
  const order = ['class="wordmark"', 'class="fam__tag"', 'class="fam__extras"', 'popovertarget="ptools"', 'id="ptools"', 'class="fam__end"', 'class="fam__find"', 'class="fam__menu"', 'class="theme-toggle"', 'class="wrap fam__row"', 'class="groups"', 'class="chip"', 'id="pmap"'].map(at);
  assert.ok(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1])), `bar order ${order}`);
  // The followed hospital's chip has left the bar: it ends the tab row, right after the group tabs (and the dropdowns
  // inside them), with and without a hospital.
  for (const h of [null, FOLLOWED]) {
    const lines = headerOf(page({ ...PAGE, hospital: h })).split('\n');
    const bar = lines.find((l) => l.startsWith('<div class="wrap fam__bar">'));
    assert.ok(bar && !bar.includes('data-chip'), 'the bar holds no chip');
    const row = lines.find((l) => l.startsWith('<div class="wrap fam__row">'));
    assert.match(row, /^<div class="wrap fam__row"><nav class="groups" aria-label="Programs">[\s\S]*<\/nav><p class="chip" data-chip[^>]*>[\s\S]*<\/p><\/div>$/, 'the row: the group tabs, then the chip');
  }
  // The search slot holds the page's own search, between the find button and the toggle.
  const searched = headerOf(page({ ...PAGE, search: html`<form id="s"></form>` }));
  assert.ok(searched.indexOf('class="fam__find"') < searched.indexOf('<form id="s">') && searched.indexOf('<form id="s">') < searched.indexOf('class="theme-toggle"'));
  // DOM order = visual order = tab order at every width: no flex or grid `order` in the shared styles.
  for (const file of ['components.css', 'shell.css']) {
    const css = readFileSync(`${REPO_ROOT}/web/styles/${file}`, 'utf8');
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /(^|[\s;{])order\s*:/, file);
  }
});

// Each group's dropdown hangs under its own tab: the stylesheet anchors whichever dropdown is open to the tab just before
// it, so it names no group (and no group's anchor), and a group added or dropped needs no line there. Nothing marks an
// opened group any more (the dropdown is that group's alone).
test('shell: the group dropdowns are positioned by one rule that names no group', () => {
  const css = readFileSync(`${REPO_ROOT}/web/styles/shell.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /\.groups > button:has\(\+ :popover-open\) \{ anchor-name: --g;/);
  assert.match(css, /\.gmenu \{[^}]*position-anchor: --g;/);
  assert.doesNotMatch(css, /data-open/);
  for (const g of NAV_GROUPS) assert.ok(!css.includes(`"${g.id}"`) && !css.includes(`--g-${g.id}`) && !css.includes(`#g-${g.id}`), g.id);
});

// The program map is the phone's Menu alone now (one list, no desktop columns), hidden above 56em where the group tabs
// open their own dropdowns; a standalone site's link ends in a ↗ the eye sees and a screen reader skips (its words
// already say "opens in a new tab"); a browser without popovers leaves out the map, the dropdowns, the Tools list and
// their buttons rather than draw them in the header (tools/e2e/shell.test.js simulates one).
test('shell: the map is the phone\'s list alone; a standalone site\'s link shows a ↗; without popovers the map, the dropdowns and their buttons are left out', () => {
  const css = readFileSync(`${REPO_ROOT}/web/styles/shell.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /@media not screen and \(max-width: 56em\) \{ \.ft__base \.theme-toggle, #pmap \{ display: none; \} \}/);
  assert.doesNotMatch(css, /#pmap nav > \* \{ flex: 1 1 0|repeat\(4,|grid-template-columns: repeat\(auto-fit/);
  assert.match(css, /:is\(#pmap, #ptools\) a\[target\]::after \{ content: "\\2197"; content: "\\2197" \/ "";/);
  assert.match(css, /@supports not selector\(:popover-open\) \{\s*\.pop, \.fam \[popovertarget\] \{ display: none; \}\s*\}/);
});

// One split between a phone's header and a desktop's, at 56em (896px at the default size; spec round 2 #5): at or below
// it no tab row, the Menu button, the extras only in the program map, the chip a row of its own under the bar and the
// theme toggle in the footer; above it the tab row with the chip at its end, and For Physician Advisors and Tools always
// in the bar (round 1's rules that moved them into the map beside a followed hospital are gone).
test('shell: the header splits a phone\'s from a desktop\'s once, at 56em; the extras never step aside for the chip', () => {
  const css = readFileSync(`${REPO_ROOT}/web/styles/shell.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const blockAt = (at) => {
    let i = css.indexOf('{', at) + 1;
    for (let depth = 1; depth > 0; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
    return css.slice(at, i);
  };
  const phone = blockAt(css.indexOf('@media screen and (max-width: 56em) {'));
  for (const rule of [/\.groups \{ display: none; \}/, /\.fam__extras \{ display: none; \}/, /\.fam__bar \.theme-toggle \{ display: none; \}/, /\.fam__bar \{[^}]*anchor-name: --pm;/]) assert.match(phone, rule);
  assert.match(css, /@media not screen and \(max-width: 56em\) \{ \.ft__base \.theme-toggle, #pmap \{ display: none; \} \}/);
  assert.match(css, /@media not screen and \(max-width: 56em\) \{\s*@media \(scripting: enabled\) \{/);
  // The desktop side is the phone block's exact negation (no min-width just past it, which left a sub-pixel gap), and no
  // query uses range syntax (Safari before 16.4 has none).
  assert.doesNotMatch(css, /56\.01em|min-width: 56em|width\s*[<>]=?/);
  const queries = [...css.matchAll(/@media ([^{]*)\{/g)].map((m) => m[1].trim()).filter((q) => q.includes('56em'));
  assert.deepEqual([...new Set(queries)].sort(), ['not screen and (max-width: 56em)', 'screen and (max-width: 56em)']);
  // The round-1 splits the header used are gone: the tablet's two-column map (641-1099px) and the bar beside a chip.
  assert.doesNotMatch(css, /min-width: 641px|max-width: 1099px|\.chip:not\(\[hidden\]\)\)/);
  // The bar's extras are hidden by the phone block (and print) alone.
  assert.equal(css.match(/\.fam__extras \{ display: none; \}/g).length, 1);
  // The tab row wraps, so the chip takes a row of its own under the tabs rather than squeeze them or their rule.
  assert.match(css, /\.fam__row \{[^}]*display: flex;[^}]*flex-wrap: wrap;/);
});

test('shell: on a phone the compact wordmark is a 44px target, as every control in the bar is', () => {
  const css = readFileSync(`${REPO_ROOT}/web/styles/shell.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const at = css.indexOf('@media screen and (max-width: 56em) {');
  assert.ok(at >= 0, 'the phone block');
  // The block's text, braces balanced.
  let i = css.indexOf('{', at) + 1;
  for (let depth = 1; depth > 0; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
  const phone = css.slice(at, i);
  const rule = /(?:^|[\s}])\.wordmark\s*\{([^}]*)\}/.exec(phone)?.[1] ?? '';
  assert.doesNotMatch(rule, /display:\s*(inline-)?flex/, 'the link stays inline text, so its words keep their space');
  assert.match(rule, /min-height:\s*44px/);
  assert.match(rule, /line-height:\s*44px/);
});

test('shell: the group tabs are All Programs, then a button per shown group in order, each opening its own dropdown with no script', () => {
  const tabs = tabsOf(page({ ...PAGE, path: '/' }));
  assert.deepEqual(tabs.map(([, , words]) => words), ['All Programs', 'Penalties & Bonuses', 'Quality Measures', 'Payments & Finances', 'Models & What-Ifs']);
  assert.deepEqual(navGroups().map((g) => g.label), NAV_GROUPS.map((g) => g.label), 'every group has a program to show today');
  const [all, ...groups] = tabs;
  assert.equal(all[0], 'a');
  assert.deepEqual(all[1], { class: 'tab', href: '/', 'aria-current': 'page' });
  for (const [[tag, attrs], g] of groups.map((t, i) => [t, NAV_GROUPS[i]])) {
    assert.equal(tag, 'button');
    // The default toggle: pressed again it closes its dropdown, and opening another closes it (auto popovers), no script.
    assert.deepEqual(attrs, { type: 'button', class: 'tab', popovertarget: `g-${g.id}`, 'data-group': g.id }, g.id);
  }
  const header = headerOf(page(PAGE));
  assert.ok(header.includes('<div class="wrap fam__row"><nav class="groups" aria-label="Programs">'));
  // Native popovers (they open, close on Esc or an outside click, with no script), never hidden in the markup: a dropdown
  // per group, the phone's map and the Tools list; no tab row of programs.
  assert.equal(header.match(/ popover[ >=]/g).length, NAV_GROUPS.length + 2, 'a dropdown per group, the map and the Tools list');
  assert.doesNotMatch(header, /popovertargetaction/);
  assert.match(header, /<div id="pmap" class="pop" popover><nav aria-label="Program map">/);
  assert.doesNotMatch(header, /id="pmenu"|tabs__scroll|class="wrap tabs"|<a class="tab" href="\/hrrp\//);
  assert.doesNotMatch(mapOf(page(PAGE)), /\shidden[\s>]/);
  assert.doesNotMatch(groupsOf(page(PAGE)), /\shidden[\s>]/);
  // The map's and the Tools list's labels are no headings: the page's outline starts at its own h1, in main.
  assert.doesNotMatch(header, /<h[1-6][\s>]/);
});

// Each group's tab opens only its own group: its dropdown (a native popover, right after the tab in the row, so markup order
// is the visual and tab order) holds the group's label, then that group's program links, built as the map's are (one
// builder: same address, data-program, words and tag), the current program marked in its group's dropdown alone.
test('shell: each group\'s tab is followed by its own dropdown: its label, then exactly its programs, as the map links them', () => {
  for (const [path, program] of [['/', null], ['/hacrp/', 'hacrp'], ['/team/', 'team'], ['/wage-index/', 'wage-index']]) {
    const out = page({ ...PAGE, path, program });
    const groups = groupsOf(out);
    const menus = menusOf(out);
    assert.deepEqual(menus.map(([, id, label]) => [id, label.replace('&amp;', '&')]), navGroups().map((g) => [`g-${g.id}`, g.label]), path);
    for (const [[whole, id, , list], g] of menus.map((m, i) => [m, navGroups()[i]])) {
      // Right after its own tab.
      assert.ok(groups.includes(`>${escapeHtml(g.label)}</button>${whole}`), `${id}: right after its tab`);
      assert.ok(groups.includes(`popovertarget="${id}"`), id);
      assert.deepEqual([...list.matchAll(/data-program="([^"]+)"/g)].map((m) => m[1]), g.programs.map((p) => p.id), id);
      // The same links the map has for those programs (one builder).
      for (const p of g.programs) {
        const link = (markup) => new RegExp(`<a [^>]*data-program="${p.id}"[^>]*>[\\s\\S]*?</a>`).exec(markup)?.[0];
        assert.equal(link(list), link(mapOf(out)), `${p.id}: as the map links it`);
      }
    }
    const group = navGroups().find((g) => g.programs.some((p) => p.id === program));
    assert.deepEqual(currentOf(out).menu, group ? [`g-${group.id}:${program}`] : [], `${path}: the current program, in its group's dropdown`);
    // No All Programs and no extras in a dropdown (the row and the bar have them).
    assert.doesNotMatch(menus.map(([m]) => m).join(''), /data-program="hub"|target="_blank"|physician-advisors/);
  }
});

test('shell: the program map lists each shown group\'s programs under its heading, linked to their folders; hidden programs appear nowhere in the header', () => {
  const out = page({ ...PAGE, path: '/' });
  const map = mapOf(out);
  const sections = [...map.matchAll(/<section><p>([^<]*)<\/p><ul>([\s\S]*?)<\/ul><\/section>/g)];
  assert.deepEqual(sections.map(([, h]) => h.replace('&amp;', '&')), navGroups().map((g) => g.label));
  for (const [[, , list], g] of sections.map((s, i) => [s, navGroups()[i]])) {
    const ids = [...list.matchAll(/data-program="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids, g.programs.map((p) => p.id), g.id);
  }
  assert.deepEqual(navGroups().flatMap((g) => g.programs.map((p) => p.id)), ['hrrp', 'hacrp', 'hvbp', 'infections', 'wage-index', 'team', 'work-requirement']);
  // Every program link: its folder and its data-program; its name, a program under construction's tag, then one line
  // (pmap__g): its abbreviation (left out where the name already holds it: "Medicaid Work Requirement", not "…, Medicaid";
  // a scenario's then reads "Scenario") and what it does (nav-copy.js glossOf). The eye sees "HRRP · lowers pay…" under the
  // name; a screen reader hears commas instead of the dot and the line's break.
  const programs = mapLinksOf(out).filter(([a]) => a['data-program'] && a['data-program'] !== 'hub');
  assert.equal(programs.length, 7);
  const heard = (inner) => wordsOf(inner.replace(/<span aria-hidden="true">[^<]*<\/span>/g, ''));
  const seen = (inner) => wordsOf(inner.replace(/<span class="vh">[^<]*<\/span>/g, ''));
  for (const [attrs, , inner] of programs) {
    const p = SITE.programs.find((q) => q.id === attrs['data-program']);
    assert.deepEqual(attrs, { href: p.path, 'data-program': p.id }, p.id);
    const lead = p.name.includes(p.ab) ? (p.scenario ? 'Scenario' : null) : p.ab;
    const gloss = glossOf(p.id);
    const building = navState(p) === 'building';
    assert.equal(heard(inner), [p.name, building ? 'Under construction' : null, lead, gloss].filter(Boolean).join(', '), p.id);
    assert.equal(seen(inner), `${p.name}${building ? ' Under construction' : ''}${lead ? `${lead} · ` : ''}${gloss}`, p.id);
    if (building) assert.ok(inner.includes('<span class="pmap__tag">Under construction</span><span class="pmap__g">'), p.id);
    assert.ok(inner.endsWith(`${gloss}</span>`), `${p.id}: the line last`);
  }
  assert.deepEqual(programs.filter(([, , inner]) => inner.includes('pmap__tag')).map(([a]) => a['data-program']), ['hvbp', 'wage-index']);
  assert.ok(map.includes('<a href="/hrrp/" data-program="hrrp">Readmissions<span class="pmap__g"><span class="vh">, </span>HRRP<span aria-hidden="true"> · </span><span class="vh">, </span>lowers pay for too many readmissions</span></a>'));
  assert.ok(map.includes('<a href="/work-requirement/" data-program="work-requirement">Medicaid Work Requirement<span class="pmap__g"><span class="vh">, </span>Scenario<span aria-hidden="true"> · </span>'));
  // The lines: one per program the map shows and no more; plain words that stay true (no digit, no dollar, no date, no
  // count of programs, no promise), short enough for a column.
  const glossed = Object.keys(NAV).filter((k) => k.startsWith('gloss.')).map((k) => k.slice('gloss.'.length));
  assert.deepEqual(glossed.sort(), navGroups().flatMap((g) => g.programs.map((p) => p.id)).sort());
  for (const id of glossed) {
    const line = glossOf(id);
    assert.doesNotMatch(line, /\d|\$|%|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|soon|will|next year|annual|this year)\b/i, id);
    assert.ok(line.length <= 52, `${id}: ${line.length} characters`);
    assert.equal(line, line.trim(), id);
    assert.match(line, /^[a-z]/, `${id}: lower case after the abbreviation's dot`);
  }
  // The hidden programs (still under consideration) are in neither the tabs nor the map.
  const header = headerOf(out);
  for (const p of SITE.programs.filter((q) => navState(q) === 'hidden')) assert.ok(!header.includes(`"${p.path}"`) && !header.includes(`"${p.id}"`), `${p.id}: hidden`);
  // No figures in the map's program columns.
  assert.doesNotMatch(wordsOf(sections.map(([s]) => s).join('')), /\$|\d/);
});

test('shell: the current program\'s group tab and its map link are marked; family pages mark All Programs; a hidden program\'s page marks nothing', () => {
  assert.deepEqual(currentOf(page({ ...PAGE, path: '/' })), { tab: ['all'], map: ['hub'], menu: [] });
  assert.deepEqual(currentOf(page({ ...PAGE, program: 'hacrp' })), { tab: ['penalties'], map: ['hacrp'], menu: ['g-penalties:hacrp'] });
  assert.deepEqual(currentOf(page({ ...PAGE, path: '/team/', program: 'team' })), { tab: ['models'], map: ['team'], menu: ['g-models:team'] });
  assert.deepEqual(currentOf(page({ ...PAGE, path: '/work-requirement/', program: 'work-requirement' })), { tab: ['models'], map: ['work-requirement'], menu: ['g-models:work-requirement'] });
  assert.deepEqual(currentOf(page({ ...PAGE, path: '/infections/', program: 'infections' })), { tab: ['measures'], map: ['infections'], menu: ['g-measures:infections'] });
  // Under construction: HVBP's placeholder page and Local Wages'.
  assert.deepEqual(currentOf(page({ ...PAGE, path: '/hvbp/', program: 'hvbp' })), { tab: ['penalties'], map: ['hvbp'], menu: ['g-penalties:hvbp'] });
  assert.deepEqual(currentOf(page({ ...PAGE, path: '/wage-index/', program: 'wage-index' })), { tab: ['payments'], map: ['wage-index'], menu: ['g-payments:wage-index'] });
  // A group's button says "true", never "page": it opens the map, it is no page.
  assert.match(groupsOf(page({ ...PAGE, program: 'hacrp' })), /<button type="button" class="tab" popovertarget="g-penalties" data-group="penalties" aria-current="true">/);
  // A program under consideration's placeholder page: nothing current, not even All Programs.
  assert.doesNotMatch(headerOf(page({ ...PAGE, path: '/pi/', program: 'pi' })), /aria-current/);
  assert.throws(() => page({ ...PAGE, program: 'nope' }), /nope/);
});

test('shell: the map opens All Programs first and, for the phone, ends with For Physician Advisors and the standalone sites; a Menu button opens it from the bar', () => {
  const out = page(PAGE);
  const links = mapLinksOf(out);
  assert.deepEqual(links[0][0], { href: '/', 'data-program': 'hub', 'aria-current': 'page' });
  assert.equal(links[0][1], 'All Programs');
  const more = /<section class="pmap__more">[\s\S]*?<\/section>/.exec(mapOf(out))?.[0];
  assert.ok(more, 'the extras, last in the map');
  assert.ok(mapOf(out).trimEnd().endsWith(`${more}</nav></div>`));
  assert.ok(more.startsWith(`<section class="pmap__more"><a href="${PHYSICIAN_ADVISORS_PATH}">For Physician Advisors</a><p>Standalone sites</p><ul>`));
  assert.deepEqual([...more.matchAll(/<li><a href="([^"]+)" target="_blank" rel="noopener">([^<]+)<span class="vh"> \(opens in a new tab\)<\/span><\/a><\/li>/g)].map(([, href, name]) => [name, href]),
    STANDALONE_SITES.map((s) => [s.name, s.url]));
  const header = headerOf(out);
  assert.match(header, /<div class="fam__end"><button type="button" class="fam__find"[^>]*>[\s\S]*?<\/button><button type="button" class="fam__menu" popovertarget="pmap">Menu<\/button>/);
  assert.equal(header.match(/popovertarget="pmap"/g).length, 1, 'the Menu button alone (each group\'s tab opens its own dropdown)');
});

test('shell: the bar\'s extras are For Physician Advisors and a Tools button opening the standalone sites, each a new tab; no News', () => {
  const header = headerOf(page(PAGE));
  const extras = /<div class="fam__extras">[\s\S]*?<\/div><\/div>/.exec(header)?.[0];
  assert.ok(extras);
  assert.ok(extras.startsWith(`<div class="fam__extras"><a href="${PHYSICIAN_ADVISORS_PATH}">For Physician Advisors</a><button type="button" popovertarget="ptools">Tools</button><div id="ptools" class="pop" popover><p>Standalone sites</p><ul>`));
  const sites = [...extras.matchAll(/<a href="([^"]+)" target="_blank" rel="noopener">([^<]+)<span class="vh"> \(opens in a new tab\)<\/span><\/a>/g)].map(([, href, name]) => [name, href]);
  assert.deepEqual(sites, [
    ['Reweighted', 'https://reweighted.vercel.app/'],
    ['Inpatient Only Lookup', 'https://inpatient-only-lookup.vercel.app/'],
    ['Revenue at Stake', 'https://inpatient-only-lookup.vercel.app/revenue-at-stake/'],
    ['340B Swap', 'https://340b-swap.vercel.app/'],
    ['Awaiting Placement', 'https://awaiting-placement.vercel.app/'],
    ['Relative Value', 'https://relative-value-rho.vercel.app/'],
    ['Medicare Money Flow', 'https://money-flow-medicare.vercel.app/'],
  ]);
  assert.equal(PHYSICIAN_ADVISORS_PATH, '/physician-advisors/');
  assert.doesNotMatch(wordsOf(header), /\bNews\b/);
});

test('shell: on the physician-advisor page, its two links (the bar\'s and the map\'s) are the current page, and All Programs is not', () => {
  const header = headerOf(page({ ...PAGE, path: PHYSICIAN_ADVISORS_PATH, program: null, advisors: true }));
  assert.equal(header.match(new RegExp(`<a href="${PHYSICIAN_ADVISORS_PATH}" aria-current="page">For Physician Advisors</a>`, 'g'))?.length, 2);
  assert.equal(header.match(/aria-current/g).length, 2, 'nothing else is current');
  // Anywhere else neither is.
  assert.doesNotMatch(headerOf(page(PAGE)), new RegExp(`href="${PHYSICIAN_ADVISORS_PATH}" aria-current`));
});

test('shell: with a followed hospital, every map and dropdown link and All Programs open that program\'s page for it, or the program\'s folder when it has none', () => {
  const flags = (h) => ({ inHrrp: h.inHrrp, inHub: h.inHub, inHacrp: h.inHacrp });
  const check = (hospital, path, program) => {
    const out = page({ ...PAGE, path, program, hospital });
    const own = hospitalPathOf('hub', hospital.ccn, flags(hospital)) ?? '/';
    assert.equal(tabsOf(out)[0][1].href, own, 'the All Programs tab');
    for (const [a] of [...mapLinksOf(out), ...menuLinksOf(out)].filter(([l]) => l['data-program'])) {
      const id = a['data-program'];
      const folder = id === 'hub' ? '/' : SITE.programs.find((p) => p.id === id).path;
      assert.equal(a.href, hospitalPathOf(id, hospital.ccn, flags(hospital)) ?? folder, id);
    }
    assert.equal(menuLinksOf(out).length, navGroups().flatMap((g) => g.programs).length, 'every dropdown link checked');
    return Object.fromEntries(mapLinksOf(out).filter(([l]) => l['data-program']).map(([a]) => [a['data-program'], a.href]));
  };
  assert.deepEqual(check(FOLLOWED, '/hacrp/hospital/990001/', 'hacrp'), {
    hub: '/hospital/990001/', hrrp: '/hrrp/hospital/990001/', hacrp: '/hacrp/hospital/990001/', hvbp: '/hvbp/', infections: '/infections/',
    'wage-index': '/wage-index/', team: '/team/', 'work-requirement': '/work-requirement/',
  });
  // Not in the Readmissions file: the Readmissions folder.
  assert.equal(check({ ...FOLLOWED, inHrrp: false }, '/hacrp/hospital/990001/', 'hacrp').hrrp, '/hrrp/');
  // Not in the hospital master (inHub false): no page across the programs or in HACRP.
  const out = check({ ...FOLLOWED, inHub: false }, '/hrrp/hospital/990001/', 'hrrp');
  assert.deepEqual([out.hub, out.hacrp, out.hrrp], ['/', '/hacrp/', '/hrrp/hospital/990001/']);
});

test('shell: a hospital the dollar file lacks (inHub false) has no page across the programs or in HACRP, so none is linked: the chip\'s name is plain text', () => {
  const out = page({ ...PAGE, path: '/hrrp/hospital/990001/', program: 'hrrp', hospital: { ...FOLLOWED, inHub: false } });
  const header = headerOf(out);
  assert.doesNotMatch(header, /href="\/hospital\//, 'no link to a page across the programs');
  assert.doesNotMatch(header, /href="\/hacrp\/hospital\//, 'no link to a HACRP page');
  const chip = chipOf(header);
  assert.ok(chip.includes('<span class="chip__n"><span class="chip__t">Exampleton &lt;General&gt; &amp; Sons</span> <span class="chip__v"><span class="vh">Estimated FY2026 net: </span>−$58K</span></span>'), 'the name and net, not a link');
  assert.ok(chip.includes('<a class="chip__x" href="/hrrp/" aria-label="Stop following Exampleton &lt;General&gt; &amp; Sons">×</a>'), 'stopping still leaves for the program\'s page');
  assert.match(header, /^<header class="topbar fam" data-hub-src="[^"]+" data-hospital="990001">/, 'the header still names the hospital');
});

test('shell: the chip is empty and hidden without a hospital; with one it names it, signs its net and links to stop following', () => {
  const plain = headerOf(page(PAGE));
  assert.ok(plain.includes('<p class="chip" data-chip hidden></p>'));
  assert.doesNotMatch(plain, /data-hospital/);
  const followed = headerOf(page({ ...PAGE, path: '/hacrp/hospital/990001/', program: 'hacrp', hospital: FOLLOWED }));
  assert.match(followed, /^<header class="topbar fam" data-hub-src="[^"]+" data-hospital="990001">/);
  const chip = chipOf(followed);
  assert.ok(chip, 'a chip, not hidden');
  assert.ok(chip.includes('<span class="chip__k">Hospital</span>'));
  assert.ok(chip.includes('<a class="chip__n" href="/hospital/990001/"><span class="chip__t">Exampleton &lt;General&gt; &amp; Sons</span>'));
  assert.match(chip, /<span class="chip__v"><span class="vh">Estimated FY2026 net: <\/span>−\$58K<\/span>/);
  // Stopping leaves the hospital's page for the same program's page without one (its folder; the family's front page
  // on the hub).
  assert.ok(chip.includes('<a class="chip__x" href="/hacrp/" aria-label="Stop following Exampleton &lt;General&gt; &amp; Sons">×</a>'));
  const hubChip = headerOf(page({ ...PAGE, path: '/hospital/990001/', hospital: FOLLOWED }));
  assert.match(hubChip, /<a class="chip__x" href="\/"/);
  // A positive net carries its plus; no estimate (null) shows no figure, never $0 or NaN.
  assert.match(headerOf(page({ ...PAGE, hospital: { ...FOLLOWED, net: 48000 } })), /<\/span>\+\$48K<\/span>/);
  const none = headerOf(page({ ...PAGE, hospital: { ...FOLLOWED, net: null } }));
  assert.doesNotMatch(none, /chip__v|NaN|\$0/);
  // chipNet false (a page whose numbers are of another kind): the name only, the chip marked for the script.
  assert.ok(headerOf(page({ ...PAGE, chipNet: false })).includes('<p class="chip" data-chip data-chip-plain hidden></p>'));
  const named = /<p class="chip" data-chip data-chip-plain>[\s\S]*?<\/p>/.exec(headerOf(page({ ...PAGE, hospital: FOLLOWED, chipNet: false })))?.[0];
  assert.ok(named?.includes('<span class="chip__t">Exampleton &lt;General&gt; &amp; Sons</span>'), named);
  assert.doesNotMatch(named, /chip__v|\$58K/);
});

test('shell: the numbered section menu only when the page gives sections, the current one marked', () => {
  assert.doesNotMatch(headerOf(page(PAGE)), /fam__sub|data-nav/);
  const header = headerOf(page({ ...PAGE, program: 'hacrp', sections: SECTIONS, current: 'list' }));
  assert.ok(/<div class="wrap fam__sub"><p class="fam__here">[\s\S]*?<\/p><nav class="nav" aria-label="Sections"><ol>/.test(header));
  assert.ok(header.includes('<li><a href="/hacrp/#how" data-nav="how"><span class="nav__num">1</span>How it works</a></li>'));
  assert.ok(header.includes('<li><a href="/hacrp/#list" data-nav="list" aria-current="true"><span class="nav__num">2</span>Every &lt;one&gt;</a></li>'));
  assert.ok(header.indexOf('id="pmap"') > 0 && header.indexOf('id="pmap"') < header.indexOf('class="wrap fam__sub"'), 'under the group tabs and their map');
  assert.doesNotMatch(/<div class="wrap fam__sub">[\s\S]*/.exec(headerOf(page({ ...PAGE, sections: SECTIONS })))[0], /aria-current/, 'no current section given');
  assert.throws(() => page({ ...PAGE, sections: SECTIONS, current: 'nope' }), /nope/);
  assert.throws(() => page({ ...PAGE, sections: [] }), TypeError);
});

test('shell: a program\'s section row starts with the "you are here" line, its group then its name; no line without a section menu', () => {
  const here = (header) => /<p class="fam__here">[\s\S]*?<\/p>/.exec(header)?.[0] ?? null;
  // The line, then the section menu, in one row under the tabs; a screen reader hears "Penalties & Bonuses: Readmissions".
  const hrrp = headerOf(page({ ...PAGE, path: '/hrrp/', program: 'hrrp', sections: SECTIONS }));
  assert.ok(hrrp.includes(`<div class="wrap fam__sub"><p class="fam__here"><span class="fam__here-g">Penalties &amp; Bonuses</span><span class="vh">${NAV.hereSep}</span> <span aria-hidden="true">›</span> <span class="fam__here-p">Readmissions</span></p><nav class="nav" aria-label="Sections"><ol>`), hrrp);
  // What a screen reader hears: the markup without the hidden arrow, its tags dropped (no space added).
  assert.equal(here(hrrp).replace(/<span aria-hidden="true">[^<]*<\/span>/g, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' '), 'Penalties &amp; Bonuses: Readmissions');
  const wr = here(headerOf(page({ ...PAGE, path: '/work-requirement/', program: 'work-requirement', sections: SECTIONS })));
  assert.ok(wr.includes('<span class="fam__here-g">Models &amp; What-Ifs</span>') && wr.includes('<span class="fam__here-p">Medicaid Work Requirement</span>'), wr);
  // Every shown program's line names its own group (the tab marked current) and its registry name.
  for (const g of navGroups()) {
    for (const p of g.programs) {
      const line = here(headerOf(page({ ...PAGE, path: p.path, program: p.id, sections: SECTIONS })));
      assert.ok(line?.includes(`<span class="fam__here-g">${escapeHtml(g.label)}</span>`) && line.includes(`<span class="fam__here-p">${escapeHtml(p.name)}</span>`), `${p.id}: ${line}`);
    }
  }
  // No section menu (the front page, a hospital's own page, a policy page): no line. The family's own pages with a
  // section menu (none today) and a hidden program's (in no group) have no place to name: no line, the menu alone.
  assert.equal(here(headerOf(page(PAGE))), null);
  const own = headerOf(page({ ...PAGE, path: '/hospital/990001/', hospital: { ccn: '990001', name: 'A', net: null, inHrrp: true }, sections: SECTIONS }));
  assert.ok(own.includes('<div class="wrap fam__sub"><nav class="nav"'), 'a hospital\'s own page with a section menu: the menu alone');
  assert.equal(here(own), null);
  assert.equal(here(headerOf(page({ ...PAGE, path: '/about/' }))), null);
  assert.equal(here(headerOf(page({ ...PAGE, program: 'hrrp' }))), null, 'a program page with no sections');
  assert.ok(headerOf(page({ ...PAGE, path: '/', sections: SECTIONS })).includes('<div class="wrap fam__sub"><nav class="nav"'));
  const hidden = SITE.programs.find((p) => navState(p) === 'hidden');
  assert.ok(headerOf(page({ ...PAGE, path: hidden.path, program: hidden.id, sections: SECTIONS })).includes('<div class="wrap fam__sub"><nav class="nav"'), hidden.id);
});

// The footer's programs field has a column per header group: a program in a group the header has no tab for would be
// in no column, so the footer throws at load, naming the program and the group, rather than drop it.
test('shell: the footer never drops a program whose group the header has no tab for', () => {
  // Today's registry: every program in exactly one column.
  const placed = footGroups(LISTED_PROGRAMS, UNLISTED_PROGRAMS).flatMap((g) => [...g.listed, ...g.soon.flatMap(([, list]) => list)]).map((p) => p.id);
  assert.equal(new Set(placed).size, placed.length);
  assert.deepEqual(new Set(placed), new Set([...LISTED_PROGRAMS, ...UNLISTED_PROGRAMS.filter((p) => underConstruction(p) || navState(p) === 'hidden')].map((p) => p.id)));
  const stray = { ...LISTED_PROGRAMS[0], group: 'elsewhere' };
  assert.throws(() => footGroups([stray, ...LISTED_PROGRAMS.slice(1)], UNLISTED_PROGRAMS), (e) => e instanceof RangeError && e.message.includes(`"${stray.id}"`) && e.message.includes('"elsewhere"'));
  assert.throws(() => footGroups(LISTED_PROGRAMS, [{ ...UNLISTED_PROGRAMS[0], group: 'elsewhere' }]), RangeError);
});

test('shell: two theme toggles, one in the bar and one in the footer (the CSS shows exactly one at any width)', () => {
  const out = page(PAGE);
  assert.equal(out.match(/<button type="button" class="theme-toggle" aria-pressed="false" hidden>/g).length, 2);
  assert.equal(headerOf(out).match(/class="theme-toggle"/g).length, 1);
  assert.equal(footerOf(out).match(/class="theme-toggle"/g).length, 1);
});

test('shell: the footer is a numbered form (the programs by group across the top; the site, the family estimates and their year, feedback under them), then the signature lines', () => {
  const foot = footerOf(page(PAGE));
  assert.match(foot, /^<footer class="foot">/);
  assert.ok(foot.includes('<div class="form ft">'));
  const labels = [...foot.matchAll(/<span class="field__no">(\d)<\/span>([^<]+)</g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(labels, [['1', 'Programs'], ['2', 'The site'], ['3', 'Family estimates, FY2026'], ['4', 'Feedback']]);
  // 1: the programs with dollar estimates, each with its figure (testAssets' invented facts), then the ones under
  // consideration, linked to their placeholder pages.
  for (const [href, name, figure] of [['/hrrp/', 'Readmissions', '−$2.0M'], ['/hacrp/', 'Hospital-Acquired Conditions', '−$1.0M'], ['/hvbp/', 'Value-Based Purchasing', '$500K moved']]) {
    assert.match(foot, new RegExp(`<a href="${href}">${name}\u00a0<span class="ft__ab">[^<]+</span></a> <span class="ft__v"><span class="vh">Estimated FY2026: </span>${figure.replace('$', '\\$')}</span>`), name);
  }
  // The scenario's figure (Dalton's review 11-11): on one line like the others, its national range of Medicaid revenue
  // lost, low to high, and the word "scenario", in the same figure column; what it is in full, in its base year's
  // dollars, is its title and hidden words for a screen reader. Not an estimate for the family's fiscal year, so no
  // "Estimated FY2026" before it, and no tag box (the footer row is the one place a scenario number goes without it).
  const full = 'Medicaid revenue hospitals could lose a year, a scenario in 2023 dollars';
  // Its name already holds its abbreviation (web/site.js abBeside), so none follows it.
  assert.ok(foot.includes(`<li><a href="/work-requirement/">Medicaid Work Requirement</a> <span class="ft__v" title="${full}">$4.0–9.0M scenario<span class="vh">, ${full}</span></span></li>`), 'the scenario\'s range, its word and its full meaning');
  // Every program's row is the same shape: a plain item, the name and its code, then one figure; the only scenario
  // markup is that one row's title and hidden words.
  const items = [...foot.matchAll(/<ul class="ft__list" role="list">([\s\S]*?)<\/ul>/g)].flatMap((m) => m[1].match(/<li[^>]*>[\s\S]*?<\/li>/g));
  assert.equal(items.length, 6);
  // TEAM's figure: the hospitals on CMS's list, never a dollar figure; what it is in full is its title and hidden words.
  const teamRest = "on CMS\u2019s TEAM list; its dollar figures on this site are scenarios, never part of the family\u2019s estimates.";
  assert.ok(foot.includes(`<li><a href="/team/">Surgical Episodes\u00a0<span class="ft__ab">TEAM</span></a> <span class="ft__v" title="3 hospitals ${teamRest}">3 hospitals<span class="vh"> ${teamRest}</span></span></li>`), 'TEAM\'s count and its full meaning');
  // Infections' figure likewise: the hospitals with a result, never a dollar figure, and the file's calendar year.
  const sirRest = 'with an infection result for CY2025; measures, not a payment.';
  assert.ok(foot.includes(`<li><a href="/infections/">Infections\u00a0<span class="ft__ab">SIR</span></a> <span class="ft__v" title="4 hospitals ${sirRest}">4 hospitals<span class="vh"> ${sirRest}</span></span></li>`), 'infections\' count, its year and its full meaning');
  // A screen reader hears the row once through: "hospitals" said once, never twice.
  const teamItem = items.find((item) => item.includes('href="/team/"'));
  assert.equal((textOf(teamItem).match(/hospitals/gi) ?? []).length, 1, 'TEAM\'s row says "hospitals" once');
  for (const item of items) assert.match(item, /^<li><a href="[^"]+">[^<]+(\u00a0<span class="ft__ab">[^<]+<\/span>)?<\/a> <span class="ft__v"( title="[^"]+")?>(<span class="vh">[^<]+<\/span>)?[^<]+(<span class="vh">[^<]+<\/span>)?<\/span><\/li>$/);
  assert.equal(items.filter((item) => item.includes(' title=')).length, 3, 'three rows with a title: the scenario\'s, TEAM\'s and infections\'');
  assert.doesNotMatch(foot, /ft__scen|scen-tag|could be lost/, 'no tag box and no old wording');
  // Round 2 (Dalton's review 12-14): field 1 holds a column per group of the header's, in its order and by its label,
  // each its listed programs with their figures, then its programs with none by name, on a line each: those under
  // construction, then those under consideration (a group with no listed program has no list, only those lines).
  const progs = foot.slice(foot.indexOf('<div class="field ft__f ft__progs">'), foot.indexOf('<div class="field ft__f ft__site">'));
  assert.ok(progs.includes('<div class="ft__gs">'), 'the group columns');
  const columns = progs.split('<div class="ft__g">').slice(1);
  assert.deepEqual(columns.map((c) => /^<h3 class="ft__gh">([^<]+)<\/h3>/.exec(c)?.[1]), NAV_GROUPS.map((g) => escapeHtml(g.label)), 'a column per group, in the header\'s order, headed by its label');
  const hrefs = (part) => [...(part ?? '').matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
  const named = (line) => [...line.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
  const lines = (column) => /<p class="ft__soon">([\s\S]*?)<\/p>/.exec(column)?.[1].split('<br>') ?? [];
  NAV_GROUPS.forEach((g, i) => {
    const column = columns[i];
    const inGroup = (list) => list.filter((p) => p.group === g.id).map((p) => p.path);
    assert.deepEqual(hrefs(/<ul class="ft__list" role="list">[\s\S]*?<\/ul>/.exec(column)?.[0]), inGroup(LISTED_PROGRAMS), `${g.id}: its listed programs, each with its figure`);
    const building = inGroup(UNLISTED_PROGRAMS.filter(underConstruction));
    const considered = inGroup(UNLISTED_PROGRAMS.filter((p) => !underConstruction(p)));
    const expected = [...(building.length ? [['Under construction: ', building]] : []), ...(considered.length ? [['Under consideration: ', considered]] : [])];
    const got = lines(column);
    assert.equal(got.length, expected.length, `${g.id}: a line each for under construction and under consideration, where it has any`);
    expected.forEach(([words, paths], j) => {
      assert.ok(got[j].startsWith(words), `${g.id}: ${got[j]}`);
      assert.deepEqual(named(got[j]).map(([href]) => href), paths, `${g.id}: ${words}`);
      // Each "·" is held to the program after it (a no-wrap span), so a wrapped line never ends on one.
      const held = got[j].match(/<span class="nw">· <a href="[^"]+">[^<]+<\/a><\/span>/g) ?? [];
      assert.equal(held.length, paths.length - 1, `${g.id}: ${words} held separators`);
      assert.ok(!held.reduce((rest, part) => rest.replace(part, ''), got[j]).includes('·'), `${g.id}: no separator outside a held pair`);
    });
  });
  // The registry's own: Local Wages under construction (Payments & Finances, which has no listed program, so no list);
  // Low-Income Patients and Teaching, Quality Reporting and Electronic Health Records under consideration.
  const payments = columns[NAV_GROUPS.findIndex((g) => g.id === 'payments')];
  assert.ok(!payments.includes('ft__list'), 'a group with no listed program has no empty list');
  assert.deepEqual(named(lines(payments)[0]), [['/wage-index/', 'Local Wages']]);
  assert.deepEqual(named(lines(payments)[1]).map(([href]) => href), ['/dsh/', '/ime/']);
  assert.deepEqual(named(lines(columns[0])[0]).map(([href]) => href), ['/iqr/', '/pi/']);
  // Every program in the registry is in field 1 once, by its registry name, and nothing else is.
  const names = [...progs.matchAll(/<a href="([^"]+)"[^>]*>([^<\u00a0]+)/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual([...names].sort(), SITE.programs.map((p) => [p.path, p.name]).sort(), 'each registry program once, by its name');
  // 2: the family's pages, Methods first, Terms last.
  const site = [...foot.matchAll(/<li><a href="(\/[a-z]+\/)">([^<]+)<\/a><\/li>/g)].map((m) => m[1]);
  assert.deepEqual(site, ['/methods/', '/about/', '/corrections/', '/accessibility/', '/privacy/', '/terms/']);
  // 3: the hospitals with an estimate (the year is in the label), and the day the estimates last changed, with the
  // corrections page.
  const words = textOf(foot);
  assert.ok(foot.includes('<p><span class="ft__lead">3 hospitals</span>, estimated from public CMS files.</p>'));
  assert.ok(words.includes('Estimates last changed October 22, 2026'));
  assert.match(foot, /<a href="\/corrections\/">Dates and corrections<\/a>/);
  // 4: the one feedback link, prefilled with the page, and what it opens.
  assert.equal(foot.match(new RegExp(`<a href="${SITE.feedback.url.replace(/[.?]/g, '\\$&')}`, 'g')).length, 1);
  assert.ok(words.includes('Opens a Google Form.'));
  assert.doesNotMatch(words, /patient information\. Don|include any patient/i, 'the patient-information line stays dropped');
  // The signature lines: the byline and the credit, the affiliation, the Terms line, the license, the form number.
  assert.ok(foot.includes(`<p>Built by ${externalLink(SITE.linkedin, html`<span class="nw">Dalton Haslam, MD, MBA</span>`)} · Built with Claude Code</p>`));
  assert.ok(foot.includes(`<p>${escapeHtml(COPY.affiliation)}</p>`));
  assert.ok(foot.includes('<p>Nothing here is medical, legal or financial advice. <a href="/terms/">Terms of use</a></p>'));
  assert.ok(foot.includes(`<p>Text licensed ${externalLink(SITE.license.content.url, 'CC BY 4.0', { rel: 'license noopener' })}</p>`));
  assert.ok(foot.includes('<p class="ft__form">Form P&amp;P-26 · FY2026</p>'));
  assert.ok(foot.indexOf('class="ft__base"') > foot.indexOf('class="form ft"'));
});

test('shell: a listed program with no figure in the shell\'s facts stops the page with a message naming it (never a bare TypeError)', () => {
  const { shell } = ASSETS;
  for (const p of LISTED_PROGRAMS) {
    const programs = Object.fromEntries(Object.entries(shell.programs).filter(([id]) => id !== p.id));
    const bad = { ...ASSETS, shell: { ...shell, programs } };
    assert.throws(() => page({ ...PAGE, assets: bad }), (e) => e instanceof RangeError && /^familyFooter: /.test(e.message) && e.message.includes(`"${p.id}"`), p.id);
  }
});

test('shell: header and footer show no email address and promise no reply, fix or deletion, and no program, page or date', () => {
  // The house words' promise patterns (web/test/house-words.test.js), over what the shell shows and says.
  const PROMISES = [/\b(within|business days?|promptly|as soon as)\b/i, /\bwe will (reply|respond|fix|delete)\b/i, /\b(delete|remove) your\b/i, FUTURE_WORDS];
  for (const out of [page({ ...PAGE, program: 'hacrp', hospital: FOLLOWED, sections: SECTIONS }), page({ ...PAGE, path: '/team/', program: 'team' })]) {
    for (const part of [headerOf(out), footerOf(out)]) {
      const words = readerWords(part);
      assert.doesNotMatch(words, /@/, 'no email address');
      for (const re of PROMISES) assert.doesNotMatch(words, re);
    }
  }
});

test('searchForm: a combobox over a data asset, hidden until its script shows it; the hero\'s larger box has its own ids', () => {
  const words = { src: '/assets/x.json', label: 'Find a <thing>', find: 'Find', findRest: 'a thing by name', placeholder: 'Thing or place' };
  const bar = String(searchForm({ id: 'omni', ...words }));
  assert.equal(bar, `<form class="omni" id="omni" role="search" aria-label="Find a &lt;thing&gt;" data-src="/assets/x.json" hidden>
<label class="omni__field" for="omni-q"><span class="omni__label cap">Find<span class="vh"> a thing by name</span></span><input id="omni-q" type="search" role="combobox" aria-expanded="false" aria-controls="omni-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Thing or place"></label>
<ul class="omni__list" id="omni-list" role="listbox" aria-label="Find a &lt;thing&gt;" hidden></ul>
<p class="vh" role="status" aria-live="polite"></p>
</form>`);
  const hero = String(searchForm({ id: 'hero', hero: true, ...words }));
  assert.match(hero, /^<form class="omni omni--hero" id="hero" role="search"/);
  assert.match(hero, /for="hero-q"[\s\S]*id="hero-list"/);
  // A search over the hub's hospitals and states is marked for the hub's search script; others are not.
  assert.match(String(searchForm({ id: 'find', hero: true, hub: true, ...words })), /^<form class="omni omni--hero" id="find" role="search" aria-label="[^"]*" data-src="\/assets\/x\.json" data-hub hidden>/);
  assert.doesNotMatch(bar + hero, /data-hub/);
});

// The feedback link's href as the browser reads it: the page's HTML attribute, unescaped, parsed as a URL.
const feedbackUrlIn = (out) => new URL(/<a href="([^"]*)"[^>]*>Send feedback/.exec(out)[1].replaceAll('&amp;', '&'));
const SITE_ENTRY = 'entry.2047320042';
const PAGE_ENTRY = 'entry.1326474028';

test('feedbackHref builds the form URL with the site and the page, each encoded, and the page exactly as given', () => {
  assert.equal(SITE.feedback.siteEntry, SITE_ENTRY);
  assert.equal(SITE.feedback.pageEntry, PAGE_ENTRY);
  assert.equal(feedbackHref({ siteName: 'Paid & Penalized', pageUrl: 'https://paidandpenalized.org/a/' }),
    `${SITE.feedback.url}?${SITE_ENTRY}=${encodeURIComponent('Paid & Penalized')}&${PAGE_ENTRY}=${encodeURIComponent('https://paidandpenalized.org/a/')}`);
  const pageUrl = 'https://paidandpenalized.org/a/?x=1&y=2#z';
  const url = new URL(feedbackHref({ siteName: 'A & B', pageUrl }));
  assert.equal(url.searchParams.get(PAGE_ENTRY), pageUrl);
  assert.equal(url.searchParams.get(SITE_ENTRY), 'A & B');
  // No page given: the site alone is prefilled.
  const siteOnly = new URL(feedbackHref({ siteName: 'A & B' }));
  assert.equal(siteOnly.searchParams.get(SITE_ENTRY), 'A & B');
  assert.ok(!siteOnly.searchParams.has(PAGE_ENTRY));
  assert.equal(feedbackHref({ siteName: 'A & B', pageUrl: null }), feedbackHref({ siteName: 'A & B' }));
  assert.throws(() => feedbackHref({ siteName: '' }), TypeError);
  assert.throws(() => feedbackHref({}), TypeError);
  assert.throws(() => feedbackHref({ siteName: 'A', pageUrl: '' }), TypeError);
});

test("page: the feedback link prefills the program's title and the page's canonical URL; the hub's says the family's name", () => {
  const program = feedbackUrlIn(page({ ...PAGE, path: '/hacrp/hospital/990001/' }));
  assert.equal(program.searchParams.get(SITE_ENTRY), SITE.sites.hacrp.title);
  assert.equal(program.searchParams.get(PAGE_ENTRY), `${SITE.origin}/hacrp/hospital/990001/`);
  const hub = feedbackUrlIn(page({ ...PAGE, path: '/methods/' }));
  assert.equal(hub.searchParams.get(SITE_ENTRY), SITE.name);
  assert.equal(hub.searchParams.get(PAGE_ENTRY), `${SITE.origin}/methods/`);
  // A page with no address of its own (the not-found page): no canonical link or og:url, and the site alone prefilled.
  const unaddressed = page({ ...PAGE, path: '/404.html', address: null });
  assert.doesNotMatch(unaddressed, /rel="canonical"|og:url/);
  const missing = feedbackUrlIn(unaddressed);
  assert.equal(missing.searchParams.get(SITE_ENTRY), SITE.name);
  assert.ok(!missing.searchParams.has(PAGE_ENTRY));
  // The link is built at page-build time, so it works without scripts, and opens in a new tab as it did. The one test
  // that spells out an external link's markup (externalLink); every other test compares with the helper's output.
  assert.match(page(PAGE), /<a href="[^"]*" target="_blank" rel="noopener">Send feedback<span class="ico ico--arrow" aria-hidden="true"><\/span><span class="vh"> \(opens in a new tab\)<\/span><\/a>/);
});

test('feedbackFor: the one prefill, the page\'s site (the family\'s on the hub\'s pages) and its canonical address or none; the footer uses it', () => {
  assert.equal(feedbackFor({ path: '/hacrp/x/' }), feedbackHref({ siteName: SITE.sites.hacrp.title, pageUrl: `${SITE.origin}/hacrp/x/` }));
  assert.equal(feedbackFor({ path: '/about/' }), feedbackHref({ siteName: SITE.name, pageUrl: `${SITE.origin}/about/` }));
  assert.equal(feedbackFor({ path: '/hacrp/x/', address: 'https://elsewhere.example/y' }), feedbackHref({ siteName: SITE.sites.hacrp.title, pageUrl: 'https://elsewhere.example/y' }));
  assert.equal(feedbackFor({ path: '/404.html', address: null }), feedbackHref({ siteName: SITE.name }));
  assert.ok(page(PAGE).includes(`href="${escapeHtml(feedbackFor({ path: PAGE.path }))}"`));
});

test('page: the footer uses no inline style (a strict CSP forbids it)', () => {
  assert.doesNotMatch(page(PAGE), /\sstyle=/);
});

test('page: the shell script and then the sticky header\'s always load first, extra scripts follow, and robots and JSON-LD appear only when given', () => {
  const plain = page(PAGE);
  assert.ok(!plain.includes('name="robots"'));
  assert.ok(!plain.includes('ld+json'));
  assert.deepEqual([...plain.matchAll(/<script type="module" src="([^"]+)"><\/script>/g)].map((m) => m[1]), ['/assets/shell.bbbbbbbb.js', ASSETS.js.topbar]);
  assert.equal(plain.match(/<script /g).length, 3, 'the two modules and the theme\'s script in the head');

  const full = page({ ...PAGE, robots: 'noindex', scripts: ['/assets/hacrp.cccccccc.js'], jsonLd: { name: '</script>' } });
  assert.ok(full.includes('<meta name="robots" content="noindex">'));
  assert.ok(full.indexOf('shell.bbbbbbbb.js') < full.indexOf(ASSETS.js.topbar) && full.indexOf(ASSETS.js.topbar) < full.indexOf('hacrp.cccccccc.js'));
  // A page does not list them again.
  for (const src of [ASSETS.js.shell, ASSETS.js.topbar, ASSETS.js.theme]) assert.throws(() => page({ ...PAGE, scripts: [src] }), TypeError);
  const ld = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(full)[1];
  assert.deepEqual(JSON.parse(ld), { name: '</script>' });
});

// The reader's light/dark choice for the visit goes on <html> before the first paint: a classic script (no module, no
// defer, no async, so the parser runs it at once), in the head, before the stylesheets and every other script.
test('page: the theme\'s script runs first, in the head, as a classic script, before the stylesheets; a page needs it', () => {
  const out = page({ ...PAGE, sheets: ['hub'], jsonLd: { name: 'x' } });
  const head = out.slice(0, out.indexOf('</head>'));
  assert.equal(ASSETS.js.theme, '/assets/theme.test.js');
  assert.ok(head.includes(`<script src="${ASSETS.js.theme}"></script>`), 'a plain script tag in the head');
  assert.equal(out.split(ASSETS.js.theme).length, 2, 'once');
  assert.ok(head.indexOf(ASSETS.js.theme) < head.indexOf('<link rel="stylesheet"'), 'before the stylesheets');
  assert.ok(head.indexOf(ASSETS.js.theme) < head.indexOf('<script type="application/ld+json">'), 'the first script');
  const { theme, ...rest } = ASSETS.js;
  assert.throws(() => page({ ...PAGE, assets: { ...ASSETS, js: rest } }), /theme/);
});

test('page: links the shared stylesheet alone, or it and then each named sheet in order; an unknown name throws', () => {
  const links = (out) => [...out.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(links(page(PAGE)), [ASSETS.css]);
  assert.deepEqual(links(page({ ...PAGE, sheets: ['hub'] })), [ASSETS.css, ASSETS.sheets.hub]);
  const assets = { ...ASSETS, sheets: { hub: '/assets/hub.dddddddd.css', more: '/assets/more.eeeeeeee.css' } };
  assert.deepEqual(links(page({ ...PAGE, assets, sheets: ['more', 'hub'] })), [ASSETS.css, '/assets/more.eeeeeeee.css', '/assets/hub.dddddddd.css']);
  // Both in the head, before the body's first element.
  assert.ok(page({ ...PAGE, sheets: ['hub'] }).indexOf(ASSETS.sheets.hub) < page({ ...PAGE, sheets: ['hub'] }).indexOf('</head>'));
  for (const name of ['nope', 'constructor', '__proto__', '']) {
    assert.throws(() => page({ ...PAGE, sheets: [name] }), (err) => err instanceof TypeError && /stylesheet/.test(err.message), name);
  }
  assert.throws(() => page({ ...PAGE, assets: { ...ASSETS, sheets: undefined }, sheets: ['hub'] }), TypeError);
});

test('page: hostile title, description and path-free text render as text; a plain-string body is escaped', () => {
  const out = page({ ...PAGE, title: '<i>&"', description: '"><script>x</script>', body: '<script>y</script>' });
  assert.ok(out.includes('<title>&lt;i&gt;&amp;&quot;</title>'));
  assert.ok(!out.includes('<script>x'));
  assert.ok(!out.includes('<script>y'));
});

test('page rejects missing parts and a path without a leading slash', () => {
  assert.throws(() => page({ ...PAGE, path: 'hacrp/' }), RangeError);
  assert.throws(() => page({ ...PAGE, title: '' }), TypeError);
  assert.throws(() => page({ ...PAGE, assets: { ...ASSETS, js: {} } }), TypeError);
  for (const shell of [undefined, null]) {
    assert.throws(() => page({ ...PAGE, assets: { ...ASSETS, shell } }), (err) => err instanceof TypeError && /shell/.test(err.message));
  }
  assert.ok(page(PAGE).includes('<h1>Hello</h1>'), 'with the shell\'s facts it renders');
  assert.throws(() => page({ ...PAGE, scripts: [undefined] }), /script/, 'a script path the assets lack');
});

test('page preloads the default fonts unless the page names its own; a font name that is not a file name throws', () => {
  const preloads = (out) => [...out.matchAll(/<link rel="preload" href="\/assets\/fonts\/([\w-]+)\.woff2"/g)].map((m) => m[1]);
  assert.deepEqual(preloads(page(PAGE)), ['alfa-slab-one-400', 'libre-franklin-400', 'ibm-plex-mono-400']);
  assert.deepEqual(preloads(page({ ...PAGE, preloadFonts: ['ibm-plex-mono-700'] })), ['ibm-plex-mono-700']);
  assert.throws(() => page({ ...PAGE, preloadFonts: ['../x'] }), TypeError);
});

test('fillCopy fills plain-string and { text } entries and refuses a missing, unused or unformatted value', () => {
  const copy = { plain: 'Hello, {name}.', claimed: { text: 'Cut by {pct}.', claim: null } };
  assert.equal(fillCopy(copy, 'plain', { name: 'A & B' }), 'Hello, A & B.');
  assert.equal(fillCopy(copy, 'claimed', { pct: '1%' }), 'Cut by 1%.');
  assert.throws(() => fillCopy(copy, 'plain', {}), /name/);
  assert.throws(() => fillCopy(copy, 'plain', { name: 'x', extra: 'y' }), /extra/);
  assert.throws(() => fillCopy(copy, 'plain', { name: 3 }), TypeError);
  assert.throws(() => fillCopy(copy, 'toString'), RangeError);
});

test('pill and footnoteLegend: escaped text, each footnote once in first-seen order, nothing when empty', () => {
  assert.equal(String(pill({ kind: 'pen', label: '<b>' })), '<span class="pill pill--pen">&lt;b&gt;</span>');
  assert.equal(String(pill({ label: 'No' })), '<span class="pill">No</span>');
  assert.equal(footnoteLegend({ heading: 'Notes', lists: [[], []] }), '');
  const out = String(footnoteLegend({ heading: 'Notes', lists: [[{ code: '5', text: 'Five & <x>' }], [{ code: '1', text: 'One' }, { code: '5', text: 'Five & <x>' }]] }));
  assert.equal(out.match(/<dt>/g).length, 2);
  assert.ok(out.indexOf('<dt>5</dt>') < out.indexOf('<dt>1</dt>'));
  assert.ok(out.includes('<dd>Five &amp; &lt;x&gt;</dd>'));
});

test('fillCopyKeep keeps each value, or a run from one value to another, on one line, typesetting and escaping words and values', () => {
  const copy = { pair: { text: "CMS's line: between {a} and {b}", claim: null }, dates: 'From {start} to {end}' };
  assert.equal(String(fillCopyKeep(copy, 'pair', { a: '0.1', b: '<0.2>' }, [['a', 'b']])),
    'CMS’s line: between <span class="nw">0.1 and &lt;0.2&gt;</span>');
  assert.equal(String(fillCopyKeep(copy, 'dates', { start: 'May 1, 2024', end: 'June 2, 2024' }, ['start', 'end'])),
    'From <span class="nw">May 1, 2024</span> to <span class="nw">June 2, 2024</span>');
  assert.throws(() => fillCopyKeep(copy, 'dates', { start: 'a', end: 'b' }, ['nope']), /unknown placeholder/);
  assert.throws(() => fillCopyKeep(copy, 'dates', { start: 'a', end: 1 }, []), /formatted string/);
  assert.equal(String(fillCopyKeep({ twice: 'FY{next} expected early {next}' }, 'twice', { next: '2027' }, [])), 'FY2027 expected early 2027', 'a placeholder used twice is filled twice');
});

test('fillAround puts markup where placeholders stand, typesetting and escaping the words round it, and marks the parts in order', () => {
  const copy = { one: "CMS's {where} line", two: 'Try {state}, {metro} or {state}', plain: 'No {slot}' };
  const link = (href, label) => html`<a href="${href}">${label}</a>`;
  assert.equal(String(fillAround((marks) => fillCopy(copy, 'one', marks), { where: link('/x', 'top & bottom') })),
    'CMS’s <a href="/x">top &amp; bottom</a> line');
  assert.equal(String(fillAround((marks) => fillCopy(copy, 'two', marks), { state: link('/s', 'Ohio'), metro: link('/m', '<M>') })),
    'Try <a href="/s">Ohio</a>, <a href="/m">&lt;M&gt;</a> or <a href="/s">Ohio</a>', 'a placeholder used twice gets its markup twice');
  // any function that fills a sentence will do; the words it returns are escaped, the markup is not escaped again
  assert.equal(String(fillAround(({ slot }) => `a<b ${slot} c&d`, { slot: raw('<i>x</i>') })), 'a&lt;b <i>x</i> c&amp;d');
  assert.equal(String(fillAround((marks) => fillCopy(copy, 'plain', marks), { slot: 'text' })), 'No text', 'plain text is escaped');
  assert.equal(String(fillAround(() => 'a & b', {})), 'a &amp; b', 'no parts: the words, escaped');
});

test('fillAround keeps every part in its own place whatever the count, and a tab or a newline in the sentence stays what it is', () => {
  // Twelve parts, past the tenth (the newline's code) and the ninth (the tab's): the words hold both characters.
  const names = Array.from({ length: 12 }, (_, i) => `p${i}`);
  const parts = Object.fromEntries(names.map((n, i) => [n, html`<b>${String(i)}</b>`]));
  const copy = { all: `first\tcolumn\nsecond line: ${names.map((n) => `{${n}}`).join(' ')}\r\u000b\u0001 end` };
  const got = String(fillAround((marks) => fillCopy(copy, 'all', marks), parts));
  assert.equal(got, `first\tcolumn\nsecond line: ${names.map((_, i) => `<b>${i}</b>`).join(' ')}\r\u000b\u0001 end`);
  // In another order than the parts', and one part repeated, each mark still finds its own markup.
  const copy2 = { back: '{p11}\t{p9}\n{p10} {p0} {p9}' };
  const some = Object.fromEntries(['p10', 'p0', 'p9', 'p11'].map((n) => [n, parts[n]]));
  assert.equal(String(fillAround((marks) => fillCopy(copy2, 'back', marks), some)), '<b>11</b>\t<b>9</b>\n<b>10</b> <b>0</b> <b>9</b>');
});

test('lastCall returns its last result for the same key (by identity) and calls again for a new one', () => {
  let calls = 0;
  const source = { id: 'x' };
  const f = lastCall(({ fy, source: s }) => [fy, s], ({ fy }) => { calls += 1; return `fy${fy}`; });
  assert.equal(f({ fy: 1, source }), 'fy1');
  assert.equal(f({ fy: 1, source }), 'fy1');
  assert.equal(calls, 1, 'the same key: no second call');
  assert.equal(f({ fy: 2, source }), 'fy2');
  assert.equal(f({ fy: 2, source: { id: 'x' } }), 'fy2');
  assert.equal(calls, 3, 'a new value or a new object: called again');
});

// A line never breaks between a sign and its amount ("(−" / "$2.3M)"): the browser may break between a minus or a plus
// and a dollar sign, both prefix characters to the line breaker.
test('keepSigned holds each signed dollar figure or percent on one line, escapes the rest, and formats each piece', () => {
  assert.equal(String(keepSigned('Spend 21.2% over target (−$2.3M) & +$110K under · −5%')),
    'Spend 21.2% over target (<span class="nw">−$2.3M</span>) &amp; <span class="nw">+$110K</span> under · <span class="nw">−5%</span>');
  assert.equal(String(keepSigned('$0 and 5% and 3-4')), '$0 and 5% and 3-4', 'unsigned figures are left as they are');
  assert.equal(String(keepSigned('−$1,154,516 to +$552K', (s) => s.toUpperCase())), '<span class="nw">−$1,154,516</span> TO <span class="nw">+$552K</span>', 'each piece formatted, inside its span too');
});

test('keepWhole wraps a part of escaped text in one .nw span, and refuses a part that is not there', () => {
  assert.equal(String(keepWhole('A & B (ab-12)', ['(ab-12)'])), 'A &amp; B <span class="nw">(ab-12)</span>');
  assert.throws(() => keepWhole('text', ['missing']), /not in the text/);
});

test('copy is typeset: straight apostrophes and quotes become curly in the words, never in a value filled in', () => {
  const copy = { a: { text: "CMS's line and the hospitals' data, a \"quote\" ({name})", claim: null } };
  assert.equal(fillCopy(copy, 'a', { name: "O'Brien's" }), 'CMS\u2019s line and the hospitals\u2019 data, a \u201cquote\u201d (O\'Brien\'s)');
  assert.equal(typeset("{short}'s"), '{short}\u2019s');
  assert.equal(typeset('the z-scores; a Z-score head'), 'the z\u2011scores; a Z-score head', 'z-score in running text takes a non-breaking hyphen');
});

test('markdownSections: a title, an intro, sections with ids, lists, a labelled pipe table and code; everything escaped', async () => {
  const { markdownSections } = await import('../render/markdown.js');
  const md = '# Title <x>\n\nFirst `a&b` para\ncontinues.\n\n## Some Part\n\n- one `<i>`\n- two\n\n| Col | Meaning |\n|---|---|\n| `c1` | says <b> |\n';
  const { title, intro, sections } = markdownSections(md, { idPrefix: 'd', tableClass: 'gb x' });
  assert.equal(title, 'Title <x>');
  assert.equal(intro, 'First a&b para continues.');
  assert.deepEqual(sections.map((s) => [s.heading, s.id]), [[null, null], ['Some Part', 'd-some-part']]);
  assert.equal(String(sections[0].body), '<p>First <code>a&amp;b</code> para continues.</p>');
  const body = String(sections[1].body);
  assert.ok(body.includes('<ul><li>one <code>&lt;i&gt;</code></li><li>two</li></ul>'));
  assert.ok(body.includes('<table class="gb x" aria-labelledby="d-some-part">'));
  assert.ok(body.includes('<tr><th scope="row"><code>c1</code></th><td>says &lt;b&gt;</td></tr>'));
  assert.ok(body.includes('<div class="printout"><div class="printout__scroll">'));
});

test('markdownSections: a line outside the subset ("### x", a "|" line with no rule under it) is a paragraph', async () => {
  const { markdownSections } = await import('../render/markdown.js');
  const { sections } = markdownSections('### Not a heading\n\n| a | b\nnext line\n', { idPrefix: 'd' });
  assert.equal(String(sections[0].body), '<p>### Not a heading</p><p>| a | b next line</p>');
});

test('markdownSections: a second "# " title, two "## " headings with one id and a heading with no id stop it, naming the label', async () => {
  const { markdownSections } = await import('../render/markdown.js');
  const bad = [
    ['# One\n\ntext\n\n# Two\n', /more than one "# " title/],
    ['## Same\n\ntext\n\n## same!\n', /"same!" gives the id "d-same" that "Same" already has/],
    ['## !!!\n\ntext\n', /"!!!" has no letters or digits/],
  ];
  for (const [md, message] of bad) {
    assert.throws(() => markdownSections(md, { idPrefix: 'd', label: 'the-label' }), (err) => err instanceof RangeError && err.message.startsWith('the-label: ') && message.test(err.message), md);
    assert.throws(() => markdownSections(md, { idPrefix: 'd' }), /^RangeError: d: /, 'the label defaults to the id prefix');
  }
  // One title and headings that differ are fine.
  assert.deepEqual(markdownSections('# T\n\n## A b\n\n## A-c\n', { idPrefix: 'd' }).sections.map((x) => x.id), ['d-a-b', 'd-a-c']);
});

test('topbar.js: the section in view is the last whose top has passed the line, else the first', async () => {
  const { sectionInView } = await import('../client/topbar.js');
  assert.equal(sectionInView([300, 900, 1500], 100), 0);
  assert.equal(sectionInView([-50, 90, 1500], 100), 1);
  assert.equal(sectionInView([-900, -400, -10], 100), 2);
});

test('topbar.js: pinned is a fixed ancestor, or a sticky one stuck now against the page\'s own scroll; never one inside a box that scrolls', async () => {
  const { pinnedIn } = await import('../client/topbar.js');
  const plain = { position: 'static', overflow: 'visible visible', top: 'auto', bottom: 'auto', box: { top: 300, bottom: 400 } };
  const sticky = (top, boxTop, more = {}) => ({ ...plain, position: 'sticky', top, box: { top: boxTop, bottom: boxTop + 40 }, ...more });
  const view = 800;
  assert.equal(pinnedIn([plain, plain], view), false, 'nothing pinned');
  assert.equal(pinnedIn([plain, { ...plain, position: 'fixed' }], view), true, 'a fixed ancestor');
  // A hospital page's peer row: sticky under a 100 px bar.
  assert.equal(pinnedIn([plain, sticky('100px', 100)], view), true, 'stuck at its offset');
  assert.equal(pinnedIn([plain, sticky('100px', 100.6)], view), true, 'to a pixel');
  assert.equal(pinnedIn([plain, sticky('100px', 340)], view), false, 'not yet stuck: lower on the page, a scroll moves it');
  assert.equal(pinnedIn([plain, sticky('100px', 60)], view), false, 'pushed off its offset by the end of its box: moving with the page');
  // A table's sticky head inside a box that scrolls sticks to that box, not to the window, wherever it sits.
  assert.equal(pinnedIn([sticky('0px', 0), { ...plain, overflow: 'auto visible' }, plain], view), false, 'a sticky head in a scrolling box');
  assert.equal(pinnedIn([sticky('0px', 0), { ...plain, overflow: 'visible hidden' }], view), false, 'hidden scrolls too');
  assert.equal(pinnedIn([sticky('0px', 0), { ...plain, overflow: 'clip clip' }], view), true, 'clip does not');
  // A box that scrolls below the sticky one does not matter: the sticky one's own scroller is above it.
  assert.equal(pinnedIn([{ ...plain, overflow: 'auto auto' }, sticky('100px', 100)], view), true);
  // A column that sticks sideways (top and bottom auto) is never pinned to the window.
  assert.equal(pinnedIn([{ ...plain, position: 'sticky', box: { top: 0, bottom: 40 } }], view), false);
  // Stuck at the window's foot (a chart pinned at the bottom).
  assert.equal(pinnedIn([{ ...plain, position: 'sticky', bottom: '0px', box: { top: 600, bottom: 800 } }], view), true, 'stuck at the foot');
  assert.equal(pinnedIn([{ ...plain, position: 'sticky', bottom: '0px', box: { top: 300, bottom: 500 } }], view), false, 'not at the foot');
});

test('topbar.js: a sideways menu scrolls only to bring its marked item whole into view, the item a pad in from its left edge', async () => {
  const { stripScroll } = await import('../client/topbar.js');
  const menu = { scroll: 0, view: 390 };
  assert.equal(stripScroll({ left: 20, width: 200 }, menu), 0, 'whole in view: no scroll');
  assert.equal(stripScroll({ left: 300, width: 200 }, menu), 284, 'cut at the right: brought in');
  assert.equal(stripScroll({ left: 40, width: 100 }, { scroll: 200, view: 390 }), 24, 'gone past at the left: brought back');
  assert.equal(stripScroll({ left: 4, width: 100 }, { scroll: 50, view: 390 }), 0, 'never before the start');
});

// The share card's tags on a page: { name or property: content }.
const cardTags = (out) => Object.fromEntries([...out.matchAll(/<meta (?:property|name)="((?:og:image|twitter:)[^"]*)" content="([^"]*)">/g)].map(([, k, v]) => [k, v]));

test('page: the share card is an absolute https URL to the build\'s hashed card on the canonical origin, with its type, size and alt text, for X too', () => {
  const tags = cardTags(page(PAGE));
  const image = `${SITE.origin}${ASSETS.cards.hacrp}`;
  assert.match(image, /^https:\/\/paidandpenalized\.org\/assets\//);
  assert.deepEqual(tags, {
    'og:image': image, 'og:image:type': 'image/png', 'og:image:width': String(CARD_SIZE.width), 'og:image:height': String(CARD_SIZE.height),
    'og:image:alt': escapeHtml(SHARE_CARDS.hacrp), 'twitter:card': 'summary_large_image', 'twitter:image': image,
    'twitter:image:alt': escapeHtml(SHARE_CARDS.hacrp),
  });
  assert.deepEqual(CARD_SIZE, { width: 1200, height: 630 });
  // The not-found page, with no address of its own, still has its card.
  assert.equal(cardTags(page({ ...PAGE, path: '/404.html', address: null }))['og:image'], `${SITE.origin}${ASSETS.cards.family}`);
});

test('page: a page under a program site with a card of its own shows that card; every other page the family\'s', () => {
  const cardOf = (path) => cardTags(page({ ...PAGE, path }))['og:image'];
  for (const path of ['/hacrp/', '/hacrp/hospital/990001/', '/hacrp/methods/', '/hacrp/state/zz/']) {
    assert.equal(shareCardOf(path), 'hacrp', path);
    assert.equal(cardOf(path), SITE.origin + ASSETS.cards.hacrp, path);
  }
  for (const path of ['/hrrp/', '/hrrp/hospital/990001/', '/hrrp/methods/']) {
    assert.equal(shareCardOf(path), 'hrrp', path);
    assert.equal(cardOf(path), SITE.origin + ASSETS.cards.hrrp, path);
  }
  for (const path of ['/', '/hospital/990001/', '/hvbp/', '/methods/', '/about/', '/404.html']) {
    assert.equal(shareCardOf(path), 'family', path);
    assert.equal(cardOf(path), SITE.origin + ASSETS.cards.family, path);
  }
  // Every site's card has alt text with no digits (the card holds no numbers), and the family's card is always there.
  assert.ok(Object.hasOwn(SHARE_CARDS, 'family'));
  for (const [id, alt] of Object.entries(SHARE_CARDS)) {
    assert.ok(alt.length > 40, id);
    assert.doesNotMatch(alt, /\d/, id);
  }
});

test('page: assets without the page\'s share card throw', () => {
  assert.throws(() => page({ ...PAGE, assets: { ...testAssets(), cards: undefined } }), /share card/);
  assert.throws(() => page({ ...PAGE, assets: testAssets({ cards: {} }) }), /share card/);
  assert.throws(() => page({ ...PAGE, assets: testAssets({ cards: { family: ASSETS.cards.family } }) }), /"hacrp" share card/);
});
