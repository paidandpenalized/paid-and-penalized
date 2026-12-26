// Fixed words shared by every page's header and footer, and the chart kit's figure frame (web/charts/figure.js).
// No digit characters: numbers never live in copy files.
import { CHIP } from './chip-copy.js';
import { typesetCopy } from './render/components.js';

// Typeset once (straight apostrophes and quotes to curly), as every page shows them.
export const COPY = /* @__PURE__ */ (() => typesetCopy({
  skip: 'Skip to content',
  // The family bar (render/shell.js): the wordmark, and the compact mark a phone shows in its place ("P&" in ink, the
  // last "P" in the penalty red, as the wordmark's "Penalized"; a screen reader hears it, then markSep, then the words);
  // the tagline beside it; the phone's search button and the theme toggle, each named for screen readers (they show an
  // icon).
  wordmarkLead: 'Paid &',
  wordmarkPen: 'Penalized',
  markLead: 'P&',
  markPen: 'P',
  markSep: ', ',
  tagline: 'Public Medicare data, made visible.',
  find: 'Find a hospital or state',
  themeToggle: 'Dark mode',
  // The followed hospital's chip (key, net, stop link): chip-copy.js, which the shell's script reads too.
  ...CHIP,
  // The group tabs (and the footer's first field): their name and the first tab.
  programs: 'Programs',
  allPrograms: 'All Programs',
  // The program map's and the bar's extras' words: nav-copy.js (render/shell.js alone reads them, so no page script
  // carries them).
  // A program's numbered section menu.
  navLabel: 'Sections',
  // The footer, the back of the form: its four fields, their words, then the signature lines.
  footSite: 'The site',
  // Field 3's label: the family's estimates (every program's, the front page's and the hospital pages') and their year,
  // which a program's own pages may pass (yearSplitHrrp).
  footAsOf: 'Family estimates, FY{fy}',
  footFeedback: 'Feedback',
  footEstimated: 'Estimated FY{fy}:',
  footMoved: '{amount} moved',
  // A scenario's figure (web/site.js scenario): its national range of Medicaid revenue lost, low to high, on one line
  // with the word "scenario"; what it is in full (R14: "could", a policy not yet in effect) is its title and hidden words.
  footScenario: '{range} scenario',
  footScenarioFull: 'Medicaid revenue hospitals could lose a year, a scenario in {year} dollars',
  // TEAM's figure (a payment model whose dollars here are scenarios, never part of the family's estimates): the hospitals
  // on CMS's list, on one line (footHospitals); the rest of what it is, after that figure, is its title and hidden words
  // (so a screen reader says "hospitals" once).
  footTeamRest: "on CMS's TEAM list; its dollar figures on this site are scenarios, never part of the family's estimates.",
  // The tag every scenario number carries (the base year of its dollars).
  scenarioTag: 'SCENARIO · {year} $',
  // The footer's lines under its figures: the programs with no figure, on their way, then the rest.
  footBuilding: 'Under construction:',
  footConsidered: 'Under consideration:',
  footHospitals: '{n} hospitals',
  // The infections tab's footer figure, after the count: what it counts.
  footSirRest: 'with an infection result for CY{cy}; measures, not a payment.',
  footEstimates: '{hospitals}, estimated from public CMS files.',
  footChanged: 'Estimates last changed {date}.',
  footDates: 'Dates and corrections',
  footStamp: 'Est.',
  footFeedbackNote: 'Opens a Google Form.',
  footForm: 'Form P&P-{yy} · FY{fy}',
  // While the Readmissions pages show a newer CMS file than the family's estimates ({next} and {fy}): the line on the
  // Readmissions program page (sites/hrrp/web/pages/program.js) and the one under the front page's Readmissions card
  // (hub/home/below.js), each shown only while the two years differ.
  yearSplitHrrp: { text: "These pages show CMS's FY{next} file. The family's estimates across the three programs, on the front page and in the footer, use FY{fy}, the latest year all three share.", claim: 'HACRP-12' },
  // A hub or HACRP hospital page's note on a hospital whose Medicare agreement CMS lists as ended by the end of the
  // dollars' fiscal year (render/closed.js): before the year began, or during it; its tail says what that means for the
  // page's estimated dollars (none for $0); a date CMS doesn't list leaves the timing out. closedKept follows each, on a
  // page whose hospital is in the site's totals (every page but one of a hospital outside the penalty programs).
  closedBefore: "CMS lists this hospital's Medicare agreement under CCN {ccn} as ended on {date} ({reason}), before FY{fy} began. It was not paid under this ID in FY{fy}{tail}.",
  closedDuring: "CMS lists this hospital's Medicare agreement under CCN {ccn} as ended on {date} ({reason}), during FY{fy}. It was not paid under this ID after that{tail}.",
  closedUndated: "CMS lists this hospital's Medicare agreement under CCN {ccn} as ended ({reason}).",
  closedKept: 'This site keeps it in its totals.',
  closedTailBeforeCut: ', so its estimated cut is unlikely to have been collected',
  closedTailBeforeBonus: ', so its estimated bonus is unlikely to have been paid',
  closedTailDuringCut: ', so only part of its estimated cut is likely to have been collected',
  closedTailDuringBonus: ', so only part of its estimated bonus is likely to have been paid',
  yearSplitCard: { text: "Its pages show CMS's FY{next} file. This card uses FY{fy}, the latest year all three programs share.", claim: 'HACRP-12' },
  bylineLead: 'Built by',
  bylineName: 'Dalton Haslam, MD, MBA',
  newTab: ' (opens in a new tab)',
  affiliation: 'Uses public data from the Centers for Medicare & Medicaid Services (CMS) and shows no patient information. Not affiliated with or endorsed by CMS or any hospital.',
  builtWith: 'Built with Claude Code',
  feedback: 'Send feedback',
  // The footer's short Terms line, with its link to /terms/, and the family's pages its second field lists.
  termsShort: 'Nothing here is medical, legal or financial advice.',
  termsLink: 'Terms of use',
  methods: 'Methods',
  privacy: 'Privacy',
  corrections: 'Corrections',
  about: 'About',
  accessibility: 'Accessibility',
  licenseLead: 'Text licensed',
  figure: 'Figure',
  showTable: 'Show table',
  downloadCsv: 'Download CSV',
  // Said (to screen readers) when a figure's table is sorted by a column head; the build writes them on the table for
  // web/client/figure.js, which fills in {column}.
  sortedUp: 'Sorted by {column}, ascending',
  sortedDown: 'Sorted by {column}, descending',
  // A distance (render/miles.js): in words, under a mile and a mile when rounded (whole miles otherwise are a count and
  // its noun); in a table's column of miles, under a mile.
  milesUnder: 'less than a mile',
  milesAbout: 'about a mile',
  milesUnderCell: 'under {one}',
  // A figure's claim level, said under the chart when its values are not CMS's own (DES-25 words).
  claimRecomputed: 'This site recomputes',
  claimEstimate: 'Estimate',
  claimHypothetical: 'Hypothetical',
  // Each program's one-sentence dek (web/programs.js fills the placeholders from the programs' rules, in digits or in
  // words): on the placeholder pages of the programs without a page of their own (hub/coming.js), the
  // Readmissions program page and the home page's directory. dekHrrp says "in the {days} days after discharge" where CMS
  // says "within", since the house-words test reads "within" as a promised time. Readmissions' cap and value-based
  // purchasing's withhold are shares of base payments (the base operating DRG payment), not of all inpatient pay; the
  // hospital-acquired conditions cut is a share of the whole payment, so its dek says "pay".
  dekHrrp: { text: "Cuts base payments by up to {cap} when a hospital's risk-adjusted readmissions in the {days} days after discharge run above its peer group's median.", claim: ['HRRP-06', 'HRRP-09', 'HRRP-15', 'HRRP-23', 'HRRP-04'] },
  dekHacrp: { text: 'Cuts pay by a flat {cut} for {top} of hospitals with the highest infection and patient-safety scores.', claim: ['HACRP-01', 'HACRP-02', 'HACRP-17'] },
  dekHvbp: { text: 'Holds back {withhold} of base payments and returns it by quality score, as a bonus or a net cut. Budget-neutral by design.', claim: ['HUB-01', 'HUB-02', 'HUB-03', 'HACRP-87'] },
  dekWageIndex: { text: 'Raises or lowers the labor share of each payment to match local wages.', claim: 'HUB-08' },
  dekDsh: { text: 'Adds payments for hospitals that serve many low-income patients, plus a share of an uncompensated-care pool.', claim: ['HUB-09', 'HACRP-83'] },
  dekIme: { text: 'Adds payments for hospitals that train medical residents.', claim: 'HUB-10' },
  // The quality-reporting and electronic-records cuts are shares of the market-basket increase (before the productivity
  // adjustment), which is more than the yearly update a hospital ends up with.
  dekIqr: { text: "Hospitals that don't report required quality data have {share} of the market-basket increase taken off their yearly payment update.", claim: 'HUB-06' },
  dekPi: { text: 'Hospitals that miss electronic health record requirements have {share} of the market-basket increase taken off their yearly update.', claim: 'HUB-07' },
  // Who is not in the Readmissions program, and which such hospitals still have a page across the programs: the Readmissions Methods page (claim HRRP-11).
  notInHrrp: {
    text: "The Readmissions program covers the hospitals in the fifty states and the District of Columbia that Medicare pays under its inpatient payment system, so critical access hospitals, the hospitals paid outside it (children's, cancer, psychiatric, rehabilitation and long-term care hospitals) and Puerto Rico's hospitals are not in it, so they have no Readmissions page here; most have a page across the programs, but rehabilitation hospitals and nearly all long-term care hospitals don't.",
    claim: ['HRRP-11', 'HRRP-12', 'HRRP-13', 'HRRP-16', 'HUB-42', 'HUB-43'],
  },
  // The hospitals whose owner type is not Care Compare's (web/ownership.js; data/curated/ownership.json): the Methods pages'
  // sentence, its link's words, and the note under the owner type on such a hospital's page.
  ownershipNote: {
    text: "A hospital's owner type comes from CMS's Care Compare, except at {n} hospitals. There, the hospital's own filings with CMS (its enrollment or ownership record, and its cost report) point to a different owner type, and this site follows them ({list}). Other listings can also be out of date or arguable: a sale can take years to show. Every year here uses today's owner type.",
    claim: ['HUB-44', 'HUB-45', 'HUB-46'],
  },
  ownershipList: 'the list, with sources, as a CSV',
  ownershipDiffers: 'Care Compare says {listed}.',
  ownershipWhy: 'Why this differs',
  ownershipNonprofit: 'nonprofit',
  ownershipForprofit: 'for-profit',
  ownershipGovernment: 'government-owned',
  ownershipPhysician: 'physician-owned',
  dekInfections: { text: 'Each hospital’s infections against the number CDC predicts for it: the ratios Medicare’s hospital-acquired conditions penalty and value-based purchasing score.', claim: ['SIR-01', 'SIR-23'] },
  dekTeam: { text: 'In selected areas, hospitals earn or owe money against a spending target for {surgeries} surgeries.', claim: ['HUB-11', 'HUB-12'] },
  // A scenario, not a payment: the law it models (the work-requirement site's register, WR-01 and WR-02).
  dekWorkRequirement: {
    text: 'States must make many adults in Medicaid’s expansion group show work or other community engagement to stay eligible. What that could cost each hospital, as a scenario, not a payment.',
    claim: ['WR-01', 'WR-02'],
  },
}))();
