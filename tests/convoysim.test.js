// A convoy in the sim (the ground sites design, §3): its vehicles as required ground targets driving their road, a flak
// gun riding the last, escapes off the objective, and every vehicle killable from over it as it drives (a boss-less
// surface has no way out but its targets).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BIOMES } from '../src/gen/terrain.js';
import { CONVOYS, ROAD_STEP, convoyKind } from '../src/gen/convoys.js';
import { groundRole } from '../src/gen/sites.js';
import { inRun, flatDist, high, settle } from './simkit.js';

const SECTOR = 9;
/** A run's surface of `biome` at SECTOR with a convoy: the first seed from `from` whose roll and road come up. */
function convoyRun(biome, from = 1) {
  for (let seed = from; seed < from + 200; seed++) {
    if (!convoyKind(seed, SECTOR, biome)) continue;
    const sim = inRun(biome, SECTOR, seed);
    if (sim.convoy) return Object.assign(sim, { seed });
  }
  throw new Error(`no convoy on ${biome} from seed ${from}`);
}
/** How far (x, z) is off `sim`'s convoy's road: from the nearest of its points. */
const offRoad = (sim, p) => Math.min(...sim.convoy.plan.points.map((q) => flatDist(p, q)));
/** A player bolt dropped from over `e` onto it; then a third of a second. */
function drop(sim, e) {
  const from = e.flight.position.clone().add(new Vector3(0, e.radius + 30, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  return settle(sim, 20, high(sim));
}
const ROADS = BIOMES.filter((b) => b !== 'ocean');

test("in a run, a convoy's vehicles are required targets on its road, in place of the targets they replace, a flak gun riding the last", () => {
  for (const biome of ROADS) {
    const sim = convoyRun(biome), { ships, gun, plan, drive } = sim.convoy, where = `${biome} seed ${sim.seed}`;
    const fixed = sim.enemies.filter((e) => e.objective && !ships.includes(e));
    assert.equal(sim.objective.total, fixed.length + ships.length, where);
    assert.equal(sim.objective.total, biome === 'city' ? 8 : 6, `${where}: the targets counted as without a convoy`);
    for (const e of ships) {
      assert.ok(e.objective && e.required && e.grounded && e.role === CONVOYS[plan.kind].role, where);
      assert.ok(offRoad(sim, e.flight.position) <= ROAD_STEP, `${where}: a ${e.role} off its road`);
    }
    assert.ok(gun.alive && !gun.objective && gun.role === groundRole(biome, 'flak'), where);
    const last = ships.at(-1);
    const riding = () => gun.flight.position.clone().sub(last.flight.position).normalize().dot(last.up) > 0.99 && gun.flight.position.y > last.flight.position.y;
    assert.ok(riding(), `${where}: the gun is not on the last`);
    const before = drive.vehicles.map((v) => v.s);
    sim.invincible = true;
    settle(sim, 600, high(sim));
    drive.vehicles.forEach((v, k) => assert.ok(v.s > before[k] + 20, `${where}: vehicle ${k} did not drive`));
    for (const e of ships) assert.ok(offRoad(sim, e.flight.position) <= ROAD_STEP, `${where}: a ${e.role} left its road`);
    assert.ok(riding(), `${where}: the gun fell off`);
    assert.ok(ships.every((e) => e.flight.velocity.length() > 1), `${where}: standing still`);
  }
});

test('every vehicle of a convoy can be killed from over it as it drives, on every biome with convoys, several seeds each', () => {
  for (const biome of ROADS) {
    for (const from of [1, 30, 60]) {
      const sim = convoyRun(biome, from), where = `${biome} seed ${sim.seed}`;
      sim.invincible = true;
      for (const e of sim.convoy.ships) {
        settle(sim, 300, high(sim)); // five seconds on between each
        assert.ok(e.alive, `${where}: a ${e.role} gone before its turn`);
        drop(sim, e);
        if (e.alive && e === sim.convoy.ships.at(-1)) drop(sim, e); // the first bolt may meet the gun on its back
        assert.ok(!e.alive, `${where}: a ${e.role} stood a bolt from over it`);
      }
      assert.ok(!sim.convoy.gun.alive, `${where}: the gun outlived its vehicle`);
      assert.equal(sim.objective.left, sim.objective.total - sim.convoy.ships.length, where);
    }
  }
});

test('a vehicle reaching its shelter escapes: off the objective, paying nothing, said once, and the targets left finish it', () => {
  const sim = convoyRun('rocky'), { ships, gun, drive } = sim.convoy;
  sim.invincible = true;
  drop(sim, ships[0]); // one down: it pays
  const score = sim.score;
  // The rest set near the door.
  drive.vehicles.forEach((v, k) => { if (k) v.s = drive.length - 40 - 40 * (k - 1); });
  const events = settle(sim, 900, high(sim));
  const escaped = events.filter((ev) => ev.type === 'vehicleEscaped');
  assert.deepEqual(escaped.map((ev) => ev.first), [true, false]);
  assert.ok(ships.slice(1).every((e) => !e.alive && e.escaped), 'not in the shelter');
  assert.ok(!gun.alive && events.some((ev) => ev.type === 'despawn' && ev.id === gun.id), 'the gun stayed out');
  assert.ok(!events.some((ev) => ev.type === 'explode' && ships.some((e) => e.id === ev.id)), 'an escaped vehicle blew up');
  assert.equal(sim.score, score, 'an escape paid');
  assert.equal(sim.objective.left, sim.objective.total - ships.length, 'still counted');
  // The fixed targets left finish the objective and pay its bonus.
  const rest = sim.enemies.filter((e) => e.objective && e.alive);
  for (const e of rest) {
    for (const d of sim.domes) {
      if (!d.up || flatDist(d.center, e.flight.position) > d.radius) continue;
      for (const s of d.sources.filter((x) => !x.lost)) drop(sim, sim.enemies.find((x) => x.id === s.id));
      settle(sim, 60, high(sim));
    }
    const out = drop(sim, e);
    if (e === rest.at(-1)) assert.ok(out.some((ev) => ev.type === 'objectiveDone'), 'not finished');
  }
  assert.ok(sim.objective.done);
});

test('the last vehicle escaping finishes the objective when every other target is down', () => {
  const sim = convoyRun('ice'), { ships, drive } = sim.convoy;
  sim.invincible = true;
  for (const e of sim.enemies.filter((x) => x.objective && x !== ships.at(-1))) {
    for (const d of sim.domes) {
      if (!d.up || flatDist(d.center, e.flight.position) > d.radius) continue;
      for (const s of d.sources.filter((x) => !x.lost)) drop(sim, sim.enemies.find((x) => x.id === s.id));
      settle(sim, 60, high(sim));
    }
    if (e.alive) drop(sim, e);
  }
  assert.equal(sim.objective.left, 1);
  drive.vehicles.at(-1).s = drive.length - 30;
  const events = settle(sim, 600, high(sim));
  assert.ok(events.some((ev) => ev.type === 'vehicleEscaped' && ev.first && ev.left === 0));
  assert.ok(events.some((ev) => ev.type === 'objectiveDone') && sim.objective.done);
});

test('a convoy drives the same way every time from the same seed', () => {
  const a = convoyRun('alien'), b = inRun('alien', SECTOR, a.seed);
  settle(a, 300, high(a));
  settle(b, 300, high(b));
  assert.deepEqual(a.convoy.ships.map((e) => e.flight.position.toArray()), b.convoy.ships.map((e) => e.flight.position.toArray()));
});
