import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COPY } from '../copy.js';
import { COPY as NAV } from '../nav-copy.js';
import { LINE_PERCENTILE } from '../../engine/js/hacrp/history.js';
import { HAC_CUT_PCT, HAC_TOP_SHARE, HRRP_CAP_PCT, HRRP_WINDOW_DAYS, IQR_REDUCTION_SHARE, PI_REDUCTION_SHARE, TEAM_SURGERIES, VBP_WITHHOLD_PCT, programDek, rulePercent } from '../programs.js';
import { LISTED_PROGRAMS, NAV_GROUPS, PLACEHOLDER_PROGRAMS, SITE, UNLISTED_PROGRAMS, abBeside, hospitalFolderOf, hospitalPathOf, navGroups, navState, programById, programOf, siteOf, siteOfProgram, underConstruction } from '../site.js';

const IDS = ['hrrp', 'hacrp', 'hvbp', 'wage-index', 'dsh', 'ime', 'iqr', 'pi', 'team', 'work-requirement'];

test('the registry lists the ten programs and the one scenario in order, each with its names (CMS\'s or the statute\'s, exactly, in `long`), folder, stage, group, whether the hub has its data and whether it is a scenario', () => {
  const row = (p) => [p.id, p.name, p.ab, p.long, p.path, p.stage, p.group, p.inData, p.scenario === true];
  assert.deepEqual(SITE.programs.map(row), [
    ['hrrp', 'Readmissions', 'HRRP', 'Hospital Readmissions Reduction Program', '/hrrp/', 'live', 'penalties', true, false],
    ['hacrp', 'Hospital-Acquired Conditions', 'HACRP', 'Hospital-Acquired Condition Reduction Program', '/hacrp/', 'live', 'penalties', true, false],
    ['hvbp', 'Value-Based Purchasing', 'HVBP', 'Hospital Value-Based Purchasing Program', '/hvbp/', 'soon', 'penalties', true, false],
    ['infections', 'Infections', 'SIR', 'Healthcare-associated infection measures (standardized infection ratios)', '/infections/', 'live', 'measures', false, false],
    ['wage-index', 'Local Wages', 'Wage index', 'Hospital Wage Index', '/wage-index/', 'soon', 'payments', false, false],
    ['dsh', 'Low-Income Patients', 'DSH + UC', 'Medicare Disproportionate Share Hospital and Uncompensated Care Payments', '/dsh/', 'soon', 'payments', false, false],
    ['ime', 'Teaching', 'IME', 'Indirect Medical Education Adjustment', '/ime/', 'soon', 'payments', false, false],
    ['iqr', 'Quality Reporting', 'IQR', 'Hospital Inpatient Quality Reporting Program', '/iqr/', 'soon', 'penalties', false, false],
    ['pi', 'Electronic Health Records', 'PI', 'Medicare Promoting Interoperability Program', '/pi/', 'soon', 'penalties', false, false],
    ['team', 'Surgical Episodes', 'TEAM', 'Transforming Episode Accountability Model', '/team/', 'live', 'models', false, false],
    ['work-requirement', 'Medicaid Work Requirement', 'Medicaid', 'Community Engagement Requirement for Applicable Individuals', '/work-requirement/', 'live', 'models', false, true],
  ]);
  // Only a scenario carries the flag; a CMS payment program leaves it out.
  for (const p of SITE.programs) assert.ok(p.scenario === true || !('scenario' in p), p.id);
});

test('NAV_GROUPS: the four group tabs in order, labelled', () => {
  assert.deepEqual(NAV_GROUPS.map((g) => [g.id, g.label]), [['penalties', 'Penalties & Bonuses'], ['measures', 'Quality Measures'], ['payments', 'Payments & Finances'], ['models', 'Models & What-Ifs']]);
  assert.ok(Object.isFrozen(NAV_GROUPS));
});

test('every program is in one of the header\'s groups (NAV_GROUPS): its placeholder\'s kicker and the front page\'s directory name its group by that list', () => {
  for (const p of SITE.programs) assert.ok(NAV_GROUPS.some((g) => g.id === p.group), `${p.id}: the group "${p.group}" has no tab`);
});

test('navState: live is linked, building (under construction or next) is linked to its placeholder, hidden is left out', () => {
  const state = Object.fromEntries(SITE.programs.map((p) => [p.id, navState(p)]));
  assert.deepEqual(state, { hrrp: 'live', hacrp: 'live', hvbp: 'building', infections: 'live', 'wage-index': 'building', dsh: 'hidden', ime: 'hidden', iqr: 'hidden', pi: 'hidden', team: 'live', 'work-requirement': 'live' });
  assert.equal(programById('wage-index').next, true);
  assert.equal(SITE.programs.filter((p) => 'next' in p).length, 1, 'only Local Wages carries next');
});

test('underConstruction: the programs with no page here that are on their way, whether or not the dollar estimates hold them (inData says that)', () => {
  assert.deepEqual(SITE.programs.filter(underConstruction).map((p) => [p.id, p.inData]), [['hvbp', true], ['wage-index', false]]);
  // The header's map labels exactly these "Under construction".
  for (const p of SITE.programs) assert.equal(navState(p) === 'building', underConstruction(p), p.id);
  // A live program is never under construction, whatever its flags.
  assert.equal(underConstruction({ ...programById('hrrp'), next: true }), false);
});

test('abBeside: the abbreviation beside a name, or null when the name already holds it', () => {
  assert.deepEqual(Object.fromEntries(SITE.programs.map((p) => [p.id, abBeside(p)])), { hrrp: 'HRRP', hacrp: 'HACRP', hvbp: 'HVBP', infections: 'SIR', 'wage-index': 'Wage index', dsh: 'DSH + UC', ime: 'IME', iqr: 'IQR', pi: 'PI', team: 'TEAM', 'work-requirement': null });
});

test('navGroups: only the groups with a shown program, each with its shown programs in registry order', () => {
  assert.deepEqual(navGroups().map((g) => [g.id, g.programs.map((p) => p.id)]), [['penalties', ['hrrp', 'hacrp', 'hvbp']], ['measures', ['infections']], ['payments', ['wage-index']], ['models', ['team', 'work-requirement']]]);
  assert.equal(navGroups()[1].label, 'Quality Measures');
  // A group whose programs are all hidden is dropped (a stubbed registry).
  const stub = [{ id: 'a', group: 'penalties', stage: 'soon', inData: false }, { id: 'b', group: 'measures', stage: 'live', inData: false }];
  assert.deepEqual(navGroups(stub).map((g) => [g.id, g.programs.map((p) => p.id)]), [['measures', ['b']]]);
});

test('every program\'s path is a lowercase folder ending in "/", and no two programs share one', () => {
  for (const p of SITE.programs) assert.match(p.path, /^\/[a-z0-9-]+\/$/, p.id);
  assert.equal(new Set(SITE.programs.map((p) => p.path)).size, SITE.programs.length);
});

test('the registry\'s groups: listed (full tabs and the footer\'s figures), unlisted (dashed), and those with a placeholder (still to come)', () => {
  const ids = (list) => list.map((p) => p.id);
  assert.deepEqual(ids(LISTED_PROGRAMS), ['hrrp', 'hacrp', 'hvbp', 'infections', 'team', 'work-requirement']);
  // A scenario (no payment, a page of its own here) is listed: a tab and a footer figure, never a slip or a placeholder.
  for (const p of SITE.programs.filter((q) => q.scenario)) {
    assert.ok(LISTED_PROGRAMS.includes(p), p.id);
    assert.ok(!UNLISTED_PROGRAMS.includes(p) && !PLACEHOLDER_PROGRAMS.includes(p), p.id);
  }
  assert.deepEqual(ids(UNLISTED_PROGRAMS), ['wage-index', 'dsh', 'ime', 'iqr', 'pi']);
  // Readmissions' folder holds its own site, so only the programs still to come have a placeholder.
  assert.deepEqual(ids(PLACEHOLDER_PROGRAMS), ['hvbp', 'wage-index', 'dsh', 'ime', 'iqr', 'pi']);
  assert.deepEqual([...new Set(SITE.programs.map((p) => p.stage))].sort(), ['live', 'soon'], 'every program is live or still to come');
  for (const list of [LISTED_PROGRAMS, UNLISTED_PROGRAMS, PLACEHOLDER_PROGRAMS]) assert.ok(Object.isFrozen(list));
});

test('the registry and SITE.sites agree on each site\'s folder; SITE.sites keeps only the program sites built in this repo', () => {
  assert.deepEqual(Object.keys(SITE.sites), ['hacrp', 'hrrp', 'work-requirement', 'team', 'sir']);
  // The infections site's id (sir) is not its registry id (infections): the registry names it (`site`).
  assert.equal(siteOfProgram(programById('infections')), SITE.sites.sir);
  assert.equal(SITE.sites.sir.path, programById('infections').path);
  assert.equal(SITE.sites.sir.released, true, 'the infections site is released (2026-12-08): indexed, in the sitemap');
  assert.equal(SITE.sites.team.released, true, 'the TEAM site is released (2026-11-19): indexed, in the sitemap');
  assert.equal(SITE.sites['work-requirement'].path, programById('work-requirement').path);
  assert.equal(SITE.sites['work-requirement'].released, true, 'the work-requirement site is released (2026-11-17): indexed, in the sitemap');
  // One name per program: each site's short name (feedback form, corrections, not-found page, share card) is its
  // program's registry name (the page's own title is its copy).
  for (const p of SITE.programs) if (siteOfProgram(p)) assert.equal(siteOfProgram(p).title, p.name, p.id);
  assert.equal(siteOf('/work-requirement/methods/'), SITE.sites['work-requirement']);
  assert.equal(SITE.sites.hrrp.path, programById('hrrp').path);
  assert.equal(SITE.sites.hacrp.path, programById('hacrp').path);
  assert.equal(siteOf('/hacrp/hospital/990001/'), SITE.sites.hacrp);
  assert.equal(siteOf('/hrrp/'), SITE.sites.hrrp);
  assert.equal(siteOf('/hrrp/hospital/990001/'), SITE.sites.hrrp);
});

test('the registry\'s stage and SITE.sites agree: every live program has a site here at its folder, and no program still to come has one; every site is a live program', () => {
  for (const p of SITE.programs) {
    // Its site by the registry's `site` (sir for infections), else its own id.
    const site = siteOfProgram(p);
    if (p.stage === 'soon') assert.equal(site, null, `${p.id}: a program still to come has no entry in SITE.sites`);
    else assert.equal(site?.path, p.path, `${p.id}: a ${p.stage} program has a site at its folder`);
  }
  for (const p of PLACEHOLDER_PROGRAMS) assert.equal(siteOfProgram(p), null, p.id);
  for (const [id, site] of Object.entries(SITE.sites)) assert.equal(SITE.programs.filter((p) => siteOfProgram(p) === site && p.stage !== 'soon').length, 1, `SITE.sites.${id} is one live program's site`);
});

test('programOf names the program whose folder holds the path, or null for the family\'s own pages', () => {
  assert.equal(programOf('/hacrp/')?.id, 'hacrp');
  assert.equal(programOf('/hacrp/hospital/990001/')?.id, 'hacrp');
  assert.equal(programOf('/hrrp/hospital/990001/')?.id, 'hrrp');
  assert.equal(programOf('/wage-index/')?.id, 'wage-index');
  assert.equal(programOf('/work-requirement/methods/')?.id, 'work-requirement');
  for (const path of ['/', '/methods/', '/hospital/990001/', '/hacrpx/', '/404.html']) assert.equal(programOf(path), null, path);
});

test('programById: each program by its id, the registry\'s own entry; null for any other id', () => {
  for (const p of SITE.programs) assert.equal(programById(p.id), p, p.id);
  for (const id of ['hub', 'HRRP', 'toString', '__proto__', '', undefined]) assert.equal(programById(id), null, String(id));
});

test('hospitalPathOf: the hub and HACRP always, Readmissions only for a hospital the Readmissions site lists, no other program', () => {
  assert.equal(hospitalPathOf('hub', '990001'), '/hospital/990001/');
  assert.equal(hospitalPathOf('hacrp', '990001'), '/hacrp/hospital/990001/');
  assert.equal(hospitalPathOf('hacrp', '990001', { inHacrp: false }), null, 'a hospital outside the dollar file has no HACRP page');
  assert.equal(hospitalPathOf('hub', '990001', { inHacrp: false }), '/hospital/990001/', 'but the hub has one for it');
  assert.equal(hospitalPathOf('hrrp', '990001', { inHrrp: true }), '/hrrp/hospital/990001/');
  assert.equal(hospitalPathOf('hrrp', '990001', { inHrrp: false }), null);
  assert.equal(hospitalPathOf('hrrp', '990001'), null, 'no flag is not in the Readmissions file');
  for (const id of ['hvbp', 'wage-index', 'dsh', 'ime', 'iqr', 'pi', 'team', 'work-requirement', 'nope']) {
    assert.equal(hospitalPathOf(id, '990001', { inHrrp: true }), null, id);
  }
  // A hospital the dollar file lacks has no hub or HACRP page; its Readmissions page goes by inHrrp alone.
  assert.equal(hospitalPathOf('hub', '990001', { inHub: false }), null);
  assert.equal(hospitalPathOf('hacrp', '990001', { inHub: false }), null);
  assert.equal(hospitalPathOf('hrrp', '990001', { inHrrp: true, inHub: false }), '/hrrp/hospital/990001/');
  // A CCN with a letter is lowercased, since a folder is.
  assert.equal(hospitalPathOf('hub', '99A001'), '/hospital/99a001/');
  assert.equal(hospitalPathOf('hacrp', '99A001'), '/hacrp/hospital/99a001/');
  // Each page sits in its program's hospital folder; a program with none has no folder.
  assert.deepEqual(['hub', 'hacrp', 'hrrp'].map(hospitalFolderOf), ['/hospital/', '/hacrp/hospital/', '/hrrp/hospital/']);
  for (const id of ['hub', 'hacrp', 'hrrp']) assert.ok(hospitalPathOf(id, '990001', { inHrrp: true }).startsWith(hospitalFolderOf(id)), id);
  for (const id of ['hvbp', 'team', 'work-requirement', 'nope']) assert.equal(hospitalFolderOf(id), null, id);
});

test('the method constants are the programs\' own rules: the 3% Readmissions cap, the 1% hospital-acquired conditions cut, the 2% withheld', () => {
  assert.deepEqual([HRRP_CAP_PCT, HAC_CUT_PCT, VBP_WITHHOLD_PCT], [3, 1, 2]);
  // As the pages write them.
  assert.deepEqual([HRRP_CAP_PCT, HAC_CUT_PCT, VBP_WITHHOLD_PCT].map(rulePercent), ['3%', '1%', '2%']);
});

test('the other method constants the deks say in words: the 30-day window, the highest-scoring quarter, the quarter and three-quarters of the market-basket increase, five surgeries', () => {
  assert.deepEqual([HRRP_WINDOW_DAYS, HAC_TOP_SHARE, IQR_REDUCTION_SHARE, PI_REDUCTION_SHARE, TEAM_SURGERIES], [30, 0.25, 0.25, 0.75, 5]);
  // The hospital-acquired conditions cut falls on the scores above the engine's 75th-percentile line: the top quarter.
  assert.equal(HAC_TOP_SHARE, 1 - LINE_PERCENTILE);
});

test('the deks say the rules\' numbers in the words they read in (the copy holds no number word; the programs\' constants fill it)', () => {
  const NUMBER_WORD = /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|ninety|hundred|half|third|thirds|quarter|quarters|three-quarters)\b/i;
  for (const id of IDS) {
    const key = `dek${id.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())}`;
    assert.doesNotMatch(COPY[key].text, NUMBER_WORD, key);
  }
  assert.equal(programDek('hrrp'), 'Cuts base payments by up to 3% when a hospital\u2019s risk-adjusted readmissions in the thirty days after discharge run above its peer group\u2019s median.');
  assert.equal(programDek('hacrp'), 'Cuts pay by a flat 1% for the quarter of hospitals with the highest infection and patient-safety scores.');
  assert.equal(programDek('iqr'), 'Hospitals that don\u2019t report required quality data have a quarter of the market-basket increase taken off their yearly payment update.');
  assert.equal(programDek('pi'), 'Hospitals that miss electronic health record requirements have three-quarters of the market-basket increase taken off their yearly update.');
  assert.equal(programDek('team'), 'In selected areas, hospitals earn or owe money against a spending target for five surgeries.');
  assert.equal(programDek('work-requirement'), 'States must make many adults in Medicaid\u2019s expansion group show work or other community engagement to stay eligible. What that could cost each hospital, as a scenario, not a payment.');
});

test('each dek is copy with no digit, and fills with the rule\'s percent and nothing left over', () => {
  for (const id of IDS) {
    const key = `dek${id.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())}`;
    // A dek states the program's rule, so it is a sourced entry ({ text, claim }: the claim ids in hub/CLAIMS.md or a
    // program site's register; the copy gate checks them).
    assert.equal(typeof COPY[key].text, 'string', `COPY.${key}`);
    assert.ok(COPY[key].claim, `COPY.${key}: its claim ids`);
    assert.doesNotMatch(COPY[key].text, /\d/, key);
    const dek = programDek(id);
    assert.ok(dek.length > 40, id);
    assert.doesNotMatch(dek, /[{}]/, `${id}: every placeholder filled`);
    assert.match(dek, /^[A-Z].*\.$/, `${id}: a sentence`);
  }
  assert.match(programDek('hrrp'), /^Cuts base payments by up to 3% when a hospital\u2019s risk-adjusted readmissions/);
  assert.match(programDek('hacrp'), /^Cuts pay by a flat 1% for the quarter of hospitals with the highest infection and patient-safety scores\.$/);
  assert.match(programDek('hvbp'), /^Holds back 2% of base payments and returns it by quality score, as a bonus or a net cut\. Budget-neutral by design\.$/);
  assert.equal(programDek('wage-index'), 'Raises or lowers the labor share of each payment to match local wages.');
  assert.equal(programDek('team'), 'In selected areas, hospitals earn or owe money against a spending target for five surgeries.');
  // The deks that carry a percent are the three the constants name; no other dek has a digit in its output either.
  assert.deepEqual(IDS.filter((id) => /\d/.test(programDek(id))), ['hrrp', 'hacrp', 'hvbp']);
});

test('programDek: an unknown program throws', () => {
  assert.throws(() => programDek('nope'), RangeError);
  assert.throws(() => programDek(), RangeError);
});
