// The infections Methods page's words (pages/methods.js), built into the page and never shipped to a browser. Same rules as
// the site's copy.js: for infection preventionists and quality staff, plain; no digit characters, every number, date and
// citation through a {placeholder}; `claim` names the row (or rows) of sites/sir/CLAIMS.md a sentence about CMS's or CDC's
// rules or files rests on, null for this site's own arithmetic, choices or framing. fill and t read here, then the site's
// copy.js, for the words the two pages share (measure names, CMS's reasons, the calendar's rows).
import { copyOf } from '../../../../web/render/components.js';
import { COPY as SITE } from '../copy.js';

export const COPY = {
  // ---------- the top ----------
  methodsKicker: { text: 'CY{cy} · Hospital infections · Methods', claim: null },
  methodsTitle: { text: 'Hospital infections: methods and sources', claim: null },
  methodsDescription: {
    text: "How the hospital infections page is built: every CMS file and its date, what an SIR is, CDC's new baseline, CMS's ratings and footnotes, this site's own arithmetic, and where infections reach Medicare payments.",
    claim: null,
  },
  methodsLede: {
    text: "Every number on the infections page comes from a CMS file, pinned and checked by its hash, or from a rule CDC or CMS publishes. Below: how each is made, which numbers are this site's own arithmetic, and what the page can't tell you. A sentence that states a rule names its source after it, and the claims register in the repository quotes each one.",
    claim: null,
  },
  contentsHeading: { text: 'On this page', claim: null },
  citeLead: { text: 'Source:', claim: null },
  citesLead: { text: 'Sources:', claim: null },

  // ---------- 1. sources ----------
  srcHeading: { text: 'Sources and their dates', claim: null },
  srcText: {
    text: "Each file the page reads, as pinned: its title, linked to where it is published; who publishes it; the date the source gives it; the day this site fetched it; and the start of its {hash} hash. The full hashes are in the repository's manifest, and a test fails if a pinned file changes.",
    claim: null,
  },
  srcWindow: {
    text: "Care Compare's infection results are a rolling four quarters, refreshed each quarter. This page reads the release of {released}, whose four quarters run from {start} to {end}.",
    claim: 'SIR-50',
  },
  srcHai: { text: "Care Compare's hospital infection files, a year at a time", claim: null },
  srcHaiText: {
    text: "Each year is read twice from CMS's one hospital file: once for the ratios and counts, once for each ratio's interval, the exposure, CMS's rating and its footnotes. Years before CY{cy} come from CMS's archive of past releases, dated by the archive.",
    claim: null,
  },
  srcOther: { text: "CMS's state file and value-based purchasing's Safety file", claim: null },
  srcShared: { text: "The hospital list, the map's outlines and HACRP's file", claim: null },
  srcSharedText: {
    text: "Names, places, bed counts and teaching status come from the hospital list every page of the site shares; the hospital-acquired conditions numbers come from the HACRP page's own file, built from CMS's.",
    claim: null,
  },
  srcColFile: { text: 'File', claim: null },
  srcColBy: { text: 'From', claim: null },
  srcColDate: { text: "Source's date", claim: null },
  srcColGot: { text: 'Fetched', claim: null },
  srcColHash: { text: '{hash} begins', claim: null },
  srcReleased: { text: 'released {date}', claim: null },
  srcModified: { text: 'modified {date}', claim: null },
  srcArchive: { text: 'archive of {date}', claim: null },
  srcNoDate: { text: '–', claim: null },
  pubCms: { text: 'CMS', claim: null },
  pubCensus: { text: 'Census Bureau', claim: null },
  pubAtlas: { text: 'us-atlas, from Census boundaries', claim: null },
  pubTdr: { text: 'Thirty Day Readmissions', claim: null },

  // ---------- 2. what an SIR is ----------
  sirHeading: { text: 'What an SIR is', claim: null },
  sirWhat: {
    text: "Hospitals report six infection measures to CDC's National Healthcare Safety Network. For each, CDC's model predicts how many infections the hospital would have had, adjusting for the risk factors that significantly predict them, and the standardized infection ratio is the number reported divided by the number predicted.",
    claim: ['SIR-01', 'SIR-02'],
  },
  sirRead: {
    text: "Under {one}, fewer infections were reported than CDC's {baseline} models predicted; over {one}, more.",
    claim: ['SIR-13', 'SIR-42'],
  },
  sirEqCap: { text: "The example hospital's C. diff ratio, from CMS's two counts", claim: null },
  sirEqObs: { text: 'reported', claim: null },
  sirEqPred: { text: 'predicted', claim: null },
  sirEqSir: { text: "SIR, as CMS publishes it", claim: null },
  sirFile: {
    text: "CMS's file gives each hospital's reported and predicted counts, the SIR, its interval's lower and upper limits, and CMS's comparison with the national benchmark. The page reads every one as published.",
    claim: 'SIR-44',
  },
  sirCheckAll: {
    text: "As a check, this site divides the two counts again for each of the {n} ratios in the CY{cy} file. Every one matches CMS's published SIR to within half a unit of its third decimal.",
    claim: null,
  },
  sirCheckSome: {
    text: "As a check, this site divides the two counts again for each of the {n} ratios in the CY{cy} file: {k} match CMS's published SIR to within half a unit of its third decimal.",
    claim: null,
  },
  sirPayer: { text: 'The counts take in patients of every insurer, not only Medicare’s.', claim: 'SIR-51' },
  sirVaDod: {
    text: "CMS's file also carries Veterans Health Administration hospitals' central line and urinary catheter results, and military hospitals' central line, urinary catheter and C. diff results.",
    claim: 'SIR-49',
  },
  sirTableCap: { text: "The six measures, in CMS's order", claim: null },
  sirColShort: { text: 'On the page', claim: null },
  sirColLong: { text: 'Measure', claim: null },
  sirColUnit: { text: 'Exposure counted', claim: null },

  // ---------- 3. the baseline ----------
  baseHeading: { text: 'The {baseline} baseline', claim: null },
  baseWhat: {
    text: "CDC built the new baseline by refitting the models that predict infections on {baseline} national data. The number of infections counted, the SIR's numerator, didn't change; the number predicted, its denominator, did.",
    claim: ['SIR-31', 'SIR-05'],
  },
  baseSame: { text: 'CDC says the rebaseline made no substantial changes in definitions, exclusions or reporting.', claim: 'SIR-32' },
  baseHigher: {
    text: 'On the same {baseline} data, CDC found SIRs on the new baseline generally higher than on the old one for {list}.',
    claim: 'SIR-11',
  },
  baseAbout: { text: 'For {list}, CDC found them about the same.', claim: 'SIR-33' },
  baseCloser: {
    text: "CDC's own talking points say SIRs may shift closer to {one} on the new baseline, and that SIRs on the two baselines are not comparable.",
    claim: 'SIR-41',
  },
  baseAdvice: {
    text: 'CDC advises that SIRs on two baselines not be shown together in one graph: label each with its baseline year, view them side by side if at all, and run no statistical test between them.',
    claim: ['SIR-10', 'SIR-54'],
  },
  baseHow: { text: 'How the page follows that advice:', claim: null },
  baseRateHead: { text: 'One line across the change.', claim: null },
  baseRate: {
    text: "Part {part}'s reported rate counts infections per unit of exposure, which the new baseline didn't change, so it is the one line drawn across both baselines.",
    claim: 'SIR-05',
  },
  basePanelsHead: { text: 'Two SIR panels.', claim: null },
  basePanels: { text: 'The pooled SIR is drawn in two panels, one for each baseline, each on its own axis and labeled with its baseline year.', claim: null },
  baseGridHead: { text: 'Ratings may cross.', claim: null },
  baseGrid: {
    text: "CMS's ratings are categories, not ratios, so the ratings grid sets CY{prior}'s beside CY{cy}'s. A changed rating says a hospital's interval moved against {one}, not that its infections did.",
    claim: null,
  },
  baseTableCap: { text: 'The median SIR of the same hospitals, each year on its own baseline', claim: null },
  baseColMeasure: { text: 'Measure', claim: null },
  baseColCdc: { text: 'CDC, same {baseline} data', claim: null },
  baseColN: { text: 'Hospitals, both years', claim: null },
  baseColBefore: { text: 'Median, CY{prior} ({old} baseline)', claim: null },
  baseColAfter: { text: 'Median, CY{cy} ({baseline} baseline)', claim: null },
  baseCellHigher: { text: 'generally higher', claim: null },
  baseCellAbout: { text: 'about the same', claim: null },
  baseTableNote: {
    text: 'The two medians are on different yardsticks and are not comparable. They sit side by side, as CDC allows, to show how far the yardstick moved, not how far infections did. The median rose on {k} of the six measures.',
    claim: null,
  },

  // ---------- 4. no ratio ----------
  noHeading: { text: 'When there is no ratio', claim: null },
  noMin: { text: 'CDC calculates no SIR when fewer than {min} infection is predicted, on either baseline.', claim: 'SIR-06' },
  noHere: {
    text: "Small hospitals and rare operations often fall under that line. Of the {n} hospital-measures of the {h} hospitals with a result, {none} have no ratio; the other {rest} hospitals in CMS's CY{cy} file have no ratio on any measure and aren't on the page.",
    claim: null,
  },
  noFn: {
    text: "CMS marks a missing value with a footnote. The page puts each footnote it meets into a few words, and, where a measure carries more than one, shows one reason. The table gives CMS's meaning, the page's words and how many hospital-measures show each.",
    claim: null,
  },
  noTableCap: { text: "CMS's footnotes and the page's words, CY{cy}", claim: null },
  noColFn: { text: 'CMS footnote', claim: null },
  noColMeans: { text: "CMS's meaning", claim: null },
  noColShows: { text: 'The page shows', claim: null },
  noColN: { text: 'Hospital-measures', claim: null },
  noFewRow: { text: '{fn}, fewer than {min} predicted', claim: null },
  noNoneRow: { text: 'none', claim: null },
  fnMean3: { text: 'Results are based on a shorter time period than required.', claim: 'SIR-07' },
  fnMean5: { text: 'Results are not available for this reporting period.', claim: 'SIR-07' },
  fnMean8: { text: "The interval's lower limit can't be calculated when no infections were observed.", claim: 'SIR-28' },
  fnMean12: { text: 'The measure does not apply to this hospital for this reporting period.', claim: 'SIR-07' },
  fnMean13: { text: 'Results cannot be calculated for this reporting period.', claim: 'SIR-29' },
  fnMeanFew: {
    text: "The same footnote. CMS calculates no SIR or interval when fewer than {min} infection is predicted, and the footnote doesn't say which reason applies, so where the prediction is under {min} the page gives that one.",
    claim: ['SIR-29', 'SIR-06'],
  },
  fnMean19: { text: 'Data are shown only for hospitals in both the Inpatient and the Outpatient Quality Reporting programs.', claim: 'SIR-30' },
  fnMean28: { text: 'A CMS-approved extraordinary circumstances exception may affect the results.', claim: 'SIR-07' },
  fnMean29: { text: "Calculated from part of the performance period because of a CMS-approved exception.", claim: 'SIR-07' },
  fnMeanNone: { text: 'No ratio, and no footnote the page explains.', claim: null },
  noLower: {
    text: 'Footnote {fn} is the one that comes with a ratio: a hospital that reported no infections has an SIR of zero and an upper limit, but no lower limit, and the worksheet writes "none" there.',
    claim: 'SIR-28',
  },

  // ---------- 5. CMS's ratings ----------
  ratHeading: { text: "CMS's ratings", claim: null },
  ratRule: {
    text: 'CMS calls a result better than the national benchmark when the upper limit of its {ci} interval is under {one}, worse when the lower limit is over {one}, and no different when the interval takes in {one}.',
    claim: 'SIR-08',
  },
  ratHigh: {
    text: "So an SIR over {one} means more infections than predicted, but while its interval takes in {one} it isn't statistically different from the prediction, though CDC advises reading it with caution.",
    claim: ['SIR-42', 'SIR-43'],
  },
  ratExample: {
    text: "The example hospital's C. diff SIR is {sir}: {obs} reported where {pred} were predicted. Its interval runs from {lo} to {hi}, and CMS rates it {call}.",
    claim: null,
  },
  ratCount: {
    text: "Across the six measures in CY{cy}, CMS rated {better} results better, {same} no different and {worse} worse. Of the {over} SIRs over {one}, {overSame} are rated no different.",
    claim: null,
  },
  ratNever: {
    text: 'The page shows each rating as CMS publishes it, from the file\'s "Compared to National" column, and never works one out from the interval.',
    claim: 'SIR-44',
  },

  // ---------- 6. over prediction ----------
  overHeading: { text: "Over prediction, this site's arithmetic", claim: null },
  overWhat: {
    text: "Over prediction is reported minus predicted: a count of infections, not a ratio. CMS doesn't publish it; this site subtracts CMS's two published counts.",
    claim: null,
  },
  overWhy: {
    text: "A ratio doesn't say how many infections stand behind it. The difference does, in a number anyone can picture, so it is what the page's hero, histograms and worksheet show.",
    claim: null,
  },
  overNot: {
    text: "It isn't CMS's measure and it isn't a test. CMS's rating, not the difference, says whether a count is out of line, and a hospital a few infections over is usually rated no different.",
    claim: null,
  },
  overBand: {
    text: 'The gray band marks within {within} infection either way of the prediction: from {lo} to {hi} of hospitals sit in it, by measure.',
    claim: null,
  },
  overBins: {
    text: 'The histograms count hospitals in columns one infection wide, centered on whole numbers. The end columns hold every hospital more than {reach} over or under: {ends} hospital-measures in all.',
    claim: null,
  },
  overHero: {
    text: "The hero draws each hospital's C. diff difference up to {clip} either way; a longer one ends in a torn edge. The record card's median over prediction counts only hospitals with an SIR over {one}.",
    claim: null,
  },

  // ---------- 7. the rate ----------
  rlHeading: { text: 'The reported rate across the change', claim: null },
  rlWhat: {
    text: "Part {part}'s line is the reported rate: infections reported per unit of exposure, pooled over every hospital in each year's file that has CMS's counts, from CY{first} to CY{cy}. The SIR panels beside it pool the same hospitals, the sum reported over the sum predicted, each year on its own baseline.",
    claim: null,
  },
  rlWhy: { text: "It runs across the change because the new baseline didn't change how infections are counted.", claim: 'SIR-05' },
  rlRisk: {
    text: "It isn't risk-adjusted: a year whose hospitals took on sicker patients or harder operations would show a higher rate for that alone.",
    claim: null,
  },
  rlGap: { text: 'There is no CY{gap} point: this site has no CMS infection file for that year, and the chart marks the gap.', claim: null },
  rlTableCap: { text: "Each measure's rate", claim: null },
  rlColMeasure: { text: 'Measure', claim: null },
  rlColPer: { text: 'Infections reported per', claim: null },
  rlPer: { text: '{per} {unit}', claim: null },

  // ---------- 8. peers and states ----------
  plHeading: { text: 'Peers and states', claim: null },
  plPeers: {
    text: "Part {part} sets a hospital among the groups the hospital pages use: its state; its size ({sizes}); its teaching status ({teach}); and all hospitals. Bed counts and teaching status come from the hospital list. A group's marker is the median SIR of its members with a ratio, and an SIR over {max} is drawn at {max}.",
    claim: null,
  },
  plBeds: { text: '{bands} beds', claim: null },
  plState: {
    text: "The map and the state chart read CMS's state file as published: each state's SIR and interval on the six measures, for {n} states and territories. {none} state-measures have no SIR.",
    claim: null,
  },
  plStateCall: { text: 'CMS rates a state the same way as a hospital, from its interval against {one}.', claim: 'SIR-08' },
  plSteps: {
    text: "The map's shades: under {one}, paper tones in {k} steps with edges at {under}, lighter the closer to {one}; at {one} and over, {m} reds with an edge at {over}.",
    claim: null,
  },
  plDark: {
    text: "Nothing is dark for a low SIR. A state under {one} had fewer infections than predicted, not none, and the eye should go to the states where infections outran the prediction.",
    claim: null,
  },

  // ---------- 9. money ----------
  moHeading: { text: 'Where infections cost money', claim: null },
  moHacrpHead: { text: 'Hospital-acquired conditions (HACRP)', claim: null },
  moHacrp: {
    text: 'HACRP applies to subsection (d) hospitals, the general acute care hospitals paid under the inpatient prospective payment system.',
    claim: 'SIR-40',
  },
  moHacrpCut: {
    text: "It takes {cut} off Medicare fee-for-service payments to the hospitals whose Total HAC Score is in the worst-performing quarter.",
    claim: 'SIR-15',
  },
  moHacrpScore: {
    text: 'The score is the equally weighted average of the Winsorized z-scores of the measures a hospital has a score for: PSI {psi} and five infection measures, with the two surgical-site measures scored as one.',
    claim: ['SIR-38', 'SIR-16'],
  },
  moDrivers: {
    text: "Part {part}'s count of the measure that added most is this site's arithmetic: for each of the {cut} hospitals cut in FY{fy}, the measure with the largest z-score, ties going to the first in CMS's order. With equal weights, that is the measure that added most to the score. It was an infection measure for {inf}.",
    claim: null,
  },
  moHacrpYears: {
    text: "FY{fy}'s infection scores use CY{a} and CY{b} data on the {old} baseline.",
    claim: 'SIR-22',
  },
  moHacrpLast: {
    text: 'The {old} baseline scores HACRP for the last time in FY{fy}, with CY{a} and CY{b} data.',
    claim: 'SIR-46',
  },
  moHacrpFirst: {
    text: 'The {baseline} baseline first scores it in FY{fy}, when both years of its two-year performance period, CY{a} and CY{b}, use it.',
    claim: 'SIR-24',
  },
  moHvbpHead: { text: 'Value-based purchasing (HVBP)', claim: null },
  moHvbp: {
    text: "HVBP funds its incentive payments from a share it withholds from participating hospitals' base operating DRG payments.",
    claim: 'SIR-37',
  },
  moHvbpDomain: {
    text: 'Its Safety domain, {weight} of the total performance score, holds the five infection measures and the sepsis bundle; a hospital scored in fewer domains has the weights rescaled.',
    claim: ['SIR-17', 'SIR-39'],
  },
  moHvbpPoints: {
    text: 'Each measure earns up to {max} points, the greater of its achievement and improvement points, against thresholds set in a baseline period.',
    claim: 'SIR-18',
  },
  moEqCap: { text: "A hospital's infection points as total performance score points (this site's arithmetic)", claim: null },
  moEqPoints: { text: 'infection points', claim: null },
  moEqMax: { text: 'most per measure', claim: null },
  moEqScored: { text: 'measures scored', claim: null },
  moEqWeight: { text: "Safety's share of {tps}", claim: null },
  moTps: {
    text: "CMS publishes the points, not this share. The \"most possible\", {most}, assumes all {k} Safety measures scored and every infection measure at {max} (a hospital scored on its infection measures alone can reach {alone}); the median of the {n} hospitals with infection points is {median}.",
    claim: null,
  },
  moHvbpYears: { text: "The page's HVBP numbers are FY{fy}'s, on the {old} baseline, which HVBP uses through FY{last}.", claim: 'SIR-25' },
  moHvbpFirst: {
    text: 'CMS finalized {baseline} data for the infection measures\' performance standards from FY{fy} on; that year\'s baseline period is CY{a} and its performance period CY{b}.',
    claim: ['SIR-48', 'SIR-27'],
  },
  moLag: {
    text: "HVBP switches a year after HACRP because its improvement points compare a baseline period with a performance period, and CMS can't fairly compare the new baseline's data with the old one's.",
    claim: 'SIR-26',
  },
  moCalCap: { text: 'Which data, which baseline', claim: null },
  moCalRow: { text: 'Release or program year', claim: null },
  moCalData: { text: 'Infection data', claim: null },
  moCalBase: { text: 'Baseline', claim: null },
  moCalPay: { text: 'Payments it changes', claim: null },
  moCalSource: { text: 'Source', claim: null },
  moCalYear: { text: 'CY{a}', claim: null },
  moCalYears: { text: 'CY{a} and CY{b}', claim: null },
  moCalNone: { text: 'none', claim: null },
  moCalReach: {
    text: 'The new baseline reaches Care Compare first, with CY{cy} data, then HACRP in FY{hacrp}, then HVBP in FY{hvbp}.',
    claim: ['SIR-03', 'SIR-23'],
  },
  moOutHead: { text: 'Who is outside', claim: null },
  moOutRule: {
    text: "Critical access, Veterans Affairs and Department of Defense hospitals are outside HACRP's cut. HVBP covers subsection (d) hospitals in the states and the District of Columbia, and leaves out critical access hospitals and hospitals excluded from the inpatient prospective payment system.",
    claim: ['SIR-14', 'SIR-36'],
  },
  moMaryland: {
    text: "Maryland's hospitals are exempt from HACRP's cut and left out of HVBP under the state's agreements with CMS.",
    claim: ['SIR-35', 'SIR-34'],
  },
  moOutHere: {
    text: 'Of the {n} hospitals with a result, {out} have a row in neither program\'s file and are tagged "{none}": {cah} critical access, {va} VA, {dod} military and {acute} other hospitals, {terr} of them outside the states and the District of Columbia. The {md} Maryland hospitals HACRP scores are tagged "{mdTag}".',
    claim: null,
  },

  // ---------- 10. the example ----------
  exHeading: { text: 'The example hospital', claim: null },
  exWhat: {
    text: "The page's default hospital, {name} in {place}, is picked by a fixed rule, not by hand. Starting from the {n} hospitals with a result, each step keeps the hospitals that pass it, and the example is the lowest CCN left.",
    claim: null,
  },
  exWhy: {
    text: "The rule looks for a hospital whose C. diff rating changed with the baseline while its SIR sits over {one}: the page's story in one hospital.",
    claim: null,
  },
  exListCap: { text: 'Hospitals left after each step', claim: null },
  exStart: { text: 'Hospitals with a result', claim: null },
  exStepState: { text: 'Outside {state}, where no page on this site picks a hospital for the reader', claim: null },
  exStep1: { text: "A mid-size hospital: a bed count inside the rule's range", claim: null },
  exStep2: { text: 'A ratio on all six measures', claim: null },
  exStep3: { text: 'In both HACRP and HVBP', claim: null },
  exStep4: { text: 'At least one better and one worse rating', claim: null },
  exStep5: { text: "A middling C. diff prediction, inside the rule's range: enough to rate, few enough to picture", claim: null },
  exStep6: { text: 'C. diff rated better in CY{prior} and no different in CY{cy}, with an SIR over {one}', claim: null },
  exRanges: {
    text: "The two ranges are written in the rule itself, in {code}. {name} has {beds} beds and {pred} C. diff infections predicted.",
    claim: null,
  },
  exCode: { text: 'the method\'s code', claim: null },

  // ---------- 11. limits ----------
  limHeading: { text: "What the page can't tell you", claim: null },
  limCrossHead: { text: "No hospital's SIR across the baselines.", claim: null },
  limCross: {
    text: "A hospital's CY{prior} and CY{cy} SIRs are on different yardsticks, so the page never compares them; only its ratings, which are categories, sit side by side.",
    claim: ['SIR-10', 'SIR-41'],
  },
  limOneHead: { text: 'One year on the new baseline.', claim: null },
  limOne: {
    text: 'CY{cy} is the first year Care Compare shows on the {baseline} baseline, so there is no trend on it yet.',
    claim: 'SIR-03',
  },
  limRiskHead: { text: "The rate isn't risk-adjusted.", claim: null },
  limRisk: { text: "The reported rate is the one number that runs across the change, but it doesn't adjust for the patients or operations behind it.", claim: null },
  limPayHead: { text: 'The payments shown are older.', claim: null },
  limPay: {
    text: "The HACRP numbers are FY{hfy}'s and the HVBP numbers FY{vfy}'s, scored on the {old} baseline from years before CY{cy}. The {baseline} baseline first reaches payments in HACRP FY{hacrp} and HVBP FY{hvbp}.",
    claim: ['SIR-22', 'SIR-25', 'SIR-24', 'SIR-27'],
  },
  limWhyHead: { text: 'Not why.', claim: null },
  limWhy: {
    text: 'A count over its prediction, or a rating, says how far a hospital sits from the model, not what put it there.',
    claim: null,
  },

  // ---------- 12. the code ----------
  codeHeading: { text: 'The code and the claims', claim: null },
  codeText: {
    text: 'The code, the pinned files and the claims register, which quotes the source of every rule a sentence here states: {repo}.',
    claim: null,
  },
  codePaths: {
    text: 'The file behind both pages is built by {emitter} from the method in {engine}. The pages are in {site}, and {log} records each change to the method.',
    claim: null,
  },
  codeLogName: { text: 'the methods log', claim: null },
  codeCorrections: { text: 'Corrections to the numbers are on the {log} page.', claim: null },
  codeCorrectionsName: { text: 'corrections', claim: null },
};

export const { fill, t } = copyOf(COPY, SITE);
