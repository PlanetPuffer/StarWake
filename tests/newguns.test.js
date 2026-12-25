// The pop-up gun and the flak battery (src/sim/groundguns.js; docs/superpowers/specs/2026-12-25-new-ground-defences-design.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { FLAK_WALL, POPUP, WALL_SHELLS, layWall } from '../src/sim/groundguns.js';
import { SHIPS } from '../src/sim/progress.js';
import { SHELL_TAKES, createSim } from '../src/sim/world.js';
import { DT, controls, run } from './simkit.js';

/** A quiet surface sim (no sector, so nothing spawns) with one `role` on dry ground, and the player held by `at(time)`. */
function range(role, { seed = 3, invincible = true } = {}) {
  const sim = createSim({ seed, surface: { biome: 'ice' } });
  sim.invincible = invincible;
  let x = 0;
  while (sim.terrain.liquidAt(x, 0)) x += 25;
  const gun = sim.spawnGround(role, x, 0), from = gun.flight.position.clone();
  const hold = (at, vel = new Vector3()) => { sim.player.flight.position.copy(at); sim.player.flight.velocity.copy(vel); };
  const watch = (seconds, at, vel, each) => run(sim, seconds, () => { hold(typeof at === 'function' ? at() : at, vel); each?.(); return controls(sim); });
  return { sim, gun, from, hold, watch };
}
const up = (from, y = 200, z = 250, x = 0) => from.clone().add(new Vector3(x, y, z));

test('a pop-up gun rises, aims, fires one shell, stands and sinks, over and over', () => {
  const { sim, gun, from, watch } = range('popup');
  const modes = [], shots = [], began = {}, spans = {};
  watch(20, up(from), undefined, () => {
    if (modes.at(-1) !== gun.ai.mode) {
      if (modes.length) (spans[modes.at(-1)] ??= []).push(sim.time - began.at);
      began.at = sim.time;
      modes.push(gun.ai.mode);
    }
  }).forEach((e) => { if (e.type === 'flakFire') shots.push(e); });
  assert.deepEqual(modes.slice(0, 6), ['shut', 'rise', 'aim', 'stay', 'sink', 'shut']);
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  for (const [mode, s] of [['rise', POPUP.rise], ['aim', POPUP.aim], ['stay', POPUP.stay], ['sink', POPUP.sink]]) assert.ok(Math.abs(mean(spans[mode]) - s) < 0.05, `${mode} took ${mean(spans[mode]).toFixed(2)} s`);
  for (const s of spans.shut.slice(1)) assert.ok(s > POPUP.rest[0] - 0.05 && s < POPUP.rest[1] + 0.05, `shut ${s.toFixed(2)} s`);
  assert.ok(shots.length >= 2 && shots.length <= 4, `${shots.length} shots in 20 s`);
});

test('its shell reaches a player who flies straight on, and misses one who turns as its barrel stops', () => {
  const fly = (turns) => {
    const { sim, gun, from, watch } = range('popup', { invincible: false });
    const p = up(from, 180, 200, -250), v = new Vector3(70, 0, 0);
    gun.ai.timer = 0;
    let turned = false, fired = false;
    const ev = watch(5, () => {
      if (turns && !turned && gun.ai.locked) { v.set(0, 50, -50); turned = true; }
      fired ||= gun.ai.mode === 'stay';
      return p.addScaledVector(v, DT);
    }, v);
    assert.ok(fired, 'it never fired');
    return ev.filter((e) => e.type === 'playerHit').length;
  };
  assert.equal(fly(false), 1);
  assert.equal(fly(true), 0);
});

test('with nobody in reach, or a cloaked player, it stays down; one who goes as it rises spares himself the shell', () => {
  const far = range('popup');
  assert.equal(far.watch(12, up(far.from, 300, 700)).filter((e) => e.type === 'flakFire').length, 0);
  assert.equal(far.gun.ai.mode, 'shut');
  const dark = range('popup');
  assert.equal(dark.watch(12, up(dark.from), undefined, () => { dark.sim.player.cloaked = true; }).filter((e) => e.type === 'flakFire').length, 0);
  const gone = range('popup');
  gone.gun.ai.timer = 0;
  gone.watch(0.7, up(gone.from));
  assert.equal(gone.gun.ai.mode, 'rise');
  assert.equal(gone.watch(6, up(gone.from, 300, 800)).filter((e) => e.type === 'flakFire').length, 0);
  assert.equal(gone.gun.ai.mode, 'shut');
  assert.equal(gone.gun.ai.up, 0);
});

test('its lids turn most of a hit while it is down and none while it is up, and it can be killed down', () => {
  const { sim, gun, from, watch } = range('popup');
  const hit = () => { // a shot from overhead, straight into it
    const was = gun.dmg.hull, at = gun.flight.position.clone().addScaledVector(gun.up, gun.radius);
    sim.projectiles.spawn({ pos: at, vel: gun.up.clone().multiplyScalar(-600), damage: 20, owner: 'player', life: 0.1, radius: 0.6, damageKind: null });
    watch(0.05, up(from, 200, gun.ai.mode === 'shut' ? 900 : 250));
    return was - gun.dmg.hull;
  };
  gun.ai.timer = 1e9;
  watch(DT, up(from));
  assert.equal(gun.ai.mode, 'shut');
  const down = hit();
  gun.ai.timer = 0;
  watch(0.5, up(from));
  const risen = hit();
  assert.ok(Math.abs(down / risen - SHELL_TAKES) < 1e-6, `${down} down, ${risen} up`);
  while (gun.ai.mode !== 'shut') watch(DT, up(from, 200, 900));
  for (let i = 0; i < 40 && gun.alive; i++) hit();
  assert.ok(!gun.alive, 'sunk, it cannot be killed');
});

test('a flak battery shows where its ten shells will burst, and they burst there, 1.7 seconds on', () => {
  const { sim, gun, from, watch } = range('flakbattery');
  gun.ai.timer = 0;
  let laid = null, at = null;
  const seen = watch(8, up(from), undefined, () => { if (gun.ai.laid && !laid) { laid = gun.ai.laid; at = sim.time; } });
  const bursts = seen.filter((e) => e.type === 'burst').slice(0, WALL_SHELLS);
  assert.equal(seen.filter((e) => e.type === 'flakWall').length, 1);
  assert.equal(seen.filter((e) => e.type === 'flakFire').length, 1, 'ten shells are heard as one shot');
  assert.equal(bursts.filter((e) => !e.quiet).length, 1);
  assert.ok(bursts.every((e) => e.wall), 'a burst not known for one of a wall');
  assert.equal(bursts.length, WALL_SHELLS);
  for (const mark of laid.marks) assert.ok(bursts.some((b) => b.pos.distanceTo(mark) < 1), 'a ring with no burst');
  assert.ok(at !== null);
});

test('a flak battery rests five to eight seconds between bursts', () => {
  const { sim, from, watch } = range('flakbattery');
  const times = [];
  run(sim, 1, () => controls(sim));
  for (let i = 0; i < 60 / DT; i++) if (watch(DT, up(from)).some((e) => e.type === 'flakFire')) times.push(sim.time);
  assert.ok(times.length >= 6, `${times.length} in a minute`);
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1] - FLAK_WALL.light;
    assert.ok(gap >= 5 - 0.1 && gap <= 8 + 0.3, `${gap.toFixed(2)} s`);
  }
});

test("two batteries side by side never lay a wall across the other's, which would close its gap", () => {
  const { sim, gun, from, watch } = range('flakbattery'), guns = [gun, sim.spawnGround('flakbattery', from.x + 90, from.z)];
  let both = 0;
  for (const g of guns) g.ai.timer = 0; // both ready at once
  const walls = watch(40, up(from), undefined, () => { if (guns.every((g) => g.ai.laid?.till > sim.time)) both++; }).filter((e) => e.type === 'flakWall');
  for (const g of guns) assert.ok(walls.some((e) => e.id === g.id), 'one of them never fired');
  assert.equal(both, 0, `two walls hung at once for ${both} steps`);
});

test('every ship you can fly passes its gap at any angle of the wall, and dead ahead is hit', () => {
  const widest = Math.max(...Object.keys(SHIPS).map((id) => ROLE_RADIUS[id][1]));
  const rng = createRng(5);
  for (let n = 0; n < 200; n++) {
    const velocity = new Vector3(rng.range(-1, 1), rng.range(-0.8, 0.8), rng.range(-1, 1)).setLength(rng.range(20, 160)), position = new Vector3(rng.range(-300, 300), rng.range(80, 400), rng.range(-300, 300));
    const hand = rng.chance(0.5) ? 1 : -1, wall = layWall({ position, velocity }, new Vector3(), hand, null), way = velocity.clone().normalize();
    const side = new Vector3().crossVectors(way, new Vector3(0, 1, 0)).normalize(), nearest = (p) => Math.min(...wall.marks.map((m) => m.distanceTo(p)));
    assert.ok(nearest(wall.at) < FLAK_WALL.blast, 'dead ahead is clear');
    const gap = wall.at.clone().addScaledVector(side, 34 * hand);
    assert.ok(nearest(gap) - FLAK_WALL.blast >= widest * 2, `the gap is ${(nearest(gap) - FLAK_WALL.blast).toFixed(1)} to a side, for a ship ${widest} across its half`);
    for (let along = -14; along <= 14; along += 2) assert.ok(nearest(wall.at.clone().addScaledVector(side, (34 + along) * hand)) - FLAK_WALL.blast >= widest, `${along} off the gap's middle`);
  }
});

test('the wall lifts clear of the ground, all of it together', () => {
  const { sim, from } = range('flakbattery');
  const wall = layWall({ position: from.clone().add(new Vector3(0, 6, 150)), velocity: new Vector3(80, -5, 0) }, from, 1, sim.terrain);
  for (const m of wall.marks) assert.ok(m.y >= sim.terrain.surfaceAt(m.x, m.z) + 6.9);
});

test('a flak battery killed or stunned as it lights fires nothing', () => {
  for (const spoil of [(sim, gun) => { gun.dmg.hull = 0.01; sim.projectiles.spawn({ pos: gun.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -600, 0), damage: 20, owner: 'player', life: 0.1, radius: 0.6, damageKind: null }); }, (sim, gun) => { gun.stun = 1; }]) {
    const { sim, gun, from, watch } = range('flakbattery');
    gun.ai.timer = 0;
    for (let i = 0; i < 600 && gun.ai.mode !== 'light'; i++) watch(DT, up(from));
    assert.equal(gun.ai.mode, 'light');
    watch(0.5, up(from));
    spoil(sim, gun);
    assert.equal(watch(1.4, up(from)).filter((e) => e.type === 'flakFire').length, 0);
  }
});

test('a flak battery lighting for a player who cloaks, or leaves its reach, fires nothing', () => {
  for (const lose of [(sim) => { sim.player.cloaked = true; }, null]) {
    const { sim, gun, from, watch } = range('flakbattery');
    for (let i = 0; i < 600 && gun.ai.mode !== 'light'; i++) watch(DT, up(from));
    watch(0.5, up(from));
    assert.equal(gun.ai.mode, 'light');
    assert.equal(watch(6, lose ? up(from) : up(from, 300, 1200), undefined, () => lose?.(sim)).filter((e) => e.type === 'flakFire').length, 0);
  }
});

test('a stun costs a pop-up gun its shot, and it sinks', () => {
  const { gun, from, watch } = range('popup');
  for (let i = 0; i < 600 && gun.ai.mode !== 'aim'; i++) watch(DT, up(from));
  assert.equal(gun.ai.mode, 'aim');
  gun.stun = 0.5;
  const ev = watch(POPUP.stay + POPUP.sink + 0.9, up(from));
  assert.equal(ev.filter((e) => e.type === 'flakFire').length, 0);
  assert.equal(gun.ai.mode, 'shut');
});

test('either can be destroyed at any moment of its cycle', () => {
  for (const [role, seconds] of [['popup', 8], ['flakbattery', 9]]) for (let at = 0.25; at < seconds; at += 0.5) {
    const { sim, gun, from, watch } = range(role);
    watch(at, up(from));
    const mode = gun.ai.mode;
    for (let i = 0; i < 60 && gun.alive; i++) {
      sim.projectiles.spawn({ pos: gun.flight.position.clone().addScaledVector(gun.up, gun.radius), vel: gun.up.clone().multiplyScalar(-600), damage: 20, owner: 'player', life: 0.1, radius: 0.6, damageKind: null });
      watch(0.05, up(from));
    }
    assert.ok(!gun.alive, `${role} stands through 1200 damage from its ${mode}, ${at} s in`);
  }
});

test('a ship flown into the gap is not hurt, and one flown straight on meets two shells', () => {
  const fly = (dodges) => {
    const { sim, gun, from, watch } = range('flakbattery', { invincible: false });
    const p = up(from, 260, 420, -200), v = new Vector3(80, 0, 0);
    gun.ai.timer = 0;
    let to = null;
    const ev = watch(6, () => {
      const laid = gun.ai.laid;
      if (dodges && laid && !to) { // the gap's middle, on the side of dead ahead whose rings stand furthest off
        const room = (z) => Math.min(...laid.marks.map((m) => m.distanceTo(laid.at.clone().setZ(laid.at.z + z))));
        to = laid.at.clone().setZ(laid.at.z + (room(34) > room(-34) ? 34 : -34));
        v.copy(to).sub(p).divideScalar(FLAK_WALL.light + FLAK_WALL.fly);
      }
      return gun.ai.laid?.till < sim.time ? p : p.addScaledVector(v, DT);
    }, v);
    assert.ok(ev.filter((e) => e.type === 'burst').length >= WALL_SHELLS, 'it never fired');
    return ev.filter((e) => e.type === 'playerHit').length;
  };
  assert.equal(fly(true), 0);
  assert.equal(fly(false), 2);
});

test('they and the rocket carrier go for the whole wing: one shot in four in your reach, all of them out of it, and their warnings say so', () => {
  for (const [role, warning] of [['popup', 'snipe'], ['flakbattery', 'flakWall'], ['rocketcarrier', 'snipe']]) {
    const near = { you: 0, mate: 0 }, away = { you: 0, mate: 0 };
    for (const [tally, z] of [[near, 250], [away, 1500]]) for (let seed = 1; seed <= 4; seed++) {
      const { sim, gun, from } = range(role, { seed });
      run(sim, 90, () => {
        sim.player.flight.position.copy(up(from, 200, z));
        sim.player.flight.velocity.set(0, 0, 0);
        gun.dmg.hull = gun.dmg.hullMax;
        if (!sim.wing.some((w) => w.alive)) sim.callWing();
        sim.wing.forEach((w, i) => { w.flight.position.copy(up(from, 220, -150, 60 * i)); w.flight.velocity.set(0, 0, 0); w.dmg.hull = w.dmg.hullMax; });
        return controls(sim);
      }).filter((e) => e.type === warning && e.id === gun.id).forEach((e) => { tally[e.mate === undefined ? 'you' : 'mate']++; });
    }
    const share = near.mate / (near.you + near.mate);
    assert.ok(share > 0.08 && share < 0.45, `${role}: ${near.mate} of ${near.you + near.mate} at the wing`);
    assert.ok(away.mate > 10 && away.you === 0, `${role}: far off, ${away.mate} at the wing and ${away.you} at you`);
  }
});
