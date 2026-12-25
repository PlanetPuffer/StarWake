// What the ears are told of the Swarm (docs/superpowers/specs/2026-12-24-swarm-design.md §8): one hum for all of it, each of
// its shapes a warning of its own, ahead of what it warns of and from where it is, and nothing left once it is over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createHearing } from '../src/audio/hearing.js';
import { BUSES } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { createSwarmEar } from '../src/audio/swarmear.js';
import { createAudio } from '../src/audio/audio.js';
import { SWARM } from '../src/sim/droneswarm.js';
import { fakeContext } from './audiokit.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls } from './simkit.js';

/** An ear on `sim`, and what it `heard`, `{ name, args, place, at }` each. */
function listening(sim) {
  const heard = [], camera = new PerspectiveCamera(), place = createHearing(camera);
  const audio = new Proxy({}, { get: (_, name) => (...args) => {
    const { takes } = SOUNDS[name] ?? assert.fail(name);
    heard.push({ name, args: args.slice(0, takes), place: { ...args[takes] }, at: sim.time });
  } });
  const ear = createSwarmEar(audio, place);
  return { heard, named: (name) => heard.filter((h) => h.name === name), hears(events) {
    camera.position.copy(sim.player.flight.position);
    camera.quaternion.copy(sim.player.flight.quaternion);
    for (const e of events) if (e.type === 'swarm') ear.told(e);
    ear.listen(sim);
  } };
}

/** The Swarm 300 ahead, here and heard: `step(seconds)`, what it sent; `begin(shape)`, till it holds it. */
function met({ seed = 1, sector = 8, sim = arena({}, {}, seed) } = {}) {
  sim.invincible = true;
  sim.sector = sector;
  const boss = sim.spawnBoss(new Vector3(0, 0, -300), 'droneswarm'), { swarm } = sim, ears = listening(sim), sent = [];
  const once = () => {
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    for (const e of events) if (e.type === 'swarm') sent.push({ ...e, at: sim.time });
    ears.hears(events);
  };
  const step = (seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) once(); };
  while (boss.arrival > 0) once();
  return { sim, boss, swarm, ...ears, sent, step, begin(shape) {
    swarm.begin(shape);
    while (swarm.act !== 'hold') {
      ears.heard.length = sent.length = 0; // but what it holds is heard from its first step
      once();
    }
  } };
}
const of = (list, what) => list.filter((e) => e.what === what);
/** A shot of yours, `damage` hard, on `ship` from just over it. */
const strike = (sim, ship, damage) => sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 4, 0)), vel: new Vector3(0, -600, 0), damage, owner: 'player', life: 1, radius: 0.6 });

test('the mass is one voice, each piece run into the next, louder the nearer it is and thinner as it dies', () => {
  const t = met();
  t.begin('wall');
  t.step(6);
  const hums = t.named('swarmHum');
  assert.ok(hums.length >= 5, `${hums.length}`);
  for (let i = 1; i < hums.length; i++) assert.ok(Math.abs(hums[i].at - hums[i - 1].at - hums[i - 1].args[0].seconds) < 2 * DT, 'one at a time, and no gap');
  assert.ok(hums[0].args[0].share > 0.95);
  const far = met(), { sim, swarm } = far;
  far.begin('wall');
  const f = sim.player.flight.position;
  f.copy(swarm.bound).add(new Vector3(0, 0, 500));
  far.step(1.1);
  assert.ok(far.named('swarmHum').at(-1).place.near < 0.5 * hums.at(-1).place.near);
  for (let i = 0; i < swarm.N; i += 2) swarm.blast(new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i]), 3, 1e4, sim.player.id);
  far.step(1.1);
  const { share } = far.named('swarmHum').at(-1).args[0];
  assert.ok(share < 0.6 && share === swarm.alive / swarm.N, `${share}`);
});

test('a change: the order from the command drone that gives it, and the hum up and settled as they lock in', () => {
  for (const shape of ['wall', 'guns', 'run']) {
    const t = met();
    t.step(0.5);
    t.heard.length = 0;
    const from = t.swarm.commands[0].pos.clone().sub(t.sim.player.flight.position).length();
    t.swarm.begin(shape);
    t.step(SWARM.form[0]);
    assert.equal(t.named('swarmOrders').length, 1, shape);
    assert.ok(Math.abs(t.named('swarmOrders')[0].place.near - Math.max(0.3, (1 - from / 650) ** 2)) < 0.1, 'from where it is');
    const pitches = t.named('swarmHum').map((h) => h.args[0].to), last = t.named('swarmHum').at(-1);
    assert.ok(Math.max(...pitches) === 1.5 && last.args[0].to < 1.25, `${shape}: ${pitches}`);
    for (const [i, { args: [{ from: begins }] }] of t.named('swarmHum').entries()) if (i > 0) assert.equal(begins, pitches[i - 1], 'no leap in it');
    assert.ok(Math.abs(last.at + last.args[0].seconds - t.sim.time) < 0.1, 'settled as they lock in');
  }
});

test("the wall's whine is as long as its warning, from the part that will fire, and its crack one for all of them", () => {
  const t = met();
  t.begin('wall');
  t.step(4.2);
  const whines = t.named('wallLights'), cracks = t.named('wallCracks');
  assert.deepEqual([whines.length, cracks.length], [2, 2]);
  assert.equal(whines[0].args[0], SWARM.wall.tell);
  for (const i of [0, 1]) assert.ok(Math.abs(cracks[i].at - whines[i].at - SWARM.wall.tell) < 2.5 * DT, 'and stops as they fire');
  assert.ok(whines[0].place.near >= 0.3 && Math.abs(whines[0].place.side) < 0.3, 'before you');
});

test("each of the ring's guns taps as it lights, half a second before its shot, from its own side of you", () => {
  const t = met();
  t.begin('guns');
  t.step(6);
  const taps = t.named('droneTap'), shots = of(t.sent, 'shot');
  assert.ok(shots.length > 25, `${shots.length} shots`);
  assert.equal(t.named('droneShot').length, shots.length);
  for (const shot of shots) {
    const told = of(t.sent, 'light').some((e) => Math.abs(shot.at - e.at - SWARM.guns.tell) < 3 * DT && e.pos.distanceTo(shot.pos) < 60);
    assert.ok(told, `a shot at ${shot.at.toFixed(2)} was not told of`);
  }
  assert.ok(taps.some((h) => h.place.side < -0.5) && taps.some((h) => h.place.side > 0.5), 'round you');
});

test('a dive: its engines as the stream straightens, ahead of its missiles, and a clunk for each', () => {
  const t = met();
  t.begin('run');
  t.step(6);
  const dives = t.named('streamDives'), drops = t.named('rackDrops');
  assert.equal(dives.length, 3);
  assert.equal(drops.length, of(t.sent, 'drop').length);
  assert.ok(drops.length >= 4 && drops[0].at - dives[0].at >= SWARM.run.lead - 2 * DT, `${drops.length}`);
});

test('the spear: the hum gone, half a second of nothing, then one roar for as long as it charges and no longer', () => {
  const t = met();
  t.begin('spear');
  t.step(SWARM.spear.tell - 2 * DT);
  assert.deepEqual(t.heard.map((h) => h.name).filter((n) => n !== 'droneSnap'), ['spearDraws']);
  assert.ok(SOUNDS.spearDraws.dur(SWARM.spear.tell) <= SWARM.spear.tell - 0.5);
  while (t.swarm.shape === 'spear' && t.swarm.act === 'hold') t.step(DT);
  const roars = t.named('spearRoars');
  assert.ok(roars.length >= 3);
  assert.deepEqual(roars.map((h) => h.args[0]), roars.map((_, i) => i === 0), 'it opens once');
  for (let i = 1; i < roars.length; i++) assert.ok(roars[i].at - roars[i - 1].at <= 0.5 + 2 * DT, 'no gap');
  const over = t.sim.time;
  assert.equal(t.named('swarmHum').filter((h) => h.at < over).length, 0);
  t.step(1);
  assert.equal(t.named('spearRoars').length, roars.length, 'and none after');
});

test('no hum runs on into the silence before the spear, whichever shape it comes from', () => {
  for (const shape of ['wall', 'guns', 'run']) for (const wait of [0.2, 0.55, 0.9]) {
    const t = met();
    t.begin(shape);
    t.step(wait);
    t.swarm.begin('spear');
    while (t.swarm.act !== 'hold') t.step(DT);
    const holds = t.sim.time, last = t.named('swarmHum').at(-1);
    assert.ok(last.at + last.args[0].seconds < holds + 0.1, `${shape} ${wait}: ${(last.at + last.args[0].seconds - holds).toFixed(2)} s over`);
  }
});

test('the cage: the hum from both sides, climbing and drawing in, beating once every gun is lit; out of it, it stops', () => {
  const t = met();
  t.begin('cage');
  t.step(4.9);
  const pieces = t.named('cageCloses');
  assert.equal(pieces.length % 2, 0);
  assert.ok(pieces.length >= 18);
  for (let i = 0; i < pieces.length; i += 2) assert.equal(pieces[i].place.side, -pieces[i + 1].place.side);
  for (let i = 2; i < pieces.length; i += 2) {
    assert.ok(pieces[i].args[0] >= pieces[i - 2].args[0], 'it climbs');
    assert.ok(Math.abs(pieces[i].place.side) <= Math.abs(pieces[i - 2].place.side), 'and draws in');
  }
  assert.ok(!pieces[0].args[1] && pieces.at(-1).args[1]);
  assert.equal(t.named('swarmHum').length, 0, 'it is the hum');
  const out = met();
  out.begin('cage');
  out.step(1);
  out.sim.player.flight.position.y += 400; // out of it
  out.step(2 * DT);
  out.heard.length = 0;
  out.step(1);
  assert.equal(out.named('cageCloses').length, 0);
});

test('Defend: one chirp and a rush, from the one they cover, and no radio ticks', () => {
  const t = met();
  t.step(0.2);
  t.heard.length = 0;
  t.swarm.begin('defend', t.swarm.commands[1]);
  t.step(0.5);
  assert.equal(t.named('swarmRallies').length, 1);
  assert.equal(t.named('swarmOrders').length, 0);
});

test('each shape has a warning no other has', () => {
  const heard = {};
  for (const shape of ['wall', 'guns', 'run', 'spear', 'cage']) {
    const t = met();
    t.begin(shape);
    t.step(3);
    heard[shape] = new Set(t.heard.map((h) => h.name));
  }
  for (const [shape, name] of [['wall', 'wallLights'], ['run', 'streamDives'], ['spear', 'spearDraws'], ['cage', 'cageCloses']]) {
    assert.deepEqual(Object.keys(heard).filter((s) => heard[s].has(name)), [shape], name);
  }
  assert.ok(heard.guns.has('droneTap') && !heard.guns.has('cageCloses'));
});

test('hits: at most four snaps at once however many land, and a rip for a hole', () => {
  const t = met();
  t.begin('wall');
  t.hears(Array.from({ length: 12 }, () => ({ type: 'swarm', what: 'hit', pos: new Vector3(0, 0, -60), downed: 1 })));
  assert.equal(t.named('droneSnap').length, 4);
  assert.equal(t.named('droneRip').length, 0);
  t.step(0.2);
  const { swarm, sim } = t, had = t.named('droneSnap').length;
  strike(sim, { radius: 2, flight: { position: new Vector3(swarm.px[40], swarm.py[40], swarm.pz[40]) } }, 400);
  t.step(0.1);
  assert.ok(t.named('droneSnap').length > had);
  assert.ok(of(t.sent, 'hit').some((e) => e.downed >= 3) && t.named('droneRip').length > 0);
});

test('its end, by your shot, is one winding down, and then nothing more of it', () => {
  const t = met(), { swarm, sim } = t;
  t.step(1);
  for (const c of swarm.commands) {
    for (let i = 0; i < 40 && c.ship.alive; i++) {
      Object.assign(c.ship.dmg, { hull: 1 });
      c.ship.dmg.staying.seal = 0;
      strike(sim, c.ship, 500);
      t.step(0.1);
    }
    assert.ok(!c.ship.alive);
  }
  assert.ok(swarm.done);
  assert.equal(t.named('swarmStops').length, 1);
  t.heard.length = 0;
  t.step(8);
  assert.equal(sim.swarm, null);
  assert.deepEqual(t.heard.map((h) => h.name), []);
});

test('nothing is held with you dead, with it still jumping in, or in the next sector', () => {
  const t = met();
  t.begin('wall');
  t.sim.player.alive = false;
  t.heard.length = 0;
  t.hears([]);
  for (let i = 0; i < 90; i++) { t.sim.time += DT; t.hears([]); }
  assert.deepEqual(t.heard, []);
  const sim = arena({}, {}, 1), ears = listening(sim);
  ears.hears([]);
  sim.spawnBoss(new Vector3(0, 0, -300), 'droneswarm');
  ears.hears([]);
  assert.ok(sim.boss.arrival > 0);
  assert.deepEqual(ears.heard, []);
});

test("an attack on a wingman is no warning of yours: only as loud as it is near", () => {
  const t = met(), pos = t.sim.player.flight.position.clone().add(new Vector3(0, 0, -640));
  for (const what of ['lights', 'dive']) t.hears([{ type: 'swarm', what, pos }, { type: 'swarm', what, pos, mate: 9 }]);
  for (const name of ['wallLights', 'streamDives']) {
    const [yours, theirs] = t.named(name);
    assert.ok(yours.place.near === 0.3 && theirs.place.near < 0.01, name);
  }
});

test('a whole fight at sector 12 in a full squadron keeps every bus within its limit, and all it sends is heard', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: { music: 1, effects: 1, off: false }, every: () => () => {} });
  audio.resume();
  const sim = squadronSim({ number: 12, wing: 4, mates: 4, seed: 6 }), camera = new PerspectiveCamera(), ear = createSwarmEar(audio, createHearing(camera)), unheard = new Set(), most = {};
  sim.invincible = true;
  sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400)), 'droneswarm');
  assert.equal(sim.swarm.N, 270);
  const HEARD = ['change', 'lights', 'volley', 'light', 'shot', 'dive', 'drop', 'gore', 'shut', 'bump', 'hit'];
  for (let i = 0; i < 60 / DT; i++) {
    const c = controls(sim);
    sim.step(DT, { ...c, fire: true });
    fake.clock().currentTime = sim.time;
    camera.position.copy(sim.player.flight.position);
    camera.quaternion.copy(sim.player.flight.quaternion);
    for (const e of sim.drainEvents()) if (e.type === 'swarm') { if (!HEARD.includes(e.what)) unheard.add(e.what); ear.told(e); }
    ear.listen(sim);
    for (const bus of Object.keys(BUSES)) if (bus !== 'music') most[bus] = Math.max(most[bus] ?? 0, audio.playing(bus));
  }
  assert.deepEqual([...unheard], []);
  for (const [bus, n] of Object.entries(most)) assert.ok(n <= BUSES[bus].cap + 2, `${bus}: ${n}`);
  assert.ok(most.warn > 0 && most.hits > 3 && sim.wing.length > 0, JSON.stringify(most));
});
