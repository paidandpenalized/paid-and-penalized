// The site the browser checks visit, with no browser of its own: which site (dist/ served locally, or E2E_BASE_URL), the
// engines, and the pages to visit. The launch command (launch.js) reads it as the checks do; lib.js adds the browser.
import { existsSync } from 'node:fs';
import { hospitalScenario } from '../../engine/js/medicaid/hospital.js';
import { isDecided } from '../../engine/js/hacrp/hospital.js';
import { hubModel } from '../../hub/data.js';
import { NEAR_MAX_MILES, estimatedPlaces } from '../../hub/hospital/outside-figures.js';
import { DIST_DIR } from '../../pipeline/files.js';
import { addressOf } from '../../pipeline/site/address.js';
import { htmlPages } from '../../pipeline/site/html.js';
import { createSiteServer, listen, stop } from '../../pipeline/site/serve.js';
import { readNewestEmitted } from '../../sites/hacrp/pipeline/build.js';
import { nationalContext } from '../../sites/hacrp/web/compare.js';
import { loadHacrp } from '../../sites/hacrp/web/data.js';
import { groupLabel } from '../../sites/hacrp/web/groups.js';
import { loadHrrp } from '../../sites/hrrp/web/data.js';
import { DICTIONARY_PAGE as HRRP_DICTIONARY_PAGE, KINDS as HRRP_KINDS, METHODS_PATH as HRRP_METHODS_PATH, PROGRAM_PATH as HRRP_PROGRAM_PATH, hospitalPath as hrrpHospitalPath } from '../../sites/hrrp/web/links.js';
import { buildPlaces } from '../../sites/hrrp/web/places.js';
import { METHODS_PATH as SIR_METHODS_PATH, PROGRAM_PATH as SIR_PROGRAM_PATH } from '../../sites/sir/web/links.js';
import { METHODS_PATH as WR_METHODS_PATH, PROGRAM_PATH as WR_PROGRAM_PATH } from '../../sites/work-requirement/web/links.js';
import { METHODS_PATH as TEAM_METHODS_PATH, PROGRAM_PATH as TEAM_PROGRAM_PATH } from '../../sites/team/web/links.js';
import { nearestTo, pointOf } from '../../web/charts/geo.js';
import { labelAt } from '../../web/whatif/marks.js';
import { SITE, hospitalPathOf, programById } from '../../web/site.js';
import { DEFAULT_SKIP_STATE } from '../../web/skip-state.js';
import { DICTIONARY_PAGE, KINDS, METHODS_PATH, PROGRAM_PATH, hospitalPath, placeKind } from '../ci/page-types.js';

// The browser engines Playwright drives, by the name E2E_ENGINE takes.
export const ENGINES = ['chromium', 'firefox', 'webkit'];

// The origin of the site E2E_BASE_URL names (no trailing slash), or null when it names none. Only http and https.
export function baseUrlFromEnv() {
  if (!process.env.E2E_BASE_URL) return null;
  const url = new URL(process.env.E2E_BASE_URL);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new RangeError('E2E_BASE_URL must be an http or https address');
  return url.origin;
}

// The site under test: dist/ (make build) served with its real _headers by make serve's server on a free loopback port,
// or the site E2E_BASE_URL names (a preview, a deployed site), which nothing is started for. Returns its origin (base:
// http://127.0.0.1:<port>, no trailing slash) and close(), which stops the server.
export async function startSite() {
  const given = baseUrlFromEnv();
  if (given) return { base: given, close: async () => {} };
  if (!existsSync(DIST_DIR)) throw new Error('dist/ not found: run `make build` first (or set E2E_BASE_URL)');
  const server = createSiteServer(DIST_DIR);
  const port = await listen(server);
  return { base: `http://127.0.0.1:${port}`, close: () => stop(server) };
}

// The first place page of each kind that dist/ holds, by file name: '/hacrp/<kind>/<key>/'.
function firstPlaces() {
  const first = new Map();
  for (const path of htmlPages(DIST_DIR).map(addressOf)) {
    const kind = placeKind(path);
    if (kind !== null && !first.has(kind)) first.set(kind, path);
  }
  for (const kind of KINDS) if (!first.has(kind)) throw new Error(`samplePages: no ${kind} page in dist/ (run make build)`);
  return first;
}

// The sample of a type from table ([type, what it is, test(row, joined)]): the first of rows that passes its test, joined
// (join(row)) to what the test also reads, as { type, name, path: pathOf(row), hospital: row }. label names the caller
// in an error.
function sampleOf(label, table, type, rows, pathOf, join = () => null) {
  const [, what, test] = table.find(([t]) => t === type) ?? [];
  if (!test) throw new RangeError(`${label}: no sample type "${type}"`);
  const found = rows.find((row) => test(row, join(row)));
  if (!found) throw new Error(`${label}: no hospital ${what} in the data`);
  return { type, name: type, path: pathOf(found), hospital: found };
}

// The sample hospitals by type, each the first in the newest HACRP file (in the file's order) that CMS cut, that has no
// score, that has a score and was not cut, and that is in no HACRP decision (Maryland's: the hatched "N/A" pill, which axe
// leaves some text unjudged under): [type, what it is, the test].
const HOSPITALS = [
  ['hospital-cut', 'with a payment cut', (h) => isDecided(h) && h.paymentReduction === 'Yes'],
  ['hospital-unscored', 'with no score', (h) => h.total === null],
  ['hospital-not-cut', 'with a score and no cut', (h) => isDecided(h) && h.paymentReduction === 'No'],
  ['hospital-no-decision', 'with no HACRP decision (the hatched N/A pill)', (h) => h.paymentReduction === 'N/A'],
];

// The sample hospital's page of a type (HOSPITALS), { type, name, path, hospital: its emitted record }, from the
// emitted data alone (no walk of dist/). all: the newest HACRP file's hospitals, when the caller has read them.
export const hospitalSample = (type, all = readNewestEmitted().hospitals) => sampleOf('hospitalSample', HOSPITALS, type, all, (h) => hospitalPath(h.ccn));

// The sample hospitals' pages across the programs (the hub's), by type, each the first in the dollar file's order that
// has an estimate with a net cut and the hospital-acquired conditions cut, that is in Maryland (no estimate: the
// variant page), and, outside Virginia (never a page of the hospitals a page must not default to) and with an estimate,
// whose Medicaid work-requirement band (hub/hospital/medicaid.js) draws a scenario, and whose band gives only the reason
// it has none for a class the scenario can't reach (no expansion group in CMS-64, or no cost report; the net-cut sample
// above already shows a non-expansion state's), and whose infections section has every part and a Medicaid band after it
// (any scenario row draws one): [type, what it is, the test (h, its scenario: hospitalScenario's, or null)].
const bandSample = (h) => h.est !== null && h.state !== DEFAULT_SKIP_STATE;
// An infections section (hub/hospital/infections.js) with every part drawn: a row tinted for CMS's worse call, CMS's
// reason across a measure with no ratio, the HACRP column and the HVBP line.
const fullInfections = (r) => Boolean(r?.hac && r.vbp && r.m.some((e) => e.call === 'worse') && r.m.some((e) => e.sir === null));
const HUB_HOSPITALS = [
  ['hub-hospital-cut', 'with a net cut and the HAC cut', (h) => h.est !== null && h.est.cut && h.est.net < 0],
  ['hub-hospital-maryland', 'in Maryland', (h) => h.status === 'maryland'],
  ['hub-hospital-medicaid', 'with a Medicaid scenario band', (h, one) => bandSample(h) && Boolean(one?.shares)],
  ['hub-hospital-medicaid-reason', 'with a Medicaid band giving only its reason (no expansion group or no cost report)',
    (h, one) => bandSample(h) && ['no_viii_group', 'no_cost_report'].includes(one?.reason)],
  ['hub-hospital-infections', 'with the fullest infections section (a worse call, a measure with no ratio, HACRP and HVBP) and a Medicaid band after it',
    (h, one) => bandSample(h) && one !== null && fullInfections(hubModel().hub.sir.hospitals.get(h.ccn))],
];

// The sample hospital's page across the programs of a type (HUB_HOSPITALS), { type, name, path, hospital: its hub
// record }, from the emitted data alone. model: hubModel()'s answer (its hub and hospitals, worked out once per process).
export const hubHospitalSample = (type, { hub, hospitals } = hubModel()) => sampleOf('hubHospitalSample', HUB_HOSPITALS, type, hospitals, (h) => hospitalPathOf('hub', h.ccn), (h) => hospitalScenario(hub.medicaid, h.ccn));

// The sample hospitals outside Medicare's penalty programs (hub/outside.js), by type, each the first in the master's order
// that no program file lists (so its page carries the stamp), is not in Puerto Rico (whose maps differ), and has a point:
// a critical access hospital with a hospital the dollar file estimates within the nearest section's reach (so its page has
// the nearest table), and a VA hospital (a federal group: no nearest section, the US map). [type, what it is, the test
// (h, the estimated hospitals with a point)].
const outsideSample = (h) => !h.listed && h.state !== 'PR' && pointOf(h) !== null;
const OUTSIDE_HOSPITALS = [
  ['hub-hospital-outside-cah', 'critical access, outside the programs, with estimated hospitals near it',
    (h, estimated) => outsideSample(h) && h.group === 'critical_access' && (nearestTo(estimated, pointOf(h), { k: 1 })[0]?.miles ?? Infinity) <= NEAR_MAX_MILES],
  ['hub-hospital-outside-federal', 'a VA hospital outside the programs', (h) => outsideSample(h) && h.group === 'va'],
];

// The sample outside hospital's page of a type (OUTSIDE_HOSPITALS), { type, name, path, hospital: its outside record }.
export function outsideHospitalSample(type, { hospitals, outside } = hubModel()) {
  const estimated = estimatedPlaces(hospitals);
  return sampleOf('outsideHospitalSample', OUTSIDE_HOSPITALS, type, outside, (h) => hospitalPathOf('hub', h.ccn), () => estimated);
}

// The sample Readmissions hospital pages (sites/hrrp/), by type, each the first hospital in the newest Readmissions file
// with a payment cut and an estimate of its dollars, with no cut, or with no estimate: [type, what it is, the test].
const HRRP_HOSPITALS = [
  ['hrrp-hospital-cut', 'with a payment cut and an estimate', (h) => h.paf < 1 && h.pen != null],
  ['hrrp-hospital-no-cut', 'with no payment cut', (h) => h.paf >= 1],
  ['hrrp-hospital-no-estimate', 'with no estimate of its dollars', (h) => h.pen == null],
];

// The sample Readmissions hospital page of a type (HRRP_HOSPITALS), { type, name, path, hospital: its record }, from the
// newest Readmissions file alone.
const hrrpHospitalSample = (type, all = loadHrrp().hospitals) => sampleOf('hrrpHospitalSample', HRRP_HOSPITALS, type, all, (h) => hrrpHospitalPath(h.id));

// The Readmissions site's first place of each kind, [{ type, name, path }] ('hrrp-state', ...), in the order buildPlaces lists them.
function hrrpPlaceSamples({ hospitals, meta } = loadHrrp()) {
  const { list } = buildPlaces(hospitals, meta);
  return HRRP_KINDS.map((kind) => {
    const place = list.find((p) => p.kind === kind);
    if (!place) throw new Error(`hrrpPlaceSamples: no ${kind} in the Readmissions data`);
    return { type: `hrrp-${kind}`, name: `hrrp-${kind}`, path: place.path };
  });
}

// The HACRP hospital pages whose peer chart ("among hospitals like it": one row per group the hospital belongs to, over
// a shared axis of scores) is hardest to fit, [{ type, name, path }], from the data alone: the one with the longest
// group name, and the two whose marks sit furthest left and furthest right among those whose label the chart would
// centre under the mark (web/whatif/marks.js labelAt), where a centred label reaches furthest past the drawing's
// edge. Each is the first in the newest HACRP file's order among those that tie.
export function peerChartSamples() {
  const { hospitals, master, model, dollars } = loadHacrp();
  const nat = nationalContext({ hospitals, master, model, dollars });
  const [lo, hi] = [nat.edges[0], nat.edges[nat.edges.length - 1]];
  const charted = hospitals.filter((h) => h.total !== null && nat.groupsOf(h.ccn).length >= 2);
  const longest = (h) => Math.max(...nat.groupsOf(h.ccn).map((g) => groupLabel(g.kind, g.key, { metro: master.get(h.ccn)?.cbsaName }).length));
  const centred = charted.filter((h) => labelAt((h.total - lo) / (hi - lo)).anchor === 'middle');
  if (!centred.length) throw new Error('peerChartSamples: no hospital in the data has a peer chart with a centred label');
  const pick = (type, h) => ({ type, name: type, path: hospitalPath(h.ccn) });
  return [
    pick('peers-long-name', charted.reduce((a, b) => (longest(b) > longest(a) ? b : a))),
    pick('peers-mark-left', centred.reduce((a, b) => (b.total < a.total ? b : a))),
    pick('peers-mark-right', centred.reduce((a, b) => (b.total > a.total ? b : a))),
  ];
}

// One page of every type, [{ type, name, path }]: the hub's home and each of its policy pages, a program's
// placeholder page (value-based purchasing's, the one with a figure), the program page, its Methods and dictionary, the three sample hospitals
// (hospitalSample), the first region, division, state and metro page in dist/, the five sample hospitals' pages across the
// programs (hubHospitalSample), the Readmissions program page, its three sample hospitals' pages (hrrpHospitalSample), its
// first place of each kind (hrrpPlaceSamples) and its Methods page and its data dictionary, the work requirement's
// program page and its Methods page, the infections program page and its Methods page, and
// a path no page has (the not-found page, served with status 404). name is the page's
// name in a test's title: its type, and a policy page's path; never a hospital's name or address. Needs dist/ and the
// emitted data, whichever site the browser visits.
export function samplePages() {
  const all = readNewestEmitted().hospitals;
  const hrrpData = loadHrrp();
  const page = (type, path) => ({ type, name: type, path });
  const places = firstPlaces();
  return [
    page('hub', '/'),
    ...Object.values(SITE.pages).map((path) => ({ type: 'policy', name: `policy ${path}`, path })),
    page('coming', programById('hvbp').path),
    page('program', PROGRAM_PATH),
    ...HOSPITALS.map(([type]) => hospitalSample(type, all)),
    ...KINDS.map((kind) => page(kind, places.get(kind))),
    page('methods', METHODS_PATH),
    page('dictionary', DICTIONARY_PAGE),
    ...HUB_HOSPITALS.map(([type]) => hubHospitalSample(type)),
    ...OUTSIDE_HOSPITALS.map(([type]) => outsideHospitalSample(type)),
    page('hrrp-program', HRRP_PROGRAM_PATH),
    ...HRRP_HOSPITALS.map(([type]) => hrrpHospitalSample(type, hrrpData.hospitals)),
    ...hrrpPlaceSamples(hrrpData),
    page('hrrp-methods', HRRP_METHODS_PATH),
    page('hrrp-dictionary', HRRP_DICTIONARY_PAGE),
    page('wr-program', WR_PROGRAM_PATH),
    page('wr-methods', WR_METHODS_PATH),
    page('team-program', TEAM_PROGRAM_PATH),
    page('team-methods', TEAM_METHODS_PATH),
    page('sir-program', SIR_PROGRAM_PATH),
    page('sir-methods', SIR_METHODS_PATH),
    page('not-found', '/no-page-has-this-address/'),
  ];
}
