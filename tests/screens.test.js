import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controlKeys, sideCards } from '../src/ui/screens.js';
import { startingProgress } from '../src/sim/progress.js';
import { wornPalette } from '../src/gen/palettes.js';
import { createRng } from '../src/core/rng.js';
import { SIDES } from '../src/sim/sides.js';

test("the controls list names the secondary and module keys of every slot a ship has, and the consumables' keys", () => {
  const k = controlKeys();
  assert.deepEqual({ secondaries: k.secondaries, modules: k.modules, ability: k.ability, consumables: k.consumables }, { secondaries: '1 / 2 / 3 / 4 · wheel', modules: 'Q / E / C', ability: 'X', consumables: 'F / R' });
});

test("the side-choice screen offers the three playable sides: their look, how they fight, their refit and standing", () => {
  const progress = { ...startingProgress(1), standing: { hegemony: { points: 12 } } };
  const cards = sideCards(progress);
  assert.deepEqual(cards.map((c) => c.id), ['compact', 'hegemony', 'bloom']);
  assert.equal(cards[2].refit, SIDES.bloom.refitLine);
  const [compact, hegemony] = cards;
  assert.equal(compact.name, 'Meridian Compact');
  assert.match(compact.blurb, /ivory hulls, azure stripes/);
  assert.equal(compact.fights, 'Fights in formation and at range, behind heavy shields, with energy weapons.');
  assert.equal(compact.refit, '+15% shield, −10% hull; energy weapons +5%.');
  assert.equal(hegemony.standing, 'Corporal · 12 standing · Sergeant at 30');
  assert.equal(compact.standing, 'Recruit · 0 standing · Corporal at 10');
  const paint = new Set(Array.from({ length: 40 }, (_, seed) => wornPalette(createRng(seed), 'hegemony').body));
  assert.equal(hegemony.swatches.length, 3, 'body, trim and lights');
  assert.ok(hegemony.swatches.every((c) => /^#[0-9a-f]{6}$/.test(c)));
  assert.ok(paint.has(parseInt(hegemony.swatches[0].slice(1), 16)), 'its swatch is its paint');
});
