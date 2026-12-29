// The Swarm's drill, the few that clamp on to a ship, and what a fallen command drone's wing does
// (docs/superpowers/specs/2026-12-24-swarm-design.md §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SWARM } from '../src/sim/droneswarm.js';
import { messageFor, latchWarning } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';
import { squadronSim } from './handskit.js';
import { swarmSim } from './swarmkit.js';

const { drill: D, latch: L, ram: R } = SWARM;

/** A Swarm at `sector`, its launch ship gone, that flies only what it is told: `{ sim, s, events, step, run }`. */
function stage({ sector = 8, seed = 3, safe = true, sim = swarmSim(seed, sector) } = {}) {
  sim.invincible = safe;
  const events = [], s = sim.swarm;
  const step = (input) => {
    sim.step(DT, controls(sim, input));
    for (const e of sim.drainEvents()) events.push({ ...e, at: sim.time });
  };
  const run = (seconds, input) => { for (let k = 0; k < seconds / DT; k++) step(input); };
  const said = (what) => events.filter((e) => e.type === 'swarm' && e.what === what);
  return { sim, s, events, step, run, said };
}
/** …holding its drill, wound up, `off` from you and at rest till now. */
function drilling(options) {
  const t = stage(options);
  t.s.begin('drill');
  while (t.s.act !== 'hold') t.step({ throttle: 0 });
  return t;
}
const under = (s, w) => { let n = 0; for (let i = 0; i < s.N; i++) if (s.state[i] === 1 && s.wing[i] === w) n++; return n; };
/** Command drone `b` shot down. */
function fell(t, b) {
  for (let k = 0; k < 80 && b.alive; k++) {
    Object.assign(b.dmg.staying, { seal: 0, heat: 0 });
    b.dmg.hull = Math.min(b.dmg.hull, 1);
    t.sim.projectiles.spawn({ pos: b.flight.position.clone().add(new Vector3(0, 0, 10)), vel: new Vector3(0, 0, -900), damage: 60, owner: 'player', life: 1, radius: 1, source: t.sim.player.id, pierce: 100 });
    t.step();
  }
  assert.ok(!b.alive);
}

test("a fallen command drone's wing: a few come to ram, with their warning, and the most of them fly for the others", () => {
  for (const w of [0, 1, 2]) {
    const t = stage(), { s, sim } = t, others = [0, 1, 2].filter((x) => x !== w), were = Uint8Array.from(s.wing);
    s.begin('guns');
    t.run(1);
    const before = under(s, w), had = others.map((x) => under(s, x)), all = s.alive;
    fell(t, sim.boss.split.bodies[w]);
    const rams = s.state.filter((x) => x === 4).length;
    assert.equal(under(s, w), 0);
    assert.ok(rams > 0.15 * before && rams < 0.35 * before, `${rams} of ${before} ram`);
    others.forEach((x, k) => assert.ok(under(s, x) > had[k] + 0.25 * before, `${had[k]} to ${under(s, x)}`));
    assert.ok(s.alive <= all, 'never more of them');
    t.run(2.8);
    assert.ok(t.said('burst').length >= 2);
    const c = s.commands[others[0]], near = Array.from({ length: s.N }, (_, i) => i).filter((i) => s.state[i] === 1 && s.wing[i] === c.w && were[i] === w), here = near.filter((i) => Math.hypot(s.px[i] - c.pos.x, s.py[i] - c.pos.y, s.pz[i] - c.pos.z) < 160).length;
    assert.ok(here > 0.85 * near.length, `${here} of ${near.length} have come to it`);
  }
});

test('the bar only falls as a wing changes hands, and one stripped bare that is given drones is led again', () => {
  const t = stage(), { s, sim } = t;
  s.begin('guns');
  t.run(1);
  for (let i = 0; i < s.N; i++) if (s.wing[i] === 1 && s.state[i] === 1 && i % 9) s.blast(new Vector3(s.px[i], s.py[i], s.pz[i]), 0.5, 1e9, -1);
  t.step();
  assert.ok(s.commands[1].bare);
  let bar = s.bar();
  const falls = () => { assert.ok(s.bar() <= bar + 1e-9, `${s.bar()} after ${bar}`); bar = s.bar(); };
  const b = sim.boss.split.bodies[0];
  for (let k = 0; k < 80 && b.alive; k++) {
    Object.assign(b.dmg.staying, { seal: 0, heat: 0 });
    b.dmg.hull = Math.min(b.dmg.hull, 1);
    sim.projectiles.spawn({ pos: b.flight.position.clone().add(new Vector3(0, 0, 10)), vel: new Vector3(0, 0, -900), damage: 60, owner: 'player', life: 1, radius: 1, source: sim.player.id, pierce: 100 });
    t.step();
    falls();
  }
  for (let k = 0; k < 6 / DT; k++) { t.step(); falls(); }
  assert.ok(!s.commands[1].bare);
});

test('the drill lights for its whole warning, then comes after a ship that sits still, and bites it again and again', () => {
  const t = drilling({ safe: false }), { sim, s } = t, from = sim.time, full = sim.player.dmg.hull + sim.player.dmg.shield;
  while (s.shape === 'drill' && sim.player.alive && t.said('bites').length < 3) t.step({ throttle: 0 });
  const bites = t.said('bites');
  assert.ok(bites.length === 3, `${bites.length} bites`);
  assert.ok(bites[0].at - from > D.tell, `${(bites[0].at - from).toFixed(1)} s after it began to wind up`);
  assert.ok(bites[1].at - bites[0].at > D.every - 2 * DT);
  assert.ok(sim.player.dmg.hull + sim.player.dmg.shield < full);
});

test('no bite of it lands on one who boosts clear, nor on one who turns across it late', () => {
  for (const input of [(sim, s) => ({ aimDir: s.way.clone(), throttle: 1, boost: true }), (sim, s) => ({ aimDir: s.right.clone(), throttle: 1, boost: s.at.distanceTo(sim.player.flight.position) < 90 })]) {
    const t = drilling(), { sim, s } = t;
    while (s.shape === 'drill') t.step(input(sim, s));
    assert.equal(t.said('bites').length, 0);
  }
});

test('its point shot away, the drill breaks up, whatever else of it is left', () => {
  const t = drilling(), { s } = t;
  t.run(D.tell + 0.1, { throttle: 0 });
  assert.equal(s.shape, 'drill');
  s.blast(s.at.clone().addScaledVector(s.way, -10), 34, 1e9, -1);
  s.blast(s.at.clone().addScaledVector(s.way, -10), 34, 1e9, -1);
  t.run(0.1, { throttle: 0 });
  assert.equal(t.said('snaps').length, 1);
  assert.notEqual(s.shape, 'drill');
});

test('one bolt into its point throws those round it about, and no more: it takes half its point shot away', () => {
  const t = drilling(), { sim, s } = t;
  t.run(D.tell + 0.1, { throttle: 0 });
  const point = s.at.clone().addScaledVector(s.way, -10);
  s.beam(point.clone().addScaledVector(s.right, 60), point.clone().addScaledVector(s.right, -60), 6, sim.player.id);
  t.run(0.5, { throttle: 0 });
  assert.equal(t.said('snaps').length, 0);
  assert.equal(s.shape, 'drill');
});

test('an EMP over its point breaks the drill up, and it bites nobody with no drone near', () => {
  const t = drilling(), { s } = t;
  t.run(D.tell + 0.1, { throttle: 0 });
  s.stun(s.at.clone().addScaledVector(s.way, -10), 200);
  t.run(0.1, { throttle: 0 });
  assert.equal(t.said('snaps').length, 1);
  assert.equal(t.said('bites').length, 0);
});

test('what never breaks holds the drill as long as a rock would, and stands', () => {
  const t = drilling(), { sim, s } = t, you = sim.player.flight.position;
  t.run(D.tell, { throttle: 0 });
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && !a.structure);
  Object.assign(rock, { radius: 16, hp: Infinity });
  rock.pos.copy(you).lerp(s.at, 0.5);
  let held = 0;
  while (s.shape === 'drill' && t.said('bites').length === 0) {
    t.step({ throttle: 0 });
    if (s.chews) held += DT;
  }
  assert.ok(rock.alive && held > 0.6, `held ${held.toFixed(2)} s`);
  assert.ok(t.said('bites').length > 0, 'it winds on past it');
});

test('a rock you hide behind holds the drill for a while, breaks, and it comes on', () => {
  const t = drilling(), { sim, s } = t, you = sim.player.flight.position;
  t.run(D.tell, { throttle: 0 });
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && !a.structure);
  rock.radius = 16;
  rock.pos.copy(you).lerp(s.at, 0.5);
  while (rock.alive && s.shape === 'drill') t.step({ throttle: 0 });
  assert.ok(!rock.alive, 'it goes through');
  const [chews] = t.said('chews');
  assert.ok(sim.time - chews.at > 0.6, `held it ${(sim.time - chews.at).toFixed(2)} s`);
  assert.equal(s.shape, 'drill');
  while (s.shape === 'drill' && t.said('bites').length === 0) t.step({ throttle: 0 }); // through what is left of it
  assert.ok(t.said('bites').length > 0, 'and comes on');
});

/** …the few that clamp on called for, now; the ship they are for. */
function clamping(t) {
  const { s } = t;
  s.begin('guns');
  for (let k = 0; k < 40 / DT && t.said('peels').length === 0; k++) t.step({ throttle: 0 });
  assert.equal(t.said('peels').length, 1, 'never came');
  return s.clamps;
}
const on = (s) => s.state.filter((x) => x === 6).length;

test('a few blink before they come, clamp on to a ship that lets them, and slow it: never its boost, its nose or its guns', () => {
  const t = stage(), { sim, s } = t, c = clamping(t);
  assert.equal(c.drones.length, L.few[0]);
  assert.equal(s.dragOn(sim.player), 1);
  const from = sim.time;
  while (on(s) < L.few[0] && sim.time < from + 8) t.step({ throttle: 0 });
  assert.ok(sim.time - from > L.tell, 'their warning first');
  assert.equal(on(s), L.few[0], 'all of them on it');
  assert.match(latchWarning(sim), /BOOST OR ROLL/);
  t.run(1.5, { throttle: 1 });
  const slowed = sim.player.flight.velocity.length(), whole = sim.playerParams?.maxSpeed ?? 60;
  assert.ok(slowed < whole * 0.75 && slowed > whole * 0.45, `${slowed.toFixed(0)} of ${whole}`);
  t.run(0.3, { throttle: 1, boost: true });
  assert.ok(sim.player.flight.velocity.length() > whole, 'its boost is whole');
  t.run(0.4, { throttle: 1, boost: true });
  assert.equal(on(s), 0);
  assert.equal(s.dragOn(sim.player), 1);
  assert.equal(latchWarning(sim), '');
  assert.equal(t.said('shaken').length, 1);
});

test('a roll throws them off, and left alone they let go by themselves', () => {
  for (const roll of [2.4, 0]) {
    const t = stage(), { sim, s } = t;
    clamping(t);
    while (on(s) < L.few[0]) t.step({ throttle: 0 });
    let angle = 0;
    const from = sim.time;
    while (on(s) > 0 && sim.time < from + 20) {
      angle += roll * DT;
      t.step({ throttle: 0, aimUp: new Vector3(Math.sin(angle), Math.cos(angle), 0), aimDir: new Vector3(0, 0, -1) });
    }
    const took = sim.time - from;
    assert.ok(roll ? took < 3 : took > L.holds - 2 && took < L.holds + 2, `${took.toFixed(1)} s`);
  }
});

test('they can be shot down as they come, and your own shots pass those on your own hull', () => {
  const t = stage(), { sim, s } = t, c = clamping(t);
  const [i] = c.drones;
  s.blast(new Vector3(s.px[i], s.py[i], s.pz[i]), 1, 1e9, -1);
  assert.equal(s.state[i], 0);
  while (on(s) < L.few[0] - 1) t.step({ throttle: 0 });
  const were = on(s), j = c.drones.find((k) => s.state[k] === 6), at = new Vector3(s.px[j], s.py[j], s.pz[j]);
  const shot = (source) => sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 4, 0)), vel: new Vector3(0, -300, 0), damage: 60, owner: 'player', life: 1, radius: 0.5, source });
  shot(sim.player.id);
  t.step({ throttle: 0 });
  assert.equal(on(s), were, 'your own go by');
  shot(-99);
  t.step({ throttle: 0 });
  assert.ok(on(s) < were, "a squadmate's takes one off");
});

test('a wingman gets them too, is slowed, sees to it, and the others are told', () => {
  let tried = 0, met = 0;
  for (let seed = 1; seed < 12 && met === 0; seed++) {
    const sim = squadronSim({ seed, mates: 3 });
    sim.invincible = true;
    for (const w of sim.wing) w.arrival = 0;
    sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -450)), 'droneswarm');
    const t = stage({ sim }), { s } = t;
    tried++;
    for (let k = 0; k < 60 / DT && met === 0; k++) {
      t.step({ throttle: 0 });
      if (s.clamps.mate !== undefined && s.dragOn(s.clamps.who) < 1) met++;
    }
    if (met === 0) continue;
    const { who } = s.clamps, from = sim.time;
    assert.ok(sim.wing.includes(who));
    while (s.dragOn(who) < 1) t.step({ throttle: 0 });
    assert.ok(sim.time - from < L.holds + 1);
    const told = t.said('peels').find((e) => e.mate === who.id);
    assert.match(messageFor(told, sim).news.text, /^CLAMPS ON /);
  }
  assert.ok(met > 0, `never a wingman's in ${tried} fights`);
});

test('no spear, drill or cage begins on a ship they are on or coming for', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const t = stage({ seed }), { sim, s } = t;
    for (let k = 0; k < 100 / DT; k++) {
      const was = s.called, busy = s.clamps.drones.length > 0 && s.clamps.who === sim.player;
      t.step({ throttle: 0 });
      if (s.called !== was && busy) assert.ok(!['spear', 'drill', 'cage'].includes(s.shape), s.shape);
    }
    assert.ok(t.said('peels').length > 1);
  }
});
