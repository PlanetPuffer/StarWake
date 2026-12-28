// The smoke gun and its clouds (src/sim/smoke.js, src/sim/groundguns.js; docs/superpowers/specs/2026-12-25-new-ground-defences-design.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { visible } from '../src/sim/ai.js';
import { fairGame } from '../src/sim/bossquarry.js';
import { SMOKE_GUN } from '../src/sim/groundguns.js';
import { gustStrength } from '../src/sim/hazards.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { SMOKE, SMOKE_BOMB, SMOKE_REST, SMOKE_TELL, inSmoke, leftOf, openCloud, smokeDepth, smokeSpot } from '../src/sim/smoke.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls, run } from './simkit.js';

/** A quiet surface sim (no sector, so nothing spawns) with a smoke gun on dry ground and you flying past it, level: `p` and `v`, yours to change. */
function range({ seed = 3, biome = 'lava', invincible = true, from = [420, 170, -30], speed = 60, guns = 1 } = {}) {
  const sim = createSim({ seed, surface: { biome } });
  sim.invincible = invincible;
  let x = 0;
  while (sim.terrain.liquidAt(x, 0) !== null) x += 25;
  const all = Array.from({ length: guns }, (_, i) => sim.spawnGround('smokegun', x + 40 * i, 0, 77 + i, { guard: true })), gun = all[0];
  let high = 0; // clear of every hill about
  for (let i = -500; i <= 500; i += 20) for (let j = -500; j <= 500; j += 20) high = Math.max(high, sim.terrain.surfaceAt(x + i, j));
  const start = new Vector3(x + from[2], high + from[1] - 90, from[0]), p = start.clone(), v = new Vector3(0, 0, -speed);
  const place = () => { sim.player.flight.position.copy(p); sim.player.flight.velocity.copy(v); };
  const step = () => { place(); p.addScaledVector(v, DT); };
  return { sim, gun, all, p, v, start, step, high, fly: (seconds, each) => run(sim, seconds, () => { step(); each?.(); return controls(sim); }) };
}
const of = (events, type) => events.filter((e) => e.type === type);
/** The first bomb in the air, or null. */
const bombOf = (sim) => { let b = null; sim.ordnance.forEachActive((o) => { if (o.kind === 'smoke') b ??= o; }); return b; };
/** `sim` with nothing but you in it, a cloud opened at `pos` and full open. */
function clouded(biome, ship) {
  const sim = createSim({ seed: 3, surface: { biome }, ...(ship && { ship }) }), at = sim.player.flight.position.clone().add(new Vector3(0, 150, 0));
  sim.invincible = true;
  return { sim, at, cloud: openCloud(sim.smoke, at, 'you') };
}

test('a spark marks the place, the bomb leaves after it, and it bursts there into a cloud, ahead of you and to one side', () => {
  const { sim, gun, p, v, fly } = range();
  const log = [];
  let burst = null;
  fly(9, () => {
    if (burst || !sim.smoke.clouds.length) return;
    burst = { time: sim.time, at: sim.smoke.clouds[0].pos.clone(), you: p.clone() };
  }).forEach((e) => { if (/^smoke|^burst$/.test(e.type)) log.push(e); });
  assert.deepEqual(log.slice(0, 3).map((e) => e.type), ['smokeMark', 'smokeFire', 'burst']);
  assert.ok(log[0].life >= SMOKE_TELL + SMOKE_BOMB.least - 1e-9, `warned ${log[0].life} s`);
  assert.ok(burst.at.distanceTo(log[0].pos) < 1.5, `it burst ${burst.at.distanceTo(log[0].pos).toFixed(1)} from its mark`);
  const ahead = burst.at.clone().sub(burst.you), along = ahead.dot(v.clone().normalize());
  assert.ok(along > 75 && along < 105, `${along.toFixed(0)} ahead`);
  assert.ok(Math.abs(ahead.x) > 15, `${ahead.x.toFixed(0)} to one side`);
  assert.equal(gun.ai.place.bomb.slot.kind, 'smoke');
});

test('flying on or turning you are never hurt; only one at the place as it bursts is', () => {
  for (const turn of ['on', 'left', 'right', 'up']) {
    const { gun, v, fly } = range({ invincible: false });
    const ev = fly(9, () => {
      if (gun.ai.mode === 'marked' && turn !== 'on') v.set(turn === 'left' ? -60 : turn === 'right' ? 60 : 0, turn === 'up' ? 40 : 0, turn === 'up' ? -45 : 0);
    });
    assert.ok(of(ev, 'burst').length >= 1, `${turn}: none burst`);
    assert.equal(of(ev, 'playerHit').length, 0, turn);
  }
  const { sim, p, v, fly } = range({ invincible: false });
  const ev = fly(9, () => { const b = bombOf(sim); if (b && b.life < 0.1) { p.copy(b.pos).add(new Vector3(0, 0, 8)); v.set(0, 0, 0); } });
  assert.equal(of(ev, 'playerHit').length, 1);
  const lost = sim.player.dmg.shieldMax - sim.player.dmg.shield + sim.player.dmg.hullMax - sim.player.dmg.hull;
  assert.ok(of(ev, 'burst').length >= 1 && lost <= SMOKE_BOMB.damage * sim.difficulty.damage + 1e-6, `it took ${lost}`);
});

test('one shot breaks the bomb: no burst, no cloud, and the next is a rest away', () => {
  const { sim, fly } = range();
  let shot = 0;
  const ev = fly(12, () => {
    const b = bombOf(sim);
    if (!b || shot || b.life > 1.5) return;
    shot = sim.time;
    sim.projectiles.spawn({ pos: b.pos.clone().addScaledVector(new Vector3(0, 0, 1), 12), vel: new Vector3(0, 0, -700).add(b.vel), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  });
  assert.ok(shot > 0, 'no bomb came');
  assert.equal(of(ev, 'ordnanceHit').filter((e) => e.smoke).length, 1);
  assert.equal(of(ev, 'burst').length, 0);
  assert.equal(sim.smoke.clouds.length, 0);
  assert.equal(of(ev, 'smokeMark').length, 1);
});

test('a cloud is 88 across, hangs seven seconds in still air and three in a gust or by a tornado, which carry it off', () => {
  const life = (sim, cloud, each) => { const t = sim.time, from = cloud.pos.clone(); let gone = 0; run(sim, 9, () => { each?.(); if (cloud.left <= 0) gone ||= sim.time; return controls(sim); }); return { lasts: gone - t, went: cloud.pos.clone().sub(from) }; };
  const still = clouded('rocky');
  still.cloud.age = 2;
  assert.ok(inSmoke(still.sim.smoke, still.at.clone().add(new Vector3(43.5, 0, 0))) && !inSmoke(still.sim.smoke, still.at.clone().add(new Vector3(44.5, 0, 0))));
  still.cloud.age = 0;
  const calm = life(still.sim, still.cloud);
  assert.ok(Math.abs(calm.lasts - SMOKE.still) < 0.05, `${calm.lasts.toFixed(2)} s`);
  assert.equal(calm.went.length(), 0);

  const ice = clouded('ice'), g = ice.sim.hazards.gust;
  const gust = life(ice.sim, ice.cloud, () => Object.assign(g, { phase: 'blow', timer: 1, dir: [0, 1] }));
  assert.ok(Math.abs(gust.lasts - SMOKE.windy) < 0.05, `${gust.lasts.toFixed(2)} s`);
  assert.ok(gust.went.z > 30 && Math.abs(gust.went.x) < 1, `it went ${gust.went.toArray().map(Math.round)}`);

  const sand = clouded('desert'), [p] = sand.sim.hazards.spouts, by = sand.sim.hazards.spouts.slice(1);
  for (const s of by) s.x = sand.at.x - 1500;
  const twist = life(sand.sim, sand.cloud, () => { p.x = sand.at.x + 200; p.z = sand.at.z; });
  assert.ok(Math.abs(twist.lasts - SMOKE.windy) < 0.05, `${twist.lasts.toFixed(2)} s`);
  assert.ok(twist.went.x > 30, 'it is drawn toward the tornado');

  const late = clouded('ice'), h = late.sim.hazards; // a gust that finds it four seconds old
  h.gust.phase = 'idle';
  h.gust.timer = 4;
  const caught = life(late.sim, late.cloud);
  assert.ok(caught.lasts > 5 && caught.lasts < 6.6, `${caught.lasts.toFixed(2)} s`);
  assert.ok(gustStrength(null) === 0);
});

test('inside it no enemy sees you, nor you them less: guns hold their fire, missiles lose you, and your mark stays', () => {
  const { sim, at } = clouded('rocky');
  const flak = sim.spawnGround('flak', at.x + 100, at.z), f = sim.player.flight;
  const stay = (pos) => { f.position.copy(pos); f.velocity.set(0, 0, 0); };
  const out = at.clone().add(new Vector3(0, 90, 0));
  sim.smoke.clouds[0].left = 60;
  const seek = () => sim.ordnance.spawn({ kind: 'missile', pos: at.clone().add(new Vector3(300, 0, 0)), vel: new Vector3(0, 0, -60), speed: 60, turnRate: 0.1, life: 20, damage: 1, target: sim.player, targetId: sim.player.id, owner: 'enemy' });
  run(sim, 0.5, () => { stay(out); return controls(sim); });
  const one = seek();
  run(sim, 0.5, () => { stay(out); return controls(sim, { select: flak.id }); });
  assert.ok(visible(sim, flak) && one.target === sim.player && sim.player.target === flak);
  let fired = 0;
  run(sim, 6, () => { stay(at); return controls(sim); }).forEach((e) => { if (e.type === 'shot' && e.owner === 'enemy') fired++; });
  assert.ok(sim.player.unseen && !visible(sim, flak));
  assert.equal(one.target, null);
  assert.equal(sim.player.target, flak, 'your own mark went');
  const before = fired;
  run(sim, 3, () => { stay(out); return controls(sim); }).forEach((e) => { if (e.type === 'shot' && e.owner === 'enemy') fired++; });
  assert.ok(visible(sim, flak) && fired > before, 'the flak gun never fired outside it: the test proves nothing');
  assert.ok(before <= 1, `${before} shots at a ship in the smoke`);

  sim.callWing();
  const w = sim.wing[0];
  run(sim, 4, () => { stay(out); return controls(sim); });
  w.flight.position.copy(out);
  assert.ok(fairGame(w, sim));
  const two = seek();
  [two.target, two.targetId] = [w, w.id];
  w.flight.position.copy(at);
  assert.ok(!fairGame(w, sim));
  sim.step(DT, controls(sim));
  assert.equal(two.target, null, 'a missile kept after a wingman in the smoke');
});

test('however many smoke guns stand, you never have two clouds at once, and have twelve seconds between them', () => {
  const { sim, p, v, start, fly } = range({ guns: 4 });
  const marks = [], ends = [];
  let had = 0, most = 0;
  fly(120, () => {
    if (p.z < start.z - 560) p.copy(start);
    v.set(0, 0, -60);
    const n = sim.smoke.clouds.filter((c) => c.left > 0).length;
    most = Math.max(most, n);
    if (had && !n) ends.push(sim.time);
    had = n;
  }).forEach((e) => { if (e.type === 'smokeMark') marks.push(e); });
  assert.equal(most, 1);
  assert.ok(marks.length >= 3 && marks.length <= 7, `${marks.length} in two minutes`);
  assert.ok(ends.length >= 3);
});

test('its rest runs from the end of the last cloud, and a bomb that was shot down rests it as long', () => {
  const { sim, p, start, fly } = range({ guns: 3 });
  let ended = 0, next = 0, seen = false;
  fly(60, () => {
    if (p.z < start.z - 560) p.copy(start);
    const c = sim.smoke.clouds[0];
    if (c?.left > 0) seen = true;
    if (seen && !ended && !(c?.left > 0)) ended = sim.time;
    if (ended && !next && sim.enemies.some((e) => e.ai.mode === 'marked')) next = sim.time;
  });
  assert.ok(next - ended >= SMOKE_REST - 0.05, `${(next - ended).toFixed(1)} s`);
});

test('far off, cloaked, or with no clear ground on your way it sends nothing, and one who hides as it marks is spared', () => {
  const quiet = (how) => { const r = range(how.range); return of(r.fly(8, () => how.each?.(r)), 'smokeMark').length; };
  assert.ok(quiet({}) > 0);
  assert.equal(quiet({ each: ({ p, start }) => { p.copy(start); p.z += SMOKE_GUN.reach; } }), 0);
  assert.equal(quiet({ each: ({ sim }) => { sim.player.cloaked = true; } }), 0);
  const { sim, gun, fly } = range();
  let hid = false;
  const ev = fly(8, () => { hid ||= gun.ai.mode === 'marked'; sim.player.cloaked = hid; });
  assert.equal(of(ev, 'smokeMark').length, 1);
  assert.equal(of(ev, 'smokeFire').length, 0);
});

test('a place it picks is over clear ground all along your way, and no trap for a dive', () => {
  let found = 0, none = 0;
  for (const biome of ['rocky', 'forest', 'ice', 'desert', 'lava']) {
    const { terrain, smoke } = createSim({ seed: 5, surface: { biome } }), sim = { terrain, smoke, time: 100, player: { flight: null } };
    for (let i = 0; i < 400; i++) {
      const r = (n) => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
      const x = (r(1) - 0.5) * 1600, z = (r(2) - 0.5) * 1600, a = r(3) * 6.28, d = 100 + 500 * r(4), s = 20 + 130 * r(5), dive = (r(6) - 0.7) * 1.2;
      const from = new Vector3(x, terrain.surfaceAt(x, z) + 5, z), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const position = new Vector3(px, terrain.surfaceAt(px, pz) + 20 + 200 * r(7), pz);
      const velocity = from.clone().sub(position).setY(0).normalize().applyAxisAngle(new Vector3(0, 1, 0), (r(8) - 0.5) * 2).setY(dive).normalize().multiplyScalar(s);
      sim.player.flight = { position, velocity };
      const spot = smokeSpot(sim, sim.player, from, 1);
      if (!spot) { none++; continue; }
      found++;
      assert.ok(spot.flies >= SMOKE_BOMB.least && spot.flies <= SMOKE_BOMB.most);
      const at = (t) => position.clone().addScaledVector(velocity, t), burst = SMOKE_TELL + spot.flies;
      assert.ok(at(burst).distanceTo(spot.at) > 55, 'on your nose');
      const cloud = openCloud({ clouds: [] }, spot.at, 'you');
      cloud.age = 9;
      let last = null;
      for (let t = 0; t <= 4; t += 0.1) {
        const p = at(burst + t);
        if (t % 0.5 < 0.05) assert.ok(spot.at.y - terrain.surfaceAt(p.x, p.z) > 45, 'low ground clearance');
        if (smokeDepth(cloud, p.x, p.y, p.z) > 0) last = burst + t;
      }
      if (last !== null) { const p = at(last + 0.8); assert.ok(p.y > terrain.surfaceAt(p.x, p.z), 'a dive through it ends in the ground'); }
    }
  }
  assert.ok(found > 150 && none > 150, `${found} places, ${none} refusals: the test proves little`);
});

test('any ship flies straight out of it, slow or fast, still or carried along with the wind', () => {
  for (const ship of Object.keys(SHIPS)) for (const wind of [false, true]) for (const throttle of [0.35, 1]) {
    const { sim, at, cloud } = clouded(wind ? 'ice' : 'rocky', shipStats(startingProgress(3), ship));
    const f = sim.player.flight, start = new Vector3(0, 0, 1);
    cloud.age = 1;
    if (wind) Object.assign(sim.hazards.gust, { phase: 'blow', timer: 9, dir: [0, 1] });
    f.position.copy(at);
    f.throttle = throttle;
    f.velocity.copy(start).multiplyScalar(60 * throttle);
    let out = null;
    run(sim, 7, () => {
      if (out === null && !inSmoke(sim.smoke, f.position)) out = sim.time;
      return { ...controls(sim), aimDir: start, aimUp: new Vector3(0, 1, 0), throttle };
    });
    const most = throttle === 1 ? 1.6 : 3.6;
    assert.ok(out !== null && out < most, `${ship} at ${throttle}${wind ? ' in the wind' : ''}: ${out?.toFixed(2)} s`);
  }
});

test('it goes for your wing too, tells whom it is for, and keeps one cloud for them all', () => {
  const near = { you: 0, mate: 0 }, away = { you: 0, mate: 0 };
  for (const [tally, off] of [[near, 0], [away, 1500]]) for (let seed = 1; seed <= 4; seed++) {
    const { sim, gun, p, v, start } = range({ seed });
    const q = start.clone().setX(start.x + 200);
    run(sim, 150, () => {
      if (p.z < start.z - 560) { p.copy(start); q.z = start.z; }
      sim.player.flight.position.copy(p).x += off;
      sim.player.flight.velocity.copy(v);
      gun.dmg.hull = gun.dmg.hullMax;
      if (!sim.wing.some((w) => w.alive)) sim.callWing();
      sim.wing.forEach((w, i) => { w.flight.position.copy(q).y += 30 * i; w.flight.velocity.copy(v); w.dmg.hull = w.dmg.hullMax; });
      p.addScaledVector(v, DT);
      q.addScaledVector(v, DT);
      assert.ok(sim.smoke.clouds.filter((c) => c.by === 'wing').length <= 1 && sim.smoke.clouds.length <= 2);
      return controls(sim);
    }).filter((e) => e.type === 'smokeMark').forEach((e) => { tally[e.mate === undefined ? 'you' : 'mate']++; });
  }
  const share = near.mate / (near.you + near.mate);
  assert.ok(share > 0.08 && share < 0.45, `${near.mate} of ${near.you + near.mate} at the wing`);
  assert.ok(away.mate > 8 && away.you === 0, `far off, ${away.mate} at the wing and ${away.you} at you`);
});

test('it can be killed at any moment; its bomb in the air flies on, its spark with none goes out', () => {
  for (let at = 0.25; at < 9; at += 0.5) {
    const { sim, gun, fly } = range();
    let struck = false;
    const ev = fly(9, () => { if (!struck && sim.time >= at) { struck = true; sim.projectiles.spawn({ pos: gun.flight.position.clone().add(new Vector3(0, 14, 0)), vel: new Vector3(0, -400, 0), damage: 1e5, owner: 'player', life: 1, radius: 0.6 }); } });
    assert.ok(!gun.alive, `it stood at ${at} s`);
    assert.equal(of(ev, 'burst').filter((e) => e.kind === 'smoke').length, of(ev, 'smokeFire').length, `${at} s`);
  }
});

test('one meant for a wingman behind you is never sent where you are, and yours comes all the same', () => {
  for (const behind of [60, 90, 110]) {
    const { sim, gun, p, v, start, fly } = range({ invincible: false });
    let near = Infinity, wings = 0;
    const ev = fly(90, () => {
      if (p.z < start.z - 560) p.copy(start);
      gun.dmg.hull = gun.dmg.hullMax;
      if (!sim.wing.some((w) => w.alive)) sim.callWing();
      for (const w of sim.wing) { w.flight.position.copy(p).z += behind; w.flight.velocity.copy(v); w.dmg.hull = w.dmg.hullMax; }
      if (gun.ai.marks?.smoke) gun.ai.marks.smoke.wing ??= true; // it would go for them every time
      if (gun.ai.marks?.smoke?.wing) wings++;
      for (const c of sim.smoke.clouds) if (c.by === 'wing' && c.age < 0.1) near = Math.min(near, c.pos.distanceTo(p));
    });
    assert.ok(wings > 0, 'it never drew the wing');
    assert.ok(near > 55, `${behind} behind: one burst ${near.toFixed(0)} from you`);
    assert.equal(of(ev, 'playerHit').length, 0);
    assert.ok(of(ev, 'smokeMark').some((e) => e.mate === undefined), `${behind} behind: none came at you`);
  }
});
