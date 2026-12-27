// The hospitals whose owner type this site shows differently from CMS's Care Compare, in words: the Methods pages' sentence,
// with its count and its link to the list, the list itself (a CSV the hub writes) and the note under the owner type on such
// a hospital's page. rows: pipeline/ownership.js ownershipRows (data/curated/ownership.json).
import { toCsv } from '../engine/js/csv.js';
import { COPY } from './copy.js';
import { fillCopy, sentenceOf } from './render/components.js';
import { count } from './render/format.js';
import { html } from './render/html.js';
import { SITE } from './site.js';

export const OWNERSHIP_CSV_PATH = `${SITE.pages.methods}owner-types.csv`;
// The Methods sentence's id on the hub's Methods page, which a hospital page's note links to.
export const OWNERSHIP_ANCHOR = 'owner-type';

const sentence = sentenceOf((key, values) => fillCopy(COPY, key, values));

export const ownershipNote = (rows) => sentence('ownershipNote',
  { list: html`<a href="${OWNERSHIP_CSV_PATH}" download>${COPY.ownershipList}</a>` }, { n: count(rows.length) });

const COLUMNS = [
  ['ccn', (r) => r.ccn], ['name', (r) => r.name], ['state', (r) => r.state], ['care_compare_lists', (r) => r.listed],
  ['this_site_uses', (r) => r.ownership], ['since', (r) => r.since ?? ''], ['sources', (r) => r.sources.join(' | ')],
];
export const ownershipCsv = (rows) => toCsv(COLUMNS.map(([name]) => ({ name })), rows.map((r) => COLUMNS.map(([, get]) => get(r))));

// Care Compare's owner type in a word; a value with none stops the build.
function listedWord(listed) {
  if (listed === 'Physician') return COPY.ownershipPhysician;
  if (listed === 'Proprietary') return COPY.ownershipForprofit;
  if (listed.startsWith('Voluntary')) return COPY.ownershipNonprofit;
  if (listed.startsWith('Government')) return COPY.ownershipGovernment;
  throw new RangeError(`no word for Care Compare's ownership "${listed}"`);
}
// The note under a hospital's owner type (listed: its master record's ownListed, pipeline/master.js), or null for one whose
// type is Care Compare's.
export const ownershipFieldNote = (listed) => (listed
  ? html`${fillCopy(COPY, 'ownershipDiffers', { listed: listedWord(listed) })} <a href="${SITE.pages.methods}#${OWNERSHIP_ANCHOR}">${COPY.ownershipWhy}</a>`
  : null);
