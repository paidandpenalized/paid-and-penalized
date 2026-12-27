// The words of the Medicaid work-requirement band and the TEAM section on a hospital's page across the programs
// (hub/hospital/medicaid.js, team.js): drawn by the build alone, so in their own file, which the hospital page's script
// (it carries hub/hospital/copy.js) doesn't. No digit characters: numbers arrive through {placeholders}.
import { typesetCopy } from '../../web/render/components.js';

// Typeset once (straight apostrophes and quotes to curly), as every page shows them.
export const COPY = typesetCopy({
  // The Medicaid work-requirement band (medicaid.js): a scenario, not a payment, never part of the net. Its heading and
  // note (a hospital with no scenario gets one that promises none); for a hospital with a loss to draw, its label (the
  // scenario tag follows), the range, its axis's scale, each case's share and how the cases are made; the link to the hospital on the work-requirement page. A hospital with no loss to draw gets the
  // reason's stamp and sentence instead (web/medicaid/copy.js, the work-requirement page's words).
  wbKicker: 'Medicaid scenario (not a payment)',
  wbHeading: 'The Medicaid Work Requirement',
  wbNote: 'A scenario of what the requirement could cost this hospital, not a payment, so it is never added to the Medicare net above.',
  wbNoteAlone: 'A scenario of what the requirement could cost this hospital, not a payment.',
  // A hospital with no scenario: the note promises none.
  wbNoteReason: 'The work-requirement pages model the Medicaid revenue a hospital could lose: not a payment, and never added to the Medicare net above.',
  wbNoteReasonAlone: 'The work-requirement pages model the Medicaid revenue a hospital could lose: not a payment.',
  wbLabel: 'Share of its patient revenue it could lose a year',
  wbRange: '{low} to {high}',
  // Under the range, the same cases' dollars, low to high (Dalton's review 11-11), and the middle case's beside its share:
  // step 4's own strings, unsigned beside "lose".
  wbDollars: '{low} to {high} a year, in {fy} dollars',
  // Under the range's axis: how it is drawn.
  wbScale: "Square-root scale, the same on every hospital's page",
  wbLow: 'Low case {share}',
  wbMiddle: 'Middle case {share}',
  wbMiddleLost: 'Middle case {share} · {lost}',
  wbHigh: 'High case {share}',
  wbHow: { text: "The three cases follow the Urban Institute's three state mitigation scenarios for the drop in each state's Medicaid expansion enrollment, applied to this hospital's FY{fy} Medicare cost report.", claim: ['WR-05', 'WR-18'] },
  wbLink: 'This hospital on the work-requirement page',

  // The TEAM section (team.js), the Medicaid band's twin: a scenario of a payment model's reconciliation, never a penalty,
  // never part of the net. Its heading; the status line (its start, mandatory or voluntary, and its place as CMS's list
  // names it: "area" only for a mandatory participant, whose area CMS selected), the track it would be in, the note and
  // the list's date (the kicker says "a scenario" only over one). For a participant with public episodes: the label (the scenario tag follows), the range (printed as
  // the calculator prints its own), the line under it, the ruler's words, the hatched walls' note, where the numbers come from and the link into the calculator. One with none: a
  // sentence and the link. One that left: the stamp and its end date, no dollars.
  tmKicker: 'Surgical Episodes (a scenario)',
  tmKickerPlain: 'Surgical Episodes',
  tmHeading: { text: "TEAM, Medicare's surgical episode model", claim: ['HUB-11', 'HUB-25'] },
  tmSince: { text: 'In TEAM since {date} · {kind} · {place}', claim: 'TEAM-09' },
  tmFrom: { text: 'In TEAM from {date} · {kind} · {place}', claim: 'TEAM-09' },
  tmArea: { text: '{name} area', claim: 'HUB-11' },
  tmMandatory: 'mandatory',
  tmVoluntary: { text: 'voluntary', claim: 'TEAM-06' },
  tmTrack: { text: 'From {date}, CMS puts it in Track {n} unless it asks for another track, qualifies for it and CMS approves.', claim: ['TEAM-24', 'TEAM-25', 'TEAM-26'] },
  tmNote: 'A scenario, not a payment, so it is never added to the Medicare net above.',
  tmNoteAlone: 'A scenario, not a payment.',
  tmAsOf: { text: "CMS's TEAM list as of {date}.", claim: 'TEAM-09' },
  tmLabel: 'If its {year} episode spending lands in a {band} band around target',
  tmTag: 'SCENARIO · PUBLIC DATA',
  tmRange: '{lo} to {hi}',
  tmDollars: { text: 'a year, Track {n} · about {episodes} Medicare episodes a year · target amount {target}, in standardized dollars', claim: 'TEAM-59' },
  tmStopGain: 'stop-gain {amount}',
  tmStopLoss: 'stop-loss {amount}',
  tmNoLoss: 'no repayment',
  tmTip: '{lo} to {hi}: spending in a {band} band around target',
  tmWallGain: { text: "Track {n}'s stop-gain: {amount}", claim: 'TEAM-14' },
  tmWallLoss: { text: "Track {n}'s stop-loss: {amount}", claim: 'TEAM-14' },
  tmHatched: { text: "Hatched: past Track {n}'s limits, {loss} and {gain}", claim: 'TEAM-14' },
  tmHow: {
    text: "Episodes: its Medicare inpatient discharges in {year} for each episode type, an approximation (the public file hides counts under {min}, has no outpatient cases and includes some stays TEAM doesn't count, such as those of patients who died in the hospital). Prices: CMS's preliminary target prices for {py} in its region.",
    claim: ['TEAM-57', 'TEAM-52', 'TEAM-79', 'TEAM-85'],
  },
  tmLink: 'This hospital in the TEAM calculator',
  tmNone: 'No public episode counts for this hospital: enter its own in the calculator and the scenario follows.',
  tmEndedStamp: 'Left TEAM',
  tmEnded: { text: "CMS's list gives {date} as the end of its participation, so this site has no scenario for it.", claim: 'TEAM-09' },
});
