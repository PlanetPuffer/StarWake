// The wall of light a shield vehicle holds up (src/sim/walls.js, stops.js, vehicles.js): whose fire it stops, from where, how it bursts and
// comes back, and the vehicle that carries it (the ground war's design, section 7b).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createWalls } from '../src/render/walls.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { PRIMARY_IDS, SECONDARY_IDS } from '../src/sim/arsenal.js';
import { STOP_DOWN, meets, recover, strainStop } from '../src/sim/stops.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { WALL, createWall, meetsSheet, placeSheet } from '../src/sim/walls.js';
import { placesOf, warSim } from './groundwarkit.js';
import { DT, arena, controls } from './simkit.js';

const v = (x, y, z) => new Vector3(x, y, z);

// ---------- the sheet by itself: it stands 16.6 before (0, 0, 0), its front toward -z ----------

const sheetAt = (yaw = 0) => { const wall = createWall(1, false, 1); placeSheet(wall.sheet, 0, 0, 0, yaw); wall.up = true; return wall; };

test('it is met from its front alone, below its top and between its ends', () => {
  const { sheet } = sheetAt(), at = -WALL.ahead;
  assert.ok(Math.abs(meetsSheet(sheet, v(0, 10, at - 5), v(0, 10, at + 5)) - 0.5) < 1e-9);
  assert.equal(meetsSheet(sheet, v(0, 10, at + 5), v(0, 10, at - 5)), null, 'from behind');
  assert.equal(meetsSheet(sheet, v(0, 10, at - 5), v(0, 10, at - 1)), null, 'short of it');
  for (const [x, y, stops] of [[0, WALL.high - 0.5, true], [0, WALL.high + 0.5, false], [WALL.wide / 2 - 0.5, 10, true], [WALL.wide / 2 + 0.5, 10, false], [-WALL.wide / 2 + 0.5, 10, true], [-WALL.wide / 2 - 0.5, 10, false], [0, -8, true]]) {
    assert.equal(meetsSheet(sheet, v(x, y, at - 5), v(x, y, at + 5)) !== null, stops, `${x}, ${y}`);
  }
  assert.ok(meetsSheet(sheet, v(0, 60, at - 30), v(0, -20, at + 10)) !== null, 'coming down onto it');
  assert.equal(meetsSheet(sheet, v(0, 70, at - 30), v(0, 20, at + 10)), null, 'over it');
});

test('facing any way, what comes at its front is stopped and what comes at its back is not', () => {
  for (let yaw = 0; yaw < 6.3; yaw += 0.5) {
    const { sheet } = sheetAt(yaw), n = v(-Math.sin(yaw), 0, -Math.cos(yaw)), mid = n.clone().multiplyScalar(WALL.ahead).setY(9), front = mid.clone().addScaledVector(n, 7), back = mid.clone().addScaledVector(n, -7);
    assert.ok(meetsSheet(sheet, front, back) !== null && meetsSheet(sheet, back, front) === null, `${yaw}`);
  }
});

test('nothing slips through one that comes on or swings round', () => {
  const { sheet } = sheetAt();
  let yaw = 0, z = 0, slipped = 0, stopped = 0;
  for (const x of [-12, 0, 12]) for (let from = 0; from < 1; from += 0.05) { // shots of 60 a second at it, from all over a step
    Object.assign(sheet, { fresh: true });
    placeSheet(sheet, 0, 0, (z = 0), (yaw = 0));
    const a = v(x, 10, -44 - from), b = a.clone();
    for (let i = 0; i < 90; i++) {
      b.copy(a).setZ(a.z + 1);
      if (meetsSheet(sheet, a, b) !== null) { stopped++; break; }
      a.copy(b);
      placeSheet(sheet, 0, 0, (z -= 0.2), (yaw += (Math.PI / 3) * DT));
      const before = (a.x - sheet.x) * sheet.nx + (a.z - sheet.z) * sheet.nz, aside = Math.abs((a.x - sheet.x) * sheet.nz - (a.z - sheet.z) * sheet.nx);
      if (before < -1.5 && before > -6 && aside < sheet.half - 4) { slipped++; break; }
    }
  }
  assert.ok(stopped > 40 && slipped === 0, `${stopped} stopped, ${slipped} through`);
});

test('it bursts at 140 in all, however slowly that comes, and stands again after the 10 seconds a dome is down', () => {
  const wall = sheetAt();
  let hits = 0;
  while (!strainStop(wall, 10)) { hits++; for (let i = 0; i < 300; i++) recover(wall, DT, false); }
  assert.equal(hits, 13);
  assert.equal(meets(wall, v(0, 10, -30), v(0, 10, 0)), null, 'nothing is stopped while it is down');
  assert.equal(strainStop(wall, 1e6), false);
  let t = 0;
  while (!recover(wall, DT, false)) t += DT;
  assert.ok(Math.abs(t - STOP_DOWN) < 0.05 && wall.up && wall.strain === 0);
});

// ---------- in a battle ----------

/** A battle whose shield vehicle of army `a` has its wall up, alone with a tank 35 behind it: nobody else is there, and nothing steps but shots. */
function stood(a = 1, more = {}) {
  const sim = warSim({ sector: 5, seed: 3, ...more }), { armies } = sim.groundFight;
  sim.invincible = true;
  let it = null;
  for (let i = 0; i < 150 / DT && !it; i++) {
    sim.player.flight.position.set(0, 900, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    it = armies[a].driven.list.find((o) => o.wall?.up);
  }
  assert.ok(it, 'a wall went up');
  const tank = armies[a].driven.list.find((o) => o.kind === 'tank' && o.ship.alive), s = it.wall.sheet, n = v(s.nx, 0, s.nz);
  Object.assign(it.wall, { strain: 0, breakAt: 1e6 });
  sim.groundFight.step = () => {};
  for (const e of sim.enemies) if (e !== it.ship && e !== tank.ship) e.alive = false;
  for (const w of [...sim.walls]) if (w !== it.wall) sim.walls.splice(sim.walls.indexOf(w), 1);
  sim.projectiles.forEachActive((b) => sim.projectiles.kill(b));
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  for (const e of [it.ship, tank.ship]) e.dmg.hull = e.dmg.hullMax = 1e6;
  tank.ship.flight.position.set(s.x, s.y + 8, s.z).addScaledVector(n, -55);
  /** `out` before the middle of the sheet (below 0: behind it), `up` over the ground, `aside` along it. */
  const spot = (out, up = 14, aside = 0) => v(s.x + n.x * out + n.z * aside, s.y + up, s.z + n.z * out - n.x * aside);
  const fly = (seconds, at = spot(0, 900), extra = {}, face = null) => {
    const events = [];
    for (let i = 0; i < seconds / DT; i++) {
      sim.player.flight.position.copy(at);
      sim.player.flight.velocity.set(0, 0, 0);
      if (face) sim.player.flight.quaternion.setFromUnitVectors(v(0, 0, -1), face);
      sim.step(DT, controls(sim, { ...extra, ...(face && { aimDir: face }) }));
      events.push(...sim.drainEvents());
    }
    return events;
  };
  return { sim, it, tank: tank.ship, spot, fly, n, a };
}
const YOURS = 'compact', THEIRS = 'hegemony';
function shoot(sim, from, to, owner, side, kind = 'bolt') {
  const vel = to.clone().sub(from).setLength(300);
  if (kind === 'bolt') sim.projectiles.spawn({ pos: from, vel, damage: 20, owner, side, life: 0.6, radius: 0.5, source: -1 });
  else sim.ordnance.spawn({ kind, pos: from, vel, damage: 20, blast: kind === 'flak' ? 20 : 0, fuse: 1, life: 0.6, turnRate: 0, speed: 300, target: null, owner, side, source: -1 });
}

test("who is stopped goes by side, whoever fires: theirs stops you, your wing and your army, and passes their own; yours the other way round", () => {
  for (const a of [0, 1]) {
    const { sim, tank, spot, fly } = stood(a);
    for (const kind of ['bolt', 'missile', 'flak']) {
      for (const [owner, side, mine] of [['player', undefined, true], ['wing', undefined, true], ['enemy', YOURS, true], ['enemy', THEIRS, false]]) {
        const was = tank.dmg.hull;
        shoot(sim, spot(40), tank.flight.position, owner, side, kind);
        const hits = fly(0.7).filter((e) => e.type === 'wallHit');
        const stops = mine === (a === 1);
        assert.equal(hits.length, stops ? 1 : 0, `army ${a}: a ${kind} of ${owner} for ${side}`);
        if (stops) {
          assert.equal(tank.dmg.hull, was, 'nothing reached the tank');
          assert.ok(Math.abs(hits[0].pos.clone().sub(spot(0)).dot(spot(1).sub(spot(0)))) < 1, 'it stopped at the sheet');
        }
      }
    }
  }
});

test('over it, round it and from behind it your fire passes; and it can be hit from there with the wall up', () => {
  const { sim, it, tank, spot, fly } = stood(1), top = it.wall.sheet.high, half = it.wall.sheet.half;
  const through = (from, to) => { shoot(sim, from, to, 'player'); return !fly(0.7).some((e) => e.type === 'wallHit'); };
  assert.ok(!through(spot(60, 30), tank.flight.position), 'low before it');
  assert.ok(through(spot(60, top * 2.6), tank.flight.position), 'from high up, over it');
  assert.ok(through(spot(40, 14, half + 25), spot(-40, 10, half + 10)), 'past its end');
  let was = it.ship.dmg.hull;
  assert.ok(through(spot(-50, 40), it.ship.flight.position) && it.ship.dmg.hull < was, 'from behind it');
  was = it.ship.dmg.hull;
  assert.ok(through(spot(-20, 12, half + 20), it.ship.flight.position) && it.ship.dmg.hull < was, 'from its flank');
});

test('of two walls in a row the first in the way takes the shot, till it bursts', () => {
  const { sim, it, tank, spot, fly } = stood(1), s = it.wall.sheet, other = createWall(-5, false, 1.25);
  placeSheet(other.sheet, s.x + s.nx * 5, s.y, s.z + s.nz * 5, Math.atan2(-s.nx, -s.nz)); // 25 before the first
  Object.assign(other, { up: true, breakAt: 30 });
  sim.walls.push(other);
  const hit = () => { shoot(sim, spot(80), tank.flight.position, 'player'); return fly(0.7).filter((e) => e.type.startsWith('wall')).map((e) => `${e.type} ${e.id === -5 ? 'first' : 'second'}`); };
  assert.deepEqual(hit(), ['wallHit first']);
  assert.deepEqual(hit(), ['wallHit first', 'wallBreak first']);
  assert.deepEqual(hit(), ['wallHit second']);
});

test('a blast before it hurts nobody behind it, whoever set it off, and one behind it does; its own side passes', () => {
  const { sim, it, tank, spot, fly } = stood(1);
  tank.flight.position.copy(spot(-8, 8));
  const burst = (at, owner, side) => { const was = tank.dmg.hull; sim.ordnance.spawn({ kind: 'flak', pos: at, vel: v(0, 0.1, 0), damage: 30, blast: 45, fuse: 0, life: DT / 2, owner, side, source: -1 }); fly(0.1); return tank.dmg.hull < was; };
  assert.equal(burst(spot(6), 'player'), false);
  assert.equal(burst(spot(6), 'enemy', YOURS), false, "your army's");
  assert.equal(burst(spot(-26), 'player'), true, 'behind it');
  assert.equal(burst(spot(1.5, it.wall.sheet.high + 12), 'player'), true, 'over its top');
});

test('your lance stops at it', () => {
  const { sim, tank, spot, fly, n } = stood(1, { loadout: { secondaries: [{ id: 'lance', level: 1 }, null, null] } }), was = tank.dmg.hull;
  sim.enemies.forEach((e) => { e.dmg.shield = 0; });
  const at = spot(60), events = [...fly(1.3, at, { secondary: true }, n.clone().negate()), ...fly(0.2, at, {}, n.clone().negate())], beams = events.filter((e) => e.type === 'beam' && e.owner === 'player');
  assert.ok(beams.length > 0 && events.some((e) => e.type === 'wallHit'));
  for (const b of beams) assert.ok(b.to.distanceTo(spot(0)) < 3, `${b.to.distanceTo(spot(0))}`);
  assert.equal(tank.dmg.hull, was);
});

test('it goes with its vehicle, and is no more once that is destroyed, up or not', () => {
  const sim = warSim({ sector: 5, seed: 3 }), { armies } = sim.groundFight;
  sim.invincible = true;
  let it = null;
  for (let i = 0; i < 150 / DT && !it; i++) { sim.step(DT, controls(sim)); it = armies[1].driven.list.find((o) => o.wall?.up); }
  sim.drainEvents();
  it.ship.dmg.hull = 1;
  const s = it.wall.sheet;
  sim.projectiles.spawn({ pos: v(s.x, s.y + 25, s.z).addScaledVector(v(s.nx, 0, s.nz), -50), vel: v(s.nx, -0.45, s.nz).multiplyScalar(300), damage: 500, owner: 'player', life: 1, radius: 2 });
  for (let i = 0; i < 30; i++) sim.step(DT, controls(sim));
  assert.ok(!it.ship.alive, 'hit from behind');
  assert.ok(!sim.walls.includes(it.wall));
});

test('it turns to whoever of you hits it, a half turn in 3 seconds, and to nothing that hits the wall; else to the nearest before it', () => {
  assert.ok(Math.abs(Math.PI / VEHICLES.shield.turns - 3) < 1e-9);
  const sim = warSim({ sector: 5, seed: 3 }), { armies } = sim.groundFight, f = sim.player.flight;
  sim.invincible = true;
  let it = null;
  const step = (n, at) => { for (let i = 0; i < n; i++) { for (const a of armies) for (const o of a.driven.list) o.ship.dmg.hull = o.ship.dmg.hullMax; f.position.copy(at()); f.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); sim.drainEvents(); it ??= armies[1].driven.list.find((o) => o.wall?.up); } };
  while (!it) step(1, () => v(0, 900, 0));
  const p = it.ship.flight.position, away = (yaw) => Math.abs(Math.atan2(Math.sin(it.yaw - yaw), Math.cos(it.yaw - yaw)));
  const back = v(-it.wall.sheet.nx, 0, -it.wall.sheet.nz), at = () => p.clone().addScaledVector(back, 120).setY(p.y + 60), to = Math.atan2(-back.x, -back.z);
  step(30, at);
  assert.ok(away(to) > 1.8, 'you behind it, and it does not mind you');
  it.ship.ai.hitBy = sim.player.id;
  step(Math.round(2.2 / DT), at);
  assert.ok(away(to) > 0.25, `not round yet: ${away(to)}`);
  step(Math.round(1.8 / DT), at);
  assert.ok(away(to) < 0.1, `its wall to you: ${away(to)}`);
  step(Math.round(16 / DT), at);
  assert.ok(away(to) > 1.5, 'and back to the front once you let it be');
});

test('it comes from sector 5, with one tank close behind it, never two of an army at once, both navies alike; and its tank fires with the wall up', () => {
  for (const [sector, some, seed] of [[4, false, 2], [5, true, 2], [8, true, 5]]) {
    const sim = warSim({ sector, seed }), { armies, brings } = sim.groundFight, seen = [0, 0], fired = [0, 0];
    sim.invincible = true;
    for (let i = 0; i < 150 / DT; i++) {
      sim.step(DT, controls(sim));
      const shots = sim.drainEvents().filter((e) => e.type === 'shot' && e.arm === 'cannon');
      armies.forEach((a, k) => {
        const own = a.driven.list.filter((o) => o.kind === 'shield' && o.ship.alive);
        assert.ok(own.length <= 1);
        assert.ok(placesOf(a) <= 12, 'no more than twelve places');
        seen[k] = Math.max(seen[k], own.length);
        for (const { wall, war } of own) if (wall.up) for (const o of war.squad.all) if (o.kind === 'tank') fired[k] += shots.filter((e) => e.pos.distanceTo(o.ship.flight.position) < 30).length;
      });
    }
    assert.deepEqual(seen, some ? [1, 1] : [0, 0], `sector ${sector}`);
    assert.equal(brings.filter((b) => b.vehicle === 'shield').length, some ? 2 : 0);
    if (some) assert.ok(fired[0] > 0 && fired[1] > 0, `each army's: ${fired}`);
  }
});

test('a shell that goes off near a ship goes off at the wall, not before it for the vehicle behind it: any gun opens it', () => {
  for (const id of ['flak', 'sporepod']) {
    const { sim, it, spot, fly, n } = stood(1, { loadout: { secondaries: [{ id, level: 3 }, null, null] } }), at = spot(110, 14), face = n.clone().negate();
    const was = it.ship.dmg.hull, events = fly(6, at, { secondary: true }, face);
    assert.ok(events.some((e) => e.type === 'wallHit' && e.owner === 'player') && it.wall.strain > 0, `${id}: strain ${it.wall.strain}`);
    if (id === 'flak') assert.equal(it.ship.dmg.hull, was, id); // (a pod's spores drift on, over it and round it)
  }
  const { sim, it, spot, fly } = stood(1), mine = { kind: 'mine', vel: v(0, 0, 0), damage: 40, blast: 30, fuse: 18, life: 20, arm: 0, owner: 'player', reach: 0, chase: 0, source: -1 }, laid = (at) => { sim.ordnance.spawn({ ...mine, pos: at }); return !fly(0.2).length || it.ship.dmg.hull; };
  const was = it.ship.dmg.hull;
  laid(spot(3, 6));
  assert.equal(it.ship.dmg.hull, was, 'before the wall it lies');
  let there = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine') there++; });
  assert.equal(there, 1, 'and has not gone off for nothing');
  laid(spot(-14, 6));
  assert.ok(it.ship.dmg.hull < was, 'behind it, it goes off');
});

test("a Grafter's stolen lance, which never misses, is stopped as any beam is", () => {
  const sim = arena({}, {}, 5, { ship: shipStats(startingProgress(7), 'grafter') }), p = sim.player.flight.position, e = sim.spawnEnemy('dart', v(0, 0, -300)), wall = createWall(-9, false, 1);
  sim.rack.guns = [{ kind: 'lance', paint: null }];
  Object.assign(wall, { up: true, breakAt: 1e6 });
  sim.walls.push(wall);
  const flies = (seconds) => {
    const events = [];
    for (let i = 0; i < seconds / DT; i++) {
      placeSheet(wall.sheet, p.x, p.y - 15, p.z - 60 - WALL.ahead, Math.PI);
      e.stun = 9;
      e.flight.position.set(p.x, p.y, p.z - 260);
      sim.step(DT, controls(sim));
      events.push(...sim.drainEvents().filter((ev) => ev.type === 'beam').map((ev) => ev.to.z - wall.sheet.z));
    }
    return events;
  };
  const was = e.dmg.hull + e.dmg.shield, beams = flies(6);
  assert.ok(beams.length > 0 && beams.every((past) => Math.abs(past) < 3), `it fires, and ends at the sheet: ${beams}`);
  assert.ok(e.dmg.hull + e.dmg.shield >= was && wall.strain > 0);
  wall.up = false;
  flies(6);
  assert.ok(!e.alive || e.dmg.hull + e.dmg.shield < was, 'with the wall down it hits');
});

test('stunned, its sheet stands where it does and lets nothing slip, and its time down runs on; destroyed while it is down, it is gone', () => {
  const sim = warSim({ sector: 5, seed: 3 }), { armies } = sim.groundFight;
  sim.invincible = true;
  let it = null;
  const step = () => { sim.player.flight.position.set(0, 900, 0); sim.step(DT, controls(sim)); sim.drainEvents(); };
  for (let i = 0; i < 150 / DT && !it; i++) { step(); it = armies[1].driven.list.find((o) => o.wall?.up); }
  const { sheet } = it.wall;
  it.ship.stun = 4;
  step(); step();
  assert.deepEqual([sheet.wasX, sheet.wasZ, sheet.wasNx, sheet.wasNz], [sheet.x, sheet.z, sheet.nx, sheet.nz], 'no step behind itself');
  strainStop(it.wall, 1e6);
  const { down } = it.wall;
  for (let i = 0; i < 60; i++) step();
  assert.ok(it.ship.stun > 0 && it.wall.down < down - 0.9);
  it.ship.dmg.hull = 1e-3;
  sim.groundFight.mark?.(it.ship);
  const p = it.ship.flight.position;
  sim.projectiles.spawn({ pos: v(p.x, p.y + 40, p.z), vel: v(0, -300, 0), damage: 500, owner: 'player', life: 1, radius: 2 });
  for (let i = 0; i < 30; i++) step();
  assert.ok(!it.ship.alive && !sim.walls.includes(it.wall));
});

test('no tank or shield vehicle is left standing for want of a way: barred, it tries three times from where it is and then waits, and does not back off there again and again', () => {
  const stands = [];
  for (const seed of [12, 13, 14, 15, 16]) {
    const sim = warSim({ sector: 6, seed }), { armies } = sim.groundFight, seen = new Map();
    sim.invincible = true;
    let longest = 0, tries = 0;
    for (let i = 0; i < 200 / DT; i++) {
      sim.player.flight.position.set(0, 900, 0);
      sim.step(DT, controls(sim));
      sim.drainEvents();
      for (const { driven } of armies) for (const o of driven.list) if (o.kind === 'tank' || o.kind === 'shield') { // (the others stand to fire)
        const { x, z } = o.ship.flight.position, was = seen.get(o) ?? { x, z, since: sim.time, fromX: x, fromZ: z, tries: 0, backs: 0 };
        if (Math.hypot(x - was.x, z - was.z) > 5) Object.assign(was, { x, z, since: sim.time });
        if (Math.hypot(x - was.fromX, z - was.fromZ) > 40) Object.assign(was, { fromX: x, fromZ: z, tries: 0 });
        if (o.war.backs > was.backs && !o.war.hurt) was.tries++;
        was.backs = o.war.backs;
        [longest, tries] = [Math.max(longest, sim.time - was.since), Math.max(tries, was.tries)];
        seen.set(o, was);
      }
    }
    stands.push(longest);
    assert.ok(tries <= 3, `seed ${seed}: one backed off ${tries} times on one spot`); // (12 to 35 while it backed off for want of a way)
  }
  const long = stands.filter((s) => s >= 100).length;
  assert.ok(long <= 1 && Math.max(...stands) < 126, `one stood on one spot for ${stands.map((s) => s.toFixed(0))} s`); // (one battle in some fifty has one that waits its turn past 100; it was 126 to 200 in each)
});

test("its sheet is drawn once it is up, a hit rings on it, and it goes when it bursts or its vehicle is gone", () => {
  const wall = createWall(3, false, 1), sim = { walls: [wall], groundFight: { sideOf: () => 'hegemony' } }, root = new Group(), walls = createWalls(sim, root), at = v(0, 0, 0), run = (s) => { for (let i = 0; i < s * 60; i++) walls.update(1 / 60, i / 60, () => at); };
  const drawn = () => root.children.filter((m) => m.visible).length;
  placeSheet(wall.sheet, 0, 0, 0, 0);
  run(0.2);
  assert.equal(drawn(), 0);
  wall.up = true;
  run(0.3);
  const [s] = walls.shown;
  assert.ok(drawn() === 1 && s.state.x > 0.3 && s.state.x < 0.9, 'opening');
  assert.ok(Math.abs(s.mesh.position.z + WALL.ahead) < 1e-6);
  walls.hit({ id: 3, pos: v(10, 12, -WALL.ahead) });
  assert.ok(s.rings.some((r) => Math.abs(Math.abs(r.x) - 10) < 1e-6 && Math.abs(r.y - 12) < 1e-6 && r.z === 0));
  strainStop(wall, 1e6);
  run(0.3);
  assert.ok(drawn() === 1 && s.state.y > 0.2, 'bursting');
  run(1);
  assert.ok(drawn() === 0 && s.wall === null);
  Object.assign(wall, { up: true, down: 0, strain: 0 });
  run(1);
  assert.equal(drawn(), 1);
  sim.walls.length = 0;
  run(1);
  assert.ok(drawn() === 0 && walls.shown.every((o) => o.wall === null), 'its vehicle destroyed');
});

test('every weapon you may fly with is stopped at it from the front and strains it, and none reaches who is behind', () => {
  const fits = [...PRIMARY_IDS.map((id) => [id, { primary: { id, level: 5 } }, { fire: true }]), ...SECONDARY_IDS.filter((id) => id !== 'mines' && id !== 'emp' && id !== 'sporepod').map((id) => [id, { secondaries: [{ id, level: 5 }, null, null] }, { secondary: true }])];
  for (const [id, loadout, held] of fits) {
    const { sim, it, tank, spot, fly, n } = stood(1, { loadout }), at = spot(70, 12);
    sim.enemies.forEach((e) => { e.dmg.shield = 0; });
    const was = tank.dmg.hull + it.ship.dmg.hull;
    for (const down of [held, held, held]) { fly(1.3, at, down, n.clone().negate()); fly(0.4, at, {}, n.clone().negate()); }
    assert.ok(it.wall.strain > 0, `${id} strains it`);
    if (id !== 'siegemortar') assert.equal(tank.dmg.hull + it.ship.dmg.hull, was, `${id} does not reach them`); // (its shells come down from above)
  }
});
