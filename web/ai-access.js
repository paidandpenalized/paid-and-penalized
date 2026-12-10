// What the family tells machines about itself: each program site's dataset (one object, registered with
// ctx.dataset() by its generator) and the JSON-LD built from it (a Dataset block on the program page, a WebSite block on
// the home page). hub/llms.js writes /llms.txt from the same objects, so the two never disagree. Pure: no file access.
import { SITE } from './site.js';

// A dataset, as a site's generator registers it:
//   id           the site's id in SITE.sites
//   released     the site's own released flag (an unreleased site is left out of /llms.txt)
//   name, description   the program page's title and description, as the page's own head has them
//   path, methodsPath   the program page and its Methods page (site paths)
//   dictionaryPath      the data dictionary's page, or null
//   source       { title, url }: the CMS source the numbers come from
//   coverage     { label, iso }: the data year as words ("FY 2027") and as an ISO 8601 interval
//   downloads    [{ path, title, note }]: the CSVs listed one by one (site paths; a path that is a file the site wrote)
//   dataDir      the folder its /data/ files are in (null when it writes none there), so /llms.txt can tell its files
//   patterns     [{ regex, text, note }]: a family of CSVs described by one line (a file in dataDir that matches is covered)
const STRINGS = ['id', 'name', 'description', 'path', 'methodsPath'];
export function checkDataset(d) {
  for (const key of STRINGS) if (typeof d?.[key] !== 'string' || !d[key]) throw new TypeError(`dataset: ${key} must be a non-empty string`);
  if (typeof d.released !== 'boolean') throw new TypeError(`dataset ${d.id}: released must be true or false`);
  if (!/^https:\/\//.test(d.source?.url ?? '') || !d.source.title) throw new TypeError(`dataset ${d.id}: source needs a title and an https url`);
  if (!d.coverage?.label || !d.coverage.iso) throw new TypeError(`dataset ${d.id}: coverage needs a label and an ISO interval`);
  if (!Array.isArray(d.downloads) || !d.downloads.every((x) => x.path?.startsWith('/') && x.title)) throw new TypeError(`dataset ${d.id}: downloads need a path and a title`);
  if (!Array.isArray(d.patterns) || !d.patterns.every((x) => x.regex instanceof RegExp && x.text)) throw new TypeError(`dataset ${d.id}: patterns need a regex and a text`);
  return d;
}

const creator = () => ({ '@type': 'Person', name: 'Dalton Haslam' });

// The ISO 8601 interval of a federal fiscal year (October 1 to September 30): fiscalYearInterval(2027) is "2026-10-01/2027-09-30".
export const fiscalYearInterval = (fy) => `${fy - 1}-10-01/${fy}-09-30`;

// The Dataset block for a dataset's program page: name, description, url, creator, isBasedOn, temporalCoverage, license and a
// DataDownload for each CSV in downloads (never a file that is not one).
export function datasetLd(d) {
  const csvs = d.downloads.filter((x) => x.path.endsWith('.csv'));
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: d.name,
    description: d.description,
    url: SITE.origin + d.path,
    creator: creator(),
    isBasedOn: d.source.url,
    temporalCoverage: d.coverage.iso,
    license: SITE.license.content.url,
    ...(csvs.length ? { distribution: csvs.map((x) => ({ '@type': 'DataDownload', encodingFormat: 'text/csv', name: x.title, contentUrl: SITE.origin + x.path })) } : {}),
  };
}

// The home page's WebSite block.
export const webSiteLd = (description) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE.name,
  url: SITE.origin + '/',
  description,
  creator: creator(),
});
