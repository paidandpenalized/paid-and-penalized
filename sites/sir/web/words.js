// How the infections pages write their values: a measure's name, CMS's call, CMS's reason for no ratio (web/sir/words.js,
// which the hub's infections section shares), the exposure a measure is per, and the numbers (counts, predicted counts,
// ratios, over prediction). Shared by the build and the page's script.
import { capitalize, count, decimal, pct, signed } from '../../../web/render/format.js';
import { MEASURES } from './constants.js';
import { t } from './copy.js';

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
