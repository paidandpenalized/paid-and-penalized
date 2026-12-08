// The infections page's per-hospital figures and download on the emitted file: a peer group no hospital is rated in, a
// hospital with no C. diff ratio, and a Maryland hospital HACRP scores. Rows are picked by property, never by name or CCN.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textOf } from '../../../pipeline/site/html.js';
import { hospitalsCsv } from '../web/csv.js';
import { fill, t } from '../web/copy.js';
import { loadAtlas, loadSir } from '../web/data.js';
import { fourFigure, sixFigure } from '../web/figures/peers.js';
import { worksheet } from '../web/figures/worksheet.js';
import { LEAD } from '../web/constants.js';
import { programView } from '../web/view.js';

const view = programView(loadSir(), { atlas: loadAtlas() });
const pick = (pred, what) => {
  const h = view.hospitals.find(pred);
  assert.ok(h, `the file has ${what}`);
  return h;
};
const opts = { n: 1, source: 'test' };

test('a peer group with no hospital rated on a measure: no median, said in words, and left out of the table', () => {
  let found = null;
  for (const h of view.hospitals) {
    const six = sixFigure(view.hospitals, h, opts);
    const empty = six.variants.flatMap((v) => v.rows.map((r) => ({ v, r }))).find(({ r }) => r.values.length === 0);
    if (empty) {
      found = { h, six, ...empty };
      break;
    }
  }
  assert.ok(found, 'a hospital in a group with no ratio on some measure');
  const { six, r } = found;
  assert.equal(r.median, null, 'no median');
  assert.equal(r.sub, t('peersSubNone'));
  assert.equal(r.medianTip, null);
  const figure = String(six.fig);
  assert.ok(figure.includes(t('peersSubNone')), 'the strip says so');
  // The table (and so its CSV) has a row for each group's measure with a median, and none for this one.
  const all = six.variants.flatMap((x) => x.rows);
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(figure)[1];
  assert.equal((body.match(/<tr[ >]/g) ?? []).length, all.filter((x) => x.median !== null).length);
  assert.ok(all.some((x) => x.median === null), 'one left out');
});

test('a hospital with no C. diff ratio: Figure 10\'s takeaway makes no comparison', () => {
  const h = pick((x) => (x.m[LEAD]?.sir ?? null) === null, 'a hospital with no C. diff ratio');
  const four = fourFigure(view.hospitals, h, opts);
  assert.equal(four.above, 0);
  const text = textOf(String(four.fig));
  assert.ok(text.includes(textOf(fill('fig10TakeawayNone', { name: h.name }))), 'the no-ratio takeaway');
  assert.ok(!text.includes('above the median'), 'no comparison');
});

test('a Maryland hospital HACRP scores: the worksheet and the CSV say the state\'s own system, not "no payment effect"', () => {
  const h = pick((x) => x.maryland, 'a Maryland hospital HACRP scores');
  const ws = textOf(String(worksheet(h, { meta: view.meta })));
  assert.ok(ws.includes(textOf(t('everyMaryland'))) && ws.includes(textOf(t('wsProgramsMarylandNote'))), 'the state\'s own system');
  assert.ok(!ws.includes(textOf(t('wsProgramsNone'))), 'not "No payment effect"');
  const csv = hospitalsCsv(view).split('\n');
  const head = csv[0].split(',');
  const col = head.findIndex((c) => c.startsWith('in_hacrp_fy'));
  const line = csv.find((l) => l.startsWith(`${h.ccn},`));
  assert.equal(line.split(',').at(col - head.length), 'scored (Maryland)', 'in_hacrp: scored (Maryland)');
  const other = pick((x) => !x.maryland && !x.inHacrp, 'a hospital outside HACRP elsewhere');
  assert.ok(!csv.find((l) => l.startsWith(`${other.ccn},`)).includes('scored (Maryland)'));
});
