// The hub: the family's front page (hub/home/: the masthead and the story, built from the dollar estimates), the
// methods stub, the policy pages (Terms, privacy, About, accessibility, and corrections with its log), a placeholder
// page per program with no page here and the physician-advisor page's (coming.js), every hospital's page across the
// programs (hospital/page.js), the not-found page, and the three files crawlers read: robots.txt, sitemap.xml and
// llms.txt. It runs last, so the sitemap lists every indexable page the sites before it emitted. The hub's own pages
// stay noindex until the hub is released.
import { REPO_ROOT } from '../pipeline/files.js';
import { cmsNamed } from '../pipeline/master.js';
import { ownershipRows } from '../pipeline/ownership.js';
import { NOT_FOUND_PATH } from '../pipeline/site/address.js';
import { MAP_KIT_STYLE } from '../pipeline/site/assets.js';
import { robotsFor } from '../pipeline/site/context.js';
import { COPY as SHARED } from '../web/copy.js';
import { counter } from '../web/charts/figure.js';
import { fillCopy, printout } from '../web/render/components.js';
import { absLogPct, count, pct } from '../web/render/format.js';
import { escapeHtml, html } from '../web/render/html.js';
import { externalLink } from '../web/render/layout.js';
import { OWNERSHIP_ANCHOR, OWNERSHIP_CSV_PATH, ownershipCsv, ownershipNote } from '../web/ownership.js';
import { VBP_WITHHOLD_PCT, rulePercent } from '../web/programs.js';
import { PHYSICIAN_ADVISORS_PATH, PLACEHOLDER_PROGRAMS, SITE, hospitalPathOf, programById } from '../web/site.js';
import { rangeShare } from '../engine/js/dollars/ranges.js';
import { endedBy } from '../web/render/closed.js';
import { CLOUDFLARE_PRIVACY_URL, GOOGLE_PRIVACY_URL, WCAG_VERSION } from './constants.js';
import { COPY } from './copy.js';
import { correctionsContent, readCorrections } from './corrections.js';
import { advisorsPage, comingPage } from './coming.js';
import { hubModel } from './data.js';
import { llmsTxt } from './llms.js';
import { homePage } from './home/page.js';
import { hospitalPage, outsidePage } from './hospital/page.js';
import { likeBlock, nearBlock, outsideFigureContext } from './hospital/outside-figures.js';
import { hacCounts, hrrpCounts, stateTotals, storyFacts } from './model.js';
import { ROWS } from './hospital/peers.js';
import { LINKS, feedbackLink, hubPage, para, section, sentence } from './parts.js';
import { policyPage } from './policy.js';

const PATH = /^\/[a-z0-9/-]*$/;

// A link to one family site, by its id in web/site.js.
function siteLink(id) {
  const { path, title, subtitle } = SITE.sites[id];
  return html`<a href="${path}">${title} <span class="short">(${subtitle})</span></a>`;
}
const SITE_IDS = Object.keys(SITE.sites);
// A family site's Methods page (each site keeps it at methods/ under its folder; the build's link check holds the
// address and the #dollars section to the pages built).
const programMethods = (id) => `${SITE.sites[id].path}methods/`;

// The front page (hub/home/page.js), from every hub hospital, their story's facts, the atlas's state shapes and the
// Readmissions site's year (data.js hubModel).
function home({ hospitals, facts, shapes, bands, hrrpFy, assets, robots }) {
  return homePage({ hospitals, facts, states: stateTotals(hospitals), shapes, bands, hrrpFy, assets, robots });
}

// The figures the back-test checks, as the Methods page's table lists them: the net, then each program's dollars in the
// hospital pages' order (hospital/peers.js ROWS), each with its band in the dollar file (bands.measures) and its name.
const CLOSE_ROWS = [{ measure: 'net', name: COPY.closeNet }, ...ROWS.map(({ id, key }) => ({ measure: key, name: programById(id).name }))];
// The table's lead paragraph's id: the table's name, so its scroll box on a phone is a named region.
const CLOSE_LEAD_ID = 'close-lead';

// A miss as the table and the words give it: a log ratio of estimate over cost report, as the percent above or below.
const missText = (x) => {
  const size = absLogPct(x, 0);
  if (!/[1-9]/.test(size)) return COPY.closeEven;
  return fillCopy(COPY, x > 0 ? 'closeAbove' : 'closeBelow', { pct: size });
};

// How close the dollar estimates are (bands: the dollar file's back-test): the check, a table of each figure's misses
// with a bar on one scale for all of them (from the lowest 10th percentile to the highest 90th, with the cost report's
// own value marked), what a hospital page's likely range is, the nation's total and the limits.
// Dollars in billions to the hundredth, as CMS states the value-based purchasing pool ("$1.79 billion"): money()'s one
// decimal would print CMS's figure and the modeled one too close to show the gap the sentence gives.
const billions = (x) => `$${(x / 1e9).toFixed(2)} billion`;

function closeSection(bands, pool, fy) {
  const share = pct(rangeShare(bands), 0);
  const rows = CLOSE_ROWS.map(({ measure, name }) => ({ name, ...bands.measures[measure].overall }));
  const lo = Math.min(0, ...rows.map((r) => r.p10));
  const hi = Math.max(0, ...rows.map((r) => r.p90));
  const at = (x) => ((x - lo) / (hi - lo)).toFixed(3);
  const middle = fillCopy(COPY, 'closeColMiddle', { share });
  // A figure's row: its name, then each value with its column's name (data-label, which a phone shows), then its bar.
  const row = (r) => {
    const band = fillCopy(COPY, 'closeMiddle', { low: missText(r.p10), high: missText(r.p90) });
    const bar = html`<span class="mt__bar" style="--lo:${at(r.p10)};--hi:${at(r.p90)};--at:${at(r.median)};--z:${at(0)}" aria-hidden="true"><span class="mt__z"></span></span>`;
    return html`<tr><th scope="row">${r.name}</th><td class="num" data-label="${COPY.closeColN}">${count(r.n)}</td><td class="num" data-label="${COPY.closeColMedian}">${missText(r.median)}</td><td class="num" data-label="${middle}">${band}</td><td class="mt__barc">${bar}</td></tr>`;
  };
  const table = printout(html`<table class="gb mt__close" aria-labelledby="${CLOSE_LEAD_ID}">
<thead><tr><th scope="col">${COPY.closeColFigure}</th><th scope="col" class="num">${COPY.closeColN}</th><th scope="col" class="num">${COPY.closeColMedian}</th><th scope="col" class="num">${middle}</th><th scope="col" class="mt__barh"><span class="vh">${COPY.closeColBar}</span></th></tr></thead>
<tbody>${rows.map(row)}</tbody>
</table>`);
  const lean = rows.every((r) => r.median > 0) ? ` ${COPY.closeLean}` : '';
  // closePool reads the modeled pool as the smaller one; a refresh where it isn't needs new copy, not a negative gap.
  if (!(pool.modeled <= pool.cms)) throw new Error(`modeled value-based purchasing pool ${pool.modeled} exceeds CMS's ${pool.cms}`);
  return html`<section class="block mt" id="close" aria-labelledby="close-h">
<h2 id="close-h">${COPY.closeHeading}</h2>
${para('closeCheck', {}, { fy: String(bands.fy), hospitals: count(bands.comparison.hospitals) })}<p id="${CLOSE_LEAD_ID}">${COPY.closeLead}</p>
${table}
<p class="mt__key">${fillCopy(COPY, 'closeKey', { share })}</p>
<p>${fillCopy(COPY, 'closeRange', { share })}${lean}</p>
${para('closeNation', {}, { ratio: pct(bands.national.ratio, 1) })}${para('closePool', {}, { fy: String(fy), cms: billions(pool.cms), withhold: rulePercent(VBP_WITHHOLD_PCT), n: count(pool.hospitals), modeled: billions(pool.modeled), gap: pct(1 - pool.modeled / pool.cms, 0) })}${para('closeLimits', { dollars: html`<a href="${programMethods('hacrp')}#backtest">${COPY.dollarsLink}</a>` }, { fy: String(bands.fy) })}</section>`;
}

// The family Methods page: what an estimate is, how close the dollar estimates are (closeSection, from the dollar file's
// back-test), how the hospital-acquired conditions and Readmissions counts differ from page to page (model.js hacCounts and
// hrrpCounts, over every hub hospital), and which hospital a figure belongs to.
function methods({ hospitals, fy, bands, vbpPool, hrrp, master, outside = [], assets, robots }) {
  const counts = hacCounts(hospitals);
  const readmissions = hrrpCounts(hospitals, { fy, hrrpFy: hrrp.fy, national: hrrp.national });
  const closed = hospitals.filter((h) => h.est && endedBy(master.get(h.ccn)?.inactive ?? null, fy)).length;
  // The counts a paragraph names, formatted.
  const of = (...keys) => Object.fromEntries(keys.map((k) => [k, count(counts[k])]));
  const body = html`<article class="wrap page">
<header class="page__head">
<h1>${SHARED.methods}</h1>
<p class="dek">${COPY.methodsIntro}</p>
</header>
<section class="block" id="estimate" aria-labelledby="estimate-h">
<h2 id="estimate-h">${COPY.estimateHeading}</h2>
<p>${COPY.estimateWhat}</p>
<p>${COPY.estimateHow}</p>
<p>${COPY.estimateNot}</p>
${para('methodsDollars', { dollars: html`<a href="${programMethods('hacrp')}#dollars">${COPY.dollarsLink}</a>` })}${para('methodsPrograms', { hacrp: html`<a href="${programMethods('hacrp')}">${SITE.sites.hacrp.title}</a>`, hrrp: html`<a href="${programMethods('hrrp')}">${SITE.sites.hrrp.title}</a>` })}</section>
${closeSection(bands, vbpPool, fy)}
<section class="block" id="counts" aria-labelledby="counts-h">
<h2 id="counts-h">${COPY.countsHeading}</h2>
${para('countsCms', {}, { ...of('yes', 'decidedYes', 'decided'), fy: String(fy) })}${para('countsEstimated', {}, { ...of('est', 'maryland', 'noInputs', 'priced', 'decidedYes'), unlistedEst: count(counts.hacUnlistedEst) })}${para('countsTotals', {}, of('est', 'headline'))}<p>${fillCopy(COPY, 'countsHrrp', { fy: String(fy), listed: count(readmissions.file.n), cut: count(readmissions.file.cut), est: count(readmissions.est), estCut: count(readmissions.estCut), other: count(readmissions.file.n - readmissions.est) })}${readmissions.newer ? ` ${fillCopy(COPY, 'countsHrrpNewer', { fy: String(hrrp.fy), listed: count(readmissions.newer.n), cut: count(readmissions.newer.cut) })}` : ''}</p>
${para('countsPages', {}, { all: count(hospitals.length + outside.length), outside: count(outside.filter((h) => !h.listed).length) })}
${closed > 1 ? para('countsClosed', {}, { n: count(closed), fy: String(fy) }) : closed === 1 ? para('countsClosedOne', {}, { fy: String(fy) }) : ''}</section>
<section class="block" id="ccn" aria-labelledby="ccn-h">
<h2 id="ccn-h">${COPY.ccnHeading}</h2>
${para('ccnText')}
<p id="${OWNERSHIP_ANCHOR}">${ownershipNote(ownershipRows())}</p></section>
${para('methodsAiPointer', { about: LINKS.ai })}</article>`;
  return hubPage({ title: `${SHARED.methods} · ${SITE.name}`, description: COPY.methodsDescription, path: SITE.pages.methods, robots, body, assets });
}

// ---------- the policy pages: their words (copy.js) and the links they fill in (parts.js); the layout is policy.js's ----------
// Each page's content: the title, description, brief lines and sections policyPage lays out, given what the build
// hands every page (deps): its feedback link, the corrections entries and the sites' dates.
const terms = ({ feedback }) => ({
  title: SHARED.termsLink,
  description: COPY.termsDescription,
  brief: [COPY.termsBrief1, COPY.termsBrief2, COPY.termsBrief3, COPY.termsBrief4],
  sections: [
    section('what', 'termsWhatHeading', para('termsWhat')),
    section('affiliation', 'termsAffiliationHeading', para('termsAffiliation')),
    section('numbers', 'termsNumbersHeading', para('termsNumbers'), para('termsEstimate', { estimate: LINKS.estimate })),
    section('advice', 'termsAdviceHeading', para('termsAdvice')),
    section('current', 'termsAsOfHeading', para('termsAsOf')),
    section('reuse', 'termsReuseHeading', para('termsReuse', {}, { contentLicense: SITE.license.content.name, codeLicense: SITE.license.code.name })),
    section('warranty', 'termsWarrantyHeading', para('termsWarranty')),
    section('questions', 'termsContactHeading', para('termsContact', { feedback, corrections: LINKS.corrections })),
  ],
});

const privacy = () => ({
  title: SHARED.privacy,
  description: COPY.privacyDescription,
  brief: [COPY.privacyBrief1, COPY.privacyBrief2, COPY.privacyBrief3, COPY.privacyBrief4, COPY.privacyBrief5],
  sections: [
    section('reading', 'privacyReadingHeading', para('privacyReading', { cloudflarePolicy: externalLink(CLOUDFLARE_PRIVACY_URL, COPY.cloudflarePolicy) })),
    section('counting', 'privacyCountingHeading', para('privacyCounting')),
    section('search', 'privacySearchHeading', para('privacySearch')),
    section('feedback', 'privacyFeedbackHeading', para('privacyFeedback', { googlePolicy: externalLink(GOOGLE_PRIVACY_URL, COPY.googlePolicy) }), para('privacyFeedback2')),
    section('patient-info', 'privacyPhiHeading', para('privacyPhi')),
    section('other-sites', 'privacyLinksHeading', para('privacyLinks')),
  ],
});

const about = ({ feedback }) => ({
  title: SHARED.about,
  description: COPY.aboutDescription,
  brief: [COPY.aboutBrief1, COPY.aboutBrief2, COPY.aboutBrief3, COPY.aboutBrief4],
  sections: [
    section('what', 'aboutWhatHeading', para('aboutWhat')),
    section('who', 'aboutWhoHeading', para('aboutWho', { linkedin: externalLink(SITE.linkedin, COPY.linkedinLink) })),
    section('coi', 'aboutCoiHeading', para('aboutCoi'), para('aboutCoi2'), para('aboutCoi3')),
    section('ai', 'aboutAiHeading', para('aboutAi')),
    section('contact', 'aboutContactHeading', para('aboutContact', { feedback })),
  ],
});

const accessibility = ({ feedback }) => ({
  title: SHARED.accessibility,
  description: COPY.a11yDescription,
  brief: [sentence('a11yBrief1', {}, { version: WCAG_VERSION }), COPY.a11yBrief2, COPY.a11yBrief3, COPY.a11yBrief4],
  sections: [
    section('standard', 'a11yTargetHeading', para('a11yTarget', {}, { version: WCAG_VERSION })),
    section('built-in', 'a11yBuiltHeading', para('a11yBuilt')),
    section('testing', 'a11yTestedHeading', para('a11yTested')),
    section('gaps', 'a11yGapsHeading', html`<ul class="pol__list">${['a11yGap1', 'a11yGap2', 'a11yGap3', 'a11yGap4'].map((key) => html`<li>${COPY[key]}</li>`)}</ul>
`),
    section('browsers', 'a11yBrowsersHeading', para('a11yBrowsers')),
    section('report', 'a11yReportHeading', para('a11yReport', { feedback })),
  ],
});

const POLICY_PAGES = [
  [SITE.pages.terms, terms], [SITE.pages.privacy, privacy], [SITE.pages.about, about],
  [SITE.pages.accessibility, accessibility], [SITE.pages.corrections, correctionsContent],
];

function notFound(assets, robots) {
  const body = html`<article class="wrap page">
<header class="page__head">
<h1>${COPY.notFoundTitle}</h1>
<p class="dek">${COPY.notFoundBody}</p>
<p class="note">${fillCopy(COPY, 'notFoundHospitals')}</p>
</header>
<ul class="links" role="list">
<li><a href="/">${COPY.notFoundHome}</a></li>
${SITE_IDS.map((id) => html`<li>${siteLink(id)}</li>
`)}</ul>
</article>`;
  return hubPage({ title: `${COPY.notFoundTitle} · ${SITE.name}`, description: COPY.notFoundBody, path: NOT_FOUND_PATH, address: null, robots, body, assets });
}

// paths: site-relative paths that may be indexed ("/hacrp/", …); only these go in the sitemap.
export function sitemapXml(paths) {
  for (const p of paths) if (!PATH.test(p)) throw new RangeError(`sitemap: bad path "${p}"`);
  const urls = paths.map((p) => `  <url><loc>${escapeHtml(SITE.origin + p)}</loc></url>\n`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`;
}

// Every crawler may read, index and use the pages (Cloudflare's Content-Signal: search, AI input and AI training).
export const robotsTxt = () => `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\nAllow: /\n\nSitemap: ${SITE.origin}/sitemap.xml\n`;

// A hospital page's robots value: the hub's (robots) where the page may be indexed (eligible) and a CMS file names the
// hospital, else never. A hospital no CMS file names (the master's stand-in name, pipeline/master.js cmsNamed) stays out of
// search engines until a file names it, as on the Readmissions site. One rule for every hub hospital page.
const hospitalRobots = (h, { robots, never }, eligible = true) => (eligible && cmsNamed(h.name, h.ccn) ? robots : never);

// Every hospital's page (hospital/page.js), at hospitalPathOf('hub', ccn). A hospital with an estimate, or Maryland's (its
// page has no figures but says why), has the hub's robots value (hospitalRobots); one with no inputs is never indexed.
// facts: the hospitals' story facts (storyFacts); hrrp: loadHub().hrrp (a hospital's Readmissions page shows its factor);
// medicaid: loadHub().medicaid (its Medicaid band); team: loadHub().team (a participant's TEAM section); sir: loadHub().sir
// (the infections section).
function hospitalPages(ctx, { hospitals, facts, master, hrrp, medicaid, team, sir, robots, never }) {
  if (!hospitals.length) return;
  for (const h of hospitals) {
    const r = hospitalRobots(h, { robots, never }, Boolean(h.est) || h.status === 'maryland');
    ctx.emit({ path: hospitalPathOf('hub', h.ccn), robots: r, text: hospitalPage({ h, hospitals, facts, assets: ctx.assets, robots: r, master: master.get(h.ccn) ?? null, hrrp, medicaid, team, sir }) });
  }
}

// The page of every other hospital in the master (hospital/outside.js): the hub's robots value on each where a CMS file
// names the hospital (hospitalRobots). The figures' context (outside-figures.js) is worked out once here and shared by
// every page; each page numbers its figures in order (a counter of its own, the nearest hospitals' map first). model: hubModel(), whose hub holds the master, the shapes and
// the program years.
function outsidePages(ctx, { model: { hub, hospitals, outside, likeCounts }, robots, never }) {
  const figures = outsideFigureContext({ hospitals, outside, likeCounts, master: hub.master, shapes: hub.shapes, counties: hub.counties, programYears: hub.programYears, fy: hub.fy });
  for (const h of outside) {
    const next = counter();
    const near = nearBlock(h, figures, next);
    const like = likeBlock(h, figures, next);
    const r = hospitalRobots(h, { robots, never });
    const text = outsidePage({ h, assets: ctx.assets, robots: r, master: hub.master.get(h.ccn), medicaid: hub.medicaid, team: hub.team, sir: hub.sir, programYears: hub.programYears, near, like });
    ctx.emit({ path: hospitalPathOf('hub', h.ccn), robots: r, text });
  }
}

// updated: each program site's two dates, by id (build.js collects them from the sites run before the hub); the
// corrections page lists them. correctionsDir: the folder of dated corrections entries (absent or empty is an empty
// log); tests pass their own. hospitals and master: the hospitals that get a page (model.js hubHospitals) and their master
// records by CCN, read once from the newest files (data.js hubModel, which the build's context shares) unless a test
// passes its own (no hospitals: no hospital pages). The front page always tells the newest files' whole story. released: whether the hub's pages may be
// indexed in a production build (web/site.js); tests pass it.
export async function generateHub(ctx, { updated = new Map(), correctionsDir = REPO_ROOT + 'corrections/', hospitals = null, master = null, released = SITE.hub.released } = {}) {
  const { assets } = ctx;
  const robots = robotsFor({ env: ctx.env, released });
  const model = hubModel();
  const { hub, hospitals: all, facts } = model;
  ctx.emit({ path: '/', robots, text: home({ hospitals: all, facts, shapes: hub.shapes, bands: hub.dollars.bands, hrrpFy: hub.hrrp.fy, assets, robots }) });
  ctx.emit({ path: SITE.pages.methods, robots, text: methods({ hospitals: all, fy: hub.fy, bands: hub.dollars.bands, vbpPool: hub.dollars.vbpPool, hrrp: hub.hrrp, master: hub.master, // A test passing its own hospitals emits no outside pages, so it counts none.
    outside: hospitals ? [] : model.outside, assets, robots }) });
  ctx.emit({ path: OWNERSHIP_CSV_PATH, text: ownershipCsv(ownershipRows()) });
  const deps = { entries: readCorrections(correctionsDir), updated };
  for (const [path, content] of POLICY_PAGES) {
    ctx.emit({ path, robots, text: policyPage({ path, ...content({ ...deps, feedback: feedbackLink(path) }), assets, robots }) });
  }
  // The not-found page and the placeholders (the programs' and the physician-advisor page) are never indexed, released or
  // not.
  const never = robotsFor({ env: ctx.env, released, eligible: false });
  for (const program of PLACEHOLDER_PROGRAMS) ctx.emit({ path: program.path, robots: never, text: comingPage({ program, facts, assets, robots: never }) });
  ctx.emit({ path: PHYSICIAN_ADVISORS_PATH, robots: never, text: advisorsPage({ assets, robots: never }) });
  hospitalPages(ctx, { hospitals: hospitals ?? all, facts: hospitals?.length ? storyFacts(hospitals) : facts, master: master ?? hub.master, hrrp: hub.hrrp, medicaid: hub.medicaid, team: hub.team, sir: hub.sir, robots, never });
  // The outside pages only with the real model: a test that passes its own hospitals has no master to match them.
  if (!hospitals) outsidePages(ctx, { model, robots, never });
  ctx.emit({ path: NOT_FOUND_PATH, robots: never, text: notFound(assets, never) });
  ctx.emit({ path: '/robots.txt', text: robotsTxt() });
  ctx.emit({ path: '/llms.txt', text: llmsTxt(ctx) });
  ctx.emit({ path: '/sitemap.xml', text: sitemapXml(ctx.indexable) });
}

// entries: the family search (hub/client/search.js), which a page lists in its scripts when it holds the search box
// (hubPage does, for every hub page), the home page's story (hub/client/home.js), and a hospital page's swarm, peer
// toggle, strips and peer table (hub/client/hospital.js; pages with an estimate only). styles: the hub's own pages'
// styles (each page's rules under its root class), led by the map kit's (web/styles/charts-map.css, the part of the chart
// kit that the page of a hospital outside the programs draws: the area map and its figure), in a stylesheet of their own
// (/assets/hub.<hash>.css), which hubPage links after the shared one; the program sites' pages never load it. sheets: the
// home page's own rules (hub/home/styles.css), /assets/hub-home.<hash>.css, which the home page alone links after the
// hub's, so a hospital's page and the hub's other pages never load them.
export const HUB = { id: 'hub', entries: { 'hub-search': 'hub/client/search.js', 'hub-home': 'hub/client/home.js', 'hub-hospital': 'hub/client/hospital.js' }, styles: [MAP_KIT_STYLE, 'hub/styles.css'], sheets: { 'hub-home': ['hub/home/styles.css'] }, generate: generateHub };
