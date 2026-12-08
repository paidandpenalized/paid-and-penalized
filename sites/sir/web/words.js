// How the infections pages write their values: a measure's name, CMS's call, CMS's reason for no ratio (web/sir/words.js,
// which the hub's infections section shares), the exposure a measure is per, the numbers (counts, predicted counts,
// ratios, over prediction), a hospital's payment programs, a calendar row's name and the hospital file's source line.
// Shared by the build and the page's script.
import { capitalize, count, decimal, pct, signed, spelled } from '../../../web/render/format.js';
import { MEASURES, NEW_BASELINE, OLD_BASELINE } from './constants.js';
import { fill, t } from './copy.js';

export { callLong, callShort, measureLong, measureName, measureShort, reasonText } from '../../../web/sir/words.js';

const measureOf = (id) => MEASURES.find((m) => m.id === id);
// The exposure a measure's reported rate and worksheet line are per (central-line days, …).
export const unitWord = (id) => t(`unit${capitalize(measureOf(id).unit)}`);

// Numbers: a count of infections or hospitals; a predicted count to one decimal (CMS publishes three); a ratio to CMS's
// three decimals (or two, in prose); over prediction signed to one decimal; a share as a whole percent.
export const countText = (n) => count(n);
export const predText = (x) => decimal(x, 1);
export const sirText = (x, dp = 3) => decimal(x, dp);
export const overText = (x) => signed(x, 1);
export const shareText = (x) => pct(x, 0);
// A ratio of 1.0, as the words write it.
export const ONE = sirText(1, 1);
// The whole numbers that bracket every measure's median over prediction (view.excessSpan), spelled, as { lo, hi }.
export const excessWords = (view) => ({ lo: spelled(view.excessSpan[0]), hi: spelled(view.excessSpan[1]) });

// The payment programs a hospital's infection results reach, by their abbreviations (none: outside both, or Maryland's).
export const programNames = (h) => [h.inHacrp ? 'HACRP' : null, h.inHvbp ? 'HVBP' : null].filter(Boolean);

// The source line of a figure drawn from CMS's hospital file (meta: the view's).
export const sourceHospital = (meta) => fill('srcHospital', { cy: String(meta.cy), date: meta.releasedText, baseline: String(meta.baseline) });

// A calendar row's name (constants.js CALENDAR): its release or program year, and the baseline a last or first year names.
export function calendarLabel(r) {
  const key = `cal${capitalize(r.key)}`;
  return fill(key, { y: String(r.release ?? r.fy), ...(key.endsWith('Last') ? { old: String(OLD_BASELINE) } : {}), ...(key.endsWith('First') ? { baseline: String(NEW_BASELINE) } : {}) });
}
