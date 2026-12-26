// The Organ's keel and the guards that ride out of it (docs/superpowers/specs/2026-12-25-organ-design.md, "The guards", PR 4): when it
// opens, the waves and their cap; how a guard leaves its rail, whom it goes for, what sets it off, and that it goes down with its
// fort; the bay as a better mark; and all of it as it is drawn, in the racks and in the air.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';
import * as THREE from 'three';
import { BAY, UNIT, rack } from '../src/gen/warships/organlayout.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { isShut } from '../src/sim/boss.js';
import { SMALL, SPEED, createFront } from '../src/sim/organfront.js';
import { FAR, KEEL, RIDE, RINGS, WAVES } from '../src/sim/organwave.js';
import { gunPoint } from '../src/sim/pivots.js';
import { gunOn } from '../src/sim/rack.js';
import { facing } from '../src/sim/targeting.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 5000), V = (...p) => new THREE.Vector3(...p);
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } }); // enough of a canvas (actors.test.js)
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const { createOrganRing } = await import('../src/render/organring.js');

const is = (what) => (e) => e.type === 'organ' && e.what === what;
/** An Organ in open space, at rest, its horns at you: silent and its turrets gone, unless `loud`; `me` from its middle, held there. `drawn`: in the game's own scene. */
function met({ me = [0, 0, -500], phase = 1, loud = false, drawn = false } = {}) {
  const sim = openSpace(arena({}, {}, 3)), scene = new THREE.Group(), actors = drawn ? createActors(sim, scene) : null, boss = landed(sim.spawnBoss(V(), 'organ'));
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e5;
  const still = () => { if (boss.alive) { boss.flight.quaternion.identity(); boss.flight.position.set(0, 0, 0); boss.flight.velocity.set(0, 0, 0); } };
  still();
  for (const p of boss.parts) if (p.role === 'organgun' || p.role === 'organsat') { p.arrival = 0; if (!loud) { p.alive = false; } }
  const to = (n) => { boss.phase = n; boss.dmg.hull = boss.dmg.hullMax * [1, 0.8, 0.5][n - 1]; };
  to(phase);
  const f = sim.player.flight;
  const on = (seconds, { each = () => {}, input = {} } = {}) => {
    const events = [];
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      f.position.set(...me);
      f.velocity.set(0, 0, 0);
      still();
      if (!loud) boss.ai.wait = Infinity;
      actors?.beforeStep();
      sim.step(DT, controls(sim, { throttle: -1, ...input }));
      if (!actors) events.push(...sim.drainEvents().map((e) => ({ ...e, time: sim.time })));
      actors?.sync(DT, 1, sim.time);
      actors?.draw(DT, camera, 800);
      each();
    }
    return events;
  };
  return { sim, boss, bay: boss.ai.bay, on, to, scene, actors, me: sim.player, part: boss.parts.find((p) => p.role === 'organbay') };
}
/** A wave out, clear of its rails and on its way. */
const wave = (o) => { const m = met({ phase: 3, ...o }); m.on(KEEL.opens + RIDE.secs + 0.3); assert.equal(m.bay.guards.length, 5); return m; };

test('its keel opens at half its hull, or 100 s after it arrives, whichever is first', () => {
  const worn = met();
  worn.on(1);
  worn.to(2);
  assert.ok(!worn.on(1).some(is('keel')) && worn.bay.open === 0);
  worn.to(3);
  const opens = worn.on(KEEL.opens + 2 * DT).filter(is('keel'));
  assert.ok(opens.length === 1 && opens[0].first && worn.bay.open === 1);
  const slow = met();
  slow.boss.ai.age = KEEL.after - 1;
  assert.ok(!slow.on(0.9).some(is('keel')));
  assert.ok(slow.on(0.3).some(is('keel')));
  assert.equal(KEEL.after, 100);
});

test('three Forks and two Anvils ride out together, 25 in all; the next when one or none still flies, 8 s after the last at the least, never more than six up', () => {
  const { sim, bay, on } = met({ phase: 3 }), left = [];
  let most = 0;
  const see = () => { most = Math.max(most, bay.guards.filter((g) => g.alive).length); };
  for (const e of on(KEEL.opens + 0.1, { each: see })) if (is('wave')(e)) left.push(e.time);
  assert.deepEqual(bay.guards.map((g) => g.role).sort(), ['anvil', 'anvil', 'fork', 'fork', 'fork']);
  assert.equal(on(12, { each: see }).filter(is('wave')).length, 0, 'five are too many for another');
  for (const g of bay.guards.slice(0, 3)) g.alive = false;
  assert.equal(on(3, { each: see }).filter(is('wave')).length, 0, 'two too');
  const next = () => { bay.guards.slice(0, bay.guards.length - WAVES.few).forEach((g) => { g.alive = false; }); return on(9, { each: see }).filter(is('wave')); };
  for (const e of next()) left.push(e.time);
  while (bay.rows > 0) { const waves = next(); assert.equal(waves.length, 1); left.push(waves[0].time); }
  assert.equal(left.length, 5);
  left.slice(1).forEach((t, i) => assert.ok(t - left[i] >= WAVES.apart - 1e-6, `${t - left[i]}`));
  assert.equal(most, 6);
  for (const g of bay.guards) g.alive = false;
  assert.equal(on(12).filter(is('wave')).length, 0, 'the racks are empty');
  assert.equal(sim.enemies.filter((e) => e.role === 'fork' || e.role === 'anvil').length, 0);
});

test('a guard goes down its rail from its own place, out of reach till it is under the doors, and is then a ship of its own, clear of the fort', () => {
  const { bay, boss, on } = met({ phase: 3 });
  on(KEEL.opens + 2 * DT);
  const [g] = bay.guards;
  assert.ok(g.flight.position.distanceTo(V(...rack(0, 0)).multiplyScalar(UNIT)) < 1);
  assert.equal(gunOn(g), null, 'no cannon to take off a guard on its rail');
  assert.ok(isShut(g));
  on(1.5);
  assert.ok(!isShut(g) && g.mount && g.flight.position.y < BAY.sill * UNIT);
  const all = [...bay.guards];
  on(8);
  assert.ok(all.every((e) => e.alive && !e.mount && !isShut(e)));
  assert.ok(all.every((e) => e.dmg.hull === e.dmg.hullMax && e.flight.position.distanceTo(boss.flight.position) > 150), 'none of them scrapes it on the way out');
});

test('they go for a wingman near them or hurting the fort as for you, and all of them for you with you past 900', () => {
  const squad = (off) => {
    const sim = openSpace(bossSim({ boss: 'organ', number: 8, wing: 2, mates: 2, seed: 2 })), { boss } = sim, on = new Set();
    for (const p of boss.parts) p.alive = p.role === 'organbay';
    sim.invincible = true;
    boss.phase = 3;
    for (let t = 0; t < 40; t += DT) {
      sim.player.flight.position.copy(boss.flight.position).add(V(0, 0, off));
      sim.wing.forEach((w, i) => { w.dmg.hull = w.dmg.hullMax; w.flight.position.copy(boss.flight.position).add(V(i ? 260 : -260, -60, -330)); });
      boss.dmg.hull = boss.dmg.hullMax * 0.5;
      sim.step(DT, controls(sim, { throttle: -1 }));
      sim.drainEvents();
      if (t > 12) for (const g of boss.ai.bay.guards) if (!g.mount && !(g.ai.away > 0)) on.add(g.ai.quarry ? 'mate' : 'you');
    }
    return on;
  };
  assert.ok(squad(-380).has('mate'));
  assert.deepEqual([...squad(-(FAR + 150))], ['you']);
});

test('a guard holds its fire on the rail, you as near under it as you like', () => {
  const { bay, on } = met({ me: [0, -200, -250], phase: 3 }), fired = [];
  on(KEEL.opens + 2 * DT);
  const ids = new Set(bay.guards.map((g) => g.id));
  const events = on(RIDE.secs - 0.2);
  assert.ok(bay.guards.every((g) => g.mount));
  fired.push(...events.filter((e) => (e.type === 'shot' && ids.has(e.id)) || (e.type === 'organ' && e.what === 'glint')));
  assert.deepEqual(fired.map((e) => e.what ?? e.type), []);
});

test('a front that passes over a guard sets it off once: it fires twice as fast for 4 s, and is not hurt', () => {
  const { boss, bay, on, sim } = wave({ me: [0, 0, -420] });
  on(16);
  const g = bay.guards.find((e) => e.role === 'anvil'), was = g.dmg.hull + g.dmg.shield, shots = () => { g.fireCooldown = 4.5; return on(RINGS.secs - 0.1).filter((e) => e.type === 'shot' && e.id === g.id).length; };
  for (const e of bay.guards) if (e !== g) e.alive = false;
  bay.rows = 0;
  g.ai.rings = 0;
  const strike = (serial = 900) => { const dir = g.flight.position.clone().normalize(); boss.ai.fronts.push(createFront({ kind: SMALL, from: g.flight.position.clone().addScaledVector(dir, -SPEED * 0.05), spot: g.flight.position, who: sim.player, time: sim.time, serial, reach: 600 })); };
  const calm = shots();
  strike();
  const rang = on(1).filter(is('ring'));
  assert.equal(rang.length, 1, `${rang.length}`);
  assert.equal(rang[0].id, g.id);
  near(g.ai.rings, RINGS.secs - 0.95, 0.15);
  const quick = shots();
  assert.ok(quick >= 2 * calm - 1 && quick > calm, `${calm} shots, then ${quick}`);
  assert.ok(g.dmg.hull + g.dmg.shield >= was);
  strike(901);
  on(0.5);
  g.fireCooldown = 5;
  on(1);
  near(5 - g.fireCooldown, 1 * RINGS.faster, 0.05, 'its guns ready twice as soon');
  on(RINGS.secs);
  assert.ok(!(g.ai.rings > 0) && sim.boss.alive);
});

test('an Anvil glints half a second before each shell, and its muzzles are drawn where the shell leaves; a stun puts it out', () => {
  const { bay, on } = wave({ me: [0, 0, -420] });
  const anvils = bay.guards.filter((e) => e.role === 'anvil');
  const events = on(50), glints = events.filter(is('glint')), shots = events.filter((e) => e.type === 'shot' && anvils.some((g) => g.id === e.id));
  assert.ok(shots.length > 6, `${shots.length}`);
  for (const s of shots) assert.ok(glints.some((e) => e.id === s.id && s.time - e.time > 0.25 && s.time - e.time < 0.75), 'told');
  const g = anvils[0];
  for (let t = 0; t < 20 && !(g.ai.glint > 0); t += DT) on(DT);
  assert.ok(g.ai.glint > 0);
  g.stun = 1;
  on(DT);
  assert.equal(g.ai.glint, null);
  assert.ok(gunPoint(g, 0, V()).distanceTo(g.flight.position) < 7);
});

test('shot down by the dozen, guards drop nothing and count for no combo', () => {
  const { sim, bay, on } = wave({ me: [0, 0, -420] }), seen = [];
  for (let n = 0; n < 60; n++) {
    for (let t = 0; t < 20 && !bay.guards.some((e) => e.alive && !e.mount); t += 1) on(1);
    const g = bay.guards.find((e) => e.alive && !e.mount);
    if (!g) break;
    Object.assign(g.dmg, { hull: 0.01, shield: 0 });
    g.stun = Infinity;
    g.flight.velocity.set(0, 0, 0);
    shoot(sim, g.flight.position.clone().add(V(0, 0, -12)), V(0, 0, 1));
    seen.push(...on(0.2));
    bay.rows = Math.max(bay.rows, 1);
  }
  assert.ok(seen.filter((e) => e.type === 'kill').length >= 40, `${seen.filter((e) => e.type === 'kill').length} shot down`);
  assert.equal(seen.filter((e) => e.type === 'drop').length, 0);
  assert.equal(sim.combo, 1);
});

test('a guard pays nothing and drops nothing; and it goes down with its fort, dark at once and all gone in 2 s', () => {
  const { sim, boss, bay, on } = wave({ me: [0, 0, -420] }), before = sim.score;
  const [g] = bay.guards;
  g.dmg.hull = 0.01;
  g.stun = Infinity;
  g.flight.velocity.set(0, 0, 0);
  shoot(sim, g.flight.position.clone().add(V(0, 0, -40)), V(0, 0, 1));
  const dies = on(0.4).filter((e) => e.type === 'kill' || e.type === 'drop');
  assert.ok(!g.alive && !dies.some((e) => e.type === 'drop'));
  assert.equal(sim.score, before);
  bay.since = 100; // the next row on its rails as it falls
  bay.guards.filter((e) => e.alive).slice(0, 3).forEach((e) => { e.alive = false; });
  on(0.5);
  const flying = bay.guards.filter((e) => e.alive && !e.mount), riding = bay.guards.filter((e) => e.alive && e.mount);
  assert.ok(flying.length > 0 && riding.length === 5);
  kill(sim, boss, on);
  assert.ok(!boss.alive);
  assert.ok(riding.every((e) => !e.alive) && flying.every((e) => e.stun === Infinity || !e.alive));
  assert.equal(on(1.9).filter((e) => e.type === 'shot' && flying.some((f) => f.id === e.id)).length, 0);
  on(0.3);
  assert.ok(flying.every((e) => !e.alive));
});

/** Your own shot brings `boss` down. */
function kill(sim, boss, on) {
  boss.dmg.hull = 1;
  boss.phase = 3;
  for (let t = 0; t < 4 && boss.alive; t += DT) { shoot(sim, V(0, 0, -300), V(0, 0, 1)); on(DT); }
}
/** A shot of yours, of so much `damage`, from `pos` along `dir`. */
function shoot(sim, pos, dir, damage = 50) { sim.projectiles.spawn({ pos, vel: dir.multiplyScalar(420), damage, owner: 'player', life: 2, radius: 1, source: sim.player.id }); }

test('the bay is no mark till its doors are open; then a shot in it does half as much again to the fort, and it never breaks', () => {
  const { sim, part, boss, on, to } = met();
  on(0.5);
  assert.ok(isShut(part));
  shoot(sim, V(0, -250, BAY.fore * UNIT + 40), V(0, 1, 0), 1); // at its shut doors
  on(1);
  to(3);
  on(KEEL.opens + 0.1);
  assert.ok(!isShut(part) && part.alive);
  const below = part.flight.position.clone().add(V(0, -200, 0)), above = part.flight.position.clone().add(V(0, 200, 0));
  assert.ok(facing(part, below) && !facing(part, above), 'it faces down, where the wing and your own guns can take it from');
  boss.ai.bay.rows = 0;
  boss.ai.bay.guards.forEach((g) => { g.alive = false; });
  boss.dmg.shield = boss.dmg.shieldMax = 0;
  const takes = (from, dir) => { const was = boss.dmg.hull; shoot(sim, from, dir, 5); on(4); return was - boss.dmg.hull; };
  const blade = takes(V(0, 0, -330), V(0, 0, 1)), inside = takes(part.flight.position.clone().add(V(0, -80, 0)), V(0, 1, 0));
  assert.ok(blade > 0);
  near(inside / blade, ROLE_STATS.organbay.weak, 0.02);
  assert.ok(part.alive);
  assert.equal(boss.hull.solids.some((s) => s.center.y < BAY.sill * UNIT + 4 && Math.abs(s.center.x) < 40 && s.half.x > 25 && s.center.z > BAY.fore * UNIT && s.center.z < BAY.aft * UNIT), false, 'its doors are out of the way');
});

test('its racks are drawn once its doors part, a row gone with each wave; a guard on its rail and one in the air as ships; and its own shot ends it with them all', () => {
  const { sim, boss, bay, on, to, scene, actors } = met({ me: [0, -90, -430], drawn: true }), racks = () => scene.getObjectByName('organ racks');
  on(0.5);
  assert.ok(racks() && !racks().visible, 'not drawn while it is shut');
  to(3);
  on(1);
  assert.ok(racks().visible);
  on(KEEL.opens);
  const [g] = bay.guards, mesh = () => actors.meshOf(g);
  assert.ok(g.mount && mesh().visible && mesh().position.distanceTo(g.flight.position) < 0.5);
  on(4);
  assert.ok(!g.mount && mesh().position.distanceTo(g.flight.position) < 2);
  g.ai.rings = 3;
  on(DT);
  const ring = scene.getObjectByName('organ ring');
  assert.ok(ring.visible && ring.count > 10);
  for (let i = 0; i < ring.count; i++) {
    const bar = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3();
    ring.getMatrixAt(i, bar);
    bar.decompose(at, new THREE.Quaternion(), size);
    assert.ok(at.distanceTo(mesh().position) < 10 && size.y > 0.3 && size.y < 10 && size.x < 0.1, `a bar at its edge: ${at.distanceTo(mesh().position)}, ${size.toArray()}`);
  }
  g.ai.rings = 0;
  on(DT);
  assert.ok(!ring.visible);
  bay.guards.slice(0, 4).forEach((e) => { e.alive = false; });
  on(3.5);
  assert.ok(bay.guards.some((e) => e.mount) || bay.rows === 3);
  kill(sim, boss, on);
  assert.ok(!boss.alive);
  on(9);
  assert.ok(!racks()?.visible, 'gone with it');
  assert.equal(sim.enemies.filter((e) => e.alive && (e.role === 'fork' || e.role === 'anvil')).length, 0);
});

test('your own ship\'s edges shimmer while your hull rings, and stop as it dies away', () => {
  const ring = createOrganRing(new THREE.Group(), { calm: () => false }), you = { id: 'you', alive: true, radius: 5, flight: { position: V(40, -8, 12), quaternion: new THREE.Quaternion() } }, ringing = new Map();
  const sim = { player: you, boss: { role: 'organ', ai: { bay: { guards: [] }, ringing } } }, draw = () => ring.sync(sim, 1.3, (s) => s.flight);
  draw();
  assert.ok(!ring.mesh.visible);
  ringing.set('you', { deep: 1, left: 4 });
  draw();
  assert.ok(ring.mesh.visible && ring.mesh.count === 12, `${ring.mesh.count}`);
  for (let i = 0; i < ring.mesh.count; i++) {
    const bar = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3();
    ring.mesh.getMatrixAt(i, bar);
    bar.decompose(at, new THREE.Quaternion(), size);
    const off = at.distanceTo(you.flight.position);
    assert.ok(off > 2 && off < 8 && size.y > 2 && size.y < 6, `a bar down its side: ${off}, ${size.toArray()}`);
  }
  ringing.get('you').left = -0.1;
  draw();
  assert.ok(!ring.mesh.visible);
  sim.boss = null; // it has fallen
  draw();
});

test('ringing makes nothing but a few loose numbers a frame: six guards, ten thousand frames, what is swept up counted too', async () => {
  const ring = createOrganRing(new THREE.Group(), { calm: () => false }), poseOf = (g) => g.flight;
  const guards = Array.from({ length: 6 }, (_, i) => ({ alive: true, role: i % 2 ? 'fork' : 'anvil', ai: { rings: 3.3 }, flight: { position: V(i * 10.3, -5.1, 2.2), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 0.3, 0.2, 0.1)) } }));
  const sim = { player: { id: 'you', alive: true, radius: 4, flight: guards[0].flight }, boss: { role: 'organ', ai: { bay: { guards }, ringing: new Map([['you', { deep: 3, left: 4 }]]) } } }, session = new Session();
  let time = 0.5;
  const draw = () => ring.sync(sim, (time += DT), poseOf);
  for (let i = 0; i < 5000; i++) draw();
  session.connect();
  await session.post('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let i = 0; i < 10000; i++) draw();
  const { profile } = await session.post('HeapProfiler.stopSampling');
  session.disconnect();
  const made = (n) => n.children.reduce((a, c) => a + made(c), n.selfSize), under = (n) => (n.callFrame.functionName === 'sync' ? made(n) : n.children.reduce((a, c) => a + under(c), 0));
  assert.ok(under(profile.head) / 10000 < 300, `${under(profile.head) / 10000} bytes a frame`);
});

function near(a, b, within, what = '') { assert.ok(Math.abs(a - b) <= within, `${what} ${a} is not ${b}`); }
