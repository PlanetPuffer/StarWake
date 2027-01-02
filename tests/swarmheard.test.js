// What the ears are told of the Swarm (docs/superpowers/specs/2026-12-24-swarm-design.md §8): one hum for all of it, each of
// its shapes a warning of its own, ahead of what it warns of and from where it is, and nothing left once it is over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createArrivalEar } from '../src/audio/arrivals.js';
import { mergeVolume } from '../src/audio/volume.js';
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
  sim.swarmWay = 'surprise';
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
/** How far each drone of `swarm` is from `pos`. */
const lit = (swarm, pos) => Array.from({ length: swarm.N }, (_, i) => pos.distanceTo(new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i])));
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

test('the hum is as loud as its nearest drone is near, not its middle', () => {
  const t = met(), { swarm, sim } = t;
  t.begin('wall');
  sim.player.flight.position.set(swarm.px[0] + 25, swarm.py[0], swarm.pz[0]);
  t.step(1.1);
  assert.ok(t.named('swarmHum').at(-1).place.near > 0.85, `${t.named('swarmHum').at(-1).place.near}`);
});

test('each piece of the hum goes on where the last is in its wave, through a bend as at rest', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: () => () => {} });
  audio.resume();
  const pieces = [];
  let at = 0.013;
  for (const [seconds, from, to] of [[1, 1, 1], [1.21, 1, 1.5], [0.99, 1.5, 0.89], [1, 0.89, 0.89], [1.21, 0.89, 1.5], [0.4, 1.5, 1.33], [1, 1.33, 1.33]]) {
    fake.clock().currentTime = at;
    fake.nodes.length = 0;
    audio.swarmHum({ seconds, share: 1, from, to });
    pieces.push(fake.nodes.filter((n) => n.ends !== undefined).map((n) => {
      const [first, ramp] = n.frequency.events, f0 = first.v, f1 = ramp?.v ?? f0, slide = ramp ? ramp.at - n.began : 0;
      return { began: n.began, waves: (at) => (f1 === f0 ? f0 * (at - n.began) : (slide * (f1 - f0)) / Math.log(f1 / f0) + f1 * (at - n.began - slide)) };
    }));
    at += seconds;
    for (const [i, { began }] of pieces.length > 1 ? pieces.at(-1).entries() : []) {
      const apart = Math.abs(((pieces.at(-2)[i].waves(began) + 0.5) % 1) - 0.5);
      assert.ok(apart < 0.02, `piece ${pieces.length}, voice ${i}: begins ${apart.toFixed(2)} of a wave out`);
    }
  }
});

test('it arrives by its launch ship alone: the jump in, its racks bow to stern as each empties, the hum coming up with them, the jump out', () => {
  const sim = arena({}, {}, 1), { heard, named, hears } = listening(sim), arrivals = createArrivalEar(), sent = [];
  sim.invincible = true;
  sim.swarmWay = 'surprise';
  sim.spawnBoss(new Vector3(0, 0, -350), 'droneswarm');
  for (let i = 0; i < 7 / DT; i++) {
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    if (events.some((e) => e.type === 'warpIn')) sent.push('warpIn');
    assert.deepEqual([...arrivals(events, sim).values()].filter((came) => came.kind === 'boss'), [], 'a boss jumping in, over it');
    hears(events);
  }
  assert.deepEqual(sent, ['warpIn']);
  assert.deepEqual(heard.map((h) => h.name).filter((n) => /launch|rack/.test(n)), ['launchShipIn', 'rackEmpties', 'rackEmpties', 'rackEmpties', 'launchShipOut']);
  const racks = named('rackEmpties'), sides = racks.map((h) => h.place.side), hums = named('swarmHum'), shares = hums.map((h) => h.args[0].share);
  assert.ok((sides[1] - sides[0]) * (sides[2] - sides[1]) > 0, `down its side: ${sides}`);
  for (const [i, { at, args: [lasts] }] of racks.entries()) assert.ok(lasts > 0.5 && (i === 0 || Math.abs(at - racks[i - 1].at - racks[i - 1].args[0]) < 0.35), 'each as long as its rack takes, and soon the next');
  assert.ok(hums[0].at >= racks[0].at && shares[0] < 0.1, `none before a drone is out: ${shares}`);
  for (let i = 1; i < shares.length; i++) assert.ok(shares[i] >= shares[i - 1]);
  assert.equal(shares.at(-1), 1);
});

test('a command drone falling is a sag of the hum, once, from where it was; the others hum on', () => {
  const t = met();
  t.begin('wall');
  const { ship } = t.swarm.commands[0];
  for (let i = 0; i < 40 && ship.alive; i++) {
    ship.dmg.hull = 1;
    ship.dmg.staying.seal = 0;
    strike(t.sim, ship, 500);
    t.step(0.1);
  }
  t.step(2);
  assert.deepEqual(t.named('swarmStops').map((h) => h.args[0]), [false]);
  assert.ok(t.named('swarmHum').at(-1).at > t.named('swarmStops')[0].at + 0.5);
});

test('all three down at one blow go dark once, and the fourth still wakes', () => {
  const t = met();
  t.begin('wall');
  for (const { ship } of t.swarm.commands) {
    ship.dmg.hull = 1;
    ship.dmg.staying.seal = 0;
    strike(t.sim, ship, 500);
  }
  t.step(0.1);
  assert.ok(!t.swarm.done && t.swarm.shape === 'dark');
  assert.deepEqual(of(t.sent, 'lightsOut').map((e) => e.last), [true]);
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: () => () => {} });
  audio.resume();
  for (const e of of(t.sent, 'lightsOut')) audio.swarmStops(e.last);
  assert.equal(audio.playing('ships'), 1);
});

test('bursts that will ram: a tell, never faint when it is for you, and their going by or striking', () => {
  const t = met(), pos = new Vector3(0, 0, -640);
  t.heard.length = 0;
  t.hears([{ type: 'swarm', what: 'burst', pos }, { type: 'swarm', what: 'burst', pos, mate: 9 }, { type: 'swarm', what: 'ram', pos, struck: false }, { type: 'swarm', what: 'ram', pos: t.sim.player.flight.position.clone(), struck: true }]);
  const [yours, his] = t.named('burstLights'), [by, struck] = t.named('burstDives');
  assert.ok(yours.place.near === 0.3 && his.place.near < 0.01);
  assert.ok(by.args[0] === false && struck.args[0] === true && struck.place.near > 0.95);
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
  t.step(0.5);
  assert.ok(of(t.sent, 'lights')[0].pos.distanceTo(t.sim.player.flight.position) > 90, 'the whine from the wall');
  t.step(SWARM.wall.hold); // to its end, and so into what comes next
  const whines = t.named('wallLights'), cracks = t.named('wallCracks');
  assert.deepEqual([whines.length, cracks.length], [2, 2]);
  assert.equal(whines[0].args[0], SWARM.wall.tell);
  for (const i of [0, 1]) assert.ok(Math.abs(cracks[i].at - whines[i].at - SWARM.wall.tell) < 2.5 * DT, 'and stops as they fire');
  assert.ok(whines[0].place.near >= 0.3 && Math.abs(whines[0].place.side) < 0.3, 'before you');
  for (const e of [...of(t.sent, 'lights'), ...of(t.sent, 'volley')]) assert.ok(e.mate === undefined && Math.min(...lit(t.swarm, e.pos)) < 40, 'from the wall itself');
});

test('no warning of what will not come: every whine has its crack and every tap its shot, to the end of the shape', () => {
  for (const [shape, tells, shots, tell] of [['wall', 'lights', 'volley', SWARM.wall.tell], ['guns', 'light', 'shot', SWARM.guns.tell], ['defend', 'light', 'shot', SWARM.defend.tell]]) {
    const t = met();
    if (shape === 'defend') {
      t.swarm.begin('defend', t.swarm.commands[1]);
      while (t.swarm.act !== 'hold') t.step(DT);
      t.sent.length = 0;
    } else t.begin(shape);
    while (t.swarm.shape === shape) {
      if (shape === 'wall') t.sim.player.flight.position.z = t.swarm.bound.z + 130; // backing off from it, so it holds to its end
      t.step(DT);
    }
    const told = of(t.sent, tells), came = of(t.sent, shots);
    assert.ok(told.length > 1, `${shape}: ${told.length}`);
    for (const e of told) assert.ok(came.some((c) => Math.abs(c.at - e.at - tell) < 3 * DT), `${shape}: told of at ${e.at.toFixed(2)}, and nothing came`);
    if (shape === 'defend') assert.ok(t.named('droneTap').length >= told.length);
  }
  const loose = met();
  loose.begin('wall');
  loose.swarm.stun(loose.swarm.bound, 1000);
  loose.step(1);
  assert.equal(loose.named('wallLights').length, 0, 'no gun lit, no whine');
});

test("each of the ring's guns taps as it lights, half a second before its shot, from its own side of you", () => {
  const t = met();
  t.begin('guns');
  const at = new Map(); // the drone each came from
  for (let k = 0, n = 0; k < 6 / DT; k++) {
    t.step(DT);
    for (; n < t.sent.length; n++) if (['light', 'shot'].includes(t.sent[n].what)) at.set(t.sent[n], t.swarm.nearestDrone(t.sent[n].pos));
  }
  const taps = t.named('droneTap'), shots = of(t.sent, 'shot');
  assert.ok(shots.length > 25, `${shots.length} shots`);
  assert.equal(t.named('droneShot').length, shots.length);
  for (const shot of shots) {
    const told = of(t.sent, 'light').some((e) => Math.abs(shot.at - e.at - SWARM.guns.tell) < 3 * DT && at.get(e) === at.get(shot));
    assert.ok(told, `a shot at ${shot.at.toFixed(2)} was not told of`);
  }
  assert.ok(taps.some((h) => h.place.side < -0.5) && taps.some((h) => h.place.side > 0.5), 'round you');
});

test('a dive: its engines as the stream straightens, ahead of its missiles, and a clunk for each', () => {
  const t = met();
  t.begin('run');
  const path = t.swarm.paths[t.swarm.commands[0].w];
  t.step(DT);
  assert.ok(of(t.sent, 'dive')[0].pos.distanceTo(path.head) < 1, 'from where it dives');
  while (of(t.sent, 'drop').length === 0) t.step(DT);
  assert.ok(Math.min(...lit(t.swarm, of(t.sent, 'drop')[0].pos)) < 5, 'from the drone that lets it go');
  t.step(6);
  const dives = t.named('streamDives'), drops = t.named('rackDrops');
  assert.equal(dives.length, 3);
  assert.equal(drops.length, of(t.sent, 'drop').length);
  assert.ok(drops.length >= SWARM.stage.missiles[0] && drops[0].at - dives[0].at >= SWARM.run.lead - 2 * DT, `${drops.length}`);
});

test('a dive begun while it cannot see you is heard as soon as it can', () => {
  const t = met(), { player } = t.sim;
  t.swarm.begin('run');
  while (t.swarm.act !== 'hold') t.step(DT);
  t.heard.length = 0;
  player.modules = [{ id: 'cloak', active: 1e9, cooldown: 0, level: 1 }];
  t.step(0.3);
  assert.ok(t.swarm.paths.some((p) => p.dived) && t.named('streamDives').length === 0);
  player.modules = [];
  t.step(2 * DT);
  assert.equal(t.named('streamDives').length, 1);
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

test('every way it hurts you is heard on you, and a wingman struck by it is not', () => {
  const t = met(), { sim, swarm } = t, at = sim.player.flight.position;
  t.begin('wall');
  at.set(swarm.px[30], swarm.py[30], swarm.pz[30]);
  t.step(2 * DT);
  assert.ok(of(t.sent, 'bump').length > 0 && t.named('hitYou').length > 0, 'a drone flown into');
  const speared = met();
  speared.begin('spear');
  while (speared.swarm.shape === 'spear' && of(speared.sent, 'gore').length === 0) speared.step(DT);
  assert.equal(of(speared.sent, 'gore').length, 1);
  const had = speared.named('hitYou').length;
  assert.ok(had >= 1);
  speared.hears([{ type: 'swarm', what: 'gore', pos: at, mate: 9 }]);
  assert.equal(speared.named('hitYou').length, had);
  const caged = met();
  caged.begin('cage');
  while (caged.swarm.shape === 'cage') caged.step(DT);
  assert.equal(of(caged.sent, 'shut').length, 1);
  assert.equal(caged.named('cageShuts').length, 1);
});

test('every weapon that goes into them is heard, once a blow, from where it struck', () => {
  const weapons = {
    blast: (s, p) => s.blast(p, 20, 1e4, 1), lance: (s, p) => s.beam(p.clone().add(new Vector3(0, 0, 60)), p.clone().add(new Vector3(0, 0, -60)), 1e4, 1),
  };
  for (const [name, strikes] of Object.entries(weapons)) {
    const t = met(), { swarm } = t;
    t.begin('wall');
    const p = new Vector3(swarm.px[40], swarm.py[40], swarm.pz[40]);
    strikes(swarm, p);
    t.step(DT);
    const hits = of(t.sent, 'hit');
    assert.equal(hits.length, 1, name);
    assert.ok(hits[0].downed >= 1 && hits[0].pos.distanceTo(p) < 65, name);
  }
  const t = met(), { sim, swarm } = t;
  t.begin('wall');
  sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(swarm.px[40], swarm.py[40] + 12, swarm.pz[40]), vel: new Vector3(0, -120, 0), damage: 60, life: 2, turnRate: 0, speed: 120, target: null, targetId: null, owner: 'player', damageKind: 'explosive', source: sim.player.id });
  t.step(0.3);
  assert.ok(of(t.sent, 'hit').length > 0, 'a missile');
});

test('drones your spores eat are heard as each goes', () => {
  const t = met(), { swarm } = t;
  t.begin('wall');
  const were = swarm.alive;
  swarm.spores({ touching: (pos) => (pos.x > swarm.bound.x + 60 ? { damage: 1e9 } : null) }, DT, -1);
  t.step(DT);
  assert.ok(were > swarm.alive && of(t.sent, 'hit').length === were - swarm.alive, `${were - swarm.alive}`);
});

test('a second Swarm is heard at once, like the first, and one that is done is not', () => {
  const sim = arena({}, {}, 1), { heard, named, hears } = listening(sim), one = met({ sim }).swarm;
  one.begin('wall');
  for (const [swarm, hums] of [[one, 1], [{ ...one, done: true }, 0], [{ ...one }, 1], [{ ...one }, 1]]) { // a run ended, and another begun within the piece it was on
    sim.swarm = swarm;
    heard.length = 0;
    hears([]);
    assert.equal(named('swarmHum').length, hums);
  }
});

test('ten bursts in eight seconds, and all at once, never pile up; each warning of them is heard', () => {
  for (const apart of [0.8, 0]) {
    const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: () => () => {} }), most = { warn: 0, blasts: 0 };
    audio.resume();
    let told = 0;
    for (let i = 0; i < 10; i++) {
      fake.clock().currentTime = 1 + i * apart;
      const had = fake.nodes.length, place = { near: 0.6, side: 0, level: 1, theirs: true };
      audio.burstLights(place);
      if (fake.nodes.length > had) told++;
      audio.burstDives(false, place);
      for (const bus of ['warn', 'blasts']) most[bus] = Math.max(most[bus], audio.playing(bus));
    }
    assert.equal(told, apart ? 10 : 1);
    assert.ok(most.warn <= 2 && most.blasts === 1, JSON.stringify(most)); // one just ending as the next begins
  }
});

test('its end is heard though no drone is left as its last command drone falls', () => {
  const t = met(), { swarm, sim } = t;
  swarm.begin('wall');
  t.step(0.5);
  for (let i = 0; i < swarm.N; i++) while (swarm.state[i] === 1) swarm.blast(new Vector3(swarm.px[i], swarm.py[i], swarm.pz[i]), 6, 1e5, sim.player.id);
  assert.equal(swarm.alive, 0);
  for (const { ship } of swarm.commands) for (let i = 0; i < 40 && ship.alive; i++) {
    ship.dmg.hull = 1;
    ship.dmg.staying.seal = 0;
    strike(sim, ship, 500);
    t.step(0.1);
  }
  t.step(8);
  assert.equal(sim.swarm, null);
  assert.deepEqual([...new Set(t.named('swarmStops').map((h) => h.args[0]))], [false, true]);
  assert.equal(t.named('swarmStops').at(-1).args[0], true);
});

test('its end, by your shot, is a winding down, and then nothing more of it', () => {
  const t = met(), { swarm, sim } = t;
  t.begin('wall'); // its launch ship long gone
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
  assert.deepEqual(t.named('swarmStops').filter((h) => h.args[0]).length, 2, 'one as the third goes, the lights with it, and one as the fourth does');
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
  sim.swarmWay = 'surprise';
  sim.spawnBoss(new Vector3(0, 0, -300), 'droneswarm');
  ears.hears([]);
  assert.ok(sim.boss.arrival > 0);
  assert.deepEqual(ears.heard, []);
});

test('what it does to a wingman is sent as his, by the shape itself, and his spear is only as loud as it is near', () => {
  const sim = squadronSim({ wing: 3, seed: 1 }), t = met({ sim, sector: 8 });
  while (sim.wing.length === 0) t.step(DT);
  const { player } = sim, his = new Set(), names = ['lights', 'dive', 'light'];
  for (let round = 0; round < 40 && his.size < names.length; round++) for (const shape of ['wall', 'run', 'guns']) {
    t.begin(shape);
    for (let i = 0; i < 1.6 / DT; i++) {
      const before = t.sent.length, of1 = t.swarm.mark ?? player;
      t.step(DT);
      for (const e of t.sent.slice(before)) {
        if (e.what === 'lights' || e.what === 'dive') assert.equal(e.mate, of1 === player ? undefined : of1.id, e.what);
        if (e.mate !== undefined && names.includes(e.what)) his.add(e.what);
      }
    }
  }
  assert.ok(his.has('dive') && his.has('light'), [...his].join());
  const spear = met(), mate = { flight: { position: new Vector3() } };
  spear.begin('spear');
  spear.swarm.mark = mate;
  spear.swarm.at.set(0, 0, 640);
  spear.heard.length = 0;
  const again = createSwarmEar(new Proxy({}, { get: (_, name) => (...a) => { spear.heard.push({ name, near: a.at(-1).near }); } }), createHearing(new PerspectiveCamera()));
  again.listen(spear.sim);
  assert.ok(spear.heard[0].name === 'spearDraws' && spear.heard[0].near < 0.1, JSON.stringify(spear.heard[0]));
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
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: () => () => {} });
  audio.resume();
  const sim = squadronSim({ number: 12, wing: 4, mates: 4, seed: 6 }), camera = new PerspectiveCamera(), ear = createSwarmEar(audio, createHearing(camera)), unheard = new Set(), most = {};
  sim.invincible = true;
  sim.swarmWay = 'surprise';
  sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400)), 'droneswarm');
  assert.equal(sim.swarm.N, 270);
  const HEARD = ['burst', 'ram', 'fell', 'change', 'lights', 'volley', 'light', 'shot', 'dive', 'drop', 'gore', 'shut', 'bump', 'hit', 'jumpIn', 'rack', 'jumpOut', 'lightsOut', 'peels', 'clamps', 'shaken', 'bites', 'snaps', 'wakes', 'lays', 'salvo', 'charges', 'slug', 'comes', 'drives', 'chews'];
  for (let i = 0; i < 100 / DT; i++) {
    const c = controls(sim);
    sim.step(DT, { ...c, fire: true });
    fake.clock().currentTime = sim.time;
    camera.position.copy(sim.player.flight.position);
    camera.quaternion.copy(sim.player.flight.quaternion);
    for (const e of sim.drainEvents()) if (e.type === 'swarm') { if (!HEARD.includes(e.what)) unheard.add(e.what); ear.told(e); }
    ear.listen(sim);
    for (const bus of Object.keys(BUSES)) if (bus !== 'music' && bus !== 'recorded') most[bus] = Math.max(most[bus] ?? 0, audio.playing(bus));
  }
  assert.deepEqual([...unheard], []);
  for (const [bus, n] of Object.entries(most)) assert.ok(n <= BUSES[bus].cap + 2, `${bus}: ${n}`);
  assert.ok(most.warn > 0 && most.hits > 3 && sim.wing.length > 0, JSON.stringify(most));
});

test('in a run its boss stage is heard at every stage: its coming, its orders, each wing that rams, its end', () => {
  const sim = squadronSim({ wing: 3, seed: 2, number: 8, boss: 'droneswarm' }), ears = listening(sim), stages = [];
  sim.invincible = true;
  const step = (seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, controls(sim)); ears.hears(sim.drainEvents()); } };
  for (let t = 0; !sim.boss && t < 120; t += 0.5) {
    if (sim.phase !== 'boss') sim.skipWave();
    step(0.5);
  }
  assert.equal(sim.phase, 'boss');
  const { boss, swarm } = sim;
  const stage = (seconds) => { step(seconds); stages.push(new Set(ears.heard.map((h) => h.name))); ears.heard.length = 0; };
  stage(12);
  for (let k = 0; k < 4; k++) {
    const { ship } = swarm.commands[k];
    for (let i = 0; i < 3000 && ship.alive; i++) {
      Object.assign(ship.dmg, { floor: 0, hull: Math.min(ship.dmg.hull, 1) });
      strike(sim, ship, 1e6);
      step(DT);
    }
    assert.ok(!ship.alive);
    if (k === 2) for (let i = 0; i < swarm.N; i += 2) if (swarm.state[i] === 2) swarm.state[i] = 0; // few enough left that its launch ship brings more
    stage(12);
  }
  assert.ok(!boss.alive);
  for (const name of ['launchShipIn', 'rackEmpties', 'launchShipOut', 'swarmHum', 'swarmOrders']) assert.ok(stages[0].has(name), name);
  for (const k of [1, 2]) for (const name of ['burstLights', 'burstDives', 'swarmHum', 'swarmOrders']) assert.ok(stages[k].has(name), `${k} down: ${name}`);
  for (const name of ['launchShipIn', 'swarmRallies', 'swarmHum']) assert.ok(stages[3].has(name), `three down: ${name}`);
  assert.ok(!stages[4].has('swarmHum') && !stages[4].has('burstLights'), `after the end: ${[...stages[4]]}`);
});
