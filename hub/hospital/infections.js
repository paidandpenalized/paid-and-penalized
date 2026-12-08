// The infections section on a hospital's page across the programs (hub/hospital/page.js and outside.js: directly under
// the what-if, before the Medicaid band and the TEAM section), at #infections, where the infections program page's table
// and search link. In the Medicaid band's and TEAM section's classes and rhythm, its words beside its table where the
// page is wide enough (hub/styles.css .hi-cols); server-drawn, no script, no chart, the hospital's numbers inlined in its
// own page.
//
// For a hospital with a CY result in the infections file (loadHub().sir; any other gets ''):
//   left   the kicker (the file's year and baseline), the heading, the stamp (CMS's worse calls among the measures CMS
//          rated) with "No payment effect" beside it for a hospital outside both payment programs, the sentence summing
//          its measures with a ratio, the payment line of a hospital outside both programs or in Maryland (scored by
//          HACRP, paid under the state's own system), the HVBP line (a hospital in the Safety file) and the HACRP line,
//          each on its own program year's baseline (web/sir/rules.js: the build stops on a year the rules don't hold),
//          and the links to the program page and its HACRP history;
//   right  a table, one row per measure in CMS's order: reported, predicted, over prediction (this site's arithmetic),
//          SIR and CMS's rating in the file's year; CMS's rating the year before (the old baseline); and, for a hospital
//          in HACRP, what the measure adds to its Total HAC Score (HACRP's own year, data and baseline: never the file's,
//          so nothing here says these counts made that year's dollars). Each year heads its columns in short lines, a
//          rule between the years. A phone shows each measure as a card, each value under its column's label.
// The measures' names, CMS's calls and its reasons for no ratio are the program page's (web/sir/). The hub imports no
// site's code.
import { copyOf } from '../../web/render/components.js';
import { count, decimal, numberWord, pct, signed } from '../../web/render/format.js';
import { html } from '../../web/render/html.js';
import { programById } from '../../web/site.js';
import { COPY as SIR_COPY } from '../../web/sir/copy.js';
import { HACRP_CUT, HACRP_IDS, HVBP_MAX_POINTS, MEASURES, hacrpYear, hvbpData, programsOf } from '../../web/sir/rules.js';
import { callShort, measureName, measureShort, reasonText } from '../../web/sir/words.js';
import { arrow } from '../parts.js';
import { COPY } from './infections-copy.js';
import { pageOf } from './record.js';

const { fill, t } = copyOf(COPY, SIR_COPY);
const DASH = '—';
const SIX = numberWord(MEASURES.length);

// The stamp: CMS's worse calls among the measures it rated (a measure with no call doesn't count), in the penalty's ink when
// there is one.
function stampOf(cells) {
  const rated = cells.filter((e) => e.call !== null);
  const worse = rated.filter((e) => e.call === 'worse').length;
  const text = !rated.length ? t('stampUnrated') : worse ? fill('stampWorse', { k: count(worse), n: count(rated.length) }) : fill('stampNone', { n: count(rated.length) });
  return html`<p class="stamp${worse ? '' : ' stamp--ink'}">${text}</p>`;
}

// "{n} of its six measures have a ratio; it reported {obs} where {pred} were predicted on them": sums over the measures
// with a ratio (this site's arithmetic).
function sumLine(cells) {
  const rated = cells.filter((e) => e.sir !== null);
  if (!rated.length) return fill('sumNone', { six: SIX });
  const obs = rated.reduce((s, e) => s + e.o, 0);
  const pred = rated.reduce((s, e) => s + e.p, 0);
  const values = { six: SIX, obs: fill(obs === 1 ? 'obsOne' : 'obs', { n: count(obs) }), pred: decimal(pred, 1) };
  if (rated.length === cells.length) return fill('sumAll', values);
  return fill(rated.length === 1 ? 'sumOne' : 'sum', { ...values, n: count(rated.length) });
}

const num = (x, text) => (x === null ? DASH : text);
// The key to the rating columns' words, CMS's short calls in lower case: the same on every page.
const RATING_KEY = fill('ratingKey', Object.fromEntries(['better', 'same', 'worse'].map((c) => [c, callShort(c).toLowerCase()])));

// A year head in short lines, so its column stays narrow beside the words: the year, then its data and baseline (the
// copy's " · " and ", " are where it breaks).
function headLines(text) {
  const parts = text.split(/ · |, /);
  if (parts.length < 2) throw new RangeError(`infections: the year head "${text}" has no " · " or ", " to break at`);
  return parts.map((part, i) => (i ? html`<br>${part}` : part));
}

/**
 * The section for a hospital (h: the hub's, or an outside one; its ccn, and inHacrp for whether the HACRP site has its
 * page, as record.js pageOf reads it), or '' when the infections file has no result for it.
 * @param {{ccn: string, inHacrp?: boolean}} h
 * @param {{meta: object, hospitals: Map<string, object>}|null} sir loadHub().sir (null: none)
 */
export function infectionsBand(h, sir) {
  const row = sir?.hospitals.get(h.ccn);
  if (!row) return '';
  const { meta } = sir;
  const cy = String(meta.cy);
  const baseline = String(meta.baseline);
  const { hac, vbp } = row;
  const { inHacrp, inHvbp, maryland } = programsOf(row);
  const outside = !inHacrp && !inHvbp && !maryland;
  const cells = row.m;

  // The payment line, for a hospital outside both programs or in Maryland; one in the programs has its programs' lines
  // under the table, each with its own year, data and baseline.
  const pay = outside ? t('payNone') : maryland ? t('payMaryland') : '';
  const hacrp = pageOf(h, 'hacrp');

  // The table. The HACRP column: the measure's part of the Total HAC Score, in HACRP's order; the two SSI measures share
  // one, shown once on a cell spanning both rows (and again on the second's card, a phone's, which has no span). The year
  // before's and HACRP's years, as their heads and lines name them: HACRP's data and baseline from its calendar row.
  const priorYear = { cy: String(meta.prior.cy), old: String(meta.prior.baseline) };
  const hy = hacrpYear(meta.hacrpFy);
  const hacYears = { fy: String(meta.hacrpFy), a: String(hy.years[0]), b: String(hy.years[1]).slice(-2), old: String(hy.baseline) };
  const hvbpYear = hvbpData(meta.hvbpFy);
  // Each column's label: the file's year's five (their heads too), then the phone's labels for the other years'.
  const L = [t('colObs'), t('colPred'), `${t('colOver')}*`, t('colSir'), t('colCall'), fill('cardPrior', priorYear), fill('cardHac', { fy: hacYears.fy })];
  const td = (i, body) => html`<td data-l="${L[i]}">${body}</td>`;
  // A CMS rating's cell: its call from the data (data-call: better, same, worse, or none for no call or no result), which
  // the stylesheet sets in the body face, on one line.
  const rating = (i, call, text = callShort(call)) => html`<td data-l="${L[i]}" data-call="${call ?? 'none'}">${text}</td>`;
  const hacCell = (m) => {
    const c = hac.c[HACRP_IDS.indexOf(m.hacrp)];
    const value = c === null ? t('noScore') : signed(c, 4);
    if (m.id === 'ssiHyst') return html`<td data-l="${L[6]}" class="hi-n">${value}<small>${fill('ssiSame', { measure: measureName('ssiColon') })}</small></td>`;
    return m.id === 'ssiColon' ? html`<td data-l="${L[6]}" rowspan="2">${value}<small>${t('ssi')}</small></td>` : td(6, value);
  };
  const body = MEASURES.map((m, i) => {
    const e = cells[i];
    const p = e.prior;
    const prior = !p || (p.sir === null && p.call === null) ? rating(5, null, t('noResult')) : rating(5, p.call);
    const counts = html`${td(0, num(e.o, count(e.o)))}${td(1, num(e.p, decimal(e.p, 1)))}`;
    const now = e.sir === null
      ? html`${td(2, DASH)}<td class="hi-why" colspan="2">${reasonText(e.fn, e.p)}</td>`
      : html`${td(2, signed(e.o - e.p, 1))}${td(3, decimal(e.sir, 3))}${rating(4, e.call)}`;
    return html`<tr${e.call === 'worse' ? html` class="hi-w"` : ''}><th scope="row">${measureShort(m.id)}</th>${counts}${now}${prior}${hac ? hacCell(m) : ''}</tr>`;
  });
  const table = html`<div class="hi-t" role="region" aria-labelledby="hi-cap" tabindex="0"><table class="hi">
<caption id="hi-cap">${fill('caption', { six: SIX, cy, baseline })}</caption>
<colgroup></colgroup><colgroup span="5"></colgroup><colgroup></colgroup>${hac ? html`<colgroup></colgroup>` : ''}
<thead><tr><td></td><th scope="colgroup" colspan="5">${headLines(fill('yearNow', { cy, baseline }))}</th><th scope="col">${headLines(fill('yearPrior', priorYear))}</th>${hac ? html`<th scope="col">${headLines(fill('yearHac', hacYears))}</th>` : ''}</tr>
<tr><th scope="col">${t('colMeasure')}</th>${L.slice(0, 5).map((l) => html`<th scope="col">${l}</th>`)}<th scope="col">${t('colCall')}</th>${hac ? html`<th scope="col">${t('colHac')}</th>` : ''}</tr></thead>
<tbody>${body}</tbody>
</table></div>`;

  // Beside the table, under the words: the HVBP line (a hospital in CMS's Safety file with a scored infection measure) and
  // the HACRP line. Under the table: its footnote.
  const scored = vbp ? vbp.s.filter((s) => s !== null).length : 0;
  const hvbp = scored && vbp.sum !== null && vbp.n > 0
    ? html`<p class="hh__wbnote">${fill('hvbp', { fy: String(meta.hvbpFy), cy: String(hvbpYear.cy), sum: count(vbp.sum), possible: count(HVBP_MAX_POINTS * scored), old: String(hvbpYear.baseline) })}</p>`
    : '';
  const hacLine = hac
    ? html`<p class="hh__wbnote">${fill('hac', {
      ...hacYears,
      score: hac.total === null ? t('hacNoScore') : fill('hacScore', { total: decimal(hac.total, 4) }),
      cut: maryland ? t('hacMaryland') : hac.cut === 'na' ? t('hacNa') : hac.cut === 'yes' ? fill('hacCut', { pct: pct(HACRP_CUT, 0) }) : t('hacNoCut'),
    })}</p>`
    : '';

  return html`<section class="hh__wb" aria-labelledby="infections" data-infections>
<div class="wrap"><div class="hh__wbi hi-cols">
<div class="hh__wbh">
<p class="cap kicker">${fill('kicker', { cy, baseline })}</p>
<h2 id="infections">${t('heading')}</h2>
<div class="hi-st">${stampOf(cells)}${outside ? html`<span class="pill pill--na">${t('noEffect')}</span>` : ''}</div>
<p class="hh__wbnote">${sumLine(cells)}</p>
${pay ? html`<p class="hh__wbnote">${pay}</p>` : ''}
${hvbp}${hacLine}
<a class="hh__deep" href="${programById('infections').path}">${t('linkAll')}${arrow}</a>
${hacrp ? html`<a class="hh__deep" href="${hacrp}">${fill('linkHacrp', { old: hacYears.old })}${arrow}</a>` : ''}
</div>
<div class="hh__wbb">
${table}
<p class="hh__why">${t('own')} ${RATING_KEY}</p>
</div>
</div></div>
</section>
`;
}
