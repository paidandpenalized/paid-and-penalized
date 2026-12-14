// The family's shell, around every page (layout.js page()): the header (the family bar, the ledger of group tabs with
// the dropdown each opens, the phone's program map and, on a program's pages, its numbered section menu) and the
// footer, the back of the form.
// Markup only: the look is web/styles/shell.css; the shell's script is web/client/shell.js (the theme buttons, the
// followed hospital, the phone's search button), the sticky offset and the section menu's scroll-spy web/client/topbar.js (on
// the header's .topbar class). Icons are CSS masks (tokens.css --icon-*), drawn on empty spans, so the shell holds no
// drawing and no inline style.
import { COPY } from '../copy.js';
import { COPY as NAV, glossOf } from '../nav-copy.js';
import { LISTED_PROGRAMS, NAV_GROUPS, PHYSICIAN_ADVISORS_PATH, SITE, STANDALONE_SITES, UNLISTED_PROGRAMS, abBeside, hospitalPathOf, navGroups, navState, programOf, underConstruction } from '../site.js';
import { fillAround, fillCopy, fillCopyKeep } from './components.js';
import { count, isoDate, money, moneyRange } from './format.js';
import { html } from './html.js';

// A link to another site: it opens in a new tab, and hidden words tell a screen reader so. text: words or markup.
// rel: the link's relations, noopener among them.
const newTab = html`<span class="vh">${COPY.newTab}</span>`;
export const externalLink = (href, text, { rel = 'noopener' } = {}) => html`<a href="${href}" target="_blank" rel="${rel}">${text}${newTab}</a>`;

const icon = (name) => html`<span class="ico ico--${name}" aria-hidden="true"></span>`;
const fill = (key, values) => fillCopy(COPY, key, values);

// The theme toggle, twice on every page: in the bar above 56em, in the footer at or below it (shell.css shows one). Hidden
// in the markup, since it does nothing without its script, which shows it.
const themeToggle = html`<button type="button" class="theme-toggle" aria-pressed="false" hidden>${icon('theme')}<span class="vh">${COPY.themeToggle}</span></button>`;

// The followed hospital's page in a program (hospitalPathOf: 'hub' for its own page), or null when it has none there.
const pageFor = (hospital, id) => hospitalPathOf(id, hospital.ccn, { inHrrp: hospital.inHrrp, inHub: hospital.inHub, inHacrp: hospital.inHacrp });

// The current mark, on a link to the page shown ("page"), or on the current group's button, which is no page ("true").
const currentIf = (yes, kind = 'page') => (yes ? html` aria-current="${kind}"` : '');
// Where All Programs goes: the family's front page, or with a followed hospital its own page (the front page for one
// without).
const allHref = (hospital) => (hospital && pageFor(hospital, 'hub')) || '/';

// The groups to show (SITE.programs is static, so they are worked out once, here, not per page).
const GROUPS = navGroups();

// A program's link, in a group's dropdown and in the map alike (one builder, so the two never differ). It carries
// data-program (the program's id), which the shell's script reads to point it at a followed hospital, and links to the
// followed hospital's page in the program (pageFor), else to its folder; one under construction (navState 'building',
// its folder holding the placeholder page) says so in a tag. Under its name, one line: its abbreviation (unless the name
// already holds it, abBeside: "Medicaid Work Requirement", not "…, Medicaid"; a scenario's then says scenario) and what
// it does (nav-copy.js glossOf). Its accessible name runs the same way, with commas where the eye has a dot or a new
// line: "Readmissions, HRRP, lowers pay for too many readmissions". The current program (here.program) is marked.
function programLink(p, { program }, hospital) {
  const lead = abBeside(p) ?? (p.scenario ? NAV.scenario : null);
  const words = glossOf(p.id);
  // A program the header shows with no line is a registry edit nav-copy.js did not follow: say which.
  if (words === undefined) throw new RangeError(`familyHeader: the program map has no line for "${p.id}" (web/nav-copy.js)`);
  const gloss = html`<span class="pmap__g"><span class="vh">, </span>${lead ? html`${lead}<span aria-hidden="true"> · </span><span class="vh">, </span>` : ''}${words}</span>`;
  return html`<a href="${(hospital && pageFor(hospital, p.id)) || p.path}" data-program="${p.id}"${currentIf(p.id === program)}>${p.name}${navState(p) === 'building' ? html`<span class="vh">,</span> <span class="pmap__tag">${NAV.underConstruction}</span>` : ''}${gloss}</a>`;
}

// A group's label (plain text, not a heading: the page's outline starts at its own h1) over its programs' links.
const groupList = (g, here, hospital) => html`<p>${g.label}</p><ul>${g.programs.map((p) => html`<li>${programLink(p, here, hospital)}</li>`)}</ul>`;

// The group tabs, in the row under the bar: All Programs, then a button per shown group (GROUPS), each followed by its own dropdown
// (g-<group id>), a native popover holding that group's programs (groupList), so it opens and closes with no script:
// the default toggle closes it on a second press, and opening another group's (an auto popover) closes it, as do Esc and
// a click elsewhere. Right after its button, so markup order is the visual and tab order and the button's next Tab goes
// into it. On a program's pages its group's button is current (the group in GROUPS that shows it); on the family's own
// pages All Programs is (here.all), but for the physician-advisor page (its own links are: advisorsLink); on the
// placeholder page of a program under consideration (hidden, so in no group) none is. here: the page's place
// (familyHeader).
function groupTabs(here, hospital) {
  const group = GROUPS.find((g) => g.programs.some((p) => p.id === here.program))?.id ?? null;
  return html`<nav class="groups" aria-label="${COPY.programs}"><a class="tab" href="${allHref(hospital)}"${currentIf(here.all)}>${COPY.allPrograms}</a>${GROUPS.map((g) => html`<button type="button" class="tab" popovertarget="g-${g.id}" data-group="${g.id}"${currentIf(g.id === group, 'true')}>${g.label}</button><div id="g-${g.id}" class="gmenu pop" popover>${groupList(g, here, hospital)}</div>`)}</nav>`;
}

// For Physician Advisors, in the bar and in the map: current on its own page (familyHeader's advisors).
const advisorsLink = (current) => html`<a href="${PHYSICIAN_ADVISORS_PATH}"${currentIf(current)}>${NAV.forPhysicianAdvisors}</a>`;

// The standalone sites under their label (plain text, as a group's), each opening in a new tab: the bar's Tools list and
// the map's last part.
const standaloneSites = () => html`<p>${NAV.standaloneSites}</p><ul>${STANDALONE_SITES.map((s) => html`<li>${externalLink(s.url, s.name)}</li>`)}</ul>`;

// The program map, the phone's Menu (one popover; shell.css shows it at or below 56em, where the tab row and the bar's
// extras are not): All Programs (data-program 'hub', for the follow), every shown group (groupList, as its dropdown has it),
// then the bar's extras. The current program (or All Programs, on the family's own pages; For Physician Advisors, on
// its own) is marked. here: the page's place (familyHeader).
function programMap(here, hospital) {
  return html`<div id="pmap" class="pop" popover><nav aria-label="${NAV.programMap}"><a href="${allHref(hospital)}" data-program="hub"${currentIf(here.all)}>${COPY.allPrograms}</a>${GROUPS.map((g) => html`<section>${groupList(g, here, hospital)}</section>`)}<section class="pmap__more">${advisorsLink(here.advisors)}${standaloneSites()}</section></nav></div>`;
}

// The followed hospital's chip: its name to its own page (plain text for a hospital without one), its estimated net (none
// when it has no estimate, or on a page whose own numbers are of another kind: chipNet false, the chip then marked
// data-chip-plain for the shell's script) and a link that stops following it, to the same program's page without a
// hospital (its folder, or the family's front page on the hub's pages: a page that names a hospital is that hospital's
// page). Without a hospital the chip is empty and hidden, for the shell's script to fill from the link's ?h=.
function chip({ path, hospital, fy, chipNet = true }) {
  const plain = chipNet ? '' : html` data-chip-plain`;
  if (!hospital) return html`<p class="chip" data-chip${plain} hidden></p>`;
  const { name, net } = hospital;
  const value = net === null || !chipNet ? '' : html` <span class="chip__v"><span class="vh">${fill('chipNet', { fy: String(fy) })} </span>${money(net, { sign: true })}</span>`;
  const own = pageFor(hospital, 'hub');
  const named = html`<span class="chip__t">${name}</span>${value}`;
  return html`<p class="chip" data-chip${plain}><span class="chip__k">${COPY.chipKey}</span>${own ? html`<a class="chip__n" href="${own}">${named}</a>` : html`<span class="chip__n">${named}</span>`}<a class="chip__x" href="${programOf(path)?.path ?? '/'}" aria-label="${fill('chipStop', { name })}">×</a></p>`;
}

// The "you are here" line at the head of the section row: the program's group (its tab's label) and its name, the arrow
// between them for the eye alone (a screen reader hears NAV.hereSep). Plain text, outside the section menu's nav, so it
// is no section to the menu's scroll-spy (web/client/topbar.js) or its focus-keeping (web/client/shell.js).
// here: { group, name }.
const hereLine = ({ group, name }) => html`<p class="fam__here"><span class="fam__here-g">${group}</span><span class="vh">${NAV.hereSep}</span> <span aria-hidden="true">›</span> <span class="fam__here-p">${name}</span></p>`;

// A program's numbered section menu, under the tabs: sections [{ id, label, href }], the current one (an id, or null)
// marked aria-current. The "you are here" line (here, or null for none) comes first, a row of its own, then the menu.
const sectionMenu = (sections, current, here) => html`<div class="wrap fam__sub">${here}<nav class="nav" aria-label="${COPY.navLabel}"><ol>${sections.map((s, i) => html`<li><a href="${s.href}" data-nav="${s.id}"${s.id === current ? html` aria-current="true"` : ''}><span class="nav__num">${String(i + 1)}</span>${s.label}</a></li>`)}</ol></nav></div>`;

// Where a program's page is, for the "you are here" line: its group's label (the group in GROUPS that shows it) and its
// name; a program in no shown group (one under consideration) has none. Worked out once per program, at load.
const HERE = new Map(GROUPS.flatMap((g) => g.programs.map((p) => [p.id, hereLine({ group: g.label, name: p.name })])));
// The line for a page's program id (null on the family's own pages): its markup, or '' for none.
const hereOf = (program) => HERE.get(program) ?? '';

// The header every page wears. Row one, the family bar: the wordmark (to /: the compact P&P mark first, shown on a phone,
// so that the link's name there starts with what it shows, then the two words, which the stylesheet shows or keeps for
// screen readers alone), the tagline, the bar's extras (For Physician Advisors and the Tools button with its list of
// standalone sites; on a phone they are in the program map instead), then the phone's search button and Menu button
// (which opens the program map; both stay put on the bar's row when the search opens as a row under it), the page's
// search (markup, or '' for none) and the theme toggle. Row two: the group tabs, each followed by its dropdown, then the
// followed hospital's chip, at the row's right end under the search (a row of its own under the tabs where they leave it
// no room; on a phone, with no tabs, a row of its own under the bar). Then the phone's program map (a popover, shown in
// the top layer). Row three, on a program's pages: its section menu. Markup order is the visual and tab order at every
// width (an open popover's links follow the button that opened it).
// The header carries the hub asset's address (the shell's script checks a followed hospital against it) and, on a
// hospital's page, its CCN.
//   path      the page's path
//   program   the current program's id (SITE.programs), or null on the family's own pages
//   hospital  { ccn, name, net: number|null, inHrrp, inHub?, inHacrp? } or null; inHub false (a hospital the newest
//             hospital master lacks): it has no hub or HACRP page, so the chip's name, All Programs and the map's HACRP
//             link go to none; inHacrp (default: inHub) false with inHub true (a hospital the dollar file lacks, which the hub
//             still writes a page for): no HACRP page only (web/site.js hospitalPathOf)
//   sections  [{ id, label, href }] or null; current: a section id or null
//   chipNet   false on a page whose numbers are of another kind than the family's Medicare estimates (the work
//             requirement's Medicaid scenario): the chip names the hospital only, so its net never sits beside them
//   advisors  true on the physician-advisor page: no tab is current, and its own links are
//   shell     the build's shell facts (assets.shell)
export function familyHeader({ path, program = null, hospital = null, sections = null, current = null, search = '', chipNet = true, advisors = false, shell }) {
  if (program !== null && !SITE.programs.some((p) => p.id === program)) throw new RangeError(`familyHeader: no program "${program}"`);
  if (sections !== null && (!Array.isArray(sections) || !sections.length)) throw new TypeError('familyHeader: sections must be a non-empty list or null');
  if (current !== null && !sections?.some((s) => s.id === current)) throw new RangeError(`familyHeader: no section "${current}"`);
  // Where the page is, for the tabs and the map: its program, whether All Programs is current (the family's own pages)
  // and whether For Physician Advisors is.
  const here = { program, all: program === null && !advisors, advisors };
  return html`<header class="topbar fam" data-hub-src="${shell.hubUrl}"${hospital ? html` data-hospital="${hospital.ccn}"` : ''}>
<div class="wrap fam__bar"><a class="wordmark" href="/"><span class="wordmark__short">${COPY.markLead}<span class="wordmark__pen">${COPY.markPen}</span><span class="vh">${COPY.markSep}</span></span><span class="wordmark__lead">${COPY.wordmarkLead}</span> <span class="wordmark__pen">${COPY.wordmarkPen}</span></a><p class="fam__tag">${COPY.tagline}</p><div class="fam__extras">${advisorsLink(advisors)}<button type="button" popovertarget="ptools">${NAV.tools}</button><div id="ptools" class="pop" popover>${standaloneSites()}</div></div><div class="fam__end"><button type="button" class="fam__find" aria-expanded="false" aria-controls="omni" hidden>${icon('search')}<span class="vh">${COPY.find}</span></button><button type="button" class="fam__menu" popovertarget="pmap">${NAV.menu}</button>${search}${themeToggle}</div></div>
<div class="wrap fam__row">${groupTabs(here, hospital)}${chip({ path, hospital, fy: shell.fy, chipNet })}</div>
${programMap(here, hospital)}
${sections ? sectionMenu(sections, current, hereOf(program)) : ''}</header>`;
}

// A search box: a combobox over a data asset (src) that a site's script mounts (web/client/omnibox.js) and shows; hidden
// without JavaScript. id: the box's own prefix and the form's id (the bar's box is "omni", which the phone's search
// button controls; a page's larger box in its hero is another); the visible find word begins the box's name, findRest
// goes on for screen readers; label names the form and its list; hero: the larger box's class; hub: the box searches the
// family's hospitals and states (data-hub, which hub/client/search.js mounts); only: the one kind of entry it lists
// (data-only, e.g. 'hospital'), or null for every kind.
export const searchForm = ({ id, src, label, find, findRest, placeholder, hero = false, hub = false, only = null }) => html`<form class="omni${hero ? ' omni--hero' : ''}" id="${id}" role="search" aria-label="${label}" data-src="${src}"${hub ? html` data-hub` : ''}${only ? html` data-only="${only}"` : ''} hidden>
<label class="omni__field" for="${id}-q"><span class="omni__label cap">${find}<span class="vh"> ${findRest}</span></span><input id="${id}-q" type="search" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="${placeholder}"></label>
<ul class="omni__list" id="${id}-list" role="listbox" aria-label="${label}" hidden></ul>
<p class="vh" role="status" aria-live="polite"></p>
</form>`;

// The tag every scenario number carries (the base year of its dollars).
export const scenarioTag = (year) => html`<span class="scen-tag">${fill('scenarioTag', { year: String(year) })}</span>`;

// Each listed program's figure in the footer, from the shell's facts: the estimated dollars (said to a screen reader as
// an estimate for the fiscal year), or for value-based purchasing the bonuses it moves, or for a program counted in
// hospitals (TEAM's list, the infection results) that count, with what it is (its copy key `rest`, filled from `values`)
// as its title and hidden words, or for a scenario its national
// range of Medicaid revenue lost, low to high, and the word "scenario", on the row's one line like the others (Dalton's
// review 11-11: no tag box here, the one place a scenario number goes without it); what it is in full, in its dollars'
// base year, is its title and, for a screen reader, hidden words after it.
function figureOf({ dollars, moved, scenario, count: n, rest: restKey, values }, estimated) {
  if (n !== undefined) {
    const figure = fill('footHospitals', { n: count(n) });
    const rest = fill(restKey, values);
    return html`<span class="ft__v" title="${figure} ${rest}">${figure}<span class="vh"> ${rest}</span></span>`;
  }
  if (scenario) {
    const full = fill('footScenarioFull', { year: String(scenario.year) });
    return html`<span class="ft__v" title="${full}">${fill('footScenario', { range: moneyRange(scenario.lost.low, scenario.lost.high) })}<span class="vh">, ${full}</span></span>`;
  }
  return html`<span class="ft__v"><span class="vh">${estimated} </span>${moved === undefined ? money(dollars) : fill('footMoved', { amount: money(moved) })}</span>`;
}

// The footer's programs field, a column per group of the header's (NAV_GROUPS: its order and labels; a group with no
// program is left out): the group's listed programs, which have figures, then its lines under them, each its words and
// its programs (a line with none is left out): those with no figure that are under construction, then those under
// consideration. Every registry program is in one group, so each is in the field once; a program in a group the header
// has no tab for would be in no column, so it throws instead, naming the program and the group. listed, unlisted: the
// registry's programs with a figure and without (web/site.js). Static, so worked out once, at load (FOOT_GROUPS).
export function footGroups(listed, unlisted) {
  for (const p of [...listed, ...unlisted]) if (!NAV_GROUPS.some((g) => g.id === p.group)) throw new RangeError(`familyFooter: the program "${p.id}" is in the group "${p.group}", which the header has no tab for (web/site.js NAV_GROUPS)`);
  return NAV_GROUPS.map(({ id, label }) => {
    const own = (list) => list.filter((p) => p.group === id);
    const soon = [[COPY.footBuilding, own(unlisted.filter(underConstruction))], [COPY.footConsidered, own(unlisted.filter((p) => navState(p) === 'hidden'))]]
      .filter(([, list]) => list.length);
    return { label, listed: own(listed), soon };
  }).filter((g) => g.listed.length || g.soon.length);
}
const FOOT_GROUPS = footGroups(LISTED_PROGRAMS, UNLISTED_PROGRAMS);

// One field of the footer's form: its number and label (a heading, so a screen reader can jump to it), then its body.
const footField = (no, label, body, cls) => html`<div class="field ft__f ${cls}"><h2 class="field__label"><span class="field__no">${String(no)}</span>${label}</h2>${body}</div>`;

// The footer, the back of the form: numbered fields, then the signature lines. 1, across the top, the programs in a
// column per group (FOOT_GROUPS): each group's programs with their figures (each by its name, then its abbreviation
// unless the name holds it: abBeside), and under them the group's rest by name, on a line each: those under construction
// (on their way: web/site.js underConstruction), then those under consideration. Under it, in a row: 2,
// the family's pages; 3, the family's estimates and their fiscal year (a program's own pages may show a newer one), the
// hospitals with an estimate and the day the estimates last changed, with the corrections page (which keeps each site's
// dates); 4, the feedback form. Then the byline and credit, what the data is and is not, the Terms line, the license,
// the form's number and, on a phone, the theme toggle. feedback: the form's address, prefilled for the page (layout.js
// feedbackFor); shell: the build's facts.
// No email address and no promise of a reply, a fix or a deletion.
export function familyFooter({ feedback, shell }) {
  const { fy, hospitals, changed, programs } = shell;
  // A listed program with no figure is a registry edit the facts (hub/model.js shellFacts) did not follow: say which.
  for (const p of LISTED_PROGRAMS) if (!Object.hasOwn(programs, p.id)) throw new RangeError(`familyFooter: the shell's facts have no figure for the listed program "${p.id}" (hub/model.js shellFacts)`);
  const fyText = String(fy);
  // Each figure is an estimate for the fiscal year, said to a screen reader beside it (field 3 says so on screen).
  const estimated = fill('footEstimated', { fy: fyText });
  // A line of programs by name after its words: each separator stays with the program after it, so no line ends on a "·".
  const named = (words, list) => html`${words} ${list.map((p, i) => {
    const link = html`<a href="${p.path}">${p.name}</a>`;
    return i ? html` <span class="nw">· ${link}</span>` : link;
  })}`;
  const ab = (p) => (abBeside(p) ? html`\u00a0<span class="ft__ab">${p.ab}</span>` : '');
  const byGroup = html`<div class="ft__gs">${FOOT_GROUPS.map(({ label, listed, soon }) => html`
<div class="ft__g"><h3 class="ft__gh">${label}</h3>${listed.length ? html`<ul class="ft__list" role="list">${listed.map((p) => html`<li><a href="${p.path}">${p.name}${ab(p)}</a> ${figureOf(programs[p.id], estimated)}</li>`)}</ul>` : ''}${soon.length ? html`<p class="ft__soon">${soon.map(([words, list], i) => html`${i ? html`<br>` : ''}${named(words, list)}`)}</p>` : ''}</div>`)}
</div>`;
  const site = html`<ul class="ft__links" role="list">${Object.entries(SITE.pages).map(([name, href]) => html`<li><a href="${href}">${name === 'terms' ? COPY.termsLink : COPY[name]}</a></li>`)}</ul>`;
  const asOf = html`<p>${fillAround((marks) => fill('footEstimates', marks), { hospitals: html`<span class="ft__lead">${fill('footHospitals', { n: count(hospitals) })}</span>` })}</p>
<p class="ft__note">${fillCopyKeep(COPY, 'footChanged', { date: isoDate(changed) }, ['date'])}<br><a href="${SITE.pages.corrections}">${COPY.footDates}</a></p>
<span class="stamp stamp--ink ft__stamp" aria-hidden="true">${COPY.footStamp}</span>`;
  const fb = html`${externalLink(feedback, html`${COPY.feedback}${icon('arrow')}`)}<p class="ft__note">${COPY.footFeedbackNote}</p>`;
  return html`<footer class="foot">
<div class="wrap">
<div class="form ft">
${footField(1, COPY.programs, byGroup, 'ft__progs')}
${footField(2, COPY.footSite, site, 'ft__site')}
${footField(3, fill('footAsOf', { fy: fyText }), asOf, 'ft__asof')}
${footField(4, COPY.footFeedback, fb, 'ft__fb')}
</div>
<div class="ft__base">
<p>${COPY.bylineLead} ${externalLink(SITE.linkedin, html`<span class="nw">${COPY.bylineName}</span>`)} · ${COPY.builtWith}</p>
<p>${COPY.affiliation}</p>
<p>${COPY.termsShort} <a href="${SITE.pages.terms}">${COPY.termsLink}</a></p>
<p>${COPY.licenseLead} ${externalLink(SITE.license.content.url, SITE.license.content.name, { rel: 'license noopener' })}</p>
<p class="ft__form">${fill('footForm', { yy: fyText.slice(-2), fy: fyText })}</p>
${themeToggle}
</div>
</div>
</footer>`;
}
