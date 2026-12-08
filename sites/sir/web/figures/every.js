// Part 6, "Every hospital": a filter box and a table of every hospital with a result, one row each: its name (a link to its
// page's infections section) and place, CMS's six ratings as a glyph, its "worse than national" count of the measures CMS
// rated, and its payment programs ("No payment effect" for one outside both). No total across measures (CMS never adds
// one infection type to another). The build writes the first page of rows and the count of all (data-n); the page's
// script filters and sorts the rest from the hospitals asset. The table is the figure's own; its CSV link downloads every row.
import { compareText } from '../../../../web/client/format.js';
import { COPY as SHARED } from '../../../../web/copy.js';
import { count } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { MEASURE_IDS } from '../constants.js';
import { fill, t } from '../copy.js';
import { hospitalHref } from '../links.js';
import { callShort, measureShort } from '../words.js';

// How many rows the page shows before "Show more".
export const PAGE_ROWS = 25;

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

// A hospital's payment tag: the programs whose FY payments its infections reach, else why none.
const programsTag = (h) => {
  if (h.maryland) return html`<span class="tag tag--none">${t('everyMaryland')}</span>`;
  const names = [h.inHacrp ? 'HACRP' : null, h.inHvbp ? 'HVBP' : null].filter(Boolean);
  return names.length ? html`<span class="tag">${names.join(' · ')}</span>` : html`<span class="tag tag--none">${t('everyNoEffect')}</span>`;
};

// Names in the family's collation (numbers in names compare as numbers), ties by CCN; shared with the page's script.
export const byName = (a, b) => compareText(a.name, b.name) || (a.ccn < b.ccn ? -1 : 1);

const rated = (h) => MEASURE_IDS.filter((id) => h.m[id] && h.m[id].sir !== null).length;
export const worseCount = (h) => MEASURE_IDS.filter((id) => h.m[id]?.call === 'worse').length;

export const rowHtml = (h) => html`<tr data-ccn="${h.ccn}"><th scope="row"><a href="${hospitalHref(h.ccn)}">${h.name}</a> <span class="every__place">${h.city}, ${h.state}</span></th><td>${glyph(h)}</td><td class="num" data-value="${String(worseCount(h))}">${fill('everyOf', { k: count(worseCount(h)), n: count(rated(h)) })}</td><td>${programsTag(h)}</td></tr>`;

const key = () => html`<ul class="glyph__key" role="list"><li><b>${t('everyBoxes')}</b> ${MEASURE_IDS.map(measureShort).join(', ')}</li>${['worse', 'same', 'better', 'none'].map((c) => html`<li><span class="glyph__b glyph__b--${c}" aria-hidden="true"></span>${c === 'none' ? t('noResult') : t(`call${c === 'same' ? 'Same' : c === 'worse' ? 'Worse' : 'Better'}Long`)}</li>`)}</ul>`;

// A column head the script can sort by: its words, and a button (hidden without the script) that sorts.
// The button holds the column's name (aria-sort on the head carries the state; CSS draws the arrow from it); without the
// script the head is plain text.
const sortable = (key, words) => html`<span class="every__h" data-sort-label>${words}</span><button type="button" class="every__sort" data-sort="${key}" aria-description="${t('everySortable')}" hidden>${words}</button>`;

export function everyPart(view, { n, hospitalsUrl, csvUrl }) {
  const list = [...view.hospitals].sort(byName);
  const worse = list.filter((h) => worseCount(h) > 0).length;
  return html`<p class="part__intro">${t('everyIntro')}</p>
<div class="every" data-every data-n="${String(list.length)}"${hospitalsUrl ? html` data-src="${hospitalsUrl}"` : ''}>
<div class="every__filter omni" hidden><label class="omni__field" for="every-q"><span class="omni__label cap">${t('everyFilter')}<span class="vh"> ${t('everyFilterRest')}</span></span><input id="every-q" type="search" data-every-q autocomplete="off" spellcheck="false" placeholder="${t('everyFilterPlaceholder')}"></label></div>
<figure class="fig" id="figure-${n}">
<figcaption class="fig__cap" id="figure-${n}-cap"><span class="fig__n">${SHARED.figure} ${String(n)}.</span> <span data-every-cap>${fill('fig15Takeaway', { n: count(list.length), worse: count(worse) })}</span></figcaption>
<div class="every__scroll" role="region" aria-labelledby="figure-${n}-cap" tabindex="0"><table aria-labelledby="figure-${n}-cap">
<thead><tr><th scope="col" aria-sort="ascending">${sortable('name', t('everyHospital'))}</th><th scope="col">${t('everyCalls')}</th><th scope="col" class="num">${sortable('worse', t('everyWorse'))}</th><th scope="col">${t('everyPrograms')}</th></tr></thead>
<tbody data-every-rows>${list.slice(0, PAGE_ROWS).map(rowHtml)}</tbody>
</table></div>
<p class="every__status small muted" role="status" data-every-status>${fill('everyShown', { k: count(Math.min(PAGE_ROWS, list.length)), n: count(list.length) })}</p>
<p><button type="button" class="btn every__more" data-every-more hidden>${fill('everyMore', { n: count(PAGE_ROWS) })}</button></p>
${key()}
<p class="small muted">${t('everyPage')}</p>
<p class="source fig__source">${fill('srcHospital', { cy: String(view.meta.cy), date: view.meta.releasedText, baseline: String(view.meta.baseline) })}</p>
</figure>
${csvUrl ? html`<p><a href="${csvUrl}" download>${t('close')}</a></p>` : ''}
</div>`;
}
