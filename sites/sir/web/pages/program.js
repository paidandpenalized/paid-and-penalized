// The infections program page: the top (the kicker, the name, the deck with this year's counts, the search, the places to
// try, the year line) beside the At-a-glance record card under its stamp; the hero rule across the page (every hospital's
// C. diff infections over or under its prediction); then the six Parts the section menu opens, each its words beside its
// figures. The search boxes and the switches are wired by client/program.js; without it the page shows whole.
import { datasetLd } from '../../../../web/ai-access.js';
import { counter, imagePair } from '../../../../web/charts/figure.js';
import { WIDTH } from '../../../../web/charts/svg.js';
import { fillAround, recordCard, stamp } from '../../../../web/render/components.js';
import { count, shortIsoDate, signed } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { page } from '../../../../web/render/layout.js';
import { searchForm } from '../../../../web/render/shell.js';
import { SITE } from '../../../../web/site.js';
import { heroRule } from '../charts/hero.js';
import { HERO_CLIP, LEAD } from '../constants.js';
import { fill, t } from '../copy.js';
import { HACRP_PATH, PROGRAM_PATH } from '../links.js';
import { changePart } from '../figures/change.js';
import { countsPart } from '../figures/counts.js';
import { everyPart } from '../figures/every.js';
import { moneyPart } from '../figures/money.js';
import { peersPart } from '../figures/peers.js';
import { statesPart } from '../figures/states.js';
import { excessWords, overText, sourceHospital } from '../words.js';
import { SECTIONS, labelOf, part, shellOf } from './parts.js';

const HERO_WIDE = 1120;

// The deck's gap: how many fewer infections were reported than predicted, or how many more.
const deckGap = (gap) => fill(gap >= 0 ? 'deckFewer' : 'deckMore', { n: count(Math.abs(gap)) });

function card(view) {
  const { meta, totals } = view;
  const lead = view.byId[LEAD];
  return {
    left: fill('cardLeft', { cy: String(meta.cy) }), right: t('cardRight'),
    fields: [
      { label: t('cardHospitals'), value: count(totals.hospitals), note: fill('cardHospitalsNote', { n: count(meta.fileN) }) },
      { label: t('cardReported'), value: count(totals.obs), note: t('cardReportedNote') },
      { label: t('cardPredicted'), value: count(Math.round(totals.pred)), note: fill('cardPredictedNote', { baseline: String(meta.baseline) }) },
      { label: t('cardWorse'), value: count(totals.worseCalls), note: fill('cardWorseNote', { n: count(totals.worseHospitals) }) },
      { label: t('cardExcess'), value: overText(lead.medianExcess), note: t('cardExcessNote') },
      { label: t('cardBetter'), value: count(totals.betterCalls), note: fill('cardBetterNote', { n: count(totals.betterHospitals) }) },
      { label: t('cardWindow'), value: `${shortIsoDate(meta.window.start)} – ${shortIsoDate(meta.window.end)}`, note: null },
      { label: t('cardBaseline'), value: String(meta.baseline), note: fill('cardBaselineNote', { first: String(meta.historyYears[0]), last: String(meta.historyYears[1]), old: String(meta.old) }) },
    ],
  };
}

function top(view, { hospitalsUrl }) {
  const { meta, totals } = view;
  const hints = fillAround((marks) => fill('heroTry', marks), {
    example: html`<a href="#worksheet">${view.example.name}</a>`,
    every: html`<a href="#every">${t('heroEvery')}</a>`,
    how: html`<a href="#step-1">${t('heroHow')}</a>`,
  });
  const yr = fillAround((marks) => fill('yearLine', { cy: String(meta.cy), baseline: String(meta.baseline), old: String(meta.old), first: String(meta.historyYears[0]), last: String(meta.historyYears[1]), ...marks }), {
    hacrp: html`<a href="${HACRP_PATH}">${t('hacrpName')}</a>`,
  });
  const c = card(view);
  return html`<header class="page__head prog__top">
<div class="prog__intro stack">
<p class="cap kicker prog__kicker">${fill('kicker', { cy: String(meta.cy), baseline: String(meta.baseline) })}</p>
<h1 class="prog__title"><span class="prog__title-lead">${t('heroLead')}</span> <span class="prog__title-pen">${t('heroPen')}</span></h1>
<p class="prog__deck">${fill('deckLead', { cy: String(meta.cy) })}<strong>${fill('deckCount', { n: count(totals.hospitals) })}</strong>${fill('deckRest', { obs: count(totals.obs), pred: count(Math.round(totals.pred)), gap: deckGap(Math.round(totals.pred) - totals.obs), baseline: String(meta.baseline), ...excessWords(view) })}</p>
<div class="prog__find stack">
${hospitalsUrl && searchForm({ id: 'hero', hero: true, src: hospitalsUrl, label: t('searchLabel'), find: t('searchFind'), findRest: t('searchFindRest'), placeholder: t('heroPlaceholder') })}
<p class="prog__try">${hints}</p>
<p class="prog__yr">${yr}</p>
</div>
</div>
<div class="prog__card stack">
${recordCard(c)}
${stamp({ label: fill('stamp', { date: meta.releasedShort }) })}
</div>
</header>`;
}

function hero(view) {
  const lead = view.byId[LEAD];
  const values = lead.points.map((p) => p.obs - p.pred).sort((a, b) => a - b);
  const exOver = view.example.m[LEAD].obs - view.example.m[LEAD].pred;
  const at = values.findIndex((v) => v === exOver);
  const over = values.filter((v) => v > 0).length;
  const labels = {
    under: fill('heroUnder', { n: count(values.length - over) }), over: fill('heroOver', { n: count(over) }),
    low: fill('heroLow', { v: signed(values[0], 0) }), high: fill('heroHigh', { v: signed(values[values.length - 1], 0) }),
    mark: fill('heroMark', { v: overText(exOver) }),
  };
  const draw = (width) => heroRule({ values, clip: HERO_CLIP, labels: width < 400 ? { ...labels, mark: overText(exOver) } : labels, at: at < 0 ? null : at, width, up: width < 400 ? 60 : 84, down: width < 400 ? 60 : 84 });
  return html`<figure class="sir-hero" aria-labelledby="sir-hero-cap">
<figcaption class="cap sir-hero__cap" id="sir-hero-cap">${t('heroCap')}</figcaption>
<div class="sir-hero__chart">${imagePair({ svg: draw(WIDTH), svgWide: draw(HERO_WIDE) }, fill('heroAlt', { over: count(over), under: count(values.length - over) }))}</div>
<p class="sir-hero__note">${fill('heroNote', { n: count(values.length), clip: count(HERO_CLIP) })}</p>
</figure>`;
}

// view: view.js programView()'s result; robots: null for an indexable page, else the meta robots value; assets: the build's
// paths; hospitalsUrl: the hospitals asset the search boxes, the worksheet, peers and the table read (null: none);
// csvUrl: every hospital as a CSV.
// The page's name and description (also the dataset's, in the build's registry and the page's JSON-LD).
export const programTitle = (meta) => fill('pageTitle', { baseline: String(meta.baseline), cy: String(meta.cy) });
export const programDescription = (meta) => fill('pageDescription', { cy: String(meta.cy), baseline: String(meta.baseline) });

export function programPage({ view, robots, assets, hospitalsUrl = null, csvUrl = null, dataset = null }) {
  const figure = counter();
  const source = sourceHospital(view.meta);
  // Each Part's blocks, and its heading where it is not its menu label.
  const parts = {
    counts: { body: countsPart(view, { figure, hospitalsUrl }) },
    change: { body: changePart(view, { figure }) },
    states: { body: statesPart(view, { figure }) },
    peers: { body: peersPart(view, { figure, source }) },
    money: { title: t('titleMoney'), body: moneyPart(view, { figure }) },
    every: { body: everyPart(view, { n: figure(), hospitalsUrl, csvUrl }) },
  };
  const body = html`<article class="wrap page page--prog prog" data-example="${view.example.ccn}">
${top(view, { hospitalsUrl })}
${hero(view)}
${SECTIONS.map((id, i) => part({ id, n: i + 1, title: parts[id].title ?? labelOf(id, view.meta.cy), body: parts[id].body }))}
</article>`;
  return page({
    title: `${programTitle(view.meta)} · ${SITE.name}`,
    description: programDescription(view.meta),
    path: PROGRAM_PATH,
    robots,
    body,
    scripts: [assets.js.figure, ...(hospitalsUrl ? [assets.js['sir-program']] : [])],
    jsonLd: dataset ? datasetLd(dataset) : null,
    assets,
    ...shellOf({ searchUrl: hospitalsUrl, cy: view.meta.cy }),
  });
}
