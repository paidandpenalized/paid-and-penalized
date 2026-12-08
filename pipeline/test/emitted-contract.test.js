// Every committed emitted file, for every site and year: it passes <site>.schema.json, and its methods_version
// has a heading in the methods log. A site's newest year carries the site's newest methods_version; older years
// keep the version they were published under (they change only through a logged correction). Each site's
// golden test checks that its current year equals a fresh build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { validate } from '../../engine/js/schema.js';
import { hasMethodsVersion, latestMethodsVersion, METHODS_LOG } from '../methods-log.js';
import { REPO_ROOT, loadSchemas, newestYearFolder, readJson, repoFiles } from '../files.js';

const EMITTED_DIR = REPO_ROOT + 'data/emitted/';
const schemas = loadSchemas();
const log = readFileSync(REPO_ROOT + METHODS_LOG, 'utf8');
// Emitted files live at <site>/fy<YYYY>/<name>.json, or <site>/cy<YYYY>/<name>.json for a site whose data are by calendar
// year; anything else under data/emitted/ fails the layout test.
// Files git would commit (tracked, plus fresh untracked emits); gitignored files such as .DS_Store are skipped.
const all = repoFiles('data/emitted/', { untracked: true }).map((p) => p.slice('data/emitted/'.length));
const files = all
  .map((p) => /^([a-z0-9-]+)\/(fy|cy)(\d{4})\/[^/]+\.json$/.exec(p))
  .filter(Boolean)
  .map(([path, site, kind, fy]) => ({ path, site, kind, fy: Number(fy), data: readJson(EMITTED_DIR + path) }));
const newestYear = {};
for (const { site, fy } of files) newestYear[site] = Math.max(newestYear[site] ?? 0, fy);

test('every file under data/emitted/ sits at <site>/fy<YYYY>/<name>.json or <site>/cy<YYYY>/<name>.json', () => {
  assert.deepEqual(all.filter((p) => !files.some((f) => f.path === p)), []);
});

test('there is emitted data to check', () => assert.ok(files.length > 0));

// newestYearFolder names the folder the newest files sit in, fy<YYYY> or cy<YYYY> (a calendar-year site).
test('each site\'s newest year folder holds its newest files', () => {
  for (const site of Object.keys(newestYear)) {
    const folder = newestYearFolder(`data/emitted/${site}`);
    assert.ok(files.some((f) => f.site === site && f.path.startsWith(`${site}/${folder}/`)), site);
    assert.equal(Number(folder.slice(2)), newestYear[site]);
  }
  assert.ok(Object.keys(newestYear).some((site) => newestYearFolder(`data/emitted/${site}`).startsWith('cy')), 'a calendar-year site is covered');
});

// A symlink (or submodule) under data/emitted/ would let readers see a file the change gate never checks.
test('every tracked path under data/emitted/ is a regular file, not a symlink or submodule', () => {
  const entries = execFileSync('git', ['ls-files', '-s', '-z', '--', 'data/emitted/'], { cwd: REPO_ROOT, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
    .map((record) => ({ mode: record.split(' ')[0], path: record.slice(record.indexOf('\t') + 1) }));
  assert.ok(entries.length > 0);
  assert.deepEqual(entries.filter(({ mode }) => mode !== '100644' && mode !== '100755'), []);
});

for (const { path, site, kind, fy, data } of files) {
  // A fy<YYYY> folder's file carries that fiscal year in its envelope `fy`; a cy<YYYY> folder's, that calendar year.
  test(`${path}: its fy field is its ${kind === 'cy' ? 'calendar' : 'fiscal'} year folder's`, () => assert.equal(data.fy, fy));
  test(`${path}: passes ${site}.schema.json`, () => {
    const schema = schemas[`${site}.schema.json`];
    assert.ok(schema, `no schemas/${site}.schema.json`);
    assert.deepEqual(validate(schema, data, { schemas }), []);
  });
  test(`${path}: methods_version has its ${site} heading in the methods log`, () => {
    assert.ok(hasMethodsVersion(log, site, data.methods_version));
  });
  if (fy === newestYear[site]) {
    test(`${path}: the newest ${site} year carries the newest methods_version`, () => {
      assert.equal(data.methods_version, latestMethodsVersion(log, site));
    });
  }
}
