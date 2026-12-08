// The every-hospital table's script: the text filter, the menus (a measure, then the filters), the sort buttons, "Show more"
// and the address's query. The build wrote the first page of rows in name order with every control hidden; this shows the
// controls, reads the query (web/figures/every-view.js readState: only values the menus offer), and redraws only when the
// reader asks for something else. The hospitals load when the reader reaches for them, the query asks for a view, or the
// table nears the screen. Each change is said once in the status (liveStatus) and written back to the address with
// replaceState, so a view can be shared and the history gains no entries. Data reaches the page through the kit's escaped
// html tag, textContent or a control's value only.
import { replaceAddress } from '../../../web/client/follow.js';
import { liveStatus } from '../../../web/client/live-status.js';
import { once } from '../../../web/client/once.js';
import { count } from '../../../web/render/format.js';
import { html } from '../../../web/render/html.js';
import { fill, t } from '../web/copy.js';
import { PAGE_ROWS, rowHtml } from '../web/figures/every.js';
import { MEASURE_COLS, QUERY_KEYS, cleanState, cleared, filterItems, isNarrowed, itemOf, queryOf, readState, sortItems, sortedBy, withMeasure } from '../web/figures/every-view.js';
import { measureShort } from '../web/words.js';

const NEAR = '600px 0px';

// loadHospitals(src): the page's shared loader of the hospitals asset (decoded, checked hospitals).
export function mountEvery(loadHospitals) {
  const box = document.querySelector('[data-every]');
  if (!box?.dataset.src) return;
  const input = box.querySelector('[data-every-q]');
  const rows = box.querySelector('[data-every-rows]');
  const status = box.querySelector('[data-every-status]');
  const more = box.querySelector('[data-every-more]');
  const cap = box.querySelector('[data-every-cap]');
  const menus = box.querySelector('[data-every-menus]');
  const selects = Object.fromEntries([...box.querySelectorAll('select[data-every-key]')].map((el) => [el.dataset.everyKey, el]));
  const rating = box.querySelector('[data-every-field="rating"]');
  const clear = box.querySelector('[data-every-clear]');
  const note = box.querySelector('[data-every-mnote]');
  const measureHeads = box.querySelectorAll('[data-every-mcol]');
  const sorts = box.querySelectorAll('button[data-sort]');
  const say = liveStatus(status);
  // The values the menus offer that depend on the list: the query is checked against these.
  const offered = (name) => [...selects[name].options].map((o) => o.value).filter(Boolean);
  const allowed = { states: offered('state'), types: offered('type'), pays: offered('pay') };

  let view = readState(window.location.search, allowed);
  let shown = PAGE_ROWS;
  let order = null; // { key, items }: every hospital in the current sort, kept until the sort changes
  let drawn = null; // { view, k }: the view the rows were drawn for and how many, so "Show more" adds only the new ones
  let announce = null; // the change just made, said once in the status after the redraw
  const ready = once(() => loadHospitals(box.dataset.src).then((all) => all.map(itemOf)));

  // The controls as the view says: each menu's value, the rating menu only with a measure, aria-sort on the sorted column's
  // head alone. The measure's heads and note change with the rows (draw), so a list that fails to load leaves them matching.
  const sync = () => {
    for (const [name, el] of Object.entries(selects)) el.value = view[name] ?? '';
    rating.hidden = !view.m;
    for (const b of sorts) {
      const th = b.closest('th');
      if (b.dataset.sort === view.sort) th.setAttribute('aria-sort', view.dir === 'asc' ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    }
  };
  // The view in the address's query, the page's other keys kept.
  const writeAddress = () => {
    const url = new URL(window.location.href);
    for (const k of QUERY_KEYS) url.searchParams.delete(k);
    for (const [k, v] of queryOf(view)) url.searchParams.set(k, v);
    if (url.href !== window.location.href) replaceAddress(url.href);
  };
  const draw = (items, typing) => {
    // A measure's column sorts by that measure; the others' order is the same whatever the measure.
    const key = MEASURE_COLS.includes(view.sort) ? `${view.sort} ${view.dir} ${view.m}` : `${view.sort} ${view.dir}`;
    if (order?.key !== key) order = { key, items: sortItems(items, view) };
    const list = filterItems(order.items, view);
    const k = Math.min(shown, list.length);
    // The kit's html tag escaped the rows' markup. The same view with more rows: only the new rows, after the drawn ones.
    const from = drawn?.view === view && drawn.k <= k ? drawn.k : 0;
    const markup = html`${list.slice(from, k).map(({ h }) => rowHtml(h, view.m))}`.text;
    if (from) rows.insertAdjacentHTML('beforeend', markup);
    else rows.innerHTML = markup;
    drawn = { view, k };
    for (const th of measureHeads) th.hidden = !view.m;
    note.hidden = !view.m;
    const worse = count(list.filter((it) => it.worse > 0).length);
    cap.textContent = isNarrowed(view) ? fill('fig15TakeawayFiltered', { n: count(list.length), all: count(items.length), worse }) : fill('fig15Takeaway', { n: count(list.length), worse });
    const menusNarrow = isNarrowed({ ...view, q: '' });
    const shownWords = list.length === 0 ? (menusNarrow ? t('everyNoMatchMenus') : fill('everyNoMatch', { q: view.q }))
      : list.length === 1 ? t('everyShownOne') : fill('everyShown', { k: count(k), n: count(list.length) });
    say(announce ? `${announce} ${shownWords}` : shownWords, typing);
    announce = null;
    more.hidden = k >= list.length;
    writeAddress();
  };
  const update = (typing = false) => ready().then((items) => draw(items, typing), () => { say(t('searchFailed')); });
  // A change from the reader: the new view, checked; the first page again; its words said with the count.
  const change = (next, words = null, typing = false) => {
    view = cleanState(next, allowed);
    shown = PAGE_ROWS;
    announce = words;
    sync();
    update(typing);
  };

  // The controls, shown now that they work; the sort buttons in place of the heads' plain words.
  input.closest('.every__filter').hidden = false;
  menus.hidden = false;
  for (const b of sorts) {
    b.hidden = false;
    b.previousElementSibling.hidden = true;
  }
  input.value = view.q;
  sync();
  if (queryOf(view).length) update(false);
  else {
    writeAddress(); // drops a query the menus don't offer
    // "Show more", as the first draw would have left it: the build wrote the first page of every row.
    more.hidden = rows.rows.length >= Number(box.dataset.n);
  }

  input.addEventListener('focus', () => { ready().catch(() => {}); });
  input.addEventListener('input', () => change({ ...view, q: input.value }, null, true));
  for (const [name, el] of Object.entries(selects)) {
    el.addEventListener('change', () => {
      const value = el.value || null;
      // Said first, so a change that leaves the count as it was still reads as new: "State: Texas."
      const words = fill('everyPicked', { menu: el.labels[0].textContent, value: el.selectedOptions[0].textContent });
      change(name === 'm' ? withMeasure(view, value) : { ...view, [name]: value }, words);
    });
  }
  clear.addEventListener('click', () => {
    input.value = '';
    change(cleared(view), t('everyCleared'));
  });
  more.addEventListener('click', () => { shown += PAGE_ROWS; update(false); });
  for (const b of sorts) {
    b.addEventListener('click', () => {
      const next = sortedBy(view, b.dataset.sort);
      const col = MEASURE_COLS.includes(b.dataset.sort) ? fill('everyColOf', { col: b.textContent, measure: measureShort(view.m) }) : b.textContent;
      change(next, fill(next.dir === 'asc' ? 'everySortedUp' : 'everySortedDown', { col }));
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
