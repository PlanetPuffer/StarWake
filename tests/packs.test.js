// The Bloom's soldiers on your base's ground (src/sim/packs.js): how they keep apart and go, what they shoot, and whom they turn on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPOTS, inWall, offWall } from '../src/gen/baseplan.js';
import { openAt } from '../src/sim/basevehicles.js';
import { BELL, BELL_FIRE, MUZZLE, createPacks } from '../src/sim/packs.js';
import { BELL_MOUTH } from '../src/gen/shipkit/bloomarmy.js';
import { Group, Vector3 } from 'three';
import { armyShapes, createBloomArmyView } from '../src/render/bloomarmy.js';
import { boltShape } from '../src/render/effects.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, baseWith } from './basefightkit.js';

const raid = (o = {}) => baseSim({ by: 'bloom', size: 'raid', base: baseWith({}, { free: false }), sector: 8, ...o });
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** `sim` flown for `seconds`, the flyers gone, `each(sim, t)` after every step; its events. */
function fly(sim, seconds, each = () => {}) {
  const told = [];
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (e.role === 'skimmer') e.alive = false;
    sim.step(DT, controls(sim));
    told.push(...sim.drainEvents());
    if (each(sim, i * DT) === true) break;
  }
  return told;
}

test('none goes through a wall that stands, a building, a gun or another; and they are a clump, never a row or a ring', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const sim = raid({ seed, base: BASES.small });
    let shapes = 0, even = 0, i = 0;
    fly(sim, 100, (s) => {
      if (i++ % 6) return;
      const out = s.baseFight.packs.flatMap((p) => p.bells.filter((b) => b.ship.alive && b.climbs === 0).map((b) => ({ p, at: b.ship.flight.position })));
      out.forEach(({ p, at }, k) => {
        assert.ok(openAt(at.x, at.z, BELL.half - 0.5), 'off what stands');
        if (p.section?.alive) assert.ok(!inWall(at.x, at.z, 0) && offWall(at.x, at.z) > 5, 'outside the wall');
        for (let j = 0; j < k; j++) assert.ok(apart(at, out[j].at) > BELL.apart * 0.56, `apart: ${apart(at, out[j].at)}`);
      });
      for (const pack of s.baseFight.packs) {
        const own = pack.bells.filter((b) => b.ship.alive && b.climbs === 0).map((b) => b.ship.flight.position);
        if (!pack.all || own.length < 6) continue;
        const mid = { x: own.reduce((n, a) => n + a.x, 0) / own.length, z: own.reduce((n, a) => n + a.z, 0) / own.length }, far = own.map((a) => apart(a, mid)), near = own.map((a) => Math.min(...own.filter((o) => o !== a).map((o) => apart(o, a))));
        assert.ok(Math.max(...far) < 32, 'together');
        assert.ok(Math.max(...far) - Math.min(...far) > 2.5, 'no ring');
        if (Math.max(...near) - Math.min(...near) < 0.4) even++; // (as it may come about for a moment as they shift)
        shapes++;
      }
    });
    assert.ok(shapes > 100 && even < shapes / 20, `even gaps in ${even} of ${shapes}`);
  }
});

test('a pack left alone breaks the section in its way, goes in by the gap, and fells the tower', () => {
  const sim = raid({ seed: 2 });
  let inside = 0;
  const told = fly(sim, 420, (s) => { for (const { ship } of s.baseFight.vehicles) if (inWall(ship.flight.position.x, ship.flight.position.z, 10)) inside++; return s.baseFight.over === 'fell'; });
  assert.ok(told.some((e) => e.type === 'baseBroken' && e.thing === 'wall'));
  assert.ok(inside > 0);
  assert.equal(sim.baseFight.over, 'fell');
});

test('they do not fire together', () => {
  const sim = raid({ seed: 1 }), shots = [];
  let t = 0;
  fly(sim, 100, (s, at) => { t = at; for (const p of s.baseFight.packs) for (const b of p.bells) if (b.fired === s.time) shots.push(Math.round(at / DT)); });
  assert.ok(shots.length > 60 && t > 0);
  const steps = Object.values(shots.reduce((n, k) => ({ ...n, [k]: (n[k] ?? 0) + 1 }), {})), few = steps.filter((n) => n <= 2).length; // (of up to 36)
  assert.ok(few > 0.9 * steps.length && Math.max(...steps) <= 6, `${few} of ${steps.length}, ${Math.max(...steps)} at once`);
});

/** A pack at the wall, `sim` stopped there. */
function atWall(o) {
  const sim = raid({ seed: 1, ...o });
  fly(sim, 100, (s) => s.baseFight.packs.some((p) => p.all && p.section?.alive && p.bells.some((b) => b.on?.job)));
  const pack = sim.baseFight.packs.find((p) => p.bells.some((b) => b.on?.job));
  return { sim, pack };
}
const near = (pack) => { const p = pack.bells.find((b) => b.ship.alive).ship.flight.position; return p.clone().add({ x: 0, y: 50, z: 0 }); };
const targets = (pack) => pack.bells.filter((b) => b.ship.alive).map((b) => b.on?.e);

test('at the wall they shoot the wall, and all but the steady ones turn on you once you hit them from within their reach, not from outside it', () => {
  for (const [up, turns] of [[50, true], [BELL_FIRE.reach + 90, false]]) {
    const { sim, pack } = atWall(), { player } = sim, hold = near(pack).add({ x: 0, y: up - 50, z: 0 });
    fly(sim, 1.2, () => { player.flight.position.copy(hold); });
    assert.ok(targets(pack).every((e) => e !== player), 'not till you do');
    pack.bells[0].ship.ai.hitBy = player.id;
    fly(sim, 1.2, () => { player.flight.position.copy(hold); });
    const on = targets(pack).filter((e) => e === player).length;
    assert.ok(turns ? on >= 1 && on === pack.bells.filter((b) => b.ship.alive && !b.steady).length : on === 0, `${on} of ${pack.bells.length} at ${up}`);
  }
});

test('they turn on a squadmate who hits them, and on a gun of the base', () => {
  const { sim, pack } = atWall({ base: BASES.small }), hold = near(pack), gun = sim.baseFight.guns.guns.map((g) => g.ship).sort((a, b) => a.flight.position.distanceTo(hold) - b.flight.position.distanceTo(hold))[0];
  const [mate] = sim.callWing({ elite: false });
  for (const e of sim.enemies) if (e.friendly) e.stun = 1e9; // (the guns keep still: a pack turns on who hit it last)
  fly(sim, 3, () => { mate.flight.position.copy(hold); });
  const by = pack.bells.find((b) => b.ship.alive);
  by.ship.ai.hitBy = mate.id; // (a squadmate's guns are not for the ground: world.js enemyFoe. A blast of its may still catch one)
  fly(sim, 1.2, () => { mate.flight.position.copy(hold); });
  assert.equal(pack.foe, mate);
  assert.ok(targets(pack).includes(mate));
  by.ship.ai.hitBy = gun.id;
  fly(sim, DT);
  assert.equal(pack.foe, gun);
});

test('on open ground they shoot whoever flies within their reach', () => {
  const sim = raid({ seed: 1 }), { player } = sim;
  let shot = false;
  fly(sim, 60, (s) => {
    const out = s.baseFight.packs.flatMap((p) => p.bells).filter((o) => o.ship.alive && o.climbs === 0), b = out.find((o) => !o.on?.job);
    if (b) player.flight.position.copy(b.ship.flight.position).add({ x: 0, y: 60, z: 0 });
    shot ||= Boolean(out.some((o) => o.on?.e === player && o.fired > 0));
    return shot;
  });
  assert.ok(shot);
});

test('a shot of theirs leaves the mouth that is drawn, no wider than it', () => {
  assert.ok(Math.abs(BELL_MOUTH.ahead - MUZZLE.ahead) < 0.05 && Math.abs(BELL_MOUTH.up - MUZZLE.up) < 0.05, `${BELL_MOUTH.ahead} ${BELL_MOUTH.up}`);
  assert.ok(0.72 * boltShape('spit', 'enemy').scale[0] <= BELL_MOUTH.wide); // (effects.js: the glow of a bolt of scale 1)
  assert.equal(boltShape('spit', 'enemy').color.g > boltShape('spit', 'enemy').color.r, true, 'green');
});

test('every gun of the base stands where a pack can be held off it: none is inside a spot', () => {
  assert.ok(SPOTS.every((s) => !openAt(s.x, s.z, BELL.half)));
});

test("a soldier or a pod shot down bursts in the Bloom's own way, never in a ship's fire", () => {
  const sim = raid(), called = new Set();
  fly(sim, 40, () => sim.baseFight.packs[0]?.bells.length >= 2);
  const effects = new Proxy({}, { get: (_, name) => () => called.add(name) });
  for (const _ of armyShapes());
  const view = createBloomArmyView(sim, new Group(), effects, (ship) => ({ position: ship.flight.position, quaternion: ship.flight.quaternion }));
  const look = () => view.sync(1 / 60, sim.time, new Vector3());
  look();
  const pod = sim.baseFight.landings.find((k) => k.ship.alive);
  sim.baseFight.packs[0].bells[0].ship.alive = false;
  pod.ship.alive = false;
  Object.assign(pod, { phase: 'broken', broke: 'drills', t: 0 });
  look();
  assert.ok(called.has('sapBurst') && called.has('podBurst'), [...called].join());
  assert.deepEqual(['explosion', 'debris', 'sparks'].filter((n) => called.has(n)), []);
  view.dispose();
});

test('a pack walks the place it is handed: with no wall there, straight across where Cairn\'s would stand', () => {
  const sim = { time: 0, terrain: { surfaceAt: () => 0 }, player: { alive: false, flight: { position: new Vector3() } }, wing: [] };
  const soldier = (x, y, z) => ({ alive: true, radius: BELL.half, flight: { position: new Vector3(x, y, z), velocity: new Vector3() }, dmg: { hull: 1, hullMax: 1 }, ai: {} });
  const points = [420, 300, 200, 100, 40].map((z) => ({ x: 0, z })), lane = { points, breach: 2, went: [] };
  const ground = { ways: [{}], marks: [], atGoal: [], lane: () => lane, closes: () => null, jobOf: () => [], reached() {} }; // (`ways`: the digger still asks Cairn's by it)
  const place = { open: () => true, offWall: () => Infinity, spots: [] };
  const force = createPacks({ sim, soldier, arms: {}, clear: () => true, emit: () => {} }, { ground, place, rng: createRng(1) });
  const pack = force.begin(0, 0, points[0], 6);
  for (let i = 0; i < 6; i++) force.climbs(pack, new Vector3((i % 3) * 8 - 8, BELL.over, 420 + Math.floor(i / 3) * 8), i === 5);
  let onWall = 0;
  for (let i = 0; i < 60 / DT; i++) {
    sim.time += DT;
    force.step(DT);
    if (force.list.some((b) => offWall(b.ship.flight.position.x, b.ship.flight.position.z) < 1)) onWall++;
  }
  assert.ok(onWall > 0, 'through where the wall is on Cairn');
  assert.ok(force.list.every((b) => b.ship.flight.position.z < 100), 'and on to the end');
});
