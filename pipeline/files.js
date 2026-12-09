// Repo file access for pipeline CLIs and tests. The engine itself never reads files.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));
export const PINNED_DIR = REPO_ROOT + 'data/pinned/';
export const SCHEMAS_DIR = REPO_ROOT + 'schemas/';
// What make build writes and make serve, the link check, the size budget and the browser checks read.
export const DIST_DIR = REPO_ROOT + 'dist/';

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

// Whether the module at metaUrl (its import.meta.url) is the script node was asked to run, not one imported by it: a
// CLI's guard around what it does on its own. False under node -e or a REPL, where there is no script.
export const isMain = (metaUrl) => process.argv[1] !== undefined && metaUrl === pathToFileURL(process.argv[1]).href;

// Every regular file under dir, as a '/'-separated path from it, in name order.
export const filesUnder = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();

// Writes a file, creating its folder first.
export function writeFileMkdir(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

// Year folders: fy<YYYY> (fiscal) or cy<YYYY> (calendar, a site whose data are by calendar year).
export const isYearFolder = (name) => /^(fy|cy)\d{4}$/.test(name);

// The newest year folder under a repo directory (e.g. data/emitted/hacrp), by name. A site uses one kind (the emitted
// layout test holds each file's fy to its folder).
export function newestYearFolder(dir) {
  if (!existsSync(REPO_ROOT + dir)) throw new RangeError(`no folder ${dir}`);
  const folders = readdirSync(REPO_ROOT + dir).filter(isYearFolder);
  if (!folders.length) throw new RangeError(`no year folder under ${dir}`);
  return folders.reduce((a, b) => (Number(b.slice(2)) > Number(a.slice(2)) ? b : a));
}

// The newest year folder's year, as a number.
export const newestYear = (dir) => Number(newestYearFolder(dir).slice(2));

// The hospital master for a fiscal year, repo-relative (written by `run.py emit`; see pp_engine/master.py).
export const masterPath = (fy) => `data/emitted/hospital/fy${fy}/hospital_master.json`;
// The HACRP site's emitted file for a fiscal year, repo-relative (written by `make emit`; see sites/hacrp/pipeline/emit.js).
export const hacrpPath = (fy) => `data/emitted/hacrp/fy${fy}/hacrp.json`;
// The Readmissions site's emitted file for a fiscal year, repo-relative (written by `make emit`).
export const hrrpPath = (fy) => `data/emitted/hrrp/fy${fy}/hrrp.json`;
// The dollar estimates for a fiscal year, repo-relative (written by `run.py emit`; see pp_engine/dollars.py).
export const dollarsPath = (fy) => `data/emitted/dollars/fy${fy}/dollars.json`;
// The Medicaid work-requirement scenario file for a base fiscal year (the HCRIS year), repo-relative (written by `run.py emit`).
export const medicaidPath = (fy) => `data/emitted/medicaid/fy${fy}/medicaid.json`;
// TEAM's emitted file for a fiscal year (written by `run.py emit`; pipeline/py/pp_pipeline/team).
export const teamPath = (fy) => `data/emitted/team/fy${fy}/team.json`;
// The hospital-infections file for a calendar year (written by `run.py emit`; pipeline/py/pp_pipeline/emit_sir.py).
export const sirPath = (cy) => `data/emitted/sir/cy${cy}/sir.json`;

export function readManifest() {
  return readJson(PINNED_DIR + 'manifest.json');
}

// The manifest's entry for a pinned input.
export function pinnedEntry(id) {
  const entry = readManifest().find((e) => e.id === id);
  if (!entry) throw new RangeError(`no pinned input "${id}" in the manifest`);
  return entry;
}

export function readPinned(id, encoding = 'utf8') {
  const entry = pinnedEntry(id);
  return readFileSync(PINNED_DIR + entry.path, encoding);
}

// Every schemas/*.schema.json, keyed by file name (which is also its $id).
export function loadSchemas() {
  return Object.fromEntries(
    readdirSync(SCHEMAS_DIR)
      .filter((f) => f.endsWith('.schema.json'))
      .map((f) => [f, readJson(SCHEMAS_DIR + f)]),
  );
}

// Repo files under a prefix, repo-relative: tracked ones, plus untracked ones not gitignored when asked (a fresh
// `make emit` before `git add`). Files deleted from the working tree are left out.
export function repoFiles(prefix = '', { untracked = false } = {}) {
  const args = ['ls-files', '-z', ...(untracked ? ['-co', '--exclude-standard'] : []), '--', prefix || '.'];
  return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' })
    .split('\0')
    .filter((p) => p && existsSync(REPO_ROOT + p));
}
