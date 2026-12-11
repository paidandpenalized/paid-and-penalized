// The one script every page loads first (render/layout.js), for the shell around it (render/shell.js): the dark-mode
// buttons, the hospital a reader follows from page to page, the phone's search button, the program map's opened group
// and focus, and a keyboard's focus kept in view in the section menu, which scrolls sideways. Each part is a function
// of the elements it works on, so the wiring is tested on a stand-in DOM; start() at the bottom finds those elements on
// a real page. The light/dark choice is kept for the visit in the tab's session storage (theme-store.js; the head's
// script, theme.js, puts it back before each page paints), and the followed hospital lives in the address (?h=), so the
// next visit starts clean. Everything a hospital's name touches is textContent or an attribute, never markup. The pure
// parts of the follow are follow.js's, for any script to share.
import { CCN } from '../../engine/js/ccn.js';
import { CHIP } from '../chip-copy.js';
import { hospitalPathOf } from '../site.js';
import { money } from './format.js';
import { FOLLOW_EVENT, followedCcn, siteAddress, tabHref, tabProgram, withFollow, withoutFollow } from './follow.js';
import { loadHubAsset } from './hub-asset.js';
import { saveTheme, sessionStore } from './theme-store.js';

export { followedCcn, tabHref, tabProgram, withoutFollow };

// ---------- dark mode ----------

// The theme buttons (one in the bar, one in the footer; the CSS shows one at a time), hidden in the markup since they do
// nothing without this script. Either flips data-theme on <html>, keeps the choice for the visit in store (the tab's
// session storage, or null; theme-store.js) and says so on the document ('pp-theme', detail { dark }), so a canvas
// reads its colors again; both buttons keep aria-pressed in step. A choice kept earlier in the visit is already on
// <html> (the head's script). The device changing its scheme says so too, while the visitor has made no choice.
export function wireTheme({ buttons, root, query, doc, store = null }) {
  if (!buttons.length) return;
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : query.matches);
  const sync = () => { for (const button of buttons) button.setAttribute('aria-pressed', String(isDark())); };
  const announce = () => doc.dispatchEvent(new CustomEvent('pp-theme', { detail: { dark: isDark() } }));
  for (const button of buttons) {
    button.addEventListener('click', () => {
      root.dataset.theme = isDark() ? 'light' : 'dark';
      saveTheme(store, root.dataset.theme);
      sync();
      announce();
    });
  }
  query.addEventListener('change', () => {
    sync();
    if (!root.dataset.theme) announce();
  });
  sync();
  for (const button of buttons) button.hidden = false;
}

// ---------- the followed hospital ----------

const make = (doc, tag, className, text) => {
  const node = doc.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
// The chip's words with their {placeholders} filled by a function, so a name holding "$&" is printed, not interpreted.
// The copy's own fill (render/components.js fillCopy) would bring the page-markup modules into the script every page
// loads first, for one replace.
const fillWords = (words, name, value) => words.replace(`{${name}}`, () => value);

// Fills the empty chip as the build writes it for a hospital's own page: the key, the hospital's name linked to its page
// with its estimated net (none for a hospital with no estimate, nor on a page that marks its chip data-chip-plain), and
// a link that stops following (stop: the same address without ?h=).
function fillChip({ chip, doc, row, fy, stop }) {
  const name = make(doc, 'a', 'chip__n');
  name.setAttribute('href', hospitalPathOf('hub', row.ccn));
  name.append(make(doc, 'span', 'chip__t', row.name));
  if (row.est && chip.dataset.chipPlain === undefined) {
    const value = make(doc, 'span', 'chip__v');
    value.append(make(doc, 'span', 'vh', `${fillWords(CHIP.chipNet, 'fy', String(fy))} `), money(row.est.net, { sign: true }));
    name.append(' ', value);
  }
  const end = make(doc, 'a', 'chip__x', '×');
  end.setAttribute('href', stop);
  end.setAttribute('aria-label', fillWords(CHIP.chipStop, 'name', row.name));
  chip.replaceChildren(make(doc, 'span', 'chip__k', CHIP.chipKey), name, end);
  chip.hidden = false;
}

// The header's links that follow a hospital: the group row's All Programs and every program map link (each carries
// data-program; For Physician Advisors and the standalone sites do not). The map is a popover, in the page while
// closed, so its links are followed before it is ever opened.
export const FOLLOW_LINKS = '.groups > a.tab, #pmap a[data-program]';

// Points the header's links at the followed hospital: links (FOLLOW_LINKS), and the wordmark (the front page keeps it).
// row: the hospital as the asset decodes it, when the page learned it from ?h=; then a link goes to the program's page
// for it (tabHref), or for a program with none (one under construction among them) to its folder carrying the hospital.
// null on a hospital's own page, where the server already wrote every link that has a page for it, and each link still
// at a program's folder just carries ?h=. A link that is neither the front page nor a program's folder is left as it
// is.
export function rewriteLinks({ links, wordmark }, ccn, row = null) {
  for (const a of links) {
    const href = serverHref(a);
    const program = tabProgram(href);
    if (program !== undefined) a.setAttribute('href', row ? tabHref(program, ccn, row) : withFollow(href, ccn));
  }
  if (wordmark && serverHref(wordmark) === '/') wordmark.setAttribute('href', withFollow('/', ccn));
}

// A link's address as the server wrote it, kept on the link (data-home) the first time it is read here, so a page that
// follows another hospital later (a pick on the front page) rewrites from the server's address, not the last rewrite.
function serverHref(a) {
  const kept = a.getAttribute('data-home');
  if (kept !== null) return kept;
  const href = a.getAttribute('href');
  if (href !== null) a.setAttribute('data-home', href);
  return href;
}

// Stops following in the header: the chip emptied and hidden, and each link the follow rewrote back at the address the
// server wrote (data-home; a link never rewritten still has it).
export function unfollow({ chip, wordmark, links }) {
  chip.replaceChildren();
  chip.hidden = true;
  for (const a of [...links, wordmark]) {
    const home = a?.getAttribute('data-home') ?? null;
    if (home !== null) a.setAttribute('href', home);
  }
}

// What the header does about a followed hospital. On a hospital's page (hospital: the CCN its header names) nothing is
// fetched and a ?h= is ignored; its folder links carry it. Elsewhere a ?h= that is a well-formed CCN is looked up in
// the hub's asset (load(), fetched only then) and, when the asset has it, the chip is filled and the links rewritten.
// On arrival, a value that is malformed, unknown or markup, or an asset that will not load, changes nothing and says
// nothing. picked: the page picked this hospital in place (FOLLOW_EVENT); one the header can't name (the work
// requirement's file holds hospitals the hub's asset doesn't) then stops the follow (unfollow), so the header never
// goes on naming the hospital picked before it.
export async function follow({ hospital, chip, wordmark, links, search, here, load, doc, picked = false }) {
  if (hospital) {
    if (CCN.test(hospital)) rewriteLinks({ links, wordmark }, hospital);
    return;
  }
  const drop = () => picked && unfollow({ chip, wordmark, links });
  const ccn = followedCcn(search);
  if (ccn === null) return drop();
  let asset;
  try {
    asset = await load();
  } catch {
    return drop();
  }
  const row = asset.byCcn.get(ccn);
  if (!row) return drop();
  fillChip({ chip, doc, row, fy: asset.fy, stop: withoutFollow(here) });
  rewriteLinks({ links, wordmark }, ccn, row);
}

// ---------- the phone's search ----------

// The find button (shown here, since the bar's search is behind it only when a script can open it): it opens the
// search as a row of its own (.fam--searching on the header) and focuses the box; Escape closes the row and returns
// focus to the button, unless the box used that Escape to close its list.
export function wireFind({ header, button, input }) {
  const searching = () => header.classList.contains('fam--searching');
  const set = (open) => {
    header.classList.toggle('fam--searching', open);
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => {
    const open = !searching();
    set(open);
    if (open) input.focus();
  });
  header.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && searching()) {
      set(false);
      button.focus();
    }
  });
  button.hidden = false;
}

// ---------- the program map ----------

// The map (#pmap) opens with no script (popovertarget); this marks the group whose button opened it (data-open on that
// group's section, which shell.css shows in red) and puts focus back on that button when the map closes from inside.
// openers: every button that opens the map, the groups' (data-group; popovertargetaction="show", so a second group's
// button, the map open, keeps it open) and the phone's Menu (no group: nothing marked). A button's click (a key's press
// is one too) comes before the map opens, so the click alone says which opened it, in every engine. Focus: an engine
// puts it back, on Esc, where it was when the map opened, which is the first group's button when the reader moved on to
// another; so when focus was inside the map as it closed, it goes to the button pressed last. A click elsewhere has
// already moved focus out, and keeps it there. The group's button whose group is marked, pressed again while the map is
// open, closes it (as a tab's second press does in most menus): its click's own "show" is cancelled and the map hidden.
// Without the script that press keeps the map open, and Esc or a click elsewhere closes it. The groups' sections are the
// map's own.
export function wireMap({ map, openers, doc }) {
  const sections = [...map.querySelectorAll('section[data-group]')];
  let last = null;
  let inside = false;
  for (const button of openers) {
    button.addEventListener('click', (e) => {
      const group = button.dataset.group;
      if (group && map.matches(':popover-open') && sections.some((s) => s.dataset.group === group && s.hasAttribute('data-open'))) {
        e.preventDefault();
        map.hidePopover();
        return;
      }
      last = button;
      for (const s of sections) s.toggleAttribute('data-open', s.dataset.group === group);
    });
  }
  map.addEventListener('beforetoggle', (e) => {
    if (e.newState === 'closed') inside = map.contains(doc.activeElement);
  });
  map.addEventListener('toggle', (e) => {
    if (e.newState === 'closed' && inside) last?.focus();
  });
}

// ---------- the section menu, a row that scrolls sideways ----------

// The room an item keeps from the row's left edge, and the more it keeps from its right edge, so the next item shows.
const EDGE = 8;
const RIGHT = 48;

// How far to scroll the row so an item is whole and clear of both edges' room: 0 when it already is.
// row, item: { left, right } in the same coordinates.
export function itemScroll(row, item) {
  if (item.left < row.left + EDGE) return item.left - row.left - EDGE;
  if (item.right > row.right - RIGHT) return item.right - row.right + RIGHT;
  return 0;
}

// A program's section menu: a keyboard's focus on an item the row shows only in part scrolls the row just enough to
// show it whole, clear of the edges (itemScroll), since a browser leaves a partly visible item where it is. A focus a
// pointer gave (no :focus-visible) leaves the row where it is, so a press is never moved out from under the pointer
// before its click.
export function keepFocusInRow(row) {
  row.addEventListener('focusin', ({ target }) => {
    if (row.scrollWidth <= row.clientWidth || !target.matches(':focus-visible')) return;
    const by = itemScroll(row.getBoundingClientRect(), target.getBoundingClientRect());
    if (by) row.scrollLeft += by;
  });
}

// ---------- a page ----------

function start() {
  wireTheme({ buttons: [...document.querySelectorAll('.theme-toggle')], root: document.documentElement, query: window.matchMedia('(prefers-color-scheme: dark)'), doc: document, store: sessionStore(window) });
  const header = document.querySelector('header.fam');
  if (!header) return;
  // The find button is shown only when the bar holds a search form for it to open (a page without one keeps it hidden).
  const find = header.querySelector('.fam__find');
  const input = header.querySelector('form#omni [role="combobox"]');
  if (find && input) wireFind({ header, button: find, input });
  // A program's section menu (one per page, or none).
  const nav = header.querySelector('.nav');
  if (nav) keepFocusInRow(nav);
  const map = header.querySelector('#pmap');
  if (map) wireMap({ map, openers: [...header.querySelectorAll('[popovertarget="pmap"]')], doc: document });
  const chip = header.querySelector('[data-chip]');
  if (chip) {
    // The hospital the address follows, now, and again whenever the page writes another into its address (FOLLOW_EVENT:
    // the front page's Find yours), so a pick follows at once what a reload would.
    const followHere = (search, picked = false) => follow({
      hospital: header.dataset.hospital ?? null,
      chip,
      wordmark: header.querySelector('a.wordmark'),
      links: [...header.querySelectorAll(FOLLOW_LINKS)],
      search,
      here: siteAddress(window.location),
      load: () => loadHubAsset(header.dataset.hubSrc),
      doc: document,
      picked,
    });
    followHere(window.location.search);
    // The event's CCN, as a ?h= would give it (followedCcn checks it as it checks the address's).
    document.addEventListener(FOLLOW_EVENT, (e) => followHere(`?h=${encodeURIComponent(String(e.detail?.ccn ?? ''))}`, true));
  }
}

if (typeof document !== 'undefined') start();
