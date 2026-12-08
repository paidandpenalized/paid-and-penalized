// The infections words the program page (sites/sir, whose copy spreads these in where they always stood) and the
// infections section on a hospital's page across the programs (hub/hospital/infections.js) both print: CMS's calls, CMS's
// reasons for no ratio, and the measures' names. No digit characters. A sentence that states a fact about CMS's or CDC's
// rules carries its claim id in sites/sir/CLAIMS.md (shared copy may cite any register's rows).

// CMS's call in words: short (a grid's heads, a table's cells) and long (a sentence's).
export const CALL_COPY = {
  callBetter: { text: 'Better', claim: null },
  callSame: { text: 'No different', claim: null },
  callWorse: { text: 'Worse', claim: null },
  callSameShort: { text: 'No diff.', claim: null },
  callBetterLong: { text: 'Better than national', claim: null },
  callSameLong: { text: 'No different from national', claim: null },
  callWorseLong: { text: 'Worse than national', claim: null },
  callNone: { text: 'No CMS call', claim: null },
};

// CMS's reasons for no ratio, in words (pdc-footnotes).
export const REASON_COPY = {
  fn3: { text: 'shorter data period', claim: 'SIR-07' },
  fn5: { text: 'not available', claim: 'SIR-07' },
  fn8: { text: 'no lower limit: zero infections', claim: 'SIR-28' },
  fn12: { text: "measure doesn't apply", claim: 'SIR-07' },
  fn13: { text: 'results can’t be calculated', claim: 'SIR-29' },
  fnFew: { text: 'fewer than one infection predicted', claim: 'SIR-06' },
  fn19: { text: 'shown only for IQR and OQR hospitals', claim: 'SIR-30' },
  fn28: { text: 'exception approved', claim: 'SIR-07' },
  fn29: { text: 'part of the year excepted', claim: 'SIR-07' },
  noResult: { text: 'no result', claim: null },
};

// The measures' names: short, shortest (SSI hyst) and CMS's long names.
export const NAME_COPY = {
  mClabsi: { text: 'CLABSI', claim: null },
  mCauti: { text: 'CAUTI', claim: null },
  mSsiColon: { text: 'SSI colon', claim: null },
  mSsiHyst: { text: 'SSI hysterectomy', claim: null },
  mSsiHystShort: { text: 'SSI hyst', claim: null },
  mMrsa: { text: 'MRSA', claim: null },
  mCdiff: { text: 'C. diff', claim: null },
  mClabsiLong: { text: 'Central line-associated bloodstream infection', claim: 'SIR-09' },
  mCautiLong: { text: 'Catheter-associated urinary tract infection', claim: 'SIR-09' },
  mSsiColonLong: { text: 'Surgical site infection after colon surgery', claim: 'SIR-09' },
  mSsiHystLong: { text: 'Surgical site infection after abdominal hysterectomy', claim: 'SIR-09' },
  mMrsaLong: { text: 'MRSA bloodstream infection', claim: 'SIR-09' },
  mCdiffLong: { text: 'Clostridioides difficile infection', claim: 'SIR-09' },
};

export const COPY = { ...CALL_COPY, ...REASON_COPY, ...NAME_COPY };
