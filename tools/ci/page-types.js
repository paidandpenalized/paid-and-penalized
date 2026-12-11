// The family's pages by address, built from the sites' own path helpers (web/site.js; HACRP's program, hospital,
// place, Methods and dictionary paths; the not-found page's, address.js), so the size budget (size-budget.js) and the
// browser checks' sample pages (tools/e2e/site.js) read one layout. No browser and no file access.
import { CCN } from '../../engine/js/ccn.js';
import { NOT_FOUND_ADDRESS } from '../../pipeline/site/address.js';
import { hospitalHref } from '../../sites/hacrp/web/hospital-table.js';
import { DICTIONARY_PAGE, METHODS_PATH, PROGRAM_PATH } from '../../sites/hacrp/web/links.js';
import { KINDS, placePath } from '../../sites/hacrp/web/place-paths.js';
import { HOSPITALS_PATH } from '../../sites/hacrp/web/view.js';
import * as hrrp from '../../sites/hrrp/web/links.js';
import * as sir from '../../sites/sir/web/links.js';
import * as team from '../../sites/team/web/links.js';
import * as wr from '../../sites/work-requirement/web/links.js';
import { PHYSICIAN_ADVISORS_PATH, PLACEHOLDER_PROGRAMS, SITE, hospitalFolderOf, hospitalPathOf } from '../../web/site.js';

export { DICTIONARY_PAGE, KINDS, METHODS_PATH, PROGRAM_PATH, placePath };
// A hospital's page, by its CCN (any case): '/hacrp/hospital/<ccn, lowercase>/'.
export const hospitalPath = (ccn) => hospitalHref(HOSPITALS_PATH, ccn);

const POLICY = new Set(Object.values(SITE.pages));
// The folders of the programs with no page here, each holding a placeholder page (hub/coming.js; type 'coming').
const PLACEHOLDERS = new Set(PLACEHOLDER_PROGRAMS.map((p) => p.path));
// The one folder name under prefix that path is, or null ('/a/b/' under '/a/' is 'b').
const folderUnder = (path, prefix) => {
  const name = path.startsWith(prefix) && path.endsWith('/') ? path.slice(prefix.length, -1) : '';
  return name && !name.includes('/') ? name : null;
};
// A path is a hospital's or a place's page when the helper that writes it writes it from the name in it. A hospital's page
// is in a hospital folder and is the path pathOf writes for the CCN in it (a CCN in any case).
const hospitalPageBy = (folder, pathOf) => (path) => {
  const ccn = folderUnder(path, folder)?.toUpperCase();
  return ccn !== undefined && CCN.test(ccn) && pathOf(ccn) === path;
};
// HACRP's and the hub's own hospital pages, by web/site.js hospitalPathOf (which a test holds equal to HACRP's own writer,
// hospitalPath).
const hospitalPageIn = (programId) => hospitalPageBy(hospitalFolderOf(programId), (ccn) => hospitalPathOf(programId, ccn));
const isHospital = hospitalPageIn('hacrp');
const isHubHospital = hospitalPageIn('hub');
// A place's page by the helper that writes it (placePath), under the program's folder.
const placeKindIn = (programPath, kinds, pathOf) => (path) => kinds.find((kind) => {
  const key = folderUnder(path, `${programPath}${kind}/`);
  return key !== null && pathOf(kind, key) === path;
}) ?? null;
// The kind of the place whose page is at a site path ('state' for '/hacrp/state/ca/'), or null for any other path.
export const placeKind = placeKindIn(PROGRAM_PATH, KINDS, placePath);

// A site of two pages, a program page and Methods (no hospital, place or dictionary pages): their predicates, from its
// links module's PROGRAM_PATH and METHODS_PATH.
const twoPages = (links) => ({
  program: (path) => path === links.PROGRAM_PATH,
  methods: (path) => path === links.METHODS_PATH,
});
// A program site's five page predicates, from its links module: PROGRAM_PATH, METHODS_PATH, DICTIONARY_PAGE,
// HOSPITALS_PATH, hospitalPath, KINDS and placePath.
const programPages = (links) => {
  const kindOf = placeKindIn(links.PROGRAM_PATH, links.KINDS, links.placePath);
  return {
    ...twoPages(links),
    dictionary: (path) => path === links.DICTIONARY_PAGE,
    hospital: hospitalPageBy(links.HOSPITALS_PATH, links.hospitalPath),
    place: (path) => kindOf(path) !== null,
  };
};

// The program sites with pages of their own (program, hospital, place, Methods and data dictionary), each with the
// predicates that sort a path into those types. A program site joins by adding its entry when its pages exist; its
// budgets join in size-budget.js (PROGRAM_BUDGETS). A test checks that every id here has budgets; a program's budgets
// may exist before its pages do.
export const PROGRAM_SITES = [
  {
    id: 'hacrp',
    pages: { program: (path) => path === PROGRAM_PATH, methods: (path) => path === METHODS_PATH, dictionary: (path) => path === DICTIONARY_PAGE, hospital: isHospital, place: (path) => placeKind(path) !== null },
  },
  { id: 'hrrp', pages: programPages(hrrp) },
  // A scenario's site: a program page and Methods.
  { id: 'work-requirement', pages: twoPages(wr) },
  // TEAM, a payment model: a program page and Methods (each hospital's TEAM numbers live on its hub page).
  { id: 'team', pages: twoPages(team) },
  // Hospital infections: a program page and Methods (each hospital's infections live on its hub page).
  { id: 'sir', pages: twoPages(sir) },
];
// The program-keyed types: those of a program's own pages, budgeted per program.
export const PROGRAM_TYPES = ['program', 'hospital', 'place', 'methods', 'dictionary'];
// { program, type } for a program site's own page, or null.
const programPage = (path) => {
  for (const site of PROGRAM_SITES)
    for (const type of PROGRAM_TYPES) if (site.pages[type]?.(path)) return { program: site.id, type };
  return null;
};

// The type of the page at a site path: 'hub', 'policy', 'coming', 'advisors' (the physician-advisor page, a placeholder
// for a section not built: hub/coming.js advisorsPage), 'program', 'methods', 'dictionary', 'hospital',
// 'place', 'hubHospital' or 'notFound'; null for a path that is none of them.
export function pageType(path) {
  if (path === '/') return 'hub';
  if (path === NOT_FOUND_ADDRESS) return 'notFound';
  if (POLICY.has(path)) return 'policy';
  if (PLACEHOLDERS.has(path)) return 'coming';
  if (path === PHYSICIAN_ADVISORS_PATH) return 'advisors';
  const own = programPage(path);
  if (own) return own.type;
  if (isHubHospital(path)) return 'hubHospital';
  return null;
}
// The id of the program whose page is at a site path ('hacrp', 'hrrp'), for the program-keyed types ('program', 'hospital',
// 'place', 'methods', 'dictionary'); null for any other page.
export const pageProgram = (path) => programPage(path)?.program ?? null;
