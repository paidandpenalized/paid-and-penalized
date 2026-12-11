// The size budget: a page's brotli weight (its HTML plus each stylesheet and module script it loads, each once),
// every page type's budget, and the over-budget report, on a synthetic built site. The page types are page-types.js's
// (page-types.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { brotliCompressSync, constants } from 'node:zlib';
import { REPO_ROOT } from '../../pipeline/files.js';
import { withTemp, writeTree } from '../../pipeline/test/helpers.js';
import { PROGRAM_SITES } from '../ci/page-types.js';
import { BLOCKING_JS_BUDGET, BUDGETS, JSON_BUDGETS, JS_BUDGET, PROGRAM_BUDGETS, budgetOf, jsonKind, jsonOverBudget, measure, measureJson, overBudget, pageWeight } from '../ci/size-budget.js';

// Brotli's size of the text; quality 5 is the one the budget counts.
const br = (text, quality = 5) => brotliCompressSync(Buffer.from(text), { params: { [constants.BROTLI_PARAM_QUALITY]: quality } }).length;
// Text that brotli can't shrink much, so a size is easy to aim at.
const noise = (n) => randomBytes(n).toString('base64');

const page = (...refs) => `<!doctype html><html><head><title>t</title>${refs.join('')}</head><body><p>hello</p></body></html>`;
const css = (href) => `<link rel="stylesheet" href="${href}">`;
const js = (src) => `<script type="module" src="${src}"></script>`;

test('pageWeight: brotli of the HTML, each stylesheet and each script, a script shared or repeated counted once', () =>
  withTemp('size-', (dir) => {
    const site = noise(300);
    const a = noise(200);
    const shared = noise(150);
    const hospital = page(css('/assets/site.1.css'), js('/assets/a.1.js'), js('/assets/shared.1.js'), js('/assets/shared.1.js'));
    const other = page(css('/assets/site.1.css'), js('/assets/shared.1.js'));
    writeTree(dir, {
      'assets/site.1.css': site, 'assets/a.1.js': a, 'assets/shared.1.js': shared,
      'hacrp/hospital/990001/index.html': hospital, 'hacrp/hospital/990002/index.html': other,
    });
    assert.deepEqual(pageWeight(dir, 'hacrp/hospital/990001/index.html'), {
      html: br(hospital), css: br(site), js: br(a) + br(shared), blocking: 0, total: br(hospital) + br(site) + br(a) + br(shared),
    });
    // Each page counts its own references: the second page's one script is the shared file, once.
    assert.deepEqual(pageWeight(dir, 'hacrp/hospital/990002/index.html'), {
      html: br(other), css: br(site), js: br(shared), blocking: 0, total: br(other) + br(site) + br(shared),
    });
  }));

test('pageWeight: a script with a src counts, module or not; a data script, a font preload and a page link do not', () =>
  withTemp('size-', (dir) => {
    const classic = noise(120);
    writeTree(dir, { 'assets/classic.1.js': classic, 'classic/index.html': page('<script src="/assets/classic.1.js" defer></script>') });
    assert.equal(pageWeight(dir, 'classic/index.html').js, br(classic));
    assert.equal(pageWeight(dir, 'classic/index.html').blocking, 0, 'a deferred script does not hold the page');

    const text = '<link rel="preload" href="/assets/fonts/a.woff2" as="font"><link rel="icon" href="/favicon.svg">'
      + '<a href="/assets/other.1.js">x</a><script type="application/json" id="d">{"a":1}</script><script>var x = 1;</script>';
    const body = page(text);
    writeTree(dir, { 'index.html': body });
    assert.deepEqual(pageWeight(dir, 'index.html'), { html: br(body), css: 0, js: 0, blocking: 0, total: br(body) });
  }));

// A plain script (no module, defer or async) stops the page's parser until it has run, so it delays the first paint:
// its weight counts in the page's scripts and, on its own, against the much smaller blocking budget.
test('pageWeight: a script the parser waits for (no module, defer or async) also counts as blocking', () =>
  withTemp('size-', (dir) => {
    const early = noise(90);
    const late = noise(200);
    const tags = '<script src="/assets/early.1.js"></script><script type="module" src="/assets/late.1.js"></script>'
      + '<script async src="/assets/late.1.js"></script>';
    writeTree(dir, { 'assets/early.1.js': early, 'assets/late.1.js': late, 'index.html': page(tags) });
    const w = pageWeight(dir, 'index.html');
    assert.equal(w.blocking, br(early));
    assert.equal(w.js, br(early) + br(late));
  }));

test('overBudget: a page whose blocking scripts pass the blocking budget (1 KB) is reported', () =>
  withTemp('size-', (dir) => {
    assert.equal(BLOCKING_JS_BUDGET, 1024);
    const heavy = noise(2000);
    writeTree(dir, { 'assets/early.1.js': heavy, 'index.html': page('<script src="/assets/early.1.js"></script>') });
    assert.deepEqual(overBudget(measure(dir)), [{ path: '/', type: 'hub', program: null, part: 'blocking', bytes: br(heavy), budget: BLOCKING_JS_BUDGET }]);
    assert.deepEqual(overBudget(measure(dir), { blocking: 50000 }), []);
  }));

test('pageWeight: a referenced file that is not in dist throws, and so does a script that imports another file', () =>
  withTemp('size-', (dir) => {
    writeTree(dir, { 'index.html': page(css('/assets/gone.1.css')) });
    assert.throws(() => pageWeight(dir, 'index.html'), /gone\.1\.css/);

    writeTree(dir, {
      'a/index.html': page(js('/assets/split.1.js')),
      'assets/split.1.js': 'import{x as a}from"/assets/chunk.2.js";a();',
    });
    assert.throws(() => pageWeight(dir, 'a/index.html'), /split\.1\.js.*imports/);
    writeTree(dir, { 'b/index.html': page(js('/assets/rel.1.js')), 'assets/rel.1.js': 'const m=await import("./chunk.2.js");' });
    assert.throws(() => pageWeight(dir, 'b/index.html'), /rel\.1\.js.*imports/);
    // Words that only look like an import do not.
    writeTree(dir, { 'c/index.html': page(js('/assets/ok.1.js')), 'assets/ok.1.js': 'e.textContent="data from",f("import")' });
    assert.equal(pageWeight(dir, 'c/index.html').js, br('e.textContent="data from",f("import")'));
  }));

test('every page type has a budget; hub and policy start at 100 KB and scripts at 120 KB (ARCH-27)', () => {
  assert.deepEqual(Object.keys(BUDGETS).sort(), ['advisors', 'coming', 'hub', 'hubHospital', 'notFound', 'policy']);
  assert.equal(BUDGETS.advisors, BUDGETS.coming, 'the physician-advisor page is a placeholder, budgeted as one');
  assert.ok(BUDGETS.coming <= 100 * 1024, 'a placeholder is a hub page (ARCH-27)');
  assert.ok(BUDGETS.hubHospital <= 150 * 1024, 'a hospital page (ARCH-27)');
  assert.equal(BUDGETS.hub, 100 * 1024);
  assert.equal(BUDGETS.policy, 100 * 1024);
  assert.equal(JS_BUDGET, 120 * 1024);
  for (const b of Object.values(BUDGETS)) assert.ok(Number.isInteger(b) && b > 0);
});

test('program budgets: HACRP\'s are unchanged, and every program site has budgets', () => {
  const KB = 1024;
  assert.deepEqual(PROGRAM_BUDGETS.hacrp, { program: 330 * KB, hospital: 120 * KB, place: 150 * KB, methods: 100 * KB, dictionary: 50 * KB });
  for (const { id } of PROGRAM_SITES) assert.ok(PROGRAM_BUDGETS[id], id);
  // The work requirement has only a program page and Methods, set by the rule (heaviest + 15%, up to the next 10 KB)
  // from the pages of 2026-11-10; a raise is a recorded decision.
  assert.deepEqual(PROGRAM_BUDGETS['work-requirement'], { program: 150 * KB, methods: 50 * KB });
  // TEAM likewise, from the pages of 2026-11-19 (re-set once its calculator landed, and Methods once it was built in full).
  assert.deepEqual(PROGRAM_BUDGETS.team, { program: 110 * KB, methods: 40 * KB });
  for (const budgets of Object.values(PROGRAM_BUDGETS)) for (const b of Object.values(budgets)) assert.ok(Number.isInteger(b) && b > 0);
});

test('budgetOf: a family type by type, a program-keyed type by type and program; a missing program or budgets throws', () => {
  assert.equal(budgetOf({ type: 'hub', program: null }), BUDGETS.hub);
  assert.equal(budgetOf({ type: 'hospital', program: 'hacrp' }), PROGRAM_BUDGETS.hacrp.hospital);
  assert.equal(budgetOf({ type: 'methods', program: 'hrrp' }), PROGRAM_BUDGETS.hrrp.methods);
  for (const type of ['program', 'hospital', 'place', 'methods', 'dictionary']) assert.throws(() => budgetOf({ type, program: null }), /needs a program/, type);
  assert.throws(() => budgetOf({ type: 'hospital', program: 'nope' }), /no budgets for program "nope"/);
  assert.throws(() => budgetOf({ type: 'bogus', program: null }), /no budget for page type "bogus"/);
});

test('overBudget: lists the pages over their type\'s budget, and only those', () =>
  withTemp('size-', (dir) => {
    const big = page(`<!-- ${noise(3000)} -->`);
    const small = page();
    writeTree(dir, {
      'hacrp/hospital/990001/index.html': big,
      'hacrp/hospital/990002/index.html': small,
      'hacrp/state/ca/index.html': big,
      'index.html': small,
    });
    const budgets = { hub: 1000, policy: 1000, coming: 1000, advisors: 1000, notFound: 1000, hubHospital: 1000 };
    const hacrp = { program: 1000, hospital: 2000, place: 10000, methods: 1000, dictionary: 1000 };
    const over = overBudget(measure(dir), { budgets, programBudgets: { hacrp } });
    assert.deepEqual(over, [{ path: '/hacrp/hospital/990001/', type: 'hospital', program: 'hacrp', part: 'total', bytes: br(big), budget: 2000 }]);
    // Everything fits a generous budget.
    assert.deepEqual(overBudget(measure(dir), { budgets, programBudgets: { hacrp: { ...hacrp, hospital: 50000 } } }), []);
  }));

test('overBudget: a page whose scripts alone pass the script budget is reported, whatever its total', () =>
  withTemp('size-', (dir) => {
    const heavy = noise(4000);
    writeTree(dir, { 'assets/big.1.js': heavy, 'hacrp/index.html': page(js('/assets/big.1.js')) });
    const over = overBudget(measure(dir), { js: 1000 });
    assert.deepEqual(over, [{ path: '/hacrp/', type: 'program', program: 'hacrp', part: 'js', bytes: br(heavy), budget: 1000 }]);
  }));

test('measure: a page of no known type, or a build with no pages, throws', () =>
  withTemp('size-', (dir) => {
    assert.throws(() => measure(dir), /no pages/);
    writeTree(dir, { 'brand-new/index.html': page() });
    assert.throws(() => measure(dir), /new page type needs a budget/);
  }));

test('measure: one row per page, with its type and weight', () =>
  withTemp('size-', (dir) => {
    const p = page();
    writeTree(dir, { 'index.html': p, '404.html': p });
    const rows = measure(dir).sort((x, y) => x.path.localeCompare(y.path));
    assert.deepEqual(rows.map((r) => [r.path, r.type, r.program, r.total]), [['/', 'hub', null, br(p)], ['/404', 'notFound', null, br(p)]]);
    writeTree(dir, { 'hacrp/index.html': p });
    assert.equal(measure(dir).find((r) => r.path === '/hacrp/').program, 'hacrp');
  }));

test('CLI: exits 0 on a site within budget, and 1 naming each page over it', () =>
  withTemp('size-', (dir) => {
    const cli = (...args) => spawnSync('node', [join(REPO_ROOT, 'tools/ci/size-budget.js'), ...args], { encoding: 'utf8' });
    writeTree(dir, { 'index.html': page(), 'terms/index.html': page() });
    const ok = cli(dir);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /2 pages and 0 data files within budget/);

    // Past the policy pages' 100 KB, which random text can't be squeezed under.
    writeTree(dir, { 'terms/index.html': page(`<!-- ${noise(110 * 1024)} -->`) });
    const bad = cli(dir);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /OVER BUDGET \/terms\/ \(policy\): 1\d\d\.\d KB > 100\.0 KB/);

    // A build that isn't there, or holds a page of no type, is an error too, not a pass.
    assert.equal(cli(join(dir, 'missing')).status, 1);
    writeTree(dir, { 'brand-new/index.html': page() });
    const unknown = cli(dir);
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /new page type needs a budget/);
  }));

test('pageWeight: measured at brotli quality 5, the quality the budgets were set at', () =>
  withTemp('size-', (dir) => {
    // Repetitive words, which brotli compresses noticeably better at quality 11 than at 5.
    const text = page(`<p>${Array.from({ length: 3000 }, (_, i) => `w${(i * i) % 997}`).join(' ')}</p>`);
    assert.notEqual(br(text, 11), br(text), 'precondition: the two qualities differ on this text');
    writeTree(dir, { 'index.html': text });
    assert.equal(pageWeight(dir, 'index.html').html, br(text));
  }));

test('the work requirement\'s data files: each kind has a budget; a file is weighed at quality 5 against its kind\'s; a new kind throws', () =>
  withTemp('size-', (dir) => {
    assert.deepEqual(Object.keys(JSON_BUDGETS).sort(), ['team-calc', 'team-lookup', 'wr-base', 'wr-both', 'wr-hosp', 'wr-states', 'wr-strips']);
    assert.deepEqual(['wr-strips.0123abcd.json', 'wr-hosp-ca.0123abcd.json', 'wr-page.0123abcd.js', 'hub-hospitals.0123abcd.json', 'wr-states.json'].map(jsonKind), ['wr-strips', 'wr-hosp', null, null, null]);
    // TEAM's two data files, fetched on the reader's first move: each a kind with its budget; its page script is no data file.
    assert.deepEqual(['team-calc.0123abcd.json', 'team-lookup.89abcdef.json', 'team-page.0123abcd.js', 'team-new.0123abcd.json'].map(jsonKind), ['team-calc', 'team-lookup', null, 'team-new']);
    assert.deepEqual(measureJson(dir), [], 'a build with no assets folder has no data files');
    const small = JSON.stringify({ a: noise(1000) });
    const big = noise(45 * 1024);
    writeTree(dir, { 'assets/wr-states.0123abcd.json': small, 'assets/wr-both.89abcdef.json': big, 'assets/hub-hospitals.0123abcd.json': big, 'assets/wr-page.0123abcd.js': big });
    const rows = measureJson(dir);
    assert.deepEqual(rows, [{ file: 'wr-both.89abcdef.json', kind: 'wr-both', bytes: br(big) }, { file: 'wr-states.0123abcd.json', kind: 'wr-states', bytes: br(small) }]);
    assert.deepEqual(jsonOverBudget(rows).map((r) => [r.file, r.budget]), [['wr-both.89abcdef.json', JSON_BUDGETS['wr-both']]], 'random text past 40 KB is over wr-both\'s budget');
    writeTree(dir, { 'assets/team-calc.0123abcd.json': big });
    assert.deepEqual(jsonOverBudget(measureJson(dir)).map((r) => r.file), ['team-calc.0123abcd.json', 'wr-both.89abcdef.json'], 'random text past 30 KB is over team-calc\'s budget');
    writeTree(dir, { 'assets/wr-new.0123abcd.json': small });
    assert.throws(() => measureJson(dir), /a new kind needs one/);
  }));

test('CLI: a work-requirement data file over its budget fails the run', () =>
  withTemp('size-', (dir) => {
    const cli = (...args) => spawnSync('node', [join(REPO_ROOT, 'tools/ci/size-budget.js'), ...args], { encoding: 'utf8' });
    writeTree(dir, { 'index.html': page(), 'assets/wr-states.0123abcd.json': '{}' });
    const ok = cli(dir);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /1 pages and 1 data files within budget/);
    writeTree(dir, { 'assets/wr-states.0123abcd.json': noise(30 * 1024) });
    const bad = cli(dir);
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /OVER BUDGET wr-states\.0123abcd\.json \(data wr-states\): \d+\.\d KB > 20\.0 KB/);
  }));
