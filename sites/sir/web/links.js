// Where the infections site's pages and files live. No dependencies beyond the family's settings, so the browser's scripts
// can build a link with it.
import { hospitalPathOf, programById } from '../../../web/site.js';

export const PROGRAM_PATH = programById('infections').path;
export const METHODS_PATH = `${PROGRAM_PATH}methods/`;
// The HACRP site, which keeps the 2015-baseline history (CY2017 to CY2024) and the score's full arithmetic.
export const HACRP_PATH = programById('hacrp').path;
// A hospital's page across the programs, at its infections section.
export const SECTION_ID = 'infections';
export const hospitalHref = (ccn) => `${hospitalPathOf('hub', ccn)}#${SECTION_ID}`;
