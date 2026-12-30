// A warden (src/sim/warden.js) on thirty surfaces and more of every kind of ground it lives on: thrown as a whirlwind throws,
// it comes back; and it goes for you when you are the one that hurts it. warden.test.js asks the rest of a few surfaces.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { SPOUT_LIFT } from '../src/sim/hazards.js';
import { WARDEN } from '../src/sim/warden.js';
import { sample } from './sample.js';
import { surfaceSim } from './surfacekit.js';
import { before, flyOn, inSight, wardenOf } from './wardenkit.js';

const GROUNDS = { rocky: 45, forest: 60, desert: 45, ice: 45, lava: 55, ocean: 55, alien: 45, city: 85 }; // so many seeds of each, for 30 wardens
const UP = new Vector3(0, 1, 0), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const up = (sim, one) => one.flight.position.y - sim.terrain.surfaceAt(one.flight.position.x, one.flight.position.z);

/** The first way of eight round `one`, from the `first` on, that a throw carries it clear of the ground and of what stands on it, or null with something every way. */
function openWay(sim, one, first) {
  const from = one.flight.position, ways = Array.from({ length: 8 }, (_, i) => new Vector3(1, 0, 0).applyAxisAngle(UP, ((first + i) * Math.PI) / 4)), at = new Vector3(), near = [], ground = sim.terrain.air ?? sim.terrain; // (trees and all)
  return ways.find((way) => {
    for (let t = 0.05; t < 2; t += 0.05) {
      at.copy(from).addScaledVector(way, (SPOUT_LIFT / 2) * t).setY(from.y + SPOUT_LIFT * t - 15 * t * t);
      for (const side of [-14, 0, 14]) if (at.y < ground.surfaceAt(at.x - way.z * side, at.z + way.x * side) + 14) return false;
      near.length = 0;
      sim.obstacleGrid?.query(at, 40, near);
      if (near.some((o) => o.alive !== false && o.pos.distanceTo(at) < o.radius + 14)) return false;
    }
    return true;
  }) ?? null;
}

/** One warden's: seconds till it is back for good, how high it went, the least room under it; and whom it was on, hurt by you. */
const flown = sample('wardens', Object.entries(GROUNDS).flatMap(([biome, n]) => Array.from({ length: n }, (_, i) => ({ biome, seed: i + 1 }))), ({ biome, seed }) => {
  const sim = surfaceSim({ biome, number: 8, seed, wing: true }), one = wardenOf(sim);
  if (!one) return null;
  sim.invincible = true;
  for (const e of sim.enemies) if (e !== one) e.alive = false;
  for (const spout of sim.hazards?.spouts ?? []) Object.assign(spout, { x: 1e5, z: 1e5 }); // (no other throws it)
  if (sim.hazards) sim.hazards.storms.length = 0; // nor does sand hide you
  const { post, site } = one.ai, p = one.flight.position, v = one.flight.velocity, wing = [...sim.wing];
  for (const w of wing) w.dmg.hull = w.dmg.hullMax = 1e9;
  const out = new Vector3(post.x - site.x, 0, post.z - site.z).setLength(900), far = { at: p.clone().add(out).setY(p.y + 200), vel: new Vector3(), look: p }, away = () => { for (const w of wing) w.flight.position.copy(far.at); };
  away();
  flyOn(sim, 1, () => far, away);
  const way = openWay(sim, one, seed), run = { open: way !== null, back: null, top: 0, least: 1e9, rose: false };
  if (way) {
    v.addScaledVector(way, SPOUT_LIFT / 2);
    v.y = SPOUT_LIFT;
    flyOn(sim, 15, () => far, (_, t) => {
      away();
      const room = up(sim, one);
      [run.top, run.least, run.rose] = [Math.max(run.top, room), Math.min(run.least, room), run.rose || one.ai.up];
      run.back = room < 22 && flat(p, post) < 12 ? run.back ?? t : null;
    });
    run.whole = one.alive && one.dmg.hull === one.dmg.hullMax;
  }
  // Your wing where it looks, and then you among them, hurting it.
  one.alive = true;
  const places = wing.map((_, i) => before(sim, one, { turn: i * 0.25 })), stand = () => wing.forEach((w, i) => { w.flight.position.copy(inSight(sim, one, places[i])); w.flight.velocity.set(0, 0, 0); });
  flyOn(sim, 4, () => far, stand);
  run.mate = wing.includes(one.ai.quarry);
  const at = places[0].clone().sub(p).setY(0).normalize().applyAxisAngle(UP, 1.6).multiplyScalar(60).add(places[0]);
  flyOn(sim, 4, () => ({ at: inSight(sim, one, at), vel: new Vector3(), look: p }), () => { stand(); one.harm = new Map([[sim.player.id, { amount: 20, at: sim.time }]]); run.off = Math.max(run.off ?? 0, flat(p, site)); });
  run.you = one.ai.quarry === sim.player || one.ai.quarry === null;
  return run;
});

/** The runs of `biome` with a warden, by seed; there are thirty. */
function of(biome) {
  let k = 0;
  const all = Object.entries(GROUNDS).flatMap(([ground, n]) => Array.from({ length: n }, (_, i) => ({ ground, seed: i + 1, run: flown()[k++] }))).filter((r) => r.ground === biome && r.run);
  assert.ok(all.length >= 30, `${biome}: ${all.length} wardens`);
  return all;
}

for (const biome of Object.keys(GROUNDS)) {
  test(`${biome}: thrown up beside its post it is back there within 15 seconds, whole, off the ground all the way, and rises for nobody`, () => {
    const thrown = of(biome).filter(({ run }) => run.open);
    assert.ok(thrown.length >= 30, `${thrown.length} with an open way`);
    for (const { seed, run } of thrown) {
      const said = `seed ${seed}: ${JSON.stringify(run)}`;
      assert.ok(run.top > 100 && run.least > 6, said);
      assert.ok(run.back !== null, said);
      assert.ok(run.whole && !run.rose, said);
    }
  });

  test(`${biome}: it goes for a wingman with you far off, and for you among them when it is you that hurts it`, () => {
    for (const { seed, run } of of(biome)) assert.ok(run.mate && run.you && run.off <= WARDEN.leash, `seed ${seed}: ${JSON.stringify(run)}`);
  });
}
