// The infections program page's browser script. Each feature is progressive: without it the page shows whole (the first
// variant of every switch, the example's worksheet and peers, the first page of the every-hospital table).
//   switches   the measure and group buttons (figures/switch.js): show one variant of a chart and its words
//   map        the "only states whose interval clears 1.0" toggle
//   search     the hero's and the bar's boxes: find a hospital by name, city, state or CCN and open its page
//   worksheet  the worksheet's box: swap in another hospital's Worksheet I, its intervals figure and its peers
//   every      the every-hospital table: filter, sort, show more
// Data reaches the page through the kit's escaped html tag or textContent only.
import { CCN } from '../../../engine/js/ccn.js';
import { STATE_NAMES } from '../../../engine/js/states.js';
import { fetchAsset } from '../../../web/client/fetch-asset.js';
import { mountFigure, mountScroll, unmountScroll } from '../../../web/client/figure.js';
import { liveStatus } from '../../../web/client/live-status.js';
import { mountOmnibox } from '../../../web/client/omnibox.js';
import { once } from '../../../web/client/once.js';
import { buildIndex, normalize } from '../../../web/client/search.js';
import { mountSwitch } from '../../../web/client/switch.js';
import { count } from '../../../web/render/format.js';
import { html } from '../../../web/render/html.js';
import { decodeHospitals } from '../web/asset.js';
import { fill, t } from '../web/copy.js';
import { forestFigure, step4Words } from '../web/figures/counts.js';
import { PAGE_ROWS, byName, rowHtml, worseCount } from '../web/figures/every.js';
import { fourFigure, peersWords, sixFigure } from '../web/figures/peers.js';
import { worksheet } from '../web/figures/worksheet.js';
import { hospitalHref } from '../web/links.js';

const loadHospitals = once(async (src) => decodeHospitals(await fetchAsset(src, 'hospital list')).filter((h) => CCN.test(h.ccn)));
const setHtml = (el, safe) => { el.innerHTML = safe.text; };

// ---------- switches ----------
// Each switch once (the worksheet's box redraws the peers' figures, and with them their switches): its variants are the
// chart's and the takeaway's and note's spans, wherever they sit on the page.
function mountSwitches() {
  for (const box of document.querySelectorAll('[data-switch]:not([data-bound])')) {
    box.dataset.bound = '';
    const name = box.dataset.switch;
    mountSwitch({ box, controls: box.querySelector('.sir-switch'), attr: 'key', panels: () => document.querySelectorAll(`[data-switch-of="${name}"]`) });
  }
}

// ---------- the map's toggle ----------
function mountMap() {
  for (const map of document.querySelectorAll('.usmap[data-firm]')) {
    const controls = map.querySelector('.usmap__controls');
    const box = map.querySelector('input[data-firm]');
    if (!controls || !box) continue;
    controls.hidden = false;
    box.addEventListener('change', () => { map.dataset.firm = box.checked ? 'on' : 'off'; });
  }
}

// ---------- search ----------
const entriesOf = (hospitals) => buildIndex(hospitals.map((h) => ({
  type: 'hospital', key: h.ccn, label: h.name, sub: `${h.city}, ${h.state}`, extra: `${h.city} ${h.state} ${STATE_NAMES[h.state] ?? ''}`, href: hospitalHref(h.ccn),
})));
const loadIndex = once((src) => loadHospitals(src).then(entriesOf));
const words = {
  empty: t('searchEmpty'),
  kind: { hospital: t('searchKindHospital') },
  count: (n) => (n === 0 ? t('searchEmpty') : n === 1 ? t('searchCountOne') : fill('searchCount', { n: count(n) })),
  failed: t('searchFailed'),
  more: null,
};
function mountSearch() {
  for (const form of document.querySelectorAll('form.omni[data-src]:not(#ws-pick)')) {
    mountOmnibox(form, { load: () => loadIndex(form.dataset.src), words, types: ['hospital'] });
    form.hidden = false;
  }
}

// ---------- the worksheet's box ----------
// A hospital chosen in the box replaces the example everywhere the example is followed: Worksheet I, Step 4's words and
// Figure 4, and the peers' two figures and their words. Each new figure is wired as the figure client wired the page's
// (tooltips, keys, sort, CSV, scroll box).
function mountWorksheet() {
  const form = document.getElementById('ws-pick');
  const holder = document.getElementById('worksheet');
  const figHolder = document.querySelector('.ws-fig');
  const peers = document.querySelector('[data-peers]');
  const stepWords = document.querySelector('[data-ws-words]');
  if (!form || !holder || !figHolder) return;
  const meta = JSON.parse(holder.dataset.meta);
  const exampleCcn = document.querySelector('[data-example]')?.dataset.example;
  const slots = () => [figHolder, ...(peers ? peers.querySelectorAll('[data-peers-four], [data-peers-six]') : [])];
  const show = async (ccn) => {
    const hospitals = await loadHospitals(form.dataset.src);
    const h = hospitals.find((o) => o.ccn === ccn);
    if (!h) return;
    for (const slot of slots()) slot.querySelectorAll('.printout__scroll').forEach(unmountScroll);
    setHtml(holder, worksheet(h, { meta }));
    if (stepWords) stepWords.textContent = step4Words(h);
    setHtml(figHolder, forestFigure(h, { n: Number(figHolder.dataset.figureN), meta }));
    if (peers) {
      const n = (sel) => Number(peers.querySelector(sel).dataset.figureN);
      const four = fourFigure(hospitals, h, { n: n('[data-peers-four]'), source: meta.source });
      const six = sixFigure(hospitals, h, { n: n('[data-peers-six]'), source: meta.source });
      setHtml(peers.querySelector('[data-peers-four]'), four.fig);
      setHtml(peers.querySelector('[data-peers-six]'), six.fig);
      const said = peersWords(h, four, six, { example: h.ccn === exampleCcn });
      for (const el of peers.querySelectorAll('[data-peers-words]')) el.textContent = said[el.dataset.peersWords];
      mountSwitches();
    }
    for (const slot of slots()) {
      for (const fig of slot.querySelectorAll('figure[data-figure]')) mountFigure(fig);
      slot.querySelectorAll('.printout__scroll').forEach(mountScroll);
    }
  };
  mountOmnibox(form, { load: () => loadIndex(form.dataset.src), words, types: ['hospital'], open: (href) => show(href.match(/hospital\/([0-9a-z]+)\//i)?.[1]?.toUpperCase()) });
  form.hidden = false;
}

// ---------- every hospital ----------
// The table's hospitals load when the reader reaches for them (the filter, a sort, "Show more") or the table nears the
// screen; the build wrote the first page of rows, so nothing is redrawn until the reader changes it. Each hospital's
// words to match and its "worse" count are worked out once; the list is sorted once per sort and filtered per keystroke.
const NEAR = '600px 0px';
const haystack = (h) => normalize(`${h.name} ${h.city} ${h.state} ${STATE_NAMES[h.state] ?? ''} ${h.ccn}`).split(' ');
const ORDER = {
  name: (a, b) => byName(a.h, b.h),
  worse: (a, b) => a.worse - b.worse || byName(a.h, b.h),
};

function mountEvery() {
  const box = document.querySelector('[data-every]');
  if (!box?.dataset.src) return;
  const input = box.querySelector('[data-every-q]');
  const rows = box.querySelector('[data-every-rows]');
  const status = box.querySelector('[data-every-status]');
  const more = box.querySelector('[data-every-more]');
  const cap = box.querySelector('[data-every-cap]');
  const sorts = box.querySelectorAll('button[data-sort]');
  const say = liveStatus(status);
  let shown = PAGE_ROWS;
  let sort = 'name';
  let dir = 1;
  let sorted = null; // every hospital in the current order; null until the next draw after a sort
  let announce = null; // the sort just made, said once in the status after the redraw
  const ready = once(() => loadHospitals(box.dataset.src).then((all) => all.map((h) => ({ h, hay: haystack(h), worse: worseCount(h) }))));
  const draw = (items, typing = false) => {
    sorted ??= [...items].sort((a, b) => dir * ORDER[sort](a, b));
    const q = normalize(input.value);
    const terms = q ? q.split(' ') : [];
    const list = terms.length ? sorted.filter(({ hay }) => terms.every((w) => hay.some((x) => x.startsWith(w)))) : sorted;
    const k = Math.min(shown, list.length);
    setHtml(rows, html`${list.slice(0, k).map(({ h }) => rowHtml(h))}`);
    const worse = list.filter((it) => it.worse > 0).length;
    cap.textContent = q ? fill('fig15TakeawayFiltered', { n: count(list.length), q: input.value.trim(), worse: count(worse) }) : fill('fig15Takeaway', { n: count(list.length), worse: count(worse) });
    const shownWords = list.length ? fill('everyShown', { k: count(k), n: count(list.length) }) : fill('everyNoMatch', { q: input.value.trim() });
    say(announce ? `${announce} ${shownWords}` : shownWords, typing);
    announce = null;
    more.hidden = k >= list.length;
  };
  const update = (typing) => ready().then((items) => draw(items, typing), () => { say(t('searchFailed')); });
  input.closest('.every__filter').hidden = false;
  for (const b of sorts) {
    b.hidden = false;
    b.previousElementSibling.hidden = true; // the plain head words, now inside the button
  }
  // "Show more", as the first draw would have left it: the build wrote the first page of every row.
  more.hidden = rows.rows.length >= Number(box.dataset.n);
  input.addEventListener('focus', () => { ready().catch(() => {}); });
  input.addEventListener('input', () => { shown = PAGE_ROWS; update(true); });
  more.addEventListener('click', () => { shown += PAGE_ROWS; update(false); });
  for (const b of sorts) {
    b.addEventListener('click', () => {
      dir = sort === b.dataset.sort ? -dir : 1;
      sort = b.dataset.sort;
      sorted = null;
      for (const o of sorts) {
        if (o === b) o.closest('th').setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending');
        else o.closest('th').removeAttribute('aria-sort');
      }
      announce = fill(dir > 0 ? 'everySortedUp' : 'everySortedDown', { col: b.textContent });
      update(false);
    });
  }
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return;
      near.disconnect();
      ready().catch(() => {});
    }, { rootMargin: NEAR });
    near.observe(box);
  }
}

mountSwitches();
mountMap();
mountSearch();
mountWorksheet();
mountEvery();
