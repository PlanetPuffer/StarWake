// The Bastion's plates as they are drawn on every ship you can fly (src/gen/shipkit/boltplates.js): whole, close to the hull, clear of
// what fires, no moving part and no mesh more, and each to be shot off by itself (the capital tab's design, "Bolt-on armour").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BOLTED, STOCKS } from '../src/gen/shipkit/kit.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { wornPalette } from '../src/gen/palettes.js';
import { get, specOf } from '../src/render/kitbuild.js';
import { buildPlayerShip } from '../src/render/playership.js';
import { PLATES, placeOf } from '../src/sim/boltarmour.js';

const IDS = Object.keys(PLATES), item = (id) => ({ id, level: 5 });
const planOf = (id, plated) => ({ ...planShip(createRng(3), id, null, { primary: item('pulse'), secondarySlots: 2, secondaries: ['seeker', 'swarm'].map(item), moduleSlots: 1, modules: [item('drone')], turrets: 2 }), plated });
const roundOf = (i) => (BOLTED + i) * 16 + 1;

/** The corners of plate `i` of built ship `b`, stood as its parts are. */
function cornersOf(b, i) {
  const { position, round } = b.geometry.attributes, out = [];
  for (let v = 0; v < round.count; v++) if (round.getX(v) === roundOf(i)) out.push([position.getX(v), position.getY(v), position.getZ(v)]);
  return out;
}

for (const id of IDS) {
  test(`the ${id}'s plates: each there, close to it, and out of the way of its guns`, () => {
    const bare = get(specOf(planOf(id, false)), true), b = get(specOf(planOf(id, true)), true);
    assert.equal(b.parts.length, bare.parts.length, 'no moving part more');
    assert.deepEqual(b.muzzles(b.act), bare.muzzles(bare.act));
    const [least, most] = ROLE_RADIUS[id], middle = (least + most) / 2, n = 2 * PLATES[id].length;
    assert.ok(BOLTED + n <= STOCKS);
    bare.geometry.computeBoundingBox();
    const top = bare.geometry.boundingBox.max.y;
    for (let i = 0; i < n; i++) {
      const at = cornersOf(b, i), mean = [0, 1, 2].map((a) => at.reduce((s, p) => s + p[a], 0) / at.length), [x, z] = placeOf(id, middle, i);
      assert.ok(at.length > 300, `plate ${i} is drawn`);
      assert.ok(Math.hypot(mean[0] - x, mean[2] - z) < 0.16 * middle, `plate ${i} is where the sim has it: ${mean} for ${[x, z]}`);
      for (const [px, py, pz] of at) {
        assert.ok(Math.hypot(px, py, pz) < middle * 1.12, `plate ${i} stands out ${Math.hypot(px, py, pz) / middle}`);
        assert.ok(py < top + 0.12 * middle, `plate ${i} stands up ${(py - top) / middle}`);
        for (const [mx, my, mz] of bare.muzzles(bare.act)) assert.ok(pz > mz || Math.hypot(px - mx, py - my) > 0.05 * middle, `plate ${i} is before a gun`);
      }
    }
  });
}

test('one shot off is not drawn, what it was goes with it alone, and its clamps stay', () => {
  const plan = planOf('wayfarer', true), ship = buildPlayerShip(plan, wornPalette(createRng(3), 'hegemony')), { userData } = ship;
  const hull = ship.children[0].children[0].children[0], { geometry } = hull, takes = userData.plate(2);
  let some = 0, stay = 0;
  for (let t = 0; t < geometry.attributes.round.count / 3; t++) {
    const round = geometry.attributes.round.getX(t * 3);
    if (takes(geometry, t)) { some++; assert.equal(round, roundOf(2)); } else if (round === -1) stay++;
  }
  assert.ok(some > 100 && stay > 100);
  const stocks = hull.material.uniforms?.uStock?.value ?? hull.material.userData.u.uStock.value;
  userData.setPlates([1, 0.4, 0, 1, 1, 1]);
  assert.deepEqual(stocks.slice(BOLTED), [1, 1, 0, 1, 1, 1]);
  userData.dispose();
});
