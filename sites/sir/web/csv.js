// Every hospital with a result as one CSV (the every-hospital table's download): a row per hospital and measure, CMS's values
// as the emitted file holds them (no ratio: an empty SIR and CMS's footnote codes), plus this site's over prediction.
import { toCsv } from '../../../engine/js/csv.js';
import { MEASURE_IDS } from './constants.js';

const NUMERIC = new Set(['reported', 'predicted', 'sir', 'ci_lower', 'ci_upper', 'exposure', 'over_prediction']);
// The columns; the two program columns name the fiscal year of the files they come from. in_hacrp is "yes", "no", or, for a
// Maryland hospital HACRP scores (paid under the state's own system, so not cut), MARYLAND_HACRP.
const columnsOf = ({ hacrpFy, hvbpFy }) => ['ccn', 'name', 'city', 'state', 'measure', 'reported', 'predicted', 'sir', 'ci_lower', 'ci_upper', 'exposure', 'cms_call', 'footnotes', 'over_prediction', `in_hacrp_fy${hacrpFy}`, `in_hvbp_fy${hvbpFy}`]
  .map((name) => ({ name, numeric: NUMERIC.has(name) }));

const MARYLAND_HACRP = 'scored (Maryland)';
const cell = (v) => (v === null || v === undefined ? '' : String(v));
const over = (r) => (r.obs === null || r.pred === null ? '' : String(Math.round((r.obs - r.pred) * 1000) / 1000));

export function hospitalsCsv(view) {
  const rows = view.hospitals.flatMap((h) => MEASURE_IDS.filter((id) => h.m[id]).map((id) => {
    const r = h.m[id];
    return [h.ccn, h.name, h.city, h.state, id, cell(r.obs), cell(r.pred), cell(r.sir), cell(r.lo), cell(r.hi), cell(r.exp), cell(r.call), r.fn.join(' '), over(r), h.maryland ? MARYLAND_HACRP : h.inHacrp ? 'yes' : 'no', h.inHvbp ? 'yes' : 'no'];
  }));
  return toCsv(columnsOf({ hacrpFy: view.hacrp.fy, hvbpFy: view.hvbp.fy }), rows);
}
