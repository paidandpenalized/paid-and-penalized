import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE } from '../../web/site.js';
import { llmsTxt } from '../llms.js';

const DS = (id, over = {}) => ({
  id,
  released: true,
  name: `${id} program`,
  description: `What ${id} measures.`,
  path: `/${id}/`,
  methodsPath: `/${id}/methods/`,
  source: { title: `CMS ${id} file`, url: `https://data.cms.gov/${id}` },
  coverage: { label: 'FY 2027', iso: '2026-10-01/2027-09-30' },
  downloads: [{ path: `/data/${id}/fy2027/${id}.csv`, title: 'All hospitals (CSV)', note: 'one row per hospital' }],
  dataDir: `/data/${id}/fy2027/`,
  patterns: [],
  ...over,
});
const ctxOf = (datasets, dataFiles = []) => ({ datasets, dataFiles });

test('llmsTxt follows the llmstxt.org shape: H1, a > summary, sections of links, a How to cite line, the disclaimer', () => {
  const text = llmsTxt(ctxOf([DS('hrrp')]));
  assert.ok(text.startsWith('# Paid & Penalized\n\n> '));
  assert.match(text, /^## .+$/m);
  assert.ok(text.includes(`- [hrrp program](${SITE.origin}/hrrp/): What hrrp measures.`));
  assert.ok(text.includes(`How to cite: Paid & Penalized, Dalton Haslam, MD, MBA, ${SITE.origin}/, data HRRP FY 2027`));
  assert.match(text, /medical, legal or financial advice/i);
  assert.match(text, /Not affiliated with or endorsed by CMS/);
  assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'));
  assert.ok(!/\b(?:these|all) (?:three|four|five)\b/i.test(text), 'never counts the programs');
});

test('llmsTxt leaves out an unreleased site and its files, and lists a released site\'s data files', () => {
  const text = llmsTxt(ctxOf([DS('hrrp'), DS('hidden', { released: false })], ['/data/hrrp/fy2027/hrrp.csv', '/data/hidden/fy2027/hidden.csv']));
  assert.ok(text.includes('/data/hrrp/fy2027/hrrp.csv'));
  assert.ok(!text.includes('hidden'));
});

test('llmsTxt covers a data file by a documented pattern, and a file neither listed nor matched throws', () => {
  const pattern = { regex: /^\/data\/hrrp\/fy2027\/place-.+\.csv$/, text: '/data/hrrp/fy2027/place-<kind>-<key>.csv', note: 'one file per place' };
  const ds = DS('hrrp', { patterns: [pattern] });
  const text = llmsTxt(ctxOf([ds], ['/data/hrrp/fy2027/hrrp.csv', '/data/hrrp/fy2027/place-state-al.csv']));
  assert.ok(text.includes(pattern.text));
  assert.ok(!text.includes('place-state-al'));
  assert.throws(() => llmsTxt(ctxOf([ds], ['/data/hrrp/fy2027/stray.csv'])), /stray\.csv/);
});

test('llmsTxt with no datasets (a test build) still has the header, summary and the family\'s own pages', () => {
  const text = llmsTxt(ctxOf([]));
  assert.ok(text.startsWith('# Paid & Penalized\n\n> '));
  assert.ok(text.includes(`(${SITE.origin}/methods/)`));
});
