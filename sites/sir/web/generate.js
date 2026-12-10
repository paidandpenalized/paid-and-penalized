// The infections site's page build: its manifest (pipeline/site/build.js lists it) and the generator that writes the program
// page and its Methods page. Its data: the emitted SIR file (data/emitted/sir/), the hospital master's places (peers, the
// table's city), and the pinned us-atlas outlines (the map).
import { builtOn } from '../../../engine/js/dates.js';
import { KIT_STYLES } from '../../../pipeline/site/assets.js';
import { robotsFor } from '../../../pipeline/site/context.js';
import { count } from '../../../web/render/format.js';
import { SITE } from '../../../web/site.js';
import { encodeHospitals } from './asset.js';
import { hospitalsCsv } from './csv.js';
import { loadAtlas, loadSir, loadSources } from './data.js';
import { METHODS_PATH, PROGRAM_PATH } from './links.js';
import { methodsPage } from './pages/methods.js';
import { programPage } from './pages/program.js';
import { programDescription, programTitle } from './pages/program.js';
import { programView } from './view.js';

// ctx: the build's context (pipeline/site/context.js); sir, atlas: data.js's loads (tests pass their own); released: whether
// the site's pages may be indexed in a production build; log: where progress lines go. Returns the two dates the hub's
// corrections page lists: CMS's release date of the file and the day the SIR file was built.
export function generateSir(ctx, { sir = loadSir(), atlas = loadAtlas(), released = SITE.sites.sir.released, log = console.log } = {}) {
  const robots = robotsFor({ env: ctx.env, released });
  const { assets } = ctx;
  const view = programView(sir, { atlas });
  const hospitalsUrl = ctx.asset('sir-hospitals', 'json', JSON.stringify(encodeHospitals(view.hospitals)));
  const csvUrl = ctx.asset('sir-hospitals', 'csv', hospitalsCsv(view));
  const sources = loadSources(sir);
  // What /llms.txt and the program page's JSON-LD say about the site's data: CMS's results file for the year, and the CSV of
  // every hospital (an asset, so a hashed path).
  const cms = sources.find((e) => e.id === `hai-cy${view.meta.cy}`);
  if (!cms) throw new RangeError(`Infections: no pinned CMS results file for CY${view.meta.cy} to name as the source`);
  const dataset = {
    id: 'sir', released, name: programTitle(view.meta), description: programDescription(view.meta), path: PROGRAM_PATH, methodsPath: METHODS_PATH, dictionaryPath: null,
    source: { title: cms.title, url: cms.landingPage ?? cms.downloadUrl }, coverage: { label: `CY${view.meta.cy}`, iso: `${view.meta.window.start}/${view.meta.window.end}` },
    downloads: [{ path: csvUrl, title: `Every hospital, CY${view.meta.cy} (CSV)`, note: 'infections reported and predicted, the ratio and CMS\'s call, for each hospital and measure' }],
    dataDir: null, patterns: [],
  };
  ctx.dataset(dataset);
  ctx.emit({ path: PROGRAM_PATH, robots, text: programPage({ view, robots, assets, hospitalsUrl, csvUrl, dataset }) });
  ctx.emit({ path: METHODS_PATH, robots, text: methodsPage({ view, sources, robots, assets, searchUrl: hospitalsUrl }) });
  log(`Infections: 2 pages under ${PROGRAM_PATH}, ${count(view.hospitals.length)} hospitals with a result`);
  return { updated: { cmsReleased: view.meta.released, changed: builtOn(sir.built_at) } };
}

// The infections site's build manifest: the program page's script (client/program.js), beside the figures' (assets.js.figure).
export const SIR = {
  id: 'sir',
  entries: { 'sir-program': 'sites/sir/client/program.js' },
  styles: [...KIT_STYLES, 'sites/sir/web/styles.css'],
  generate: (ctx, { log } = {}) => generateSir(ctx, { log }),
};
