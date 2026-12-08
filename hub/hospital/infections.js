// The infections section on a hospital's page across the programs (hub/hospital/page.js and outside.js, after the TEAM
// section), at #infections, where the infections program page's table and search link. In the Medicaid band's and TEAM
// section's classes and rhythm; server-drawn, no script, no chart, the hospital's numbers inlined in its own page.
//
// For a hospital with a CY result in the infections file (loadHub().sir; any other gets ''):
//   left   the kicker (the file's year and baseline), the heading, the stamp (CMS's worse calls among the measures CMS
//          rated) with "No payment effect" beside it for a hospital outside both payment programs, the sentence summing
//          its measures with a ratio, the payment line of a hospital outside both programs or in Maryland (scored by
//          HACRP, paid under the state's own system), and the links to the program page and its HACRP history;
//   right  a table, one row per measure in CMS's order: reported, predicted, over prediction (this site's arithmetic),
//          SIR and CMS's rating in the file's year; CMS's rating the year before (the old baseline); and, for a hospital
//          in HACRP, what the measure adds to its Total HAC Score (HACRP's own year, data and baseline: never the file's,
//          so nothing here says these counts made that year's dollars). Under it, the HVBP line (a hospital in the Safety
//          file) and the HACRP line. A phone shows each measure as a card, each value under its column's label.
// The measures' names, CMS's calls and its reasons for no ratio are the program page's (web/sir/). The hub imports no
// site's code.
import { copyOf } from '../../web/render/components.js';
import { count, decimal, numberWord, pct, signed } from '../../web/render/format.js';
import { html } from '../../web/render/html.js';
import { programById } from '../../web/site.js';
import { COPY as SIR_COPY } from '../../web/sir/copy.js';
import { HACRP_CUT, HVBP_DATA, HVBP_MAX_POINTS, MEASURES, TPS_MAX, hacrpDataYears, tpsPoints } from '../../web/sir/rules.js';
import { callShort, measureName, reasonText } from '../../web/sir/words.js';
import { arrow } from '../parts.js';
import { COPY } from './infections-copy.js';
import { pageOf } from './record.js';

const { fill, t } = copyOf(COPY, SIR_COPY);
// Maryland's hospitals are scored in HACRP but paid under the state's own system. SIR-35.
const MARYLAND = 'MD';
const DASH = '—';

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
  const six = numberWord(MEASURES.length);
  const rated = cells.filter((e) => e.sir !== null);
  if (!rated.length) return fill('sumNone', { six });
  const obs = rated.reduce((s, e) => s + e.o, 0);
  const pred = rated.reduce((s, e) => s + e.p, 0);
  const values = { six, obs: fill(obs === 1 ? 'obsOne' : 'obs', { n: count(obs) }), pred: decimal(pred, 1) };
  if (rated.length === cells.length) return fill('sumAll', values);
  return fill(rated.length === 1 ? 'sumOne' : 'sum', { ...values, n: count(rated.length) });
}

const num = (x, text) => (x === null ? DASH : text);

/**
 * The section for a hospital (h: the hub's, or an outside one; its ccn, and inHacrp for whether the HACRP site has its
 * page, as record.js pageOf reads it), or '' when the infections file has no result for it.
 * @param {{ccn: string, inHacrp?: boolean}} h
 * @param {{meta: object, hacrpMeasures: string[], hospitals: Map<string, object>}|null} sir loadHub().sir (null: none)
 */
export function infectionsBand(h, sir) {
  const row = sir?.hospitals.get(h.ccn);
  if (!row) return '';
  const { meta } = sir;
  const cy = String(meta.cy);
  const baseline = String(meta.baseline);
  const old = String(meta.prior.baseline);
  const { hac, vbp } = row;
  const outside = !hac && !vbp;
  const maryland = !outside && row.state === MARYLAND;
  const cells = row.m;

  // The payment line, for a hospital outside both programs or in Maryland; one in the programs has its programs' lines
  // under the table, each with its own year, data and baseline.
  const pay = outside ? t('payNone') : maryland ? t('payMaryland') : '';
  const hacrp = pageOf(h, 'hacrp');

  // The table. The HACRP column: the measure's part of the Total HAC Score, in HACRP's order; the two SSI measures share
  // one, shown once on a cell spanning both rows.
  const hacFy = String(meta.hacrpFy);
  const [a, b] = hacrpDataYears(meta.hacrpFy);
  const L = [t('colObs'), t('colPred'), `${t('colOver')}*`, t('colSir'), t('colCall'), fill('cardPrior', { cy: String(meta.prior.cy), old }), fill('cardHac', { fy: hacFy })];
  const td = (i, body, cls = '') => html`<td data-l="${L[i]}"${cls ? html` class="${cls}"` : ''}>${body}</td>`;
  const hacCell = (m) => {
    if (m.id === 'ssiHyst') return '';
    const c = hac.c[sir.hacrpMeasures.indexOf(m.hacrp)];
    const value = c === null ? t('noScore') : signed(c, 4);
    return m.id === 'ssiColon' ? html`<td data-l="${L[6]}" rowspan="2">${value}<small>${t('ssi')}</small></td>` : td(6, value);
  };
  const body = MEASURES.map((m, i) => {
    const e = cells[i];
    const p = e.prior;
    const prior = !p || (p.sir === null && p.call === null) ? t('noResult') : callShort(p.call);
    const counts = html`${td(0, num(e.o, count(e.o)))}${td(1, num(e.p, decimal(e.p, 1)))}`;
    const now = e.sir === null
      ? html`${td(2, DASH)}<td class="hi-why" colspan="2">${reasonText(e.fn, e.p)}</td>`
      : html`${td(2, signed(e.o - e.p, 1))}${td(3, decimal(e.sir, 3))}${td(4, callShort(e.call))}`;
    return html`<tr${e.call === 'worse' ? html` class="hi-w"` : ''}><th scope="row">${measureName(m.id)}</th>${counts}${now}${td(5, prior)}${hac ? hacCell(m) : ''}</tr>`;
  });
  const table = html`<div class="hi-t" role="region" aria-labelledby="hi-cap" tabindex="0"><table class="hi">
<caption id="hi-cap">${fill('caption', { six: numberWord(MEASURES.length), cy, baseline })}</caption>
<thead><tr><td></td><th scope="colgroup" colspan="5">${fill('yearNow', { cy, baseline })}</th><th scope="col">${fill('yearPrior', { cy: String(meta.prior.cy), old })}</th>${hac ? html`<th scope="col">${fill('yearHac', { fy: hacFy, a: String(a), b: String(b).slice(-2), old })}</th>` : ''}</tr>
<tr><th scope="col">${t('colMeasure')}</th><th scope="col">${t('colObs')}</th><th scope="col">${t('colPred')}</th><th scope="col">${t('colOver')}*</th><th scope="col">${t('colSir')}</th><th scope="col">${t('colCall')}</th><th scope="col">${t('colCall')}</th>${hac ? html`<th scope="col">${t('colHac')}</th>` : ''}</tr></thead>
<tbody>${body}</tbody>
</table></div>`;

  // Under the table: the footnote, then the HVBP line (a hospital in CMS's Safety file with a scored infection measure)
  // and the HACRP line.
  const scored = vbp ? vbp.s.filter((s) => s !== null).length : 0;
  const hvbp = scored && vbp.sum !== null && vbp.n > 0
    ? html`<p class="hh__why">${fill('hvbp', { fy: String(meta.hvbpFy), sum: count(vbp.sum), possible: count(HVBP_MAX_POINTS * scored), tps: decimal(tpsPoints(vbp), 1), max: count(TPS_MAX), cy: String(HVBP_DATA.cy), old })}</p>`
    : '';
  const hacLine = hac
    ? html`<p class="hh__why">${fill('hac', {
      fy: hacFy, a: String(a), b: String(b).slice(-2), old,
      score: hac.total === null ? t('hacNoScore') : fill('hacScore', { total: decimal(hac.total, 4) }),
      cut: hac.cut === 'na' || maryland ? t('hacMaryland') : hac.cut === 'yes' ? fill('hacCut', { pct: pct(HACRP_CUT, 0) }) : t('hacNoCut'),
    })}</p>`
    : '';

  return html`<section class="hh__wb" aria-labelledby="infections" data-infections>
<div class="wrap"><div class="hh__wbi hi-stack">
<div class="hh__wbh">
<p class="cap kicker">${fill('kicker', { cy, baseline })}</p>
<h2 id="infections">${t('heading')}</h2>
<div class="hi-st">${stampOf(cells)}${outside ? html`<span class="pill pill--na">${t('noEffect')}</span>` : ''}</div>
<p class="hh__wbnote">${sumLine(cells)}</p>
${pay ? html`<p class="hh__wbnote">${pay}</p>` : ''}
<a class="hh__deep" href="${programById('infections').path}">${t('linkAll')}${arrow}</a>
${hacrp ? html`<a class="hh__deep" href="${hacrp}">${fill('linkHacrp', { old })}${arrow}</a>` : ''}
</div>
<div class="hh__wbb">
${table}
<p class="hh__why">${t('own')}</p>
${hvbp}${hacLine}</div>
</div></div>
</section>
`;
}
