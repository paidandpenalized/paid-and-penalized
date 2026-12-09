// Worksheet I: one hospital's six infection measures as a form, after the Readmissions page's Worksheet R. The title bar,
// three fields (the hospital, the data window, the payment programs), then a line per measure: its exposure, infections
// reported and predicted, the SIR, CMS's interval, over prediction (this site's arithmetic) and CMS's call; a measure with
// no ratio says CMS's reason. Under the lines: how many measures sit over prediction, how many CMS called worse, and the
// check of the SIR against reported ÷ predicted. Pure: the build draws the example's, and the page's script draws another
// hospital's from the same function.
import { formField, formTitle } from '../../../../web/render/components.js';
import { count, listText, shortIsoDate, unbroken } from '../../../../web/render/format.js';
import { html } from '../../../../web/render/html.js';
import { CI_LEVEL, HACRP_FIRST_NEW, HVBP_FIRST_NEW, MEASURE_IDS } from '../constants.js';
import { fill, t } from '../copy.js';
import { hospitalHref } from '../links.js';
import { ONE, callLong, measureName, overText, programNames, sirText, unitWord } from '../words.js';

// CMS publishes the SIR to three decimals: reported ÷ predicted matches it when the two agree at that rounding.
const SIR_DP = 3;
const sirMatches = (r) => r.sir === null || r.pred === null || sirText(r.obs / r.pred, SIR_DP) === sirText(r.sir, SIR_DP);

const line = (n, words) => html`<span class="ws__line">${fill('wsLine1', { n: String(n) })}</span>${words}`;

// Field C: the payment programs. A Maryland hospital HACRP scores is paid under the state's own system, as the hub's
// section and the every-hospital table say; one in neither program has no payment effect.
function programsField(h, meta) {
  if (h.maryland) return formField({ no: 'C', label: t('wsPrograms'), value: t('everyMaryland'), note: t('wsProgramsMarylandNote') });
  if (!h.inHacrp && !h.inHvbp) return formField({ no: 'C', label: t('wsPrograms'), value: t('wsProgramsNone'), note: t('wsProgramsNoneNote') });
  const names = programNames(h).join(' · ');
  return formField({ no: 'C', label: t('wsPrograms'), value: names, note: fill('wsProgramsNote', { baseline: String(meta.baseline), hacrp: String(HACRP_FIRST_NEW), hvbp: String(HVBP_FIRST_NEW) }) });
}

export function worksheet(h, { meta }) {
  const rows = MEASURE_IDS.map((id) => ({ id, r: h.m[id] ?? null }));
  const withSir = rows.filter(({ r }) => r && r.sir !== null);
  const over = withSir.filter(({ r }) => r.obs > r.pred);
  const worse = withSir.filter(({ r }) => r.call === 'worse');
  const matched = withSir.filter(({ r }) => sirMatches(r)).length;
  const ofSix = (list) => (list.length ? fill('wsOfSix', { k: count(list.length), n: count(withSir.length) }) + ' · ' + listText(list.map(({ id }) => measureName(id))) : t('wsNone'));
  // Each cell names its line, for the phone layout's cards (styles.css): exposure, reported, predicted, SIR, interval, over
  // prediction, CMS's call.
  const L = [t('wsExposure'), t('wsReported'), t('wsPredicted'), t('colSir'), fill('wsInterval', { ci: `${CI_LEVEL}%` }), t('wsOverShort')].map((w, i) => `${fill('wsLine1', { n: String(i + 1) })} · ${w}`).concat(t('wsCall'));
  const td = (i, body, cls = '') => html`<td data-label="${L[i]}"${cls ? html` class="${cls}"` : ''}>${body}</td>`;
  const exposure = (r, id) => (r && r.exp !== null ? html`${count(r.exp)} <span class="muted">${unitWord(id)}</span>` : '');
  const body = rows.map(({ id, r }) => {
    if (!r || r.sir === null) {
      return html`<tr><th scope="row">${measureName(id)}</th>${td(0, exposure(r, id))}${td(1, r && r.obs !== null ? count(r.obs) : '')}${td(2, r && r.pred !== null ? sirText(r.pred) : '')}<td class="ws__why" colspan="4">${r ? r.reasonText : t('noResult')}</td></tr>`;
    }
    return html`<tr${r.call === 'worse' ? html` class="ws__worse"` : ''}><th scope="row">${measureName(id)}</th>${td(0, exposure(r, id))}${td(1, count(r.obs))}${td(2, sirText(r.pred))}${td(3, sirText(r.sir))}${td(4, r.lo === null ? html`${t('wsNoLower')}–${sirText(r.hi, 2)}` : html`${sirText(r.lo, 2)}–${sirText(r.hi, 2)}`)}${td(5, overText(r.obs - r.pred), 'ws__over')}${td(6, callLong(r.call))}</tr>`;
  });
  return html`<div class="ws" data-ccn="${h.ccn}">
${formTitle(fill('wsTitle', { cy: String(meta.cy) }), fill('wsBaseline', { baseline: String(meta.baseline) }))}
<div class="ws__head">
${formField({ no: 'A', label: t('wsHospital'), value: html`<a href="${hospitalHref(h.ccn)}">${h.name}</a>`, note: `${h.city}, ${h.state} · CCN ${h.ccn}` })}
${formField({ no: 'B', label: t('wsWindow'), value: `${unbroken(shortIsoDate(meta.window.start))} – ${unbroken(shortIsoDate(meta.window.end))}`, note: t('wsWindowNote') })}
${programsField(h, meta)}
</div>
<div class="ws__scroll" role="region" aria-label="${fill('wsTitle', { cy: String(meta.cy) })}" tabindex="0"><table>
<thead><tr><th scope="col">${t('wsMeasure')}</th><th scope="col">${line(1, t('wsExposure'))}</th><th scope="col">${line(2, t('wsReported'))}</th><th scope="col">${line(3, t('wsPredicted'))}</th><th scope="col">${line(4, fill('wsSir', { a: '2', b: '3' }))}</th><th scope="col">${line(5, fill('wsInterval', { ci: `${CI_LEVEL}%` }))}</th><th scope="col">${line(6, fill('wsOver', { a: '2', b: '3' }))}</th><th scope="col">${t('wsCall')}</th></tr></thead>
<tbody>${body}</tbody>
</table></div>
<p class="ws__foot">${fill('wsFoot', { a: '1', b: '5', c: '6', d: '5', one: ONE })}</p>
<ul class="ws__sum" role="list">
<li><span>${t('wsOverLine')}</span><b>${ofSix(over)}</b></li>
<li><span>${t('wsWorseLine')}</span><b>${ofSix(worse)}</b></li>
<li><span>${fill('wsCheckLine', { n: '4' })}</span><b>${matched === withSir.length ? fill('wsCheckOk', { k: count(matched) }) : fill('wsCheckMiss', { k: count(matched), n: count(withSir.length) })}</b></li>
</ul>
</div>`;
}
