// Readable ground targets (the ground sites design, §1): a surface's required targets drawn bigger and hit a little
// past their look, a city's up on a stand under its dome, and a beacon on each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { TARGET_GROW } from '../src/gen/sites.js';
import { TARGET_HIT } from '../src/sim/world.js';
import { DT, controls, inRun, shoot } from './simkit.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const grounded = (sim) => sim.enemies.filter((e) => e.grounded);

test('a grown plan is its ungrown plan scaled: the same draws, every part and gun the share bigger', () => {
  for (const role of ['generator', 'flak', 'hive', 'battery', 'beamtower']) {
    const base = planShip(createRng(4), role), grown = planShip(createRng(4), role, null, null, 1.6);
    assert.ok(Math.abs(grown.radius - base.radius * 1.6) < 1e-9, role);
    assert.equal(grown.design, base.design, role);
    for (const [k, p] of base.parts.entries()) {
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(grown.parts[k].size[i] - p.size[i] * 1.6) < 1e-9, `${role} part ${k}`);
    }
    assert.ok(Math.abs(grown.foot - base.foot * 1.6) < 1e-9, role);
  }
});

test("on open ground a run's required targets stand TARGET_GROW their size, hit out to TARGET_HIT of it; its guards as they were", () => {
  assert.equal(TARGET_GROW.ground, 1.6);
  assert.equal(TARGET_HIT, 1.15);
  for (const [biome, seed] of [['rocky', 1], ['ice', 2], ['alien', 3], ['desert', 4]]) {
    const sim = inRun(biome, 9, seed), where = `${biome} seed ${seed}`;
    const required = grounded(sim).filter((e) => e.objective), optional = grounded(sim).filter((e) => !e.objective);
    assert.ok(required.length >= 4 && optional.length > 0, where);
    for (const e of required) {
      const [lo, hi] = ROLE_RADIUS[e.role];
      assert.ok(e.plan.radius >= lo * 1.6 - 1e-9 && e.plan.radius <= hi * 1.6 + 1e-9, `${where}: a ${e.role} at ${e.plan.radius.toFixed(1)}`);
      assert.ok(Math.abs(e.radius * 0.9 - e.plan.radius * TARGET_HIT) < 1e-9, `${where}: a ${e.role} hit to ${(e.radius * 0.9 / e.plan.radius).toFixed(2)} of its look`);
    }
    for (const e of optional) {
      const [lo, hi] = ROLE_RADIUS[e.role];
      assert.ok(e.plan.radius >= lo && e.plan.radius <= hi, `${where}: a guard ${e.role} grew`);
      assert.equal(e.radius, e.plan.radius, `${where}: a guard ${e.role}'s hit grew`);
    }
  }
});

test("in a city the targets and generators stand twice their size; each district's target on its stand's top", () => {
  assert.equal(TARGET_GROW.city, 2);
  for (const seed of [1, 2, 3]) {
    const sim = inRun('city', 8, seed), where = `seed ${seed}`;
    const relays = grounded(sim).filter((x) => x.relay);
    assert.equal(sim.stands.length, sim.domes.length + relays.length, where); // a shield network's relays stand on roofs of their own
    for (const e of grounded(sim).filter((x) => x.objective)) {
      const [lo, hi] = ROLE_RADIUS[e.role];
      assert.ok(e.plan.radius >= lo * 2 - 1e-9 && e.plan.radius <= hi * 2 + 1e-9, `${where}: a ${e.role} at ${e.plan.radius.toFixed(1)}`);
    }
    for (const dome of sim.domes) {
      const stand = sim.stands.find((st) => flat(st, dome.center) < 1e-6);
      assert.ok(stand, `${where}: a dome with no stand at its centre`);
      const target = sim.enemies.find((e) => e.objective && e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius);
      assert.ok(flat(stand, dome.center) < 1e-6, `${where}: a stand off its dome's centre`);
      assert.ok(flat(target.flight.position, stand) < 1e-6, `${where}: a target off its stand`);
      const foot = target.flight.position.y - target.plan.foot;
      assert.ok(Math.abs(foot - (stand.y + stand.top)) < 0.5, `${where}: a target's foot ${(foot - stand.y - stand.top).toFixed(2)} off its stand's top`);
      if (stand.shape === 'tower') { // seated into its domed roof: the roof under its base's rim is no lower than its foot
        const r = stand.tiers.at(-1)[0], rim = Math.min(r, 10); // a grown flak gun's or battery's base reaches about this far
        const roof = stand.y + stand.height - r + Math.sqrt(r * r - rim * rim);
        assert.ok(roof >= foot - 0.5, `${where}: the roof ${(foot - roof).toFixed(2)} under its base's rim`);
      }
      const ground = sim.terrain.surfaceAt(stand.x, stand.z);
      assert.ok(stand.y + stand.height - ground >= 25, `${where}: a ${stand.kind} only ${(stand.y + stand.height - ground).toFixed(0)} high`);
      const top = target.flight.position.y + target.plan.radius;
      assert.ok(top < dome.center.y + dome.radius - 5, `${where}: a target's top through its dome`);
      assert.ok(new Vector3(0, 1, 0).applyQuaternion(target.flight.quaternion).y > 1 - 1e-9, `${where}: a target on its stand not upright`);
    }
    for (const e of grounded(sim).filter((x) => !x.objective && !x.relay)) {
      for (const stand of sim.stands) assert.ok(flat(e.flight.position, stand) >= stand.reach + 10, `${where}: a guard ${e.role} in a ${stand.kind}`);
    }
  }
});

test("a district's stand is solid: a bolt at its side stops there, and the target on it still takes fire from above", () => {
  const sim = inRun('city', 8, 2);
  sim.invincible = true;
  for (const dome of sim.domes) Object.assign(dome, { up: false, lost: true }); // fallen for good (its generator gone), not broken
  const stand = sim.stands[0], mid = new Vector3(stand.x, stand.y + stand.height / 2, stand.z);
  const from = mid.clone().add(new Vector3(stand.reach + 60, 0, 0));
  sim.projectiles.spawn({ pos: from, vel: mid.clone().sub(from).normalize().multiplyScalar(800), damage: 1, owner: 'player', life: 2, radius: 0.5 });
  const events = [];
  const hold = new Vector3(stand.x, stand.y + stand.height + 400, stand.z + 300);
  for (let i = 0; i < Math.round(0.5 / DT); i++) {
    sim.player.flight.position.copy(hold);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  const hit = events.find((e) => e.type === 'hit' && e.targetId === null && flat(e.pos, stand) < stand.reach + 2);
  assert.ok(hit, 'the bolt passed through the stand');
  assert.ok(flat(hit.pos, stand) > Math.min(stand.reach, 20) - 6, 'the bolt stopped short of the stand\'s wall');
  const dome = sim.domes[0], target = sim.enemies.find((e) => e.objective && e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius);
  target.dmg.hull = target.dmg.hullMax = 1e9;
  const above = target.flight.position.clone().add(new Vector3(30, 200, 0));
  const shots = shoot(sim, above, target.flight.position, { hold: hold.clone().add(new Vector3(0, 200, 0)) });
  assert.ok(shots.some((e) => e.type === 'hit' && e.targetId === target.id), 'the target on the stand took no fire from above');
});

test('a beacon on each required ground target, pulsing slowly; none on an optional guard', async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the hull texture's canvas, stubbed
  const { buildShipMesh, beaconPulse, wearsBeacon, BEACON_COLOR } = await import('../src/render/ships.js');
  assert.equal(BEACON_COLOR, 0xff5547); // the HUD's --danger, its enemy colour
  const sim = inRun('rocky', 9, 1);
  const req = grounded(sim).find((e) => e.objective), opt = grounded(sim).find((e) => !e.objective);
  assert.ok(grounded(sim).every((e) => wearsBeacon(e) === e.objective), 'a beacon on an optional guard, or none on a target');
  assert.ok(!sim.enemies.some((e) => !e.grounded && wearsBeacon(e)), 'a beacon on a flier');
  const bare = inRun('rocky', 9, 1).spawnGround('flak', 0, 0); // a debug or test spawn: counted, but not stood as a site's
  assert.equal(wearsBeacon(bare), false);
  const lit = buildShipMesh(req.plan, req.palette, { beacon: true });
  const beacons = lit.children.filter((c) => c.name === 'beacon');
  assert.equal(beacons.length, 1);
  for (const e of grounded(sim).filter((x) => x.objective)) { // over the top of what is drawn, whatever its parts' turns
    const mesh = buildShipMesh(e.plan, e.palette, { beacon: true }), beacon = mesh.children.find((c) => c.name === 'beacon');
    mesh.remove(beacon);
    const top = new Box3().setFromObject(mesh).max.y;
    assert.ok(beacon.position.y > top && beacon.position.y < top + e.plan.radius * 0.3, `a ${e.role}'s beacon at ${beacon.position.y.toFixed(1)}, its top ${top.toFixed(1)}`);
  }
  assert.equal(buildShipMesh(opt.plan, opt.palette).children.filter((c) => c.name === 'beacon').length, 0);
  const levels = Array.from({ length: 400 }, (_, i) => beaconPulse(i * 0.01));
  assert.ok(Math.min(...levels) >= 0.3 && Math.max(...levels) <= 1 + 1e-9, 'out of bounds');
  assert.ok(Math.max(...levels) - Math.min(...levels) > 0.4, 'no pulse');
  let turns = 0;
  for (let i = 2; i < levels.length; i++) if ((levels[i] - levels[i - 1]) * (levels[i - 1] - levels[i - 2]) < 0) turns++;
  assert.ok(turns <= 6, `${turns} turns in 4 s: not slow`);
});
