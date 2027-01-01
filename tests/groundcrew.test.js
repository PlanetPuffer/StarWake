// The rocket carrier and the repair rig (src/sim/groundcrew.js; docs/superpowers/specs/2026-12-25-new-ground-defences-design.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FAN } from '../src/gen/shipkit/groundcrew.js';
import { DRIVE, REPAIR, ROCKETS } from '../src/sim/groundcrew.js';
import { barrel } from '../src/sim/pivots.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls, run } from './simkit.js';

/** A quiet surface sim (no sector, so nothing spawns) with one `role` on dry ground, and the player held where `at` says. */
function range(role, { seed = 3, invincible = true, biome = 'ice' } = {}) {
  const sim = createSim({ seed, surface: { biome } });
  sim.invincible = invincible;
  let x = 0;
  while (sim.terrain.liquidAt(x, 0)) x += 25;
  const gun = sim.spawnGround(role, x, 0, 77, { guard: true }), from = gun.flight.position.clone();
  const hold = (at, vel = new Vector3()) => { sim.player.flight.position.copy(at); sim.player.flight.velocity.copy(vel); };
  const watch = (seconds, at, vel, each) => run(sim, seconds, () => { hold(typeof at === 'function' ? at() : at, vel); each?.(); return controls(sim); });
  return { sim, gun, from, hold, watch };
}
const up = (from, y = 200, z = 250, x = 0) => from.clone().add(new Vector3(x, y, z));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rockets = (sim, id) => { const out = []; sim.ordnance.forEachActive((o) => { if (o.source === id) out.push(o); }); return out; };

// ---------- the rocket carrier ----------

test('a rocket carrier sets, fires twelve rockets, packs up and drives to another stand, over and over', () => {
  const { sim, gun, from, watch } = range('rocketcarrier');
  const modes = [], stands = [], spans = {};
  let began = 0;
  const events = watch(40, up(from), undefined, () => {
    const { mode, up: set } = gun.ai;
    if (gun.flight.velocity.length() > 0) assert.ok(mode === 'pack' && set === 0, `it drives while it is ${mode}, ${set} set`);
    assert.ok(flat(gun.flight.position, from) < ROCKETS.roam + 3, 'it has left its site');
    const under = sim.terrain.surfaceAt(gun.flight.position.x, gun.flight.position.z);
    assert.ok(Math.abs(gun.flight.position.y - gun.plan.foot - under) < 1.5, 'it is off the ground');
    if (modes.at(-1) === mode) return;
    if (modes.length) (spans[modes.at(-1)] ??= []).push(sim.time - began);
    began = sim.time;
    modes.push(mode);
    if (mode === 'set') stands.push(gun.flight.position.clone());
  });
  assert.deepEqual(modes.slice(0, 6), ['pack', 'set', 'fire', 'stow', 'pack', 'set']);
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(Math.abs(mean(spans.set) - ROCKETS.set) < 0.05 && Math.abs(mean(spans.stow) - ROCKETS.stow) < 0.05);
  assert.ok(mean(spans.fire) > 0.85 && mean(spans.fire) < 1.25, `it fires for ${mean(spans.fire).toFixed(2)} s`);
  assert.ok(stands.length >= 4 && stands.length <= 7, `${stands.length} volleys in 40 s`);
  for (let i = 1; i < stands.length; i++) assert.ok(flat(stands[i], stands[i - 1]) > ROCKETS.move[0] - 3, `stand ${i} is ${flat(stands[i], stands[i - 1]).toFixed(0)} from the last`);
  const volleys = events.filter((e) => e.type === 'snipe').length, sent = events.filter((e) => e.type === 'missile');
  assert.ok(sent.length >= 12 * (volleys - 1) && sent.length <= 12 * volleys, `${sent.length} rockets in ${volleys} volleys`);
  assert.equal(sent.filter((e) => !e.quiet).length, Math.ceil(sent.length / 3), 'each round of three is heard once');
});

test('its rockets fly straight in three lanes, from the mouths of their own pods, and hunt nobody', () => {
  const { sim, gun, from, watch } = range('rocketcarrier');
  const ways = [], seen = new Set();
  watch(5.2, up(from), undefined, () => {
    for (const o of rockets(sim, gun.id)) {
      if (seen.has(o.serial * 1000 + o.index)) continue;
      seen.add(o.serial * 1000 + o.index);
      ways.push({ way: o.vel.clone().normalize(), off: o.vel.angleTo(barrel(gun, 0, new Vector3())), o, id: o.serial });
      assert.ok(o.pos.distanceTo(gun.flight.position) < 20, 'it left from off the carrier');
      assert.equal(o.target, null);
      assert.equal(o.vel.length().toFixed(1), ROCKETS.speed.toFixed(1));
    }
    assert.ok(sim.ordnance.homingOn(sim.player, []).length === 0, 'it is warned of as a missile that hunts you');
    for (const w of ways) if (w.o.active && w.o.serial === w.id) assert.ok(w.o.vel.angleTo(w.way) < 1e-3, 'a rocket turned');
  });
  assert.equal(ways.length, 12);
  assert.equal(ways.filter((w) => w.off < 0.02).length, 4, 'four go up the middle');
  assert.equal(ways.filter((w) => Math.abs(w.off - FAN) < 0.02).length, 8, 'eight go wide');
  const across = new Vector3().crossVectors(ways[0].way, new Vector3(0, 1, 0));
  assert.equal(ways.filter((w) => w.way.dot(across) > 0.2).length, 4);
  assert.equal(ways.filter((w) => w.way.dot(across) < -0.2).length, 4);
});

test('they catch a player who flies straight on, and miss one who turns as it fires', () => {
  const fly = (turns) => {
    const { gun, from, watch } = range('rocketcarrier', { invincible: false });
    const p = up(from, 180, 200, -250), v = new Vector3(70, 0, 0);
    gun.ai.timer = 0;
    const ev = watch(6, () => {
      if (turns && gun.ai.mode === 'fire') v.applyAxisAngle(new Vector3(1, 0, 0), 0.9 * DT);
      if (turns && gun.ai.mode === 'stow') v.set(20, 65, 0);
      return p.addScaledVector(v, DT);
    }, v);
    return ev.filter((e) => e.type === 'playerHit').length;
  };
  assert.ok(fly(false) >= 3, `${fly(false)} hits`);
  assert.ok(fly(true) <= 1, `${fly(true)} hits on one who climbs away`);
});

test('with nobody in reach, or a cloaked player, it fires nothing; one who goes as it fires spares himself the rest', () => {
  const far = range('rocketcarrier');
  assert.equal(far.watch(12, up(far.from, 200, ROCKETS.reach + 200)).filter((e) => e.type === 'missile' || e.type === 'snipe').length, 0);
  const dark = range('rocketcarrier');
  dark.watch(12, up(dark.from), undefined, () => { dark.sim.player.cloaked = true; });
  assert.equal(dark.gun.ai.mode, 'pack');
  const gone = range('rocketcarrier');
  let sent = 0;
  gone.watch(8, () => (sent >= 4 ? up(gone.from, 200, 2000) : up(gone.from)), undefined, () => { sent = Math.max(sent, gone.gun.ai.sent); });
  assert.ok(sent >= 4 && sent <= 5, `${sent} left`);
});

test('a stun ends its volley and its drive', () => {
  const { gun, from, watch } = range('rocketcarrier');
  watch(8, up(from), undefined, () => { if (gun.ai.sent === 6) gun.stun = 1; });
  assert.ok(gun.ai.mode !== 'fire');
  const drive = range('rocketcarrier');
  let at = null;
  drive.watch(12, up(drive.from), undefined, () => {
    if (!at && drive.gun.flight.velocity.length() > 15) { drive.gun.stun = 1; at = drive.gun.flight.position.clone(); }
    if (at && drive.gun.stun > 0) assert.ok(flat(drive.gun.flight.position, at) < 1, 'it drove on, stunned');
  });
  assert.ok(at, 'it never drove');
});

test('it drives through nothing that stands there, and stays where it is with no way out', () => {
  const { sim, gun, from, watch } = range('rocketcarrier');
  for (let a = 0; a < 12; a++) sim.placeStructure('bunker', from.x + Math.sin((a * Math.PI) / 6) * 32, from.z + Math.cos((a * Math.PI) / 6) * 32, 0);
  let fired = 0;
  watch(24, up(from), undefined, () => { fired = Math.max(fired, gun.ai.sent); });
  assert.ok(flat(gun.flight.position, from) < 1, 'it left a ring of bunkers');
  assert.equal(fired, 12);
  for (let seed = 1; seed <= 4; seed++) { // over a real planet's sites, beside all that stands there
    const site = createSim({ seed, surface: { biome: 'rocky' }, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    site.invincible = true;
    const crew = site.enemies.filter((e) => e.alive && e.role === 'battery' && !e.objective).map((e) => { e.alive = false; return site.spawnGround('rocketcarrier', e.flight.position.x, e.flight.position.z, 5, { objective: false, guard: true }); });
    const p = site.player.flight, stood = site.enemies.filter((e) => e.alive && e.grounded && !crew.includes(e));
    run(site, 30, () => {
      if (crew.length) p.position.copy(crew[0].flight.position).add(new Vector3(100, 220, 200));
      for (const e of crew) for (const o of stood) if (o.alive && e.alive) assert.ok(flat(e.flight.position, o.flight.position) > (e.plan.radius + o.plan.radius) * 0.6, `seed ${seed}: it drove into a ${o.role}`);
      return controls(site);
    });
  }
});

/** Two that drive on one line, each to the other's far side, `mates` ({ role }) by who was there first: how near they came, and when each was there. */
function meet(first, second, apart = 120) {
  const { sim, gun: a, from, watch } = range(first), b = sim.spawnGround(second, from.x + apart, from.z, 77, { guard: true }), got = [null, null];
  const ends = [{ x: from.x + apart, z: from.z }, { x: from.x, z: from.z }], began = sim.time;
  for (const [i, e] of [a, b].entries()) {
    e.ai.home = { x: from.x + apart / 2, z: from.z };
    if (e.role === 'repairrig') Object.assign(e.ai, { mode: 'go', patient: { alive: true, dmg: { hull: 1, hullMax: 1e9 }, hurtAt: Infinity, flight: { position: ends[i] } } });
    else Object.assign(e.ai, { mode: 'pack', timer: 99 });
    e.ai.drive.way.push({ ...ends[i] });
  }
  let near = Infinity;
  watch(14, up(from), undefined, () => {
    near = Math.min(near, flat(a.flight.position, b.flight.position));
    for (const [i, e] of [a, b].entries()) if (!got[i] && flat(e.flight.position, ends[i]) < 4) got[i] = sim.time - began;
  });
  return { a, b, near, got, room: 0.75 * (a.plan.radius + b.plan.radius) };
}

test('one that drives stops short of who comes to stand in its way, and goes round him if he stays', () => {
  for (const role of ['rocketcarrier', 'repairrig']) {
    const { sim, gun, from, watch } = range(role, { seed: 3 }), patient = sim.spawnGround('battery', from.x + 80, from.z + 20, 5, { guard: true });
    if (role === 'repairrig') patient.dmg.hull = patient.dmg.hullMax * 0.2;
    else { gun.ai.mode = 'pack'; gun.ai.timer = 99; gun.ai.home = { x: from.x, z: from.z }; gun.ai.drive.way.push({ x: from.x + 50, z: from.z }); }
    let there = null, near = Infinity, stood = 0, last = 0, hardest = 0;
    watch(18, up(from, 300, 1500), undefined, () => {
      const p = gun.flight.position, v = gun.flight.velocity;
      if (!there && v.length() > 20 && flat(p, from) > 4) there = sim.spawnGround('fieldgun', p.x + (v.x / v.length()) * 24, p.z + (v.z / v.length()) * 24, 5, { guard: true });
      if (there) { near = Math.min(near, flat(there.flight.position, p)); hardest = Math.max(hardest, last - v.length()); if (v.length() === 0) stood++; }
      last = v.length();
    });
    assert.ok(there && near > 0.75 * (gun.plan.radius + there.plan.radius), `${role}: ${near} off him`);
    assert.ok(stood > 0 && hardest < 4, `${role}: it brakes, ${hardest} at once`);
    if (role === 'repairrig') assert.ok(patient.dmg.hull > patient.dmg.hullMax * 0.9, `it got to whom it was for: ${share(patient)}`);
  }
});

test('two that meet head on never drive into each other, and both get on', () => {
  const rigs = meet('repairrig', 'repairrig');
  assert.ok(rigs.near > rigs.room, `two rigs: ${rigs.near}`);
  assert.ok(rigs.got[0] < 12, `the first of them gets there: ${rigs.got}`);
  assert.ok(flat(rigs.b.flight.position, rigs.a.flight.position) > 2 * rigs.room / 1.5 && rigs.b.ai.patient === null, 'the other made way');
  for (const pair of [['rocketcarrier', 'repairrig'], ['repairrig', 'rocketcarrier'], ['rocketcarrier', 'rocketcarrier']]) {
    const { near, got, room } = meet(...pair);
    assert.ok(near > room, `${pair}: ${near}`);
    assert.ok(got[0] < 12, `${pair}: ${got}`);
  }
});

// ---------- the repair rig ----------

/** A rig, and a `role` hurt to `share` of its hull `far` off. */
function mending({ role = 'battery', share = 0.3, far = 70, seed = 3 } = {}) {
  const r = range('repairrig', { seed });
  const patient = r.sim.spawnGround(role, r.from.x + far, r.from.z + 20, 5, { guard: true });
  patient.dmg.hull = patient.dmg.hullMax * share;
  return { ...r, patient, away: up(r.from, 300, 1500) };
}
const share = (e) => e.dmg.hull / e.dmg.hullMax;

test('a rig drives to what is hurt and mends all of it in five seconds, for one of its charges', () => {
  const { sim, gun, patient, away, watch } = mending({ share: 0.01 });
  let began = 0, ended = 0;
  const events = watch(20, away, undefined, () => {
    if (!began && gun.ai.mode === 'mend') began = sim.time;
    if (!ended && share(patient) === 1) ended = sim.time;
    if (gun.flight.velocity.length() > 0) assert.ok(gun.flight.velocity.length() <= DRIVE.speed + 1e-6);
  });
  assert.ok(began && ended, 'it never mended it');
  assert.ok(Math.abs(ended - began - 0.99 / REPAIR.rate) < 0.1, `${(ended - began).toFixed(2)} s`);
  assert.equal(gun.ai.left, REPAIR.charges - 1);
  assert.ok(events.some((e) => e.type === 'weld'));
  assert.equal(gun.ai.open, 0, 'it never shut again');
});

test('it has five repairs in all, then does nothing more', () => {
  const { gun, patient, away, watch } = mending();
  let mends = 0, was = '';
  watch(120, away, undefined, () => {
    if (gun.ai.mode === 'mend' && was !== 'mend') mends++;
    was = gun.ai.mode;
    if (share(patient) === 1) patient.dmg.hull = patient.dmg.hullMax * 0.4;
  });
  assert.equal(mends, REPAIR.charges);
  assert.equal(gun.ai.left, 0);
  assert.equal(gun.ai.mode, 'spent');
  assert.equal(share(patient), 0.4);
});

test('it mends nothing destroyed, no shield, nothing barely scratched, no carrier, no rig and nothing alive', () => {
  const dead = mending();
  dead.patient.alive = false;
  dead.watch(8, dead.away);
  assert.equal(dead.gun.ai.left, REPAIR.charges);
  const shield = mending({ role: 'generator' });
  let mended = 0;
  Object.assign(shield.patient.dmg, { shield: 0, regenTimer: 99 }); // (so its shield does not come back by itself)
  shield.watch(16, shield.away, undefined, () => {
    if (shield.gun.ai.mode === 'mend') mended++;
    assert.equal(shield.patient.dmg.shield, 0, 'its shield is mended');
  });
  assert.ok(mended > 100 && share(shield.patient) > 0.99);
  const scratched = mending({ share: 0.95 });
  scratched.watch(8, scratched.away);
  assert.ok(flat(scratched.gun.flight.position, scratched.from) < 1, 'it went to one barely scratched');
  for (const role of ['rocketcarrier', 'repairrig', 'hive']) {
    const r = mending({ role });
    r.watch(8, r.away);
    assert.ok(share(r.patient) < 0.31, `it mended a ${role}`);
  }
  const off = mending({ far: REPAIR.reach + 40 });
  off.watch(8, off.away);
  assert.ok(flat(off.gun.flight.position, off.from) < 1, 'it left its own site');
});

test('it goes to one still under fire, and waits beside it, shut, till the fire has stopped a while', () => {
  const { sim, gun, patient, from, away, watch } = mending({ share: 0.5 });
  watch(10, away, undefined, () => { patient.hurtAt = sim.time; });
  assert.ok(flat(gun.flight.position, from) > 30 && gun.flight.velocity.length() === 0, 'it is not beside it');
  assert.ok(gun.ai.open === 0 && gun.ai.left === REPAIR.charges && share(patient) === 0.5);
  let began = 0;
  watch(6, away, undefined, () => { if (!began && gun.ai.mode === 'mend') began = sim.time; });
  assert.ok(Math.abs(began - patient.hurtAt - REPAIR.calm - REPAIR.open) < 0.1, `${(began - patient.hurtAt).toFixed(2)} s`);
});

test('one hit on its patient ends a repair, and the charge is gone', () => {
  const { sim, gun, patient, away, watch } = mending({ share: 0.1 });
  let hit = false;
  watch(12, away, undefined, () => {
    if (!hit && gun.ai.mode === 'mend' && gun.ai.timer < 4) {
      hit = true;
      sim.projectiles.spawn({ pos: patient.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -400, 0), damage: 1, owner: 'player', life: 1, radius: 0.6 });
    }
    if (hit && sim.time - patient.hurtAt > 0.1 && sim.time - patient.hurtAt < REPAIR.calm + REPAIR.open - 0.1) assert.notEqual(gun.ai.mode, 'mend');
  });
  assert.ok(hit);
  assert.ok(gun.ai.left < REPAIR.charges);
});

test('a target shot without a pause falls as it did with the rig beside it', () => {
  const { sim, patient, away, watch } = mending({ share: 1 });
  let shots = 0;
  watch(14, away, undefined, () => {
    if (patient.alive && Math.floor(sim.time * 2) !== Math.floor((sim.time - DT) * 2)) { sim.projectiles.spawn({ pos: patient.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -400, 0), damage: 10, owner: 'player', life: 1, radius: 0.6 }); shots++; }
  });
  assert.ok(!patient.alive && shots <= Math.ceil(patient.dmg.hullMax / 10) + 2, `${shots} shots`);
});

test('both can be killed at every moment of what they do, and a stun stops either', () => {
  for (const role of ['rocketcarrier', 'repairrig']) for (let at = 0.5; at < 12; at += 0.75) {
    const r = role === 'repairrig' ? mending() : range(role), eye = r.away ?? up(r.from);
    r.watch(at, eye);
    r.gun.stun = 0.3;
    r.watch(0.2, eye);
    r.sim.projectiles.spawn({ pos: r.gun.flight.position.clone().add(new Vector3(0, 14, 0)), vel: new Vector3(0, -400, 0), damage: 1e5, owner: 'player', life: 1, radius: 0.6 });
    r.watch(0.3, eye);
    assert.ok(!r.gun.alive, `the ${role} lives after ${at} s`);
    r.watch(1, eye);
  }
});

test('two rigs never mend one thing, and one that finds its patient whole keeps its charge', () => {
  const { sim, gun, patient, from, away, watch } = mending({ share: 0.2 });
  const other = sim.spawnGround('repairrig', from.x + 140, from.z + 20, 9, { guard: true });
  watch(16, away, undefined, () => assert.ok(!(gun.ai.patient && gun.ai.patient === other.ai.patient)));
  assert.equal(share(patient), 1);
  assert.equal(gun.ai.left + other.ai.left, 2 * REPAIR.charges - 1);
  const whole = mending();
  whole.watch(12, whole.away, undefined, () => { if (whole.gun.ai.mode === 'go') whole.patient.dmg.hull = whole.patient.dmg.hullMax; });
  assert.equal(whole.gun.ai.left, REPAIR.charges);
});

test('at real sites a rig finds its way to half of what stands on the ground near it or more, and drives through none of it', () => {
  let near = 0, reached = 0;
  for (const biome of ['rocky', 'forest', 'ice', 'desert']) for (let seed = 1; seed <= 8; seed++) {
    const sim = createSim({ seed, surface: { biome }, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    sim.invincible = true;
    for (const e of sim.enemies.filter((x) => x.alive && x.role === 'radar' && !x.objective)) { // a rig for every radar
      e.alive = false;
      sim.spawnGround('repairrig', e.flight.position.x, e.flight.position.z, 5, { objective: false, guard: true });
    }
    for (const rig of sim.enemies.filter((e) => e.alive && e.role === 'repairrig')) {
      const by = sim.enemies.filter((e) => e.alive && e.grounded && e !== rig && e.class === 'structure' && !e.ai.drive && flat(e.flight.position, rig.flight.position) < REPAIR.reach), mended = new Set();
      rig.ai.left = by.length + 1;
      for (const e of by) e.dmg.hull = e.dmg.hullMax * 0.3;
      run(sim, 60, () => {
        sim.player.flight.position.set(4000, 900, 4000);
        if (rig.flight.velocity.length() > 0) for (const e of by) assert.ok(flat(rig.flight.position, e.flight.position) > (rig.plan.radius + e.plan.radius) * 0.7, `${biome} ${seed}: it drove through a ${e.role}`);
        if (rig.ai.mode === 'mend' && rig.ai.patient) { mended.add(rig.ai.patient); rig.ai.patient.dmg.hull = rig.ai.patient.dmg.hullMax; }
        return controls(sim);
      });
      near += by.length;
      reached += mended.size;
    }
  }
  assert.ok(near >= 40 && reached / near >= 0.5, `${reached} of ${near}`);
});

test('at real sites neither vehicle tips into a crack or drops through one, driving, turning or standing where it stopped', () => {
  // Ice 19 has a crack whose floor is level, across a rig's way; ice 22 one that a carrier's nose would stop over.
  let moved = 0;
  for (const [biome, seed] of [['ice', 5], ['ice', 19], ['ice', 22]]) {
    const sim = createSim({ seed, surface: { biome }, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0 } });
    sim.invincible = true;
    for (const e of sim.enemies.filter((x) => x.alive && !x.objective && (x.role === 'radar' || x.role === 'battery'))) { // a rig for every radar, a carrier for every battery, beside its own
      e.alive = false;
      sim.spawnGround(e.role === 'radar' ? 'repairrig' : 'rocketcarrier', e.flight.position.x, e.flight.position.z, 5, { objective: false, guard: true });
    }
    const cast = sim.enemies.filter((e) => e.alive && !e.objective && (e.role === 'repairrig' || e.role === 'rocketcarrier')).map((ship) => ({ ship, y: null }));
    for (const e of sim.enemies) if (e.alive && e.class === 'structure' && !e.ai.drive) e.dmg.hull = e.dmg.hullMax * 0.3;
    for (const { ship } of cast) if (ship.role === 'repairrig') ship.ai.left = 20;
    const eye = (cast.find((c) => c.ship.role === 'rocketcarrier') ?? cast[0]).ship.flight.position.clone();
    run(sim, 60, () => {
      sim.player.flight.position.set(eye.x + 100, eye.y + 250, eye.z + 150);
      sim.player.flight.velocity.set(0, 0, 0);
      for (const c of cast) {
        const { ship } = c, y = ship.flight.position.y;
        if (c.y === null && ship.flight.velocity.length() > 0) moved++;
        if (c.y !== null || ship.flight.velocity.length() > 0) {
          assert.ok(ship.up.y > 0.82, `${biome} ${seed}: a ${ship.role} tips ${((Math.acos(ship.up.y) * 180) / Math.PI).toFixed(0)} degrees over`);
          assert.ok(Math.abs(y - (c.y ?? y)) < 1, `${biome} ${seed}: a ${ship.role} drops ${Math.abs(y - c.y).toFixed(1)}`);
          c.y = y;
        }
        if (ship.ai.mode === 'mend' && ship.ai.patient) ship.ai.patient.dmg.hull = ship.ai.patient.dmg.hullMax;
      }
      return controls(sim);
    });
  }
  assert.ok(moved >= 4, `${moved} drove`);
});
