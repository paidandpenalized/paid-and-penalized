// The home story's last two steps (hub/client/story/find.js, map.js): the peer line and the card a found hospital gets,
// in each way of grouping, on the data as the browser decodes it; the states' readout lines (normal and Maryland); and
// the state an address's #state= names. No hospital is named: rows are picked by property, or the example by its CCN.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BED_BAND_EDGES, PEER_MODES, bedBand, median, peerKey } from '../../engine/js/peers.js';
import { STATE_NAMES } from '../../engine/js/states.js';
import { fillCopy } from '../../web/render/components.js';
import { count } from '../../web/render/format.js';
import { hospitalPathOf, programById } from '../../web/site.js';
import { COPY as STORY_COPY } from '../client/story/copy.js';
import { cardModel, peerLine, statusModel } from '../client/story/find.js';
import { lineOf, stateFromHash } from '../client/story/map.js';
import { loadHub } from '../data.js';
import { stateLine, statesMap } from '../home/states.js';
import { COPY as HOSPITAL_COPY } from '../hospital/copy.js';
import { groupName, peersOf } from '../hospital/peers.js';
import { signedMoney, signedShareText } from '../hospital/text.js';
import { EXAMPLE_CCN, hubHospitals, stateTotals } from '../model.js';
import { decodedHub } from './helpers.js';

const hub = loadHub();
const server = hubHospitals(hub);
const { hospitals, byCcn, fy } = decodedHub(hub);
const example = byCcn.get(EXAMPLE_CCN);
const estimated = hospitals.filter((h) => h.est);

// The peer line as the hospital's peers in `mode` make it, worked out here the long way.
function expectedLine(h, mode, group) {
  const key = mode === 'state' ? h.state : mode === 'size' ? bedBand(h.beds) : h.teach;
  const of = mode === 'state' ? (x) => x.state : mode === 'size' ? (x) => bedBand(x.beds) : (x) => x.teach;
  const peers = estimated.filter((x) => of(x) === key);
  const cut = peers.filter((x) => x.est.net < 0).length;
  return `Of ${count(peers.length)} ${group}, ${count(cut)} take a net cut; the median is ${signedShareText(median(peers.map((x) => x.est.share)))}.`;
}

test('peerLine: the hospital\'s group in each way of grouping, counted, with its net cuts and median, in the hospital page\'s figures', () => {
  // The size groups in the words the hospital page uses (one wording for the smallest: "fewer than", ruling R36).
  const sizeOf = (band) => (band === 0 ? `fewer than ${count(BED_BAND_EDGES[0])} beds`
    : band === BED_BAND_EDGES.length ? `${count(BED_BAND_EDGES[band - 1])} beds or more`
      : `${count(BED_BAND_EDGES[band - 1])} to ${count(BED_BAND_EDGES[band] - 1)} beds`);
  const teachOf = { major: 'major teaching hospitals', minor: 'minor teaching hospitals', none: 'non-teaching hospitals' };
  // The example, and a hospital of each band and teaching status (picked by property).
  const picks = [example, ...[0, 1, 2, 3].map((b) => estimated.find((h) => bedBand(h.beds) === b)), ...['major', 'minor'].map((t) => estimated.find((h) => h.teach === t))];
  for (const h of picks) {
    assert.ok(h, 'a hospital with that property');
    assert.equal(peerLine(h, peersOf(estimated, h, 'state'), 'state'), expectedLine(h, 'state', `${STATE_NAMES[h.state]} hospitals`));
    assert.equal(peerLine(h, peersOf(estimated, h, 'size'), 'size'), expectedLine(h, 'size', `hospitals with ${sizeOf(bedBand(h.beds))}`));
    assert.equal(peerLine(h, peersOf(estimated, h, 'teach'), 'teach'), expectedLine(h, 'teach', teachOf[h.teach]));
  }
  // The brief's shape: "Of 117 Ohio hospitals, 81 take a net cut; the median is −0.47%."
  assert.match(peerLine(example, peersOf(estimated, example, 'state'), 'state'), /^Of [\d,]+ [A-Z][A-Za-z ]+ hospitals, [\d,]+ take a net cut; the median is [−+]?\d+\.\d+%\.$/);
});

test('groups: a hospital without a bed count or teaching status has no group there; every group holds the hospital', () => {
  const noTeach = { ...example, teach: null };
  const noBeds = { ...example, beds: null };
  assert.equal(peerKey(noTeach, 'teach'), null);
  assert.equal(peerKey(noBeds, 'size'), null);
  assert.equal(peersOf(estimated, noTeach, 'teach'), null);
  assert.equal(peersOf(estimated, noBeds, 'size'), null);
  assert.ok(peerKey(noBeds, 'state'));
  for (const mode of PEER_MODES) {
    const peers = peersOf(estimated, example, mode);
    assert.ok(peers.includes(example), mode);
    assert.ok(peers.every((x) => x.est), `${mode}: only hospitals with an estimate`);
  }
  assert.equal(groupName((key, values) => fillCopy(STORY_COPY, key, values), example, 'state'), `${STATE_NAMES[example.state]} hospitals`);
  // One set of group words: the story's are the hospital page's, in every way of grouping, for every size band.
  const story = (key, values) => fillCopy(STORY_COPY, key, values);
  const page = (key, values) => fillCopy(HOSPITAL_COPY, key, values);
  for (const band of [0, 1, 2, 3]) {
    const h = estimated.find((x) => bedBand(x.beds) === band);
    for (const mode of PEER_MODES) assert.equal(groupName(story, h, mode), groupName(page, h, mode), `band ${band}, ${mode}`);
  }
  // The browser's rows carry the build's bed count, so the band follows from it as the build's does.
  for (const h of hospitals) assert.equal(h.beds, server.find((x) => x.ccn === h.ccn).beds, h.ccn);
});

test('cardModel: the hospital\'s place, net, programs and peers; a hospital outside value-based purchasing reads "Not in this program", never $0', () => {
  const out = estimated.find((h) => !h.est.vbpListed && h.est.hrrpListed);
  assert.ok(out, 'a hospital not in value-based purchasing');
  const m = cardModel(out, peersOf(estimated, out, 'state'), 'state', fy);
  assert.equal(m.ccn, out.ccn);
  assert.equal(m.name, out.name);
  assert.equal(m.href, hospitalPathOf('hub', out.ccn));
  const vbp = m.rows.find((r) => r.key === 'programVbp');
  assert.deepEqual(vbp, { key: 'programVbp', label: 'Value-Based Purchasing', text: 'Not in this program', kind: 'na' });
  const hrrp = m.rows.find((r) => r.key === 'programHrrp');
  // Dollars as the hospital's own page prints them (−$3.2M), so the card and the page agree.
  assert.equal(hrrp.text, `${signedMoney(out.est.hrrp)} ${out.est.hrrp < 0 ? 'cut' : out.est.hrrp > 0 ? 'bonus' : 'no change'}`);
  assert.equal(m.usd, signedMoney(out.est.net));
  assert.equal(m.pct, signedShareText(out.est.share));
  assert.equal(m.pen, out.est.net < 0);
  assert.match(m.netWords, new RegExp(`^Estimated FY${fy} net `));
  assert.equal(m.peer, peerLine(out, peersOf(estimated, out, 'state'), 'state'));
  assert.match(m.place, new RegExp(`^${out.city}, ${out.state}\\. `));
  const said = JSON.stringify(m);
  for (const bad of ['NaN', 'undefined', 'Infinity', 'null']) assert.ok(!said.includes(bad), bad);
  // The example: in both programs, a size and a teaching status.
  const ex = cardModel(example, peersOf(estimated, example, 'size'), 'size', fy);
  assert.ok(ex.rows.every((r) => r.kind !== 'na'));
  // The hospital's own bed count, not its size group (the peer line names the group when the toggle picks size).
  assert.equal(ex.place, `${example.city}, ${example.state}. ${count(example.beds)} beds, non-teaching.`);
  assert.match(ex.peer, /^Of [\d,]+ hospitals with [\d,]+ to [\d,]+ beds, /);
  const small = estimated.find((h) => bedBand(h.beds) === 0);
  assert.equal(cardModel(small, [small], 'state', fy).place.split('. ')[1].split(',')[0], `${count(small.beds)} beds`);
  assert.match(cardModel(small, peersOf(estimated, small, 'size'), 'size', fy).peer, new RegExp(`^Of [\\d,]+ hospitals with fewer than ${count(BED_BAND_EDGES[0])} beds, `));
  // No bed count, no teaching status: the place says so without a gap.
  assert.equal(cardModel({ ...example, beds: null, teach: null }, [example], 'state', fy).place, `${example.city}, ${example.state}. Teaching status not reported.`);
  // A record without a city still has a place.
  assert.match(cardModel({ ...example, city: null }, [example], 'state', fy).place, new RegExp(`^${example.state}\\. `));
});

test('statusModel: a hospital without an estimate gets the card the hospital page gives it: its place, its status and why', () => {
  const maryland = hospitals.find((h) => h.status === 'maryland');
  const none = hospitals.find((h) => h.status === 'no-inputs');
  assert.ok(maryland && none, 'a Maryland hospital and one with no inputs');
  const md = statusModel(maryland, fy);
  assert.deepEqual(
    { ccn: md.ccn, name: md.name, status: md.status, why: md.why, href: md.href },
    { ccn: maryland.ccn, name: maryland.name, status: fillCopy(HOSPITAL_COPY, 'statusMaryland'), why: fillCopy(HOSPITAL_COPY, 'statusMarylandText'), href: hospitalPathOf('hub', maryland.ccn) },
  );
  assert.match(md.place, new RegExp(`^${maryland.city}, MD\\. `));
  const no = statusModel(none, fy);
  assert.equal(no.status, HOSPITAL_COPY.statusNoInputs);
  assert.equal(no.why, fillCopy(HOSPITAL_COPY, 'statusNoInputsText', { fy: String(fy) }));
  for (const m of [md, no]) {
    const said = JSON.stringify(m);
    for (const bad of ['NaN', 'undefined', 'Infinity', 'null', '$0']) assert.ok(!said.includes(bad), `${m.ccn}: ${bad}`);
  }
});

test('the states\' readout: each state\'s line as its title on the map (a normal state, and Maryland, which these programs do not adjust)', () => {
  const states = stateTotals(server);
  const map = statesMap({ shapes: hub.shapes, states });
  const titleOf = (code) => new RegExp(`<path class="st[^"]*" data-st="${code}"[^>]*><title id="smap-name-${code}">([^<]*)</title>`).exec(map)?.[1];
  const normal = [...states.values()].find((s) => !s.notInPrograms && s.n > 10).state;
  // A stand-in path as the page has it (its title's text), and a small state's button (its name).
  const path = (code) => ({ querySelector: (sel) => (sel === 'title' ? { textContent: titleOf(code) } : null), getAttribute: () => null });
  const button = (label) => ({ querySelector: () => null, getAttribute: (k) => (k === 'aria-label' ? label : null) });
  assert.equal(lineOf(path(normal)), stateLine(normal, states.get(normal)));
  assert.match(lineOf(path(normal)), new RegExp(`^${STATE_NAMES[normal]}: [\\d,]+ hospitals, net [−+]?\\d\\.\\d\\d% of pay, \\d+% take a net cut$`));
  assert.match(lineOf(path('MD')), /^Maryland: not adjusted by these programs\. Its [\d,]+ hospitals are paid under the state’s all-payer model\.$/);
  assert.equal(lineOf(button('Delaware: 6 hospitals')), 'Delaware: 6 hospitals');
  assert.equal(lineOf({ querySelector: () => null, getAttribute: () => null }), null);
});

test('stateFromHash: a fifty-state or DC code in #state=, in either case, else nothing', () => {
  assert.equal(stateFromHash('#state=OH'), 'OH');
  assert.equal(stateFromHash('#state=oh'), 'OH');
  assert.equal(stateFromHash('#state=MD'), 'MD');
  assert.equal(stateFromHash('#state=DC'), 'DC');
  for (const bad of ['', '#', '#state=', '#state=PR', '#state=XX', '#state=OHI', '#state=O', '#state=<img src=x>', '#state=OH&state=TX', '#step-states', '#STATE=OH', '#state=%4F%48', null, undefined]) {
    assert.equal(stateFromHash(bad), null, String(bad));
  }
});

// The story names a program as the header, the footer and the directory do: the registry's name (its script carries its
// own copy, so the registry's words are checked here, not read there). A phone's shorter gate name is a cut of it.
test('the story\'s program names are the registry\'s: the gates (name and abbreviation), their short forms and the card\'s rows', () => {
  for (const [key, id] of [['Hrrp', 'hrrp'], ['Hac', 'hacrp'], ['Vbp', 'hvbp']]) {
    const { name, ab } = programById(id);
    assert.equal(STORY_COPY[`gate${key}`], `${name} (${ab})`, key);
    assert.equal(STORY_COPY[`program${key}`], name, key);
    const short = STORY_COPY[`gate${key}Short`];
    assert.ok(short === name || name.startsWith(short.replace(/\.$/, '')), `${key}: "${short}" is ${name}, or a cut of it`);
  }
});
