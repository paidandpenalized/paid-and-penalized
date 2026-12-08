// The infections Methods page (/infections/methods/): for infection preventionists and quality staff, how every number on
// the program page is made. The head (kicker, title, lede), then beside a contents column the sections: the sources and
// their dates (every pin the SIR file names, in three tables), what an SIR is (with the example's ratio worked and this
// site's check of every ratio against CMS's), the 2022 baseline (CDC's comparison and how the page follows CDC's advice,
// with the same hospitals' medians each on its own baseline), no ratio (CMS's footnotes, the page's words and how many
// hospital-measures show each), CMS's ratings, over prediction (this site's arithmetic), the reported rate, peers and states,
// where infections cost money (HACRP, HVBP with the infection points worked, the calendar, who is outside), the example
// hospital's rule (how many hospitals pass each step), what the page can't tell you, and the code. Every number comes from
// the program page's view (view.js programView), the manifest's entries for the SIR file's pins (data.js loadSources) or a
// named constant; the words are methods/copy.js's, each sentence that states a rule followed by its sources (methods/cites.js).
import { BED_BAND_EDGES } from '../../../../engine/js/peers.js';
import { docSections, printout, sentenceOf } from '../../../../web/render/components.js';
import { count, decimal, isoDate, listText, numberWord, pct, placeText, shortIsoDate } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { externalLink, page } from '../../../../web/render/layout.js';
import { SITE } from '../../../../web/site.js';
import {
  CALENDAR, CI_LEVEL, EXCESS_REACH, FOOTNOTES, HACRP_CUT, HACRP_FIRST_NEW, HACRP_NOT_INFECTION, HACRP_PSI, HERO_CLIP, HVBP_DATA, HVBP_FIRST_NEW,
  HVBP_MAX_POINTS, LEAD, MAP_OVER, MAP_UNDER, MEASURE_IDS, MEASURES, MIN_PREDICTED, NEW_BASELINE, OLD_BASELINE, PEER_MAX, SAFETY_WEIGHT, TPS_MAX, WITHIN,
} from '../constants.js';
import { COPY as SITE_COPY } from '../copy.js';
import { groupName } from '../figures/peers.js';
import { METHODS_PATH } from '../links.js';
import { CLAIM_SOURCE, HASH_NAME, SOURCES } from '../methods/cites.js';
import { COPY, fill, t } from '../methods/copy.js';
import { endBinCount, outsideCounts, pinDate, pinHref, ratingCounts, reasonRows, sirCheck, sourceGroups, stateCounts } from '../methods/facts.js';
import { callLong, countText, measureLong, measureName, predText, shareText, sirText, unitWord } from '../words.js';
import { SECTIONS, shellOf } from './parts.js';

const sentence = sentenceOf(fill);
const ONE = sirText(1, 1);
const S = String;
// The Part number of a program page section (parts.js SECTIONS), as the page labels it.
const partOf = (id) => S(SECTIONS.indexOf(id) + 1);
// CDC's same-data comparison of the two baselines (SIR-11, SIR-33): the measures whose SIRs came out generally higher.
const CDC_HIGHER = Object.freeze(['cauti', 'clabsi', 'cdiff']);
// The code the Methods page points to, by its path in the repository.
const CODE = Object.freeze({ emitter: 'pipeline/py/pp_pipeline/emit_sir.py', engine: 'engine/py/pp_engine/sir.py', site: 'sites/sir/', log: 'docs/METHODS-LOG.md' });
const codeHref = (path) => `${SITE.repo}/${path.endsWith('/') ? 'tree' : 'blob'}/main/${path}`;
const codeLink = (path) => externalLink(codeHref(path), html`<code>${path}</code>`);
// A calendar date as the constants write it ([year, month, day]) in ISO form.
const iso = ([y, m, d]) => `${y}-${S(m).padStart(2, '0')}-${S(d).padStart(2, '0')}`;

// ---------- citations ----------

// The claim ids a copy key carries (the methods copy's, else the site's).
const claimsOf = (key) => [(Object.hasOwn(COPY, key) ? COPY[key] : SITE_COPY[key]).claim].flat().filter(Boolean);
// The sources after a sentence or a run of them: each claim's source once, in order, linked. '' when none states a rule.
function cite(keys) {
  const sources = [...new Set([keys].flat().flatMap(claimsOf).map((id) => {
    if (!CLAIM_SOURCE[id]) throw new RangeError(`SIR Methods: no source for the claim ${id}`);
    return CLAIM_SOURCE[id];
  }))];
  if (!sources.length) return '';
  return html` <span class="sirm__cite">${t(sources.length > 1 ? 'citesLead' : 'citeLead')} ${sources.map((key, i) => html`${i ? '; ' : ''}${externalLink(SOURCES[key].href, SOURCES[key].label)}`)}</span>`;
}
// One run of the copy's words: [key] or [key, values] (or [key, values, parts] for a sentence with markup in it).
const words = ([key, values, parts]) => (parts ? sentence(key, parts, values) : values ? fill(key, values) : t(key));
// A paragraph of one or more runs, its sources after the last.
const para = (...runs) => html`<p>${runs.map((r, i) => html`${i ? ' ' : ''}${words(r)}`)}${cite(runs.map((r) => r[0]))}</p>`;
// A list of lead paragraphs: items [head key, ...runs].
const leads = (items) => html`<ul class="sirm__list">${items.map(([head, ...runs]) => html`<li><strong>${t(head)}</strong> ${runs.map((r, i) => html`${i ? ' ' : ''}${words(r)}`)}${cite(runs.map((r) => r[0]))}</li>`)}</ul>`;
// A small table in the printout frame under its title (outside the frame, so a table that scrolls sideways on a phone keeps
// its title in view): id, the title's; caption, the title; column heads ({ text, num }); rows of cells (the first a row head).
const table = ({ id, cls = '', caption, cols, rows, fit = false }) => html`<p class="sirm__cap" id="${id}">${caption}</p>
${printout(html`<table class="gb sirm__table${cls ? ` ${cls}` : ''}" aria-labelledby="${id}">
<thead><tr>${cols.map((c) => html`<th scope="col"${c.num ? html` class="num"` : ''}>${c.text}</th>`)}</tr></thead>
<tbody>${rows.map((cells) => html`<tr>${cells.map((c, i) => (i === 0 ? html`<th scope="row">${c}</th>` : html`<td${cols[i].num ? html` class="num"` : ''} data-label="${cols[i].text}">${c}</td>`))}</tr>`)}</tbody>
</table>`, { fit })}`;
// A worked equation: its caption over a row of terms (each a value over its label) and the operators between them.
const term = (value, label, cls = '') => html`<span class="sirm-eq__t${cls ? ` ${cls}` : ''}"><span class="sirm-eq__v">${value}</span><span class="sirm-eq__k">${label}</span></span>`;
const op = (x) => html`<span class="sirm-eq__op" aria-hidden="true">${x}</span>`;
const equation = (caption, parts, spoken) => html`<figure class="sirm-eq">
<figcaption class="cap sirm-eq__cap">${caption}</figcaption>
<p class="sirm-eq__row" aria-hidden="true">${parts}</p>
<p class="vh">${spoken}</p>
</figure>`;

// ---------- the sections ----------

// Who publishes a pin, by its address. A pin from anywhere else throws, so a new source gets a publisher on purpose.
const PUBLISHERS = [[/^https:\/\/(www\.|data\.)?cms\.gov\//, 'pubCms'], [/^https:\/\/[\w.]*census\.gov\//, 'pubCensus'],
  [/^https:\/\/github\.com\/topojson\//, 'pubAtlas'], [/^https:\/\/github\.com\/daltonhaslam\/thirty-day-readmissions/, 'pubTdr']];
function publisherOf(e) {
  const hit = PUBLISHERS.find(([pattern]) => pattern.test(pinHref(e) ?? ''));
  if (!hit) throw new RangeError(`SIR Methods: no publisher for the source ${e.id}`);
  return t(hit[1]);
}
const DATE_KEY = { released: 'srcReleased', modified: 'srcModified', archive: 'srcArchive' };

function sourcesSection(view, sources) {
  const { hai, other, shared } = sourceGroups(sources);
  const hashHead = fill('srcColHash', { hash: HASH_NAME });
  const pins = (id, rows) => html`<h3 class="sirm__sub" id="${id}">${t(id === 'src-hai' ? 'srcHai' : id === 'src-other' ? 'srcOther' : 'srcShared')}</h3>
${printout(html`<table class="gb sirm__pins" aria-labelledby="${id}">
<thead><tr><th scope="col">${t('srcColFile')}</th><th scope="col">${t('srcColBy')}</th><th scope="col">${t('srcColDate')}</th><th scope="col">${t('srcColGot')}</th><th scope="col">${hashHead}</th></tr></thead>
<tbody>${rows.map((e) => {
    const href = pinHref(e);
    const d = pinDate(e);
    return html`<tr><th scope="row">${href ? externalLink(href, e.title) : e.title}</th><td>${publisherOf(e)}</td><td data-label="${t('srcColDate')}">${d ? fill(DATE_KEY[d.kind], { date: shortIsoDate(d.date) }) : t('srcNoDate')}</td><td class="nw" data-label="${t('srcColGot')}">${shortIsoDate(e.retrieved)}</td><td data-label="${hashHead}"><code>${e.sha256.slice(0, 16)}</code></td></tr>`;
  })}</tbody>
</table>`)}`;
  const { meta } = view;
  return {
    id: 'sources', heading: t('srcHeading'), body: html`${para(['srcText', { hash: HASH_NAME }])}
${para(['srcWindow', { released: isoDate(meta.released), start: isoDate(meta.window.start), end: isoDate(meta.window.end) }])}
${pins('src-hai', hai)}
${para(['srcHaiText', { cy: S(meta.cy) }])}
${pins('src-other', other)}
${pins('src-shared', shared)}
${para(['srcSharedText'])}`,
  };
}

function sirSection(view) {
  const { meta, example: ex } = view;
  const e = ex.m[LEAD];
  const check = sirCheck(view);
  const spoken = `${countText(e.obs)} ${t('sirEqObs')} ÷ ${decimal(e.pred, 3)} ${t('sirEqPred')} = ${sirText(e.sir)}`;
  return {
    id: 'sir', heading: t('sirHeading'), body: html`${para(['sirWhat'])}
${equation(t('sirEqCap'), html`${term(countText(e.obs), t('sirEqObs'))}${op('÷')}${term(decimal(e.pred, 3), t('sirEqPred'))}${op('=')}${term(sirText(e.sir), t('sirEqSir'), 'sirm-eq__t--out')}`, spoken)}
${para(['sirRead', { one: ONE, baseline: S(meta.baseline) }])}
${para(['sirFile'])}
${para(check.k === check.n ? ['sirCheckAll', { n: count(check.n), cy: S(meta.cy) }] : ['sirCheckSome', { n: count(check.n), k: count(check.k), cy: S(meta.cy) }])}
${para(['sirPayer'], ['sirVaDod'])}
${table({
    id: 'sir-six', caption: html`${t('sirTableCap')}${cite('mCdiffLong')}`, fit: true,
    cols: [{ text: t('sirColShort') }, { text: t('sirColLong') }, { text: t('sirColUnit') }],
    rows: MEASURE_IDS.map((id) => [measureName(id), measureLong(id), unitWord(id)]),
  })}`,
  };
}

function baselineSection(view) {
  const { meta } = view;
  const same = MEASURE_IDS.filter((id) => !CDC_HIGHER.includes(id));
  const names = (ids) => listText(ids.map(measureName));
  return {
    id: 'baseline', heading: fill('baseHeading', { baseline: S(meta.baseline) }), body: html`${para(['baseWhat', { baseline: S(meta.baseline) }], ['baseSame'])}
${para(['baseHigher', { baseline: S(meta.baseline), list: names(CDC_HIGHER) }], ['baseAbout', { list: names(same) }])}
${para(['baseCloser', { one: ONE }])}
${para(['baseAdvice'])}
<p>${t('baseHow')}</p>
${leads([
    ['baseRateHead', ['baseRate', { part: partOf('change') }]],
    ['basePanelsHead', ['basePanels']],
    ['baseGridHead', ['baseGrid', { prior: S(meta.prior), cy: S(meta.cy), one: ONE }]],
  ])}
${table({
    id: 'base-medians', caption: t('baseTableCap'),
    cols: [{ text: t('baseColMeasure') }, { text: fill('baseColCdc', { baseline: S(meta.baseline) }) }, { text: t('baseColN'), num: true },
      { text: fill('baseColBefore', { prior: S(meta.prior), old: S(meta.old) }), num: true }, { text: fill('baseColAfter', { cy: S(meta.cy), baseline: S(meta.baseline) }), num: true }],
    rows: MEASURE_IDS.map((id) => {
      const b = view.break[id];
      return [measureName(id), t(CDC_HIGHER.includes(id) ? 'baseCellHigher' : 'baseCellAbout'), count(b.n), sirText(b.medBefore), sirText(b.medAfter)];
    }),
  })}
${para(['baseTableNote', { k: numberWord(view.medianRose) }])}`,
  };
}

function noRatioSection(view) {
  const { meta, totals } = view;
  const min = predText(MIN_PREDICTED);
  const { rows, entries, missing } = reasonRows(view);
  const fnCell = (r) => (r.code === null ? t('noNoneRow') : r.few ? fill('noFewRow', { fn: S(r.code), min }) : S(r.code));
  const meanCell = (r) => html`${r.mean === 'fnMeanFew' ? fill('fnMeanFew', { min }) : t(r.mean)}${cite(r.mean)}`;
  return {
    id: 'no-ratio', heading: t('noHeading'), body: html`${para(['noMin', { min }])}
${para(['noHere', { n: count(entries), h: count(totals.hospitals), none: count(missing), rest: count(meta.fileN - totals.hospitals), cy: S(meta.cy) }])}
${para(['noFn'])}
${table({
    id: 'fn-table', cls: 'sirm__fn', caption: fill('noTableCap', { cy: S(meta.cy) }),
    cols: [{ text: t('noColFn') }, { text: t('noColMeans') }, { text: t('noColShows') }, { text: t('noColN'), num: true }],
    rows: rows.map((r) => [fnCell(r), meanCell(r), html`<span class="sirm__shows">${t(r.shows)}</span>`, count(r.n)]),
  })}
${para(['noLower', { fn: S(FOOTNOTES.noLower) }])}`,
  };
}

function ratingsSection(view) {
  const { meta, example: ex } = view;
  const e = ex.m[LEAD];
  const c = ratingCounts(view);
  return {
    id: 'ratings', heading: t('ratHeading'), body: html`${para(['ratRule', { ci: pct(CI_LEVEL / 100, 0), one: ONE }])}
${para(['ratHigh', { one: ONE }])}
${para(['ratExample', { sir: sirText(e.sir), obs: countText(e.obs), pred: predText(e.pred), lo: e.lo === null ? t('wsNoLower') : sirText(e.lo), hi: sirText(e.hi), call: callLong(e.call).toLowerCase() }])}
${para(['ratCount', { cy: S(meta.cy), better: count(c.better), same: count(c.same), worse: count(c.worse), over: count(c.over), one: ONE, overSame: count(c.overSame) }])}
${para(['ratNever'])}`,
  };
}

function overSection(view) {
  const lo = view.measures.reduce((a, b) => (b.within1 < a.within1 ? b : a));
  const hi = view.measures.reduce((a, b) => (b.within1 > a.within1 ? b : a));
  return {
    id: 'over', heading: t('overHeading'), body: html`${para(['overWhat'], ['overWhy'])}
${para(['overNot'])}
${para(['overBand', { within: numberWord(WITHIN), lo: shareText(lo.within1), hi: shareText(hi.within1) }])}
${para(['overBins', { reach: countText(EXCESS_REACH - 0.5), ends: count(endBinCount(view)) }])}
${para(['overHero', { clip: count(HERO_CLIP), one: ONE }])}`,
  };
}

function rateSection(view) {
  const { meta } = view;
  const first = view.trend[LEAD][0].year;
  return {
    id: 'rate', heading: t('rlHeading'), body: html`${para(['rlWhat', { part: partOf('change'), first: S(first), cy: S(meta.cy) }])}
${para(['rlWhy'], ['rlRisk'])}
${view.gapYear === null ? '' : para(['rlGap', { gap: S(view.gapYear) }])}
${table({
    id: 'rate-units', caption: t('rlTableCap'), fit: true,
    cols: [{ text: t('rlColMeasure') }, { text: t('rlColPer') }],
    rows: MEASURES.map((m) => [measureName(m.id), fill('rlPer', { per: count(m.per), unit: unitWord(m.id) })]),
  })}`,
  };
}

function placesSection(view) {
  // The size bands as the hospital pages draw them (engine/js/peers.js): under the first edge, between each pair, the last and up.
  const bands = [fill('groupBedsUnder', { n: count(BED_BAND_EDGES[0]) }), ...BED_BAND_EDGES.slice(1).map((hi, i) => fill('groupBedsRange', { a: count(BED_BAND_EDGES[i]), b: count(hi - 1) })),
    fill('groupBedsOver', { n: count(BED_BAND_EDGES[BED_BAND_EDGES.length - 1]) })];
  const sizes = fill('plBeds', { bands: listText(bands) });
  const teach = listText(['major', 'minor', 'none'].map((k) => groupName('teach', k)));
  const st = stateCounts(view);
  const under = listText(MAP_UNDER.map((e) => decimal(e, 1)));
  return {
    id: 'places', heading: t('plHeading'), body: html`${para(['plPeers', { part: partOf('peers'), sizes, teach, max: decimal(PEER_MAX, 1) }])}
${para(['plState', { n: count(st.n), none: count(st.none) }], ['plStateCall', { one: ONE }])}
${para(['plSteps', { one: ONE, k: numberWord(MAP_UNDER.length + 1), under, m: numberWord(MAP_OVER.length), over: decimal(MAP_OVER[MAP_OVER.length - 1], 1) }])}
${para(['plDark', { one: ONE }])}`,
  };
}

function moneySection(view) {
  const { meta, hacrp, hvbp, example: ex, totals } = view;
  const row = (key) => CALENDAR.find((r) => r.key === key);
  const [h26, h27, h28, v28, v29] = ['hacrpFy', 'hacrpFyLast', 'hacrpFyFirst', 'hvbpFyLast', 'hvbpFyFirst'].map(row);
  const yearsOf = (d) => (d.start[0] === d.end[0] ? fill('moCalYear', { a: S(d.start[0]) }) : fill('moCalYears', { a: S(d.start[0]), b: S(d.end[0]) }));
  const label = (r) => {
    const key = `cal${r.key[0].toUpperCase()}${r.key.slice(1)}`;
    return fill(key, { y: S(r.release ?? r.fy), ...(key.endsWith('Last') ? { old: S(OLD_BASELINE) } : {}), ...(key.endsWith('First') ? { baseline: S(NEW_BASELINE) } : {}) });
  };
  const src = (id) => html`${externalLink(SOURCES[CLAIM_SOURCE[id]].href, SOURCES[CLAIM_SOURCE[id]].label)}`;
  // The example's infection points as score points, worked: its points ÷ (points a measure can earn × measures scored) × weight.
  const v = ex.vbp;
  const weight = SAFETY_WEIGHT * TPS_MAX;
  const tps = (v.sum / (HVBP_MAX_POINTS * v.n)) * weight;
  const spoken = `${count(v.sum)} ÷ (${count(HVBP_MAX_POINTS)} × ${count(v.n)}) × ${count(weight)} = ${decimal(tps, 1)}`;
  const out = outsideCounts(view);
  return {
    id: 'money', heading: t('moHeading'), body: html`<h3 class="sirm__sub">${t('moHacrpHead')}</h3>
${para(['moHacrp'], ['moHacrpCut', { cut: pct(HACRP_CUT, 0) }])}
${para(['moHacrpScore', { psi: HACRP_PSI }])}
${para(['moDrivers', { part: partOf('money'), cut: count(hacrp.cut), fy: S(hacrp.fy), inf: count(hacrp.cut - hacrp.drivers[HACRP_NOT_INFECTION]) }])}
${para(['moHacrpYears', { fy: S(h26.fy), a: S(h26.data.start[0]), b: S(h26.data.end[0]), old: S(OLD_BASELINE) }], ['moHacrpLast', { old: S(OLD_BASELINE), fy: S(h27.fy), a: S(h27.data.start[0]), b: S(h27.data.end[0]) }], ['moHacrpFirst', { baseline: S(NEW_BASELINE), fy: S(h28.fy), a: S(h28.data.start[0]), b: S(h28.data.end[0]) }])}
<h3 class="sirm__sub">${t('moHvbpHead')}</h3>
${para(['moHvbp'])}
${para(['moHvbpDomain', { weight: pct(SAFETY_WEIGHT, 0) }], ['moHvbpPoints', { max: count(HVBP_MAX_POINTS) }])}
${equation(t('moEqCap'), html`${term(count(v.sum), t('moEqPoints'))}${op('÷')}<span class="sirm-eq__op" aria-hidden="true">(</span>${term(count(HVBP_MAX_POINTS), t('moEqMax'))}${op('×')}${term(count(v.n), t('moEqScored'))}<span class="sirm-eq__op" aria-hidden="true">)</span>${op('×')}${term(count(weight), fill('moEqWeight', { tps: count(TPS_MAX) }))}${op('=')}${term(decimal(tps, 1), ex.name, 'sirm-eq__t--out')}`, spoken)}
${para(['moTps', { most: decimal(hvbp.most, 1), k: numberWord(HVBP_DATA.infections + 1), max: count(HVBP_MAX_POINTS), n: count(hvbp.points.length), median: decimal(hvbp.median, 1) }])}
${para(['moHvbpYears', { fy: S(hvbp.fy), old: S(OLD_BASELINE), last: S(v28.fy) }], ['moHvbpFirst', { baseline: S(NEW_BASELINE), fy: S(v29.fy), a: S(v29.baselinePeriod.start[0]), b: S(v29.data.start[0]) }])}
${para(['moLag'])}
${para(['moCalReach', { cy: S(meta.cy), hacrp: S(HACRP_FIRST_NEW), hvbp: S(HVBP_FIRST_NEW) }])}
${table({
    id: 'cal-table', cls: 'sirm__cal', caption: t('moCalCap'),
    cols: [{ text: t('moCalRow') }, { text: t('moCalData') }, { text: t('moCalBase'), num: true }, { text: t('moCalPay') }, { text: t('moCalSource') }],
    rows: CALENDAR.map((r) => [label(r), yearsOf(r.data), S(r.data.baseline), r.pay ? `${shortIsoDate(iso(r.pay.start))} – ${shortIsoDate(iso(r.pay.end))}` : t('moCalNone'), src(r.claim)]),
  })}
<h3 class="sirm__sub">${t('moOutHead')}</h3>
${para(['moOutRule'])}
${para(['moMaryland'])}
${para(['moOutHere', {
    n: count(totals.hospitals), out: count(out.n), none: t('everyNoEffect'), cah: count(out.byKind.cah), va: count(out.byKind.va), dod: count(out.byKind.dod), acute: count(out.byKind.acute),
    terr: count(out.territories), md: count(out.maryland), mdTag: t('everyMaryland'),
  }])}`,
  };
}

function exampleSection(view) {
  const { meta, example: ex, exampleSteps: steps, totals } = view;
  const e = ex.m[LEAD];
  const labels = ['exStep1', 'exStep2', 'exStep3', 'exStep4', 'exStep5', ['exStep6', { prior: S(meta.prior), cy: S(meta.cy), one: ONE }]];
  if (labels.length !== steps.length) throw new RangeError(`SIR Methods: the example rule has ${steps.length} steps, the page words ${labels.length}`);
  const item = (text, n, cls = '') => html`<li class="sirm-steps__i${cls}"><span class="sirm-steps__k">${text}</span><span class="sirm-steps__n">${count(n)}</span></li>`;
  return {
    id: 'example', heading: t('exHeading'), body: html`${para(['exWhat', { name: ex.name, place: placeText(ex), n: count(totals.hospitals) }])}
<figure class="sirm-steps">
<figcaption class="cap sirm-steps__cap">${t('exListCap')}</figcaption>
<p class="sirm-steps__i sirm-steps__i--start"><span class="sirm-steps__k">${t('exStart')}</span><span class="sirm-steps__n">${count(totals.hospitals)}</span></p>
<ol class="sirm-steps__list">
${labels.map((l, i) => item(words([l].flat()), steps[i], i === labels.length - 1 ? ' sirm-steps__i--end' : ''))}
</ol>
</figure>
${para(['exRanges', { name: ex.name, beds: count(ex.beds), pred: predText(e.pred) }, { code: externalLink(codeHref(CODE.engine), t('exCode')) }])}
${para(['exWhy', { one: ONE }])}`,
  };
}

function limitsSection(view) {
  const { meta, hacrp, hvbp } = view;
  return {
    id: 'limits', heading: t('limHeading'), body: leads([
      ['limCrossHead', ['limCross', { prior: S(meta.prior), cy: S(meta.cy) }]],
      ['limOneHead', ['limOne', { cy: S(meta.cy), baseline: S(meta.baseline) }]],
      ['limRiskHead', ['limRisk']],
      ['limPayHead', ['limPay', { hfy: S(hacrp.fy), vfy: S(hvbp.fy), old: S(meta.old), cy: S(meta.cy), baseline: S(meta.baseline), hacrp: S(HACRP_FIRST_NEW), hvbp: S(HVBP_FIRST_NEW) }]],
      ['limWhyHead', ['limWhy']],
    ]),
  };
}

function codeSection() {
  return {
    id: 'code', heading: t('codeHeading'), body: html`${para(['codeText', {}, { repo: externalLink(SITE.repo, SITE.repo.replace(/^https:\/\//, '')) }])}
${para(['codePaths', {}, { emitter: codeLink(CODE.emitter), engine: codeLink(CODE.engine), site: codeLink(CODE.site), log: externalLink(codeHref(CODE.log), t('codeLogName')) }])}
${para(['codeCorrections', {}, { log: html`<a href="${SITE.pages.corrections}">${t('codeCorrectionsName')}</a>` }])}`,
  };
}

// view: view.js programView()'s result; sources: data.js loadSources(sir), the manifest's entry for each of the SIR file's
// pins; robots: null for an indexable page, else the meta robots value; assets: the build's paths. The page has no script,
// so the bar carries no search box (searchUrl is the program page's, accepted and unused).
export function methodsPage({ view, sources, robots, assets }) {
  if (!view || !sources) throw new TypeError('SIR Methods: view and sources (view.js programView, data.js loadSources) are required');
  const sections = [
    sourcesSection(view, sources), sirSection(view), baselineSection(view), noRatioSection(view), ratingsSection(view), overSection(view),
    rateSection(view), placesSection(view), moneySection(view), exampleSection(view), limitsSection(view), codeSection(),
  ];
  const body = html`<article class="wrap page sirm">
<header class="page__head sirm__head">
<p class="cap kicker sirm__kicker">${fill('methodsKicker', { cy: S(view.meta.cy) })}</p>
<h1 class="sirm__title">${t('methodsTitle')}</h1>
<p class="sirm__lede">${t('methodsLede')}</p>
</header>
${docSections({ contents: t('contentsHeading'), sections })}
</article>`;
  return page({
    title: `${t('methodsTitle')} · ${SITE.name}`,
    description: t('methodsDescription'),
    path: METHODS_PATH,
    robots,
    body,
    assets,
    scripts: [assets.js.figure],
    ...shellOf({ current: 'methods', cy: view.meta.cy }),
  });
}
