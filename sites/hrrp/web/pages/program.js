// Ported from Thirty Day Readmissions (web/src/js/views/home.js at 33d1959), after HACRP's program page. The Readmissions
// program page so far: the top (the kicker, the name, the deck with this year's count, the places to try, the year line) beside the
// At-a-glance record card under its stamp, then the six Parts the section menu opens, each a numbered heading until its
// figures are drawn. The search box under the deck (hidden until client/program.js mounts it) reads the hospitals
// asset; the suggestions below it work without the script.
import { COPY as SHARED } from '../../../../web/copy.js';
import { fillAround, fillCopy, recordCard, stamp } from '../../../../web/render/components.js';
import { html } from '../../../../web/render/html.js';
import { datasetLd } from '../../../../web/ai-access.js';
import { page } from '../../../../web/render/layout.js';
import { searchForm } from '../../../../web/render/shell.js';
import { counter } from '../../../../web/charts/figure.js';
import { SITE } from '../../../../web/site.js';
import { explorePart } from '../figures/explore.js';
import { historyPart } from '../figures/history.js';
import { howPart } from '../figures/how.js';
import { mapPart } from '../figures/map.js';
import { picturePart } from '../figures/picture.js';
import { researchPart } from '../figures/research.js';
import { PROGRAM_PATH } from '../links.js';
import { fill, t } from '../program/copy.js';
import { estimateTag } from '../estimate-tag.js';
import { SECTIONS, labelOf, shellOf } from './parts.js';

// The line under the hints while these pages show a newer CMS file (next) than the family's estimates in the footer and on
// the front page (fy, the shell's), both numbers: '' once they agree.
const yearSplit = (next, fy) => (next === fy ? '' : html`<p class="prog__yr">${fillCopy(SHARED, 'yearSplitHrrp', { next: String(next), fy: String(fy) })}</p>`);

function top(view, { hospitalsUrl, familyFy }) {
  const { deck, card } = view;
  const { metro } = view.try;
  const hints = fillAround((marks) => fill(metro ? 'heroTry' : 'heroTryNoMetro', marks), {
    state: html`<a href="${view.try.state.path}">${view.try.state.name}</a>`,
    ...(metro && { metro: html`<a href="${metro.path}">${metro.name}</a>` }),
    every: html`<a href="#explore">${t('heroEvery')}</a>`,
    how: html`<a href="#how">${t('heroHow')}</a>`,
  });
  return html`<header class="page__head prog__top">
<div class="prog__intro stack">
<p class="cap kicker prog__kicker">${view.kicker}</p>
<h1 class="prog__title"><span class="prog__title-lead">${t('heroLead')}</span> <span class="prog__title-pen">${SITE.sites.hrrp.title}</span></h1>
<p class="prog__deck">${deck.lead}<strong>${deck.count}</strong>${deck.mid}${deck.share}</p>
<div class="prog__find stack">
${hospitalsUrl && searchForm({ id: 'hero', hero: true, src: hospitalsUrl, label: t('searchHeading'), find: t('searchFind'), findRest: t('heroFindRest'), placeholder: t('heroPlaceholder') })}
<p class="prog__try">${hints}</p>
${yearSplit(view.fy, familyFy)}
</div>
</div>
<div class="prog__card stack">
${recordCard(card, { tag: estimateTag })}
${stamp({ label: card.stamp })}
</div>
</header>`;
}

// A Part: its number, its heading, and its body (none until its figures are drawn).
const part = (id, n, label, body = '') => html`<section class="part" id="${id}" aria-labelledby="${id}-h">
<div class="part__head">
<p class="part__tag">${fill('partTag', { n: String(n) })}</p>
<h2 class="part__title" id="${id}-h">${label}</h2>
</div>
${body}
</section>`;

// view: programView()'s result; robots: null for an indexable page, else the meta robots value; assets: the build's paths;
// hospitalsUrl: the hospitals asset's path the search reads (null: the shell has no source); rowsUrl: the rows asset the explorer reads (null: no explorer source); worksheetUrl:
// the worksheet asset Worksheet R's hospital box reads (null: no box); swarmUrl: the asset holding Step 2's other five swarms (null: in the page).
export function programPage({ view, robots, assets, hospitalsUrl = null, worksheetUrl = null, swarmUrl = null, rowsUrl = null, dataset = null }) {
  const figure = counter();
  const bodies = {
    how: howPart(view.how, { figure, edition: view.edition, estimateTag, hospitalsUrl, worksheetUrl, swarmUrl }),
    picture: picturePart(view.picture, { figure, edition: view.edition }),
    map: mapPart(view.map, { figure, edition: view.edition }),
    history: historyPart(view.history, { figure }),
    explore: explorePart(view.explore, { url: rowsUrl }),
    research: researchPart(view.research),
  };
  const body = html`<article class="wrap page page--prog prog">
${top(view, { hospitalsUrl, familyFy: assets.shell.fy })}
${SECTIONS.map((id, i) => part(id, i + 1, labelOf(id, view.edition), bodies[id]))}
</article>`;
  return page({
    title: `${view.heading} · ${SITE.name}`,
    description: view.description,
    path: PROGRAM_PATH,
    robots,
    body,
    scripts: hospitalsUrl ? [assets.js['hrrp-program']] : [],
    jsonLd: dataset ? datasetLd(dataset) : null,
    assets,
    ...shellOf({ edition: view.edition, searchUrl: hospitalsUrl }),
  });
}
