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
import { mountOmnibox } from '../../../web/client/omnibox.js';
import { once } from '../../../web/client/once.js';
import { buildIndex, normalize } from '../../../web/client/search.js';
import { count } from '../../../web/render/format.js';
import { html } from '../../../web/render/html.js';
import { decodeHospitals } from '../web/asset.js';
import { fill, t } from '../web/copy.js';
import { forestFigure } from '../web/figures/counts.js';
import { PAGE_ROWS, byName, rowHtml, worseCount } from '../web/figures/every.js';
import { fourFigure, sixFigure } from '../web/figures/peers.js';
import { worksheet } from '../web/figures/worksheet.js';
import { hospitalHref } from '../web/links.js';

const loadHospitals = once(async (src) => decodeHospitals(await fetchAsset(src, 'hospital list')).filter((h) => CCN.test(h.ccn)));
const setHtml = (el, safe) => { el.innerHTML = safe.text; };

// ---------- switches ----------
function mountSwitches() {
  for (const box of document.querySelectorAll('[data-switch]:not([data-bound])')) {
    box.dataset.bound = '';
    const name = box.dataset.switch;
    const buttons = box.querySelector('.sir-switch');
    buttons.hidden = false;
    buttons.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-key]');
      if (!btn) return;
      for (const b of buttons.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === btn));
      for (const v of document.querySelectorAll(`[data-switch-of="${name}"]`)) v.hidden = v.dataset.key !== btn.dataset.key;
    });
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
function mountWorksheet() {
  const form = document.getElementById('ws-pick');
  const holder = document.getElementById('worksheet');
  const figHolder = document.querySelector('.ws-fig');
  const peers = document.querySelector('[data-peers]');
  if (!form || !holder || !figHolder) return;
  const meta = JSON.parse(holder.dataset.meta);
  const show = async (ccn) => {
    const hospitals = await loadHospitals(form.dataset.src);
    const h = hospitals.find((o) => o.ccn === ccn);
    if (!h) return;
    setHtml(holder, worksheet(h, { meta }));
    setHtml(figHolder, forestFigure(h, { n: Number(figHolder.dataset.figureN), meta }));
    if (peers) {
      const source = meta.source;
      for (const [sel, make] of [['[data-peers-four]', fourFigure], ['[data-peers-six]', sixFigure]]) {
        const slot = peers.querySelector(sel);
        if (slot && h.m) setHtml(slot, make(hospitals, h, { n: Number(slot.dataset.figureN), source }).fig);
      }
      mountSwitches();
    }
  };
  mountOmnibox(form, { load: () => loadIndex(form.dataset.src), words, types: ['hospital'], open: (href) => show(href.match(/hospital\/([0-9a-z]+)\//i)?.[1]?.toUpperCase()) });
  form.hidden = false;
}

// ---------- every hospital ----------
function mountEvery() {
  const box = document.querySelector('[data-every]');
  if (!box?.dataset.src) return;
  const input = box.querySelector('[data-every-q]');
  const rows = box.querySelector('[data-every-rows]');
  const status = box.querySelector('[data-every-status]');
  const more = box.querySelector('[data-every-more]');
  const cap = box.querySelector('[data-every-cap]');
  const sorts = box.querySelectorAll('button[data-sort]');
  let list = [];
  let shown = PAGE_ROWS;
  let sort = 'name';
  let dir = 1;
  const order = {
    name: byName,
    worse: (a, b) => worseCount(a) - worseCount(b) || byName(a, b),
  };
  let announce = null; // the sort just made, said once in the status after the redraw
  const draw = (all) => {
    const q = normalize(input.value);
    const words = q ? q.split(' ') : [];
    const match = words.length ? all.filter((h) => {
      const hay = normalize(`${h.name} ${h.city} ${h.state} ${STATE_NAMES[h.state] ?? ''} ${h.ccn}`).split(' ');
      return words.every((w) => hay.some((x) => x.startsWith(w)));
    }) : all;
    list = [...match].sort((a, b) => dir * order[sort](a, b));
    const k = Math.min(shown, list.length);
    setHtml(rows, html`${list.slice(0, k).map(rowHtml)}`);
    const worse = list.filter((h) => worseCount(h) > 0).length;
    cap.textContent = q ? fill('fig15TakeawayFiltered', { n: count(list.length), q: input.value.trim(), worse: count(worse) }) : fill('fig15Takeaway', { n: count(list.length), worse: count(worse) });
    const shownWords = list.length ? fill('everyShown', { k: count(k), n: count(list.length) }) : fill('everyNoMatch', { q: input.value.trim() });
    status.textContent = announce ? `${announce} ${shownWords}` : shownWords;
    announce = null;
    more.hidden = k >= list.length;
  };
  input.closest('.every__filter').hidden = false;
  for (const b of sorts) {
    b.hidden = false;
    b.previousElementSibling.hidden = true; // the plain head words, now inside the button
  }
  loadHospitals(box.dataset.src).then((all) => {
    input.addEventListener('input', () => { shown = PAGE_ROWS; draw(all); });
    more.addEventListener('click', () => { shown += PAGE_ROWS; draw(all); });
    for (const b of sorts) {
      b.addEventListener('click', () => {
        dir = sort === b.dataset.sort ? -dir : 1;
        sort = b.dataset.sort;
        for (const o of sorts) {
          if (o === b) o.closest('th').setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending');
          else o.closest('th').removeAttribute('aria-sort');
        }
        announce = fill(dir > 0 ? 'everySortedUp' : 'everySortedDown', { col: b.textContent });
        draw(all);
      });
    }
    draw(all);
  }, () => { status.textContent = t('searchFailed'); });
}

mountSwitches();
mountMap();
mountSearch();
mountWorksheet();
mountEvery();
