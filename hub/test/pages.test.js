import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cmsNamed } from '../../pipeline/master.js';
import { createContext } from '../../pipeline/site/context.js';
import { tags, textOf } from '../../pipeline/site/html.js';
import { ASSETS, headerOf, withTemp } from '../../pipeline/test/helpers.js';
import { COPY as SHARED } from '../../web/copy.js';
import { copyText, fillCopy } from '../../web/render/components.js';
import { escapeHtml, html, raw } from '../../web/render/html.js';
import { externalLink, feedbackHref } from '../../web/render/layout.js';
import { PLACEHOLDER_PROGRAMS, SITE, hospitalPathOf } from '../../web/site.js';
import { CLOUDFLARE_PRIVACY_URL, GOOGLE_PRIVACY_URL, WCAG_VERSION } from '../constants.js';
import { hubModel, loadHub } from '../data.js';
import { hacCounts, hrrpCounts, hubHospitals } from '../model.js';
import { rangeShare } from '../../engine/js/dollars/ranges.js';
import { endedBy } from '../../web/render/closed.js';
import { absLogPct, pct } from '../../web/render/format.js';
import { COPY } from '../copy.js';
import { generateHub, sitemapXml } from '../pages.js';
import { policyPage } from '../policy.js';
import { hubSearchForm } from '../search/form.js';

const NOINDEX = '<meta name="robots" content="noindex">';

test('the hub writes the home page, /methods/, the policy pages, the 404 page, robots.txt and a sitemap of the pages emitted indexable', () =>
  withTemp('pp-hub-', async (dir) => {
    const ctx = createContext({ outDir: dir, env: 'production', assets: ASSETS });
    ctx.emit({ path: '/hacrp/', robots: null, text: 'a' });
    ctx.emit({ path: '/hacrp/hospital/990001/', robots: null, text: 'b' });
    ctx.emit({ path: '/hacrp/hospital/990002/', robots: 'noindex', text: 'c' });
    await generateHub(ctx, { released: true });
    // The three pages before, the home page, /methods/, the 404 page, the five policy pages, a placeholder per program
    // still to come and the physician-advisor page's, and a page per hospital in the master (the Readmissions site
    // writes /hrrp/ and its pages). The hub released: its home page, Methods, policy pages and every hospital page (an
    // estimate's, Maryland's and an outside hospital's) are indexable, but one with no inputs and one for a hospital no
    // CMS file names; the 404 page and the placeholders never are.
    const hub = loadHub();
    const { outside } = hubModel();
    assert.equal(ctx.pages, 3 + 3 + 5 + PLACEHOLDER_PROGRAMS.length + 1 + hub.dollars.hospitals.length + outside.length);
    // The program site's pages first (the sitemap's order), then the hub's.
    assert.deepEqual(ctx.indexable.slice(0, 2), ['/hacrp/', '/hacrp/hospital/990001/']);
    const hubIndexable = ctx.indexable.slice(2);
    assert.equal(hubIndexable.filter((p) => p.startsWith('/hospital/')).length, hubHospitals(hub).filter((h) => h.status !== 'no-inputs' && cmsNamed(h.name, h.ccn)).length + outside.filter((h) => cmsNamed(h.name, h.ccn)).length);
    assert.deepEqual(hubIndexable.filter((p) => !p.startsWith('/hospital/')).sort(), ['/', ...Object.values(SITE.pages)].sort());
    const read = (f) => readFileSync(join(dir, f), 'utf8');

    // The home page is the story (hub/test/home.test.js has its parts): the masthead, then the story's steps and stage.
    const home = read('index.html');
    assert.ok(home.includes('Public Medicare data, made visible.'));
    assert.match(home, /<h1 class="hero__mark"/);
    assert.match(home, /<div class="story" data-story>[\s\S]*<div class="stage" data-stage>/);
    assert.ok(home.includes(`<title>${escapeHtml(SITE.name)}</title>`));

    const methods = read('methods/index.html');
    assert.match(methods, /id="estimate"/);
    // The AI paragraph lives on /about/; Methods points there.
    assert.doesNotMatch(methods, /id="ai"/);
    assert.doesNotMatch(methods, /deterministic code/);
    assert.match(methods, /href="\/about\/#ai"/);
    // Where the methods themselves are: the dollar estimates' section of the HACRP Methods page, and both programs' pages.
    assert.ok(methods.includes('<a href="/hacrp/methods/#dollars">hospital-acquired conditions Methods page</a>'), 'the dollars section');
    assert.ok(methods.includes('<a href="/hacrp/methods/">Hospital-Acquired Conditions</a> and <a href="/hrrp/methods/">Readmissions</a>'), 'each program\'s Methods page');
    // Its description says what the page covers now that the AI paragraph is on /about/.
    assert.ok(methods.includes(`<meta name="description" content="${escapeHtml(COPY.methodsDescription)}">`));
    // How the hospital-acquired conditions counts differ from page to page, each count the dollar file's own, and the CCN
    // a figure belongs to.
    const c = hacCounts(hubHospitals(hub));
    const { national, headline } = hub.dollars;
    // noInputs counts the HACRP file's own; the hospitals only the Readmissions or value-based purchasing file lists
    // without an estimate are the rest of the file's no-inputs rows.
    const unlistedNone = hub.dollars.hospitals.filter((r) => !r.hacListed && r.status === 'no-inputs').length;
    assert.deepEqual([c.yes, c.decidedYes, c.priced, c.est, c.headline, c.maryland, c.noInputs + unlistedNone],
      [national.yes, headline.yes, headline.cut, national.hospitals, headline.hospitals, national.byStatus.maryland, national.byStatus['no-inputs']]);
    const text = textOf(methods).replace(/\s+/g, ' ');
    const n = (k) => c[k].toLocaleString('en-US');
    for (const s of [`In FY${hub.fy}, CMS cut ${n('yes')} hospitals`, `CMS gave ${n('decidedYes')} of them a Total HAC Score`, `among the ${n('decided')} scored hospitals`,
      `This site estimates dollars for ${n('est')} hospitals`, `except Maryland’s ${n('maryland')}`, `and ${n('noInputs')} with no usable row`,
      `So ${n('priced')} of the ${n('decidedYes')} scored hospitals CMS cut have an estimate here.`, `add up all ${n('est')} hospitals`, `add up the ${n('headline')} of them`,
      'as CMS listed it in that year’s files. A hospital that has since closed or merged keeps the figures']) assert.ok(text.includes(s), s);
    // How close the dollar estimates are: the back-test's year and hospitals, and a row per figure (the net, then each
    // program) with its count, its middle hospital's miss and its middle band, each the dollar file's; the lean only when
    // every middle hospital ran above; the nation's ratio; the way to the full check.
    const { bands } = hub.dollars;
    const miss = (x) => `${absLogPct(x, 0)} ${x > 0 ? 'above' : 'below'}`;
    assert.ok(text.includes(`It ran the same estimate for FY${bands.fy} and set each result beside`), 'the back-test year');
    assert.ok(text.includes(`for the ${bands.comparison.hospitals.toLocaleString('en-US')} hospitals whose report covered exactly the federal year`));
    const close = textOf(methods.slice(methods.indexOf('id="close"'), methods.indexOf('id="counts"'))).replace(/\s+/g, ' ');
    for (const [measure, name] of [['net', COPY.closeNet], ['hrrp', 'Readmissions'], ['hac', 'Hospital-Acquired Conditions'], ['hvbp', 'Value-Based Purchasing']]) {
      const o = bands.measures[measure].overall;
      assert.ok(close.includes(`${name} ${o.n.toLocaleString('en-US')} ${miss(o.median)} ${miss(o.p10)} to ${miss(o.p90)}`), measure);
    }
    assert.ok(close.includes(`The middle ${pct(rangeShare(bands), 0)} of hospitals`));
    assert.equal(close.includes(COPY.closeLean.replaceAll("'", '’')), Object.values(bands.measures).every((m) => m.overall.median > 0), 'the lean, only when every middle hospital ran above');
    assert.ok(close.includes(`came to ${pct(bands.national.ratio, 1)} of what the method estimated`));
    assert.ok(methods.includes('<a href="/hacrp/methods/#backtest">hospital-acquired conditions Methods page</a>'), 'the full check');
    assert.equal((methods.match(/class="mt__bar"/g) ?? []).length, 4, 'a bar per row');
    // The Readmissions counts: CMS's file for the estimates' year and the hospitals here it lists; the newer file the
    // Readmissions pages show; and the hospitals whose Medicare agreement ended, kept in the totals.
    const r = hrrpCounts(hubHospitals(hub), { fy: hub.fy, hrrpFy: hub.hrrp.fy, national: hub.hrrp.national });
    const k = (x) => x.toLocaleString('en-US');
    assert.ok(r.file.n > r.est && r.file.cut >= r.estCut, 'CMS\'s file lists more than the estimates do');
    assert.ok(text.includes(`Readmissions: CMS’s FY${hub.fy} file lists ${k(r.file.n)} hospitals and cuts ${k(r.file.cut)} of them. The front page counts the ${k(r.est)} of them with an estimate here, ${k(r.estCut)} of them cut; the other ${k(r.file.n - r.est)} have`));
    assert.equal(r.newer === null, hub.hrrp.fy === hub.fy);
    if (r.newer) assert.ok(text.includes(`newer FY${hub.hrrp.fy} file, which lists ${k(r.newer.n)} hospitals and cuts ${k(r.newer.cut)} of them.`));
    const closed = hubHospitals(hub).filter((h) => h.est && endedBy(hub.master.get(h.ccn).inactive ?? null, hub.fy)).length;
    assert.ok(closed > 0 && text.includes(`the Medicare agreement of ${k(closed)} hospitals with an estimate as ended by the end of FY${hub.fy}. They stay in every total here`));
    assert.match(methods, /<section class="block" id="counts" aria-labelledby="counts-h">\n<h2 id="counts-h">How the counts differ<\/h2>/);
    assert.match(methods, /<section class="block" id="ccn" aria-labelledby="ccn-h">\n<h2 id="ccn-h">Hospitals as CMS listed them<\/h2>/);

    // Methods counts the hospital pages from data: every master hospital, the dollar file's plus the outside ones.
    const { outside: outsideHospitals } = hubModel();
    const allPages = hubHospitals(hub).length + outsideHospitals.length;
    const listedOutside = outsideHospitals.filter((h) => { const { hacrp, hrrp } = hub.master.get(h.ccn).programs; return hacrp.inProgram || hrrp.inProgram; }).length;
    assert.equal(allPages, hub.master.size, 'a page for every master hospital');
    assert.ok(text.includes(`Every hospital in CMS’s newest Care Compare hospital file, its inpatient payment impact file or the penalty program files this site uses has a page here: ${k(allPages)} in all, ${k(outsideHospitals.length - listedOutside)} of them outside Medicare’s penalty programs.`), 'the hospital pages count');
    // Outside the penalty programs: no program's file lists it, recounted from the master's own program flags.
    assert.ok(listedOutside > 0 && listedOutside < outsideHospitals.length, 'some outside pages are for hospitals a program file lists');

    const notFound = read('404.html');
    assert.match(notFound, /href="\/"/);
    assert.match(notFound, /href="\/hacrp\/"/);
    assert.ok(notFound.includes(escapeHtml(fillCopy(COPY, 'notFoundHospitals'))), 'the line on which hospitals have pages here');
    assert.ok(!/Hospital pages here are for the hospitals in CMS.s program files/.test(textOf(notFound)), '404 no longer limits the pages to the program files\' hospitals');
    assert.match(textOf(notFound), /Most hospitals have a page here, but rehabilitation hospitals and most long-term care hospitals don.t/);
    assert.ok(!notFound.includes(escapeHtml(fillCopy(SHARED, 'notInHrrp'))), 'not the Readmissions-only line');
    // Served at every missing address, it has none of its own: no canonical link, no og:url, no page in the feedback link.
    assert.doesNotMatch(notFound, /rel="canonical"|og:url/);
    assert.ok(notFound.includes(`href="${escapeHtml(feedbackHref({ siteName: SITE.name }))}"`));

    assert.ok(notFound.includes(NOINDEX), 'the 404 page is never indexed');
    for (const text of [home, methods]) assert.ok(!text.includes(NOINDEX), 'a released hub\'s pages may be indexed');
    for (const text of [home, methods, notFound]) {
      assert.equal(text.match(/<h1[\s>]/g)?.length, 1);
    }

    assert.equal(read('robots.txt'), 'User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\n\nSitemap: https://paidandpenalized.org/sitemap.xml\n');
    assert.ok(existsSync(join(dir, 'llms.txt')), 'llms.txt is written');
    const sitemap = read('sitemap.xml');
    assert.match(sitemap, /<loc>https:\/\/paidandpenalized\.org\/hacrp\/<\/loc>/);
    assert.match(sitemap, /<loc>https:\/\/paidandpenalized\.org\/hacrp\/hospital\/990001\/<\/loc>/);
    assert.equal(sitemap.match(/<url>/g).length, ctx.indexable.length);
  }));

// The hub built whole from the real model, in the given env; fn gets the context and a reader of its files.
const withRealHub = (env, fn) => withTemp('pp-hub-all-', async (dir) => {
  const ctx = createContext({ outDir: dir, env, assets: ASSETS });
  await generateHub(ctx, { correctionsDir: join(dir, 'no-corrections'), released: true });
  return fn(ctx, (path) => readFileSync(join(dir, path, 'index.html'), 'utf8'));
});

// An outside hospital no CMS file names (the master's stand-in name) stays out, as on the Readmissions site.
test('generateHub: in production, Maryland and outside pages are indexable and in the sitemap; no-inputs pages and unnamed outside hospitals are not', () =>
  withRealHub('production', (ctx) => {
    const { hospitals, outside } = hubModel();
    const listed = new Set(ctx.indexable);
    const kinds = {
      maryland: hospitals.filter((h) => h.status === 'maryland'), noInputs: hospitals.filter((h) => h.status === 'no-inputs'),
      named: outside.filter((h) => cmsNamed(h.name, h.ccn)), unnamed: outside.filter((h) => !cmsNamed(h.name, h.ccn)),
    };
    for (const [kind, rows] of Object.entries(kinds)) assert.ok(rows.length > 0, `the data has ${kind} hospitals`);
    const wrong = (rows, want) => rows.filter((h) => listed.has(hospitalPathOf('hub', h.ccn)) !== want).length;
    assert.equal(wrong(kinds.maryland, true), 0, 'Maryland pages in the sitemap');
    assert.equal(wrong(kinds.named, true), 0, 'outside pages in the sitemap');
    assert.equal(wrong(kinds.noInputs, false), 0, 'no-inputs pages out of it');
    assert.equal(wrong(kinds.unnamed, false), 0, 'unnamed outside hospitals out of it');
    const text = (h) => readFileSync(join(ctx.outDir, hospitalPathOf('hub', h.ccn), 'index.html'), 'utf8');
    assert.ok(!text(kinds.maryland[0]).includes(NOINDEX), 'a Maryland page carries no noindex');
    assert.ok(!text(kinds.named[0]).includes(NOINDEX), 'an outside page carries no noindex');
    assert.ok(text(kinds.noInputs[0]).includes(NOINDEX), 'a no-inputs page is noindex');
    assert.ok(kinds.unnamed.every((h) => text(h).includes(NOINDEX)), 'an unnamed outside hospital\'s page is noindex');
  }));

// The rule is one for every hub hospital page: a dollar-file hospital with the master's stand-in name stays out too.
test('generateHub: a hospital with an estimate whose name no CMS file gives (a synthetic stand-in) is noindex and out of the sitemap', () =>
  withTemp('pp-hub-standin-', async (dir) => {
    const ctx = createContext({ outDir: dir, env: 'production', assets: ASSETS });
    const { hub, hospitals } = hubModel();
    const real = hospitals.find((h) => h.est && cmsNamed(h.name, h.ccn));
    assert.ok(real, 'the data has an estimated hospital');
    const standIn = { ...real, name: `Hospital ${real.ccn} (name not in CMS files)` };
    assert.equal(cmsNamed(standIn.name, standIn.ccn), false, 'the stand-in is the master\'s');
    await generateHub(ctx, { correctionsDir: join(dir, 'no-corrections'), hospitals: [standIn], master: hub.master, released: true });
    const path = hospitalPathOf('hub', standIn.ccn);
    assert.ok(readFileSync(join(dir, path, 'index.html'), 'utf8').includes(NOINDEX), 'its page is noindex');
    assert.ok(!ctx.indexable.includes(path), 'and not in the sitemap');
  }));

// One preview build for both checks: every master CCN has a page, and none is indexable outside production.
test('generateHub, in a non-production build: every master CCN has /hospital/<ccn>/index.html, and every one is noindex', () =>
  withRealHub('preview', (ctx) => {
    const { hub } = hubModel();
    const pathOf = (ccn) => join(ctx.outDir, hospitalPathOf('hub', ccn), 'index.html');
    const missing = [...hub.master.keys()].filter((ccn) => !existsSync(pathOf(ccn)));
    assert.equal(missing.length, 0, `${missing.length} master hospitals have no page`);
    const open = [...hub.master.keys()].filter((ccn) => !readFileSync(pathOf(ccn), 'utf8').includes(NOINDEX));
    assert.equal(open.length, 0, `${open.length} hospital pages are indexable`);
    assert.equal(ctx.indexable.filter((p) => p.startsWith('/hospital/')).length, 0);
  }));

test('released: false: no hub page is indexable in production, and the sitemap lists none', () =>
  withTemp('pp-hub-unreleased-', async (dir) => {
    const ctx = createContext({ outDir: dir, env: 'production', assets: ASSETS });
    await generateHub(ctx, { correctionsDir: join(dir, 'no-corrections'), released: false });
    assert.deepEqual(ctx.indexable, []);
    for (const f of ['index.html', 'methods/index.html', 'terms/index.html']) assert.ok(readFileSync(join(dir, f), 'utf8').includes(NOINDEX), f);
    assert.doesNotMatch(readFileSync(join(dir, 'sitemap.xml'), 'utf8'), /<url>/);
  }));

test('every hub page holds the family search in its bar, over the search\'s own asset, and loads its script', () =>
  withTemp('pp-hub-search-', async (dir) => {
    const ctx = createContext({ outDir: dir, env: 'production', assets: ASSETS });
    await generateHub(ctx, { correctionsDir: join(dir, 'no-corrections'), hospitals: [] });
    const paths = ['/', ...Object.values(SITE.pages), ...PLACEHOLDER_PROGRAMS.map((p) => p.path)];
    const files = [...paths.map((path) => [path, join(dir, path, 'index.html')]), ['not found', join(dir, '404.html')]];
    const box = String(hubSearchForm(ASSETS.shell.searchUrl));
    assert.match(box, /^<form class="omni" id="omni" role="search" aria-label="Search hospitals and states" data-src="\/assets\/hub-search\.test\.json" data-hub hidden>/);
    for (const [path, file] of files) {
      const text = readFileSync(file, 'utf8');
      const header = headerOf(text);
      // In the bar's end, between the phone's find button and the theme toggle; the only search on the page but the front
      // page, whose story's last step holds a second over the same asset (hub/test/home.test.js).
      assert.ok(header.includes(box), `${path}: the family search in the bar`);
      assert.ok(header.indexOf('class="fam__find"') < header.indexOf(box) && header.indexOf(box) < header.indexOf('class="theme-toggle"'), `${path}: search between the find button and the toggle`);
      assert.equal(text.match(/role="search"/g).length, path === '/' ? 2 : 1, `${path}: its searches`);
      assert.ok(text.includes(`<script type="module" src="${ASSETS.js['hub-search']}"></script>`), `${path}: loads the family search's script`);
      assert.doesNotMatch(header, /data-hospital|<p class="chip" data-chip>/, `${path}: follows no hospital of its own`);
    }
  }));

test('an empty sitemap is a valid empty urlset; a path that is not a plain site path is refused', () => {
  assert.doesNotMatch(sitemapXml([]), /<url>/);
  assert.match(sitemapXml([]), /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">\n<\/urlset>\n$/);
  for (const bad of ['hacrp/', '/a b/', '/x?y', '/<x>/', 'https://elsewhere.example/']) assert.throws(() => sitemapXml([bad]), RangeError, bad);
});

// ---------- the policy pages ----------
// Each page's path, title, and the stem its copy keys start with (termsBrief1, termsWhatHeading, ...).
const POLICY = [
  { path: '/terms/', title: SHARED.termsLink, stem: 'terms' },
  { path: '/privacy/', title: SHARED.privacy, stem: 'privacy' },
  { path: '/about/', title: SHARED.about, stem: 'about' },
  { path: '/accessibility/', title: SHARED.accessibility, stem: 'a11y' },
  { path: '/corrections/', title: SHARED.corrections, stem: 'corrections' },
];

// Builds the hub once in production mode and hands fn a reader for its files. Two sites, a program's and a scenario's,
// have given their dates (for /corrections/) and the corrections folder is one that does not exist, so the log is empty
// whatever the repo holds.
const withHub = (fn) => withTemp('pp-hub-policy-', async (dir) => {
  const ctx = createContext({ outDir: dir, env: 'production', assets: ASSETS });
  const updated = new Map([['hacrp', { cmsReleased: '2026-08-13', changed: '2026-10-22' }], ['work-requirement', { cmsReleased: '2026-10-05', changed: '2026-11-10' }], ['team', { cmsReleased: '2026-11-12', changed: '2026-11-19' }]]);
  await generateHub(ctx, { updated, correctionsDir: join(dir, 'no-corrections'), hospitals: [], released: true });
  return fn((f) => readFileSync(join(dir, f, 'index.html'), 'utf8'));
});

const briefKeys = (prefix) => Object.keys(COPY).filter((k) => new RegExp(`^${prefix}\\d+$`).test(k));
// The page's sections' ids, and the ids its index links to, in order.
const sectionIds = (page) => [...tags(page, { names: ['section'] })].filter(({ attrs }) => attrs.class === 'doc__sec').map(({ attrs }) => attrs.id);
const indexLinks = (page) => [...tags(page.match(/<nav class="doc__toc"[\s\S]*?<\/nav>/)[0], { names: ['a'] })].map(({ attrs }) => attrs.href.replace(/^#/, ''));

test('each policy page has one h1, the brief as a record card, an index of its sections and the hub\'s robots', () =>
  withHub((read) => {
    for (const { path, title, stem } of POLICY) {
      const text = read(path);
      assert.equal(text.match(/<h1[\s>]/g)?.length, 1, path);
      assert.match(text, new RegExp(`<h1[^>]*>${escapeHtml(title)}</h1>`), path);
      assert.ok(!text.includes(NOINDEX), `${path}: a released hub's policy page may be indexed`);
      assert.match(text, /<link rel="canonical" href="https:\/\/paidandpenalized\.org\/[a-z]+\/">/, path);
      // The card: the record's title bar, then one field per brief line, in order.
      const card = text.match(/<div class="form pol__brief"[^>]*>[\s\S]*?<\/div>\s*<\/header>/)?.[0];
      assert.ok(card, `${path} has the brief card`);
      assert.ok(card.includes(COPY.briefTitle), path);
      const lines = briefKeys(`${stem}Brief`);
      assert.ok(lines.length >= 3 && lines.length <= 5, `${path}: three to five brief lines`);
      assert.equal(card.match(/class="field /g)?.length, lines.length, path);
      // The index names the page's sections: its links are exactly their ids, in order, and each id is unique.
      const ids = sectionIds(text);
      assert.ok(ids.length >= 3, path);
      assert.equal(new Set(ids).size, ids.length, `${path}: section ids are unique`);
      assert.ok(ids.every((id) => /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)), `${path}: ids are short, lowercase, hyphenated`);
      assert.deepEqual(indexLinks(text), ids, path);
      assert.match(text, new RegExp(`<nav class="doc__toc" aria-label="${escapeHtml(COPY.indexLabel)}">`), path);
      for (const id of ids) assert.match(text, new RegExp(`<h2 class="doc__h" id="${id}-h">`), `${path}#${id} has its heading`);
      assert.doesNotMatch(text, /\sstyle=/, `${path}: no inline style (a strict CSP comes)`);
      assert.doesNotMatch(text, /<figure|<svg/, `${path}: no figures`);
    }
  }));

const textOfKey = (key) => copyText(COPY[key]);

test('every word of the five pages\' copy shows on its page, and the feedback link in its words is prefilled with the page', () =>
  withHub((read) => {
    for (const { path, stem } of POLICY) {
      const text = read(path);
      const words = textOf(text);
      // The corrections line for a site built from several CMS files (TEAM, released) shows like every other key.
      const keys = Object.keys(COPY).filter((k) => k.startsWith(stem));
      for (const key of keys) {
        if (key.endsWith('Description')) { assert.ok(text.includes(escapeHtml(textOfKey(key))), `${path}: ${key}`); continue; }
        // The longest stretch of the sentence between its placeholders is enough to know the key was used.
        const stretch = textOfKey(key).split(/\{\w+\}/).map((x) => x.trim()).reduce((a, b) => (b.length > a.length ? b : a), '');
        assert.ok(words.includes(stretch), `${path}: ${key} is not on the page`);
      }
      assert.doesNotMatch(words, /\{\w+\}/, `${path}: a placeholder left unfilled`);
      // Where its words call for the form (not privacy's, which describes the footer's link), the link is the prefilled one.
      const href = feedbackHref({ siteName: SITE.name, pageUrl: SITE.origin + path });
      if (keys.some((k) => textOfKey(k).includes('{feedback}'))) assert.ok(text.includes(String(externalLink(href, COPY.feedbackForm))), `${path}: feedback link`);
    }
  }));

test('/about/ links the byline\'s profile', () =>
  withHub((read) => {
    assert.ok(read('/about/').includes(String(externalLink(SITE.linkedin, COPY.linkedinLink))));
  }));

test('/terms/ links the definition of "estimate", the corrections page and the license values', () =>
  withHub((read) => {
    const terms = read('/terms/');
    assert.ok(terms.includes(`<a href="/methods/#estimate">${COPY.estimateLink}</a>`));
    assert.ok(terms.includes(`<a href="/corrections/">${SHARED.corrections}</a>`));
    assert.ok(textOf(terms).includes(fillCopy(COPY, 'termsReuse', { contentLicense: SITE.license.content.name, codeLicense: SITE.license.code.name })));
  }));

test('/privacy/ links the two services\' policies and names no retention period', () =>
  withHub((read) => {
    const privacy = read('/privacy/');
    for (const [href, name] of [[CLOUDFLARE_PRIVACY_URL, COPY.cloudflarePolicy], [GOOGLE_PRIVACY_URL, COPY.googlePolicy]]) {
      assert.ok(privacy.includes(String(externalLink(href, name))), name);
    }
    // The page's own words (its sections and brief lines, not the numbers that count them) say nothing of how long anything is kept.
    const words = textOf(privacy.match(/<div class="doc__main">[\s\S]*<\/article>/)[0]) + briefKeys('privacyBrief').map((k) => COPY[k]).join(' ');
    assert.doesNotMatch(words, /\d|\b(retain|retained|retention|delete|deleted|deletion|erase|erased)\b|\b(days?|weeks?|months?|years?)\b/i);
  }));

// The one thing a page keeps in the browser is the light/dark choice, for the visit (web/client/theme-store.js), and the
// privacy page says so, beside its words on cookies.
test('/privacy/ says the light/dark choice is the one thing kept in the browser, for the visit, and is sent nowhere', () =>
  withHub((read) => {
    const reading = textOf(read('/privacy/').match(/<section[^>]*id="reading"[\s\S]*?<\/section>/)[0]).replace(/’/g, "'").trim();
    assert.ok(reading.includes('It sets no cookies, has no accounts and shows no ads.'), reading);
    // The owner's own words.
    assert.ok(reading.endsWith('Your choice between light and dark mode is remembered by the browser for your visit; it is not shared beyond that visit.'), reading);
  }));

test('/accessibility/ names the WCAG version from its constant', () =>
  withHub((read) => {
    const a11y = textOf(read('/accessibility/'));
    assert.ok(a11y.includes(`WCAG ${WCAG_VERSION} at level AA`));
    assert.ok(a11y.includes(`(WCAG) ${WCAG_VERSION} at level AA`));
  }));

// ---------- the template ----------
const ARGS = (over = {}) => ({
  path: '/x/', title: 'T', description: 'D', brief: ['one', 'two', 'three'],
  sections: [{ id: 'a', heading: 'A', body: html`<p>a</p>` }, { id: 'b-c', heading: 'B', body: html`<p>b</p>` }],
  assets: ASSETS, robots: 'noindex', ...over,
});

test('policyPage lays out the title, the card and the sections, escaping every line it is given', () => {
  const text = policyPage(ARGS({ brief: ['a < b', raw('<em>safe</em>')] }));
  assert.match(text, /a &lt; b/);
  assert.match(text, /<em>safe<\/em>/);
  assert.match(text, /<title>T · Paid &amp; Penalized<\/title>/);
  assert.match(text, /<a href="#a">/);
  assert.match(text, /<a href="#b-c">/);
});

test('policyPage refuses an empty brief, no sections, a section id that is not a plain slug or repeats, and an unescaped body', () => {
  assert.throws(() => policyPage(ARGS({ brief: [] })), TypeError);
  assert.throws(() => policyPage(ARGS({ sections: [] })), TypeError);
  for (const id of ['', 'A', 'a b', '-a', 'a-', 'a--b', '1a', 'a_b', 'a"b']) {
    assert.throws(() => policyPage(ARGS({ sections: [{ id, heading: 'A', body: html`<p>a</p>` }] })), RangeError, JSON.stringify(id));
  }
  assert.throws(() => policyPage(ARGS({ sections: [{ id: 'a', heading: 'A', body: html`<p>a</p>` }, { id: 'a', heading: 'B', body: html`<p>b</p>` }] })), RangeError);
  assert.throws(() => policyPage(ARGS({ sections: [{ id: 'a', heading: 'A', body: '<p>a</p>' }] })), TypeError);
});

// The hub's statements about the site that wait on the work-requirement site (a verdict still "pending" in the register's
// last section) must be true before that site is released: releasing it fails here until each one is.
test('the work-requirement site is not released while any hub statement about the site is still pending', () => {
  const register = readFileSync(new URL('../CLAIMS.md', import.meta.url), 'utf8');
  const section = register.slice(register.indexOf('## Statements about this site'));
  const rows = section.split('\n').filter((line) => line.startsWith('| ') && !line.startsWith('| statement |'));
  assert.ok(rows.length > 10, `${rows.length} statements`);
  const pending = rows.filter((line) => /pending/i.test(line.split(' | ').at(-1)));
  if (SITE.sites['work-requirement'].released) assert.deepEqual(pending, [], 'statements still pending at release');
});
