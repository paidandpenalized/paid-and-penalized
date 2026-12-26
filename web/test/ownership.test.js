// The hospitals whose owner type this site shows differently from Care Compare (data/curated/ownership.json): the file lists
// every one and no other, each still disagrees with Care Compare and agrees with its cost report, and the Methods sentence,
// the CSV and the hospital pages' note say what the file says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../../engine/js/csv.js';
import { REPO_ROOT, masterPath, newestYear, readJson } from '../../pipeline/files.js';
import { ownershipRows } from '../../pipeline/ownership.js';
import { OWNERSHIP_ANCHOR, OWNERSHIP_CSV_PATH, ownershipCsv, ownershipFieldNote, ownershipNote } from '../ownership.js';

const CARE_COMPARE = 'data/pinned/hgi-2026-11/Hospital_General_Information_2.csv';
const rows = ownershipRows();
const master = new Map(readJson(REPO_ROOT + masterPath(newestYear('data/emitted/hospital'))).hospitals.map((h) => [h.ccn, h]));
const classOf = (value) => ({ V: 'Nonprofit', G: 'Government', P: 'For-profit' })[value[0]];

test('the file lists exactly the hospitals whose ownership differs from Care Compare\'s, each once, by CCN', () => {
  const listed = new Map(parseCsv(readFileSync(REPO_ROOT + CARE_COMPARE, 'utf8')).map((r) => [r['Facility ID'], r['Hospital Ownership']]));
  const differ = [...listed].filter(([ccn, value]) => master.has(ccn) && master.get(ccn).ownDetail !== value).map(([ccn]) => ccn).sort();
  assert.deepEqual(rows.map((r) => r.ccn), differ);
  for (const r of rows) {
    const h = master.get(r.ccn);
    assert.deepEqual([r.name, r.state, r.ownership, classOf(r.ownership)], [h.name, h.state, h.ownDetail, h.own], r.ccn);
    assert.equal(r.listed, listed.get(r.ccn), r.ccn);
  }
});

test('each one\'s cost report gives the owner type shown, as the row cites it, and no later report says otherwise', () => {
  const years = Array.from({ length: newestYear('data/emitted/hcris') - 2010 }, (_, i) => 2011 + i);
  const control = new Map(years.map((fy) => {
    const { columns, hospitals } = readJson(`${REPO_ROOT}data/emitted/hcris/fy${fy}/hcris.json`);
    return [fy, new Map(hospitals.map((r) => [r[columns.indexOf('ccn')], r[columns.indexOf('control')]]))];
  }));
  // Worksheet S-2, Part I, line 21: 1 and 2 nonprofit, 3 to 6 for-profit, 7 to 13 government.
  const classOfCode = (code) => (Number(code) <= 2 ? 'Nonprofit' : Number(code) <= 6 ? 'For-profit' : 'Government');
  for (const r of rows) {
    const [, year, code] = r.sources.map((s) => /^CMS, hospital cost reports \(HCRIS\), fiscal year (\d{4}) .* = (\d+), /.exec(s)).find(Boolean) ?? [];
    assert.ok(year, `${r.ccn} cites a cost report`);
    assert.equal(control.get(Number(year)).get(r.ccn), code, r.ccn);
    assert.equal(classOfCode(code), classOf(r.ownership), r.ccn);
    for (const fy of years.filter((y) => y > Number(year))) assert.equal(control.get(fy).has(r.ccn), false, `${r.ccn}: a newer cost report, FY${fy}`);
  }
});

test('each one cites a CMS enrollment or ownership record that agrees with the owner type shown', () => {
  for (const r of rows) {
    const flag = r.sources.map((s) => /^CMS, Hospital Enrollments, .* PROPRIETARY NONPROFIT = ([PN])$/.exec(s)?.[1]).find(Boolean);
    const owner = r.sources.some((s) => /^CMS, Hospital All Owners, .* for profit, 100% /.test(s));
    assert.ok(flag || owner, `${r.ccn} cites one`);
    // The file knows for profit and not: a government's hospital is not.
    if (flag) assert.equal(flag === 'P', classOf(r.ownership) === 'For-profit', r.ccn);
    if (owner) assert.equal(classOf(r.ownership), 'For-profit', r.ccn);
  }
});

test('the sentence counts the file\'s hospitals and links the list, which has every row', () => {
  const note = String(ownershipNote(rows));
  assert.ok(note.includes(`except at ${rows.length} hospitals.`));
  assert.ok(note.includes(`<a href="${OWNERSHIP_CSV_PATH}" download>`));
  const csv = parseCsv(ownershipCsv(rows));
  assert.deepEqual(csv.map((r) => [r.ccn, r.care_compare_lists, r.this_site_uses, r.since]), rows.map((r) => [r.ccn, r.listed, r.ownership, r.since ?? '']));
  assert.ok(csv.every((r) => r.sources.includes('https://')));
});

test('the note under an owner type names Care Compare\'s and links the sentence; none without a difference', () => {
  assert.equal(ownershipFieldNote(undefined), null);
  assert.equal(String(ownershipFieldNote('Physician')), `Care Compare says physician-owned. <a href="/methods/#${OWNERSHIP_ANCHOR}">Why this differs</a>`);
  for (const listed of new Set(rows.map((r) => r.listed))) assert.match(String(ownershipFieldNote(listed)), /^Care Compare says (nonprofit|for-profit|government-owned|physician-owned)\. /);
  assert.throws(() => ownershipFieldNote('Tribal'), RangeError);
});
