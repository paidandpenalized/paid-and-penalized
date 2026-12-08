// Page parts any site can use, in the site's own words: the decision pill, the as-of bar, the
// citation block, the printout table frame, CMS footnotes (one note, and the page's legend), and fillCopy, which
// fills the placeholders in a site's copy.
import { has } from '../../engine/js/has.js';
import { Safe, escapeHtml, html, raw } from './html.js';

const PLACEHOLDER = /\{(\w+)\}/g;

// Copy as a page sets it: a straight apostrophe becomes ’ (CMS’s, hospitals’), straight double quotes become
// “ and ”, and z-score takes a non-breaking hyphen. The copy files keep plain ASCII; only their words are typeset, never a value filled into them (CMS's text
// stays as CMS published it). Each copy string is typeset once and remembered: copy is a fixed set of strings, and
// fillCopy runs on every fill, in the build and in the browser.
const TYPESET = new Map();
export function typeset(text) {
  let out = TYPESET.get(text);
  if (out === undefined) {
    out = text
      .replace(/([\w})])'(?=[\w{])/g, '$1\u2019')
      .replace(/s'(?=[\s.,;:!?)]|$)/g, 's\u2019')
      .replace(/(^|[\s(\[{])"/g, '$1\u201c')
      .replace(/"/g, '\u201d')
      // "z-score" never splits at its hyphen: a non-breaking hyphen, the same glyph.
      .replace(/\bz-score/g, 'z\u2011score');
    TYPESET.set(text, out);
  }
  return out;
}

// fn remembering its last call: called again with arguments whose key (keyOf(...args), a list compared item by item,
// by identity) matches, it returns the last result. For a page part every page of a build fills alike (the same fiscal
// year, periods and source objects), which is then built once, not once per page.
export function lastCall(keyOf, fn) {
  let key = null;
  let value;
  return (...args) => {
    const next = keyOf(...args);
    if (!key || next.length !== key.length || next.some((k, i) => k !== key[i])) {
      value = fn(...args);
      key = next;
    }
    return value;
  };
}

// A copy object whose entries are plain strings (or { text, claim }, for a sentence that cites the claims register),
// typeset once (for copy read directly, not through fillCopy).
export const typesetCopy = (copy) => Object.freeze(Object.fromEntries(Object.entries(copy)
  .map(([k, v]) => [k, typeof v === 'string' ? typeset(v) : { ...v, text: typeset(v.text) }])));

// A copy entry's words: the string itself, or the text of a sentence that cites the claims register ({ text, claim }).
export const copyText = (entry) => (typeof entry === 'string' ? entry : entry.text);

// The copy key for a count: key's singular twin (key + "One") when n is 1, else key itself ("1 case", "2 cases").
export const oneKey = (key, n) => (n === 1 ? `${key}One` : key);

// copy[key] (a string, or { text, claim }), typeset, with each {placeholder} replaced. Values must be strings (format numbers
// first); a placeholder with no value, or a value with no placeholder, throws. plain: leave the text untypeset (a
// file that isn't page copy, such as the data dictionary's Markdown).
export function fillCopy(copy, key, values = {}, { plain = false } = {}) {
  if (!has(copy, key)) throw new RangeError(`no copy key "${key}"`);
  const source = copyText(copy[key]);
  const text = plain ? source : typeset(source);
  const used = new Set();
  const out = text.replace(PLACEHOLDER, (_, name) => {
    if (!has(values, name)) throw new RangeError(`copy "${key}": no value for {${name}}`);
    if (typeof values[name] !== 'string') throw new TypeError(`copy "${key}": {${name}} must be a formatted string`);
    used.add(name);
    return values[name];
  });
  const unused = Object.keys(values).filter((name) => !used.has(name));
  if (unused.length) throw new RangeError(`copy "${key}": unused value(s) ${unused.join(', ')}`);
  return out;
}

// A site's words in layers: fill, fillKeep and t over several copy tables, each key read from the first table that
// holds it (a page's own words over the words its scripts share over the site's). t fills a key with no placeholders,
// once per key.
export function copyOf(...tables) {
  const source = (key) => tables.find((table) => has(table, key)) ?? tables[0];
  const fill = (key, values) => fillCopy(source(key), key, values);
  const fillKeep = (key, values, keep) => fillCopyKeep(source(key), key, values, keep);
  const words = new Map();
  const t = (key) => {
    if (!words.has(key)) words.set(key, fill(key));
    return words.get(key);
  };
  return { fill, fillKeep, t };
}

// Markup text with text.slice(start, end) kept on one line, in a .nw span.
const nw = (text, start, end) => `${text.slice(0, start)}<span class="nw">${text.slice(start, end)}</span>${text.slice(end)}`;

// fillCopy as markup, with stretches kept on one line: each group in `keep` is a placeholder name, or a list of
// names whose values are kept together with the copy's words between them (a number pair: "0.3792 and 0.3799"),
// wrapped in a .nw span from the first value's start to the last value's end. Values and words are escaped.
export function fillCopyKeep(copy, key, values, keep) {
  const names = Object.keys(values);
  const mark = (name) => `\u0001${names.indexOf(name)}\u0002`;
  let text = escapeHtml(fillCopy(copy, key, Object.fromEntries(names.map((n) => {
    if (typeof values[n] !== 'string') throw new TypeError(`copy "${key}": {${n}} must be a formatted string`);
    return [n, mark(n)];
  }))));
  for (const group of keep) {
    const list = [group].flat();
    if (!list.every((n) => names.includes(n))) throw new RangeError(`copy "${key}": keep names an unknown placeholder`);
    const last = mark(list[list.length - 1]);
    const start = text.indexOf(mark(list[0]));
    const end = text.indexOf(last) + last.length;
    text = nw(text, start, end);
  }
  for (const n of names) text = text.split(mark(n)).join(escapeHtml(values[n]));
  return new Safe(text);
}

// A sentence with markup (a link, a box) where some of its placeholders stand. `parts` maps a placeholder's name to the
// markup that takes its place; `make` fills the sentence: it is called with { name: mark }, one private-use character
// ("\uE000", "\uE001", ... in the order of `parts`) for each name, to be given as that placeholder's value, and returns
// the text (a fillCopy, or any function that fills one). The marks are then swapped for the markup and the words round
// them are escaped. Private-use characters, because no sentence has one, where the control characters this once used
// ran into the tab and the newline from the tenth part on.
const FIRST_MARK = 0xe000;
export function fillAround(make, parts) {
  const names = Object.keys(parts);
  if (!names.length) return html`${make({})}`;
  const marks = Object.fromEntries(names.map((name, i) => [name, String.fromCharCode(FIRST_MARK + i)]));
  const MARKS = new RegExp(`([\\u${FIRST_MARK.toString(16)}-\\u${(FIRST_MARK + names.length - 1).toString(16)}])`);
  const markup = make(marks).split(MARKS).map((piece, i) => (i % 2 ? parts[names[piece.charCodeAt(0) - FIRST_MARK]] : piece));
  return html`${markup}`;
}

// A sentence of a site's words with markup in it (fill: a copy table's): parts maps a placeholder to the markup (a
// link) that stands there, values fills the plain ones.
export const sentenceOf = (fill) => (key, parts = {}, values = {}) => fillAround((marks) => fill(key, { ...values, ...marks }), parts);

// Text (escaped) with each signed dollar figure or percent ("−$2.3M", "+$110K", "−5%") kept on one line in a .nw span: a
// browser may break a line between a minus or plus and a dollar sign (both prefix characters to its line breaker), which
// leaves a sign alone at a line's end. each(piece) formats every piece of the text, inside a span or not (default: as is).
const SIGNED = /([−+](?:\$[\d,.]+[KMB]?|[\d,.]+%))/;
export const keepSigned = (text, each = (piece) => piece) =>
  html`${String(text).split(SIGNED).map((part, i) => (i % 2 ? html`<span class="nw">${each(part)}</span>` : part && each(part)))}`;

// text (escaped) with the first occurrence of each part kept on one line (a .nw span), e.g. a dataset id that would
// otherwise break at its hyphen. A part not in text throws.
export function keepWhole(text, parts) {
  let out = escapeHtml(text);
  for (const part of parts) {
    const at = out.indexOf(escapeHtml(part));
    if (at < 0) throw new RangeError(`keepWhole: "${part}" is not in the text`);
    out = nw(out, at, at + escapeHtml(part).length);
  }
  return new Safe(out);
}

// A word on a mark; the word carries the meaning, the ink repeats it. kind: 'pen' (a penalty), 'rew' (a reward),
// 'na' (hatched) or null (neutral).
export const pillClass = (kind) => (kind ? `pill pill--${kind}` : 'pill');
export const pill = ({ kind = null, label }) => html`<span class="${pillClass(kind)}">${label}</span>`;

// The as-of bar: what the data are and when they are from, one fact each, as a term and its value
// (items: [{ label, value }], text or Safe). grid: the facts as a grid of small labels over their values (pages.css
// .asof--grid), for a page that closes on several sources.
export const asofBar = ({ label, items, grid = false }) => html`<aside class="asof${grid ? ' asof--grid' : ''}" aria-label="${label}">
<dl class="asof__list">${items.map((item) => html`<div><dt>${item.label}</dt><dd>${item.value}</dd></div>`)}</dl>
</aside>`;

// Contents and sections (pages.css .doc, a Methods page's body): a numbered contents column under its heading
// (contents), each entry a link to its section, beside the sections, each ruled apart under its h2.
// sections: [{ id, heading, body }] (heading text or Safe, body Safe).
const docSection = ({ id, heading, body }) => html`<section class="doc__sec" id="${id}" aria-labelledby="${id}-h">
<h2 class="doc__h" id="${id}-h">${heading}</h2>
${body}
</section>`;
export const docSections = ({ contents, sections }) => html`<div class="doc">
<nav class="doc__toc" aria-labelledby="toc-h">
<p class="doc__toc-h cap" id="toc-h">${contents}</p>
<ol>${sections.map((s, i) => html`<li><a href="#${s.id}"><span class="doc__toc-n">${String(i + 1)}</span>${s.heading}</a></li>`)}</ol>
</nav>
<div class="doc__main">
${sections.map(docSection)}
</div>
</div>`;

// The citation block: the text to cite, selectable without JavaScript, and a Copy button the script (web/client/cite.js)
// shows. The button's words and the two status messages are the site's; the script reads the messages from data-copied
// and data-failed. A page holding this block lists the script (assets.js.cite) in its scripts.
export const citation = ({ heading, text, button, copied, failed }) => html`<section class="block cite" aria-labelledby="cite-h" data-copied="${copied}" data-failed="${failed}">
<h2 id="cite-h" class="h-sm">${heading}</h2>
<p class="cite__text" data-cite-text>${text}</p>
<p class="cite__row"><button type="button" class="fig__btn" data-cite-copy hidden>${button}</button> <span class="small" data-cite-status aria-live="polite"></span></p>
</section>`;

// The share control: the link and a sentence to share with it, readable and selectable without JavaScript (a disclosure);
// web/client/share.js adds the copy buttons and, where the device has one, its own share sheet. No third-party script.
// The words are the site's (heading, the three buttons, note, and the two status messages the script reads from data-copied
// and data-failed). A page holding it lists the script (assets.js.share) in its scripts.
export const shareBlock = ({ heading, sentence, url, copyLink, copyText, native, note, copied, failed }) => html`<details class="share" data-share data-copied="${copied}" data-failed="${failed}">
<summary class="share__summary">${heading}</summary>
<div class="share__body">
<p class="share__text" data-share-text>${sentence} <span class="share__url" data-share-url>${url}</span></p>
<p class="share__row"><button type="button" class="fig__btn" data-share-copy="link" hidden>${copyLink}</button> <button type="button" class="fig__btn" data-share-copy="text" hidden>${copyText}</button> <button type="button" class="fig__btn" data-share-native hidden>${native}</button> <span class="small" data-share-status role="status"></span></p>
<p class="small muted">${note}</p>
</div>
</details>`;

// The estimate tag every modeled dollar figure carries (an outlined tag), linking (href) to how the estimate is made;
// label: its accessible name, text: its word.
export const estTag = ({ href, label, text }) => html`<a class="est-tag" href="${href}" aria-label="${label}">${text}</a>`;

// One term of a worksheet's sum (value over its label, in a .ws line) and the operator between terms. cls: more classes
// on the term.
export const wsTerm = (value, label, cls = '') => html`<span class="ws__term${cls ? ` ${cls}` : ''}"><span class="ws__v">${value}</span><span class="ws__k">${label}</span></span>`;
export const wsOp = (x) => html`<span class="ws__op">${x}</span>`;

// A paragraph of the site's words: the copy key, filled with values where it has placeholders (fill, t: a copy table's).
export const paraOf = (fill, t) => (key, values) => html`<p>${values ? fill(key, values) : t(key)}</p>`;

// A table in the printout frame, which scrolls sideways inside its box on a narrow screen (components.css). fit: the
// frame (its rules) ends with a table narrower than the page, not at the page's edge.
export const printout = (table, { fit = false } = {}) => html`<div class="${fit ? 'printout printout--fit' : 'printout'}"><div class="printout__scroll">${table}</div></div>`;

// One CMS footnote beside a value: lead ("CMS footnote 5:") and CMS's text.
export const footnoteNote = ({ lead, text }) => html`<p><span class="fn">${lead}</span> ${text}</p>`;

// Every footnote ({ code, text }) in lists, once, in the order it first appears; '' when there are none.
export function footnoteLegend({ heading, lists }) {
  const seen = new Map();
  for (const f of lists.flat()) if (!seen.has(f.code)) seen.set(f.code, f.text);
  if (!seen.size) return '';
  return html`<section class="block" aria-labelledby="fn-h">
<h2 id="fn-h" class="h-sm">${heading}</h2>
<dl class="fnlist">${[...seen].map(([code, text]) => html`<div><dt>${code}</dt><dd>${text}</dd></div>`)}</dl>
</section>`;
}

// A boxed form field, Thirty Day Readmissions' signature device: a numbered label (no: its number or letter, or
// null), the value (text or Safe; `as` sets its element, e.g. 'h1' for a record's name) and an optional note under
// it. Fields sit in a .form grid, whose red rules box them. size: 'big' or 'sm' for the value, or 'text' for a sentence
// in the body face; wide: the full row.
// fieldCls: classes on the field's box (a page's layout hook).
export function formField({ no = null, label, value, note = null, size = null, wide = false, as = 'p', cls = '', id = null, fieldCls = '' }) {
  const valueClass = `field__value${size ? ` field__value--${size}` : ''}${cls ? ` ${cls}` : ''}`;
  const tag = /^(p|h1|div)$/.test(as) ? as : 'p';
  const shown = html`${raw(`<${tag} class="${escapeHtml(valueClass)}"${id ? ` id="${escapeHtml(id)}"` : ''}>`)}${value}${raw(`</${tag}>`)}`;
  return html`<div class="field${wide ? ' field--wide' : ''}${fieldCls ? ` ${fieldCls}` : ''}">
<p class="field__label">${no === null ? '' : html`<span class="field__no">${String(no)}</span>`}${label}</p>
${shown}
${note && html`<div class="field__note">${note}</div>`}</div>`;
}

// The record's title bar across the top of a .form: two runs of words, left and right (null: the left alone).
export const formTitle = (left, right = null) => html`<p class="form__title"><span>${left}</span>${right === null ? '' : html`<span>${right}</span>`}</p>`;

// A program or place page's numbered record card (its At a glance): the title bar, then each field, numbered from 1, a
// note under its value. card: { left, right, fields: [{ label, value, note, estimated }] }; tag: the markup an estimated
// field's value carries after it (a site's estimate tag; '' for a site with no estimates).
export const recordCard = (card, { tag = '' } = {}) => html`<div class="form prog__summary">
${formTitle(card.left, card.right)}
${card.fields.map((f, i) => html`${formField({ no: i + 1, label: f.label, value: f.estimated ? html`${f.value}${tag}` : f.value, note: f.note })}
`)}</div>`;

// A rubber stamp (Thirty Day Readmissions): the decision in the display face, rotated and grain-masked. ink: the
// neutral variant (no cut, no score, not subject); otherwise it is in the penalty ink.
export const stamp = ({ label, ink = false }) => html`<p class="stamp${ink ? ' stamp--ink' : ''}">${label}</p>`;
