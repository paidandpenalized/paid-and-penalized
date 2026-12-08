// The hospitals asset: every hospital with a result, as compact rows the build writes once (a hashed file) and the page's
// script fetches on first use (the search boxes, the worksheet's box, the peers redraw and the every-hospital table).
// encodeHospitals and decodeHospital are the two ends, so the browser rebuilds exactly the hospital objects the build drew
// the page from ({ ccn, name, city, state, beds, teach, kind, inHacrp, inHvbp, maryland, m: { [measure]: entry } }).
import { MEASURE_IDS } from './constants.js';
import { reasonText } from './words.js';

const CALLS = ['better', 'same', 'worse'];
export const ASSET_VERSION = 1;

// A measure entry as a row: [obs, pred, sir, lo, hi, exposure, call index or null, footnote codes]; null for no entry.
const encodeEntry = (r) => (r ? [r.obs, r.pred, r.sir, r.lo, r.hi, r.exp, r.call === null ? null : CALLS.indexOf(r.call), r.fn] : null);
const decodeEntry = (e) => (e ? { obs: e[0], pred: e[1], sir: e[2], lo: e[3], hi: e[4], exp: e[5], call: e[6] === null ? null : CALLS[e[6]], fn: e[7], reasonText: e[2] === null ? reasonText(e[7], e[1]) : null } : null);

export const encodeHospitals = (hospitals) => ({
  v: ASSET_VERSION,
  rows: hospitals.map((h) => [h.ccn, h.name, h.city, h.state, h.beds, h.teach, h.kind, (h.inHacrp ? 1 : 0) + (h.inHvbp ? 2 : 0) + (h.maryland ? 4 : 0), MEASURE_IDS.map((id) => encodeEntry(h.m[id]))]),
});

export const decodeHospital = ([ccn, name, city, state, beds, teach, kind, flags, m]) => ({
  ccn, name, city, state, beds, teach, kind,
  inHacrp: Boolean(flags & 1), inHvbp: Boolean(flags & 2), maryland: Boolean(flags & 4),
  m: Object.fromEntries(MEASURE_IDS.map((id, i) => [id, decodeEntry(m[i])])),
});

export const decodeHospitals = (asset) => {
  if (asset?.v !== ASSET_VERSION || !Array.isArray(asset.rows)) throw new TypeError('hospitals asset: unexpected shape');
  return asset.rows.map(decodeHospital);
};

// A measure entry as view.js builds it from the emitted file, with CMS's reason in words when it has no ratio.
export const withReason = (r) => (r ? { ...r, reasonText: r.sir === null ? reasonText(r.fn, r.pred) : null } : null);
