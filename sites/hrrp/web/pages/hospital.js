// Ported from Thirty Day Readmissions (web/src/js/views/hospital.js at 33d1959), after HACRP's hospital page (the
// record card, the stamp, the verdict beside it). The top of a hospital's page: the breadcrumb, the record card
// (name, place, metro area, type, peer group, stars) beside the verdict (the stamps, the summary, the inactive note,
// the factor and the estimated dollars, the rank, the report link). Then the figures, each across the page: where the penalty
// came from, the what-if (its result beside the sliders), the full worksheet under it, the penalty history and the other hospitals
// in the area (their table and the nearby map).
import { formField, formTitle, stamp } from '../../../../web/render/components.js';
import { html } from '../../../../web/render/html.js';
import { externalLink, feedbackFor, page } from '../../../../web/render/layout.js';
import { ownershipFieldNote } from '../../../../web/ownership.js';
import { SITE } from '../../../../web/site.js';
import { counter } from '../../../../web/charts/figure.js';
import { historyFigure, rulersFigure, worksheetDisclosure } from '../figures/hospital.js';
import { neighborsFigure } from '../figures/neighbors.js';
import { whatIfFigure, whatIfNone, whatIfScriptData } from '../figures/whatif.js';
import { t } from '../hospital/copy.js';
import { hospitalPath } from '../links.js';
import { estimateTag } from '../estimate-tag.js';
import { breadcrumb, followed, shellOf } from './parts.js';

const starsValue = (stars) => (stars.n === null ? stars.text
  : html`<span class="stars" aria-hidden="true">${stars.filled}<span class="stars__off">${stars.empty}</span></span><span class="vh">${stars.text}</span>`);

// The record card, Thirty Day Readmissions' red-ruled form: a title bar, then six numbered fields.
function recordCard(view) {
  const link = (href, text, external = false) => (external ? externalLink(href, text) : html`<a href="${href}">${text}</a>`);
  const name = formField({
    no: 1, label: t('fieldHospital'), value: view.name, as: 'h1', cls: 'hosp__name', wide: true,
    note: view.alias && html`<span class="hosp__alias">${view.alias}</span>`,
  });
  const fields = [
    { label: t('fieldLocation'), value: view.location, note: view.county, fieldCls: 'f-loc' },
    { label: t('fieldMetro'), value: view.metro.value, note: link(view.metro.href, view.metro.linkText), fieldCls: 'f-metro' },
    { label: t('fieldType'), value: view.type, note: ownershipFieldNote(view.ownListed), size: 'sm', fieldCls: 'f-type' },
    { label: t('fieldPeer'), value: view.peer.value, note: view.peer.note, fieldCls: 'f-peer' },
    { label: t('fieldStars'), value: starsValue(view.stars), note: view.stars.href ? link(view.stars.href, t('starsLink'), true) : null, fieldCls: 'f-stars' },
  ].map((spec, i) => formField({ no: i + 2, ...spec }));
  return html`<div class="form hosp__id">
${formTitle(view.record.left, view.record.right)}
${name}
<div class="hosp__fields">
${fields.map((markup) => html`${markup}
`)}</div>
</div>`;
}

function verdict(view, path) {
  const dollars = view.dollars;
  return html`<section class="hosp__verdict" aria-label="${t('verdictLabel')}">
<div class="hosp__stamps">
${view.stamps.map((s) => stamp(s))}
</div>
<p class="hosp__summary">${view.summary}</p>
${view.inactive && html`<p class="hosp__inactive">${view.inactive}</p>`}
<div class="form hosp__nums">
${formField({ no: 'A', label: t('fieldFactor'), value: view.factor.value, note: view.factor.note })}
${formField({ no: 'B', label: t('fieldDollars'), value: dollars.estimated ? html`${dollars.value}${estimateTag}` : dollars.value, note: dollars.note })}
</div>
<p class="hosp__rank">${view.rank}</p>
<p class="hosp__reportline">${externalLink(feedbackFor({ path }), t('report'))}</p>
</section>`;
}

// A heading over one of the page's parts (the figures nest their own h3s under it), so a screen reader can move between them.
const partHeading = (id, key) => html`<h2 class="hosp__figh" id="hf-${id}">${t(key)}</h2>`;

// view: hospitalView()'s result; robots: null for an indexable page, else the meta robots value; assets: the build's paths.
export function hospitalPage({ view, robots, assets, hospitalsUrl = null }) {
  const path = hospitalPath(view.ccn);
  const title = `${view.heading} · ${SITE.name}`;
  const n = counter();
  const { rulers, whatIf, history, sheet, area } = view.figures;
  const interactive = whatIf.sliders.length > 0;
  const body = html`<article class="wrap page page--hosp hosp">
${breadcrumb(view.crumbs, view.name)}
<div class="hosp__top">
${recordCard(view)}
${verdict(view, path)}
</div>
${partHeading('rulers', 'partRulers')}
${rulersFigure(rulers, { view, n: n() })}
${partHeading('whatif', 'partWhatIf')}
${interactive ? whatIfFigure(whatIf, { view, n: n() }) : whatIfNone()}
${worksheetDisclosure(sheet, view.edition)}
${partHeading('history', 'partHistory')}
${historyFigure(history, { view, n: n() })}
${interactive ? whatIfScriptData(whatIf) : ''}
${area && html`${partHeading('area', 'partArea')}
${neighborsFigure(area, { view, n: n() })}`}
<p class="small muted hosp__source">${view.source}</p>
</article>`;
  return page({
    title,
    description: view.description,
    path,
    robots,
    body,
    scripts: [assets.js.figure, ...(hospitalsUrl || interactive || area ? [assets.js['hrrp-hospital']] : [])],  // its script mounts the bar's search too
    assets,
    ...shellOf({ edition: view.edition, current: 'explore', searchUrl: hospitalsUrl, hospital: followed(view) }),
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: SITE.origin + path },
  });
}
