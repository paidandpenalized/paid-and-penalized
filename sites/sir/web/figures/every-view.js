// The every-hospital table's view state, shared by the build (its menus' options) and the page's script (filter, sort and
// the address's query): which measure's counts it shows, its filters, its sort and its text. Pure: no DOM, no clock.
//
// A state is { m, state, size, teach, type, pay, rating, sort, dir, q }; null (or '' for q) is "any". It reaches the address
// as ?m=&state=&size=&teach=&type=&pay=&rating=&sort=&dir=&q= (only what differs from the opening view), and comes back
// through readState, which keeps only allowed values: a value the menus don't offer is dropped, silently.
//
// The table opens alphabetically and never in a ranked order: a sort is the reader's click, and a row with no value in the
// sorted column (no ratio, no result) sits last in either direction, never above a number.
import { compareText } from '../../../../web/client/format.js';
import { normalize } from '../../../../web/client/search.js';
import { BED_BAND_EDGES, peerKey } from '../../../../engine/js/peers.js';
import { STATE_NAMES } from '../../../../engine/js/states.js';
import { CALLS, MEASURE_IDS } from '../constants.js';

// Names in the family's collation (numbers in names compare as numbers), ties by CCN.
export const byName = (a, b) => compareText(a.name, b.name) || (a.ccn < b.ccn ? -1 : 1);

// The measures CMS called worse than national, in CMS's order, and how many.
export const worseIds = (h) => MEASURE_IDS.filter((id) => h.m[id]?.call === 'worse');
export const worseCount = (h) => worseIds(h).length;

// A hospital's payment group, the rule its tag is drawn by (every.js): Maryland's own system; else the programs its
// infections reach (both, HACRP only, HVBP only); else none.
export const PAY_KEYS = Object.freeze(['both', 'hacrp', 'hvbp', 'md', 'none']);
export function payKey(h) {
  if (h.maryland) return 'md';
  if (h.inHacrp) return h.inHvbp ? 'both' : 'hacrp';
  return h.inHvbp ? 'hvbp' : 'none';
}

// The filters' values. Size and teaching are the hospital pages' peer groups (engine/js/peers.js); type is the file's kind.
export const SIZE_KEYS = Object.freeze(BED_BAND_EDGES.concat(null).map((_, i) => `b${i}`));
export const TEACH_KEYS = Object.freeze(['major', 'minor', 'none']);
export const TYPE_KEYS = Object.freeze(['acute', 'cah', 'va', 'dod']);
// CMS's rating on the picked measure: its call, or "none" for no ratio (no entry, or an entry CMS gave no ratio).
export const RATING_KEYS = Object.freeze([...CALLS, 'none']);

// The columns a reader can sort by: the hospital's name, its "worse than national" count and its payment group, and, with a
// measure picked, that measure's reported and predicted counts, its over prediction and CMS's rating.
export const MEASURE_COLS = Object.freeze(['obs', 'pred', 'over', 'call']);
export const SORTS = Object.freeze(['name', 'worse', 'pay', ...MEASURE_COLS]);
export const DIRS = Object.freeze(['asc', 'desc']);
// The text filter's longest kept query.
export const Q_MAX = 80;

const FILTERS = ['state', 'size', 'teach', 'type', 'pay', 'rating'];
// The query's keys, in the order the address writes them.
export const QUERY_KEYS = Object.freeze(['m', ...FILTERS, 'sort', 'dir', 'q']);

export const OPENING = Object.freeze({ m: null, state: null, size: null, teach: null, type: null, pay: null, rating: null, sort: 'name', dir: 'asc', q: '' });

// A measure entry's values: reported and predicted (CMS's counts, null when CMS has none), over prediction (reported minus
// predicted, this site's arithmetic, only where CMS gave a ratio) and CMS's rating key.
const hasRatio = (r) => Boolean(r) && r.sir !== null;
export const ratingKey = (r) => (hasRatio(r) ? r.call : 'none');
export function measureValues(r) {
  return {
    obs: r && r.obs !== null ? r.obs : null,
    pred: r && r.pred !== null ? r.pred : null,
    over: hasRatio(r) ? r.obs - r.pred : null,
    call: hasRatio(r) ? r.call : null,
  };
}

// A hospital as the table filters and sorts it: the words the text filter matches, its count, its payment group and its
// size and teaching groups, worked out once.
export const itemOf = (h) => ({
  h, worse: worseCount(h), pay: payKey(h), size: peerKey(h, 'size'), teach: peerKey(h, 'teach'),
  hay: normalize(`${h.name} ${h.city} ${h.state} ${STATE_NAMES[h.state] ?? ''} ${h.ccn}`).split(' '),
});

// The states the list has, as the state menu offers them: by name (a territory with no name in engine/js/states.js by its
// code, after them).
export const statesOf = (hospitals) => [...new Set(hospitals.map((h) => h.state))]
  .sort((a, b) => compareText(STATE_NAMES[a] ?? `~${a}`, STATE_NAMES[b] ?? `~${b}`));
// The menu values a list has, in the menu's order: only those some hospital takes, so no menu offers an empty group.
export const typesOf = (hospitals) => TYPE_KEYS.filter((k) => hospitals.some((h) => h.kind === k));
export const paysOf = (hospitals) => PAY_KEYS.filter((k) => hospitals.some((h) => payKey(h) === k));

// The state with every value checked: what isn't allowed becomes the opening value. A rating, and a sort on a measure's
// column, need a picked measure; a direction is kept with its sort (or with none, which is the name's).
export function cleanState(s, { states = [], types = TYPE_KEYS, pays = PAY_KEYS } = {}) {
  const pick = (v, allowed) => (typeof v === 'string' && allowed.includes(v) ? v : null);
  const m = pick(s.m, MEASURE_IDS);
  const sort = pick(s.sort, m ? SORTS : SORTS.filter((k) => !MEASURE_COLS.includes(k))) ?? 'name';
  // The direction goes with the sort it came with; a query with no sort is the name's (?dir=desc alone: names Z to A).
  const keepDir = s.sort == null || sort === s.sort;
  return {
    m,
    state: pick(s.state, states),
    size: pick(s.size, SIZE_KEYS),
    teach: pick(s.teach, TEACH_KEYS),
    type: pick(s.type, types),
    pay: pick(s.pay, pays),
    rating: m ? pick(s.rating, RATING_KEYS) : null,
    sort,
    dir: keepDir ? pick(s.dir, DIRS) ?? 'asc' : 'asc',
    q: typeof s.q === 'string' ? s.q.trim().slice(0, Q_MAX) : '',
  };
}

// The address's query (a string or URLSearchParams) as a state: each key's first value, checked by cleanState against
// allowed: { states, types, pays }, the menus' own options.
export function readState(query, allowed) {
  const params = query instanceof URLSearchParams ? query : new URLSearchParams(query);
  return cleanState(Object.fromEntries(QUERY_KEYS.map((k) => [k, params.get(k)])), allowed);
}

// A state as the query's [key, value] pairs: only what differs from the opening view, in QUERY_KEYS order.
export const queryOf = (s) => QUERY_KEYS.filter((k) => s[k] !== OPENING[k] && s[k] !== null && s[k] !== '').map((k) => [k, s[k]]);

// The state after the reader picks measure m (null: all six): with none, no rating filter and no sort on a measure's column.
export const withMeasure = (s, m) => (m ? { ...s, m } : { ...s, m: null, rating: null, ...(MEASURE_COLS.includes(s.sort) ? { sort: 'name', dir: 'asc' } : {}) });
// The state after "Clear filters": the opening view (every filter and the text cleared, name order) with the measure kept.
export const cleared = (s) => ({ ...OPENING, m: s.m });
// Whether any filter or text narrows the list.
export const isNarrowed = (s) => FILTERS.some((k) => s[k] !== null) || s.q !== '';
// A sort click on column key: the same column flips its direction; another starts ascending.
export const sortedBy = (s, key) => ({ ...s, sort: key, dir: s.sort === key && s.dir === 'asc' ? 'desc' : 'asc' });

// The items in the state's order: by name, or by the sorted column (rows with no value last, either way), ties by name.
const KEYS = {
  worse: (it) => it.worse,
  pay: (it) => PAY_KEYS.indexOf(it.pay),
};
export function sortItems(items, s) {
  const sign = s.dir === 'desc' ? -1 : 1;
  if (s.sort === 'name') return [...items].sort((a, b) => sign * byName(a.h, b.h));
  const valueOf = MEASURE_COLS.includes(s.sort)
    ? (it) => { const v = measureValues(it.h.m[s.m])[s.sort]; return s.sort === 'call' && v !== null ? CALLS.indexOf(v) : v; }
    : KEYS[s.sort];
  const keyed = items.map((it) => ({ it, v: valueOf(it) }));
  keyed.sort((a, b) => {
    if (a.v === null || b.v === null) return (a.v === null) - (b.v === null) || byName(a.it.h, b.it.h);
    return sign * (a.v - b.v) || byName(a.it.h, b.it.h);
  });
  return keyed.map((k) => k.it);
}

// The items the state's filters and text keep, in their given order. The text: every word a prefix of one of the hospital's
// words (its name, city, state, state's name, CCN).
export function filterItems(items, s) {
  const terms = s.q ? normalize(s.q).split(' ').filter(Boolean) : [];
  return items.filter(({ h, hay, pay, size, teach }) => (s.state === null || h.state === s.state)
    && (s.size === null || size === s.size)
    && (s.teach === null || teach === s.teach)
    && (s.type === null || h.kind === s.type)
    && (s.pay === null || pay === s.pay)
    && (s.rating === null || ratingKey(h.m[s.m]) === s.rating)
    && terms.every((w) => hay.some((x) => x.startsWith(w))));
}
