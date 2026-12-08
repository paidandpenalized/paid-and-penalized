// How the infections pages write their values: a measure's name, CMS's call, CMS's reason for no ratio, and the numbers
// (counts, predicted counts, ratios, over prediction). Shared by the build and the page's script.
import { count, decimal, pct, signed } from '../../../web/render/format.js';
import { FOOTNOTES, MEASURES, MIN_PREDICTED } from './constants.js';
import { fill, t } from './copy.js';

const cap = (id) => id[0].toUpperCase() + id.slice(1);
// A measure's short name (CLABSI, SSI colon, C. diff), its shortest (SSI hyst), and CMS's long name.
export const measureName = (id) => t(`m${cap(id)}`);
export const measureShort = (id) => (id === 'ssiHyst' ? t('mSsiHystShort') : measureName(id));
export const measureLong = (id) => t(`m${cap(id)}Long`);
export const measureOf = (id) => MEASURES.find((m) => m.id === id);
// The exposure a measure's reported rate and worksheet line are per (central-line days, …).
export const unitWord = (id) => t(`unit${cap(measureOf(id).unit)}`);

// CMS's call in words: short (the grid's heads), long (a sentence's), or "no CMS call".
const CALL_KEY = { better: 'Better', same: 'Same', worse: 'Worse' };
export const callShort = (call) => (call ? t(`call${CALL_KEY[call]}`) : t('callNone'));
export const callLong = (call) => (call ? t(`call${CALL_KEY[call]}Long`) : t('callNone'));

// CMS's reason a measure has no ratio, in words: the first footnote the page explains, else "no result".
const REASONS = [FOOTNOTES.fewPredicted, FOOTNOTES.notInReporting, FOOTNOTES.notApplicable, FOOTNOTES.notAvailable, FOOTNOTES.exception, FOOTNOTES.partialException, FOOTNOTES.shortPeriod];
// Footnote 13 says only that results can't be calculated; where the predicted count is under the minimum, that is why (CDC
// computes no SIR then), so the reason says so.
export const reasonText = (codes = [], pred = null) => {
  const code = REASONS.find((c) => codes.includes(c));
  if (code === undefined) return t('noResult');
  return code === FOOTNOTES.fewPredicted && pred !== null && pred < MIN_PREDICTED ? t('fnFew') : t(`fn${code}`);
};

// Numbers: a count of infections or hospitals; a predicted count to one decimal (CMS publishes three); a ratio to CMS's
// three decimals (or two, in prose); over prediction signed to one decimal; a share as a whole percent.
export const countText = (n) => count(n);
export const predText = (x) => decimal(x, 1);
export const sirText = (x, dp = 3) => decimal(x, dp);
export const overText = (x) => signed(x, 1);
export const shareText = (x) => pct(x, 0);
export const ratioPair = (obs, pred) => fill('fig1Mark2', { obs: count(obs), pred: predText(pred) });
