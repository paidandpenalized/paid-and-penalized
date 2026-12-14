// What sits below the home page's story, server-rendered: the program directory (the header's groups, each over its
// programs: a card per program with a figure, those the dollar estimates hold with a histogram of their hospitals, then
// the rest as dashed slips, under construction or under consideration), "Methods, in brief" with a worksheet that adds
// up one hospital's estimate (the example's; hub/client/story/worksheet.js refills it for a hospital the story finds),
// and the invitation to say what to build next. Every number comes from the data or a program's rule; the words are
// copy.js's.
//
// The look reuses the family's parts: the form (.form, .field, the numbered boxes, the stamp, the estimate tag) and the
// hospital page's strip drawing (.st: its gutter, grid, base line, inks and labels) and empty-program band.
import { clamp } from '../../engine/js/stats.js';
import { r1 } from '../../web/charts/svg.js';
import { COPY as SHARED } from '../../web/copy.js';
import { HAC_CUT_PCT, HAC_TOP_SHARE, HRRP_CAP_PCT, programDek, rulePercent } from '../../web/programs.js';
import { fillCopy, sentenceOf } from '../../web/render/components.js';
import { absLogPct, capitalize, count, fractionWord, money, moneyRange, numberWord, pct } from '../../web/render/format.js';
import { html } from '../../web/render/html.js';
import { externalLink } from '../../web/render/layout.js';
import { scenarioTag } from '../../web/render/shell.js';
import { NAV_GROUPS, SITE, abBeside, isListed, navState, programById, underConstruction } from '../../web/site.js';
import { shareDomain, shareScale, tickText, wholePercents } from '../client/scale.js';
import { OUTSIDE, worksheetModel } from '../client/story/worksheet.js';
import { COPY as HOSPITAL_COPY } from '../hospital/copy.js';
import { ROWS, inProgram } from '../hospital/peers.js';
import { arrow, estimateTag } from '../parts.js';
import { holds, simpleFraction } from './claims.js';
import { COPY } from './copy.js';

const fill = (key, values) => fillCopy(COPY, key, values);
// A sentence of copy with some placeholders filled with markup (parts) and the rest with words (values).
const sentence = sentenceOf(fill);

// ---------- the program directory ----------

// The width of a histogram's bins, in percentage points of a hospital's pay. Bins run out from $0 both ways, so none
// straddles it; exactly $0 has a gutter of its own.
export const BIN_POINTS = 0.2;
// Readmissions' cuts are "small" when under a third of the cap (as a share of pay); most of them must be.
const SMALL_CUT = HRRP_CAP_PCT / 3 / 100;
// How near the share of its hospitals the HAC program cuts must be to the rule's share (HAC_TOP_SHARE) for the words
// "the quarter with the highest scores" (a hospital in the file without a score is never cut, so the two differ a little).
const RULE_SHARE_NEAR = 0.03;

// The hospitals with an estimate in a program's file (a hospital-page row's id: hrrp, hacrp, hvbp), each one's dollars
// there as a percent of its estimated pay (est.pct, the engine's pctOf), binned: { n } hospitals, { zero } of them at
// exactly $0, { cut } below it and { bonus } above, and the bins with any hospital, { lo, n }, in order (lo: the bin's
// low end, in percentage points; a bin holds lo <= v < lo + BIN_POINTS).
export function programBins(hospitals, id) {
  const key = ROWS.find((r) => r.id === id)?.key;
  if (!key) throw new RangeError(`hub home: no dollars for the program "${id}"`);
  let n = 0;
  let zero = 0;
  let cut = 0;
  const counts = new Map();
  for (const h of hospitals) {
    if (!h.est || !inProgram(h.est, id)) continue;
    n += 1;
    const v = h.est.pct[key];
    if (v === 0) zero += 1;
    else {
      if (v < 0) cut += 1;
      const i = Math.floor(v / BIN_POINTS);
      counts.set(i, (counts.get(i) ?? 0) + 1);
    }
  }
  const bins = [...counts].sort((a, b) => a[0] - b[0]).map(([i, c]) => ({ lo: i * BIN_POINTS, n: c }));
  return { n, zero, cut, bonus: n - zero - cut, bins };
}

// The histogram's frame: its width in the bars' units (they stretch to the card's width), and in pixels (the drawing's
// height is fixed, so the words keep their size at every width) the bars' top and base line, the drawing's height; then,
// in the bars' units, the $0 gutter's width, the gap between bars, the shortest bar.
const W = 400;
const TOP = 18;
const BASE = 86;
const H = 104;
const GUTTER = 16;
const GAP = 1;
const MIN_BAR = 1.5;
// A place across the drawing (in the bars' units) as a share of its width, for the words, which are set in pixels.
const across = (x) => `${Math.round((x / W) * 1e4) / 100}%`;

// A program's histogram: the share axis the story's charts use (domain: shareDomain's), its $0 gutter, a bar per bin
// (cuts in pen, bonuses in rew, $0 neutral; one path per ink), the whole percents ticked, and two labels: the cuts, then
// the bonuses or, without any, the hospitals at $0. An image whose label is the takeaway. The marks are drawn in a
// drawing of their own that stretches across the card (its lines keep their width); the words sit over it at a share of
// the width and a fixed size, the site's chart labels', at every width.
function histogram({ zero, cut, bonus, bins }, { domain, label }) {
  const { zL, zR, zM, k } = shareScale({ x0: 0, x1: W, gutter: GUTTER, domain });
  const at = (v, side) => clamp(side + v * k, 0, W);
  const tallest = Math.max(zero, ...bins.map((b) => b.n));
  const height = (c) => Math.max(MIN_BAR, ((BASE - TOP) * c) / tallest);
  const bar = (x0, x1, c) => `M${r1(x0)} ${BASE}V${r1(BASE - height(c))}H${r1(x1)}V${BASE}Z`;
  const cuts = bins.filter((b) => b.lo < 0);
  const bonuses = bins.filter((b) => b.lo >= 0);
  const span = (b) => {
    const side = b.lo < 0 ? zL : zR;
    return [at(b.lo, side) + GAP, at(b.lo + BIN_POINTS, side) - GAP];
  };
  const path = (ink, d) => (d ? html`<path class="st__d st__d--${ink}" d="${d}"/>` : '');
  const ticks = wholePercents(domain);
  const tickX = (t) => (t === 0 ? zM : at(t, t < 0 ? zL : zR));
  // The labels: over the tallest bin of a side, reaching away from $0, so the two never meet across the gutter.
  const top = (c) => r1(Math.max(11, BASE - height(c) - 4));
  const peak = (side) => side.reduce((best, b) => (b.n > best.n ? b : best));
  const labels = [];
  if (cuts.length) {
    const b = peak(cuts);
    labels.push(html`<text class="st__out" x="${across(Math.max(60, span(b)[1]))}" y="${top(b.n)}" text-anchor="end">${fill('histCut', { n: count(cut) })}</text>`);
  }
  if (bonuses.length) {
    const b = peak(bonuses);
    labels.push(html`<text class="st__out" x="${across(Math.min(W - 70, span(b)[0]))}" y="${top(b.n)}">${fill('histBonus', { n: count(bonus) })}</text>`);
  } else if (zero) {
    labels.push(html`<text class="st__out" x="${across(zR + 4)}" y="${top(zero)}">${fill('histZero', { n: count(zero), zero: money(0) })}</text>`);
  }
  // The labels (and the image's words) count the cuts and the bonuses from the hospitals; the bars draw the bins. A value
  // no bin holds on its side would make them disagree.
  const drawn = (side) => side.reduce((total, b) => total + b.n, 0);
  if (drawn(cuts) !== cut || drawn(bonuses) !== bonus) throw new RangeError('hub home: a histogram\'s labels do not count its bars');
  return html`<svg class="st pc__hist" width="100%" height="${H}" role="img" aria-label="${label}" focusable="false">
<svg class="pc__marks" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" width="100%" height="${H}">
<rect class="st__gut" x="${r1(zL)}" y="${TOP - 6}" width="${GUTTER}" height="${BASE - TOP + 6}"/>
<path class="st__grid" d="${ticks.filter((t) => t !== 0).map((t) => `M${r1(tickX(t))} ${TOP - 6}V${BASE}`).join('')}"/>
${path('pen', cuts.map((b) => bar(...span(b), b.n)).join(''))}${path('rew', bonuses.map((b) => bar(...span(b), b.n)).join(''))}${path('neu', zero ? bar(zL + 3, zR - 3, zero) : '')}
<path class="st__base" d="M0 ${BASE + 0.5}H${W}"/>
</svg>
${ticks.map((t) => html`<text class="st__tl" x="${across(tickX(t))}" y="${BASE + 14}" text-anchor="middle">${t === 0 ? money(0) : tickText(t)}</text>`)}
${labels}
</svg>`;
}

// Each card's takeaway over its histogram, from the program's hospitals (members) and bins; each checks the claim its
// words make.
const TAKEAWAYS = {
  hrrp(members, { n, zero }) {
    const cuts = members.filter((h) => h.est.hrrp < 0).map((h) => -h.est.hrrp / h.est.total);
    holds(cuts.filter((c) => c < SMALL_CUT).length * 2 > cuts.length, COPY.takeHrrp);
    const near = simpleFraction(zero / n);
    return near?.part === 1 ? fill('takeHrrp', { whole: numberWord(near.whole), zero: money(0) })
      : fill('takeHrrpShare', { share: pct(zero / n, 0), zero: money(0) });
  },
  hacrp(members, { n, zero, bins }) {
    holds(bins.every((b) => b.lo < 0), COPY.takeHac);
    holds(Math.abs((n - zero) / n - HAC_TOP_SHARE) <= RULE_SHARE_NEAR, COPY.takeHac);
    return fill('takeHac', { quarter: fractionWord(HAC_TOP_SHARE, 'the'), cut: rulePercent(HAC_CUT_PCT), zero: money(0) });
  },
  hvbp(members, { bins }) {
    holds(bins.some((b) => b.lo < 0) && bins.some((b) => b.lo >= 0), COPY.takeVbp);
    return fill('takeVbp');
  },
};

// Each card's national figure and the words under it, from the story's facts.
const FIGURES = {
  hrrp: (facts, fy) => ({ big: money(facts.hrrpSum), sub: fill('dirNotPaid', { fy }) }),
  hacrp: (facts, fy) => ({ big: money(facts.hacSum), sub: fill('dirNotPaid', { fy }) }),
  hvbp: (facts, fy) => ({ big: fill('dirMoved', { amount: money(facts.vbpBonus) }), sub: fill('dirNet', { amount: money(facts.vbpNet), fy }) }),
};


// The line under the Readmissions card's figure while its pages show a newer CMS file (next) than the estimates' year (fy),
// both numbers: '' once they agree.
const yearSplit = (next, fy) => (next === fy ? '' : html`<p class="pc__yr">${fillCopy(SHARED, 'yearSplitCard', { next: String(next), fy: String(fy) })}</p>`);

// A card's heading: the program's name, then its abbreviation (CMS's name on hover) unless the name holds it (abBeside).
const cardHead = (p) => html`<h3><span>${p.name}</span>${abBeside(p) ? html` <abbr class="ab" title="${p.long}">${p.ab}</abbr>` : ''}</h3>`;

// A program's card: its name and abbreviation, dek, takeaway and histogram, national figure (an estimate, for the year),
// the year line (the Readmissions card's, yearSplit) and the way to its page.
function card(p, { hospitals, facts, fy, hrrpFy, domain }) {
  if (!TAKEAWAYS[p.id] || !FIGURES[p.id]) throw new RangeError(`hub home: the directory has no figure for the program "${p.id}"`);
  const bins = programBins(hospitals, p.id);
  const members = hospitals.filter((h) => h.est && inProgram(h.est, p.id));
  const { big, sub } = FIGURES[p.id](facts, fy);
  // The way to its page: a program whose page here is under construction (stage soon) says so.
  const link = underConstruction(p) ? 'dirBuilding' : 'dirOpen';
  // Only the groups the program has: a program without bonuses (or without a hospital at $0) says nothing of them.
  const parts = [
    bins.cut && fill('histCut', { n: count(bins.cut) }),
    bins.zero && fill('histZero', { n: count(bins.zero), zero: money(0) }),
    bins.bonus && fill('histPartBonus', { n: count(bins.bonus) }),
  ].filter(Boolean);
  const label = fill('histLabel', { n: count(bins.n), program: p.long, fy, bin: String(BIN_POINTS), parts: parts.join(', ') });
  return html`<article class="pc">
${cardHead(p)}
<p class="pc__dek">${programDek(p.id)}</p>
<figure><figcaption>${TAKEAWAYS[p.id](members, bins)}</figcaption>${histogram(bins, { domain, label })}</figure>
<p class="pc__big">${big}${estimateTag()}</p>
<p class="pc__sub">${sub}</p>
${p.id === 'hrrp' ? yearSplit(hrrpFy, Number(fy)) : ''}
<a class="go" href="${p.path}" aria-label="${fill(`${link}Label`, { ab: p.ab, name: p.name })}">${fill(link, { ab: p.ab })}${arrow}</a>
</article>`;
}

// A scenario's card (web/site.js `scenario`): its name, the statute's name for the requirement, its dek, the national
// range of Medicaid revenue lost (low case to high, from the shell's facts: figure) with the scenario tag, and the way to
// its page. No histogram: the dollar estimates hold no scenario.
function scenarioCard(p, figure) {
  if (!figure?.scenario) throw new RangeError(`hub home: the directory has no figure for the scenario "${p.id}" (hub/model.js shellFacts)`);
  const { year, lost } = figure.scenario;
  return html`<article class="pc pc--scen">
${cardHead(p)}
<p class="pc__dek">${programDek(p.id)}</p>
<p class="pc__big">${moneyRange(lost.low, lost.high)} ${scenarioTag(year)}</p>
<p class="pc__sub">${COPY.dirScenarioSub}</p>
<a class="go" href="${p.path}" aria-label="${fill('dirOpenScenarioLabel', { name: p.name })}">${COPY.dirOpenScenario}${arrow}</a>
</article>`;
}

// The card of a program live here outside the dollar estimates and counted in hospitals (TEAM's list, the infection
// results): its name, CMS's name, its dek, the count (figure: the shell's facts', the footer's same count) over its line
// (the figure's `sub`, filled from its `values`) and the way to its page. No histogram and no estimate tag: the dollar
// estimates hold no such program.
function countCard(p, figure) {
  if (!Number.isInteger(figure?.count)) throw new RangeError(`hub home: the directory has no count for the program "${p.id}" (hub/model.js shellFacts)`);
  return html`<article class="pc pc--model">
${cardHead(p)}
<p class="pc__dek">${programDek(p.id)}</p>
<p class="pc__big">${fill('dirCountBig', { n: count(figure.count) })}</p>
<p class="pc__sub">${fill(figure.sub, figure.values)}</p>
<a class="go" href="${p.path}" aria-label="${fill('dirOpenLabel', { ab: p.ab, name: p.name })}">${fill('dirOpen', { ab: p.ab })}${arrow}</a>
</article>`;
}

// A slip for a program with no figure here: its abbreviation, name and dek over an empty hatched band that says whether
// it is under construction (web/site.js underConstruction) or under consideration, linking to its placeholder page
// (hub/coming.js).
const slip = (p) => html`<a class="slip" href="${p.path}"><abbr class="ab" title="${p.long}">${p.ab}</abbr><b>${p.name}</b><span>${programDek(p.id)}</span><span class="hh__nextbox slip__none"><span>${underConstruction(p) ? COPY.soonBuilding : COPY.soonNone}</span></span></a>`;

// The directory. programs: the registry (SITE.programs); figures: the shell's facts' figures by program id (assets.shell
// .programs; a scenario's card reads its own); facts: storyFacts; hospitals: hubHospitals; fy: the fiscal year; hrrpFy:
// the year the Readmissions site's pages show (the estimates' when left out).
// The header's grouping (web/site.js NAV_GROUPS), so the site shows one: a heading per group with a program (the tab's
// label; beside the group holding the dollar estimates, their year), then its programs in registry order, the cards
// first: a card per program the dollar estimates hold (one with no page here is under construction: its card's link
// says so), per program live here outside them counted in hospitals (TEAM, the infection results) and per scenario;
// then a slip per program with no figure (stage soon outside the estimates), under construction or under consideration:
// the same split as the footer's figures and its lines (web/site.js isListed). The heading counts the programs
// live here, those under construction and those under consideration; a scenario is none of them. A program in a group
// the header has no tab for would be left out of every group: it throws instead, naming the program and the group.
export function directory({ programs, figures = {}, facts, hospitals, fy, hrrpFy = fy }) {
  for (const p of programs) if (!NAV_GROUPS.some((g) => g.id === p.group)) throw new RangeError(`hub home: the program "${p.id}" is in the group "${p.group}", which the header has no tab for (web/site.js NAV_GROUPS)`);
  const fyText = String(fy);
  const live = programs.filter((p) => p.stage === 'live' && !p.scenario).length;
  const building = programs.filter(underConstruction).length;
  const considered = programs.filter((p) => navState(p) === 'hidden').length;
  // The share axis every histogram shares with the story's charts (hub/client/scale.js), from each program's and the
  // net's percent of pay.
  const domain = shareDomain(hospitals);
  const cardOf = (p) => (p.inData ? card(p, { hospitals, facts, fy: fyText, hrrpFy, domain }) : p.scenario ? scenarioCard(p, figures[p.id]) : countCard(p, figures[p.id]));
  const groups = NAV_GROUPS.map((g) => {
    const members = programs.filter((p) => p.group === g.id);
    const cards = members.filter(isListed);
    const slips = members.filter((p) => !cards.includes(p));
    return { ...g, cards, slips, estimated: cards.some((p) => p.inData) };
  }).filter((g) => g.cards.length || g.slips.length);
  // The lede names the group that holds the dollar estimates: a registry with no program in them has none to name.
  const estimatedGroup = groups.find((g) => g.estimated);
  if (!estimatedGroup) throw new RangeError('hub home: no group holds a program with dollar estimates, so the directory\'s lede has no group to name');
  return html`<section class="bsec" id="programs" aria-labelledby="programs-h">
<div class="bsec__head"><div><p class="cap kicker">${COPY.dirKicker}</p><h2 id="programs-h">${building ? fill('dirHead', { live: capitalize(numberWord(live)), building: numberWord(building), more: numberWord(considered) }) : fill('dirHeadAll', { live: capitalize(numberWord(live)), more: numberWord(considered) })}</h2></div>
<p class="bsec__lede">${sentence('dirLede', { gross: html`<b>${money(facts.gross)}</b>` }, { fy: fyText, group: estimatedGroup.label })}</p></div>
${groups.map((g) => html`<div class="dg" data-group="${g.id}">
<p class="grp cap"><span>${g.label}</span>${g.estimated ? html`<span>${fill('dirGroupNote', { fy: fyText })}</span>` : ''}</p>
${g.cards.length ? html`<div class="dir">${g.cards.map(cardOf)}</div>
` : ''}${g.slips.length ? html`<div class="dir dir--slips">${g.slips.map(slip)}</div>
` : ''}</div>
`)}</section>`;
}

// ---------- methods, in brief ----------

// The worksheet's lines, by number: the formulas' "line 2" and the boxes beside the lines are these.
const LINE = { pay: 1, base: 2, hrrp: 3, hac: 4, vbp: 5, net: 6 };
const no = (n) => html`<span class="field__no">${count(n)}</span>`;
// The three points, each with its bold part (the copy key's B); the first names the fiscal year.
const POINTS = ['estStepPay', 'estStepRule', 'estStepAdd'];
// The stamps, one per sign; the hospital's shows.
const STAMPS = [['cut', 'stampCut', ''], ['bonus', 'stampBonus', ' stamp--rew'], ['zero', 'stampZero', ' stamp--ink']];

// The worksheet for a hospital with an estimate, h: the title (fiscal year, CCN), the six lines in a table (each line's
// amount in a cell worksheet.js can rewrite, each formula a note), then the line to find another hospital, the way to
// its page and its stamp. src: the hub asset's address, for the script that refills it. The table states its roles
// outright: on the narrowest phones its rows are laid out as a grid (hub/styles.css), and a browser can drop a table's
// own semantics when its parts change display.
function worksheet(h, { fy, src }) {
  const m = worksheetModel(h);
  const t = m.text;
  const cell = (key) => html`<td role="cell" data-ws="${key}"${key in OUTSIDE && !m.show[OUTSIDE[key]] ? html` data-na` : ''}>${t[key]}</td>`;
  const note = (words, flag = null) => html`<small${flag ? html` data-ws-if="${flag}"${m.show[flag] ? '' : html` hidden`}` : ''}>${words}</small>`;
  const row = (n, head, key, cls = null) => html`<tr role="row"${cls ? html` class="${cls}"` : ''}><td role="cell">${no(n)}</td><th scope="row" role="rowheader">${head}</th>${cell(key)}</tr>`;
  const factor = (key) => sentence('wsFactor', { factor: html`<span data-ws="${key}">${t[key]}</span>` }, { one: count(1), base: count(LINE.base) });
  const cut = rulePercent(HAC_CUT_PCT);
  return html`<div class="form wsx" data-worksheet data-src="${src}" data-ccn="${t.ccn}">
<p class="form__title"><span>${fill('wsTitle', { fy })}<span data-ws-ex> · ${COPY.wsExample}</span></span><span>${sentence('wsCcn', { ccn: html`<span data-ws="ccn">${t.ccn}</span>` })}</span></p>
<table class="wst" role="table"><caption class="vh">${fill('wsLabel', { fy })}</caption><tbody role="rowgroup">
${row(LINE.pay, sentence('wsPay', { name: html`<b data-ws="name">${t.name}</b>`, place: html`<span data-ws="place">${t.place}</span>` }), 'total')}
${row(LINE.base, html`${fill('wsBase')}${note(fill('wsBaseNote'))}`, 'base')}
${row(LINE.hrrp, html`${programById('hrrp').name}${note(factor('hrrpF'), 'hrrp')}`, 'hrrp')}
${row(LINE.hac, html`${programById('hacrp').name}${note(fill('wsCut', { cut, pay: count(LINE.pay), hrrp: count(LINE.hrrp), vbp: count(LINE.vbp) }), 'cut')}${note(fill('wsNoCut', { cut }), 'nocut')}`, 'hac')}
${row(LINE.vbp, html`${programById('hvbp').name}${note(factor('vbpF'), 'vbp')}`, 'hvbp')}
${row(LINE.net, html`${sentence('wsNet', { net: html`<b>${COPY.wsNetWord}</b>` }, { a: count(LINE.hrrp), b: count(LINE.hac), c: count(LINE.vbp) })}${estimateTag()}${note(COPY.wsNetNote)}`, 'net', 'wst__net')}
</tbody></table>
<div class="field wsx__foot"><p>${COPY.wsFind} <a data-ws="go" href="${m.href}">${COPY.wsGo}</a></p>${STAMPS.map(([sign, key, cls]) => html`<p class="stamp${cls}" data-sign="${sign}"${sign === m.sign ? '' : html` hidden`}>${HOSPITAL_COPY[key]}</p>`)}</div>
</div>`;
}

// "Methods, in brief": what an estimate is and how it is checked, how the dollars are made in three points, the way to the
// methods, and the worksheet for h (the example hospital). fy: the fiscal year; src: the hub asset's address; bands: the
// dollar file's back-test (its year, bands.fy), whose HAC cut comparison with cost reports gives how many hospitals it
// compared and its median miss (a log ratio, read as a percent and a direction as the HACRP Methods page reads it).
export function methodsBrief({ h, fy, src, bands }) {
  if (!h?.est) throw new RangeError(`hub home: the worksheet's hospital ${h?.ccn} has no estimate`);
  const fyText = String(fy);
  const { n, median } = bands.measures.hac.overall;
  return html`<section class="bsec ests" id="estimate" aria-labelledby="estimate-h">
<div><p class="cap kicker">${COPY.estKicker}</p><h2 id="estimate-h">${COPY.estHead}</h2>
<p>${fill('estText', { n: count(n), bfy: String(bands.fy), miss: absLogPct(median, 1), direction: COPY[median >= 0 ? 'estAbove' : 'estBelow'] })}</p>
<ol class="nsteps">${POINTS.map((key, i) => html`<li>${no(i + 1)}<span>${sentence(key, { b: html`<b>${COPY[`${key}B`]}</b>` }, key === 'estStepPay' ? { fy: fyText } : {})}</span></li>`)}</ol>
<a class="more" href="${SITE.pages.methods}">${COPY.estMore}${arrow}</a></div>
${worksheet(h, { fy: fyText, src })}
</section>`;
}

// ---------- your turn ----------

// The invitation in its dashed box: what to suggest, and the feedback form (feedback: its address, prefilled for the
// page), which opens in a new tab.
export const yourTurn = ({ feedback }) => html`<section class="ask" aria-labelledby="ask-h">
<div><p class="cap kicker">${COPY.askKicker}</p><h2 id="ask-h">${COPY.askHead}</h2><p>${COPY.askText}</p></div>
<div class="ask__act">${externalLink(feedback, html`${COPY.askGo}${arrow}`)}<p>${SHARED.footFeedbackNote}</p></div>
</section>`;
