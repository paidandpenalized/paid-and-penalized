// The words of the placeholder pages (hub/coming.js): one at the folder of each program with no page here, and the
// physician-advisor page. They say what is so (the page is not built; the program is under construction or under
// consideration) and promise no page and no date. No digit characters: numbers arrive through {placeholders}. The
// buttons' first word is the family's (web/copy.js allPrograms).
import { typesetCopy } from '../../web/render/components.js';

// Typeset once (straight apostrophes and quotes to curly), as every page shows them.
export const COPY = typesetCopy({
  // A program's kicker: "<abbreviation> · <its group, the header's tab label> · <status>". The status: a program on its
  // way (web/site.js underConstruction: the dollar estimates include it, or it is the one built next) has its page under
  // construction, as the header's map, the footer and the directory say; the rest are under consideration.
  statusBuilding: 'Under construction',
  statusConsidered: 'Under consideration',

  // The second button, to the live programs on the front page.
  livePrograms: 'The live programs',

  // The status card: its title bar ("<abbreviation> · Page status", with the fiscal year at its right when the card
  // shows a figure), the hatched band (its own words for a page under construction), then two fields, under the stamp
  // (its own word too). Figures: HVBP's estimate from the dollar file
  // ({amount} money, {fy} the year), and for the rest none.
  cardTitle: '{ab} · Page status',
  band: "This program's page isn't built yet.",
  bandBuilding: "This program's page is under construction.",
  programLabel: 'Program',
  figuresLabel: 'Figures',
  figuresMoved: '{amount} moved between hospitals, estimated FY{fy}',
  figuresNone: 'Not estimated here',
  stamp: 'Not built',
  stampBuilding: 'Under construction',

  // The request under the card; {feedback} is the link to the feedback form (hub/copy.js feedbackForm).
  ask: 'Want this one? Say so on the {feedback}.',

  // The physician-advisor page (the bar's "For Physician Advisors", which is its h1): its kicker, its dek (what the
  // section is for, with no date), the status card (its title bar, band, one field) under the "Not built" stamp, and the
  // request under it ({feedback}, as above).
  advisorsKicker: 'Physician advisors · Not built',
  advisorsDek: 'A planned directory of resources for physician advisors: short explainers that link to the right pages on this site and out to lasting sources elsewhere, such as professional organizations, recurring series, free tools and primary-source hubs.',
  advisorsCardTitle: 'Page status',
  advisorsBand: "This page isn't built yet.",
  advisorsSectionLabel: 'Section',
  advisorsSection: 'Resources for physician advisors',
  advisorsAsk: 'Know a source that belongs here? Say so on the {feedback}.',
});
