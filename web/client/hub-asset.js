// The hub's hospitals in the browser: fetch the build's hub asset (hub/asset.js writes it) and decode its rows into one
// object per hospital. Pure apart from loadHubAsset's fetch. Shared (the shell, the home story and the hospital pages
// read it), so it lives here, not under hub/.
import { derivedDollars, netShare, pctOf } from '../../engine/js/dollars/whatif.js';
import { once } from './once.js';

// The columns of a row, in the order the build writes them. The decoder reads by name through the asset's own `cols`, so
// it needs only that every one of these is there.
export const HUB_COLS = Object.freeze(['ccn', 'name', 'city', 'state', 'status', 'beds', 'teach', 'x', 'y', 'base', 'total',
  'hrrp', 'hvbp', 'hac', 'net', 'hrrpF', 'vbpF', 'cut', 'hrrpL', 'vbpL', 'inHrrp', 'decided', 'inHacrp']);

// The one-letter code the asset holds for each status, and the words it decodes to. The build's encoder (hub/asset.js)
// reads the same map; a test holds its keys to the statuses the pages have words for.
export const STATUS_CODES = Object.freeze({ estimated: 'e', maryland: 'm', 'no-inputs': 'n' });
const STATUS = new Map(Object.entries(STATUS_CODES).map(([word, code]) => [code, word]));
const DOLLAR_COLS = ['base', 'total', 'hrrp', 'hvbp', 'hac', 'net'];
const NUMBER_COLS = [...DOLLAR_COLS, 'hrrpF', 'vbpF'];

// A flag column's value, which the build writes as exactly 0 or 1: anything else (null, NaN, a string) means the asset
// is not what the build wrote, and reading it as false would hide that.
function flag(ccn, name, value) {
  if (value !== 0 && value !== 1) throw new RangeError(`hub asset: ${ccn} has ${name} ${JSON.stringify(value) ?? 'undefined'}, not 0 or 1`);
  return value === 1;
}

// An estimated row's figures, as hubHospitals' `est` has them. The asset leaves out `after` and `atStake`, which follow
// from the rest (the build checks they do): the pay after Readmissions and value-based purchasing, and 1% of it. `pct`
// is each program's dollars as a percent of the hospital's estimated pay (pctOf).
function decodeEstimate(ccn, v, hacListed) {
  for (const c of NUMBER_COLS) if (!Number.isFinite(v(c))) throw new RangeError(`hub asset: ${ccn} has no ${c}`);
  const [base, total, hrrp, hvbp, hac, net] = DOLLAR_COLS.map(v);
  return {
    base, total, hrrp, hvbp, hac, net, ...derivedDollars({ total, hrrp, hvbp }),
    hrrpFactor: v('hrrpF'), vbpFactor: v('vbpF'), cut: flag(ccn, 'cut', v('cut')), hrrpListed: flag(ccn, 'hrrpL', v('hrrpL')), vbpListed: flag(ccn, 'vbpL', v('vbpL')),
    hacListed,
    share: netShare(net, total),
    pct: pctOf({ total, hrrp, hac, hvbp, net }),
  };
}

// A bed count as the build writes it: a whole number, or null for none.
function bedsOf(ccn, value) {
  if (value !== null && !(Number.isInteger(value) && value >= 0)) throw new RangeError(`hub asset: ${ccn} has beds ${JSON.stringify(value) ?? 'undefined'}`);
  return value;
}

// The asset as `{ fy, mapW, mapH, hospitals, byCcn }`: hospitals in the asset's order, each `{ ccn, name, city, state,
// status, beds, teach, x, y, inHrrp, cut, decided, inHacrp, est }` (status in words; cut CMS's HAC decision; inHacrp
// whether the HACRP file lists it (an estimate's hacListed too); decided whether CMS
// scored it and decided Yes or No, the HACRP pages' population; beds the bed count, whose size band engine/js/peers.js
// bedBand works out, or null; x and y a place on the map at mapW wide, or null; est null unless the status is
// 'estimated'), and byCcn a Map. Throws on an asset it cannot read rather than guess.
export function decodeRows(asset) {
  if (!asset || !Array.isArray(asset.cols) || !Array.isArray(asset.rows)) throw new TypeError('hub asset: expected { cols, rows }');
  const { fy, mapW, mapH, cols, rows } = asset;
  const at = new Map(cols.map((c, i) => [c, i]));
  for (const c of HUB_COLS) if (!at.has(c)) throw new RangeError(`hub asset: no "${c}" column`);
  const hospitals = rows.map((row) => {
    if (!Array.isArray(row) || row.length !== cols.length) throw new RangeError(`hub asset: a row has ${row?.length} values, not ${cols.length}`);
    const v = (c) => row[at.get(c)];
    const status = STATUS.get(v('status'));
    if (!status) throw new RangeError(`hub asset: ${v('ccn')} has the status "${v('status')}"`);
    const beds = bedsOf(v('ccn'), v('beds'));
    const inHacrp = flag(v('ccn'), 'inHacrp', v('inHacrp'));
    return {
      ccn: v('ccn'), name: v('name'), city: v('city'), state: v('state'), status, beds, teach: v('teach'),
      x: v('x'), y: v('y'), inHrrp: flag(v('ccn'), 'inHrrp', v('inHrrp')), cut: flag(v('ccn'), 'cut', v('cut')), decided: flag(v('ccn'), 'decided', v('decided')),
      inHacrp, est: status === 'estimated' ? decodeEstimate(v('ccn'), v, inHacrp) : null,
    };
  });
  return { fy, mapW, mapH, hospitals, byCcn: new Map(hospitals.map((h) => [h.ccn, h])) };
}

// Each url is fetched and decoded once per page, however many scripts ask; a failed load is forgotten so a retry fetches
// again. Rejects with an Error naming the HTTP status; the caller shows its one quiet "couldn't load" line.
const loaders = new Map();
export function loadHubAsset(url) {
  if (!loaders.has(url)) {
    loaders.set(url, once(() => fetch(url).then((res) => {
      if (!res.ok) throw new Error(`hub asset: ${url} answered ${res.status}`);
      return res.json();
    }).then(decodeRows)));
  }
  return loaders.get(url)();
}
