// How the Switchblade is drawn (gen/shipkit/switchblade.js): its wings where the sim has them, its guns in them, its shots
// from its guns' mouths, its flesh and its wreck in the stance it stands in, and folded as it jumps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { createRng } from '../src/core/rng.js';
import { wornPalette } from '../src/gen/palettes.js';
import { planShip } from '../src/gen/shipplan.js';
import { PRIMARIES, SECONDARIES } from '../src/gen/shipkit/arsenal.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { createActors } from '../src/render/actors.js';
import { get, kitScale, specOf } from '../src/render/kitbuild.js';
import { buildShipMesh } from '../src/render/ships.js';
import { cutMesh } from '../src/render/wreckage.js';
import { gunLocal } from '../src/sim/pivots.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { DT } from './simkit.js';

stubCanvas();
const V = THREE.Vector3;
const item = (id) => id && { id, level: 5 };
const loadout = (primary, secondaries = []) => ({ primary: item(primary), secondarySlots: 2, secondaries: secondaries.map(item), shield: item('bulwark'), moduleSlots: 1, modules: [item('repair')] });
const planned = (primary = 'pulse', secondaries = ['seeker', 'flak']) => planShip(createRng(3), 'switchblade', null, loadout(primary, secondaries));
const STANCES = [0, 0.25, 0.5, 0.75, 1];

/** Every corner of `built` with its wings `act` open, in its plan's units, by slot ('hull', 'primary', …). */
function stood(plan, built, act) {
  const { position, part } = built.geometry.attributes, moves = createMoves(built.parts), scale = kitScale(plan);
  moves.set(restState(act));
  const slots = Object.entries(built.ranges), out = Object.fromEntries(slots.map(([s]) => [s, []]));
  for (const [slot, spans] of slots) for (const [from, to] of spans) for (let c = from * 3; c < to * 3; c++) out[slot].push(moves.carry(new V().fromBufferAttribute(position, c), part.getX(c)).multiplyScalar(scale));
  return out;
}
const widest = (points) => points.reduce((n, p) => Math.max(n, Math.abs(p.x)), 0);

test('folded it is less than half as wide as open, and no wing, gun or missile ever leaves its sphere', () => {
  for (const [primary, secondaries] of [['rail', ['swarm', 'lance']], ['scatter', ['penetrator', 'siegemortar']], ['massdriver', ['mines', 'emp']]]) {
    const plan = planned(primary, secondaries), built = get(specOf(plan), true), wide = {};
    for (const act of STANCES) {
      const all = Object.values(stood(plan, built, act)).flat();
      wide[act] = widest(all);
      const far = Math.sqrt(all.reduce((n, p) => Math.max(n, p.lengthSq()), 0));
      assert.ok(far <= plan.radius, `${primary}, ${act} open: ${far.toFixed(2)} of ${plan.radius.toFixed(2)}`);
    }
    assert.ok(wide[0] < 0.5 * wide[1], `${primary}: ${wide[0].toFixed(2)} folded, ${wide[1].toFixed(2)} open`);
  }
});

test('every gun and missile is set into its wing, not stood on it, whichever way the wing stands', () => {
  for (const id of [...Object.keys(PRIMARIES), ...Object.keys(SECONDARIES)]) {
    const gun = id in PRIMARIES, slot = gun ? 'primary' : 'secondary-1', plan = planned(gun ? id : 'pulse', gun ? [] : [id]), built = get(specOf(plan), true);
    const bare = new THREE.Box3();
    for (const act of STANCES) {
      const at = stood(plan, built, act), box = new THREE.Box3().setFromPoints(at[slot].filter((p) => p.x > 0));
      // The wing where the weapon is: what of the hull stands in the weapon's own footprint, outboard of the scales.
      const under = at.hull.filter((p) => p.x > box.min.x - 0.1 && p.x < box.max.x + 0.1 && p.z > box.min.z - 0.1 && p.z < box.max.z + 0.1);
      bare.setFromPoints(under);
      const sunk = gun ? bare.max.y - box.min.y : box.max.y - bare.min.y; // a gun from the top, a missile from below
      assert.ok(sunk > 0.25 * (box.max.y - box.min.y), `${id}, ${act} open: ${sunk.toFixed(2)} of ${(box.max.y - box.min.y).toFixed(2)} in the wing`);
    }
  }
});

test("its shots leave its drawn guns' mouths, on the side the sim fired from, folded, half way and open", () => {
  const plan = planned(), mesh = buildShipMesh(plan, wornPalette(createRng(2), null)), out = new V(), seen = new V(), scale = kitScale(plan);
  for (const t of STANCES) {
    mesh.userData.fly(DT, { ...restState(), wings: t });
    const mouths = get(specOf(plan), true).muzzles(t);
    for (const g of plan.guns.keys()) {
      gunLocal({ plan, wings: { t } }, g, out);
      mesh.userData.muzzle(out, seen);
      const drawn = mouths.find(([x]) => Math.sign(x) === Math.sign(out.x));
      assert.ok(Math.hypot(seen.x - drawn[0] * scale, seen.y - drawn[1] * scale) < 1e-9, `gun ${g}, ${t} open`);
      if (t === 0 || t === 1) assert.ok(Math.hypot(seen.x - out.x, seen.y - out.y) < 0.1, `gun ${g}, ${t} open: where the sim has it`);
    }
  }
});

test("a Bloom pilot's flesh swings with the blades it grows on", () => {
  const plan = planShip(createRng(3), 'switchblade', null, loadout('pulse', ['seeker'])), built = get({ ...specOf(plan), growth: true }, true);
  const { part } = built.geometry.attributes, bare = get({ ...specOf(plan), growth: false }, true);
  assert.ok(built.geometry.attributes.position.count > bare.geometry.attributes.position.count, 'it grows');
  const from = bare.ranges.hull[0][1] * 3, to = built.ranges.hull.reduce((n, [, b]) => Math.max(n, b), 0) * 3, riders = new Set(); // what the hull has over the bare one's
  for (let c = from; c < to; c++) riders.add(part.getX(c));
  assert.ok([...riders].some((k) => k >= 0), `some on a moving part: ${[...riders]}`);
});

test('hurt, it burns from its hull, never from where an open wing was', () => {
  for (const [gun, under] of [['pulse', ['seeker', 'flak']], ['rail', ['swarm', 'lance']], ['massdriver', ['seeker']]]) for (let id = 0; id < 12; id++) {
    const plan = planShip(createRng(id), 'switchblade', null, loadout(gun, under)), built = get(specOf(plan), true), { wounds } = buildShipMesh(plan, wornPalette(createRng(2), null), { seed: id }).userData;
    assert.equal(wounds.length, 3);
    for (const act of [0, 1]) {
      const drawn = Object.values(stood(plan, built, act)).flat();
      for (const w of wounds) assert.ok(drawn.some((p) => p.distanceTo(w) < 0.8), `${gun}, ship ${id}, ${act} open: ${w.toArray().map((v) => v.toFixed(1))}`);
    }
  }
});

test('its wreck is cut in the stance it died in', () => {
  const width = (act) => {
    const mesh = buildShipMesh(planned(), wornPalette(createRng(2), null));
    mesh.userData.fly(DT, { ...restState(), wings: act });
    mesh.userData.setEngines(1); // which stands its parts, as each frame does
    const g = cutMesh(mesh, [{ seed: new V(), center: new V() }], 1)[0];
    g.computeBoundingBox();
    return g.boundingBox.max.x - g.boundingBox.min.x;
  };
  const [folded, open] = [width(0), width(1)];
  assert.ok(folded < 0.55 * open, `${folded.toFixed(2)} folded, ${open.toFixed(2)} open`);
});

test('drawn as the sim has its wings, and folding as it is taken into a jump, when the sim has stopped', () => {
  const sim = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout({}), ship: shipStats({ ...startingProgress(1), ship: 'switchblade' }, 'switchblade') }), actors = createActors(sim, new THREE.Group());
  const draw = (dt) => { actors.sync(dt, 1, sim.time); actors.draw(dt, new THREE.PerspectiveCamera(60, 2, 0.1, 5000), 800); };
  const state = () => actors.poseOf(sim.player).userData.state.act;
  for (const t of [1, 0.3]) {
    sim.player.wings.t = t;
    draw(DT);
    assert.equal(state(), t);
  }
  sim.player.wings.t = 1;
  draw(DT);
  sim.phase = 'warped';
  draw(0.1);
  assert.ok(state() < 1 && state() > 0.5, `on its way: ${state()}`);
  for (let i = 0; i < 30; i++) draw(1 / 30);
  assert.equal(state(), 0);
});
