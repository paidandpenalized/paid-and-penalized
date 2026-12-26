// The parts every hospital page across the programs shares (hub/hospital/page.js, and outside.js for a hospital outside
// the penalty programs): the record card at the top (the hospital, the page's h1; where it is; what it is, from the
// hospital master; its CCN, on the family's form), the links to its pages in the programs, and the note on a hospital
// whose Medicare agreement has ended.
import { has } from '../../engine/js/has.js';
import { cmsNamed } from '../../pipeline/master.js';
import { fillCopy, formField, formTitle } from '../../web/render/components.js';
import { closedNoteMarkup } from '../../web/render/closed.js';
import { count, dotList, placeText, unbroken } from '../../web/render/format.js';
import { html } from '../../web/render/html.js';
import { ownershipFieldNote } from '../../web/ownership.js';
import { hospitalPathOf, programById, underConstruction } from '../../web/site.js';
import { arrow } from '../parts.js';
import { COPY } from './copy.js';

const fill = (key, values) => fillCopy(COPY, key, values);

const TEACH = { major: 'typeTeachMajor', minor: 'typeTeachMinor', none: 'typeTeachNone' };
// The kind's word, for a kind with one (typeKind.<kind>: not a short-term acute care hospital, nor one of unknown kind),
// else null.
const kindText = (kind) => (kind && has(COPY, `typeKind.${kind}`) ? fill(`typeKind.${kind}`) : null);

// A Medicare-dependent hospital has 100 or fewer beds, as 42 CFR 412.105(b) counts them (42 CFR 412.108(a)(1)(ii)): a
// method constant.
export const MDH_MAX_BEDS = 100;

// The teaching status in words with its year, the master's (its impact file's: hub/data.js impactFy), which can differ
// from the dollars' year beside it. A master record with a status and no year stops the build rather than leave it unnamed.
function teachText(h, master) {
  if (!TEACH[h.teach]) return null;
  if (!Number.isInteger(master?.impactFy)) throw new RangeError(`hub: ${h.ccn} has a teaching status but its master record names no impact-file year`);
  return fill('typeTeachYear', { teach: fill(TEACH[h.teach]), fy: String(master.impactFy) });
}

// Urban or rural: where the hospital is (the master's urban), and an urban one the impact file flags as reclassified
// rural (sec401) is paid as rural. Left out where the kind already says rural.
function areaText(master) {
  if (typeof master?.urban !== 'boolean' || master.kind === 'rural_emergency') return null;
  if (!master.urban) return fill('typeRural');
  return fill(master.sec401 ? 'typeUrbanPaidRural' : 'typeUrban');
}

// The Type field: what the master knows (its kind where that isn't acute care, teaching, beds, ownership, urban or rural,
// the last left out where the kind already says rural), or null when it knows none of it. An ownership the master calls Unknown says nothing, so it is left out.
function typeText(h, master) {
  const own = master?.own && master.own !== 'Unknown' ? master.own : null;
  const parts = [
    kindText(master?.kind),
    teachText(h, master),
    Number.isInteger(h.beds) && unbroken(fill(h.beds === 1 ? 'typeBed' : 'typeBeds', { beds: count(h.beds) })),
    own,
    areaText(master),
  ].filter(Boolean);
  return parts.length ? dotList(parts) : null;
}

// The note under the Type field of a Medicare-dependent hospital whose shown bed count, Provider of Services' certified
// beds, is over the status's limit: CMS counts beds another way for it (with the impact file's count where the master
// has one that differs). Null for any other hospital.
export function bedsNote(h, master) {
  if (!master?.types?.includes('MDH') || master.bedsSource !== 'pos' || !Number.isInteger(h.beds) || h.beds <= MDH_MAX_BEDS) return null;
  const cr = Number.isInteger(master.bedsCr) && master.bedsCr !== h.beds;
  return cr && Number.isInteger(master.impactFy)
    ? fill('bedsMdhNote', { limit: count(MDH_MAX_BEDS), fy: String(master.impactFy), beds: count(master.bedsCr) })
    : fill('bedsMdhNoteNoCr', { limit: count(MDH_MAX_BEDS) });
}

// The name a page shows: the master's, or, for a hospital no CMS file names (the master's stand-in name, pipeline/master.js
// cmsNamed), "Hospital <CCN>", the card noting that CMS's files give no name. The master keeps its stand-in.
export const shownName = (h) => (cmsNamed(h.name, h.ccn) ? h.name : fill('nameStandIn', { ccn: h.ccn }));

// The record card's first fields: the hospital (the page's h1), where it is and what it is. h: { ccn, name, city, state,
// teach, beds } (the hub hospital, or the same fields from the master); master: its master record, or null.
function recordSpecs(h, master) {
  const type = typeText(h, master);
  const notes = [bedsNote(h, master), ownershipFieldNote(master?.ownListed)].filter(Boolean);
  return [
    { label: fill('fieldHospital'), value: shownName(h), note: cmsNamed(h.name, h.ccn) ? null : fill('nameNotInCms'), as: 'h1', cls: 'hh__name', wide: true },
    { label: fill('fieldLocation'), value: placeText(h), wide: !type },
    type && { label: fill('fieldType'), value: type, note: notes.length ? html`${notes.map((n, i) => html`${i ? ' ' : ''}${n}`)}` : null, size: 'sm' },
  ].filter(Boolean);
}

export function recordCard(h, master, fy) {
  return html`<div class="form hh__card">
${formTitle(fill('recordTitle', { fy }), fill('recordCcn', { ccn: h.ccn }))}
${recordSpecs(h, master).map((spec, i) => formField({ no: i + 1, ...spec }))}
</div>`;
}

// ---------- the links and the closed note ----------

// The hospital's page in a program, or null when it has none there. Every hospital in the dollar file has a
// hospital-acquired conditions page (the dollar file has a row for each hospital in that program's file; its rows carry
// no inHacrp, so true), and one the Readmissions file lists (inHrrp) has a Readmissions page (sites/hrrp/). A hospital
// outside the dollar file (outside.js, whose rows carry inHacrp false) has no hospital-acquired conditions page.
export const pageOf = (h, id) => hospitalPathOf(id, h.ccn, { inHrrp: h.inHrrp, inHacrp: h.inHacrp ?? true });

// A program row's link: to the hospital's page there; else to the program's folder, which holds its placeholder page (a
// program with no page here: hub/coming.js) or is the program's own page (one with pages for other hospitals but not this
// one).
export function deepLink(h, id) {
  const program = programById(id);
  const { name, path } = program;
  const own = pageOf(h, id);
  if (own) return html`<a class="hh__deep" href="${own}">${fill('deepHospital', { name })}${arrow}</a>`;
  return underConstruction(program)
    ? html`<a class="hh__deep hh__deep--soon" href="${path}">${fill('deepNotBuilt', { name })}</a>`
    : html`<a class="hh__deep" href="${path}">${fill('deepProgram', { name })}${arrow}</a>`;
}

// The note on a hospital whose Medicare agreement CMS lists as ended by the year's end (web/render/closed.js; its master
// record's `inactive`), on its net (none for a hospital with no estimate): '' for any other. Its tail, on what the net
// likely was, is a span of its own: the what-if hides it under a scenario that moves the net, as it hides the likely range.
// kept: whether the site's totals count the hospital (false outside the dollar file: the note then doesn't say they do).
export function closed(h, master, fy, { kept = true } = {}) {
  const note = closedNoteMarkup({ ccn: h.ccn, inactive: master?.inactive ?? null, fy: Number(fy), dollars: h.est?.net ?? 0, kept }, 'hh__closed-tail');
  return note ? html`<p class="hh__closed">${note}</p>` : '';
}
