// A convoy in the sim (the ground sites design, §3): its vehicles as required ground targets driving their road, a flak
// gun riding the last, escapes off the objective, and every vehicle killable from over it as it drives (a boss-less
// surface has no way out but its targets).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Vector3 } from 'three';
import { BIOMES } from '../src/gen/terrain.js';
import { CONVOYS, ROAD_STEP, convoyKind } from '../src/gen/convoys.js';
import { groundRole } from '../src/gen/sites.js';
import { inRun, flatDist, high, settle } from './simkit.js';
import { SURFACE_BONUS } from '../src/sim/world.js';
import { CONVOY_PAINTS } from '../src/gen/palettes.js';

const SECTOR = 9;
/** A run's surface of `biome` at `sector` with a convoy: the first seed from `from` whose roll and road come up. */
function convoyRun(biome, from = 1, sector = SECTOR) {
  for (let seed = from; seed < from + 200; seed++) {
    if (!convoyKind(seed, sector, biome)) continue;
    const sim = inRun(biome, sector, seed);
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

// The owner, 2026-12-08: "Escape cost more". Each escape takes its share of the surface bonus (escaped ÷ the
// surface's required targets at the start), and a surface with an escape is not flawless.
/** Every required target of `sim` but `keep` down (any dome over one first dropped by its sources); the events. */
function downAllBut(sim, keep) {
  const events = [];
  for (const e of sim.enemies.filter((x) => x.objective && x.alive && !keep.includes(x))) {
    for (const d of sim.domes) {
      if (!d.up || flatDist(d.center, e.flight.position) > d.radius) continue;
      for (const s of d.sources.filter((x) => !x.lost)) events.push(...drop(sim, sim.enemies.find((x) => x.id === s.id)));
      events.push(...settle(sim, 60, high(sim)));
    }
    if (e.alive) events.push(...drop(sim, e));
  }
  return events;
}
/** The convoy's vehicles `which` (indices, lead first: the order holds on the road) set just short of the door; the events after. */
function escapeSome(sim, which) {
  const { drive } = sim.convoy;
  which.forEach((k, n) => { drive.vehicles[k].s = drive.length - 30 - 40 * n; });
  return settle(sim, 900, high(sim));
}

test('no escape: the surface pays its whole bonus, and stays flawless as it was', () => {
  const sim = convoyRun('rocky');
  sim.invincible = true;
  downAllBut(sim, []);
  const done = sim.objective;
  assert.ok(done.done && done.deduction === 0 && done.bonus === SURFACE_BONUS * SECTOR);
  assert.ok(sim.flawless);
});

test('one escape takes its share off the bonus, said as it escapes and as the objective is done; no longer flawless', () => {
  const sim = convoyRun('rocky'), total = sim.objective.total, full = SURFACE_BONUS * SECTOR;
  sim.invincible = true;
  const escaped = escapeSome(sim, [0]).filter((ev) => ev.type === 'vehicleEscaped');
  assert.equal(escaped.length, 1);
  assert.equal(escaped[0].cost, Math.round(full / total));
  assert.equal(sim.flawless, false);
  const done = downAllBut(sim, []).find((ev) => ev.type === 'objectiveDone');
  assert.equal(done.deduction, Math.round(full / total));
  assert.equal(done.bonus, full - done.deduction);
  assert.deepEqual([sim.objective.bonus, sim.objective.deduction], [done.bonus, done.deduction]);
});

test('the whole convoy escaping takes its share of the bonus: three of six halve it', () => {
  const sim = convoyRun('ice'), { ships } = sim.convoy, full = SURFACE_BONUS * SECTOR;
  assert.equal(sim.objective.total, 6);
  sim.invincible = true;
  escapeSome(sim, ships.map((_, k) => k));
  downAllBut(sim, []);
  assert.ok(sim.objective.done);
  assert.deepEqual([sim.objective.deduction, sim.objective.bonus], [full / 2, full / 2]);
});

test('an escape as the last target finishes the objective with its cost taken', () => {
  const sim = convoyRun('lava'), { ships } = sim.convoy, total = sim.objective.total, full = SURFACE_BONUS * SECTOR;
  sim.invincible = true;
  downAllBut(sim, [ships.at(-1)]);
  const events = escapeSome(sim, [ships.length - 1]);
  const done = events.find((ev) => ev.type === 'objectiveDone');
  assert.ok(done && sim.objective.done);
  assert.deepEqual([done.deduction, done.bonus], [Math.round(full / total), full - Math.round(full / total)]);
});

test('a column and its gun wear one dark paint that is clearly a colour, never black or grey; a brood keeps its flesh', () => {
  const hsl = (hex) => new Color(hex).getHSL({}, 'srgb'); // as painted
  for (const biome of ['rocky', 'desert', 'city', 'alien']) {
    const sim = convoyRun(biome), { ships, gun } = sim.convoy;
    const bodies = new Set([...ships, gun].map((e) => e.palette.body));
    if (biome === 'alien') {
      assert.ok(ships.every((e) => e.palette.finish === 'flesh'), 'a brood is flesh');
      for (const e of ships) assert.ok(hsl(e.palette.body).l > 0.08, `${biome}: a near-black sac`);
      continue;
    }
    assert.equal(bodies.size, 1, `${biome}: one paint for the column`);
    const { s, l } = hsl([...bodies][0]);
    assert.ok(s >= 0.45 && l >= 0.08 && l <= 0.35, `${biome}: body s ${s.toFixed(2)} l ${l.toFixed(2)}`);
    assert.ok(hsl(ships[0].palette.accent).l > 0.5, `${biome}: no light trim`);
  }
});

test('where the bonus does not divide by the targets, the costs said add up to what is taken (sector 7: 2,800 over six)', () => {
  const sim = convoyRun('desert', 1, 7), { ships } = sim.convoy;
  assert.equal(sim.objective.total, 6);
  sim.invincible = true;
  const said = escapeSome(sim, ships.map((_, k) => k)).filter((ev) => ev.type === 'vehicleEscaped').map((ev) => ev.cost);
  downAllBut(sim, []);
  assert.deepEqual(said, [467, 466, 467]); // round(2800 × n/6), less what the ones before took
  assert.equal(sim.objective.deduction, 1400);
});

test('every convoy paint is a deep colour, never black or grey, with a light trim', () => {
  const hsl = (hex) => new Color(hex).getHSL({}, 'srgb');
  for (const paint of Object.values(CONVOY_PAINTS).flat()) {
    const { s, l } = hsl(paint.body);
    assert.ok(s >= 0.5 && l >= 0.2 && l <= 0.3, `#${paint.body.toString(16)}: s ${s.toFixed(2)} l ${l.toFixed(2)}`);
    assert.ok(hsl(paint.accent).l > 0.5, `#${paint.body.toString(16)}: a dark trim`);
  }
});
