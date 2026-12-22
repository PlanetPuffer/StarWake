// Readable ground targets (the ground sites design, §1): a surface's required targets drawn bigger and hit a little
// past their look, a city's up on a stand under its dome, and a beacon on each. Its guards grown a little under them,
// the radar among them hit as a target is and wearing a beacon of its own (the roadmap's "ground radar readable").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { GUARD_GROW, TARGET_GROW } from '../src/gen/sites.js';
import { TARGET_HIT } from '../src/sim/world.js';
import { DT, controls, inRun, shoot } from './simkit.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const grounded = (sim) => sim.enemies.filter((e) => e.grounded);
/** The first radar a run on `biome` at sector `n` stands, seeds from 1. */
function radarIn(biome, n) {
  for (let seed = 1; ; seed++) {
    const radar = grounded(inRun(biome, n, seed)).find((e) => e.role === 'radar');
    if (radar) return radar;
  }
}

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

test("on open ground a run's required targets stand TARGET_GROW their size, hit out to TARGET_HIT of it; its guards GUARD_GROW theirs", () => {
  assert.equal(TARGET_GROW.ground, 1.6);
  assert.equal(GUARD_GROW.ground, 1.3);
  assert.equal(TARGET_HIT, 1.15);
  for (const [biome, seed] of [['rocky', 1], ['ice', 2], ['alien', 3], ['desert', 4]]) {
    const sim = inRun(biome, 9, seed), where = `${biome} seed ${seed}`;
    const required = grounded(sim).filter((e) => e.objective), guards = grounded(sim).filter((e) => !e.objective && !e.relay); // a network's relays stand as they are
    assert.ok(required.length >= 4 && guards.length > 0, where);
    for (const e of required) {
      const [lo, hi] = ROLE_RADIUS[e.role];
      assert.ok(e.plan.radius >= lo * 1.6 - 1e-9 && e.plan.radius <= hi * 1.6 + 1e-9, `${where}: a ${e.role} at ${e.plan.radius.toFixed(1)}`);
      assert.ok(Math.abs(e.radius * 0.9 - e.plan.radius * TARGET_HIT) < 1e-9, `${where}: a ${e.role} hit to ${(e.radius * 0.9 / e.plan.radius).toFixed(2)} of its look`);
    }
    for (const e of guards) {
      const [lo, hi] = ROLE_RADIUS[e.role];
      assert.ok(e.plan.radius >= lo * 1.3 - 1e-9 && e.plan.radius <= hi * 1.3 + 1e-9, `${where}: a guard ${e.role} at ${e.plan.radius.toFixed(1)}`);
      if (e.role === 'radar') assert.ok(Math.abs(e.radius * 0.9 - e.plan.radius * TARGET_HIT) < 1e-9, `${where}: a radar hit to ${(e.radius * 0.9 / e.plan.radius).toFixed(2)} of its look`);
      else assert.equal(e.radius, e.plan.radius, `${where}: a guard ${e.role} hit past 0.9 of its look`);
    }
  }
});

test('the radar stands guard grown, hit as a target and marked as the caller, on open ground and in a city', () => {
  for (const [biome, n, grow] of [['rocky', 9, 1.3], ['city', 12, 1.6]]) {
    let radars = 0;
    for (let seed = 1; seed <= 6; seed++) {
      for (const e of grounded(inRun(biome, n, seed)).filter((x) => x.role === 'radar')) {
        radars++;
        const [lo, hi] = ROLE_RADIUS.radar;
        assert.ok(e.plan.radius >= lo * grow - 1e-9 && e.plan.radius <= hi * grow + 1e-9, `${biome} seed ${seed}: a radar at ${e.plan.radius.toFixed(1)}`);
        assert.ok(Math.abs(e.radius * 0.9 - e.plan.radius * TARGET_HIT) < 1e-9, `${biome} seed ${seed}: a radar hit to ${(e.radius * 0.9 / e.plan.radius).toFixed(2)}`);
        assert.equal(e.caller, true, `${biome} seed ${seed}: a radar not marked as the caller`);
        assert.equal(e.objective, false, `${biome} seed ${seed}: a radar counted in the objective`);
      }
    }
    assert.ok(radars > 0, `no radar stood on ${biome} at sector ${n}`);
  }
  for (let seed = 1; seed <= 6; seed++) assert.ok(!grounded(inRun('city', 12, seed)).some((e) => e.caller && e.role !== 'radar'), 'a caller that is not a radar');
});

test('a guard always stands under the required targets of its role, on open ground and in a city', () => {
  assert.equal(GUARD_GROW.city, 1.6);
  for (const kind of ['ground', 'city']) {
    assert.ok(GUARD_GROW[kind] < TARGET_GROW[kind], kind);
    for (const role of ['flak', 'battery', 'beamtower', 'spitter']) { // the guards that also stand as required targets
      const [lo] = ROLE_RADIUS[role], [, hi] = ROLE_RADIUS[role];
      assert.ok(hi * GUARD_GROW[kind] < lo * TARGET_GROW[kind], `${kind}: the biggest guard ${role} ${(hi * GUARD_GROW[kind]).toFixed(1)}, the smallest target ${(lo * TARGET_GROW[kind]).toFixed(1)}`);
    }
  }
});

test("a guard spawned outside a surface's plan, and a convoy's gun, stand as they are", () => {
  const bare = inRun('rocky', 9, 1).spawnGround('radar', 0, 0, 7, { objective: false });
  const [lo, hi] = ROLE_RADIUS.radar;
  assert.ok(bare.plan.radius >= lo && bare.plan.radius <= hi, `a bare radar at ${bare.plan.radius.toFixed(1)}`);
  assert.equal(bare.radius, bare.plan.radius);
  assert.ok(!bare.caller, 'a bare radar marked as the caller');
  for (let seed = 1; seed < 200; seed++) {
    const sim = inRun('rocky', 9, seed);
    if (!sim.convoy) continue;
    const gun = sim.convoy.gun, [glo, ghi] = ROLE_RADIUS[gun.role];
    assert.ok(gun.plan.radius >= glo && gun.plan.radius <= ghi, `a convoy's gun at ${gun.plan.radius.toFixed(1)}`);
    return;
  }
  assert.fail('no convoy on rocky sector 9');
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

test('a beacon on each required ground target, pulsing slowly; an amber one on the radar; none on another guard', async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the hull texture's canvas, stubbed
  const { buildShipMesh, beaconPulse, beaconColor, BEACON_COLOR, CALLER_BEACON } = await import('../src/render/ships.js');
  assert.equal(BEACON_COLOR, 0xff5547); // the HUD's --danger, its enemy colour
  assert.equal(CALLER_BEACON, 0xffb24a); // the HUD's --hull, its ground markers' colour
  const sim = inRun('rocky', 9, 1);
  const req = grounded(sim).find((e) => e.objective), opt = grounded(sim).find((e) => !e.objective && e.role !== 'radar');
  assert.ok(grounded(sim).filter((e) => e.objective).every((e) => beaconColor(e) === BEACON_COLOR), 'a required target without its beacon');
  assert.ok(grounded(sim).filter((e) => !e.objective && !e.caller).every((e) => beaconColor(e) === null), 'a beacon on an optional guard');
  assert.ok(!sim.enemies.some((e) => !e.grounded && beaconColor(e) !== null), 'a beacon on a flier');
  const radar = radarIn('city', 12);
  assert.equal(beaconColor(radar), CALLER_BEACON);
  const bare = inRun('rocky', 9, 1).spawnGround('flak', 0, 0); // a debug or test spawn: counted, but not stood as a site's
  assert.equal(beaconColor(bare), null);
  assert.equal(beaconColor(inRun('rocky', 9, 1).spawnGround('radar', 0, 0, 7, { objective: false })), null);
  const lit = buildShipMesh(req.plan, req.palette, { beacon: BEACON_COLOR });
  const beacons = lit.children.filter((c) => c.name === 'beacon');
  assert.equal(beacons.length, 1);
  const amber = buildShipMesh(radar.plan, radar.palette, { beacon: CALLER_BEACON }).children.find((c) => c.name === 'beacon');
  assert.ok(amber.material.color.getHex() !== beacons[0].material.color.getHex(), "the radar's beacon in the targets' red");
  for (const e of [...grounded(sim).filter((x) => x.objective), radar]) { // over the top of what is drawn, whatever its parts' turns
    const mesh = buildShipMesh(e.plan, e.palette, { beacon: beaconColor(e) }), beacon = mesh.children.find((c) => c.name === 'beacon');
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

// ---- the radar's HUD mark ----

test("the HUD marks the radar after the targets and relays, labelled as the radar; a scan leaves it to that mark", async () => {
  const { MARK_ORDER, RADAR_MARKS, TARGET_MARKERS, groundMark, radarText, scanMark, targetText } = await import('../src/ui/hud.js');
  const { MAX_TARGETS } = await import('../src/sim/world.js');
  const { MAX_DISTRICTS } = await import('../src/gen/districts.js');
  const { MAX_RELAYS } = await import('../src/gen/sites.js');
  assert.deepEqual(MARK_ORDER, ['target', 'relay', 'radar']);
  assert.ok(TARGET_MARKERS >= Math.max(MAX_TARGETS, 2 * MAX_DISTRICTS) + MAX_RELAYS + RADAR_MARKS, `${TARGET_MARKERS} markers`);
  const sim = { domes: [], enemies: [] };
  assert.equal(groundMark(sim, { alive: true, grounded: true, objective: true }), 'target');
  assert.equal(groundMark(sim, { alive: true, grounded: true, caller: true }), 'radar');
  assert.equal(groundMark(sim, { alive: false, grounded: true, caller: true }), null, 'a fallen radar');
  assert.equal(groundMark(sim, { alive: true, grounded: true }), null, 'another guard');
  assert.equal(groundMark(sim, { id: 4, alive: true, grounded: true, relay: true }), null, 'a relay of no dome');
  assert.equal(scanMark({ alive: true, grounded: true, caller: true }), null);
  assert.equal(radarText(341.6), 'RADAR 342');
  assert.equal(targetText(341.6), '342');
});

test('every radar a surface stands is marked on the HUD: the most on any surface fits RADAR_MARKS', async () => {
  const { RADAR_MARKS } = await import('../src/ui/hud.js');
  let most = 0;
  for (const biome of ['rocky', 'alien', 'city']) for (const n of [9, 14]) for (let seed = 1; seed <= 6; seed++) {
    most = Math.max(most, grounded(inRun(biome, n, seed)).filter((e) => e.caller).length);
  }
  assert.ok(most >= 1 && most <= RADAR_MARKS, `${most} radars on one surface`);
});
