// The hospitals whose owner type this site shows differently from Care Compare: data/curated/ownership.json, the file the
// hospital master is built from (pp_engine/master.py read_ownership), read once per build and refused unless it passes its
// schema.
import { validate } from '../engine/js/schema.js';
import { REPO_ROOT, loadSchemas, readJson } from './files.js';

export const OWNERSHIP_FILE = 'data/curated/ownership.json';

let rows = null;

// Its rows, in the file's (CCN) order: { ccn, name, state, listed, ownership, since, sources }.
export function ownershipRows() {
  if (rows) return rows;
  const data = readJson(REPO_ROOT + OWNERSHIP_FILE);
  const schemas = loadSchemas();
  const errors = validate(schemas['ownership.schema.json'], data, { schemas });
  if (errors.length) throw new Error(`${OWNERSHIP_FILE} fails its schema:\n${errors.slice(0, 20).join('\n')}`);
  rows = data.hospitals;
  return rows;
}
