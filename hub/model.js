// The hub's facts, computed from the dollar estimates joined to the hospital master and the Readmissions site's emitted
// file. Pure: data in, facts out (hub/data.js reads the files). Every figure on the home page, the shell and
// the hospital pages comes from here, so one place defines each count and each total.
import { builtOn } from '../engine/js/dates.js';
import { checkNetBands, netRangeOf } from '../engine/js/dollars/ranges.js';
import { SHOWN_STATUSES } from '../engine/js/dollars/status.js';
import { netShare, pctOf } from '../engine/js/dollars/whatif.js';
import { bedBand, median } from '../engine/js/peers.js';

// The example hospital a page that opens on one uses, never another default. Chosen once by the rule in exampleRule
// (100 to 299 beds, not a teaching hospital, moved by both Readmissions and value-based purchasing, FY2026 net share
// nearest the median of all hospitals' shares), then fixed here so a data refresh never changes what a link or a page
// default opens. The model test says when the rule would pick another hospital today; re-choose then, and check the
// new one with the owner before changing this.
export const EXAMPLE_CCN = '360174';

// An estimated row's dollars and factors, as the dollar file has them, with the hospital's net as a share of its pay and
// each program's dollars as a percent of it (pct), the same shape the browser decodes (web/client/hub-asset.js).
function estimate(row) {
  const { base, total, hrrp, hvbp, hac, net, after, atStake, hrrpFactor, vbpFactor, cut, hrrpListed, vbpListed } = row;
  const hacListed = row.hacListed !== false; // the dollar file marks only a row the HACRP file doesn't list
  return { base, total, hrrp, hvbp, hac, net, after, atStake, hrrpFactor, vbpFactor, cut, hrrpListed, vbpListed, hacListed, share: netShare(net, total), pct: pctOf(row) };
}

// The master's record for a CCN that has one in another file (from: what it has there, as the error names it; a row in
// the dollar file by default). The inputs must agree before a page is built (checkHubInputs, hub/data.js), and
// hubHospitals meets the same gap if it is called with others: both stop here, with one message.
export function masterRecord(master, ccn, from = 'a dollar row') {
  const record = master.get(ccn);
  if (!record) throw new RangeError(`hub: CCN ${ccn} has ${from} but no hospital master record`);
  return record;
}

// Every hospital in the dollar file, in its order, joined to its master record, to whether the Readmissions site has
// a page for it and to whether the HACRP pages count it (`decided`, from loadHub's Set: hub/data.js). `est` holds the dollars of a
// hospital with an estimate and is null for the rest (Maryland's all-payer model, and hospitals with no inputs to
// estimate from); `cut` is CMS's HAC decision (Yes) for every one of them; `inHacrp` is false for a row the HACRP file
// doesn't list (the Readmissions or value-based purchasing file does), which has no HACRP page and is never cut. A missing bed count, teaching status or location stays null, and a null bed count has no size band.
// netRange: an estimated hospital's likely range of its net, [low, high] dollars (engine/js/dollars/ranges.js netRangeOf:
// the band of the one program that makes the net, else the back-test's net band, as the HACRP pages give it), null for a
// net of $0 and for one without an estimate. A dollar file with an estimate but without every band a range can take stops
// the build, naming the band.
export function hubHospitals({ dollars, master, hrrp, decided }) {
  if (!(decided instanceof Set)) throw new TypeError('hub: hubHospitals needs the Set of decided CCNs (loadHub().decided)');
  if (dollars.hospitals.some((row) => row.status === 'estimated')) checkNetBands(dollars.bands, 'hub');
  return dollars.hospitals.map((row) => {
    const m = masterRecord(master, row.ccn);
    if (!SHOWN_STATUSES.includes(row.status)) throw new RangeError(`hub: ${row.ccn} has the dollar status "${row.status}", which no page has words for`);
    const beds = m.beds ?? null;
    return {
      ccn: row.ccn, name: m.name, city: m.city, state: m.state, beds, teach: m.teach ?? null,
      lat: m.lat ?? null, lon: m.lon ?? null, status: row.status, inHrrp: hrrp.hospitals.has(row.ccn),
      cut: row.cut, decided: decided.has(row.ccn), inHacrp: row.hacListed !== false, est: row.status === 'estimated' ? estimate(row) : null,
      netRange: row.status === 'estimated' ? netRangeOf(dollars.bands, row) : null,
    };
  });
}

// The highest value-based purchasing payment factor of any hospital the program lists (hospitals: hubHospitals', or the
// browser asset's rows; a row without an estimate counts for nothing), or null when it lists none. The story's facts and
// the hospital page's what-if (the top of its value-based purchasing range) both read it.
export function vbpMaxOf(hospitals) {
  let max = null;
  for (const { est } of hospitals) if (est?.vbpListed && (max === null || est.vbpFactor > max)) max = est.vbpFactor;
  return max;
}

// The story's facts, over the hospitals with an estimate (`n`). Dollars are whole dollars, negative when money is taken.
//   pay       estimated Medicare inpatient pay, all of them added
//   net       the three programs' dollars added; notPaid is its opposite (what hospitals are not paid)
//   vbpBonus  the value-based purchasing bonuses (the positive HVBP dollars); gross = notPaid + vbpBonus is all the
//             money the programs move, and share = gross / pay
//   hrrp*     Readmissions: hospitals with a cut (hrrpCut), in the program at $0 (hrrpZero) and not in it (hrrpOut: a
//             hospital the program does not list is never counted at $0), and the dollars (hrrpSum)
//   hac*      hospital-acquired conditions: hospitals with a cut (hacCut), those cut by it alone (hacOnly: no Readmissions
//             cut), and the dollars (hacSum)
//   vbp*      value-based purchasing: hospitals with a bonus, a cut, in the program at $0 (vbpZero) and not in it
//             (vbpOut), the net dollars (vbpNet), and the highest payment factor of a hospital in the program (vbpMax:
//             vbpMaxOf)
//   net*      hospitals whose three programs add to a cut, a bonus or $0
export function storyFacts(hospitals) {
  const est = hospitals.filter((h) => h.est).map((h) => h.est);
  if (!est.length) throw new RangeError('hub: no hospital has an estimate');
  const sum = (key) => est.reduce((total, e) => total + e[key], 0);
  const count = (test) => est.filter(test).length;
  const pay = sum('total');
  const net = sum('net');
  const notPaid = -net;
  const vbpBonus = est.reduce((total, e) => total + Math.max(e.hvbp, 0), 0);
  const gross = notPaid + vbpBonus;
  return {
    n: est.length, pay, net, notPaid, vbpBonus, gross, share: gross / pay,
    hrrpCut: count((e) => e.hrrp < 0), hrrpZero: count((e) => e.hrrpListed && e.hrrp === 0), hrrpOut: count((e) => !e.hrrpListed),
    hrrpSum: sum('hrrp'),
    hacCut: count((e) => e.hac < 0), hacOnly: count((e) => e.hrrp === 0 && e.hac < 0), hacSum: sum('hac'),
    vbpBonusN: count((e) => e.hvbp > 0), vbpCutN: count((e) => e.hvbp < 0), vbpZero: count((e) => e.vbpListed && e.hvbp === 0),
    vbpOut: count((e) => !e.vbpListed), vbpNet: sum('hvbp'),
    netCut: count((e) => e.net < 0), netBonus: count((e) => e.net > 0), netZero: count((e) => e.net === 0),
    vbpMax: vbpMaxOf(hospitals),
  };
}

// The hospital-acquired conditions program's counts over every hub hospital (every hospital in that program's file, and
// the few only the Readmissions or value-based purchasing file lists: hacUnlisted, with and without an estimate), as the
// pages that state them count: CMS's cut (yes); the decided hospitals (scored, with a Yes or No: the HACRP pages'
// population), those it cut (decidedYes, the HACRP pages' count) and those of them with an estimate here (priced); the
// hospitals with an estimate (est) and the decided ones among them (headline, whose dollars the HACRP pages add up);
// those with an estimate CMS cut without a score (unscoredCut, on the front page's chart but not the HACRP pages'
// counts); Maryland's and those with no inputs.
export function hacCounts(hospitals) {
  const c = { yes: 0, decidedYes: 0, priced: 0, decided: 0, est: 0, headline: 0, unscoredCut: 0, maryland: 0, noInputs: 0, hacUnlisted: 0, hacUnlistedEst: 0 };
  for (const h of hospitals) {
    if (h.cut) c.yes += 1;
    if (h.decided && h.cut) c.decidedYes += 1;
    if (h.decided && h.cut && h.est) c.priced += 1;
    if (h.decided) c.decided += 1;
    if (h.est) c.est += 1;
    if (h.decided && h.est) c.headline += 1;
    if (!h.decided && h.cut && h.est) c.unscoredCut += 1;
    if (h.status === 'maryland') c.maryland += 1;
    if (h.status === 'no-inputs' && h.inHacrp !== false) c.noInputs += 1;
    if (h.inHacrp === false) c.hacUnlisted += 1;
    if (h.inHacrp === false && h.est) c.hacUnlistedEst += 1;
  }
  return c;
}

// The Readmissions counts the family Methods page sets side by side (hub/pages.js methods): CMS's file for the dollar
// estimates' year (`file`: hospitals listed and cut, from the Readmissions history's national row), the hospitals here with an
// estimate that file lists (`est`, and `estCut` with a cut), and CMS's newer file the Readmissions pages show (`newer`, null
// when the pages show the estimates' own year). national: loadHub().hrrp.national; hrrpFy: the Readmissions pages' year. A
// year the history doesn't hold stops the build.
export function hrrpCounts(hospitals, { fy, hrrpFy, national }) {
  const row = (year) => {
    const r = national.find((x) => x.fy === year);
    if (!r) throw new RangeError(`hub: the Readmissions history has no FY${year} row for the Methods page's counts`);
    return { n: r.n, cut: r.nPen };
  };
  const listed = hospitals.filter((h) => h.est?.hrrpListed);
  return {
    file: row(fy),
    est: listed.length,
    estCut: listed.filter((h) => h.est.hrrp < 0).length,
    newer: hrrpFy === fy ? null : row(hrrpFy),
  };
}

// Whether a state's line on the map (stateTotals) counts the hospital: every Maryland hospital (its line says how many
// the all-payer model pays), and elsewhere each with an estimate. The family search's state entries count the same way,
// so the number under a state in the search is the one its line on the map then says.
export const countedOnMap = (h) => h.state === 'MD' || Boolean(h.est);

// Each state's totals over its hospitals with an estimate, by postal code in order: `n` hospitals, their pay (`total`),
// their `net` dollars, `share` = net / total, and `cutN` the hospitals whose net is a cut. Maryland (all-payer model,
// no estimates) is `{ state: 'MD', notInPrograms: true, n }` with the count of its hospitals. A hospital that cannot be
// filed stops the build: a Maryland-status one outside Maryland, one in Maryland with an estimate, or an estimated one
// with no state.
export function stateTotals(hospitals) {
  const states = new Map();
  let maryland = 0;
  for (const h of hospitals) {
    if (h.status === 'maryland' && h.state !== 'MD') throw new RangeError(`hub: ${h.ccn} has the Maryland status but is in ${h.state ? `"${h.state}"` : 'no state'}`);
    if (h.est && !h.state) throw new RangeError(`hub: ${h.ccn} has an estimate but no state`);
    if (h.state === 'MD' && h.est) throw new RangeError(`hub: ${h.ccn} is in Maryland (not in these programs) but has an estimate`);
    if (!countedOnMap(h)) continue;
    if (h.state === 'MD') {
      maryland += 1;
    } else {
      const s = states.get(h.state) ?? { state: h.state, n: 0, total: 0, net: 0, cutN: 0 };
      s.n += 1;
      s.total += h.est.total;
      s.net += h.est.net;
      if (h.est.net < 0) s.cutN += 1;
      states.set(h.state, s);
    }
  }
  const out = new Map([...states.values()].map(({ state, n, total, net, cutN }) => [state, { state, n, total, net, share: netShare(net, total), cutN }]));
  if (maryland) out.set('MD', { state: 'MD', notInPrograms: true, n: maryland });
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

// The CCN the example rule picks from these hospitals, or null when none qualifies. Among hospitals with an estimate that
// have 100 to 299 beds (the second size band), are not teaching hospitals, and have dollars from both Readmissions and
// value-based purchasing, the one whose net share is nearest the median share of all hospitals with an estimate; the
// lower CCN on a tie. Used by the test that guards EXAMPLE_CCN, not by any page.
export function exampleRule(hospitals) {
  const withEstimate = hospitals.filter((h) => h.est);
  if (!withEstimate.length) return null;
  const target = median(withEstimate.map((h) => h.est.share));
  const picks = withEstimate
    .filter((h) => bedBand(h.beds) === 1 && h.teach === 'none' && h.est.hrrp !== 0 && h.est.hvbp !== 0)
    .map((h) => ({ ccn: h.ccn, away: Math.abs(h.est.share - target) }))
    .sort((a, b) => a.away - b.away || (a.ccn < b.ccn ? -1 : 1));
  return picks.length ? picks[0].ccn : null;
}

// What the shell shows on every page, as numbers (the shell formats them): the fiscal year, how many hospitals have an
// estimate, the day the estimates were built (YYYY-MM-DD, from `builtAt`), and each program's figure for the tabs and
// the footer: Readmissions' and hospital-acquired conditions' dollars and cut hospitals, the value-based purchasing
// bonuses moved and the program's net, the work-requirement scenario's range (medicaid: loadHub's), and a count of
// hospitals for the two programs live here with no dollar figure: those on CMS's TEAM list (team: loadHub's; a payment
// model, never in the family's dollar estimates) and those with an infection result (sir: loadHub's; measures, not a
// payment). A count is { count, rest, sub, values }: rest, the footer's copy key (web/copy.js) for what the count is, said
// after it; sub, the home page's card's line under it (hub/home/copy.js); values, the words both fill in.
export function shellFacts({ facts, builtAt, fy, medicaid, team, sir }) {
  const changed = builtOn(builtAt);
  if (!changed) throw new RangeError(`hub: built_at is not a UTC timestamp in whole seconds: ${JSON.stringify(builtAt)}`);
  return {
    fy,
    hospitals: facts.n,
    changed,
    programs: {
      hrrp: { dollars: facts.hrrpSum, cutN: facts.hrrpCut },
      hacrp: { dollars: facts.hacSum, cutN: facts.hacCut },
      hvbp: { moved: facts.vbpBonus, net: facts.vbpNet },
      // The infection results: how many hospitals have a ratio on at least one measure, in the file's calendar year.
      infections: { count: sir.national.hospitals, rest: 'footSirRest', sub: 'dirMeasuresSub', values: { cy: String(sir.meta.cy) } },
      team: { count: team.listed, rest: 'footTeamRest', sub: 'dirModelSub', values: {} },
      // A scenario, not an estimate of the year's pay: the national Medicaid revenue lost in each case, in the base
      // year's dollars (loadHub's medicaid).
      'work-requirement': { scenario: { year: medicaid.fy, lost: { low: medicaid.national.low.lost, middle: medicaid.national.middle.lost, high: medicaid.national.high.lost } } },
    },
  };
}
