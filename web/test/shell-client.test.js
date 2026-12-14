// The shell's script (web/client/shell.js, loaded first on every page): the theme toggles, the followed hospital that
// travels in a link's ?h= (its pure parts in follow.js), the phone's search button and the section menu's sideways
// scroll. The pure parts run on strings; the wiring runs on a stand-in DOM that
// refuses innerHTML, so a test fails if data ever reaches the page as markup. Synthetic hospitals only (invented CCNs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { REPO_ROOT } from '../../pipeline/files.js';
import { CHIP } from '../chip-copy.js';
import { addressFollowing, followedCcn, siteAddress, tabHref, tabProgram, withoutFollow } from '../client/follow.js';
import { FOLLOWING, markFollowing } from '../client/follow-ccn.js';
import * as shell from '../client/shell.js';
import { FOLLOW_LINKS, closeOnLeave, follow, itemScroll, keepFocusInRow, rewriteLinks, wireFind, wireTheme } from '../client/shell.js';
import { THEME_KEY, applySavedTheme, saveTheme, savedTheme, sessionStore } from '../client/theme-store.js';
import { familyHeader } from '../render/shell.js';
import { PHYSICIAN_ADVISORS_PATH, SITE, STANDALONE_SITES, hospitalPathOf, navGroups, navState } from '../site.js';

// ---------- the pure parts ----------

test('followedCcn: the first h, six digits or letters, any case, uppercased; anything else is nothing', () => {
  assert.equal(followedCcn('?h=990001'), '990001');
  assert.equal(followedCcn('h=990001'), '990001', 'the leading ? is optional');
  assert.equal(followedCcn('?x=1&h=99000A&y=2'), '99000A');
  assert.equal(followedCcn('?h=99000a'), '99000A', 'a lowercase CCN is accepted and uppercased');
  assert.equal(followedCcn('?h=990001&h=99000A'), '990001', 'the first h wins');
  assert.equal(followedCcn('?h=abc&h=990001'), null, 'the first h is the one that counts, even when a later one is fine');
  assert.equal(followedCcn('?h=99%30001'), '990001', 'percent-encoding is decoded as for any parameter');
});

test('followedCcn: malformed, markup and look-alike values are null', () => {
  for (const search of [
    '', '?', '?h', '?h=', '?h=abc', '?h=99000', '?h=9900011', '?h=99 001', '?h=99-001', '?h=99_001', '?h=%2099001',
    '?h=<img src=x>', '?h=%3Cimg%20src%3Dx%3E', '?h="><script>alert(1)</script>', '?h=990001%0A', '?h=%0A990001', '?h=990001;x',
    '?H=990001', '?hh=990001', '?x=h%3D990001',
    // Characters that uppercase into ASCII letters (dotless i, long s) are not a lowercase CCN.
    `?h=${'ı'.repeat(6)}`, `?h=${'ſ'.repeat(5)}1`, '?h=ß99999', '?h=K99999',
  ]) assert.equal(followedCcn(search), null, search);
  assert.equal(followedCcn(undefined), null);
});

test('followedCcn: a CCN the page does not know is null, and known is asked only about a well-formed one', () => {
  const asked = [];
  const known = (ccn) => { asked.push(ccn); return ccn === '990001'; };
  assert.equal(followedCcn('?h=990001', known), '990001');
  assert.equal(followedCcn('?h=99000a', known), null);
  assert.equal(followedCcn('?h=<img>', known), null);
  assert.equal(followedCcn('?h=99000', known), null);
  assert.deepEqual(asked, ['990001', '99000A'], 'asked with the uppercase CCN, and never about junk');
});

test('tabHref: All is the hospital page; Hacrp has one for every hospital; Readmissions only for a hospital the Readmissions site lists', () => {
  assert.equal(tabHref(null, '990001', { inHrrp: false }), '/hospital/990001/');
  assert.equal(tabHref('hub', '99000A', null), '/hospital/99000a/', 'folders are lowercase');
  assert.equal(tabHref('hacrp', '99000A', { inHrrp: false }), '/hacrp/hospital/99000a/');
  assert.equal(tabHref('hrrp', '990001', { inHrrp: true }), '/hrrp/hospital/990001/');
  assert.equal(tabHref('hrrp', '990001', { inHrrp: false }), '/hrrp/?h=990001');
  assert.equal(tabHref('hrrp', '990001', null), '/hrrp/?h=990001');
  assert.equal(tabHref('hvbp', '99000A', { inHrrp: true }), '/hvbp/?h=99000A', 'any other program: its folder, with the hospital in the link');
  for (const p of SITE.programs.filter((q) => !['hrrp', 'hacrp'].includes(q.id))) assert.equal(tabHref(p.id, '990001', null), `${p.path}?h=990001`, p.id);
  assert.throws(() => tabHref('nope', '990001', null), RangeError);
});

test('tabProgram: the front page is All, a program\'s folder is that program, any other address is undefined', () => {
  assert.equal(tabProgram('/'), null);
  for (const p of SITE.programs) assert.equal(tabProgram(p.path), p.id, p.id);
  assert.equal(tabProgram('/hospital/990001/'), undefined);
  assert.equal(tabProgram('/hacrp/hospital/990001/'), undefined);
  assert.equal(tabProgram('/hrrp/?h=990001'), undefined, 'already carrying a hospital');
  assert.equal(tabProgram('https://example.org/'), undefined);
  assert.equal(tabProgram(PHYSICIAN_ADVISORS_PATH), undefined, 'For Physician Advisors is no program');
  for (const s of STANDALONE_SITES) assert.equal(tabProgram(s.url), undefined, s.name);
  assert.equal(tabProgram(null), undefined);
});

test('withoutFollow: every h is dropped, everything else stays exactly as it was', () => {
  assert.equal(withoutFollow('/hacrp/?h=990001&x=1#a'), '/hacrp/?x=1#a');
  assert.equal(withoutFollow('/hacrp/?h=990001'), '/hacrp/');
  assert.equal(withoutFollow('/hacrp/?h=990001#top'), '/hacrp/#top');
  assert.equal(withoutFollow('/?x=1&h=99000A&y=a%20b+c&h=990001'), '/?x=1&y=a%20b+c');
  assert.equal(withoutFollow('/?%68=990001&H=2'), '/?H=2', 'a percent-encoded h is an h; a capital H is another name');
  assert.equal(withoutFollow('/?h'), '/');
  assert.equal(withoutFollow('/?hh=1&xh=2'), '/?hh=1&xh=2');
  for (const same of ['/', '/hacrp/#h=990001', '/a/?x=1', '/a/?x=1&&y=2#z', '']) assert.equal(withoutFollow(same), same, `${same} is returned untouched`);
});

test('addressFollowing: one h, the CCN given, at the end of the query; the path, the rest of the query and the fragment as written', () => {
  assert.equal(addressFollowing('/', '990001'), '/?h=990001');
  assert.equal(addressFollowing('/?h=990002', '990001'), '/?h=990001', 'the pick replaces the one before');
  assert.equal(addressFollowing('/?x=1&h=990002&y=a%20b#state=OH', '99000A'), '/?x=1&y=a%20b&h=99000A#state=OH');
  assert.equal(addressFollowing('/#state=OH', '990001'), '/?h=990001#state=OH');
  assert.equal(addressFollowing('/?', '990001'), '/?h=990001');
  assert.equal(followedCcn(new URL(addressFollowing('/?x=1#a', '99000a'), 'https://example.invalid').search), '99000A', 'the follow reads it back');
});

test('shell.js offers the follow\'s pure parts, the very functions follow.js holds', () => {
  assert.equal(shell.followedCcn, followedCcn);
  assert.equal(shell.tabHref, tabHref);
  assert.equal(shell.withoutFollow, withoutFollow);
});

test('siteAddress: the page\'s path, query and fragment as a link on this site, never another site\'s', () => {
  assert.equal(siteAddress({ pathname: '/hacrp/', search: '?h=990001&x=1', hash: '#a' }), '/hacrp/?h=990001&x=1#a');
  assert.equal(siteAddress({ pathname: '/', search: '', hash: '' }), '/');
  for (const pathname of ['//example.invalid/p', '///example.invalid/p', '/////example.invalid/p']) {
    assert.equal(siteAddress({ pathname, search: '?h=990001', hash: '' }), '/example.invalid/p?h=990001', pathname);
  }
  assert.equal(withoutFollow(siteAddress({ pathname: '//example.invalid/', search: '?h=990001', hash: '' })), '/example.invalid/');
});

test('markFollowing: the head\'s script marks <html> for a well-formed ?h= alone, so the chip\'s place is held only then', () => {
  const marked = (search) => {
    const classes = new Set();
    markFollowing({ classList: { add: (c) => classes.add(c) } }, { search });
    return [...classes];
  };
  assert.deepEqual(marked('?h=990001'), [FOLLOWING]);
  assert.deepEqual(marked('?x=1&h=99000a'), [FOLLOWING]);
  for (const search of ['', '?x=1', '?h=', '?h=99', '?h=%3Cb%3E', '?h=abc&h=990001']) assert.deepEqual(marked(search), [], search);
});

test('markFollowing: a throwing location or root never throws out of it', () => {
  const root = { classList: { add: () => { throw new Error('no'); } } };
  assert.doesNotThrow(() => markFollowing(root, { get search() { throw new Error('blocked'); } }));
  assert.doesNotThrow(() => markFollowing(root, { search: '?h=990001' }));
});

// ---------- a stand-in DOM ----------

// Elements that keep attributes, children, classes and listeners, and refuse innerHTML and outerHTML.
function el(tag = 'div', init = {}) {
  const classes = new Set();
  const node = {
    tag, attrs: {}, children: [], listeners: {}, hidden: false, className: '', textContent: '', dataset: {}, focused: false,
    setAttribute(k, v) { node.attrs[k] = String(v); },
    getAttribute: (k) => node.attrs[k] ?? null,
    hasAttribute: (k) => k in node.attrs,
    toggleAttribute(k, force) { if (force ?? !(k in node.attrs)) node.attrs[k] = ''; else delete node.attrs[k]; return k in node.attrs; },
    append(...xs) { node.children.push(...xs); },
    replaceChildren(...xs) { node.children = xs; },
    addEventListener(type, fn) { (node.listeners[type] ??= []).push(fn); },
    emit(type, event = {}) { for (const fn of node.listeners[type] ?? []) fn({ defaultPrevented: false, ...event }); },
    focus() { node.focused = true; },
    classList: {
      toggle(c, force) { if (force ?? !classes.has(c)) classes.add(c); else classes.delete(c); return classes.has(c); },
      contains: (c) => classes.has(c),
    },
    ...init,
  };
  for (const name of ['innerHTML', 'outerHTML']) Object.defineProperty(node, name, { set() { throw new Error(`${name} set`); }, get: () => '' });
  return node;
}
const doc = () => {
  const events = [];
  return { createElement: (tag) => el(tag), dispatchEvent: (e) => events.push(e), events };
};

// ---------- the theme toggles ----------

test('wireTheme: every toggle shows, flips data-theme for this visit, keeps aria-pressed in step and says so on the document', () => {
  const buttons = [el('button', { hidden: true }), el('button', { hidden: true })];
  const root = { dataset: {} };
  const query = { matches: true, listeners: [], addEventListener(_, fn) { query.listeners.push(fn); } };
  const d = doc();
  wireTheme({ buttons, root, query, doc: d });
  const pressed = () => buttons.map((b) => b.getAttribute('aria-pressed'));
  assert.deepEqual(buttons.map((b) => b.hidden), [false, false]);
  assert.deepEqual(pressed(), ['true', 'true'], 'follows the device');
  buttons[0].emit('click');
  assert.equal(root.dataset.theme, 'light');
  assert.deepEqual(pressed(), ['false', 'false']);
  buttons[1].emit('click');
  assert.equal(root.dataset.theme, 'dark');
  assert.deepEqual(pressed(), ['true', 'true']);
  assert.deepEqual(d.events.map((e) => [e.type, e.detail.dark]), [['pp-theme', false], ['pp-theme', true]]);
  // The device changing while no visit choice is made repaints too; once the visitor chose, the device is not asked.
  root.dataset.theme = '';
  query.matches = false;
  query.listeners[0]();
  assert.deepEqual(pressed(), ['false', 'false']);
  assert.equal(d.events.length, 3);
  assert.deepEqual([d.events[2].type, d.events[2].detail.dark], ['pp-theme', false]);
  root.dataset.theme = 'dark';
  query.listeners[0]();
  assert.equal(d.events.length, 3, 'a chosen theme ignores the device');
  assert.deepEqual(pressed(), ['true', 'true']);
});

// A stand-in for the tab's session storage: a Map behind getItem and setItem.
const memoryStore = () => {
  const map = new Map();
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
};

test('wireTheme keeps each choice for the visit (pp-theme in the tab\'s session storage); the device changing writes nothing', () => {
  const buttons = [el('button', { hidden: true }), el('button', { hidden: true })];
  const root = { dataset: {} };
  const query = { matches: false, listeners: [], addEventListener(_, fn) { query.listeners.push(fn); } };
  const store = memoryStore();
  wireTheme({ buttons, root, query, doc: doc(), store });
  assert.equal(store.map.size, 0, 'nothing is kept before a choice');
  query.matches = true;
  query.listeners[0]();
  assert.equal(store.map.size, 0, 'the device\'s own change is not a choice');
  buttons[0].emit('click');
  assert.deepEqual([...store.map], [['pp-theme', 'light']]);
  buttons[1].emit('click');
  assert.deepEqual([...store.map], [['pp-theme', 'dark']], 'the latest choice, under the one key');
  // A page with a choice already applied (the head's script, applySavedTheme) shows it pressed.
  const next = [el('button', { hidden: true })];
  wireTheme({ buttons: next, root: { dataset: { theme: 'dark' } }, query: { matches: false, addEventListener() {} }, doc: doc(), store });
  assert.equal(next[0].getAttribute('aria-pressed'), 'true');
});

test('the theme for the visit: light or dark under pp-theme, read before the page paints; anything else stored is nothing', () => {
  assert.equal(THEME_KEY, 'pp-theme');
  const store = memoryStore();
  assert.equal(savedTheme(store), null, 'no choice yet');
  saveTheme(store, 'dark');
  assert.equal(savedTheme(store), 'dark');
  saveTheme(store, 'light');
  assert.equal(savedTheme(store), 'light');
  saveTheme(store, 'sepia');
  assert.equal(savedTheme(store), 'light', 'only light or dark is ever written');
  assert.deepEqual([...store.map.keys()], ['pp-theme'], 'one key, nothing else');
  for (const odd of ['<b>dark</b>', 'Dark', '', 'undefined']) {
    store.map.set('pp-theme', odd);
    assert.equal(savedTheme(store), null, `a stored ${JSON.stringify(odd)} is ignored`);
  }
  // applySavedTheme: the head's script. A saved choice goes on <html> as data-theme; with none, the device decides.
  const root = { dataset: {} };
  applySavedTheme(root, store);
  assert.equal(root.dataset.theme, undefined);
  store.map.set('pp-theme', 'dark');
  applySavedTheme(root, store);
  assert.equal(root.dataset.theme, 'dark');
  const win = { sessionStorage: memoryStore() };
  assert.equal(sessionStore(win), win.sessionStorage, 'the window\'s session storage');
});

test('the theme for the visit: a browser that blocks or refuses storage leaves the theme to the device, with no error', () => {
  // Reading window.sessionStorage itself throws where a browser blocks site data.
  const blocked = { get sessionStorage() { throw new DOMException('blocked', 'SecurityError'); } };
  assert.equal(sessionStore(blocked), null);
  assert.equal(sessionStore({}), null, 'a browser without it');
  assert.equal(savedTheme(null), null);
  assert.doesNotThrow(() => saveTheme(null, 'dark'));
  const refusing = { getItem() { throw new Error('denied'); }, setItem() { throw new DOMException('full', 'QuotaExceededError'); } };
  assert.equal(savedTheme(refusing), null);
  assert.doesNotThrow(() => saveTheme(refusing, 'dark'));
  const root = { dataset: {} };
  assert.doesNotThrow(() => applySavedTheme(root, sessionStore(blocked)));
  assert.equal(root.dataset.theme, undefined, 'the device decides');
  // The toggle still flips the page it is on.
  const buttons = [el('button', { hidden: true })];
  const page = { dataset: {} };
  wireTheme({ buttons, root: page, query: { matches: false, addEventListener() {} }, doc: doc(), store: refusing });
  assert.doesNotThrow(() => buttons[0].emit('click'));
  assert.equal(page.dataset.theme, 'dark');
});

test('wireTheme does nothing on a page with no toggle', () => {
  const query = { matches: false, addEventListener() { throw new Error('listened'); } };
  wireTheme({ buttons: [], root: { dataset: {} }, query, doc: doc() });
});

// ---------- the followed hospital ----------

// The pieces of a header as the server writes them: the empty hidden chip, the front page's wordmark and the links the
// script follows with (FOLLOW_LINKS): the group row's All Programs, then the program map's, All Programs and each shown
// program's folder (a program under construction's folder holds its placeholder page). On a hospital page All is the
// hospital's page and a program with a page for it links there. The map is a closed popover the reader never opened:
// its links are in the page all the same, and are followed with the rest.
const SHOWN = navGroups().flatMap((g) => g.programs);
function page({ hospital = null } = {}) {
  const chip = el('p', { hidden: true });
  const wordmark = el('a');
  wordmark.setAttribute('href', '/');
  const links = [null, 'hub', ...SHOWN].map((p) => {
    const a = el('a');
    const id = p?.id ?? p;
    if (id) a.dataset.program = id;
    const own = hospital && hospitalPathOf(id ?? 'hub', hospital.toLowerCase(), { inHrrp: false });
    a.setAttribute('href', own || (p?.path ?? '/'));
    return a;
  });
  return { chip, wordmark, links };
}
const hrefs = (links) => links.map((a) => a.getAttribute('href'));
// The links as the server wrote them, and as they read following ccn: All Programs twice, then each shown program (own:
// the programs with a page for the hospital; any other opens its folder carrying the hospital).
const SERVER = ['/', '/', ...SHOWN.map((p) => p.path)];
const following = (ccn, own = {}) => [hospitalPathOf('hub', ccn), hospitalPathOf('hub', ccn), ...SHOWN.map((p) => own[p.id] ?? `${p.path}?h=${ccn}`)];
const ROWS = new Map([
  ['990001', { ccn: '990001', name: 'Example General', inHrrp: true, est: { net: -1234567 } }],
  ['99000A', { ccn: '99000A', name: 'Sample Medical', inHrrp: false, est: { net: 250000 } }],
  ['990003', { ccn: '990003', name: 'No Estimate Hospital', inHrrp: false, est: null }],
  ['990004', { ccn: '990004', name: '<img src=x onerror=alert(1)>', inHrrp: false, est: { net: 0 } }],
]);
function run({ search, here = '/hacrp/', hospital = null, rows = ROWS, fail = false } = {}) {
  const p = page({ hospital });
  const loads = { n: 0 };
  const load = async () => {
    loads.n++;
    if (fail) throw new Error('down');
    return { fy: 2026, byCcn: rows };
  };
  const d = doc();
  const done = follow({ hospital, chip: p.chip, wordmark: p.wordmark, links: p.links, search, here: `${here}${search}`, load, doc: d });
  return { ...p, loads, done, d };
}

test('follow: a ?h= naming a known hospital fills the chip, points the tabs and the wordmark at it, and stops following on the ×', async () => {
  const r = run({ search: '?h=99000a&x=1' });
  await r.done;
  assert.equal(r.loads.n, 1);
  assert.equal(r.chip.hidden, false);
  const [key, name, stop] = r.chip.children;
  assert.deepEqual([key.tag, key.className, key.textContent], ['span', 'chip__k', CHIP.chipKey]);
  assert.deepEqual([name.tag, name.className, name.getAttribute('href')], ['a', 'chip__n', '/hospital/99000a/']);
  const [title, gap, value] = name.children;
  assert.deepEqual([title.className, title.textContent], ['chip__t', 'Sample Medical']);
  assert.equal(gap, ' ');
  assert.equal(value.className, 'chip__v');
  const [said, figure] = value.children;
  assert.deepEqual([said.className, said.textContent], ['vh', 'Estimated FY2026 net: ']);
  assert.equal(figure, '+$250K', 'the signed estimated net, as the build prints it');
  assert.deepEqual([stop.tag, stop.className, stop.textContent, stop.getAttribute('href'), stop.getAttribute('aria-label')], ['a', 'chip__x', '×', '/hacrp/?x=1', 'Stop following Sample Medical']);
  assert.equal(r.wordmark.getAttribute('href'), '/?h=99000A');
  assert.deepEqual(hrefs(r.links), following('99000A', { hacrp: '/hacrp/hospital/99000a/' }), 'every link, the map\'s included, though it was never opened');
  // A program under construction opens its placeholder page (its folder) carrying the hospital.
  const building = SHOWN.filter((p) => navState(p) === 'building');
  assert.ok(building.length, 'a program under construction to check');
  for (const p of building) assert.equal(r.links.find((a) => a.dataset.program === p.id).getAttribute('href'), `${p.path}?h=99000A`, p.id);
});

test('follow: on a page that marks its chip data-chip-plain (the work requirement\'s, R29), the chip names the hospital with no figure', async () => {
  const p = page();
  p.chip.dataset.chipPlain = '';
  await follow({ hospital: null, chip: p.chip, wordmark: p.wordmark, links: p.links, search: '?h=99000a', here: '/work-requirement/?h=99000a', load: async () => ({ fy: 2026, byCcn: ROWS }), doc: doc() });
  assert.equal(p.chip.hidden, false);
  const name = p.chip.children[1];
  assert.deepEqual(name.children.map((c) => c.className), ['chip__t']);
  assert.equal(name.children[0].textContent, 'Sample Medical');
});

test('follow: a hospital the Readmissions site lists gets its own Readmissions page', async () => {
  const r = run({ search: '?h=990001' });
  await r.done;
  assert.equal(r.links.find((a) => a.dataset.program === 'hrrp').getAttribute('href'), '/hrrp/hospital/990001/');
});

test('follow: a hospital with no estimate has a chip without a figure', async () => {
  const r = run({ search: '?h=990003' });
  await r.done;
  const name = r.chip.children[1];
  assert.deepEqual(name.children.map((c) => c.className), ['chip__t']);
  assert.equal(r.chip.hidden, false);
});

test('follow: a name that is markup stays text: it is set as textContent and an attribute, never as HTML', async () => {
  const r = run({ search: '?h=990004' });
  await r.done;
  assert.equal(r.chip.children[1].children[0].textContent, '<img src=x onerror=alert(1)>');
  assert.equal(r.chip.children[2].getAttribute('aria-label'), 'Stop following <img src=x onerror=alert(1)>');
  assert.equal(r.chip.children[1].children[2].children[1], '$0', 'a zero net prints with no sign');
});

test('follow: a malformed, markup or unknown ?h= changes nothing, fetches nothing where it can tell, and says nothing', async () => {
  for (const search of ['', '?h=', '?h=abc', '?h=<img src=x>', '?h=99000', '?h=abc&h=990001', '?h=990002', '?h=zzzzzz']) {
    const r = run({ search });
    await r.done;
    const malformed = followedCcn(search) === null;
    assert.equal(r.loads.n, malformed ? 0 : 1, `${search}: the asset is fetched only for a well-formed CCN`);
    assert.equal(r.chip.hidden, true, search);
    assert.deepEqual(r.chip.children, [], search);
    assert.deepEqual(hrefs(r.links), SERVER, search);
    assert.equal(r.wordmark.getAttribute('href'), '/', search);
  }
});

test('follow: an asset that fails to load leaves the page as it was, with no error', async () => {
  const r = run({ search: '?h=990001', fail: true });
  await r.done;
  assert.equal(r.loads.n, 1);
  assert.equal(r.chip.hidden, true);
  assert.deepEqual(hrefs(r.links), SERVER);
});

test('follow: a repeated ?h= follows the first; the chip stops following every h', async () => {
  const r = run({ search: '?h=990001&h=99000A' });
  await r.done;
  assert.equal(r.chip.children[1].children[0].textContent, 'Example General');
  assert.equal(r.chip.children[2].getAttribute('href'), '/hacrp/');
});

test('follow: on a hospital page the header names the hospital, nothing is fetched, a ?h= is ignored and each plain program tab gains ?h=', async () => {
  const r = run({ search: '?h=99000A', hospital: '990001' });
  await r.done;
  assert.equal(r.loads.n, 0, 'no fetch on a hospital page');
  assert.equal(r.chip.hidden, true, 'the server wrote the chip; the script leaves it be');
  assert.deepEqual(hrefs(r.links), following('990001', { hacrp: '/hacrp/hospital/990001/' }));
  assert.equal(r.wordmark.getAttribute('href'), '/?h=990001');
});

test('follow: a header naming something that is not a CCN is left alone', async () => {
  const p = page();
  await follow({ hospital: '<b>', chip: p.chip, wordmark: p.wordmark, links: p.links, search: '?h=990001', here: '/?h=990001', load: async () => { throw new Error('loaded'); }, doc: doc() });
  assert.deepEqual(hrefs(p.links), SERVER);
  assert.equal(p.wordmark.getAttribute('href'), '/');
});

test('follow: a hospital whose name holds "$&" or "$1" is printed as it is', async () => {
  const rows = new Map([['990005', { ccn: '990005', name: 'A $& B $1 $$ C', inHrrp: false, est: { net: -5 } }]]);
  const r = run({ search: '?h=990005', rows });
  await r.done;
  assert.equal(r.chip.children[1].children[0].textContent, 'A $& B $1 $$ C');
  assert.equal(r.chip.children[2].getAttribute('aria-label'), 'Stop following A $& B $1 $$ C');
});

test('follow again (a pick on the front page): the chip names the new hospital and the links are rewritten from the server\'s addresses', async () => {
  const p = page({ hospital: null });
  const load = async () => ({ fy: 2026, byCcn: ROWS });
  const d = doc();
  await follow({ hospital: null, chip: p.chip, wordmark: p.wordmark, links: p.links, search: '?h=990001', here: '/?h=990001', load, doc: d });
  await follow({ hospital: null, chip: p.chip, wordmark: p.wordmark, links: p.links, search: '?h=99000A', here: '/?h=99000A', load, doc: d });
  assert.equal(p.chip.children[1].children[0].textContent, 'Sample Medical');
  assert.equal(p.wordmark.getAttribute('href'), '/?h=99000A');
  assert.deepEqual(hrefs(p.links), following('99000A', { hacrp: '/hacrp/hospital/99000a/' }), 'not the first hospital\'s pages');
});

test('follow a pick the hub can\'t name (FOLLOW_EVENT, picked): the chip is emptied and hidden, every link back at the server\'s address', async () => {
  const p = page({ hospital: null });
  const load = async () => ({ fy: 2026, byCcn: ROWS });
  const d = doc();
  const at = (search, picked) => follow({ hospital: null, chip: p.chip, wordmark: p.wordmark, links: p.links, search, here: `/work-requirement/${search}`, load, doc: d, picked });
  await at('?h=990001', true);
  assert.equal(p.chip.hidden, false);
  assert.notDeepEqual(hrefs(p.links), SERVER);
  await at('?h=990002', true);
  assert.equal(p.chip.hidden, true, 'no chip naming the hospital picked before');
  assert.deepEqual(p.chip.children, []);
  assert.deepEqual(hrefs(p.links), SERVER, 'every tab at the server\'s href');
  assert.equal(p.wordmark.getAttribute('href'), '/');
  // A known pick after it follows again, and a failed asset on a pick stops the follow too.
  await at('?h=99000A', true);
  assert.equal(p.chip.children[1].children[0].textContent, 'Sample Medical');
  await follow({ hospital: null, chip: p.chip, wordmark: p.wordmark, links: p.links, search: '?h=990001', here: '/work-requirement/?h=990001', load: async () => { throw new Error('down'); }, doc: d, picked: true });
  assert.equal(p.chip.hidden, true);
  assert.deepEqual(hrefs(p.links), SERVER);
});

test('follow on arrival (not a pick): an unknown ?h= after a followed hospital leaves the header as it was', async () => {
  const p = page({ hospital: null });
  const load = async () => ({ fy: 2026, byCcn: ROWS });
  const d = doc();
  await follow({ hospital: null, chip: p.chip, wordmark: p.wordmark, links: p.links, search: '?h=990001', here: '/?h=990001', load, doc: d });
  const before = hrefs(p.links);
  await follow({ hospital: null, chip: p.chip, wordmark: p.wordmark, links: p.links, search: '?h=990002', here: '/?h=990002', load, doc: d });
  assert.equal(p.chip.hidden, false);
  assert.deepEqual(hrefs(p.links), before);
});

test('rewriteLinks: only the front page and a program\'s folder are rewritten; For Physician Advisors, another link, an external one and a missing href are left', () => {
  const left = [PHYSICIAN_ADVISORS_PATH, '/hvbp/?h=990001', '/somewhere/else/', 'https://example.org/hvbp/', ...STANDALONE_SITES.map((s) => s.url), null];
  const links = ['/', '/hvbp/', ...left].map((href) => {
    const a = el('a');
    if (href !== null) a.setAttribute('href', href);
    return a;
  });
  rewriteLinks({ links, wordmark: null }, '99000A', { inHrrp: false });
  assert.deepEqual(hrefs(links), ['/hospital/99000a/', '/hvbp/?h=99000A', ...left]);
});

// The links the script follows with, on the header the build writes: FOLLOW_LINKS picks the group row's All Programs
// (a.tab, a child of .groups), every group dropdown's program links and every map link with a data-program, each a
// closed popover's as much as an open one's. Any other header link a follow would rewrite (to the front page or a
// program's folder) would be one it misses; For Physician Advisors and the standalone sites carry no data-program, and
// the follow would leave them as they are anyway (tabProgram).
test('FOLLOW_LINKS: on the built header it picks every link to the front page or a program\'s folder but the wordmark, and nothing else', () => {
  assert.equal(FOLLOW_LINKS, '.groups > a.tab, .gmenu a[data-program], #pmap a[data-program]');
  const header = String(familyHeader({ path: '/hrrp/', program: 'hrrp', shell: { hubUrl: '/x.json', fy: 2026 } }));
  const groups = /<nav class="groups"[\s\S]*?<\/nav>/.exec(header)[0];
  const menus = [...groups.matchAll(/<div id="g-[^"]+" class="gmenu pop" popover>[\s\S]*?<\/div>/g)].map(([m]) => m);
  const map = /<div id="pmap"[\s\S]*?<\/nav><\/div>/.exec(header)[0];
  const tags = (markup) => [...markup.matchAll(/<a\s[^>]*>/g)].map(([t]) => t);
  const href = (tag) => /href="([^"]*)"/.exec(tag)[1];
  const programLinks = (markup) => tags(markup).filter((t) => /data-program="/.test(t));
  assert.equal(menus.length, navGroups().length, 'a dropdown per shown group');
  const picked = [...tags(groups).filter((t) => /class="tab"/.test(t)), ...menus.flatMap(programLinks), ...programLinks(map)];
  // The row's All Programs, each dropdown's programs, then the map's All Programs and programs.
  assert.deepEqual(picked.map(href), ['/', ...SHOWN.map((p) => p.path), ...SERVER.slice(1)]);
  const rewritable = tags(header).filter((t) => !/class="wordmark"/.test(t) && tabProgram(href(t)) !== undefined);
  assert.deepEqual(rewritable.map(href).sort(), picked.map(href).sort());
  const others = tags(map).filter((t) => !/data-program="/.test(t));
  assert.ok(others.length > STANDALONE_SITES.length, 'For Physician Advisors and the standalone sites');
  for (const t of others) assert.equal(tabProgram(href(t)), undefined, t);
});

// With a ?h= on a page that is no hospital's, every dropdown's link and every map link is pointed at the hospital before
// any of them is opened: the follow takes the links FOLLOW_LINKS picks, closed popovers' included.
test('follow: with a ?h=, the links of every closed dropdown and of the map are rewritten', async () => {
  const header = String(familyHeader({ path: '/hrrp/', program: 'hrrp', shell: { hubUrl: '/x.json', fy: 2026 } }));
  const groups = /<nav class="groups"[\s\S]*?<\/nav>/.exec(header)[0];
  const map = /<div id="pmap"[\s\S]*?<\/nav><\/div>/.exec(header)[0];
  // The picked links, as stand-ins carrying the attributes the build wrote.
  const stand = (tag) => {
    const a = el('a');
    a.setAttribute('href', /href="([^"]*)"/.exec(tag)[1]);
    const id = /data-program="([^"]+)"/.exec(tag)?.[1];
    if (id) a.dataset.program = id;
    return a;
  };
  const menuTags = [...groups.matchAll(/<div id="g-[^"]+" class="gmenu pop" popover>[\s\S]*?<\/div>/g)].flatMap(([m]) => [...m.matchAll(/<a\s[^>]*data-program="[^"]*"[^>]*>/g)].map(([t]) => t));
  const mapTags = [...map.matchAll(/<a\s[^>]*data-program="[^"]*"[^>]*>/g)].map(([t]) => t);
  const links = [...menuTags, ...mapTags].map(stand);
  const chip = el('p', { hidden: true });
  await follow({ hospital: null, chip, wordmark: null, links, search: '?h=99000a', here: '/hrrp/?h=99000a', load: async () => ({ fy: 2026, byCcn: ROWS }), doc: doc() });
  assert.equal(chip.hidden, false);
  const row = ROWS.get('99000A');
  const want = (id) => tabHref(id === 'hub' ? null : id, '99000A', row);
  assert.equal(menuTags.length, SHOWN.length, 'every dropdown link');
  assert.deepEqual(hrefs(links), [...menuTags, ...mapTags].map((t) => want(/data-program="([^"]+)"/.exec(t)[1])));
});

// ---------- the phone's search ----------

function bar() {
  const header = el('header');
  const button = el('button', { hidden: true });
  button.setAttribute('aria-expanded', 'false');
  const input = el('input');
  return { header, button, input };
}

test('wireFind: the button shows; it opens the search row and focuses the box, and closes it again', () => {
  const { header, button, input } = bar();
  wireFind({ header, button, input });
  assert.equal(button.hidden, false);
  button.emit('click');
  assert.equal(header.classList.contains('fam--searching'), true);
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(input.focused, true);
  input.focused = false;
  button.emit('click');
  assert.equal(header.classList.contains('fam--searching'), false);
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(input.focused, false, 'closing does not focus the box');
});

test('wireFind: Escape closes the row and returns focus to the button, unless the box used the key to close its list', () => {
  const { header, button, input } = bar();
  wireFind({ header, button, input });
  header.emit('keydown', { key: 'Escape' });
  assert.equal(header.classList.contains('fam--searching'), false, 'nothing to close');
  assert.equal(button.focused, false);
  button.emit('click');
  header.emit('keydown', { key: 'Enter' });
  assert.equal(header.classList.contains('fam--searching'), true);
  header.emit('keydown', { key: 'Escape', defaultPrevented: true });
  assert.equal(header.classList.contains('fam--searching'), true, 'the combobox closed its list with that Escape');
  header.emit('keydown', { key: 'Escape' });
  assert.equal(header.classList.contains('fam--searching'), false);
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(button.focused, true);
});

test('wireFind: an Escape inside an open popover (the Menu) is the popover\'s; the search row stays open', () => {
  const { header, button, input } = bar();
  wireFind({ header, button, input });
  button.emit('click');
  const inMenu = { closest: (selector) => (selector === '[popover]' ? {} : null) };
  header.emit('keydown', { key: 'Escape', target: inMenu });
  assert.equal(header.classList.contains('fam--searching'), true, 'the Menu closes; the search row stays');
  assert.equal(button.focused, false);
  header.emit('keydown', { key: 'Escape', target: { closest: () => null } });
  assert.equal(header.classList.contains('fam--searching'), false, 'an Escape outside any popover closes the row');
});

// ---------- the group dropdowns ----------

// A stand-in tab row: its dropdowns (one open), and what lies inside it.
function tabRow() {
  const menus = ['a', 'b'].map((id) => ({ id, open: id === 'a', matches(sel) { return sel === ':popover-open' && this.open; }, hidePopover() { this.open = false; } }));
  const inside = new Set([{}, {}]);
  const groups = el('nav', {
    querySelectorAll: (sel) => (sel === '.gmenu' ? menus : []),
    contains: (node) => inside.has(node),
  });
  closeOnLeave(groups);
  return { groups, menus, inside: [...inside] };
}

test('closeOnLeave: the focus leaving the tab row for an element outside it closes the open dropdown; within the row, or lost to nothing, it stays', () => {
  const { groups, menus, inside } = tabRow();
  groups.emit('focusout', { relatedTarget: inside[0] });
  assert.equal(menus[0].open, true, 'into the dropdown or back to a tab: open');
  groups.emit('focusout', { relatedTarget: null });
  assert.equal(menus[0].open, true, 'the window losing focus: left to light dismiss');
  groups.emit('focusout', { relatedTarget: {} });
  assert.deepEqual(menus.map((m) => m.open), [false, false], 'on out of the row: closed');
});

// ---------- the section menu ----------

test('itemScroll: nothing when the item is whole and clear; just enough to bring it clear of the left edge or the room kept on the right', () => {
  const row = { left: 0, right: 390 };
  assert.equal(itemScroll(row, { left: 100, right: 220 }), 0);
  assert.equal(itemScroll(row, { left: 16, right: 100 }), 0);
  assert.equal(itemScroll(row, { left: 8, right: 100 }), 0);
  assert.equal(itemScroll(row, { left: 4, right: 100 }), -4, 'an item cut by the left edge');
  assert.equal(itemScroll(row, { left: -60, right: 20 }), -68);
  assert.equal(itemScroll(row, { left: 300, right: 420 }), 78, 'an item cut by the right edge, and clear of the room kept there');
  assert.equal(itemScroll(row, { left: 250, right: 350 }), 8, 'an item in the room kept on the right');
  assert.equal(itemScroll(row, { left: 250, right: 342 }), 0);
});

test('keepFocusInRow: a keyboard\'s focus on an item the row shows only in part scrolls it whole and clear of the edges; a click\'s focus stays put', () => {
  const row = el('div', { scrollLeft: 0, scrollWidth: 900, clientWidth: 390, getBoundingClientRect: () => ({ left: 0, right: 390 }) });
  // An item 300 to 420 px along the row (as the row scrolls, its box moves left).
  const item = (left, right, keyboard = true) => el('a', {
    getBoundingClientRect: () => ({ left: left - row.scrollLeft, right: right - row.scrollLeft }),
    matches: (sel) => sel === ':focus-visible' && keyboard,
  });
  keepFocusInRow(row);
  row.emit('focusin', { target: item(300, 420) });
  assert.equal(row.scrollLeft, 420 + 48 - 390, 'whole and clear of the room kept on the right');
  row.emit('focusin', { target: item(20, 140) });
  assert.equal(row.scrollLeft, 20 - 8, 'back, clear of the left edge');
  row.emit('focusin', { target: item(100, 200) });
  assert.equal(row.scrollLeft, 12, 'an item already whole: no scroll');
  row.emit('focusin', { target: item(700, 820, false) });
  assert.equal(row.scrollLeft, 12, 'a pointer\'s focus: the row stays under it');
  const fits = el('div', { scrollLeft: 0, scrollWidth: 390, clientWidth: 390, getBoundingClientRect: () => ({ left: 0, right: 390 }) });
  keepFocusInRow(fits);
  fits.emit('focusin', { target: el('a', { getBoundingClientRect: () => ({ left: 360, right: 389 }), matches: () => true }) });
  assert.equal(fits.scrollLeft, 0, 'a row that fits never scrolls');
});

// ---------- the source ----------

test('shell.js and follow.js build no markup from data and reach no storage of their own', () => {
  for (const file of ['web/client/shell.js', 'web/client/follow.js']) {
    const src = readFileSync(REPO_ROOT + file, 'utf8').replace(/\/\/.*$/gm, '');
    for (const word of ['localStorage', 'sessionStorage', 'cookie', 'indexedDB', 'innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(']) assert.ok(!src.includes(word), `${file}: ${word}`);
  }
  assert.match(readFileSync(REPO_ROOT + 'web/client/shell.js', 'utf8'), /dataset\.theme/);
});

// The privacy page says the one thing the browser keeps is the light/dark choice, for the visit: theme-store.js is the
// only browser code that reaches storage, and it reaches only the tab's session storage.
test('the only browser storage any page uses is the theme\'s, in the tab\'s session storage', () => {
  const files = ['web/client', 'hub/client', 'sites/hacrp/client'].flatMap(function walk(dir) {
    return readdirSync(REPO_ROOT + dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${dir}/${d.name}`) : d.name.endsWith('.js') ? [`${dir}/${d.name}`] : []));
  });
  assert.ok(files.includes('web/client/theme-store.js') && files.length > 20, 'the walk finds the client code');
  for (const file of files) {
    const src = readFileSync(REPO_ROOT + file, 'utf8').replace(/\/\/.*$/gm, '');
    for (const word of ['localStorage', 'indexedDB', 'cookie', 'caches.open']) assert.ok(!src.includes(word), `${file}: ${word}`);
    assert.equal(src.includes('sessionStorage'), file === 'web/client/theme-store.js', `${file}: sessionStorage`);
  }
});

test('the chip\'s words are the render\'s own: COPY holds the very strings the script prints', async () => {
  const { COPY } = await import('../copy.js');
  for (const key of Object.keys(CHIP)) assert.equal(COPY[key], CHIP[key], key);
});
