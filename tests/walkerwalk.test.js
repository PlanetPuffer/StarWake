import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { hullGap } from '../src/sim/boss.js';
import { solidBounds, solidGap, solidSpread } from '../src/sim/solids.js';
import { BEAT, WALKER_ODDS, alongBeat, drawnOn, hasWalker, planBeat, shapesFor } from '../src/gen/walkerpath.js';
import { createTerrain, planSurface } from '../src/gen/terrain.js';
import { LANDMARKS } from '../src/gen/landmarks.js';

const STILL = { aimDir: new Vector3(0, 0, -1), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, brake: false, fire: false, secondary: false, select: null, modules: [] };
const surface = (seed, biome, over = {}, number = 8, walker = null) => createSim({ seed, sector: { number, curve: number, boss: null, stage: 'surface', planet: true, ...over }, surface: { biome, walker, airfield: false } });
const SEEDS = { rocky: [8, 11, 16, 24], forest: [1, 2, 3, 4, 6, 7], ice: [1, 2, 3, 4, 6, 7] }; // whose surfaces at sector 8 have one
const GENTLE = [8, 10, 12]; // rock with ground gentle enough for a gantry
/** The first `n` of `biome`'s surfaces with a walker, `walker` if asked for; where none walks alone in the game it is asked for by its shape, as a debug key does. */
function* walked(biome, n, walker = null) {
  for (const seed of (walker === 'gantry' && biome === 'rocky' ? GENTLE : SEEDS[biome]).slice(0, n)) {
    const sim = surface(seed, biome, {}, 8, walker ?? (biome === 'forest' ? null : shapesFor(seed, 'compact', biome)[0]));
    assert.ok(sim.walker, `${biome} ${seed} has none`);
    yield sim;
  }
}
const drained = (sim) => { sim.drainEvents(); return sim; };

test('one comes from sector 5, on half of the forest surfaces, never on others: where there are front lines they come with an army alone', () => {
  let has = 0;
  for (let seed = 1; seed <= 600; seed++) {
    if (hasWalker(seed, 5, 'forest')) has++;
    assert.ok(!hasWalker(seed, 4, 'forest') && !['desert', 'rocky', 'ice', 'ocean', 'city', 'lava', 'alien'].some((biome) => hasWalker(seed, 9, biome)));
  }
  assert.ok(Math.abs(has / 600 - WALKER_ODDS) < 0.06, `${has} of 600`);
});

test('never with a convoy, nor on ground the Bloom holds; and all else on the planet stands as it would without it', () => {
  let convoys = 0, walkers = 0;
  for (let seed = 1; seed <= 60 && !(convoys && walkers > 4); seed++) {
    if (!hasWalker(seed, 8, 'forest')) continue;
    const sim = surface(seed, 'forest');
    if (sim.convoy) { convoys++; assert.ok(!sim.walker, 'a walker with a convoy'); continue; }
    assert.equal(surface(seed, 'forest', { territory: { kind: 'rival', sides: ['bloom'] } }).walker ?? null, null);
    if (!sim.walker) continue;
    walkers++;
    const less = surface(seed, 'forest', {}, 4); // (too soon for one)
    assert.equal(less.walker ?? null, null);
    assert.equal(sim.walker.side, sim.walker.body.side);
    // The same planet with the lot against it: every ship placed before the walker is the same.
    const own = sim.enemies.filter((e) => !e.role.startsWith('walker'));
    assert.ok(own.every((e) => e.id < sim.walker.body.id || e.role === 'mimic'));
  }
  assert.ok(convoys > 0 && walkers > 4, `${convoys} with convoys, ${walkers} with walkers`);
});

test('a dead one lies only where none walks alone', () => {
  const dead = Object.keys(LANDMARKS).filter((biome) => LANDMARKS[biome].includes('walker'));
  assert.ok(dead.length > 0);
  for (const biome of dead) for (let seed = 1; seed <= 200; seed++) assert.ok(!hasWalker(seed, 9, biome), `${biome}, seed ${seed}`);
});

test('its beat keeps its distances: from where you arrive, from every target, from all that stands there', () => {
  for (const biome of ['rocky', 'forest', 'ice']) for (const sim of walked(biome, 6)) {
    const { beat } = sim.walker, at = { x: 0, z: 0 };
    assert.ok(beat.length >= BEAT.least && beat.length <= BEAT.most, `${beat.length} long`);
    let near = Infinity;
    for (let s = 0; s <= beat.length; s += 15) {
      alongBeat(beat, s, at);
      near = Math.min(near, Math.hypot(at.x, at.z));
      for (const e of sim.enemies) if (e.required) assert.ok(Math.hypot(at.x - e.flight.position.x, at.z - e.flight.position.z) >= BEAT.targets - 5);
      if (sim.landmark) assert.ok(Math.hypot(at.x - sim.landmark.x, at.z - sim.landmark.z) > sim.landmark.reach + 110);
    }
    assert.ok(near >= BEAT.near - 5 && near <= BEAT.far, `${near} from where you arrive`);
  }
});

test('walking, every foot that is down is on the ground, and its body, legs and gun touch nothing', () => {
  for (const biome of ['rocky', 'forest', 'ice']) for (const shape of drawnOn(biome)) for (const sim of walked(biome, 3, shape)) {
    const { walker: w, terrain } = sim, dt = 1 / 30, p = new Vector3(), from = { ...w.beat.places[0] };
    let far = 0, worst = 0;
    for (let i = 0; i < 30 * 220; i++) {
      w.step(dt);
      far = Math.max(far, Math.hypot(w.gait.pos[0] - from.x, w.gait.pos[2] - from.z));
      if (i % 30) continue;
      for (const l of w.gait.legs) {
        assert.ok(l.foot[1] >= terrain.surfaceAt(l.foot[0], l.foot[2]) - 0.01, 'a foot in the ground');
        if (l.t >= 1) assert.ok(Math.abs(l.foot[1] - terrain.surfaceAt(l.foot[0], l.foot[2])) < 0.5, 'a foot off the ground');
        const a = [0, 1, 2].map((k) => l.knee[k] - l.hip[k]), b = [0, 1, 2].map((k) => l.ankle[k] - l.knee[k]);
        worst = Math.max(worst, Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))));
      }
      const solids = w.body.hull.solids, own = w.plan.body.length, gun = w.plan.barrel ? solids.at(-1) : null;
      for (let x = -200; x <= 200; x += 40) for (let z = -200; z <= 200; z += 40) { // the ground under it, against its body and its barrel
        p.set(x, terrain.surfaceAt(w.gait.pos[0] + x, w.gait.pos[2] + z) - w.gait.pos[1], z);
        for (let k = 0; k < own; k++) if (solidGap(solids[k], p) <= 0) assert.fail('its body in the ground');
        if (gun && solidGap(gun, p) <= 0) assert.fail('its gun in the ground');
      }
      for (const prop of sim.props) for (const s of prop.spheres) if (s.radius > 6) {
        p.set(...s.pos);
        if (p.distanceTo(w.body.flight.position) < 260 && s.radius > 12 && hullGap(w.body, p) < s.radius * 0.3) assert.fail('it walks into a rock');
      }
    }
    assert.ok(far > w.beat.length * 0.6, `it went ${far.toFixed(0)} of ${w.beat.length}`);
    assert.ok(worst < 2.6, `a knee bent ${worst.toFixed(2)}`);
  }
});

test('to the bit the same from a seed, and its parts are where it stands them', () => {
  const [a] = walked('forest', 1), b = surface(a.seed, 'forest');
  for (let i = 0; i < 600; i++) { drained(a).step(1 / 60, STILL); drained(b).step(1 / 60, STILL); }
  assert.deepEqual(a.walker.gait, b.walker.gait);
  assert.deepEqual(a.walker.body.hull.solids.map((s) => [s.center, s.turn]), b.walker.body.hull.solids.map((s) => [s.center, s.turn]));
  a.walker.knees.forEach((e, i) => assert.deepEqual(e.flight.position.toArray(), a.walker.gait.legs[i].knee));
  assert.ok(a.enemies.includes(a.walker.core));
});

test('it is no objective: the sector clears with it untouched', () => {
  const [sim] = walked('forest', 1);
  assert.ok(![...sim.walker.knees, sim.walker.core].some((e) => e.objective || e.required));
  assert.equal(sim.objective.total, sim.enemies.filter((e) => e.objective).length);
});

test('its ground has a beat for it on nearly every desert, ice and forest field', () => {
  for (const [shape, biome, least] of [['siege', 'desert', 0.85], ['siege', 'ice', 0.85], ['siege', 'rocky', 0.12], ['siege', 'forest', 0.85], ['keep', 'forest', 0.85], ['gantry', 'forest', 0.85], ['keep', 'desert', 0.85], ['keep', 'ice', 0.85], ['keep', 'rocky', 0.4], ['gantry', 'desert', 0.85], ['gantry', 'rocky', 0.12]]) {
    let n = 0;
    for (let seed = 1; seed <= 24; seed++) if (planBeat(createTerrain(planSurface(seed, biome)), seed, [shape], { start: { x: 0, z: 0 }, targets: [], clear: [] })) n++;
    assert.ok(n / 24 >= least, `${shape} on ${biome}: ${n} of 24`);
  }
});

test('the gate opens clear of its beat, and it walks on after', () => {
  const sim = surface(1, 'forest');
  sim.player.flight.position.set(sim.walker.gait.pos[0], sim.walker.gait.pos[1] + 150, sim.walker.gait.pos[2]);
  const at = { x: 0, z: 0 };
  sim.killAllEnemies();
  for (let i = 0; i < 60 * 20 && !sim.gate; i++) { drained(sim).step(1 / 60, STILL); sim.player.flight.position.set(sim.walker.gait.pos[0], sim.walker.gait.pos[1] + 150, sim.walker.gait.pos[2]); }
  assert.ok(sim.gate, 'no gate');
  for (let s = 0; s <= sim.walker.beat.length; s += 30) { alongBeat(sim.walker.beat, s, at); assert.ok(Math.hypot(sim.gate.pos.x - at.x, sim.gate.pos.z - at.z) > sim.walker.body.radius); }
});

test('its hull, moved in place, is the hull made new of the same solids', () => {
  const [sim] = walked('ice', 1), { hull } = sim.walker.body;
  for (let i = 0; i < 400; i++) sim.walker.step(1 / 30);
  const min = new Vector3(Infinity, Infinity, Infinity), max = min.clone().negate();
  for (const s of hull.solids) solidBounds(s, min, max);
  assert.ok(hull.min.distanceTo(min) < 1e-9 && hull.max.distanceTo(max) < 1e-9);
  assert.ok(Math.abs(hull.spread - Math.max(...hull.solids.map(solidSpread))) < 1e-9);
  assert.equal(hull.reach, Math.max(...hull.solids.map((s) => s.center.length() + s.extent)));
  for (const leaf of hull.clusters.leaves) for (const s of leaf.solids) {
    const lo = leaf.min.clone(), hi = leaf.max.clone();
    solidBounds(s, lo, hi);
    assert.ok(lo.distanceTo(leaf.min) < 1e-9 && hi.distanceTo(leaf.max) < 1e-9, 'a solid out of its cluster');
  }
});
