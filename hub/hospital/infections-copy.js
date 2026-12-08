// The words of the infections section on a hospital's page across the programs (hub/hospital/infections.js). Its own
// file, so the hospital page's script (which carries hub/hospital/copy.js) doesn't. No digit characters: numbers arrive
// through {placeholders}. A sentence that states a fact about CMS's rules carries its claim id in sites/sir/CLAIMS.md.
// The measures' names, CMS's calls and its reasons for no ratio are the program page's (web/sir/copy.js).
export const COPY = {
  kicker: { text: 'Infections · CY{cy} · {baseline} baseline', claim: 'SIR-03' },
  heading: 'Hospital infections',
  // The stamp: CMS's worse calls among the measures CMS rated.
  stampWorse: '{k} of {n} worse than national',
  stampNone: 'None of {n} worse than national',
  stampUnrated: 'No CMS ratings',
  noEffect: { text: 'No payment effect', claim: 'SIR-14' },
  sum: '{n} of its {six} measures have a ratio; it reported {obs} where {pred} were predicted on them.',
  sumAll: 'All {six} of its measures have a ratio; it reported {obs} where {pred} were predicted on them.',
  sumOne: '{n} of its {six} measures has a ratio; it reported {obs} where {pred} were predicted on it.',
  sumNone: 'None of its {six} measures has a ratio.',
  obs: '{n} infections',
  obsOne: '{n} infection',
  // The payment line of a hospital outside both programs, or in Maryland.
  payNone: { text: 'Outside the hospital-acquired conditions penalty and value-based purchasing, so these results move no Medicare payment.', claim: ['SIR-14', 'SIR-36'] },
  payMaryland: { text: "Maryland's hospitals are scored by HACRP but paid under the state's own system, so HACRP's cut doesn't apply; value-based purchasing leaves them out.", claim: ['SIR-35', 'SIR-36'] },
  linkAll: 'All infection results',
  linkHacrp: 'Its HACRP history ({old} baseline)',
  // The table: its caption (shown over a phone's cards), the year over each group of columns, and the columns.
  caption: { text: 'Its {six} measures, CY{cy} · {baseline} baseline', claim: 'SIR-03' },
  yearNow: { text: 'CY{cy} · {baseline} baseline', claim: 'SIR-03' },
  yearPrior: 'CY{cy} · {old} baseline',
  yearHac: { text: 'HACRP FY{fy} · CY{a}–{b} data, {old} baseline', claim: 'SIR-22' },
  colMeasure: 'Measure',
  colObs: 'Reported',
  colPred: 'Predicted',
  colOver: 'Over prediction',
  colSir: 'SIR',
  colCall: 'CMS rating',
  colHac: 'Adds to Total HAC Score',
  // A phone's labels for the two columns of other years.
  cardPrior: 'CY{cy} rating, {old} baseline',
  cardHac: 'HACRP FY{fy}: adds to Total HAC Score',
  ssi: { text: 'one score for both SSI measures', claim: 'SIR-16' },
  // A phone's card for the second SSI measure, which the wide table's shared cell spans: the same value, and why.
  ssiSame: { text: 'same score as {measure}', claim: 'SIR-16' },
  noScore: 'no score',
  own: "* This site's arithmetic: reported minus predicted.",
  // The key to the rating columns' words, CMS's short calls (web/sir/copy.js), which have no room for "than national".
  ratingKey: { text: 'CMS rating: {better}, {same} or {worse} than the national benchmark.', claim: 'SIR-08' },
  // HVBP's line, like HACRP's, names its program year's data year and baseline; no share of the total performance score
  // (CMS rescales the Safety domain's weight for a hospital scored in three domains).
  // "SIRs on the … baseline" names CDC's SIR baseline, so it isn't read as HVBP's own baseline period (whose claim backs
  // only the performance period's data year here).
  hvbp: { text: 'HVBP FY{fy} (CY{cy} data, SIRs on the {old} baseline): {sum} of {possible} infection points.', claim: ['SIR-04', 'SIR-18', 'SIR-48', 'SIR-52'] },
  hac: { text: 'HACRP FY{fy} (CY{a}–{b} data, {old} baseline): {score} · {cut}.', claim: 'SIR-22' },
  hacScore: 'Total HAC Score {total}',
  hacNoScore: 'no Total HAC Score',
  hacCut: { text: 'in the highest quarter, so cut {pct}', claim: 'SIR-15' },
  hacNoCut: 'no cut',
  // CMS's "N/A" for a hospital outside Maryland: the file gives no decision.
  hacNa: 'not subject to the cut',
  hacMaryland: { text: "no cut: Maryland's own system", claim: 'SIR-35' },
};
