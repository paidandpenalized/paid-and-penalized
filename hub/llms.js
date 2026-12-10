// /llms.txt: the family's front door for AI crawlers and agents, in the llmstxt.org shape (a title, a one-paragraph summary,
// then sections of links). It is written from what the build registered (ctx.datasets: each program site's dataset, from
// web/ai-access.js; ctx.dataFiles: every file under /data/) and the family's own settings, so no count or year is typed here.
// A site that is not released is left out, as the sitemap leaves it out.
import { COPY as SHARED } from '../web/copy.js';
import { SITE } from '../web/site.js';
import { COPY as HOME } from './home/copy.js';

const abs = (path) => SITE.origin + path;
const link = (title, path, note) => `- [${title}](${abs(path)})${note ? `: ${note}` : ''}`;
const tag = (d) => SITE.sites[d.id]?.subtitle ?? d.id;
const order = (d) => { const i = Object.keys(SITE.sites).indexOf(d.id); return i < 0 ? Infinity : i; };

// The /data/ files a dataset owns that /llms.txt neither lists nor covers by a pattern line: a build that writes one stops
// here, so the file is listed or described before it ships.
function uncovered(d, dataFiles) {
  const listed = new Set(d.downloads.map((x) => x.path));
  return dataFiles.filter((f) => d.dataDir && f.startsWith(d.dataDir) && !listed.has(f) && !d.patterns.some((p) => p.regex.test(f)));
}

export function llmsTxt(ctx) {
  const datasets = (ctx.datasets ?? []).filter((d) => d.released).sort((a, b) => order(a) - order(b));
  const dataFiles = ctx.dataFiles ?? [];
  const owned = (f) => (ctx.datasets ?? []).some((d) => d.dataDir && f.startsWith(d.dataDir));
  const stray = [...datasets.flatMap((d) => uncovered(d, dataFiles)), ...dataFiles.filter((f) => !owned(f))];
  if (stray.length) throw new RangeError(`llms.txt: ${stray.length} data files are neither listed nor matched by a pattern: ${stray.slice(0, 3).join(', ')}`);

  const years = datasets.map((d) => `${tag(d)} ${d.coverage.label}`).join(', ');
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${HOME.description} Free and open: the data, charts and text are licensed ${SITE.license.content.name} (${SITE.license.content.url}).`,
    '',
    `How to cite: ${SITE.name}, Dalton Haslam, MD, MBA, ${abs('/')}${years ? `, data ${years}` : ''}`,
    '',
    `${SHARED.termsShort} ${SHARED.affiliation}`,
    '',
  ];
  if (datasets.length) {
    lines.push('## Programs', '');
    for (const d of datasets) {
      lines.push(link(d.name, d.path, `${d.description} Data: ${d.coverage.label}. Source: ${d.source.title}, ${d.source.url}`));
      lines.push(link(`${tag(d)} methods`, d.methodsPath, 'how the numbers are worked out'));
      if (d.dictionaryPath) lines.push(link(`${tag(d)} data dictionary`, d.dictionaryPath, 'every column of the downloads'));
    }
    lines.push('', '## Data downloads', '');
    for (const d of datasets) {
      for (const x of d.downloads) lines.push(link(`${tag(d)}: ${x.title}`, x.path, x.note));
      for (const p of d.patterns) lines.push(`- ${tag(d)}: \`${abs(p.text)}\`${p.note ? `: ${p.note}` : ''}`);
    }
    lines.push('');
  }
  lines.push(
    '## About the site', '',
    link('Methods', SITE.pages.methods, 'how the estimates are made and checked'),
    link('About', SITE.pages.about, 'who builds this and why'),
    link('Corrections', SITE.pages.corrections, 'what changed, with dates'),
    link('Terms', SITE.pages.terms, 'what the site is and is not'),
    link('Sitemap', '/sitemap.xml', 'every page that may be indexed'),
  );
  return lines.join('\n') + '\n';
}
