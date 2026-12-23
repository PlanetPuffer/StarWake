import test from 'node:test';
import assert from 'node:assert/strict';
import { startingProgress } from '../src/sim/progress.js';
import { squadPicker, warPages } from '../src/ui/squadmodel.js';
import { broodFile } from '../src/ui/broodmodel.js';
import { broodOf } from '../src/sim/brood.js';
import { messageFor } from '../src/ui/messages.js';

const bloom = () => ({ ...startingProgress(5), side: 'bloom' });

test("a Bloom pilot's squadron page is the brood, two flying of three", () => {
  const v = squadPicker(bloom());
  assert.equal(v.title, 'Brood');
  assert.equal(v.rows.length, 3);
  assert.equal(v.rows.filter((r) => r.flies).length, 2);
  assert.equal(v.rows[2].disabled, true);
  assert.deepEqual(warPages(bloom())[1], { id: 'squadron', title: 'Brood', count: '2/2' });
});

test('a regrowing one says how long, and its file keeps its record', () => {
  const p = bloom(), brood = broodOf(p);
  p.brood = [{ ...brood[0], regrow: 2, fallen: 1 }, ...brood.slice(1)];
  assert.equal(squadPicker(p).rows[0].note, 'REGROWING · 2 SECTORS');
  assert.ok(broodFile(p, brood[0].id).lines.find(([k]) => k === 'Record')[1].includes('fallen once'));
});

test("what a creature does is news, not speech", () => {
  const m = messageFor({ type: 'brood', what: 'down', text: 'Vael is down. It will regrow.' }, {});
  assert.equal(m.news.text ?? m.news.line, 'Vael is down. It will regrow.');
});
