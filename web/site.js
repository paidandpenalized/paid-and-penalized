// Family-wide settings every page reads: the name, the canonical origin, the family's own pages, the licenses, the
// byline's profile, the feedback form, the hub's state, each site (its path, names and state) and the program registry.
// The hub or a site with released: false stays noindex and out of the sitemap even in a production build.
// pages: the hub's policy pages and the family's Methods, by name, in the order the footer's second field lists them,
// each labelled with web/copy.js's word of the same name (Terms: termsLink, which the footer's Terms line links too).
// feedback: the shared Google Form, and the names of its two prefilled questions (the site's name, the page's address).
export const SITE = {
  name: 'Paid & Penalized',
  origin: 'https://paidandpenalized.org',
  pages: { methods: '/methods/', about: '/about/', corrections: '/corrections/', accessibility: '/accessibility/', privacy: '/privacy/', terms: '/terms/' },
  // The site's text, charts and derived data, and its code.
  license: { content: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' }, code: { name: 'MIT' } },
  // This repository: the code that builds the site, its tests and its pinned inputs (a program's Methods page links it).
  repo: 'https://github.com/paidandpenalized/paid-and-penalized',
  // The byline's profile (the About page links it too).
  linkedin: 'https://www.linkedin.com/in/dalton-haslam',
  feedback: {
    url: 'https://docs.google.com/forms/d/e/1FAIpQLSekdB41siZs44_4gLNBGD2OqalK2TGNk7o8Q0bHl20ggYBy_Q/viewform',
    siteEntry: 'entry.2047320042',
    pageEntry: 'entry.1326474028',
  },
  // The family's own pages (the hub's).
  hub: { released: true },
  sites: {
    hacrp: { path: '/hacrp/', released: true, title: 'Hospital-Acquired Conditions', subtitle: 'HACRP' },
    hrrp: { path: '/hrrp/', released: true, title: 'Readmissions', subtitle: 'HRRP' },
    // A scenario, not a CMS payment program (the program's `scenario` below).
    'work-requirement': { path: '/work-requirement/', released: true, title: 'Medicaid Work Requirement', subtitle: 'Scenario' },
    // A payment model, not a penalty program; released (indexed, in the sitemap).
    // manyFiles: built from several CMS files, so /corrections/ gives the newest date CMS put on one of them.
    // onHub: its numbers also appear on the hub's hospital pages (TEAM's band), so /corrections/ lists its dates once the
    // hub is released, whether or not the site is (it was listed before TEAM's own release).
    team: { path: '/team/', released: true, title: 'Surgical Episodes', subtitle: 'TEAM', manyFiles: true, onHub: true },
    // CMS's hospital infection results (standardized infection ratios), not a payment program: the measures two programs
    // score. Released (indexed, in the sitemap). onHub: its section is on the hub's hospital pages.
    sir: { path: '/infections/', released: true, title: 'Infections', subtitle: 'SIR', onHub: true },
  },
  // Every program, live, under construction and under consideration, in the order the header's map, the footer and the
  // home page's directory list them (the map and the directory within each group).
  // Separate from `sites` (the sites built in this repo): a program here may have no site.
  //   name, ab, long   the tab's name, its short form, and CMS's name for the program (a scenario's: the statute's
  //                    heading for the requirement)
  //   path             the program's folder (a program not built here holds a placeholder page there)
  //   stage            live (a site here), soon (no page here: not built; the id is internal)
  //   group            the tab the program sits under, in the header's program map: penalties (a cut or bonus
  //                    for scores or reporting), measures (results CMS publishes that programs score), payments (an
  //                    adjustment to the rate or a payment's size), models (a payment model, and a scenario's
  //                    what-if); NAV_GROUPS holds their labels and order
  //   inData           whether the dollar estimates (hub/) include the program
  //   site             its site's id in `sites` where that differs from the program's own id (left out otherwise; siteOfProgram)
  //   next             true on the one program built next (Local Wages): under construction though the dollar
  //                    estimates do not include it (underConstruction)
  //   scenario         true for a scenario: a law's possible effect on hospitals, modeled here, not a payment CMS makes
  //                    (left out on every other program). Listed (a tab and a footer figure, its own range), never a
  //                    slip or a placeholder, and never in the dollar estimates.
  programs: [
    { id: 'hrrp', name: 'Readmissions', ab: 'HRRP', long: 'Hospital Readmissions Reduction Program', path: '/hrrp/', stage: 'live', group: 'penalties', inData: true },
    { id: 'hacrp', name: 'Hospital-Acquired Conditions', ab: 'HACRP', long: 'Hospital-Acquired Condition Reduction Program', path: '/hacrp/', stage: 'live', group: 'penalties', inData: true },
    { id: 'hvbp', name: 'Value-Based Purchasing', ab: 'HVBP', long: 'Hospital Value-Based Purchasing Program', path: '/hvbp/', stage: 'soon', group: 'penalties', inData: true },
    { id: 'infections', name: 'Infections', ab: 'SIR', long: 'Healthcare-associated infection measures (standardized infection ratios)', path: '/infections/', stage: 'live', group: 'measures', inData: false, site: 'sir' },
    { id: 'wage-index', name: 'Local Wages', ab: 'Wage index', long: 'Hospital Wage Index', path: '/wage-index/', stage: 'soon', group: 'payments', inData: false, next: true },
    { id: 'dsh', name: 'Low-Income Patients', ab: 'DSH + UC', long: 'Medicare Disproportionate Share Hospital and Uncompensated Care Payments', path: '/dsh/', stage: 'soon', group: 'payments', inData: false },
    { id: 'ime', name: 'Teaching', ab: 'IME', long: 'Indirect Medical Education Adjustment', path: '/ime/', stage: 'soon', group: 'payments', inData: false },
    { id: 'iqr', name: 'Quality Reporting', ab: 'IQR', long: 'Hospital Inpatient Quality Reporting Program', path: '/iqr/', stage: 'soon', group: 'penalties', inData: false },
    { id: 'pi', name: 'Electronic Health Records', ab: 'PI', long: 'Medicare Promoting Interoperability Program', path: '/pi/', stage: 'soon', group: 'penalties', inData: false },
    { id: 'team', name: 'Surgical Episodes', ab: 'TEAM', long: 'Transforming Episode Accountability Model', path: '/team/', stage: 'live', group: 'models', inData: false },
    { id: 'work-requirement', name: 'Medicaid Work Requirement', ab: 'Medicaid', long: 'Community Engagement Requirement for Applicable Individuals', path: '/work-requirement/', stage: 'live', group: 'models', inData: false, scenario: true },
  ],
};

// The site a page belongs to, by its path: the entry in SITE.sites whose path starts the page's, or null for the
// family's own pages (the hub).
export const siteOf = (path) => Object.values(SITE.sites).find((site) => path.startsWith(site.path)) ?? null;

// A program's site here (its entry in SITE.sites: `site`, else the program's own id), or null for a program with none.
export const siteOfProgram = (p) => (Object.hasOwn(SITE.sites, p.site ?? p.id) ? SITE.sites[p.site ?? p.id] : null);

// Care Compare, Medicare's hospital finder, and a hospital's page on it by its CCN (each site's record card links to it),
// with the "/" Care Compare's own address ends in (without it, Care Compare answers with a redirect to it).
export const CARE_COMPARE = 'https://www.medicare.gov/care-compare/';
export const careCompareHref = (ccn) => `${CARE_COMPARE}details/hospital/${encodeURIComponent(ccn)}/`;

// A program by its id (SITE.programs), or null for an id the registry has not.
export const programById = (id) => SITE.programs.find((p) => p.id === id) ?? null;

// The program whose folder holds a page's path (SITE.programs), or null for the family's own pages (the hub's).
export const programOf = (path) => SITE.programs.find((program) => path.startsWith(program.path)) ?? null;

// The registry's programs in the sets the family's pages show, each in the registry's order. Listed: the live programs
// (a scenario among them) and the not-built ones the dollar estimates already include: the footer's figures and the
// front page's cards. Unlisted: the rest, with no figure: the footer's lines under its figures and the front page's
// slips, each under construction or under consideration (underConstruction). Placeholder: every program with no page
// here (stage soon), whose folder holds the hub's placeholder page (hub/coming.js). A live program's folder holds its site.
// isListed: whether a program is listed (live, or not built but in the dollar estimates); the front page's directory
// gives such a program a card.
export const isListed = (p) => p.stage !== 'soon' || p.inData;
export const LISTED_PROGRAMS = Object.freeze(SITE.programs.filter(isListed));
export const UNLISTED_PROGRAMS = Object.freeze(SITE.programs.filter((p) => !LISTED_PROGRAMS.includes(p)));
export const PLACEHOLDER_PROGRAMS = Object.freeze(SITE.programs.filter((p) => p.stage === 'soon'));
// A program under construction: no page here yet, and on its way: the dollar estimates include it (inData: HVBP) or it is
// the one built next (`next`: Local Wages). "Under construction" says only that its page is on the way; whether the
// estimates hold the program is `inData` alone (a figure on its placeholder, a card on the front page, a figure in the
// footer: HVBP's, never Local Wages'). The header's map, its placeholder page, the footer, the front page's directory and
// a hospital page's link say so; the rest with no page here are under consideration.
export const underConstruction = (p) => p.stage === 'soon' && (p.inData || p.next === true);

// The header's four group tabs, in order: each program's `group` id and the tab's label. The labels are written here, as
// plain literals, so the shell's script (which imports this file) drops the whole list.
export const NAV_GROUPS = /* @__PURE__ */ Object.freeze([
  { id: 'penalties', label: 'Penalties & Bonuses' },
  { id: 'measures', label: 'Quality Measures' },
  { id: 'payments', label: 'Payments & Finances' },
  { id: 'models', label: 'Models & What-Ifs' },
]);

// How the header's program map shows a program: 'live' (linked), 'building' (linked to its placeholder, labelled under
// construction: underConstruction) or 'hidden' (a program still only under consideration: in neither the tabs nor the
// map).
export const navState = (p) => (p.stage !== 'soon' ? 'live' : underConstruction(p) ? 'building' : 'hidden');

// The abbreviation shown beside a program's name, or null when the name already holds it ("Medicaid Work Requirement",
// never "Medicaid Work Requirement Medicaid"): the header's map, the footer and the front page's directory.
export const abBeside = (p) => (p.name.includes(p.ab) ? null : p.ab);

// The groups the header shows, in tab order: each with its label and its shown programs (not hidden) in registry order;
// a group with none is dropped. programs: the registry (SITE.programs; a caller may pass another).
export const navGroups = (programs = SITE.programs) => NAV_GROUPS
  .map((g) => ({ ...g, programs: programs.filter((p) => p.group === g.id && navState(p) !== 'hidden') }))
  .filter((g) => g.programs.length > 0);

// The family's page for physician advisors (the bar's first extra, and the phone's map).
export const PHYSICIAN_ADVISORS_PATH = '/physician-advisors/';

// The standalone sites, each its own small site elsewhere: the bar's Tools list (and the phone's map), in this order,
// each opened in a new tab. Not in SITE, so the shell's script (which imports this file) drops the list.
export const STANDALONE_SITES = /* @__PURE__ */ Object.freeze([
  { name: 'Reweighted', url: 'https://reweighted.vercel.app/' },
  { name: 'Inpatient Only Lookup', url: 'https://inpatient-only-lookup.vercel.app/' },
  { name: 'Revenue at Stake', url: 'https://inpatient-only-lookup.vercel.app/revenue-at-stake/' },
  { name: '340B Swap', url: 'https://340b-swap.vercel.app/' },
  { name: 'Awaiting Placement', url: 'https://awaiting-placement.vercel.app/' },
  { name: 'Relative Value', url: 'https://relative-value-rho.vercel.app/' },
  { name: 'Medicare Money Flow', url: 'https://money-flow-medicare.vercel.app/' },
]);

// The folder that holds hospitals' pages: 'hub' (the hospital page across the programs, /hospital/), 'hacrp' or 'hrrp'
// (that site's hospital pages, under its program's folder); null for any other program, which has none yet.
export function hospitalFolderOf(programId) {
  if (programId === 'hub') return '/hospital/';
  return programId === 'hacrp' || programId === 'hrrp' ? `${programById(programId).path}hospital/` : null;
}

// The address of a hospital's page in a program (hospitalFolderOf), or null when the program has none for it. Every
// hospital in Medicare's hospital master has a hub page, inHub (the hub writes one for each, in the dollar file or
// outside it). A hospital in the dollar file has a HACRP page (inHacrp, which follows inHub unless a caller says the
// hospital is outside the dollar file), and one the Readmissions site lists (inHrrp, which the hub marks from that
// site's emitted file) a Readmissions page: the Readmissions site writes a page for every hospital in its data file.
// Folders are lowercase, so the CCN is too.
export function hospitalPathOf(programId, ccn, { inHrrp = false, inHub = true, inHacrp = inHub } = {}) {
  const folder = hospitalFolderOf(programId);
  return folder && (programId === 'hrrp' ? inHrrp : programId === 'hacrp' ? inHacrp : inHub) ? `${folder}${ccn.toLowerCase()}/` : null;
}
