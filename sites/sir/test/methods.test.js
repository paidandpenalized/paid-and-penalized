// The infections Methods page (/infections/methods/): its twelve sections in order beside a contents list that links each,
// every pin the SIR file names listed with its date and hash, every number on it from the SIR file (through the program
// page's view), the manifest or a named constant, every claim it cites resolving to a checked row of the register, and each
// citation it prints the source that row names. Failures print counts, sections and keys, never a hospital.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REPO_ROOT } from '../../../pipeline/files.js';
import { textOf } from '../../../pipeline/site/html.js';
import { ASSETS, testAssets } from '../../../pipeline/test/helpers.js';
import { BED_BAND_EDGES } from '../../../engine/js/peers.js';
import { DEFAULT_SKIP_STATE } from '../../../web/skip-state.js';
import { count, decimal, isoDate, pct, placeText, shortIsoDate } from '../../../web/render/format.js';
import {
  CALENDAR, CI_LEVEL, EXCESS_REACH, FOOTNOTES, HACRP_CUT, HACRP_PSI, HERO_CLIP, HVBP_MAX_POINTS, MAP_OVER, MAP_UNDER, MEASURES, PEER_MAX, SAFETY_WEIGHT, TPS_MAX, iso,
} from '../web/constants.js';
import { COPY as SITE_COPY } from '../web/copy.js';
import { loadAtlas, loadSir, loadSources } from '../web/data.js';
import { CLAIM_SOURCE, HASH_NAME, SOURCES } from '../web/methods/cites.js';
import { COPY } from '../web/methods/copy.js';
import { endBinCount, outsideCounts, pinDate, ratingCounts, reasonRows, sirCheck, sourceGroups, stateCounts } from '../web/methods/facts.js';
import { methodsPage } from '../web/pages/methods.js';
import { SECTIONS } from '../web/pages/parts.js';
import { programView } from '../web/view.js';

const sir = loadSir();
const view = programView(sir, { atlas: loadAtlas() });
const sources = loadSources(sir);
const page = String(methodsPage({ view, sources, robots: null, assets: testAssets({ sheets: { ...ASSETS.sheets, sir: '/assets/sir.test.css' } }) }));
const words = (markup) => textOf(String(markup)).replace(/\s+/g, ' ').trim();
const main = /<main[\s\S]*?<\/main>/.exec(page)[0];
const sectionMarkup = (id) => {
  const m = new RegExp(`<section class="doc__sec" id="${id}"[\\s\\S]*?</section>`).exec(page);
  assert.ok(m, `section #${id}`);
  return m[0];
};
// A citation is always the last thing in its paragraph, list item, cell or caption.
const CITES = /<span class="sirm__cite">[\s\S]*?(?=<\/p>|<\/li>|<\/td>|<\/caption>)/g;
const IDS = ['sources', 'sir', 'baseline', 'no-ratio', 'ratings', 'over', 'rate', 'places', 'money', 'example', 'limits', 'code'];

test('the sections, in order, each with its heading and words, beside a contents list that links each', () => {
  const at = IDS.map((id) => page.indexOf(`<section class="doc__sec" id="${id}"`));
  assert.ok(at.every((i) => i > 0), IDS.filter((_, k) => at[k] < 0).join(', '));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  for (const id of IDS) {
    assert.ok(page.includes(`<a href="#${id}">`), `contents: #${id}`);
    assert.ok(words(sectionMarkup(id)).length > 200, `#${id} has words`);
  }
  assert.equal(page.match(/<h1[ >]/g).length, 1);
  assert.match(page, /<link rel="stylesheet" href="\/assets\/sir\.test\.css">/);
});

test('every pin the SIR file names is listed once, with its hash, its fetch date and the date its source gives', () => {
  const groups = sourceGroups(sources);
  assert.equal(groups.hai.length + groups.other.length + groups.shared.length, sir.sources.length);
  const markup = sectionMarkup('sources');
  for (const e of sources) {
    const at = markup.indexOf(`<code>${e.sha256.slice(0, 16)}</code>`);
    assert.ok(at > 0, `${e.id}: its hash`);
    const row = markup.slice(markup.lastIndexOf('<tr>', at), markup.indexOf('</tr>', at));
    assert.ok(row.includes(shortIsoDate(e.retrieved)), `${e.id}: fetched`);
    const d = pinDate(e);
    if (d) assert.ok(row.includes(shortIsoDate(d.date)), `${e.id}: its date`);
  }
  // Each year's two infection files sit together, oldest year first.
  const years = groups.hai.map((e) => Number(/cy(\d{4})$/.exec(e.id)[1]));
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  assert.equal(new Set(years).size * 2, years.length);
});

test('the footnote table counts every measure with no ratio once, by the words the page shows it with', () => {
  const { rows, entries, missing } = reasonRows(view);
  assert.equal(entries, view.hospitals.length * MEASURES.length);
  const all = view.hospitals.flatMap((h) => Object.values(h.m)).filter(Boolean);
  assert.equal(missing, all.filter((e) => e.sir === null).length);
  assert.equal(rows.filter((r) => r.code !== FOOTNOTES.noLower).reduce((s, r) => s + r.n, 0), missing);
  assert.equal(rows.find((r) => r.code === FOOTNOTES.noLower).n, all.filter((e) => e.sir !== null && e.obs === 0).length);
  assert.ok(rows.find((r) => r.few).n > 0, 'some measures have fewer than one infection predicted');
});

test('every ratio on the page matches reported over predicted to half a unit of the third decimal', () => {
  const c = sirCheck(view);
  assert.ok(c.n > 0);
  assert.equal(c.k, c.n);
});

// The numbers a reader sees (citations dropped: they are references, held in methods/cites.js; each hash's start, checked
// above; the contents' section numbers; the code's paths), as digit runs, each from the SIR file, the manifest or a constant.
const digitRuns = (text) => text.match(/\d+(?:[.,]\d+)*/g) ?? [];
test('every Methods number is from data or a constant', () => {
  const { meta, example: ex, hacrp, hvbp, totals } = view;
  const e = ex.m.cdiff;
  const rc = reasonRows(view);
  const rate = ratingCounts(view);
  const out = outsideCounts(view);
  const st = stateCounts(view);
  const check = sirCheck(view);
  const weight = SAFETY_WEIGHT * TPS_MAX;
  const sec = (d) => [d.start, d.end].flat();
  const shown = [
    meta.cy, meta.baseline, meta.old, meta.prior, isoDate(meta.released), isoDate(meta.window.start), isoDate(meta.window.end), count(meta.fileN - totals.hospitals), ...SECTIONS.map((_, i) => i + 1),
    ...view.trend.cdiff.map((r) => r.year), view.gapYear, count(totals.hospitals), count(check.n),
    ...sources.flatMap((s) => [s.title, shortIsoDate(s.retrieved), pinDate(s) && shortIsoDate(pinDate(s).date)]), HASH_NAME,
    count(e.obs), decimal(e.pred, 3), decimal(e.pred, 1), decimal(e.sir, 3), decimal(e.lo, 3), decimal(e.hi, 3), count(ex.beds),
    ...Object.values(view.break).flatMap((b) => [count(b.n), decimal(b.medBefore, 3), decimal(b.medAfter, 3)]),
    count(rc.entries), count(rc.missing), ...rc.rows.flatMap((r) => [count(r.n), r.code]), ...Object.values(FOOTNOTES), '1.0',
    pct(CI_LEVEL / 100, 0), ...Object.values(rate).map(count),
    ...view.measures.map((m) => pct(m.within1, 0)), decimal(EXCESS_REACH - 0.5, 1), count(endBinCount(view)), count(HERO_CLIP),
    ...MEASURES.map((m) => count(m.per)), ...BED_BAND_EDGES.flatMap((b) => [count(b), count(b - 1)]), decimal(PEER_MAX, 1),
    count(st.n), count(st.none), ...MAP_UNDER.map((x) => decimal(x, 1)), ...MAP_OVER.map((x) => decimal(x, 1)),
    pct(HACRP_CUT, 0), HACRP_PSI, count(hacrp.cut), hacrp.fy, count(hacrp.cut - hacrp.drivers.PSI90),
    pct(SAFETY_WEIGHT, 0), count(HVBP_MAX_POINTS), count(weight), count(TPS_MAX), count(ex.vbp.sum), count(ex.vbp.n),
    decimal((ex.vbp.sum / (HVBP_MAX_POINTS * ex.vbp.n)) * weight, 1), decimal(hvbp.most, 1), decimal(hvbp.mostAlone, 1), decimal(hvbp.median, 1), count(hvbp.points.length), hvbp.fy,
    ...CALENDAR.flatMap((r) => [r.fy, r.release, r.data.baseline, ...sec(r.data), ...(r.pay ? sec(r.pay) : []), ...(r.baselinePeriod ? sec(r.baselinePeriod) : [])]),
    ...CALENDAR.filter((r) => r.pay).flatMap((r) => [r.pay.start, r.pay.end].map((date) => shortIsoDate(iso(date)))),
    ...Object.values(out.byKind).map(count), count(out.n), count(out.territories), count(out.maryland),
    ...view.exampleSteps.map(count), ex.name, placeText(ex),
  ].filter((x) => x !== null && x !== undefined).map(String);
  const allowed = new Set(shown.flatMap(digitRuns));
  const reading = main.replace(CITES, '').replace(/<span class="doc__toc-n">[^<]*<\/span>/g, '').replace(/<code>[^<]*<\/code>/g, '').replace(/<a [^>]*href="[^"]*"/g, '<a');
  const stray = [...new Set(digitRuns(words(reading)))].filter((n) => !allowed.has(n));
  assert.deepEqual(stray, [], 'numbers on the Methods page with no source in the file, the manifest or a constant');
});

const register = new Map(readFileSync(`${REPO_ROOT}sites/sir/CLAIMS.md`, 'utf8').split('\n').filter((l) => /^\| SIR-\d+ \|/.test(l)).map((l) => {
  const cells = l.split('|').slice(1, -1).map((c) => c.trim());
  return [cells[0], cells];
}));

test('every claim the Methods copy cites resolves to a checked row, and its citation is the source that row names', () => {
  for (const [key, { claim }] of Object.entries(COPY)) {
    for (const id of [claim].flat().filter(Boolean)) {
      assert.ok(register.has(id), `${key}: ${id} has no row`);
      assert.match(register.get(id)[4], /^\d{4}-\d{2}-\d{2}$/, `${key}: ${id} checked`);
      assert.ok(CLAIM_SOURCE[id], `${key}: ${id} has no source in methods/cites.js`);
    }
  }
  for (const [id, key] of Object.entries(CLAIM_SOURCE)) {
    assert.ok(register.has(id), `${id}: in cites.js, not the register`);
    assert.equal(SOURCES[key].href, register.get(id)[2], `${id}: cites.js's source is its row's`);
  }
  // Every source the page prints is one of cites.js's, and each section that explains a rule cites one.
  const hrefs = new Set(Object.values(SOURCES).map((s) => s.href));
  for (const m of main.matchAll(CITES)) {
    for (const [, href] of m[0].matchAll(/href="([^"]+)"/g)) assert.ok(hrefs.has(href.replace(/&amp;/g, '&')), `a citation not in cites.js: ${href}`);
  }
  for (const id of ['sir', 'baseline', 'no-ratio', 'ratings', 'rate', 'places', 'money', 'limits']) assert.match(sectionMarkup(id), /class="sirm__cite"/, `#${id} cites a source`);
});

test('the site copy the Methods page shares carries no claim the page cannot cite', () => {
  for (const key of ['mCdiffLong', 'everyNoEffect', 'everyMaryland', 'fnFew', 'fn13']) {
    for (const id of [SITE_COPY[key].claim].flat().filter(Boolean)) assert.ok(CLAIM_SOURCE[id], `${key}: ${id}`);
  }
});

test('the example rule first drops the state no page picks a hospital from (web/skip-state.js), as the engine\'s rule does', () => {
  const py = readFileSync(`${REPO_ROOT}engine/py/pp_engine/sir.py`, 'utf8');
  assert.match(py, new RegExp(`^SKIP_STATE = "${DEFAULT_SKIP_STATE}"$`, 'm'), 'the engine skips the pages\' state');
  assert.match(py, /^EXAMPLE_RULE = \(\n {4}\("outside SKIP_STATE"/m, 'as the rule\'s first step');
  assert.notEqual(view.example.state, DEFAULT_SKIP_STATE);
});

test('the example rule lists a count for each of its steps, and the calendar a row for each of its entries', () => {
  const steps = /<ol class="sirm-steps__list">[\s\S]*?<\/ol>/.exec(main)[0];
  assert.deepEqual([...steps.matchAll(/<span class="sirm-steps__n">([^<]*)<\/span>/g)].map((m) => m[1]), view.exampleSteps.map(count));
  const cal = /<table class="gb sirm__table sirm__cal"[^>]*>[\s\S]*?<\/table>/.exec(main)[0];
  assert.equal((cal.match(/<tr>/g) ?? []).length, CALENDAR.length + 1);
});
