import { test } from 'node:test';
import assert from 'node:assert/strict';
import { median, peerKey } from '../../engine/js/peers.js';
import { netShare, programDollars } from '../../engine/js/dollars/whatif.js';
import { LISTED_PROGRAMS } from '../../web/site.js';
import { checkHubInputs, loadHub } from '../data.js';
import { EXAMPLE_CCN, exampleRule, hacCounts, hrrpCounts, hubHospitals, shellFacts, stateTotals, storyFacts } from '../model.js';

const hub = loadHub();
const hospitals = hubHospitals(hub);
const estimated = hospitals.filter((h) => h.est);
const facts = storyFacts(hospitals);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

// A synthetic hospital: invented CCN, an estimated row unless `est: null`.
const fake = (ccn, state, est, extra = {}) => ({
  ccn, name: `Hospital ${ccn}`, city: 'Town', state, beds: 150, teach: 'none', lat: 40, lon: -90,
  status: est ? 'estimated' : 'no-inputs', inHrrp: true, cut: est?.cut ?? false, decided: true,
  est: est && {
    base: 0, total: 1000, hrrp: 0, hvbp: 0, hac: 0, net: 0, after: 1000, atStake: 10, hrrpFactor: 1, vbpFactor: 1,
    cut: false, hrrpListed: true, vbpListed: true, share: 0, ...est,
  },
  ...extra,
});

test('the hub lists every hospital of the dollar file, in its order, by status', () => {
  assert.equal(hospitals.length, 3063);
  assert.deepEqual(hospitals.map((h) => h.ccn), hub.dollars.hospitals.map((r) => r.ccn));
  const count = (status) => hospitals.filter((h) => h.status === status).length;
  assert.equal(count('estimated'), 2974);
  assert.equal(count('maryland'), 43);
  assert.equal(count('no-inputs'), hospitals.length - 2974 - 43);
  // The hospitals only the Readmissions or value-based purchasing file lists: not in the HACRP file, never cut by it.
  const unlisted = hospitals.filter((h) => !h.inHacrp);
  assert.deepEqual([unlisted.length, unlisted.filter((h) => h.est).length], [8, 3]);
  assert.deepEqual(unlisted.map((h) => h.inHacrp), hub.dollars.hospitals.filter((r) => r.hacListed === false).map(() => false));
  for (const h of unlisted) assert.ok(!h.cut && !h.decided && (h.est === null || h.est.hacListed === false), h.ccn);
  assert.deepEqual([count('estimated'), count('maryland'), count('no-inputs')],
    [hub.dollars.national.byStatus.estimated, hub.dollars.national.byStatus.maryland, hub.dollars.national.byStatus['no-inputs']]);
  for (const h of hospitals) assert.equal(h.est === null, h.status !== 'estimated', h.ccn);
});

test('a hub hospital joins the master record, the TDR file and the dollar row', () => {
  const rows = new Map(hub.dollars.hospitals.map((r) => [r.ccn, r]));
  for (const h of hospitals) {
    const m = hub.master.get(h.ccn);
    assert.deepEqual([h.name, h.city, h.state, h.beds, h.lat, h.lon, h.teach],
      [m.name, m.city, m.state, m.beds ?? null, m.lat ?? null, m.lon ?? null, m.teach ?? null]);
    assert.equal(h.inHrrp, hub.hrrp.hospitals.has(h.ccn));
    if (!h.est) continue;
    const row = rows.get(h.ccn);
    for (const key of ['base', 'total', 'hrrp', 'hvbp', 'hac', 'net', 'after', 'atStake', 'hrrpFactor', 'vbpFactor', 'cut', 'hrrpListed', 'vbpListed']) {
      assert.equal(h.est[key], row[key], `${h.ccn} ${key}`);
    }
    assert.equal(h.est.share, netShare(row.net, row.total));
    // The emitted net is what the shared what-if arithmetic reproduces.
    assert.equal(h.est.net, programDollars(row).net, h.ccn);
  }
  // The join is not all-or-nothing: some hospitals are in the TDR file and some are not.
  assert.ok(hospitals.some((h) => h.inHrrp) && hospitals.some((h) => !h.inHrrp));
});

test('a size group exactly when the hospital has beds, and a teaching key exactly when it has a teaching status', () => {
  for (const h of hospitals) {
    assert.equal(peerKey(h, 'teach') === null, h.teach === null, h.ccn);
    assert.equal(peerKey(h, 'size') === null, h.beds === null, h.ccn);
  }
  // The real file has hospitals without a teaching status, so the toggle's disabled case is exercised.
  assert.ok(hospitals.some((h) => h.teach === null));
});

test('hubHospitals stops on a status no page has words for', () => {
  const master = new Map([['990001', { ccn: '990001', name: 'Hospital 990001', city: 'Town', state: 'ZZ', beds: 10, teach: 'none', lat: 1, lon: 2 }]]);
  const hrrp = { hospitals: new Map() };
  const row = { ccn: '990001', status: 'parhm', cut: false, hrrpListed: false, vbpListed: false };
  const decided = new Set(['990001']);
  assert.throws(() => hubHospitals({ dollars: { hospitals: [row] }, master, hrrp, decided }), /status "parhm"/);
  const [h] = hubHospitals({ dollars: { hospitals: [{ ...row, status: 'maryland' }] }, master, hrrp, decided });
  assert.deepEqual([h.status, h.est, h.inHrrp, peerKey(h, 'size'), h.cut, h.decided], ['maryland', null, false, 'b0', false, true], 'decided as the Set says');
  // The decided CCNs are required: without them the hub could not count as the HACRP pages do.
  assert.throws(() => hubHospitals({ dollars: { hospitals: [{ ...row, status: 'maryland' }] }, master, hrrp }), /Set of decided CCNs/);
});

test('hubHospitals stops on a dollar CCN with no master record, in the hub RangeError checkHubInputs gives (never a TypeError)', () => {
  const master = new Map([['990001', { ccn: '990001', name: 'Hospital 990001', city: 'Town', state: 'ZZ', beds: 10, teach: 'none', lat: 1, lon: 2 }]]);
  const hrrp = { hospitals: new Map() };
  const rows = [{ ccn: '990001', status: 'maryland' }, { ccn: '990009', status: 'estimated' }];
  const error = (fn) => { try { fn(); } catch (e) { return e; } return null; };
  // The dollar file's own bands, so the gap is the only thing wrong with these inputs.
  const e = error(() => hubHospitals({ dollars: { hospitals: rows, bands: hub.dollars.bands }, master, hrrp, decided: new Set() }));
  assert.ok(e instanceof RangeError && /^hub: /.test(e.message) && e.message.includes('990009'), String(e));
  // One message from both places that can meet the gap.
  const masterFile = { programYears: { hacrp: 2026, hrrp: 2027 }, hospitals: [{ ccn: '990001' }] };
  assert.equal(error(() => checkHubInputs({ dollars: { fy: 2026, hospitals: rows }, masterFile, hrrpFy: 2027 }))?.message, e.message);
});

test('storyFacts adds up to the dollar file', () => {
  const { national } = hub.dollars;
  assert.equal(facts.n, estimated.length);
  assert.equal(facts.netCut + facts.netBonus + facts.netZero, facts.n);
  assert.equal(-sum(estimated.map((h) => h.est.net)), facts.notPaid);
  assert.equal(facts.notPaid, -national.net);
  assert.equal(facts.net, national.net);
  assert.equal(facts.pay, national.total);
  assert.equal(facts.hrrpSum, national.hrrp);
  assert.equal(facts.hacSum, national.hac);
  assert.equal(facts.vbpNet, national.hvbp);
  assert.equal(facts.hacCut, national.cut);
  assert.ok(facts.vbpBonus > 0);
  assert.equal(facts.gross, facts.notPaid + facts.vbpBonus);
  assert.equal(facts.share, facts.gross / facts.pay);
  assert.ok(facts.share > 0 && facts.share < 0.01, `share ${facts.share}`);
});

test('storyFacts counts each program\'s hospitals so they partition the estimated ones; one the program does not list is never $0 there', () => {
  assert.equal(facts.hrrpCut + facts.hrrpZero + facts.hrrpOut, facts.n);
  assert.equal(facts.vbpBonusN + facts.vbpCutN + facts.vbpZero + facts.vbpOut, facts.n);
  assert.equal(facts.hrrpZero, estimated.filter((h) => h.est.hrrpListed && h.est.hrrp === 0).length, 'at $0: in the program');
  assert.equal(facts.hrrpOut, estimated.filter((h) => !h.est.hrrpListed).length);
  assert.equal(facts.vbpOut, estimated.filter((h) => !h.est.vbpListed).length);
  assert.ok(facts.hrrpOut > 0 && facts.vbpOut > 0, 'some hospitals are in neither file');
  assert.ok(facts.hacOnly > 0 && facts.hacOnly <= facts.hacCut);
  assert.equal(facts.hacOnly, estimated.filter((h) => h.est.hrrp === 0 && h.est.hac < 0).length);
  const listed = estimated.filter((h) => h.est.vbpListed);
  assert.ok(listed.length < facts.n, 'some hospitals are not in HVBP');
  assert.equal(facts.vbpMax, Math.max(...listed.map((h) => h.est.vbpFactor)));
  assert.ok(facts.vbpMax > 1);
});

test('storyFacts on invented hospitals: a bonus, a cut, a HAC-only hospital, one outside HVBP, and rows with no estimate (one CMS cut, one cut without a score)', () => {
  const list = [
    fake('990001', 'ZZ', { total: 1000, hrrp: -30, hvbp: 20, hac: 0, net: -10, vbpFactor: 1.002 }),
    fake('990002', 'ZZ', { total: 3000, hrrp: 0, hvbp: -10, hac: -25, net: -35, cut: true, vbpFactor: 0.99 }),
    fake('990003', 'ZY', { total: 500, hrrp: -5, hvbp: 0, hac: 0, net: -5, vbpListed: false, vbpFactor: 1 }),
    fake('990004', 'ZY', { total: 500, hrrp: 0, hvbp: 15, hac: 0, net: 15, vbpFactor: 1.004 }),
    fake('990005', 'ZY', null, { cut: true }),
    fake('990007', 'ZY', { total: 1000, hac: -10, net: -10, cut: true }, { decided: false }),
  ];
  assert.deepEqual(storyFacts(list), {
    n: 5, pay: 6000, net: -45, notPaid: 45, vbpBonus: 35, gross: 80, share: 80 / 6000,
    hrrpCut: 2, hrrpZero: 3, hrrpOut: 0, hrrpSum: -35, hacCut: 2, hacOnly: 2, hacSum: -35,
    vbpBonusN: 2, vbpCutN: 1, vbpZero: 1, vbpOut: 1, vbpNet: 25, netCut: 4, netBonus: 1, netZero: 0, vbpMax: 1.004,
  });
  // As the HACRP pages count: CMS cut three, two of them decided (one with an estimate, one without).
  assert.deepEqual(hacCounts(list), { yes: 3, decidedYes: 2, priced: 1, decided: 5, est: 5, headline: 4, unscoredCut: 1, maryland: 0, noInputs: 1, hacUnlisted: 0, hacUnlistedEst: 0 });
  // No hospital in HVBP: no highest factor.
  assert.equal(storyFacts([fake('990006', 'ZZ', { vbpListed: false })]).vbpMax, null);
});

test('stateTotals: fifty jurisdictions with estimates, Maryland flagged, and the totals add up', () => {
  const states = stateTotals(hospitals);
  const flagged = [...states.values()].filter((s) => s.notInPrograms);
  assert.deepEqual(flagged.map((s) => s.state), ['MD']);
  assert.equal(states.size, 51);
  assert.equal(flagged[0].n, hospitals.filter((h) => h.state === 'MD').length);
  assert.deepEqual(Object.keys(flagged[0]).sort(), ['n', 'notInPrograms', 'state']);
  const rest = [...states.values()].filter((s) => !s.notInPrograms);
  assert.equal(rest.length, 50);
  assert.equal(sum(rest.map((s) => s.net)), facts.net);
  assert.equal(sum(rest.map((s) => s.total)), facts.pay);
  assert.equal(sum(rest.map((s) => s.n)), facts.n);
  for (const s of rest) {
    assert.equal(s.share, s.net / s.total, s.state);
    assert.ok(s.cutN >= 0 && s.cutN <= s.n, s.state);
    const mine = estimated.filter((h) => h.state === s.state);
    assert.deepEqual([s.n, s.cutN], [mine.length, mine.filter((h) => h.est.net < 0).length], s.state);
  }
  assert.deepEqual([...states.keys()], [...states.keys()].sort(), 'in postal-code order');
});

test('stateTotals on invented hospitals; a Maryland hospital with an estimate stops the build', () => {
  const list = [
    fake('990001', 'ZZ', { total: 1000, net: -20 }),
    fake('990002', 'ZZ', { total: 3000, net: 30 }),
    fake('990003', 'ZY', null),
    fake('990004', 'MD', null, { status: 'maryland' }),
    fake('990005', 'MD', null, { status: 'maryland' }),
  ];
  const states = stateTotals(list);
  assert.deepEqual([...states.keys()], ['MD', 'ZZ']);
  assert.deepEqual(states.get('ZZ'), { state: 'ZZ', n: 2, total: 4000, net: 10, share: 10 / 4000, cutN: 1 });
  assert.deepEqual(states.get('MD'), { state: 'MD', notInPrograms: true, n: 2 });
  assert.throws(() => stateTotals([fake('990006', 'MD', { net: -1 })]), RangeError);
});

test('stateTotals stops on a Maryland-status hospital outside Maryland, and on an estimated hospital with no state, rather than drop or misfile it', () => {
  const isHub = (e) => e instanceof RangeError && /^hub: /.test(e.message);
  assert.throws(() => stateTotals([fake('990001', 'ZZ', null, { status: 'maryland' })]), (e) => isHub(e) && e.message.includes('990001'));
  assert.throws(() => stateTotals([fake('990001', null, null, { status: 'maryland' })]), isHub);
  for (const state of [null, undefined, '']) {
    assert.throws(() => stateTotals([fake('990002', state, { total: 1000, net: -20 })]), (e) => isHub(e) && e.message.includes('990002'), `state ${JSON.stringify(state)}`);
  }
  // A hospital without an estimate may have no state: it has no row to file.
  assert.deepEqual([...stateTotals([fake('990003', null, null)]).keys()], []);
  // Postal codes sort whatever order the hospitals come in.
  const list = ['ZB', 'ZA', 'MD', 'ZC'].map((s, i) => (s === 'MD' ? fake(`99010${i}`, 'MD', null, { status: 'maryland' }) : fake(`99010${i}`, s, {})));
  assert.deepEqual([...stateTotals(list).keys()], ['MD', 'ZA', 'ZB', 'ZC']);
});

test('EXAMPLE_CCN is the hospital the rule picks, and meets the rule\'s conditions', () => {
  const h = hospitals.find((x) => x.ccn === EXAMPLE_CCN);
  assert.ok(h, 'in the dollar file');
  assert.equal(h.status, 'estimated');
  assert.ok(h.beds >= 100 && h.beds <= 299);
  assert.equal(h.teach, 'none');
  assert.ok(h.est.hrrpListed && h.est.vbpListed);
  assert.equal(exampleRule(hospitals), EXAMPLE_CCN,
    'the data moved: choose the example again by the rule in exampleRule, and check the new hospital with the owner before changing EXAMPLE_CCN');
});

test('exampleRule on invented hospitals: the share nearest the median among the qualifying ones, the lower CCN on a tie', () => {
  const at = (ccn, share, over = {}, extra = {}) => fake(ccn, 'ZZ', { net: share * 1000, share, hrrp: -1, hvbp: 1, ...over }, extra);
  const list = [
    at('990001', -0.004), at('990002', -0.0025), at('990003', -0.002), at('990004', -0.0031),
    at('990005', -0.0030, { hrrpListed: false, vbpListed: false, hrrp: 0 }), // not in the programs: out
    at('990006', -0.0030, {}, { teach: 'minor' }), // teaching: out
    at('990007', -0.0030, {}, { beds: 400 }), // too big: out
    at('990008', -0.0030, { hvbp: 0 }), // value-based dollars of $0: out
  ];
  // The median of the eight shares is -0.003 (the four that do not qualify sit on it); of the qualifying ones, -0.0031
  // (990004) is nearest, ahead of -0.0025, -0.002 and -0.004.
  assert.equal(median(list.map((h) => h.est.share)), -0.003);
  assert.equal(exampleRule(list), '990004');
  // The same distance from the median on either side: the lower CCN.
  assert.equal(exampleRule([at('990010', -0.003), at('990009', -0.003)]), '990009');
  assert.equal(exampleRule([fake('990011', 'ZZ', null)]), null);
});

test('shellFacts has a figure for exactly the programs the registry lists (the footer reads one per listed program)', () => {
  const { programs } = shellFacts({ facts, builtAt: hub.builtAt, fy: hub.fy, medicaid: hub.medicaid, team: hub.team, sir: hub.sir });
  assert.deepEqual(Object.keys(programs), LISTED_PROGRAMS.map((p) => p.id));
});

test('shellFacts: numbers for the footer and the tabs, and the day the estimates changed', () => {
  const shell = shellFacts({ facts, builtAt: hub.builtAt, fy: hub.fy, medicaid: hub.medicaid, team: hub.team, sir: hub.sir });
  assert.deepEqual(shell, {
    fy: hub.fy,
    hospitals: facts.n,
    changed: hub.builtAt.slice(0, 10),
    programs: {
      hrrp: { dollars: facts.hrrpSum, cutN: facts.hrrpCut },
      hacrp: { dollars: facts.hacSum, cutN: facts.hacCut },
      hvbp: { moved: facts.vbpBonus, net: facts.vbpNet },
      // The scenario's national Medicaid revenue lost, each case, in its base year's dollars (the file's fy).
      'work-requirement': { scenario: { year: hub.medicaid.fy, lost: { low: hub.medicaid.national.low.lost, middle: hub.medicaid.national.middle.lost, high: hub.medicaid.national.high.lost } } },
      // TEAM: the hospitals on CMS's list, never a dollar figure, with the footer's and the home card's words for it.
      team: { count: hub.team.listed, rest: 'footTeamRest', sub: 'dirModelSub', values: {} },
      // Infections: the hospitals with a result, and the file's calendar year; never a dollar figure.
      infections: { count: hub.sir.national.hospitals, rest: 'footSirRest', sub: 'dirMeasuresSub', values: { cy: String(hub.sir.meta.cy) } },
    },
  });
  const { lost } = shell.programs['work-requirement'].scenario;
  assert.ok(lost.low < lost.middle && lost.middle < lost.high, 'low < middle < high');
  assert.equal(shell.programs['work-requirement'].scenario.year, 2023);
  assert.match(shell.changed, /^\d{4}-\d{2}-\d{2}$/);
  for (const bad of ['2026-10-23', '2026-02-30T00:00:00Z', 'yesterday', null, undefined]) {
    assert.throws(() => shellFacts({ facts, builtAt: bad, fy: 2026, medicaid: hub.medicaid, team: hub.team, sir: hub.sir }), RangeError, String(bad));
  }
});

test('a dollar file without one of the bands a net\'s likely range can take stops the build, naming it', () => {
  for (const m of ['net', 'hrrp', 'hvbp', 'hac']) {
    const { [m]: _, ...rest } = hub.dollars.bands.measures;
    const dollars = { ...hub.dollars, bands: { ...hub.dollars.bands, measures: rest } };
    assert.throws(() => hubHospitals({ ...hub, dollars }), new RegExp(`no back-test ${m} band \\(bands\\.measures\\.${m}\\)`), m);
  }
});

test('hrrpCounts: CMS\'s Readmissions file for the estimates\' year beside the hospitals here it lists, and the newer file the Readmissions pages show', () => {
  const est = (hrrp, hrrpListed = true) => ({ est: { hrrp, hrrpListed } });
  const hospitals = [est(-10), est(0), est(-5), est(0, false), { est: null }];
  const national = [{ fy: 2026, n: 5, nPen: 3 }, { fy: 2027, n: 4, nPen: 4 }];
  assert.deepEqual(hrrpCounts(hospitals, { fy: 2026, hrrpFy: 2027, national }), { file: { n: 5, cut: 3 }, est: 3, estCut: 2, newer: { n: 4, cut: 4 } });
  assert.equal(hrrpCounts(hospitals, { fy: 2026, hrrpFy: 2026, national }).newer, null, 'the same year: no newer file');
  assert.throws(() => hrrpCounts(hospitals, { fy: 2025, hrrpFy: 2027, national }), /no FY2025 row/);
});
