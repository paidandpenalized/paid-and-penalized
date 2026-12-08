// What the infections pages read at build time: the newest emitted SIR file (data/emitted/sir/, written by `run.py emit`),
// the manifest's entries for its pins (Methods lists them), and the pinned us-atlas topology (the map). File reads live here;
// the pages stay pure.
import { REPO_ROOT, newestYearFolder, readJson, readManifest, readPinned } from '../../../pipeline/files.js';
import { ATLAS_ID } from '../../../web/charts/geo.js';

let loaded = null;
let atlas = null;

// The SIR file, read once per build (its shape: schemas/sir.schema.json).
export function loadSir() {
  loaded ??= readJson(`${REPO_ROOT}data/emitted/sir/${newestYearFolder('data/emitted/sir')}/sir.json`);
  return loaded;
}

// The manifest's entry for each of the file's sources, in the file's order. Throws on a source the manifest lacks.
export function loadSources(sir = loadSir()) {
  const byId = new Map(readManifest().map((e) => [e.id, e]));
  return sir.sources.map((id) => {
    const entry = byId.get(id);
    if (!entry) throw new RangeError(`SIR: the manifest has no entry for the source ${id}`);
    return entry;
  });
}

// The pinned us-atlas topology the map is drawn from. Read once.
export function loadAtlas() {
  atlas ??= JSON.parse(readPinned(ATLAS_ID));
  return atlas;
}
