// The infections section on a hospital's page across the programs (hub/hospital/infections.js), on the emitted
// infections file. Rows are picked by property, never by name or CCN; failure messages print no hospital's name or CCN.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASSETS } from '../../pipeline/test/helpers.js';
import { textOf } from '../../pipeline/site/html.js';
import { copyOf } from '../../web/render/components.js';
import { count, decimal, pct, signed } from '../../web/render/format.js';
import { escapeHtml } from '../../web/render/html.js';
import { hospitalPathOf, programById } from '../../web/site.js';
import { COPY as SIR_COPY } from '../../web/sir/copy.js';
import { CALENDAR, HACRP_CUT, HACRP_IDS, HVBP_MAX_POINTS, MEASURES, hacrpYear, hvbpData } from '../../web/sir/rules.js';
import { callShort, measureName, measureShort, reasonText } from '../../web/sir/words.js';
import { hubModel } from '../data.js';
import { COPY } from '../hospital/infections-copy.js';
import { infectionsBand } from '../hospital/infections.js';
import { hospitalPage, outsidePage } from '../hospital/page.js';
import { element, elements, mainOf } from './helpers.js';

const { hub: HUB, hospitals: HOSPITALS, facts: FACTS, outside: OUTSIDE } = hubModel();
const SIR = HUB.sir;
const ROWS = [...SIR.hospitals.values()];
const { fill, t } = copyOf(COPY, SIR_COPY);
const esc = (text) => String(escapeHtml(text));
const band = (row) => String(infectionsBand({ ccn: row.ccn }, SIR));
const pick = (pred, what) => {
  const row = ROWS.find(pred);
  assert.ok(row, `the infections file has ${what}`);
  return row;
};
const HUB_BY_CCN = new Map(HOSPITALS.map((h) => [h.ccn, h]));
const OUT_BY_CCN = new Map(OUTSIDE.map((h) => [h.ccn, h]));
// A hospital's whole page, as the build draws it: the hub's (with or without an estimate) or an outside hospital's.
function page(ccn) {
  const args = { assets: ASSETS, robots: null, master: HUB.master.get(ccn), medicaid: HUB.medicaid, team: HUB.team, sir: SIR };
  if (HUB_BY_CCN.has(ccn)) return hospitalPage({ ...args, h: HUB_BY_CCN.get(ccn), hospitals: HOSPITALS, facts: FACTS, hrrp: HUB.hrrp });
  return outsidePage({ ...args, h: OUT_BY_CCN.get(ccn), programYears: HUB.programYears });
}
const rowsOf = (b) => elements(element(b, '<tbody>', 'tbody'), '<tr[ >]', 'tr');
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cellOf = (tr, label) => tr.match(new RegExp(`<td data-l="${literal(label)}"[^>]*>([^<]*)`))?.[1] ?? null;
const rated = (row) => row.m.filter((e) => e.call !== null);
const stampText = (b) => textOf(b.match(/<p class="stamp[^"]*">[^<]*<\/p>/)[0]).trim();
const PRIOR_LABEL = fill('cardPrior', { cy: String(SIR.meta.prior.cy), old: String(SIR.meta.prior.baseline) });
const HAC_LABEL = fill('cardHac', { fy: String(SIR.meta.hacrpFy) });
const HVBP_START = `HVBP FY${SIR.meta.hvbpFy} (`;

test('every hospital with a result has a page here, and the section on it; the program page links only to them', () => {
  assert.equal(SIR.hospitals.size, ROWS.length);
  for (const row of ROWS) {
    assert.ok(HUB_BY_CCN.has(row.ccn) || OUT_BY_CCN.has(row.ccn), 'a hospital with a result has a hub page');
    assert.ok(band(row).includes('<h2 id="infections">'), 'its section, at #infections');
  }
  // The section and every link to it agree on the anchor (the program page's links: sites/sir/web/links.js hospitalHref).
  assert.equal(`${hospitalPathOf('hub', ROWS[0].ccn)}#infections`, `/hospital/${ROWS[0].ccn.toLowerCase()}/#infections`);
});

test('a hospital without a result: no section and no #infections target on its page', () => {
  const without = [HOSPITALS.find((h) => !SIR.hospitals.has(h.ccn)), OUTSIDE.find((h) => !SIR.hospitals.has(h.ccn))];
  for (const h of without) {
    assert.ok(h, 'a hub page with no infection result');
    assert.equal(String(infectionsBand(h, SIR)), '');
    const p = page(h.ccn);
    assert.ok(!p.includes('id="infections"') && !p.includes('data-infections'), 'no section, no anchor');
  }
  assert.equal(String(infectionsBand(HOSPITALS[0], null)), '', 'no file: none on any page');
});

test('the section sits directly under the what-if, before the Medicaid band and the TEAM section, once, on each kind of page', () => {
  // Each kind of page, with the Medicaid band and the TEAM section where the files have them, so the order is tested.
  const withBoth = (r) => HUB.medicaid.hospitals.has(r.ccn) && HUB.team.participants.has(r.ccn);
  const estimated = pick((r) => HUB_BY_CCN.get(r.ccn)?.est && withBoth(r), 'a TEAM participant with an estimate and a Medicaid row');
  const variant = pick((r) => HUB_BY_CCN.has(r.ccn) && !HUB_BY_CCN.get(r.ccn).est && HUB.medicaid.hospitals.has(r.ccn), 'a hub hospital without an estimate, with a Medicaid row');
  const outside = pick((r) => OUT_BY_CCN.has(r.ccn) && HUB.medicaid.hospitals.has(r.ccn), 'an outside hospital with a Medicaid row');
  for (const [row, kind] of [[estimated, 'estimated'], [variant, 'variant'], [outside, 'outside']]) {
    const main = mainOf(page(row.ccn));
    assert.equal(main.split('data-infections').length - 1, 1, `${kind}: one section`);
    assert.equal(main.split('id="infections"').length - 1, 1, `${kind}: one anchor`);
    const at = main.indexOf('<section class="hh__wb" aria-labelledby="infections"');
    const medicaid = main.indexOf('data-medicaid');
    assert.ok(medicaid > at, `${kind}: before the Medicaid band`);
    const team = main.indexOf('data-team');
    if (kind === 'estimated') {
      assert.ok(team > medicaid, `${kind}: the TEAM section after the Medicaid band`);
      // Directly under the what-if: nothing between the what-if section's end and this one.
      assert.equal(main.slice(main.indexOf('</section>', main.indexOf('id="whatif"')) + '</section>'.length, at).trim(), '', `${kind}: directly under the what-if`);
    } else if (team >= 0) assert.ok(team > medicaid, `${kind}: the TEAM section after the Medicaid band`);
  }
});

test('the stamp counts CMS\'s worse calls among the measures CMS rated, on every hospital', () => {
  for (const row of ROWS) {
    const n = rated(row).length;
    const worse = rated(row).filter((e) => e.call === 'worse').length;
    const want = n === 0 ? t('stampUnrated') : worse ? fill('stampWorse', { k: count(worse), n: count(n) }) : fill('stampNone', { n: count(n) });
    const b = band(row);
    assert.equal(stampText(b), textOf(esc(want)).trim(), 'the stamp');
    // The penalty's ink only with a worse call.
    assert.equal(/<p class="stamp">/.test(b), worse > 0, 'the stamp\'s ink');
    // A worse row is tinted; no other is.
    assert.equal(rowsOf(b).filter((tr) => tr.startsWith('<tr class="hi-w"')).length, worse, 'worse rows tinted');
  }
});

test('RF1: a measure with no ratio shows CMS\'s reason in words across SIR and rating, never 0 or a blank ratio', () => {
  const row = pick((r) => r.m.some((e) => e.sir === null && e.fn.length > 0) && r.m.some((e) => e.sir !== null), 'a hospital with a footnoted measure and a rated one');
  const b = band(row);
  const trs = rowsOf(b);
  row.m.forEach((e, i) => {
    const tr = trs[i];
    assert.ok(tr.includes(`<th scope="row">${esc(measureShort(MEASURES[i].id))}</th>`), 'rows in CMS\'s order');
    if (e.sir === null) {
      assert.ok(tr.includes(`<td class="hi-why" colspan="2">${esc(reasonText(e.fn, e.p))}</td>`), 'the reason across SIR and rating');
      assert.equal(cellOf(tr, 'SIR'), null, 'no SIR cell');
      assert.equal(cellOf(tr, 'CMS rating'), null, 'no rating cell');
      assert.notEqual(cellOf(tr, esc('Over prediction*')), '0', 'no over prediction of 0');
      if (e.o !== null) assert.equal(cellOf(tr, 'Reported'), count(e.o), 'its count where CMS gives one');
      if (e.p !== null) assert.equal(cellOf(tr, 'Predicted'), decimal(e.p, 1), 'its predicted count where CMS gives one');
    } else {
      assert.equal(cellOf(tr, 'SIR'), decimal(e.sir, 3));
      assert.equal(cellOf(tr, esc('Over prediction*')), signed(e.o - e.p, 1));
      assert.equal(cellOf(tr, 'CMS rating'), callShort(e.call));
    }
  });
  // The stamp's denominator: only the measures CMS rated.
  assert.match(stampText(b), new RegExp(`of ${count(rated(row).length)} `));
  assert.ok(rated(row).length < MEASURES.length);
  // The sentence sums over the measures with a ratio.
  const withSir = row.m.filter((e) => e.sir !== null);
  assert.ok(textOf(b).includes(decimal(withSir.reduce((s, e) => s + e.p, 0), 1)), 'the predicted sum over rated measures');
});

test('RF2: critical access, VA and DoD hospitals: counts, "No payment effect", no HACRP column, no HVBP line, no dollars', () => {
  for (const kind of ['critical_access', 'va', 'dod']) {
    const row = pick((r) => r.kind === kind && !r.hac && !r.vbp && OUT_BY_CCN.has(r.ccn), `a ${kind} hospital outside both programs`);
    const main = mainOf(page(row.ccn));
    const b = element(main, '<section class="hh__wb" aria-labelledby="infections"', 'section');
    assert.ok(b.includes(esc(t('noEffect'))), 'the tag');
    assert.ok(b.includes(esc(t('payNone'))), 'the payment line');
    assert.ok(!b.includes(esc(t('colHac'))) && !b.includes('HACRP FY'), 'no HACRP column or line');
    assert.ok(!b.includes(HVBP_START), 'no HVBP line');
    assert.doesNotMatch(textOf(b), /\$/, 'no dollars');
    const e = row.m.find((x) => x.o !== null);
    assert.ok(e, 'a count');
    assert.ok(rowsOf(b).some((tr) => cellOf(tr, 'Reported') === count(e.o)), 'its counts');
  }
});

test('RF3: a CY result with no result the year before says "no result", never 0', () => {
  const row = pick((r) => r.m.some((e) => e.sir !== null && (e.prior === null || (e.prior.sir === null && e.prior.call === null))), 'a measure with a result but none the year before');
  const trs = rowsOf(band(row));
  row.m.forEach((e, i) => {
    const prior = cellOf(trs[i], esc(PRIOR_LABEL));
    if (e.prior === null || (e.prior.sir === null && e.prior.call === null)) assert.equal(prior, esc(t('noResult')));
    else assert.equal(prior, callShort(e.prior.call));
    assert.notEqual(prior, '0');
  });
});

test('RF4: a Maryland hospital: its counts and the Maryland payment line, no cut and no dollars', () => {
  const row = pick((r) => r.state === 'MD' && r.hac && HUB_BY_CCN.has(r.ccn), 'a Maryland hospital HACRP scores');
  const b = element(mainOf(page(row.ccn)), '<section class="hh__wb" aria-labelledby="infections"', 'section');
  assert.ok(b.includes(esc(t('payMaryland'))), 'the Maryland line');
  assert.ok(b.includes(esc(t('hacMaryland'))), 'HACRP: no cut, the state\'s own system');
  assert.ok(!b.includes(esc(t('noEffect'))), 'scored by HACRP: not "no payment effect"');
  assert.doesNotMatch(textOf(b), /\$/, 'no dollars');
  const e = row.m.find((x) => x.o !== null);
  assert.ok(rowsOf(b).some((tr) => cellOf(tr, 'Reported') === count(e.o)), 'its counts');
});

test('every column head names its data year; the HACRP share is HACRP\'s year, shown once for the two SSI measures', () => {
  const row = pick((r) => r.hac && r.hac.total !== null && r.vbp, 'a hospital in both programs');
  const b = band(row);
  const { meta } = SIR;
  const { years: [a, z], baseline: hacOld } = hacrpYear(meta.hacrpFy);
  const head = element(b, '<thead>', 'thead');
  const top = element(head, '<tr>', 'tr');
  // Each year head in short lines (the year, then its data and baseline), so the table fits beside the section's words.
  const years = [`CY${meta.cy}<br>${meta.baseline} baseline`, `CY${meta.prior.cy}<br>${meta.prior.baseline} baseline`, `HACRP FY${meta.hacrpFy}<br>CY${a}–${String(z).slice(-2)} data<br>${hacOld} baseline`];
  for (const y of years) assert.ok(top.includes(`>${y}</th>`), `the years over the columns: ${y}`);
  assert.ok(head.includes('scope="colgroup" colspan="5"'), 'the file\'s year over its five columns');
  // A colgroup per year (the wide table's rules between them): the measure's column, the file's year's five, the year
  // before's, HACRP's.
  assert.ok(b.includes('<colgroup></colgroup><colgroup span="5"></colgroup><colgroup></colgroup><colgroup></colgroup>\n<thead>'), 'a column group per year');
  // The phone's labels and caption carry the years too.
  assert.ok(b.includes(`<caption id="hi-cap">`) && textOf(element(b, '<caption', 'caption')).includes(`CY${meta.cy}`));
  assert.ok(PRIOR_LABEL.includes(`CY${meta.prior.cy}`) && HAC_LABEL.includes(`FY${meta.hacrpFy}`));
  // No HACRP or HVBP figure is labeled with the file's year (its counts never made those years' dollars).
  const lines = b.match(/<p class="hh__wbnote">(HVBP|HACRP)[^<]*<\/p>/g) ?? [];
  assert.equal(lines.length, 2, 'the HVBP and HACRP lines, beside the table');
  for (const line of lines) assert.ok(!line.includes(`CY${meta.cy}`), 'a program line on the file\'s year');
  // The HVBP line names its own data year and baseline (its performance period, SIR-52), never the file's.
  const hv = hvbpData(meta.hvbpFy);
  assert.ok(textOf(b).includes(`HVBP FY${meta.hvbpFy} (CY${hv.cy} data, SIRs on the ${hv.baseline} baseline):`), 'the HVBP line\'s data year and baseline, its year\'s');
  assert.notEqual(hv.cy, meta.cy, 'HVBP\'s data year is not the file\'s');
  assert.ok(textOf(b).includes(`HACRP FY${meta.hacrpFy} (CY${a}–${String(z).slice(-2)} data, ${hacOld} baseline)`), 'the HACRP line\'s, its year\'s');
  // The share: hac.c in HACRP's order, the SSI value once, across both SSI rows; the hysterectomy row's own cell is a
  // phone's card's alone (hidden where the colon's cell spans it), with the same value.
  const trs = rowsOf(b);
  MEASURES.forEach((m, i) => {
    const c = row.hac.c[HACRP_IDS.indexOf(m.hacrp)];
    const cell = trs[i].match(new RegExp(`<td data-l="${literal(esc(HAC_LABEL))}"([^>]*)>([^<]*)`));
    assert.equal(cell[2], c === null ? t('noScore') : signed(c, 4));
    assert.equal(cell[1] === ' class="hi-n"', m.id === 'ssiHyst', 'only the hysterectomy row\'s cell is narrow-only');
    if (m.id === 'ssiHyst') assert.ok(trs[i].includes(esc(fill('ssiSame', { measure: measureName('ssiColon') }))), 'and says whose score it is');
  });
  assert.ok(trs[MEASURES.findIndex((m) => m.id === 'ssiColon')].includes('rowspan="2"'));
});

test('HVBP and HACRP lines: the infection points as the program page counts them, and the HACRP decision in words', () => {
  const row = pick((r) => r.vbp && r.vbp.sum !== null && r.hac && r.hac.cut === 'yes', 'a cut hospital in HVBP');
  const b = band(row);
  const scored = row.vbp.s.filter((s) => s !== null).length;
  // The points over ten for each infection measure scored; no share of the total performance score, whose Safety weight
  // CMS rescales for a hospital scored in three domains.
  assert.ok(textOf(b).includes(`${HVBP_START}CY${hvbpData(SIR.meta.hvbpFy).cy} data, SIRs on the ${hvbpData(SIR.meta.hvbpFy).baseline} baseline): ${count(row.vbp.sum)} of ${count(HVBP_MAX_POINTS * scored)} infection points.`), 'the HVBP line');
  assert.ok(!/total performance score/i.test(textOf(b)), 'no total performance score figure');
  assert.ok(b.includes(esc(textOf(fill('hacScore', { total: decimal(row.hac.total, 4) })))), 'the Total HAC Score');
  assert.ok(textOf(b).includes(`in the highest quarter, so cut ${pct(HACRP_CUT, 0)}`), 'the cut in words');
  const notCut = band(pick((r) => r.hac && r.hac.cut === 'no' && r.state !== 'MD', 'a hospital HACRP did not cut'));
  assert.ok(notCut.includes(`· ${t('hacNoCut')}.`));
  // CMS's N/A outside Maryland (none in today's file): a neutral line, not Maryland's.
  const inHacrp = pick((r) => r.hac && r.state !== 'MD', 'a HACRP hospital outside Maryland');
  const na = { ...inHacrp, hac: { ...inHacrp.hac, cut: 'na' } };
  const naBand = String(infectionsBand({ ccn: na.ccn }, { ...SIR, hospitals: new Map([[na.ccn, na]]) }));
  assert.ok(naBand.includes(`· ${t('hacNa')}.`) && !naBand.includes(esc(t('hacMaryland'))), 'N/A outside Maryland');
  const noVbp = band(pick((r) => r.hac && !r.vbp, 'a HACRP hospital outside HVBP'));
  assert.ok(!noVbp.includes(HVBP_START), 'no HVBP line outside its file');
});

test('a program year the rules don\'t hold stops the build', () => {
  const row = ROWS.find((r) => r.hac && r.vbp);
  const at = (meta) => () => infectionsBand({ ccn: row.ccn }, { ...SIR, meta: { ...SIR.meta, ...meta } });
  const noHacrp = Math.max(...CALENDAR.filter((r) => r.group === 'hacrp').map((r) => r.fy)) + 1;
  assert.throws(at({ hacrpFy: noHacrp }), /calendar has no HACRP/);
  assert.throws(at({ hvbpFy: SIR.meta.hvbpFy + 1 }), /HVBP rules/);
});

test('links: all results, and the HACRP history where the HACRP site has the hospital\'s page', () => {
  const inHub = pick((r) => HUB_BY_CCN.has(r.ccn) && r.hac, 'a hub hospital');
  const b = String(infectionsBand(HUB_BY_CCN.get(inHub.ccn), SIR));
  assert.ok(b.includes(`href="${programById('infections').path}"`), 'the program page');
  assert.ok(b.includes(`href="${hospitalPathOf('hacrp', inHub.ccn)}"`), 'its HACRP page');
  const out = pick((r) => OUT_BY_CCN.has(r.ccn), 'an outside hospital');
  assert.ok(!String(infectionsBand(OUT_BY_CCN.get(out.ccn), SIR)).includes('/hacrp/hospital/'), 'no HACRP page to link');
});

test('the rating cells carry CMS\'s call from the data, and the table has the key to their words', () => {
  const keyed = { better: 0, same: 0, worse: 0, none: 0 };
  for (const row of ROWS) {
    const b = band(row);
    const trs = rowsOf(b);
    row.m.forEach((e, i) => {
      const calls = [...trs[i].matchAll(/<td data-l="[^"]*" data-call="([a-z]+)">([^<]*)<\/td>/g)].map((m) => [m[1], m[2]]);
      const p = e.prior;
      const prior = !p || (p.sir === null && p.call === null) ? ['none', t('noResult')] : [p.call ?? 'none', callShort(p.call)];
      // The file's year's rating (none where CMS gives no ratio: its reason spans that cell), then the year before's.
      const want = [...(e.sir === null ? [] : [[e.call ?? 'none', callShort(e.call)]]), prior].map(([k, w]) => [k, esc(w)]);
      assert.deepEqual(calls, want, 'each rating cell\'s call and words');
      for (const [k] of calls) keyed[k] += 1;
    });
    // The key, once, beside the footnote: CMS's short words, compared with the national benchmark (SIR-08).
    const key = fill('ratingKey', { better: callShort('better').toLowerCase(), same: callShort('same').toLowerCase(), worse: callShort('worse').toLowerCase() });
    assert.equal(b.split(esc(key)).length - 1, 1, 'the key');
  }
  for (const [k, n] of Object.entries(keyed)) assert.ok(n > 0, `some cell carries the call "${k}"`);
});
