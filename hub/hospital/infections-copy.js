// The words of the infections section on a hospital's page across the programs (hub/hospital/infections.js). Its own
// file, so the hospital page's script (which carries hub/hospital/copy.js) doesn't. No digit characters: numbers arrive
// through {placeholders}. A sentence that states a fact about CMS's rules carries its claim id in sites/sir/CLAIMS.md.
// The measures' names, CMS's calls and its reasons for no ratio are the program page's (web/sir/copy.js).
export const COPY = {
  kicker: 'Infections · CY{cy} · {baseline} baseline',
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
  caption: 'Its {six} measures, CY{cy} · {baseline} baseline',
  yearNow: 'CY{cy} · {baseline} baseline',
  yearPrior: 'CY{cy} · {old} baseline',
  yearHac: 'HACRP FY{fy} · CY{a}–{b} data, {old} baseline',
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
  noScore: 'no score',
  own: "* This site's arithmetic: reported minus predicted.",
  hvbp: { text: "HVBP FY{fy}: {sum} of {possible} infection points · {tps} of the total performance score's {max} (CY{cy} data, {old} baseline).", claim: ['SIR-17', 'SIR-18', 'SIR-25'] },
  hac: 'HACRP FY{fy} (CY{a}–{b} data, {old} baseline): {score} · {cut}.',
  hacScore: 'Total HAC Score {total}',
  hacNoScore: 'no Total HAC Score',
  hacCut: { text: 'in the highest quarter, so cut {pct}', claim: 'SIR-15' },
  hacNoCut: 'no cut',
  hacMaryland: { text: "no cut: Maryland's own system", claim: 'SIR-35' },
};
