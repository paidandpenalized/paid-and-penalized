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
  ctx.emit({ path: PROGRAM_PATH, robots, text: programPage({ view, robots, assets, hospitalsUrl, csvUrl }) });
  ctx.emit({ path: METHODS_PATH, robots, text: methodsPage({ view, sources: loadSources(sir), robots, assets, searchUrl: hospitalsUrl }) });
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
