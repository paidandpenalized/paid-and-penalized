// Part 4, "Peers": where one hospital sits among hospitals like it, in the groups the hospital pages use (state, size band,
// teaching status; engine/js/peers.js). Two subsections: one measure (C. diff) across the hospital's four groups (its state,
// its size, its teaching status, all hospitals), and its six measures within one group (a switch for the three groups).
// Pure: the build draws the example's; the page's script redraws for another hospital from the same functions.
import { figure, imagePair, num } from '../../../../web/charts/figure.js';
import { WIDTH } from '../../../../web/charts/svg.js';
import { BED_BAND_EDGES, median, peerKey } from '../../../../engine/js/peers.js';
import { STATE_NAMES } from '../../../../engine/js/states.js';
import { capitalize, count, listText } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { peerStrips } from '../charts/places.js';
import { LEAD, MEASURE_IDS, PEER_MAX, PEER_STEP } from '../constants.js';
import { fill, t } from '../copy.js';
import { ONE, measureShort, sirText } from '../words.js';
import { switchChart, switchText } from './switch.js';

const SIDE = 600;
const MODES = Object.freeze(['state', 'size', 'teach']);

// A size band's bed counts in words ("fewer than 100", "100 to 299", "500 or more"), by its key (b0, b1, …; peerKey).
export function bandWords(key) {
  const i = Number(key.slice(1));
  const lo = i === 0 ? null : BED_BAND_EDGES[i - 1];
  const hi = BED_BAND_EDGES[i] ?? null;
  return lo === null ? fill('groupBedsUnder', { n: count(hi) }) : hi === null ? fill('groupBedsOver', { n: count(lo) }) : fill('groupBedsRange', { a: count(lo), b: count(hi - 1) });
}

// A group's name as a sentence says it ("Texas hospitals", "hospitals with 100 to 299 beds", "all hospitals"); groupLabel: as a row's label.
export function groupName(mode, key) {
  if (mode === 'all') return t('groupAll');
  if (mode === 'state') return fill('groupInState', { state: STATE_NAMES[key] ?? key });
  if (mode === 'size') return fill('groupBeds', { band: bandWords(key) });
  return t(`groupTeach${capitalize(key)}`);
}

const groupLabel = (mode, key) => capitalize(groupName(mode, key));

// Each list's peer groups, worked out once per mode (by peerKey; a hospital with no key is in no group) and kept while the
// list lives, so a group's measures, and the worksheet box's redraws, share one member list.
const GROUPS = new WeakMap();
function groupsOf(hospitals, mode) {
  let byMode = GROUPS.get(hospitals);
  if (!byMode) GROUPS.set(hospitals, (byMode = new Map()));
  let groups = byMode.get(mode);
  if (!groups) {
    groups = new Map();
    for (const o of hospitals) {
      const key = peerKey(o, mode);
      if (key === null) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    byMode.set(mode, groups);
  }
  return groups;
}
// The hospitals in h's group under mode ('all' for every hospital), and the SIRs on measure id among them.
const members = (hospitals, h, mode) => (mode === 'all' ? hospitals : groupsOf(hospitals, mode).get(peerKey(h, mode)) ?? []);
const sirsOf = (list, id) => list.map((o) => o.m[id]?.sir).filter((v) => v !== null && v !== undefined).sort((a, b) => a - b);

// A group with no hospital rated on the measure has no median (null): its strip says so and draws no median line, and the
// tables (and their CSVs) leave it out.
function row(hospitals, h, mode, id, label, name = label) {
  const values = sirsOf(members(hospitals, h, mode), id);
  const med = median(values);
  const at = h.m[id]?.sir ?? null;
  return {
    label, name, values, median: med, at,
    sub: med === null ? t('peersSubNone') : fill('peersSub', { n: count(values.length), v: sirText(med, 2) }),
    medianTip: med === null ? null : fill('peersMedian', { group: label, v: sirText(med, 2) }),
  };
}
const tableRows = (rows) => rows.filter((r) => r.median !== null);

const labels = { one: fill('peersOne', { one: ONE }), ticks: [0, 0.5, 1, 1.5, 2, 2.5, 3], format: (v) => (v === PEER_MAX ? `${v}+` : sirText(v, 1)), mark: (r) => sirText(r.at, 2), per: (k) => fill('peersPer', { n: count(k) }) };

// The four-group rows of measure id for h, and the six-measure rows of h's group under each mode.
function fourGroups(hospitals, h, id = LEAD) {
  return [...MODES, 'all'].filter((mode) => mode === 'all' || peerKey(h, mode) !== null).map((mode) => row(hospitals, h, mode, id, groupLabel(mode, mode === 'all' ? null : peerKey(h, mode)), groupName(mode, mode === 'all' ? null : peerKey(h, mode))));
}
const sixMeasures = (hospitals, h, mode) => MEASURE_IDS.map((id) => row(hospitals, h, mode, id, measureShort(id)));

const peersDrawing = (rows, width) => peerStrips({ rows, max: PEER_MAX, step: PEER_STEP, labels, width });

export function fourFigure(hospitals, h, { n, source }) {
  const rows = fourGroups(hospitals, h);
  const sir = h.m[LEAD]?.sir ?? null;
  const above = rows.filter((r) => sir !== null && r.median !== null && sir > r.median).length;
  // No C. diff ratio: no comparison to state (as peersWords' peers1None).
  const takeaway = sir === null
    ? fill('fig10TakeawayNone', { name: h.name })
    : fill('fig10Takeaway', { name: h.name, sir: sirText(sir, 2), k: above === rows.length ? t('groupsAllIts') : fill('groupsSomeIts', { k: count(above), n: count(rows.length) }) });
  return {
    rows, above,
    fig: figure({
      n,
      takeaway,
      chart: imagePair({ svg: peersDrawing(rows, WIDTH), svgWide: peersDrawing(rows, SIDE) }, t('fig10Alt')),
      note: fill('peersNote', { max: sirText(PEER_MAX, 0) }),
      source,
      table: {
        columns: [{ name: t('peersGroup'), numeric: false }, { name: t('everyHospital'), numeric: true }, { name: t('colSir'), numeric: true }],
        rows: tableRows(rows).map((r) => [r.label, num(count(r.values.length), r.values.length), num(sirText(r.median, 3), r.median)]),
      },
      csvName: 'peer-groups-cdiff',
    }),
  };
}

export function sixFigure(hospitals, h, { n, source }) {
  const modes = MODES.filter((mode) => peerKey(h, mode) !== null);
  const variants = modes.map((mode) => {
    const rows = sixMeasures(hospitals, h, mode);
    const over = rows.filter((r) => r.at !== null && r.at > r.median).length;
    const valued = rows.filter((r) => r.at !== null).length;
    return { key: mode, label: t(`group${capitalize(mode)}`), rows, over, valued, group: groupName(mode, peerKey(h, mode)), image: imagePair({ svg: peersDrawing(rows, WIDTH), svgWide: peersDrawing(rows, SIDE) }, t('fig11Alt')) };
  });
  return {
    variants,
    fig: figure({
      n,
      takeaway: switchText('peers', variants.map((v) => ({ key: v.key, text: fill('fig11Takeaway', { group: v.group, name: h.name, over: count(v.over), n: count(v.valued) }) }))),
      chart: switchChart({ name: 'peers', label: t('peersGroup'), variants }),
      note: fill('peersNote', { max: sirText(PEER_MAX, 0) }),
      source,
      table: {
        columns: [{ name: t('peersGroup'), numeric: false }, { name: t('wsMeasure'), numeric: false }, { name: t('everyHospital'), numeric: true }, { name: t('colSir'), numeric: true }],
        rows: variants.flatMap((v) => tableRows(v.rows).map((r) => [v.group, r.label, num(count(r.values.length), r.values.length), num(sirText(r.median, 3), r.median)])),
      },
      csvName: 'peer-group-six-measures',
    }),
  };
}

// The words beside the two figures, for hospital h (the example at build time; the page's script, another hospital the
// worksheet's box swaps in): four, its C. diff SIR against its groups; aside, the groups' sizes; six, the first group's
// measures under and over its medians. Plain text. four and six: fourFigure's and sixFigure's results.
export function peersWords(h, four, six, { example }) {
  const sir = h.m[LEAD]?.sir ?? null;
  const groups = listText(four.rows.map((r) => r.name));
  const above = fill('peers1Above', { k: four.above === four.rows.length ? t('groupsAll') : fill('groupsSome', { k: count(four.above), n: count(four.rows.length) }) });
  const first = six.variants[0];
  const under = first.rows.filter((r) => r.at !== null && r.at <= r.median).map((r) => r.label);
  const over = first.rows.filter((r) => r.at !== null && r.at > r.median).map((r) => r.label);
  const lists = { under: under.length ? listText(under) : t('wsNone'), over: over.length ? listText(over) : t('wsNone') };
  return {
    four: sir === null ? fill('peers1None', { name: h.name, groups }) : `${fill('peers1Text', { name: h.name, sir: sirText(sir, 2), groups })} ${above}`,
    aside: fill('peersAside', { list: four.rows.map((r) => `${r.name} ${count(r.values.length)}`).join(', ') }),
    six: example ? fill('peers2Text', { group: first.group, ...lists }) : fill('peers2TextOf', { group: first.group, name: h.name, ...lists }),
  };
}

export function peersPart(view, { figure: nextFigure, source }) {
  const h = view.example;
  const fourN = nextFigure();
  const sixN = nextFigure();
  const four = fourFigure(view.hospitals, h, { n: fourN, source });
  const six = sixFigure(view.hospitals, h, { n: sixN, source });
  const words = peersWords(h, four, six, { example: true });
  // Two figures side by side (one measure across four groups; six measures in one group), each with its heading and words
  // above it, as the Readmissions page pairs its peer figures; stacked on a phone.
  return html`<p class="part__intro">${t('peersIntro')}</p>
<div class="picpair" data-peers>
<section class="pp" id="peers-four" aria-labelledby="peers-four-h">
<h3 class="hsub__title" id="peers-four-h">${t('peers1Title')}</h3>
<p data-peers-words="four">${words.four}</p>
<p class="small muted" data-peers-words="aside">${words.aside}</p>
<div data-peers-four data-figure-n="${String(fourN)}">${four.fig}</div>
</section>
<section class="pp" id="peers-six" aria-labelledby="peers-six-h">
<h3 class="hsub__title" id="peers-six-h">${t('peers2Title')}</h3>
<p data-peers-words="six">${words.six}</p>
<p class="small muted">${t('peers2Switch')}</p>
<div data-peers-six data-figure-n="${String(sixN)}">${six.fig}</div>
</section>
</div>`;
}
