import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REPO_ROOT, filesUnder, readJson, readManifest, repoFiles } from '../files.js';
import { COPY_FILE, buildAssets, hash8, stripClaims, stylesheet, withoutClaims } from '../site/assets.js';
import { build as esbuild } from 'esbuild';
import { HUB } from '../../hub/pages.js';
import { loadHub } from '../../hub/data.js';
import { EXAMPLE_CCN } from '../../hub/model.js';
import { HRRP, generateHrrp } from '../../sites/hrrp/web/generate.js';
import { loadHrrp } from '../../sites/hrrp/web/data.js';
import { hospitalPath as hrrpHospitalPath } from '../../sites/hrrp/web/links.js';
import { loadMedicaid } from '../../sites/work-requirement/web/data.js';
import { WR, generateWr } from '../../sites/work-requirement/web/generate.js';
import { loadSir } from '../../sites/sir/web/data.js';
import { SIR, generateSir } from '../../sites/sir/web/generate.js';
import { TEAM, generateTeam } from '../../sites/team/web/generate.js';
import { METHODS_PATH as WR_METHODS, PROGRAM_PATH as WR_PROGRAM } from '../../sites/work-requirement/web/links.js';
import { checkLinks } from '../../tools/ci/link-check.js';
import { sliceBuild } from '../../sites/hacrp/test/fixtures.js';
import { loadHacrp } from '../../sites/hacrp/web/data.js';
import { CLASSIC_ENTRIES, SHARED_ENTRIES, SITES, build, buildContext, distStats, mergeEntries, siteStyles, summaryLine } from '../site/build.js';
import { buildEnv, createContext, robotsFor, siteDates } from '../site/context.js';
import { headersFile, headersFor, parseHeaders } from '../site/headers.js';
import { addressOf, fileFor, filesAt, lookup } from '../site/address.js';
import { REDIRECTS, redirectsFile } from '../site/redirects.js';
import { htmlPages, tags } from '../site/html.js';
import { pageProgram, pageType } from '../../tools/ci/page-types.js';
import { SHARE_CARDS, cardFile, shareCardOf } from '../../web/share-card.js';
import { SITE } from '../../web/site.js';
import { get, testAssets, withServer, withTemp as inTemp, writeTree } from './helpers.js';

const FONTS = ['alfa-slab-one-400', 'ibm-plex-mono-400', 'ibm-plex-mono-700', 'libre-franklin-400',
  'libre-franklin-600', 'libre-franklin-700'];
const withTemp = (fn) => inTemp('pp-site-', fn);

test('build writes hashed CSS holding the tokens and the dark copy, the six fonts, their licenses and the favicon', () =>
  withTemp(async (dir) => {
    const out = join(dir, 'dist');
    assert.deepEqual(await build({ outDir: out, env: 'preview', sites: [] }), { pages: 0, env: 'preview' });
    const css = readdirSync(join(out, 'assets')).filter((f) => f.endsWith('.css'));
    assert.equal(css.length, 1);
    assert.match(css[0], /^site\.[0-9a-f]{8}\.css$/);
    const text = readFileSync(join(out, 'assets', css[0]), 'utf8');
    assert.equal(css[0], `site.${hash8(text)}.css`);
    assert.match(text, /--pen:/);
    assert.match(text, /:root:not\(\[data-theme="?light"?\]\)/);
    assert.match(text, /:root\[data-theme="?dark"?\]\{[^}]*--pen:/);
    const fonts = readdirSync(join(out, 'assets', 'fonts'));
    for (const f of FONTS) assert.ok(fonts.includes(`${f}.woff2`), f);
    assert.equal(fonts.filter((f) => f.startsWith('OFL-')).length, 3);
    assert.ok(existsSync(join(out, 'favicon.svg')));
  }));

test('siteStyles: each site\'s own sheet by its id, then the page-only sheets it names; one name twice fails', () => {
  const hub = { id: 'hub', styles: ['a.css'], sheets: { 'hub-home': ['b.css'] } };
  assert.deepEqual(siteStyles([{ id: 'x', styles: [] }, hub]), { hub: ['a.css'], 'hub-home': ['b.css'] });
  assert.deepEqual(siteStyles(SITES)['hub-home'], ['hub/home/styles.css'], 'the home page\'s sheet');
  assert.throws(() => siteStyles([hub, { id: 'hub-home', styles: ['c.css'] }]), /"hub-home" is defined twice/);
});

test('two sites (or a site and the shared shell script) naming one JS entry fail the build', () =>
  withTemp(async (dir) => {
    assert.deepEqual(mergeEntries({ shell: 'a.js' }, { x: 'b.js' }, {}), { shell: 'a.js', x: 'b.js' });
    assert.throws(() => mergeEntries({ shell: 'a.js' }, { shell: 'b.js' }), /"shell" is defined twice/);
    assert.throws(() => mergeEntries({ shell: 'a.js' }, { x: 'b.js' }, { x: 'c.js' }), /"x" is defined twice/);
    const clash = { id: 'clash', entries: { shell: 'web/client/shell.js' }, generate: () => {} };
    await assert.rejects(build({ outDir: join(dir, 'dist'), sites: [clash] }), /"shell" is defined twice/);
  }));

test('buildAssets bundles each JS entry as minified ESM under a content hash and returns the public paths', () =>
  withTemp(async (dir) => {
    const entry = join(dir, 'entry.js');
    writeFileSync(entry, 'export const greeting = (name) => `hello, ${name}`;\n');
    const out = join(dir, 'dist');
    const assets = await buildAssets({ outDir: out, entries: { demo: entry } });
    assert.match(assets.css, /^\/assets\/site\.[0-9a-f]{8}\.css$/);
    assert.match(assets.js.demo, /^\/assets\/demo\.[0-9a-f]{8}\.js$/);
    const js = readFileSync(join(out, assets.js.demo), 'utf8');
    assert.equal(assets.js.demo, `/assets/demo.${hash8(js)}.js`);
    assert.match(js, /export\s*\{/);
    assert.deepEqual((await buildAssets({ outDir: out, entries: {} })).js, {});
    await assert.rejects(buildAssets({ outDir: out, entries: { '../x': entry } }), /entry name/);
  }));

// A classic entry (the head's theme script) runs as a plain script: one self-contained function call, so nothing it
// bundles becomes a global name, and no import or export, which a classic script can't parse.
test('buildAssets bundles a classic entry as one function call with no import, export or top-level name; an unknown name throws', () =>
  withTemp(async (dir) => {
    const helper = join(dir, 'helper.js');
    writeFileSync(helper, 'export const mark = (root, v) => { root.dataset.zz = v; };\nexport const unused = 1;\n');
    const entry = join(dir, 'early.js');
    writeFileSync(entry, "import { mark } from './helper.js';\nconst value = 'zz';\nmark(document.documentElement, value);\n");
    const out = join(dir, 'dist');
    const { js } = await buildAssets({ outDir: out, entries: { early: entry, demo: helper }, classic: ['early'] });
    assert.match(js.early, /^\/assets\/early\.[0-9a-f]{8}\.js$/);
    const text = readFileSync(join(out, js.early), 'utf8').trim();
    assert.match(text, /^\(\(\)=>\{[\s\S]*\}\)\(\);$/, 'one arrow function, called');
    assert.doesNotMatch(text, /\b(import|export)\b/);
    assert.match(readFileSync(join(out, js.demo), 'utf8'), /export\s*\{/, 'the other entries stay modules');
    await assert.rejects(buildAssets({ outDir: out, entries: { demo: helper }, classic: ['nope'] }), /classic entry "nope"/);
  }));

test('the build\'s one classic entry is the head\'s theme script', () => {
  assert.deepEqual(CLASSIC_ENTRIES, ['theme']);
  assert.equal(SHARED_ENTRIES.theme, 'web/client/theme.js');
});

test('buildAssets writes each named sheet (siteStyles) as its own minified CSS under a content hash, outside the shared bundle', () =>
  withTemp(async (dir) => {
    const own = join(dir, 'own.css');
    const more = join(dir, 'more.css');
    writeFileSync(own, '.zz-own {\n  margin: 1px;\n}\n');
    writeFileSync(more, '.zz-more { margin: 2px; }\n');
    const out = join(dir, 'dist');
    const assets = await buildAssets({ outDir: out, siteStyles: { demo: [own, more] } });
    assert.deepEqual(Object.keys(assets.sheets), ['demo']);
    assert.match(assets.sheets.demo, /^\/assets\/demo\.[0-9a-f]{8}\.css$/);
    const text = readFileSync(join(out, assets.sheets.demo), 'utf8');
    assert.equal(assets.sheets.demo, `/assets/demo.${hash8(text)}.css`);
    // Its files in order, minified; none of the shared bundle (the tokens, their dark copy and print block) in it.
    assert.equal(text.trim(), '.zz-own{margin:1px}.zz-more{margin:2px}');
    assert.doesNotMatch(readFileSync(join(out, assets.css), 'utf8'), /zz-own|zz-more/);
    assert.deepEqual((await buildAssets({ outDir: out })).sheets, {});
    // The shared bundle is site.<hash>.css, so no sheet takes that name; nor a name that isn't a plain file name.
    for (const name of ['site', '../x', 'Hub', '']) {
      await assert.rejects(buildAssets({ outDir: out, siteStyles: { [name]: [own] } }), /stylesheet name/, name);
    }
  }));

test('each site\'s styles are a stylesheet of its own, named by its id; the shared bundle holds no site\'s, and a site with none has none', () =>
  withTemp(async (dir) => {
    const own = join(dir, 'own.css');
    const other = join(dir, 'other.css');
    writeFileSync(own, '.zz-own { margin: 1px; }\n');
    writeFileSync(other, '.zz-other { margin: 2px; }\n');
    const seen = [];
    const sites = [
      { id: 'plain', styles: [other], generate: (ctx) => { seen.push(ctx.assets); } },
      { id: 'mine', styles: [own], generate: () => {} },
      { id: 'bare', generate: () => {} },
    ];
    const out = join(dir, 'dist');
    await build({ outDir: out, sites });
    const [{ css, sheets }] = seen;
    const text = (path) => readFileSync(join(out, path), 'utf8');
    assert.deepEqual(Object.keys(sheets), ['plain', 'mine']);
    assert.match(sheets.mine, /^\/assets\/mine\.[0-9a-f]{8}\.css$/);
    assert.doesNotMatch(text(css), /zz-own|zz-other/);
    assert.equal(text(sheets.mine).trim(), '.zz-own{margin:1px}');
    assert.equal(text(sheets.plain).trim(), '.zz-other{margin:2px}');
    assert.equal(readdirSync(join(out, 'assets')).filter((f) => f.endsWith('.css')).length, 3);
  }));

// The bundles target ES2020 (assets.js), and esbuild lowers syntax but never adds a missing built-in, so a newer
// built-in in browser code would throw in an older browser that runs the rest. Each name here is newer than ES2020.
const NEWER_BUILT_INS = [
  ['Object.hasOwn', /\bObject\.hasOwn\b/], ['String#replaceAll', /\.replaceAll\(/], ['Array/String#at', /\.at\(/],
  ['structuredClone', /\bstructuredClone\b/], ['Array#findLast', /\.findLast(Index)?\(/],
  ['Array#toSorted and kin', /\.(toSorted|toReversed|toSpliced)\(/], ['Object.groupBy', /\bObject\.groupBy\b/],
];

test('no browser bundle calls a built-in newer than the ES2020 target', () =>
  withTemp(async (dir) => {
    const out = join(dir, 'dist');
    const entries = mergeEntries(SHARED_ENTRIES, ...SITES.map((s) => s.entries ?? {}));
    const { js } = await buildAssets({ outDir: out, entries });
    assert.ok(Object.keys(js).length >= 5);
    for (const [name, path] of Object.entries(js)) {
      const text = readFileSync(join(out, path), 'utf8');
      for (const [builtIn, re] of NEWER_BUILT_INS) assert.doesNotMatch(text, re, `${name}: ${builtIn}`);
    }
  }));

// The copy gate's claim ids stay in the source: every copy file a bundle reads reaches it as words only. Each entry is
// bundled as the build bundles it; every input the metafile lists that the copy filter matches must have gone through
// the plugin and come out with no claim, and a bundle that imports a copy file still reads its words.
test('every bundle reads its copy files without their claims, and still reads their words', async () => {
  const entries = mergeEntries(SHARED_ENTRIES, ...SITES.map((s) => s.entries ?? {}));
  const loaded = new Map();
  let copies = 0;
  for (const [name, path] of Object.entries(entries)) {
    const result = await esbuild({
      entryPoints: [join(REPO_ROOT, path)], bundle: true, format: 'esm', minify: true, target: 'es2020', write: false, logLevel: 'silent', metafile: true,
      absWorkingDir: REPO_ROOT, plugins: [stripClaims((p, contents) => loaded.set(p, contents))],
    });
    for (const input of Object.keys(result.metafile.inputs).filter((i) => COPY_FILE.test(i) && !i.includes('node_modules'))) {
      copies += 1;
      const contents = loaded.get(join(REPO_ROOT, input));
      assert.ok(contents !== undefined, `${name}: ${input} went through the claim strip`);
      assert.ok(!/\bclaim:/.test(contents), `${name}: ${input} keeps a claim`);
    }
  }
  assert.ok(copies > 0, 'the bundles read copy files');
  // A bundle that imports a copy file reads the same words as the source.
  await withTemp(async (dir) => {
    const entry = join(dir, 'entry.js');
    writeFileSync(entry, `import { fill, t } from ${JSON.stringify(join(REPO_ROOT, 'sites/team/web/calc-copy.js'))};\nexport const words = [t('srcMine'), fill('calcPickCount', { n: '7' })];\n`);
    const out = await esbuild({ entryPoints: [entry], bundle: true, format: 'esm', write: false, logLevel: 'silent', plugins: [stripClaims()] });
    const { words } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
    assert.deepEqual(words, ['your number', '7 TEAM hospitals match.']);
    assert.ok(!/\bclaim:/.test(out.outputFiles[0].text));
  });
});

test('a bundle takes copy entries\' claims out, in every form a copy file writes them, and stops on any other', () => {
  const source = "a: { text: 'x', claim: null },\n  b: { text: 'y', claim: 'TEAM-01' },\n  c: {\n    text: 'z',\n    claim: ['TEAM-01', 'TEAM-02'],\n  },";
  assert.equal(withoutClaims(source), "a: { text: 'x' },\n  b: { text: 'y' },\n  c: {\n    text: 'z',\n  },");
  assert.throws(() => withoutClaims("a: { text: 'x', claim: CLAIM }"), RangeError);
  // Only a property key is a claim: the word in a sentence stays; a claim that is the first key, or in double quotes, goes.
  assert.equal(withoutClaims("a: { text: 'File a claim: within the month', claim: null },"), "a: { text: 'File a claim: within the month' },");
  assert.equal(withoutClaims('a: "The claim: words",'), 'a: "The claim: words",');
  assert.equal(withoutClaims("a: { claim: 'TEAM-01', text: 'x' },"), "a: { text: 'x' },");
  assert.equal(withoutClaims('a: { claim: "TEAM-01", text: "x" }, b: { text: "y", claim: ["TEAM-01", "TEAM-02"] },'), 'a: { text: "x" }, b: { text: "y" },');
  assert.throws(() => withoutClaims('a: { claim: TEAM, text: "x" }'), RangeError, 'a first-key claim it can\'t read');
});

test('build runs the sites in order with one context: assets, env, and what earlier sites emitted', () =>
  withTemp(async (dir) => {
    const seen = [];
    const sites = [
      { id: 'first', generate: async (ctx) => {
        seen.push(['first', ctx.assets.css, ctx.env]);
        ctx.emit({ path: '/a/', robots: null, text: 'a' });
        ctx.emit({ path: '/b.html', robots: 'noindex', text: 'b' });
      } },
      { id: 'second', generate: async (ctx) => {
        seen.push(['second', [...ctx.indexable]]);
        ctx.emit({ path: '/robots.txt', text: 'r' });
      } },
    ];
    const out = join(dir, 'dist');
    assert.deepEqual(await build({ outDir: out, env: 'preview', sites }), { pages: 2, env: 'preview' });
    assert.equal(seen[0][0], 'first');
    assert.match(seen[0][1], /^\/assets\/site\./);
    assert.equal(seen[0][2], 'preview');
    assert.deepEqual(seen[1], ['second', ['/a/']]);
    assert.equal(readFileSync(join(out, 'a', 'index.html'), 'utf8'), 'a');
    assert.equal(readFileSync(join(out, 'robots.txt'), 'utf8'), 'r');
  }));

test('build writes the hub\'s asset once and hands every site the shell\'s facts, with hubUrl naming that file', () =>
  withTemp(async (dir) => {
    const seen = [];
    const sites = ['first', 'second'].map((id) => ({ id, generate: (ctx) => { seen.push(ctx.assets.shell); } }));
    const out = join(dir, 'dist');
    await build({ outDir: out, sites });
    const files = readdirSync(join(out, 'assets')).filter((f) => f.startsWith('hub-hospitals.'));
    assert.equal(files.length, 1);
    assert.match(files[0], /^hub-hospitals\.[0-9a-f]{8}\.json$/);
    const text = readFileSync(join(out, 'assets', files[0]), 'utf8');
    assert.equal(files[0], `hub-hospitals.${hash8(text)}.json`);
    // Computed once: every site gets the same facts, and the asset behind hubUrl is the one the facts describe.
    assert.equal(seen.length, 2);
    assert.equal(seen[0], seen[1]);
    const shell = seen[0];
    assert.equal(shell.hubUrl, `/assets/${files[0]}`);
    // The family search's own index, beside it, named by its content too.
    const search = readdirSync(join(out, 'assets')).filter((f) => f.startsWith('hub-search.'));
    assert.equal(search.length, 1);
    assert.equal(shell.searchUrl, `/assets/${search[0]}`);
    assert.equal(search[0], `hub-search.${hash8(readFileSync(join(out, 'assets', search[0]), 'utf8'))}.json`);
    const asset = JSON.parse(text);
    assert.equal(shell.fy, asset.fy);
    assert.equal(shell.hospitals, asset.rows.filter((row) => row[asset.cols.indexOf('status')] === 'e').length);
    assert.match(shell.changed, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(Object.keys(shell.programs).sort(), ['hacrp', 'hrrp', 'hvbp', 'infections', 'team', 'work-requirement']); // a set: the key order carries no meaning
    assert.ok(Number.isInteger(shell.programs.infections.count) && shell.programs.infections.count > 0 && /^\d{4}$/.test(shell.programs.infections.values.cy), 'infections: the hospitals with a result and the file\'s year');
    assert.ok(Number.isInteger(shell.programs.team.count) && shell.programs.team.count > 0, 'TEAM: the hospitals on CMS\'s list');
    assert.ok(shell.programs.hrrp.dollars < 0 && shell.programs.hrrp.cutN > 0);
    assert.ok(shell.programs.hacrp.dollars < 0 && shell.programs.hacrp.cutN > 0);
    assert.ok(shell.programs.hvbp.moved > 0 && Number.isInteger(shell.programs.hvbp.net));
    const { scenario } = shell.programs['work-requirement'];
    assert.ok(Number.isInteger(scenario.year) && scenario.lost.low > 0 && scenario.lost.low < scenario.lost.middle && scenario.lost.middle < scenario.lost.high);
    // The test helper's invented facts have the build's shape, so a page rendered in a test meets the same fields.
    const shape = (facts) => ({ ...Object.fromEntries(Object.keys(facts).map((k) => [k, typeof facts[k]])),
      programs: Object.fromEntries(Object.entries(facts.programs).map(([id, figures]) => [id, Object.keys(figures)])) });
    assert.deepEqual(shape(testAssets().shell), shape(shell));
  }));

test('a build with no sites still writes the hub\'s asset, once', () =>
  withTemp(async (dir) => {
    const out = join(dir, 'dist');
    await build({ outDir: out, sites: [] });
    assert.equal(readdirSync(join(out, 'assets')).filter((f) => f.startsWith('hub-hospitals.')).length, 1);
  }));

test('createContext puts the shell\'s facts on ctx.assets.shell without changing the assets it was given', () => {
  const assets = testAssets();
  const { shell } = assets;
  const other = { ...shell, fy: 2099 };
  assert.equal(createContext({ outDir: '/x', env: undefined, assets }).assets.shell, shell, 'the assets\' own shell stays');
  const ctx = createContext({ outDir: '/x', env: undefined, assets, shell: other });
  assert.equal(ctx.assets.shell, other);
  assert.equal(assets.shell, shell, 'the caller\'s object is not edited');
  assert.equal(ctx.assets.css, assets.css);
});

test('buildContext, the build\'s own path to a context, writes the hub\'s asset and passes the shell through createContext, leaving the assets it was given untouched', () =>
  withTemp(async (dir) => {
    const assets = Object.freeze({ css: '/assets/site.test.css', js: Object.freeze({ shell: '/assets/shell.test.js' }) });
    const ctx = buildContext({ outDir: dir, env: 'preview', assets });
    assert.notEqual(ctx.assets, assets);
    assert.equal(assets.shell, undefined, 'the caller\'s object is not edited');
    assert.equal(ctx.assets.css, assets.css);
    assert.equal(ctx.assets.js, assets.js);
    assert.equal(ctx.env, 'preview');
    const { hubUrl, searchUrl, ...facts } = ctx.assets.shell;
    assert.match(hubUrl, /^\/assets\/hub-hospitals\.[0-9a-f]{8}\.json$/);
    assert.ok(existsSync(join(dir, hubUrl)), 'the asset the facts name is written');
    assert.match(searchUrl, /^\/assets\/hub-search\.[0-9a-f]{8}\.json$/);
    assert.ok(existsSync(join(dir, searchUrl)), 'the search\'s index is written');
    assert.deepEqual(Object.keys(facts), ['fy', 'hospitals', 'changed', 'programs']);
  }));

test('build: the summary line names the file count, the size and the pages', () =>
  withTemp(async (dir) => {
    const out = join(dir, 'dist');
    await build({ outDir: out, env: 'preview', sites: [] });
    const { files, bytes } = distStats(out);
    assert.equal(files, readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length);
    assert.ok(files > 0 && bytes > 0);
    const line = summaryLine({ pages: 7, env: 'preview', files: 13123, bytes: 1288490188 });
    assert.ok(line.includes('7 pages') && line.includes('13,123 files') && line.includes('1.2 GB') && line.includes('env preview'), 'pages, files, size and env');
    assert.ok(summaryLine({ pages: 1, env: undefined, files: 2, bytes: 3 }).includes('env unset'));
    assert.ok(summaryLine({ pages: 12415, env: 'preview', files: 13106, bytes: 3 }).startsWith('dist/: 12,415 pages, 13,106 files'), 'the pages counted as the files are');
  }));

test('the hub runs last: its sitemap lists the indexable pages every other site emitted', () => {
  assert.equal(SITES.at(-1), HUB);
  assert.equal(SITES.filter((s) => s === HUB).length, 1);
});

test('emit refuses a path outside the site; asset writes a content-hashed file', () =>
  withTemp(async (dir) => {
    const ctx = createContext({ outDir: dir, env: undefined, assets: testAssets() });
    for (const path of ['a/', '/../x/', '/a/../../x/', '/A/', '/a b/', '//x/']) assert.throws(() => ctx.emit({ path, text: '' }), RangeError, path);
    // Capitals only in a file that is not a page; a repeat is refused whatever its case.
    for (const path of ['/Page.html', '/a/Index.html']) assert.throws(() => ctx.emit({ path, text: '' }), RangeError, path);
    ctx.emit({ path: '/data/x/DATA-DICTIONARY.md', text: 'd' });
    assert.throws(() => ctx.emit({ path: '/data/x/data-dictionary.md', text: 'e' }), /already written/);
    assert.throws(() => ctx.emit({ path: '/data/x/DATA-DICTIONARY.md', text: 'e' }), /already written/);
    ctx.emit({ path: '/p/', text: 'p' });
    assert.throws(() => ctx.emit({ path: '/p/index.html', text: 'q' }), /already written/);
    assert.equal(readFileSync(join(dir, 'data/x/DATA-DICTIONARY.md'), 'utf8'), 'd');
    const url = ctx.asset('demo', 'json', '[1]');
    assert.equal(url, `/assets/demo.${hash8('[1]')}.json`);
    assert.equal(readFileSync(join(dir, url), 'utf8'), '[1]');
  }));

test('siteDates takes a site\'s two dates from what its generate returned; none, or a date that is not YYYY-MM-DD on the calendar, throws naming the site', () => {
  const ok = { cmsReleased: '2026-08-13', changed: '2026-10-22' };
  assert.deepEqual(siteDates('hacrp', { updated: ok }), ok);
  for (const none of [undefined, null, {}]) assert.throws(() => siteDates('hacrp', none), (err) => err instanceof RangeError && /"hacrp" gave the build no dates/.test(err.message), JSON.stringify(none));
  for (const bad of [undefined, null, '', '2026-02-30', '10/22/2026', '2026-8-13', '2026-10-22T00:00:00Z']) {
    assert.throws(() => siteDates('hacrp', { updated: { ...ok, cmsReleased: bad } }), (err) => err instanceof RangeError && /"hacrp".*cmsReleased/.test(err.message), `cmsReleased ${bad}`);
    assert.throws(() => siteDates('hacrp', { updated: { ...ok, changed: bad } }), (err) => err instanceof RangeError && /"hacrp".*changed/.test(err.message), `changed ${bad}`);
  }
  assert.throws(() => siteDates('hacrp', { updated: { cmsReleased: '2026-02-30', changed: '2026-10-22' } }), /2026-02-30/);
});

// A site that runs without writing anything, and (when asked) returns its dates.
const quietSite = (id, { dates = false } = {}) => ({ id, generate: () => (dates ? { updated: { cmsReleased: '2026-08-13', changed: '2026-10-22' } } : undefined) });

test('a program site that returns no dates stops the build; the hub alone, or every program site with its dates, builds; another site owes none', () =>
  withTemp(async (dir) => {
    await assert.rejects(build({ outDir: join(dir, 'a'), sites: [quietSite('hacrp'), HUB] }), /"hacrp" gave the build no dates/);
    assert.ok((await build({ outDir: join(dir, 'b'), sites: [HUB] })).pages > 0);
    assert.ok((await build({ outDir: join(dir, 'c'), sites: [quietSite('hacrp', { dates: true }), quietSite('faux'), HUB] })).pages > 0);
  }));

// The newest built_at date among the emitted files the numbers come from: the files loadHacrp lists (builtFiles; the
// history is null in a build without one), each read again from disk.
const newestBuilt = ({ builtFiles }) => builtFiles.filter(([, file]) => file)
  .map(([path]) => readJson(REPO_ROOT + path).built_at.slice(0, 10)).sort().at(-1);

// HACRP released on its first four hospitals (every page type, in well under a second) with the hub: built once, in
// production, for the tests that read a whole build.
const DATA = loadHacrp();
// The hub's example hospital too: the home page's example card links to its page.
const SLICE = { ...DATA, hospitals: [...DATA.hospitals.slice(0, 4), DATA.hospitals.find((h) => h.ccn === EXAMPLE_CCN)] };
// Readmissions' pages link the hub's and HACRP's page for their hospital, which the slice builds for its own hospitals only,
// so its Readmissions pages are the slice's too.
const SLICE_CCNS = new Set(SLICE.hospitals.map((h) => h.ccn));
const HRRP_DATA = loadHrrp();
const HRRP_SLICE = { ...HRRP, generate: (ctx) => generateHrrp(ctx, { data: { ...HRRP_DATA, hospitals: HRRP_DATA.hospitals.filter((h) => SLICE_CCNS.has(h.id)) }, log: () => {} }) };
// The work-requirement site's two pages are built whole: every page's tabs link its folder. Its states step links a
// hospital's hub page only where one exists, so it is told the slice's.
// TEAM's two pages are built whole too (every page's tabs link its folder); it links no hospital page yet. So are the
// infections site's (the tabs, the footer and the hub's card link its folder). Its page links a hospital's hub page for the
// hospitals it names, which the slice does not build (the link check below sets those aside, and only those).
const builtSlice = sliceBuild(SLICE, [HRRP_SLICE, { ...WR, generate: (ctx) => generateWr(ctx, { log: () => {}, hubCcns: SLICE_CCNS }) }, { ...TEAM, generate: (ctx) => generateTeam(ctx, { log: () => {} }) }, { ...SIR, generate: (ctx) => generateSir(ctx, { log: () => {} }) }]);

// CI's link check (tools/ci/link-check.js) runs over the whole build; this runs it over the slice, with the Readmissions
// site built too (the hub links to its pages), so a moved anchor or a missing page fails before CI does. The slice's
// hospitals are the only HACRP ones built, and "#state=" names their states.
test('every internal link on the built pages lands on a file, and every fragment on an id or a state the page reads', async () => {
  const { pages, found } = checkLinks(await builtSlice(), SLICE.hospitals.map((h) => h.state));
  // The infections page links the hub's page (#infections) of the hospitals it names, whichever they are; the slice
  // builds the hub pages of its own hospitals only, so those links are missing here and nowhere in a full build
  // (tools/ci/link-check.js checks it whole). Any other broken link on that page still fails.
  const sliceHospital = (href) => { const ccn = /^\/hospital\/([0-9a-z]{6})\/#infections$/.exec(href)?.[1]; return ccn === undefined || SLICE_CCNS.has(ccn); };
  assert.deepEqual(found.filter((f) => !(f.from === '/infections/' && f.problem === 'missing file' && !sliceHospital(f.href))), []);
  assert.ok(pages > SLICE.hospitals.length, `${pages} pages checked`);
});

test('the Readmissions site has a page for every hospital the hub marks for Readmissions, so the hub\'s links never 404', () => {
  const have = new Set(HRRP_DATA.hospitals.map((h) => hrrpHospitalPath(h.id)));
  const missing = [...loadHub().hrrp.hospitals.keys()].filter((ccn) => !have.has(hrrpHospitalPath(ccn)));
  assert.equal(missing.length, 0, `${missing.length} hub-marked hospitals have no Readmissions page`);
});

test('the work-requirement site builds its program page and Methods, released: indexed in a production build and in the sitemap; its dates on /corrections/', async () => {
  const out = await builtSlice();
  for (const path of [WR_PROGRAM, WR_METHODS]) {
    const text = readFileSync(join(out, path, 'index.html'), 'utf8');
    assert.ok(!text.includes('<meta name="robots" content="noindex">'), path);
  }
  const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  for (const path of [WR_PROGRAM, WR_METHODS]) assert.ok(sitemap.includes(`https://paidandpenalized.org${path}<`), `${path} in the sitemap`);
  assert.ok(sitemap.includes('/hacrp/'), 'the other released sites\' pages still are');
  const headers = readFileSync(join(out, '_headers'), 'utf8');
  assert.ok(!/\/(?:assets\/wr-|work-requirement\/)/.test(headers), 'no noindex rule for its pages or data files');
  const corrections = readFileSync(join(out, 'corrections', 'index.html'), 'utf8');
  assert.ok(corrections.includes(`<time datetime="${loadMedicaid().meta.cmsReleased}">`), 'the newest date CMS gives one of its inputs');
});

// The header's "you are here" line (web/render/shell.js) goes with the section menu: every built page that has one has
// the line, naming its program, and no other page has it (the front page, a hospital's own page, the policy pages).
test('the "you are here" line is on every built page with a section menu and on no other', async () => {
  const out = await builtSlice();
  const lineOf = (path) => /<p class="fam__here">([\s\S]*?)<\/p>/.exec(readFileSync(join(out, path), 'utf8'))?.[1] ?? null;
  const pages = htmlPages(out);
  const menus = pages.filter((f) => readFileSync(join(out, f), 'utf8').includes('class="wrap fam__sub"'));
  assert.ok(menus.length > 5, `${menus.length} pages with a section menu`);
  for (const f of pages) assert.equal(lineOf(f) !== null, menus.includes(f), f);
  assert.match(lineOf('hrrp/index.html'), /Penalties &amp; Bonuses[\s\S]*>Readmissions</);
  assert.match(lineOf('work-requirement/index.html'), /Models &amp; What-Ifs[\s\S]*>Medicaid Work Requirement</);
  for (const f of ['index.html', `hospital/${EXAMPLE_CCN}/index.html`, 'about/index.html']) assert.equal(lineOf(f), null, f);
});

test('HACRP gives the build its two dates, which /corrections/ shows', async () => {
  const out = await builtSlice();
  // The dates: CMS's release of the file the site uses, and the newest built_at of the emitted files it reads.
  const text = readFileSync(join(out, 'corrections', 'index.html'), 'utf8');
  assert.ok(text.includes(`<time datetime="${DATA.source.pdcModified}">`));
  assert.ok(text.includes(`<time datetime="${newestBuilt(DATA)}">`));
});

test('/corrections/ dates the Infections and TEAM files by CMS\'s last update, never the catalog\'s release', async () => {
  const text = readFileSync(join(await builtSlice(), 'corrections', 'index.html'), 'utf8');
  const manifest = new Map(readManifest().map((e) => [e.id, e]));
  const lineOf = (id) => [...text.matchAll(/<li>[\s\S]*?<\/li>/g)].map(([li]) => li).find((li) => li.includes(`${SITE.sites[id].title}:`));
  const sir = loadSir();
  const pin = manifest.get(`hai-cy${sir.meta.cy}`);
  assert.notEqual(pin.pdcModified, pin.pdcReleased, 'the two dates differ, so the check means something');
  assert.ok(lineOf('sir').includes(`<time datetime="${pin.pdcModified}">`));
  for (const [id, quality] of [['sir', pin], ['team', manifest.get('team-quality')]]) assert.ok(!lineOf(id).includes(`<time datetime="${quality.pdcReleased}">`), id);
});

// A rule for a hub page's own parts: the hospital page's (.hh), the home page's story (.story) or the placeholder pages'
// masthead (.rd), as a selector names it (minified: followed by a combinator, another selector or the block).
const HUB_RULE = /\.(hh|story|rd)(__[\w-]+|--[\w-]+)?(?=[\s,{.:>+~[)])/;

test('each page links the shared stylesheet and then its own site\'s alone: a HACRP page HACRP\'s, a hub page the hub\'s (the home page then its own); the shared one holds neither\'s rules', async () => {
  const out = await builtSlice();
  const sheetsOf = (file) => [...tags(readFileSync(join(out, file), 'utf8'), { names: ['link'] })]
    .filter(({ attrs }) => attrs.rel === 'stylesheet').map(({ attrs }) => attrs.href);
  const PROGRAM_TYPES = ['program', 'hospital', 'place', 'methods', 'dictionary'];
  const seen = new Set();
  const shared = new Set();
  const siteIds = [...Object.keys(SITE.sites), 'hub'];
  const own = Object.fromEntries(siteIds.map((id) => [id, new Set()]));
  const homeOwn = new Set();
  for (const file of htmlPages(out)) {
    const type = pageType(addressOf(file));
    const links = sheetsOf(file);
    seen.add(type);
    // The home page alone links a third: its own rules (HUB's sheets), after the hub's.
    const home = addressOf(file) === '/';
    assert.equal(links.length, home ? 3 : 2, file);
    shared.add(links[0]);
    own[pageProgram(addressOf(file)) ?? 'hub'].add(links[1]);
    if (home) homeOwn.add(links[2]);
  }
  assert.equal(homeOwn.size, 1, 'the slice built the home page');
  const [homeSheet] = homeOwn;
  assert.match(homeSheet, /^\/assets\/hub-home\.[0-9a-f]{8}\.css$/);
  for (const type of [...PROGRAM_TYPES, 'hub', 'policy', 'coming', 'hubHospital', 'notFound']) assert.ok(seen.has(type), `the slice built a ${type} page`);
  assert.equal(shared.size, 1, 'one shared stylesheet');
  assert.deepEqual(siteIds.map((id) => own[id].size), siteIds.map(() => 1), 'one stylesheet for each site');
  const [site] = shared;
  const sheetOf = Object.fromEntries(siteIds.map((id) => [id, [...own[id]][0]]));
  const { hacrp, hrrp, hub } = sheetOf;
  assert.match(site, /^\/assets\/site\.[0-9a-f]{8}\.css$/);
  for (const id of siteIds) assert.match(sheetOf[id], new RegExp(`^/assets/${id}\\.[0-9a-f]{8}\\.css$`), id);
  // (Each check is a yes or no: a failing match would print the whole stylesheet.)
  const css = (href) => readFileSync(join(out, href), 'utf8');
  assert.equal(HUB_RULE.exec(css(site))?.[0] ?? null, null, 'the shared stylesheet holds no hub page\'s rule');
  assert.equal(HUB_RULE.exec(css(hacrp))?.[0] ?? null, null, 'HACRP\'s stylesheet holds no hub page\'s rule');
  assert.equal(HUB_RULE.exec(css(hrrp))?.[0] ?? null, null, 'Readmissions\' stylesheet holds no hub page\'s rule');
  for (const root of ['.prog__lede', '.step__n']) {
    assert.ok(css(hacrp).includes(root), `HACRP's stylesheet holds ${root}`);
    assert.ok(!css(site).includes(root) && !css(hub).includes(root) && !css(hrrp).includes(root), `only HACRP's stylesheet holds ${root}`);
  }
  for (const root of ['.hh__', '.rd__']) assert.ok(css(hub).includes(root), `the hub's stylesheet holds ${root}`);
  // The home page's own rules (its masthead and story) ride in its sheet alone, so a hospital's page never loads them.
  for (const root of ['.story', '.hero__mark', '.sbar']) {
    assert.ok(css(homeSheet).includes(root) && !css(hub).includes(root) && !css(site).includes(root), `only the home page's stylesheet holds ${root}`);
  }
  // The map kit (charts-map.css) rides in HACRP's sheet and the hub's (the area map on a page outside the programs), never
  // the shared one; its dot rules draw the hub's scale bar too. The rest of the chart kit (charts.css) and the what-if kit
  // ride in HACRP's alone: the hub's every page loads its sheet, and a hospital page's weight has a budget.
  for (const rule of ['.fig__key', '.chart-dots--ink', '.chart--area-map', '.gb--near']) {
    assert.ok(css(hacrp).includes(rule) && css(hub).includes(rule) && !css(site).includes(rule), `HACRP's and the hub's stylesheets hold ${rule}, the shared one doesn't`);
  }
  for (const rule of ['.chart-tile', '.fig__claim', '.chart-step']) {
    assert.ok(css(hacrp).includes(rule) && !css(hub).includes(rule) && !css(site).includes(rule), `only HACRP's stylesheet holds ${rule}`);
  }
  assert.ok(css(hacrp).includes('.wi-cliff__pit') && !css(site).includes('.wi-cliff__pit') && !css(hub).includes('.wi-cliff__pit'), 'only HACRP\'s stylesheet holds the what-if kit');
  // The theme is the tokens' (the shared bundle: the dark block, its copy for the toggle and the print block); the hub's
  // sheet reads the tokens and sets none of that, so the shared bundle's dark and print values reach its rules.
  assert.ok(/:root\[data-theme="?dark"?\]\{[^}]*--pen:/.test(css(site)), 'the shared stylesheet\'s copy of the dark tokens for the toggle');
  assert.ok(/@media print\{:root\{[^}]*--paper: ?#fff(fff)? ?!important/.test(css(site)), 'the shared stylesheet\'s print block');
  assert.equal(/:root|prefers-color-scheme|data-theme/.exec(css(hub))?.[0] ?? null, null, 'the hub\'s stylesheet sets no theme');
  assert.ok(css(hub).includes('var(--pen)'), 'the hub\'s stylesheet reads the tokens');
  // The check sees what it is meant to.
  assert.match('.hh__card{margin:0}', HUB_RULE);
  assert.match('.story>.step{margin:0}', HUB_RULE);
  assert.match('.x,.rd .y{margin:0}', HUB_RULE);
  assert.doesNotMatch('.hhx{margin:0}.history{margin:0}.rdx{margin:0}', HUB_RULE);
});

test('every page\'s share card is a built file: HACRP\'s pages show HACRP\'s card, Readmissions\' its own, every other page the family\'s, each a copy of its committed PNG', async () => {
  const out = await builtSlice();
  const shown = Object.fromEntries(Object.keys(SHARE_CARDS).map((id) => [id, new Set()]));
  for (const file of htmlPages(out)) {
    const metas = [...tags(readFileSync(join(out, file), 'utf8'), { names: ['meta'] })].map(({ attrs }) => attrs);
    const content = (key) => metas.filter((a) => (a.property ?? a.name) === key).map((a) => a.content);
    const [image, ...more] = content('og:image');
    assert.equal(more.length, 0, file);
    assert.deepEqual(content('twitter:image'), [image], file);
    assert.ok(image.startsWith(`${SITE.origin}/assets/`), file);
    const path = image.slice(SITE.origin.length);
    assert.ok(existsSync(join(out, path)), `${file}: ${path} is not in dist/`);
    const id = shareCardOf(addressOf(file));
    assert.match(path, new RegExp(`^/assets/og-${id}\\.[0-9a-f]{8}\\.png$`), file);
    shown[id].add(path);
  }
  for (const [id, paths] of Object.entries(shown)) {
    assert.equal(paths.size, 1, `one ${id} card`);
    const [path] = paths;
    assert.ok(readFileSync(join(out, path)).equals(readFileSync(REPO_ROOT + cardFile(id))), `${path} is ${cardFile(id)}`);
  }
});

test('build writes Cloudflare\'s _headers for its env and _redirects, beside the pages', () =>
  withTemp(async (dir) => {
    for (const env of ['preview', 'production']) {
      const out = join(dir, env);
      await build({ outDir: out, env, sites: [] });
      assert.equal(readFileSync(join(out, '_headers'), 'utf8'), headersFile({ env }), env);
      assert.equal(readFileSync(join(out, '_redirects'), 'utf8'), redirectsFile(), env);
    }
  }));

// Cloudflare answers a short link before it looks for a file, so a page at a short link's address, or one the address
// would redirect to (a folder's page without its "/"), would never be seen, and nothing would say so.
test('no short link shadows a built page or file, or a program\'s folder', async () => {
  const out = await builtSlice();
  const at = filesAt(filesUnder(out));
  for (const { from } of REDIRECTS) {
    assert.deepEqual(lookup(from, at), { status: 404 }, from);
    for (const { path } of [...SITE.programs, ...Object.values(SITE.sites)]) {
      assert.ok(from !== path.slice(0, -1) && !from.startsWith(path), `${from} is in ${path}`);
    }
  }
});

// What a page holds that runs as inline script or style: a script with no src of the site's own runs inline unless it
// is a data block; an on* attribute and a javascript: URL are inline script too. script-src 'self' blocks all three,
// and style-src-elem 'self' blocks a <style> element. dataBlocks: the data blocks, which may stay.
const DATA_TYPES = new Set(['application/json', 'application/ld+json']);
function inlineCode(page) {
  const problems = [];
  let dataBlocks = 0;
  for (const { name, attrs } of tags(page)) {
    if (name === 'script' && DATA_TYPES.has(attrs.type)) dataBlocks++;
    else if (name === 'script' && !/^\/[^/]/.test(attrs.src ?? '')) problems.push(`<script src="${attrs.src ?? ''}">`);
    if (name === 'style') problems.push('<style>');
    for (const [attr, value] of Object.entries(attrs)) {
      if (/^on[a-z]+$/.test(attr)) problems.push(`<${name} ${attr}>`);
      if (/^\s*javascript:/i.test(value)) problems.push(`<${name} ${attr}="javascript:...">`);
    }
  }
  return { problems, dataBlocks };
}

test('every built page runs under the CSP: no inline script but data blocks, no <style> element, no on* handler or javascript: URL', async () => {
  const out = await builtSlice();
  const pages = htmlPages(out);
  assert.ok(pages.length > 10);
  let dataBlocks = 0;
  for (const f of pages) {
    const found = inlineCode(readFileSync(join(out, f), 'utf8'));
    assert.deepEqual(found.problems, [], f);
    dataBlocks += found.dataBlocks;
  }
  assert.ok(dataBlocks > 0, 'the checks see the data blocks');
  // The checks see what they are meant to.
  assert.deepEqual(inlineCode('<button onclick="x()">').problems, ['<button onclick>']);
  assert.deepEqual(inlineCode('<p data-on="1" class="on">on=</p>'), { problems: [], dataBlocks: 0 });
  assert.equal(inlineCode('<script type="module">x()</script><script src="//elsewhere.example/x.js"></script>').problems.length, 2);
  assert.deepEqual(inlineCode('<script type="application/ld+json">{}</script><script src="/assets/x.js"></script>'), { problems: [], dataBlocks: 1 });
  assert.equal(inlineCode('<style>p{}</style><a href=" javascript:x()">').problems.length, 2);
});

test('the immutable rule matches the content-hashed files under /assets/ and nothing else the build writes', async () => {
  const out = await builtSlice();
  const rules = parseHeaders(readFileSync(join(out, '_headers'), 'utf8'));
  const seen = new Set();
  for (const f of filesUnder(out)) {
    const path = `/${f}`;
    const hashed = /^\/assets\/[a-z0-9-]+\.[0-9a-f]{8}\.[a-z]+$/.test(path);
    const cache = headersFor(rules, path)['cache-control'] ?? '';
    assert.equal(cache.includes('immutable'), hashed, path);
    if (hashed) seen.add(path.split('.').at(-1));
  }
  assert.deepEqual([...seen].sort(), ['css', 'csv', 'js', 'json', 'png']);
});

test('robotsFor: only a production build of a released site indexes, and only eligible pages', () => {
  const cases = [
    [{ env: 'production', released: true }, null],
    [{ env: 'production', released: true, eligible: false }, 'noindex'],
    [{ env: 'production', released: false }, 'noindex'],
    [{ env: 'production', released: undefined }, 'noindex'],
    [{ env: undefined, released: true }, 'noindex'],
    [{ env: 'preview', released: true }, 'noindex'],
  ];
  for (const [input, want] of cases) assert.equal(robotsFor(input), want, JSON.stringify(input));
});

test('buildEnv: PP_ENV (production or preview; any other value stops the build) when set and not blank; otherwise production only for Workers Builds\' build of main', () => {
  const cases = [
    [{}, undefined],
    [{ PP_ENV: 'production' }, 'production'],
    [{ PP_ENV: 'preview', WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }, 'preview'],
    // An empty PP_ENV (a blank build variable) counts as unset, so it can't turn main's build into noindex.
    [{ PP_ENV: '', WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }, 'production'],
    [{ PP_ENV: '' }, undefined],
    [{ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }, 'production'],
    [{ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'go-live' }, undefined],
    [{ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'Main' }, undefined],
    [{ WORKERS_CI: '1' }, undefined],
    // Only on Workers Builds: a branch name alone, elsewhere, is not a production build.
    [{ WORKERS_CI_BRANCH: 'main' }, undefined],
  ];
  for (const [env, want] of cases) assert.equal(buildEnv(env), want, JSON.stringify(env));
  assert.equal(buildEnv({ PP_ENV: ' ', WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }), 'production');
  assert.equal(buildEnv({ PP_ENV: ' production ' }), 'production');
  for (const PP_ENV of ['Production', 'prod', 'staging']) assert.throws(() => buildEnv({ PP_ENV, WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }), RangeError, JSON.stringify(PP_ENV));
});

test('build refuses to empty a directory that is not dist/ or under the temp directory', async () => {
  for (const outDir of ['/', REPO_ROOT, REPO_ROOT + 'web', REPO_ROOT + '..', tmpdir(), join(tmpdir(), '..', 'elsewhere')]) {
    await assert.rejects(build({ outDir, sites: [] }), /refusing/, outDir);
  }
  assert.ok(existsSync(REPO_ROOT + 'web/styles/tokens.css'));
});

// CSS Color 4's named colors. transparent, currentColor and the forced-colors system colors (CanvasText and kin) have
// no color of their own, so they are allowed anywhere.
const NAMED_COLORS = new Set(`aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown
  burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue
  darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
  forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory
  khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen
  lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
  limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive
  olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
  powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke
  yellow yellowgreen`.split(/\s+/));
const COLOR_FUNCTION = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i;
// The words of a CSS file's declaration values, comments and quoted strings left out.
const cssValueWords = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"]*"|'[^']*'/g, '')
  .match(/:[^;{}]*(?=[;}])/g)?.flatMap((v) => v.toLowerCase().match(/[a-z-]+/g) ?? []) ?? [];
// A color an SVG or style attribute in a script names: fill="red", stroke: 'navy', color=white.
const JS_COLOR_ATTR = /\b(?:fill|stroke|stop-color|flood-color|lighting-color|color)\s*[=:]\s*["'`]?\s*([a-z]+)/gi;

test("no file under web/ but tokens.css, and no site's or the hub's own styles or scripts, hold a color value (hex, a color function, a named color)", () => {
  const files = [...repoFiles('web/', { untracked: true }), ...repoFiles('sites/', { untracked: true }), ...repoFiles('hub/', { untracked: true })]
    .filter((f) => /\.(css|js|mjs)$/.test(f) && f !== 'web/styles/tokens.css')
    .filter((f) => f.startsWith('web/') || /^sites\/[^/]+\/(web|client)\//.test(f) || /^hub\/(?!test\/)/.test(f));
  assert.ok(files.includes('sites/hacrp/web/styles.css'));
  // The hub's own files are checked too (its tests are not).
  assert.ok(files.includes('hub/model.js'));
  assert.ok(!files.some((f) => f.startsWith('hub/test/')));
  for (const f of files) {
    const text = readFileSync(REPO_ROOT + f, 'utf8');
    assert.doesNotMatch(text, /#[0-9a-fA-F]{3,8}\b/, f);
    assert.doesNotMatch(text, COLOR_FUNCTION, f);
    const named = f.endsWith('.css') ? cssValueWords(text) : [...text.matchAll(JS_COLOR_ATTR)].map((m) => m[1].toLowerCase());
    assert.deepEqual(named.filter((w) => NAMED_COLORS.has(w)), [], f);
  }
  // The checks see what they are meant to.
  assert.deepEqual(cssValueWords('a { color: Navy; } /* red */ b { content: "white"; fill: transparent; }').filter((w) => NAMED_COLORS.has(w)), ['navy']);
  assert.deepEqual([...'<rect fill="red"/> fill="currentColor"'.matchAll(JS_COLOR_ATTR)].map((m) => m[1]), ['red', 'currentColor']);
  assert.match('a { color: rgb(0 0 0); }', COLOR_FUNCTION);
});

test('the shared stylesheet holds web/styles/ alone: no site\'s styles', () => {
  const css = stylesheet();
  assert.ok(css.includes('.pol__top {'));
  for (const rule of ['.hosp__top {', '.hero {']) assert.ok(!css.includes(rule), rule);
});

test('tokens.css keeps the dark block in the shape the build copies, and every token it sets in light it sets in dark', () => {
  const tokens = readFileSync(REPO_ROOT + 'web/styles/tokens.css', 'utf8');
  const decls = (block) => new Map([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
  const dark = /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\) \{([^}]*)\}\s*\}/.exec(tokens);
  assert.ok(dark, 'dark media block');
  const light = /^:root \{([^}]*)\}/m.exec(tokens);
  assert.ok(light, 'light block');
  const darkNames = decls(dark[1]);
  for (const [name, value] of decls(light[1])) {
    if (/#|rgba?\(/.test(value)) assert.ok(darkNames.has(name), `${name} has no dark value`);
  }
});

test('print forces the light tokens on white: the bundle\'s print block sets every color token the light block sets, each !important', () => {
  const tokens = readFileSync(REPO_ROOT + 'web/styles/tokens.css', 'utf8');
  const decls = (block) => new Map([...block.matchAll(/(--[\w-]+):\s*([^;]+?)\s*;/g)].map((m) => [m[1], m[2]]));
  const light = [...decls(/^:root \{([^}]*)\}/m.exec(tokens)[1])].filter(([, value]) => /^(#|rgba?\()/.test(value));
  assert.ok(light.length > 10, 'the light block\'s colors');
  const block = /@media print \{\s*:root \{([^}]*)\}\s*\}/.exec(stylesheet());
  assert.ok(block, 'print block');
  const print = decls(block[1]);
  for (const [name, value] of light) assert.equal(print.get(name), `${name === '--paper' ? '#ffffff' : value} !important`, name);
  assert.equal(print.get('--grain'), 'none !important');
  assert.equal(block[1].match(/;/g).length, block[1].match(/!important;/g).length, 'every print declaration is !important');
});

test('the local server serves index.html for directories, 404.html for unknown paths, and nothing outside its root', () =>
  withTemp(async (dir) => {
    const root = join(dir, 'dist');
    writeTree(root, { 'index.html': 'home', '404.html': 'not here', 'hacrp/index.html': 'hacrp', 'd.csv': 'a', 'D.md': 'b' });
    writeFileSync(join(dir, 'secret.txt'), 'outside');
    await withServer(root, async (port) => {
      const home = await get(port, '/');
      assert.deepEqual([home.status, home.type, home.location, home.body], [200, 'text/html; charset=utf-8', undefined, 'home']);
      assert.equal((await get(port, '/hacrp/?x=1')).body, 'hacrp');
      assert.equal((await get(port, '/d.csv')).type, 'text/csv; charset=utf-8');
      assert.equal((await get(port, '/D.md')).type, 'text/markdown; charset=utf-8');
      // Redirected as Cloudflare redirects them (address.js lookup), with a 307, the query kept.
      for (const [path, to] of [['/hacrp', '/hacrp/'], ['/hacrp?x=1', '/hacrp/?x=1'], ['/hacrp/index.html', '/hacrp/'], ['/404.html', '/404']]) {
        const res = await get(port, path);
        assert.deepEqual([res.status, res.location], [307, to], path);
      }
      const notFoundPage = await get(port, '/404');
      assert.deepEqual([notFoundPage.status, notFoundPage.body], [200, 'not here'], 'the not-found page at its own address');
      for (const path of ['/nope/', '/../secret.txt', '/%2e%2e/secret.txt', '/%2e%2e%2fsecret.txt', '/a%00b', '/%E0%A4%A']) {
        const res = await get(port, path);
        assert.equal(res.status, path === '/%E0%A4%A' ? 400 : 404, path);
        assert.notEqual(res.body, 'outside', path);
      }
      assert.equal((await get(port, '/nope/')).body, 'not here');
    });
  }));

// AI access: the hub writes /llms.txt and each page that is a dataset or the home carries one JSON-LD block.
const ldBlocks = (text) => [...text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const DATASET_PAGES = ['/hacrp/', '/hrrp/', '/team/', '/infections/'];

test('the home page has one WebSite JSON-LD block, and each released dataset program page one Dataset block, all valid JSON', async () => {
  const out = await builtSlice();
  const home = ldBlocks(readFileSync(join(out, 'index.html'), 'utf8'));
  assert.deepEqual(home.map((b) => b['@type']), ['WebSite']);
  assert.equal(home[0].url, SITE.origin + '/');
  assert.equal(home[0].creator.name, 'Dalton Haslam');
  for (const path of DATASET_PAGES) {
    const blocks = ldBlocks(readFileSync(join(out, path, 'index.html'), 'utf8'));
    assert.deepEqual(blocks.map((b) => b['@type']), ['Dataset'], path);
    const [d] = blocks;
    assert.equal(d.url, SITE.origin + path);
    assert.equal(d.license, SITE.license.content.url);
    assert.match(d.isBasedOn, /^https:\/\//);
    assert.ok(d.temporalCoverage && d.name && d.description && d.creator.name === 'Dalton Haslam', path);
    for (const dl of d.distribution ?? []) {
      assert.equal(dl['@type'], 'DataDownload');
      assert.equal(dl.encodingFormat, 'text/csv');
      assert.ok(existsSync(join(out, fileFor(dl.contentUrl.slice(SITE.origin.length)))), `${dl.contentUrl} is a built file`);
    }
  }
});

test('/llms.txt is written, starts with the site name, and every link in it is a built file', async () => {
  const out = await builtSlice();
  const text = readFileSync(join(out, 'llms.txt'), 'utf8');
  assert.ok(text.startsWith('# Paid & Penalized\n\n> '));
  assert.match(text, /How to cite: Paid & Penalized, Dalton Haslam, MD, MBA, https:\/\/paidandpenalized\.org\/, data /);
  const urls = [...text.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
  assert.ok(urls.length > 8);
  const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  for (const url of urls) {
    assert.ok(url.startsWith(SITE.origin + '/'), url);
    const path = url.slice(SITE.origin.length);
    assert.ok(existsSync(join(out, fileFor(path))), `${url} maps to a file in dist`);
    if (path.endsWith('/')) assert.ok(sitemap.includes(`<loc>${url}</loc>`), `${url} is indexable (in the sitemap)`);
  }
  // The "Find a hospital or place" section: every pattern has an example, and the example is a built page.
  const section = text.split('## Find a hospital or place')[1]?.split('\n## ')[0] ?? '';
  const patterns = section.split('\n').filter((l) => l.startsWith('- '));
  assert.ok(patterns.length >= 5, 'hospital and place patterns are listed');
  for (const l of patterns) {
    const [, example] = /Example: \[(https:\/\/[^\]]+)\]/.exec(l) ?? [];
    assert.ok(example, `${l} has an example`);
    assert.ok(existsSync(join(out, fileFor(example.slice(SITE.origin.length)))), `${example} is built`);
  }
});

test('every /data/ CSV the build wrote is listed in /llms.txt or matched by a pattern line there; nothing from /data/ is linked that is not built', async () => {
  const out = await builtSlice();
  const text = readFileSync(join(out, 'llms.txt'), 'utf8');
  const csvs = filesUnder(join(out, 'data')).filter((f) => f.endsWith('.csv')).map((f) => '/data/' + f);
  assert.ok(csvs.length > 3);
  const listed = csvs.filter((p) => text.includes(SITE.origin + p));
  assert.ok(listed.length >= 2, 'the main CSVs are linked');
  assert.ok(csvs.length > listed.length, 'the per-place CSVs are covered by patterns, not listed one by one');
  assert.match(text, /hrrp-fy\d+-place-/, 'the per-place pattern is documented');
  // The rest are per-area files (place-, metro- or state-), each described by one of the pattern lines.
  for (const p of csvs.filter((x) => !listed.includes(x))) assert.match(p, /-(?:place|metro|state)-[^/]+\.csv$/, `${p} is a per-area file`);
});
