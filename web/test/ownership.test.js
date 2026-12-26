// The one hospital whose ownership this site corrects: the Methods sentence (web/ownership.js, web/copy.js ownershipNote)
// names the hospital the master overrides, and no other hospital's ownership differs from Care Compare's; its cost
// reports still say for-profit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPO_ROOT, readJson } from '../../pipeline/files.js';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../../engine/js/csv.js';
import { OWNERSHIP_EXCEPTION } from '../ownership.js';

const CARE_COMPARE = 'data/pinned/hgi-2026-11/Hospital_General_Information_2.csv';
const master = new Map(readJson(`${REPO_ROOT}data/emitted/hospital/fy2027/hospital_master.json`).hospitals.map((h) => [h.ccn, h]));

test('only the named hospital\'s ownership differs from Care Compare\'s, and it is for-profit', () => {
  const rows = parseCsv(readFileSync(REPO_ROOT + CARE_COMPARE, 'utf8'));
  const differ = rows.filter((r) => master.has(r['Facility ID']) && master.get(r['Facility ID']).ownDetail !== r['Hospital Ownership']).map((r) => r['Facility ID']);
  assert.deepEqual(differ, [OWNERSHIP_EXCEPTION.ccn]);
  assert.equal(master.get(OWNERSHIP_EXCEPTION.ccn).own, 'For-profit');
});

test('its cost reports name a for-profit corporation in every year after the sale', () => {
  for (let fy = Number(OWNERSHIP_EXCEPTION.year); fy <= 2025; fy++) {
    const { columns, hospitals } = readJson(`${REPO_ROOT}data/emitted/hcris/fy${fy}/hcris.json`);
    const row = hospitals.find((r) => r[columns.indexOf('ccn')] === OWNERSHIP_EXCEPTION.ccn);
    assert.equal(row[columns.indexOf('control')], '4', `FY${fy}`);
  }
});
