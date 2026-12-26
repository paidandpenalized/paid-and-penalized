// The hospitals whose ownership this site corrects, as the Methods pages' sentence (web/copy.js ownershipNote) names them, and
// the year of the sale. The corrections themselves, with their sources, are the hospital master's
// (engine/py/pp_engine/master.py OWNERSHIP_OVERRIDES); web/test/ownership.test.js holds the two together.
export const OWNERSHIP_EXCEPTIONS = Object.freeze({
  year: '2019',
  hospitals: Object.freeze([
    { ccn: '340002', name: 'Memorial Mission Hospital in Asheville' },
    { ccn: '340087', name: 'McDowell Hospital in Marion' },
    { ccn: '341316', name: 'Highlands-Cashiers Hospital in Highlands' },
    { ccn: '341319', name: 'Transylvania Regional Hospital in Brevard' },
    { ccn: '341326', name: 'Angel Medical Center in Franklin' },
    { ccn: '341329', name: 'Blue Ridge Regional Hospital in Spruce Pine' },
  ]),
});

const named = OWNERSHIP_EXCEPTIONS.hospitals.map((h) => `${h.name} (${h.ccn})`);
// What fills the sentence.
export const OWNERSHIP_NOTE = Object.freeze({
  year: OWNERSHIP_EXCEPTIONS.year,
  hospitals: `${named.slice(0, -1).join(', ')} and ${named.at(-1)}`,
});
