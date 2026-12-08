// How the infections pages and the hub's infections section name a measure, CMS's call and CMS's reason for no ratio
// (web/sir/copy.js's words). Pure and browser-safe.
import { copyOf } from '../render/components.js';
import { capitalize } from '../render/format.js';
import { COPY } from './copy.js';
import { FOOTNOTES, MIN_PREDICTED } from './rules.js';

const { t } = copyOf(COPY);

// A measure's short name (CLABSI, SSI colon, C. diff), its shortest (SSI hyst), and CMS's long name.
export const measureName = (id) => t(`m${capitalize(id)}`);
export const measureShort = (id) => (id === 'ssiHyst' ? t('mSsiHystShort') : measureName(id));
export const measureLong = (id) => t(`m${capitalize(id)}Long`);

// CMS's call in words: short (a grid's heads), long (a sentence's), or "no CMS call".
const CALL_KEY = { better: 'Better', same: 'Same', worse: 'Worse' };
export const callShort = (call) => (call ? t(`call${CALL_KEY[call]}`) : t('callNone'));
export const callLong = (call) => (call ? t(`call${CALL_KEY[call]}Long`) : t('callNone'));

// CMS's reason a measure has no ratio, in words: the first footnote the pages explain, else "no result".
const REASONS = [FOOTNOTES.fewPredicted, FOOTNOTES.notInReporting, FOOTNOTES.notApplicable, FOOTNOTES.notAvailable, FOOTNOTES.exception, FOOTNOTES.partialException, FOOTNOTES.shortPeriod];
// Footnote 13 says only that results can't be calculated; where the predicted count is under the minimum, that is why (CDC
// computes no SIR then), so the reason says so.
export const reasonText = (codes = [], pred = null) => {
  const code = REASONS.find((c) => codes.includes(c));
  if (code === undefined) return t('noResult');
  return code === FOOTNOTES.fewPredicted && pred !== null && pred < MIN_PREDICTED ? t('fnFew') : t(`fn${code}`);
};
