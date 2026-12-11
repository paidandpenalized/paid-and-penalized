// The header's group tabs, program map and the bar's extras, in words. Only the page build reads them (render/shell.js),
// so they sit apart from web/copy.js, whose whole COPY object every script that imports render/components.js carries
// (the hospital page's among them, against its owner-fixed size budget). Plain strings, no digit characters.
import { NAV_GROUPS } from './site.js';

export const COPY = Object.freeze({
  // The four group tabs (web/site.js NAV_GROUPS holds the words, so the shell's script can drop them): navGroupPenalties
  // and so on, here so the copy guards read them.
  ...Object.fromEntries(NAV_GROUPS.map((g) => [`navGroup${g.id[0].toUpperCase()}${g.id.slice(1)}`, g.label])),
  // The program map the group tabs open (the phone's Menu opens the same list): its name, and the tag on a program whose
  // page is under construction.
  programMap: 'Program map',
  underConstruction: 'Under construction',
  // The bar's extras (on a phone, the map's last part): the page for physician advisors, and the Tools button with the
  // heading over the standalone sites it lists. menu: the phone's button that opens the map.
  forPhysicianAdvisors: 'For Physician Advisors',
  tools: 'Tools',
  standaloneSites: 'Standalone sites',
  menu: 'Menu',
});
