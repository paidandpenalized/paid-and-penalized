// The placeholder pages: one at the folder of each program with no page here (web/site.js PLACEHOLDER_PROGRAMS), so the
// header's map, the footer and the front page's directory never link to a missing page, and the physician-advisor page
// (web/site.js PHYSICIAN_ADVISORS_PATH), the bar's first extra, for a section not built. Laid out as a masthead (its
// classes, .rd__*, in hub/styles.css): the kicker, the name, its dek and the way back, beside a status card, a form
// waiting to be filled in: a hatched band saying the page isn't built (or, for a program on its way, that it is under
// construction), its fields, under a "Not built" (or "Under construction") stamp. A program's fields are CMS's name for
// it and the figures (HVBP's estimate from the dollar file, otherwise none). Each says what is so and promises no page
// and no date. Never indexed. The page, once built, takes the same address.
import { COPY as SHARED } from '../web/copy.js';
import { COPY as NAV } from '../web/nav-copy.js';
import { programDek } from '../web/programs.js';
import { fillCopy, formField, formTitle, sentenceOf, stamp } from '../web/render/components.js';
import { money } from '../web/render/format.js';
import { html } from '../web/render/html.js';
import { NAV_GROUPS, PHYSICIAN_ADVISORS_PATH, SITE, underConstruction } from '../web/site.js';
import { COPY } from './coming/copy.js';
import { estimateTag, feedbackLink, hubPage } from './parts.js';

const fill = (key, values) => fillCopy(COPY, key, values);
const sentence = sentenceOf(fill);

// A program the dollar estimates include shows what they say about it, in dollars; by program id, from the story's facts.
const MOVED = { hvbp: (facts) => facts.vbpBonus };

const arrow = html`<span class="ico ico--arrow cm__back" aria-hidden="true"></span>`;

// The Figures field's value: the dollars the estimates move between hospitals, with the estimate tag, or none.
function figures(program, facts, fy) {
  if (!program.inData) return fill('figuresNone');
  const moved = MOVED[program.id];
  if (!moved) throw new RangeError(`hub coming: the dollar estimates include "${program.id}" but the page has no figure for it`);
  return html`${sentence('figuresMoved', { amount: html`<b>${money(moved(facts))}</b>` }, { fy })} ${estimateTag()}`;
}

// The page every placeholder shares: the masthead (kicker, h1, dek, the ways back: All Programs, and the live programs
// when given) beside the status card (its title bar with the year at its right, or none; the hatched band; the numbered
// fields; the stamp), then the request under it. The rest is the page's own (hubPage).
function placeholderPage({ kicker, name, dek, live = false, card, ask, ...page }) {
  const body = html`<article class="wrap rd rd--program">
<header class="rd__top">
<div class="rd__intro stack">
<p class="cap kicker rd__kicker">${kicker}</p>
<h1 class="rd__title">${name}</h1>
<p class="dek">${dek}</p>
<p class="rd__go cm__acts"><a href="/">${arrow} ${SHARED.allPrograms}</a>${live ? html`<a href="/#programs">${COPY.livePrograms}</a>` : ''}</p>
</div>
<div class="form rd__sum cm__card">
${formTitle(card.title, card.year)}
<div class="cm__wait"><p>${card.band}</p></div>
${card.fields.map((field, i) => formField({ no: i + 1, size: 'text', ...field }))}<div class="cm__stamp" aria-hidden="true">${stamp({ label: card.stamp, ink: true })}</div>
</div>
</header>
<p class="rd__note">${ask}</p>
</article>`;
  return hubPage({ ...page, title: `${name} · ${SITE.name}`, description: dek, body });
}

// program: its SITE.programs entry (stage 'soon'); facts: the story's facts (hub/model.js storyFacts); assets: the build's
// (the fiscal year is the shell's, at the card's title bar only when the card shows a figure); robots: the page's robots
// value (noindex). The kicker: its abbreviation, its group (the header's tab label) and its status. A program in a group
// the header has no tab for is a registry edit NAV_GROUPS did not follow: say which.
export function comingPage({ program, facts, assets, robots }) {
  const group = NAV_GROUPS.find((g) => g.id === program.group);
  if (!group) throw new RangeError(`hub coming: the program "${program.id}" is in the group "${program.group}", which the header has no tab for (web/site.js NAV_GROUPS)`);
  const fy = String(assets.shell.fy);
  const building = underConstruction(program);
  return placeholderPage({
    kicker: `${program.ab} · ${group.label} · ${building ? COPY.statusBuilding : COPY.statusConsidered}`,
    name: program.name,
    dek: programDek(program.id),
    live: true,
    card: {
      title: fill('cardTitle', { ab: program.ab }),
      year: program.inData ? `FY${fy}` : null,
      band: building ? COPY.bandBuilding : COPY.band,
      fields: [
        { label: fill('programLabel'), value: program.long },
        { label: fill('figuresLabel'), value: figures(program, facts, fy) },
      ],
      stamp: building ? COPY.stampBuilding : COPY.stamp,
    },
    ask: sentence('ask', { feedback: feedbackLink(program.path) }),
    path: program.path, robots, assets, program: program.id,
  });
}

// The physician-advisor page, for a section not built: its name is the bar's link's (web/nav-copy.js), its dek says what
// the section is for. assets: the build's; robots: the page's robots value (noindex).
export function advisorsPage({ assets, robots }) {
  return placeholderPage({
    kicker: COPY.advisorsKicker,
    name: NAV.forPhysicianAdvisors,
    dek: COPY.advisorsDek,
    card: {
      title: COPY.advisorsCardTitle,
      year: null,
      band: COPY.advisorsBand,
      fields: [{ label: COPY.advisorsSectionLabel, value: COPY.advisorsSection }],
      stamp: COPY.stamp,
    },
    ask: sentence('advisorsAsk', { feedback: feedbackLink(PHYSICIAN_ADVISORS_PATH) }),
    path: PHYSICIAN_ADVISORS_PATH, robots, assets, advisors: true,
  });
}
