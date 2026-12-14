// The header's group tabs, program map and the bar's extras, in words. Only the page build reads them (render/shell.js),
// so they sit apart from web/copy.js, whose whole COPY object every script that imports render/components.js carries
// (the hospital page's among them, against its owner-fixed size budget). Plain strings, no digit characters.

export const COPY = Object.freeze({
  // The program map the group tabs open (the phone's Menu opens the same list): its name, and the tag on a program whose
  // page is under construction.
  programMap: 'Program map',
  underConstruction: 'Under construction',
  // The one line under each shown program's name in the map, after its abbreviation (or, for a scenario whose name holds
  // its abbreviation, the word scenario): what the program does, in plain words that stay true from year to year (no
  // percent, count, date or dollar). Keyed "gloss." and the program's id (glossOf); every program the map shows has one
  // (web/test/render.test.js). Every page wears the map, the work requirement's too, whose neutral verbs leave out "cut",
  // "take" and "remove" in any sense (sites/work-requirement/test/methods.test.js): the penalties lower pay here.
  scenario: 'Scenario',
  'gloss.hrrp': 'lowers pay for too many readmissions',
  'gloss.hacrp': 'lowers pay where infections and harm run highest',
  'gloss.hvbp': 'holds back pay, returns it by quality score',
  'gloss.infections': 'infections against the number predicted',
  'gloss.wage-index': 'raises or lowers pay to match local wages',
  'gloss.team': 'a spending target for certain surgeries',
  'gloss.work-requirement': 'what hospitals could lose if adults lose Medicaid',
  // The bar's extras (on a phone, the map's last part): the page for physician advisors, and the Tools button with the
  // heading over the standalone sites it lists. menu: the phone's button that opens the map.
  forPhysicianAdvisors: 'For Physician Advisors',
  tools: 'Tools',
  standaloneSites: 'Standalone sites',
  menu: 'Menu',
  // The "you are here" line at the head of a program's section row ("PENALTIES & BONUSES › Readmissions"): what a
  // screen reader hears between the group and the program, where the eye has the arrow ("Penalties & Bonuses:
  // Readmissions").
  hereSep: ':',
});

// The line under a program's name in the map (COPY's "gloss." key for its id), or undefined for a program with none.
export const glossOf = (id) => COPY[`gloss.${id}`];
