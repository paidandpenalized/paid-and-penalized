// Part 6, "Every hospital": a filter box, a row of menus (a measure, then the filters) and a table of every hospital with a
// result, one row each: its name (a link to its page's infections section) and place, CMS's six ratings as a glyph, its
// "worse than national" count of the measures CMS rated, and its payment programs ("No payment effect" for one outside
// both). A picked measure adds its columns: reported, predicted, over prediction (this site's arithmetic) and CMS's rating,
// or CMS's reason when there is no ratio. No total across measures (CMS never adds one infection type to another), and no
// rank. The build writes the first page of rows, in name order, and the count of all (data-n); the menus and the sort
// buttons stay hidden until the page's script (client/every.js) shows them and draws the rest from the hospitals asset. The
// table is the figure's own; its CSV link downloads every row, whatever the menus say.
import { COPY as SHARED } from '../../../../web/copy.js';
import { STATE_NAMES } from '../../../../engine/js/states.js';
import { capitalize, count } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { MEASURE_IDS } from '../constants.js';
import { fill, t } from '../copy.js';
import { hospitalHref } from '../links.js';
import { callLong, callShort, countText, measureName, measureShort, overText, predText, programNames, sourceHospital } from '../words.js';
import { MEASURE_COLS, Q_MAX, RATING_KEYS, SIZE_KEYS, TEACH_KEYS, byName, measureValues, payKey, paysOf, statesOf, typesOf, worseCount } from './every-view.js';
import { bandWords, groupName } from './peers.js';

// How many rows the page shows before "Show more".
export const PAGE_ROWS = 25;
const DASH = '—';

// A hospital's ratings as the six-box glyph: one box per measure in CMS's order, its shape by CMS's call; its words (the
// glyph's accessible name) list each measure and its call.
const glyph = (h) => {
  const words = MEASURE_IDS.map((id) => fill('glyphItem', { measure: measureShort(id), call: h.m[id]?.sir === null || !h.m[id] ? t('noResult') : callShort(h.m[id].call).toLowerCase() })).join(', ');
  return html`<span class="glyph" role="img" aria-label="${words}">${MEASURE_IDS.map((id) => {
    const r = h.m[id];
    const cls = !r || r.sir === null ? 'none' : r.call ?? 'same';
    return html`<span class="glyph__b glyph__b--${cls}"></span>`;
  })}</span>`;
};

// The payment menu's words, by payKey: the programs a hospital's infections reach, else why none.
const PAY_WORDS = { both: 'everyPayBoth', hacrp: 'everyPayHacrp', hvbp: 'everyPayHvbp', md: 'everyMaryland', none: 'everyNoEffect' };
// A hospital's payment tag, by the same rule as the payment menu (payKey), so the two can't disagree.
const programsTag = (h) => {
  const key = payKey(h);
  return key === 'md' || key === 'none' ? html`<span class="tag tag--none">${t(PAY_WORDS[key])}</span>` : html`<span class="tag">${programNames(h).join(' · ')}</span>`;
};

const rated = (h) => MEASURE_IDS.filter((id) => h.m[id] && h.m[id].sir !== null).length;

// A picked measure's columns' words: their heads', and a phone's card's (data-l).
const COL_WORDS = { obs: 'everyColObs', pred: 'everyColPred', over: 'everyColOver', call: 'everyColCall' };
// A picked measure's four cells: reported, predicted, over prediction (only with a ratio) and CMS's rating, or CMS's reason
// for no ratio. A missing value is a dash, never a zero. data-value: the number a sort reads; data-l: the column's words,
// which a phone's card prints before the value, the first with the measure's name ("C. diff reported"), since a phone's
// card is read far from the menu.
function measureCells(r, m) {
  const v = measureValues(r);
  const label = (key) => (key === 'obs' ? fill('everyCardObs', { measure: measureShort(m) }) : t(COL_WORDS[key]));
  const num = (key, format) => html`<td class="num" data-col="${key}" data-l="${label(key)}" data-value="${v[key] === null ? '' : String(v[key])}">${v[key] === null ? DASH : format(v[key])}</td>`;
  const rating = !r ? t('noResult') : v.call === null ? r.reasonText : callShort(v.call);
  return html`${num('obs', countText)}${num('pred', predText)}${num('over', overText)}<td class="every__call" data-col="call" data-l="${label('call')}" data-call="${v.call ?? 'none'}">${rating}</td>`;
}

// A hospital's row; with m (a measure id), that measure's four cells after the glyph.
export function rowHtml(h, m = null) {
  const worse = worseCount(h);
  return html`<tr data-ccn="${h.ccn}"><th scope="row"><a href="${hospitalHref(h.ccn)}">${h.name}</a> <span class="every__place">${h.city}, ${h.state}</span></th><td>${glyph(h)}</td>${m ? measureCells(h.m[m], m) : ''}<td class="num" data-col="worse" data-l="${t('everyCardWorse')}" data-value="${String(worse)}">${fill('everyOf', { k: count(worse), n: count(rated(h)) })}</td><td>${programsTag(h)}</td></tr>`;
}

const key = () => html`<ul class="glyph__key" role="list"><li><b>${t('everyBoxes')}</b> ${MEASURE_IDS.map(measureShort).join(', ')}</li>${['worse', 'same', 'better', 'none'].map((c) => html`<li><span class="glyph__b glyph__b--${c}" aria-hidden="true"></span>${c === 'none' ? t('noResult') : callLong(c)}</li>`)}</ul>`;

// A column head the script can sort by: its words, and a button (hidden without the script) that sorts.
// The button holds the column's name (aria-sort on the head carries the state; CSS draws the arrow from it); without the
// script the head is plain text.
const sortable = (col, words) => html`<span class="every__h" data-sort-label>${words}</span><button type="button" class="every__sort" data-sort="${col}" aria-description="${t('everySortable')}" hidden>${words}</button>`;

// One menu: a visible label over a native select, its first option "any" (value ''). hidden: the rating menu, shown only
// with a measure picked.
const menu = (name, label, any, options, hidden = false) => html`<p class="every__field" data-every-field="${name}"${hidden ? html` hidden` : ''}><label for="every-${name}">${label}</label><select id="every-${name}" data-every-key="${name}"><option value="">${any}</option>${options.map(([value, words]) => html`<option value="${value}">${words}</option>`)}</select></p>`;

function menus(list) {
  return html`<div class="every__menus" role="group" aria-label="${t('everyMenus')}" data-every-menus hidden>
${menu('m', t('everyMeasure'), t('everyMeasureAll'), MEASURE_IDS.map((id) => [id, measureName(id)]))}
${menu('state', t('everyState'), t('everyStateAll'), statesOf(list).map((s) => [s, STATE_NAMES[s] ?? s]))}
${menu('size', t('everySize'), t('everyAll'), SIZE_KEYS.map((k) => [k, capitalize(fill('everyBeds', { band: bandWords(k) }))]))}
${menu('teach', t('everyTeach'), t('everyAll'), TEACH_KEYS.map((k) => [k, capitalize(groupName('teach', k))]))}
${menu('type', t('everyType'), t('everyAll'), typesOf(list).map((k) => [k, t(`everyType${capitalize(k)}`)]))}
${menu('pay', t('everyPay'), t('everyAll'), paysOf(list).map((k) => [k, t(PAY_WORDS[k])]))}
${menu('rating', t('everyRating'), t('everyAll'), RATING_KEYS.map((k) => [k, k === 'none' ? t('everyNoRatio') : callLong(k)]), true)}
<p class="every__field every__clear"><button type="button" class="btn" data-every-clear>${t('everyClear')}</button></p>
</div>`;
}

export function everyPart(view, { n, hospitalsUrl, csvUrl }) {
  const list = [...view.hospitals].sort(byName);
  const worse = list.filter((h) => worseCount(h) > 0).length;
  return html`<p class="part__intro">${t('everyIntro')}</p>
<div class="every" data-every data-n="${String(list.length)}"${hospitalsUrl ? html` data-src="${hospitalsUrl}"` : ''}>
<div class="every__filter omni" hidden><label class="omni__field" for="every-q"><span class="omni__label cap">${t('everyFilter')}<span class="vh"> ${t('everyFilterRest')}</span></span><input id="every-q" type="search" data-every-q autocomplete="off" spellcheck="false" maxlength="${String(Q_MAX)}" placeholder="${t('everyFilterPlaceholder')}"></label></div>
${menus(list)}
<figure class="fig" id="figure-${n}">
<figcaption class="fig__cap" id="figure-${n}-cap"><span class="fig__n">${SHARED.figure} ${String(n)}.</span> <span data-every-cap>${fill('fig15Takeaway', { n: count(list.length), worse: count(worse) })}</span></figcaption>
<div class="every__scroll" role="region" aria-labelledby="figure-${n}-cap" tabindex="0"><table aria-labelledby="figure-${n}-cap">
<thead><tr><th scope="col" aria-sort="ascending">${sortable('name', t('everyHospital'))}</th><th scope="col">${t('everyCalls')}</th>${MEASURE_COLS.map((col) => html`<th scope="col"${col === 'call' ? '' : html` class="num"`} data-every-mcol hidden>${sortable(col, t(COL_WORDS[col]))}</th>`)}<th scope="col" class="num">${sortable('worse', t('everyWorse'))}</th><th scope="col">${sortable('pay', t('everyPrograms'))}</th></tr></thead>
<tbody data-every-rows>${list.slice(0, PAGE_ROWS).map((h) => rowHtml(h))}</tbody>
</table></div>
<p class="every__status small muted" role="status" data-every-status>${fill('everyShown', { k: count(Math.min(PAGE_ROWS, list.length)), n: count(list.length) })}</p>
<p><button type="button" class="btn every__more" data-every-more hidden>${fill('everyMore', { n: count(PAGE_ROWS) })}</button></p>
<p class="small muted" data-every-mnote hidden>${t('everyOverNote')}</p>
${key()}
<p class="small muted">${t('everyPage')}</p>
<p class="source fig__source">${sourceHospital(view.meta)}</p>
</figure>
${csvUrl ? html`<p><a href="${csvUrl}" download>${t('close')}</a></p>` : ''}
</div>`;
}
