// The hospitals whose ownership this site corrects: the Methods sentence (web/ownership.js, web/copy.js ownershipNote)
// names every hospital the master overrides, and no other hospital's ownership differs from Care Compare's; their cost
// reports still say for-profit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO_ROOT, readJson } from '../../pipeline/files.js';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../../engine/js/csv.js';
import { OWNERSHIP_EXCEPTIONS, OWNERSHIP_NOTE } from '../ownership.js';

const CARE_COMPARE = 'data/pinned/hgi-2026-11/Hospital_General_Information_2.csv';
const CCNS = OWNERSHIP_EXCEPTIONS.hospitals.map((h) => h.ccn);
const master = new Map(readJson(`${REPO_ROOT}data/emitted/hospital/fy2027/hospital_master.json`).hospitals.map((h) => [h.ccn, h]));

test('only the named hospitals\' ownership differs from Care Compare\'s, and it is for-profit', () => {
  const rows = parseCsv(readFileSync(REPO_ROOT + CARE_COMPARE, 'utf8'));
  const differ = rows.filter((r) => master.has(r['Facility ID']) && master.get(r['Facility ID']).ownDetail !== r['Hospital Ownership']).map((r) => r['Facility ID']);
  assert.deepEqual(differ.sort(), [...CCNS].sort());
  for (const { ccn, name } of OWNERSHIP_EXCEPTIONS.hospitals) {
    assert.equal(master.get(ccn).own, 'For-profit', ccn);
    assert.ok(name.endsWith(` in ${master.get(ccn).city}`), `${ccn}: the sentence gives the master's city`);
    assert.ok(OWNERSHIP_NOTE.hospitals.includes(`${name} (${ccn})`), ccn);
  }
});

test('their cost reports name a for-profit corporation in every year after the sale', () => {
  for (let fy = Number(OWNERSHIP_EXCEPTIONS.year); fy <= 2025; fy++) {
    const { columns, hospitals } = readJson(`${REPO_ROOT}data/emitted/hcris/fy${fy}/hcris.json`);
    const control = new Map(hospitals.map((r) => [r[columns.indexOf('ccn')], r[columns.indexOf('control')]]));
    for (const ccn of CCNS) assert.equal(control.get(ccn), '4', `${ccn}, FY${fy}`);
  }
});
