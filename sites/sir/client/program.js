// The infections program page's browser script. Each feature is progressive: without it the page shows whole (the first
// variant of every switch, the example's worksheet and peers, the first page of the every-hospital table).
//   switches   the measure and group buttons (figures/switch.js): show one variant of a chart and its words
//   map        the "only states whose interval clears 1.0" toggle
//   search     the hero's and the bar's boxes: find a hospital by name, city, state or CCN and open its page
//   worksheet  the worksheet's box: swap in another hospital's Worksheet I, its intervals figure and its peers
//   every      the every-hospital table: filter, menus, sort, show more, the address's query (client/every.js)
// Data reaches the page through the kit's escaped html tag or textContent only.
import { CCN } from '../../../engine/js/ccn.js';
import { STATE_NAMES } from '../../../engine/js/states.js';
import { fetchAsset } from '../../../web/client/fetch-asset.js';
import { mountFigure, mountScroll, unmountScroll } from '../../../web/client/figure.js';
import { mountOmnibox } from '../../../web/client/omnibox.js';
import { once } from '../../../web/client/once.js';
import { buildIndex } from '../../../web/client/search.js';
import { mountSwitch } from '../../../web/client/switch.js';
import { count } from '../../../web/render/format.js';
import { decodeHospitals } from '../web/asset.js';
import { fill, t } from '../web/copy.js';
import { forestFigure, step4Words } from '../web/figures/counts.js';
import { fourFigure, peersWords, sixFigure } from '../web/figures/peers.js';
import { worksheet } from '../web/figures/worksheet.js';
import { hospitalHref } from '../web/links.js';
import { mountEvery } from './every.js';

// Writes markup the kit's html tag escaped.
const setHtml = (el, safe) => { el.innerHTML = safe.text; };

const loadHospitals = once(async (src) => decodeHospitals(await fetchAsset(src, 'hospital list')).filter((h) => CCN.test(h.ccn)));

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

mountSwitches();
mountMap();
mountSearch();
mountWorksheet();
mountEvery(loadHospitals);
