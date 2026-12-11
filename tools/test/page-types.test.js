// The family's page types by address (page-types.js), which the size budget and the browser checks' sample pages read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHYSICIAN_ADVISORS_PATH, PLACEHOLDER_PROGRAMS, SITE, hospitalPathOf } from '../../web/site.js';
import { PROGRAM_SITES, hospitalPath, pageProgram, pageType, placeKind } from '../ci/page-types.js';

test('pageType: every page of the site sorts into one type', () => {
  const sorted = {
    '/': 'hub',
    '/404': 'notFound',
    '/hacrp/': 'program',
    '/hacrp/methods/': 'methods',
    '/hacrp/data/': 'dictionary',
    '/hacrp/hospital/990001/': 'hospital',
    '/hacrp/hospital/99a001/': 'hospital',
    '/hacrp/region/northeast/': 'place',
    '/hacrp/division/south-atlantic/': 'place',
    '/hacrp/state/ca/': 'place',
    '/hacrp/metro/new-york-newark-jersey-city-ny-nj/': 'place',
    // A hospital's page across the programs: its CCN, lowercase, under /hospital/.
    '/hospital/990001/': 'hubHospital',
    '/hospital/99a001/': 'hubHospital',
    // Readmissions' own pages, typed as a program's are.
    '/hrrp/': 'program',
    '/hrrp/methods/': 'methods',
    '/hrrp/data/': 'dictionary',
    '/hrrp/hospital/990001/': 'hospital',
    '/hrrp/hospital/99a001/': 'hospital',
    '/hrrp/region/northeast/': 'place',
    '/hrrp/division/south-atlantic/': 'place',
    '/hrrp/state/ca/': 'place',
    '/hrrp/metro/10180/': 'place',
  };
  for (const path of Object.values(SITE.pages)) sorted[path] = 'policy';
  // Every program with no page here has a placeholder at its folder; Readmissions' folder holds its site, not a placeholder.
  for (const { path } of PLACEHOLDER_PROGRAMS) sorted[path] = 'coming';
  assert.equal(sorted['/hvbp/'], 'coming');
  // The physician-advisor page: a placeholder of its own kind (the section, not a program).
  sorted[PHYSICIAN_ADVISORS_PATH] = 'advisors';
  assert.equal(sorted['/hrrp/'], 'program');
  for (const [path, type] of Object.entries(sorted)) assert.equal(pageType(path), type, path);
  // The hub's methods page and the program's are different pages.
  assert.equal(pageType('/methods/'), 'policy');
  assert.equal(pageType('/hacrp/methods/'), 'methods');
});

test('pageType: a hospital\'s page across the programs is hubHospital only at a valid CCN\'s lowercase folder', () => {
  for (const ccn of ['990001', '99A001']) assert.equal(pageType(hospitalPathOf('hub', ccn)), 'hubHospital', ccn);
  for (const path of ['/hospital/', '/hospital/99A001/', '/hospital/12345/', '/hospital/9900011/', '/hospital/99-001/', '/hospital/990001/extra/', '/hospital/990001', '/hospitals/990001/'])
    assert.equal(pageType(path), null, path);
});

test('pageType: a Readmissions hospital page is a hospital only at a valid CCN\'s lowercase folder under /hrrp/hospital/, a place only at a known kind', () => {
  for (const ccn of ['990001', '99A001']) {
    assert.equal(pageType(hospitalPathOf('hrrp', ccn, { inHrrp: true })), 'hospital', ccn);
    assert.equal(pageProgram(hospitalPathOf('hrrp', ccn, { inHrrp: true })), 'hrrp', ccn);
  }
  for (const path of ['/hrrp/hospital/', '/hrrp/hospital/99A001/', '/hrrp/hospital/12345/', '/hrrp/hospital/9900011/', '/hrrp/hospital/990001/extra/', '/hrrp/hospital/990001', '/hrrp/hospitals/990001/', '/hrrp', '/hrrp/x/',
    '/hrrp/state/', '/hrrp/state/CA/', '/hrrp/county/x/', '/hrrp/state/ca/extra/'])
    assert.equal(pageType(path), null, path);
});

test('the family\'s address for a HACRP hospital page (web/site.js hospitalPathOf) is the one the HACRP site writes', () => {
  for (const ccn of ['990001', '99A001']) assert.equal(hospitalPathOf('hacrp', ccn), hospitalPath(ccn), ccn);
});

test('pageType: a path that matches no type is none (null)', () => {
  // A hospital's page is at its CCN in lowercase, and a place's at its key in lowercase.
  for (const path of ['/hvbp/x/', '/hvbp', '/hacrp/hospital/', '/hacrp/hospital/12345/', '/hacrp/hospital/9900011/', '/hacrp/hospital/99A001/', '/hacrp/county/x/',
    '/hacrp/state/', '/hacrp/state/CA/', '/new/', '/other.html', '/hacrp/hospital/990001/extra/', '/hacrp/state/ca/extra/'])
    assert.equal(pageType(path), null, path);
});

test('placeKind: a place page\'s kind, from its address; null for any other page', () => {
  assert.equal(placeKind('/hacrp/region/northeast/'), 'region');
  assert.equal(placeKind('/hacrp/division/south-atlantic/'), 'division');
  assert.equal(placeKind('/hacrp/state/ca/'), 'state');
  assert.equal(placeKind('/hacrp/metro/new-york-newark-jersey-city-ny-nj/'), 'metro');
  for (const path of ['/hacrp/', '/hacrp/state/', '/hacrp/state/CA/', '/hacrp/state/ca/extra/', '/hacrp/hospital/990001/']) assert.equal(placeKind(path), null, path);
});

test('pageProgram: the program id of a program-keyed page, null for every other page', () => {
  for (const path of ['/hacrp/', '/hacrp/methods/', '/hacrp/data/', '/hacrp/hospital/990001/', '/hacrp/state/ca/']) assert.equal(pageProgram(path), 'hacrp', path);
  for (const path of ['/hrrp/', '/hrrp/methods/', '/hrrp/data/', '/hrrp/hospital/990001/', '/hrrp/state/ca/']) assert.equal(pageProgram(path), 'hrrp', path);
  for (const path of ['/', '/404', '/methods/', '/hvbp/', '/hospital/990001/', '/new/', '/hacrp/state/CA/'])
    assert.equal(pageProgram(path), null, path);
  // Exactly the program-keyed types have a program.
  for (const path of ['/hacrp/', '/hacrp/methods/', '/hacrp/data/', '/hacrp/hospital/990001/', '/hacrp/state/ca/'])
    assert.ok(['program', 'methods', 'dictionary', 'hospital', 'place'].includes(pageType(path)), path);
  assert.deepEqual(PROGRAM_SITES.map((s) => s.id), ['hacrp', 'hrrp', 'work-requirement', 'team', 'sir']);
  // TEAM has a program page and Methods, nothing more.
  assert.deepEqual(['/team/', '/team/methods/'].map((path) => [pageType(path), pageProgram(path)]), [['program', 'team'], ['methods', 'team']]);
  for (const path of ['/team/data/', '/team/hospital/990001/', '/team/x/']) assert.equal(pageType(path), null, path);
  // The infections site (SIR) has a program page and Methods, nothing more; its program id is the site's, not the registry's.
  assert.deepEqual(['/infections/', '/infections/methods/'].map((path) => [pageType(path), pageProgram(path)]), [['program', 'sir'], ['methods', 'sir']]);
  for (const path of ['/infections/data/', '/infections/hospital/990001/', '/infections/state/ca/', '/infections/x/']) assert.equal(pageType(path), null, path);
  // The work requirement has a program page and Methods, nothing more.
  assert.deepEqual(['/work-requirement/', '/work-requirement/methods/'].map((path) => [pageType(path), pageProgram(path)]), [['program', 'work-requirement'], ['methods', 'work-requirement']]);
  for (const path of ['/work-requirement/data/', '/work-requirement/hospital/990001/', '/work-requirement/state/ca/', '/work-requirement/x/']) assert.equal(pageType(path), null, path);
});
