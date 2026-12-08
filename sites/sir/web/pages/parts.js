// The infections pages' shared parts: the family shell's fields (the site's stylesheet, the Infections tab and the
// numbered section menu: the program page's Parts, then Methods), a Part's frame, a step's frame (its numeral, heading
// and words beside its figure, stacked on a phone), a subsection's frame (a slab subhead and words beside a figure) and
// the At-a-glance record card.
import { COPY as SHARED } from '../../../../web/copy.js';
import { formField, formTitle, lastCall } from '../../../../web/render/components.js';
import { html } from '../../../../web/render/html.js';
import { searchForm } from '../../../../web/render/shell.js';
import { fill, t } from '../copy.js';
import { METHODS_PATH, PROGRAM_PATH } from '../links.js';

// The program page's Parts the section menu links to, by id, in page order; then Methods.
export const SECTIONS = Object.freeze(['counts', 'change', 'states', 'peers', 'money', 'every']);
const key = (id) => `nav${id[0].toUpperCase()}${id.slice(1)}`;
export const labelOf = (id, cy) => (id === 'change' ? fill(key(id), { cy: String(cy) }) : t(key(id)));

// The bar's search box (the family's combobox over the site's hospitals asset, client/search.js).
export const barSearch = (src) => searchForm({ id: 'omni', src, label: t('searchLabel'), find: t('searchFind'), findRest: t('searchFindRest'), placeholder: t('searchPlaceholder') });

const shellParts = lastCall(({ current, searchUrl, cy }) => [current, searchUrl, cy], ({ current, searchUrl, cy }) => ({
  sheets: ['sir'],
  program: 'infections',
  sections: [
    ...SECTIONS.map((id) => ({ id, label: labelOf(id, cy), href: `${PROGRAM_PATH}#${id}` })),
    { id: 'methods', label: SHARED.methods, href: METHODS_PATH },
  ],
  current,
  search: searchUrl ? barSearch(searchUrl) : '',
}));
// The family shell's fields for an infections page (layout.js page()). current: the section to mark, or null; cy: the
// data year Part 2's label names.
export const shellOf = ({ current = null, searchUrl = null, cy }) => shellParts({ current, searchUrl, cy });

// A Part: its tag, heading and lede, then its blocks.
export const part = ({ id, n, cy, intro = '', body }) => html`<section class="part" id="${id}" aria-labelledby="${id}-h">
<div class="part__head">
<p class="part__tag">${fill('partTag', { n: String(n) })}</p>
<h2 class="part__title" id="${id}-h">${id === 'money' ? t('titleMoney') : labelOf(id, cy)}</h2>
</div>
${intro && html`<p class="part__intro">${intro}</p>
`}${body}
</section>`;

// A step of Part 1: its numeral, heading and words beside its figure (stacked on a phone). below: a block that runs the
// page's width under both (the worksheet).
export const step = ({ n, id, heading, text, fig = '', below = '' }) => html`<section class="hstep" id="${id}" aria-labelledby="${id}-h">
<div class="hstep__text">
<p class="hstep__n" aria-hidden="true">${String(n)}</p>
<p class="vh">${fill('stepLabel', { n: String(n) })}</p>
<h3 class="hstep__title" id="${id}-h">${heading}</h3>
${text}
</div>
${fig && html`<div class="hstep__fig">
${fig}
</div>
`}${below && html`<div class="hstep__below">
${below}
</div>
`}</section>`;

// A subsection of Parts 2 to 5: a slab subhead and words, beside its figure, on the step's grid.
export const sub = ({ id, heading, text, fig = '', below = '' }) => html`<section class="hstep hstep--sub" id="${id}" aria-labelledby="${id}-h">
<div class="hstep__text">
<h3 class="hsub__title" id="${id}-h">${heading}</h3>
${text}
</div>
${fig && html`<div class="hstep__fig">
${fig}
</div>
`}${below && html`<div class="hstep__below">
${below}
</div>
`}</section>`;

// The At-a-glance record card: the title bar, then each numbered field (a note under its value; tag: a small tag after it).
// card: { left, right, fields: [{ label, value, note, tag }] }.
export const recordCard = (card) => html`<div class="form prog__summary">
${formTitle(card.left, card.right)}
${card.fields.map((f, i) => html`${formField({ no: i + 1, label: f.label, value: f.value, note: f.note })}
`)}</div>`;
