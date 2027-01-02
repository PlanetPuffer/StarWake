// The rogues' cruiser as a ship of the sim (src/sim/roguecruiser.js; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, sections 2, 3, 5 and 6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FINS, PARTS, UNIT, muzzleAt, standing } from '../src/gen/roguecruiserplan.js';
import { awayFrom, hullGap, hullOf, hullPoint, isShut, shipHit } from '../src/sim/boss.js';
import { noteHarm } from '../src/sim/bossquarry.js';
import { ARMED, COMES, GONE, HULL, LEAVES, PLATES, SHEATH, SPARES, TAKES_ALONG, UNDER_FIRE, createRogueCruisers, standHull, takesAt } from '../src/sim/roguecruiser.js';
import { ROGUE_BOUNTY } from '../src/sim/sides.js';
import { FLIGHT, tire } from '../src/sim/roguecruiserflight.js';
import { stepLines } from '../src/sim/lineshot.js';
import { POINTS } from '../src/sim/world.js';
import { DYING } from '../src/gen/cruiserplan.js';
import { squadronSim } from './handskit.js';
import { madeBy } from './madekit.js';
import { DT, arena, controls } from './simkit.js';

const V = (...p) => new Vector3(...p);
/** A sector with the cruiser to be called into it; `wing`: so many of yours with you, and no fight of their own. */
function sector({ seed = 5, wing = 0 } = {}) {
  const sim = wing ? squadronSim({ wing, seed }) : arena({}, {}, seed);
  sim.invincible = true;
  return sim;
}
/** It, called and a step on: its parts stand where they are mounted from its first step. */
const called = (sim) => { const c = sim.callRogueCruiser(11); assert.ok(c, 'it comes'); run(sim, DT / 2); return c; };
/** `sim` on for so many seconds, `each(t, events)` after every step, flown by `extra` (what controls() takes). */
const run = (sim, seconds, each = () => {}, extra = {}) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim, extra)); each(t, sim.drainEvents()); } };
/** One of your shots into `ship` at `at`, from `off` out along `way`: what that costs its hull. */
function shoot(sim, ship, at, way, damage, off, owner = 'player') {
  const was = ship.dmg.hull, vel = way.clone().setLength(-400).add(ship.flight.velocity);
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(way, off / way.length()), vel, damage, owner, life: 1, radius: 0.6 });
  for (let i = 0; i < off / 5 && ship.dmg.hull === was; i++) run(sim, DT / 2);
  return was - ship.dmg.hull;
}
/** Which way is out from the middle of `c` at its part `p`. */
const outOf = (c, p) => p.flight.position.clone().sub(c.flight.position).projectOnPlane(nose(c)).normalize();
const nose = (c) => V(0, 0, -1).applyQuaternion(c.flight.quaternion);

test('it comes shut, at a run, from behind you and far off, and opens by you: nothing of it is seen to appear', () => {
  for (const seed of [1, 2, 3]) {
    const sim = sector({ seed }), ahead = V(0, 0, -1).applyQuaternion(sim.player.flight.quaternion), c = called(sim);
    const from = c.flight.position.clone().sub(sim.player.flight.position);
    assert.ok(from.length() > COMES * 0.98 && from.normalize().dot(ahead) < -0.4, 'behind you');
    assert.equal(c.fly.act, 0);
    assert.equal(sim.callRogueCruiser(11), null, 'one at a time');
    let opened = 0;
    run(sim, 40, (t) => { if (!opened && c.fly.state === 'glide') opened = t; });
    assert.ok(opened > 8 && opened < 30, `${opened}`);
  }
});

test('what a shot meets is what is drawn: its boxes and its parts go with the skin, the fins and the guns, and what is off is not there', () => {
  const hull = hullOf(SHEATH), at = V(), turn = new Quaternion(), ship = { hull, flight: { position: V(), quaternion: new Quaternion() } };
  for (const act of [0, 0.3, 0.7, 1]) {
    standHull(hull, act, 0.2, new Set());
    for (const p of PARTS) { // the middle of every part is in its hull
      standing(p, act, 0.2, at, turn);
      assert.ok(hullGap(ship, at.clone().multiplyScalar(UNIT)) < 0, `${p.name} at ${act}`);
    }
    assert.ok(hull.reach > 150 && hull.reach < 260);
  }
  standHull(hull, 1, 0, new Set());
  standing(PARTS[0], 1, 0, at, turn);
  const fin = at.clone().multiplyScalar(UNIT);
  assert.ok(hullGap(ship, fin) < 0);
  standHull(hull, 1, 0, new Set(['fin 1']));
  assert.ok(hullGap(ship, fin) > 20, 'the fin is off');
});

test('its parts are ships of their own, each its plan\'s share of the hull, and half as much again what it fights with; a shot at one meets it before the hull behind it', () => {
  const sim = sector(), c = called(sim);
  let act = 0;
  run(sim, 30, () => { act = Math.max(act, c.fly.act); });
  assert.equal(act, 1);
  assert.equal(c.parts.length, PARTS.filter((p) => p.off).length);
  assert.ok(Math.abs(c.dmg.hullMax - HULL * sim.difficulty.hull) < 1e-6);
  for (const part of c.parts) {
    const { share, name, kind } = part.plate;
    assert.ok(Math.abs(part.dmg.hullMax - (kind === 'fin' || kind === 'engine' ? 1 : ARMED) * share * c.dmg.hullMax) < 1e-6, name);
    const local = part.flight.position.clone().sub(c.flight.position).applyQuaternion(c.flight.quaternion.clone().invert()).divideScalar(UNIT), at = V(), turn = new Quaternion();
    standing(part.plate, c.fly.act, c.fly.lean, at, turn);
    assert.ok(local.distanceTo(at) < 0.02, `${name} is ${local.distanceTo(at)} from where it is drawn`);
    if (isShut(part)) continue;
    const from = part.flight.position.clone().add(part.flight.position.clone().sub(c.flight.position).setLength(200)), mine = shipHit(part, from, part.flight.position, 1, 1), hull = shipHit(c, from, part.flight.position, 1, 1);
    assert.ok(mine !== null && (hull === null || mine <= hull), `${name}: ${mine} against ${hull}`);
    if (part.plate.kind !== 'peak') continue;
    for (let turn = -60; turn <= 60; turn += 10) { // and a peak from all round the shoulder it lies on
      from.copy(outOf(c, part)).applyAxisAngle(nose(c), (turn * Math.PI) / 180).multiplyScalar(60).add(part.flight.position);
      const peak = shipHit(part, from, part.flight.position, 0.6, 1), skin = shipHit(c, from, part.flight.position, 0.6, 1);
      assert.ok(peak !== null && (skin === null || peak <= skin), `${name}, ${turn} round: ${peak} against ${skin}`);
    }
  }
});

test('the skin takes 0.6 of a hit, the bare neck one and a half times as much, the engines too', () => {
  assert.equal(takesAt(V(0, 0, -21 * UNIT), 0), 0.6);
  assert.equal(takesAt(V(0, 0, 15 * UNIT), 1), 0.6);
  assert.equal(takesAt(V(0, 0, -25 * UNIT), 1), 1.5);
  const sim = sector(), c = called(sim), part = (name) => c.parts.find((p) => p.of === name), aft = nose(c).negate();
  const fin = shoot(sim, part('fin 1'), part('fin 1').flight.position, outOf(c, part('fin 1')), 10, 60);
  assert.ok(fin > 0);
  const near = (got, share, what) => assert.ok(Math.abs(got / fin - share) < 0.02, `${what}: ${got / fin} of what a fin takes`);
  near(shoot(sim, part('engine 1'), part('engine 1').flight.position, aft, 10, 60), 1.5, 'an engine');
  const side = V(-1, 0, 0).applyQuaternion(c.flight.quaternion);
  near(shoot(sim, c, hullPoint(c, V(0, 0, -21 * UNIT), V()), side, 10, 90), 0.6, 'its skin');
  while (c.fly.act < 1) run(sim, 1);
  near(shoot(sim, c, hullPoint(c, V(0, 0, -25 * UNIT), V()), V(-1, 0, 0).applyQuaternion(c.flight.quaternion), 10, 90), 1.5, 'its neck');
});

test('each part shot off takes half its share of the hull and what it was for: a fin its push, an engine speed; all of them off do not end it, its hull does', () => {
  const sim = sector(), c = called(sim), off = (name) => { const p = c.parts.find((q) => q.of === name); shoot(sim, p, p.flight.position, p.plate.kind === 'engine' ? nose(c).negate() : outOf(c, p), 1e6, ['fin', 'engine'].includes(p.plate.kind) ? 60 : 16); assert.equal(p.alive, false, name); };
  const was = c.dmg.hull;
  assert.equal(TAKES_ALONG, 0.5);
  off('fin 2');
  assert.ok(Math.abs(was - c.dmg.hull - TAKES_ALONG * 0.07 * c.dmg.hullMax) < 1e-6);
  assert.deepEqual(c.fly.fins.map((f) => f.on), [true, false, true]);
  off('engine 1'); off('engine 3');
  assert.equal(c.fly.engines, 1);
  let top = 0;
  run(sim, 60, () => { top = Math.max(top, c.flight.velocity.length()); });
  assert.ok(top < FLIGHT.run * FLIGHT.power[2] + 45, `${top}`);
  assert.equal(c.fly.fins[1].fire, 0);
  for (let t = 0; t < 40 && !(c.fly.state === 'glide' && c.fly.since < 0.5); t += DT) run(sim, DT / 2); // (shut, its guns lie inside its hull: the shot would meet that, and end it)
  assert.equal(c.fly.state, 'glide', 'it opens');
  for (const p of [...c.parts]) if (p.alive) { assert.ok(!isShut(p), `${p.of} is shut`); off(p.of); }
  assert.ok(c.alive && c.dmg.hull > 0.5 * c.dmg.hullMax, 'bare of all it had, more than half its hull is left');
  assert.equal(c.gone.size, 15);
  run(sim, 20);
  assert.ok(c.alive);
  for (let i = 0; c.alive && i < 400; i++) { shoot(sim, c, hullPoint(c, V(0, 0, 0), V()), V(-1, 0, 0).applyQuaternion(c.flight.quaternion), 500, 90); run(sim, 0.25); } // (it hardens: no one shot ends it)
  assert.equal(c.alive, false);
  run(sim, DYING + 0.5);
  assert.ok(c.apart);
  assert.ok(!sim.solidHulls.includes(c));
});

test('hull alone wins too: with nothing shot off it, it breaks up, and its parts go with it and pay as if shot off, 600 in all, and their bounty once', () => {
  const sim = sector(), c = called(sim), score = sim.score, bounty = sim.bounty;
  for (let i = 0; i < 1000 && c.alive; i++) shoot(sim, c, hullPoint(c, V(0, 0, 0), V()), V(-1, 0, 0).applyQuaternion(c.flight.quaternion), 60, 90); // (its hull hardens: a shot every step or so, let through at its own pace)
  assert.equal(c.alive, false);
  assert.ok(c.parts.every((p) => !p.alive));
  assert.equal(c.parts.reduce((n, p) => n + POINTS[p.role], 0), 600);
  assert.ok(sim.score - score >= 600, `${sim.score - score}`); // (more by the combo)
  assert.equal(sim.bounty - bounty, ROGUE_BOUNTY.sheath);
  run(sim, 2);
  assert.equal(sim.bounty - bounty, ROGUE_BOUNTY.sheath);
});

test('destroyed by you it counts as defeated, which unlocks its page; destroyed by a squadmate it does not, as a navy cruiser', () => {
  for (const [by, count] of [['player', 1], ['wing', undefined]]) {
    const sim = sector(), c = called(sim);
    for (let i = 0; i < 1000 && c.alive; i++) shoot(sim, c, hullPoint(c, V(0, 0, 0), V()), V(-1, 0, 0).applyQuaternion(c.flight.quaternion), 60, 90, by);
    assert.equal(c.alive, false, by);
    assert.equal(sim.defeated.sheath, count, by);
  }
});

test('gone, it pays only for what was shot off it, and no bounty', () => {
  const sim = sector(), c = called(sim), score = sim.score, bounty = sim.bounty, part = c.parts[0];
  part.dmg.hull = 1;
  shoot(sim, part, part.flight.position.clone(), outOf(c, part), 60, 60);
  assert.equal(part.alive, false);
  const paid = sim.score - score;
  assert.ok(paid >= POINTS[part.role]);
  c.dmg.hull = 0.1 * c.dmg.hullMax;
  run(sim, 90, () => sim.player.flight.position.set(0, 0, 0));
  assert.equal(sim.waveCruiser, null, 'gone');
  assert.equal(sim.score - score, paid);
  assert.equal(sim.bounty, bounty);
});

test('it goes for you, a squadmate, or whoever hurts it most; and one that sits out is come for all the same', () => {
  const sim = sector({ wing: 2 }), c = called(sim);
  run(sim, 5);
  assert.ok(sim.wing.length >= 1, 'a wing to choose from');
  const mate = sim.wing[0];
  let onMate = 0, onYou = 0, longest = 0, since = 0;
  run(sim, 200, () => {
    noteHarm(c, mate.id, 1, sim.time); // all its harm is a mate's
    for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    if (c.mark === mate) onMate++;
    if (c.mark === sim.player) { onYou++; since = 0; } else longest = Math.max(longest, (since += DT));
  });
  assert.ok(onMate > 0.3 * (onMate + onYou), `${onMate} against ${onYou}`);
  assert.ok(onYou > 0 && longest < SPARES + 40, `you were left alone ${longest} s`);
});

test('in the sim as in its clip: open, its prow is on its mark; its hull clear of you; clear of every body, and of the ship that is there', () => {
  for (const seed of [2, 5, 9, 14]) {
    const sim = sector({ seed }), c = called(sim), offs = [], aim = V();
    let near = Infinity, body = Infinity;
    run(sim, 100, (t) => {
      const p = sim.player.flight.position;
      aim.set(Math.sin(t * 0.25), 0.2 * Math.sin(t * 0.4), -Math.cos(t * 0.25)).normalize();
      if (c.fly.state === 'glide') offs.push(nose(c).angleTo(p.clone().sub(c.flight.position)) * (180 / Math.PI));
      near = Math.min(near, hullGap(c, p) - sim.player.radius);
      for (const b of sim.bodies) if (b.pos.distanceTo(c.flight.position) < b.harm + 500) body = Math.min(body, hullGap(c, b.pos) - b.harm);
    }, { aimDir: aim, throttle: 0.7 });
    offs.sort((a, b) => a - b);
    assert.ok(offs[Math.floor(offs.length * 0.95)] < 8, `seed ${seed}: ${offs[Math.floor(offs.length * 0.95)]}`);
    assert.ok(near > 50, `seed ${seed}: ${near}`);
    assert.ok(body > 55, `seed ${seed}: ${body} off a body`);
  }
});

test('a knock against it costs what a knock against any cruiser does, and it shoves no harder', () => {
  const knock = (call) => {
    const sim = sector(), c = call(sim), { player } = sim, f = player.flight, was = V();
    while (c.arrival > 0 || !sim.solidHulls.includes(c)) run(sim, 1);
    sim.invincible = false;
    f.position.copy(hullPoint(c, V(400, 0, 0), V()));
    const out = awayFrom(c, f.position, V());
    f.position.addScaledVector(out, player.radius + 1 - hullGap(c, f.position)); // by its hull, whichever way that lies
    f.velocity.copy(awayFrom(c, f.position, out)).multiplyScalar(-90);
    const whole = player.dmg.hull + player.dmg.shield;
    was.copy(f.position);
    for (let i = 0; i < 8; i++) run(sim, DT / 2);
    return { costs: whole - player.dmg.hull - player.dmg.shield, thrown: f.velocity.length() };
  };
  const other = knock((sim) => sim.callCruiser('vigil', V(0, 0, -1))), its = knock(called);
  assert.ok(other.costs > 5, `${other.costs}`);
  assert.ok(Math.abs(its.costs - other.costs) < 0.15 * other.costs, `${its.costs} against ${other.costs}`);
  assert.ok(its.thrown < other.thrown + 10, `${its.thrown} against ${other.thrown}`);
});

/** `c`'s hull down to `share` of itself, as shots would have it. */
const wear = (sim, c, share) => { while (c.alive && c.dmg.hull > share * c.dmg.hullMax) shoot(sim, c, hullPoint(c, V(0, 0, 0), V()), V(-1, 0, 0).applyQuaternion(c.flight.quaternion), 20, 90); };

test('at LEAVES of its hull it shuts and is off for good, no faster than a run, and is gone once it is far from everyone and out of your sight', () => {
  const sim = sector({ seed: 3 }), c = called(sim), told = [], heard = (events) => { for (const e of events) if (e.type === 'sheath' || e.type === 'cruiserDown') told.push(e.what ?? e.type); };
  while (c.fly.state !== 'glide') run(sim, 1);
  wear(sim, c, LEAVES + 0.05);
  run(sim, 1);
  assert.equal(c.fly.leaving, false);
  wear(sim, c, LEAVES);
  run(sim, 3, (_, events) => heard(events));
  assert.ok(c.fly.leaving && told.includes('leaves'));
  let top = 0, far = 0, unseen = 0;
  const aim = V(), at = sim.player.flight.position.clone();
  run(sim, 60, (t, events) => { // you stay, and look after it: it is not gone while you do
    heard(events);
    sim.player.flight.position.copy(at); // (past the sector's edge you would be turned back)
    aim.subVectors(c.flight.position, sim.player.flight.position).normalize();
    if (t > 6) top = Math.max(top, c.flight.velocity.length());
    far = c.flight.position.distanceTo(sim.player.flight.position);
  }, { aimDir: aim });
  assert.ok(top < FLIGHT.run + 5 && c.fly.act === 0, `${top}`);
  assert.ok(far > GONE.off && sim.waveCruiser === c, `${far}`);
  aim.negate();
  const away = aim.clone();
  run(sim, 15, (_, events) => { heard(events); if (sim.waveCruiser === c) unseen += DT; }, { aimDir: away });
  assert.ok(unseen >= GONE.unseen, `${unseen}`);
  assert.ok(told.includes('gone') && !told.includes('cruiserDown'));
  assert.ok(!c.alive && sim.waveCruiser === null && !sim.cruisers.includes(c) && c.parts.every((p) => !p.alive));
});

test('as it leaves its plates take off most of a shot while it is fresh, and nothing once it is worn; before it leaves, nothing', () => {
  const takes = (fire) => {
    const sim = sector({ seed: 3 }), c = called(sim);
    while (c.fly.state !== 'glide') run(sim, 1);
    tire(c.fly, fire);
    const before = c.struckHull(1);
    c.dmg.hull = LEAVES * c.dmg.hullMax; // (shot down to it, it would be under fire the longer the harder its hull)
    run(sim, 6);
    assert.ok(c.fly.leaving && c.fly.act === 0);
    return [before, c.struckHull(1)];
  };
  const [open, fresh] = takes(20), [, worn] = takes(FLIGHT.wears[1] + 1);
  assert.equal(open, 1);
  assert.ok(Math.abs(fresh - PLATES[0] * worn) < 1e-9 && worn > 0.5, `${fresh}, ${worn}`);
});

test('it wears only under fire: kept away from for 300 s it is as fresh as at first, and one shot wears it for no longer than its while', () => {
  const sim = sector({ seed: 3 }), c = called(sim);
  run(sim, 300);
  assert.ok(c.fly.time > 299 && c.fly.fought === 0 && c.fly.worn === 0, `${c.fly.fought}`);
  shoot(sim, c, c.flight.position, outOf(c, c.parts[0]), 5, 200);
  run(sim, UNDER_FIRE * 3);
  assert.ok(Math.abs(c.fly.fought - UNDER_FIRE) < 0.1, `${c.fly.fought}`);
  noteHarm(c, 9999, 1, sim.time); // a wingman's
  run(sim, UNDER_FIRE / 2);
  assert.ok(c.fly.fought > UNDER_FIRE * 1.4, `${c.fly.fought}`);
});

test('with two of its engines off it cannot leave, whichever comes first: it opens again and fights to the end', () => {
  for (const first of ['engines', 'hull']) {
    const sim = sector({ seed: 3 }), c = called(sim), cut = () => { for (const p of [...c.parts]) if (p.of === 'engine 1' || p.of === 'engine 3') shoot(sim, p, p.flight.position, nose(c).negate(), 1e6, 60); };
    while (c.fly.state !== 'glide') run(sim, 1);
    if (first === 'engines') cut();
    wear(sim, c, first === 'engines' ? LEAVES - 0.02 : LEAVES);
    c.dmg.hull = Math.max(c.dmg.hull, 0.14 * c.dmg.hullMax);
    if (first === 'hull') { run(sim, 4); assert.ok(c.fly.leaving); c.dmg.hull = c.dmg.hullMax * 0.4; cut(); c.dmg.hull = c.dmg.hullMax * 0.1; }
    let glides = 0;
    run(sim, 60, () => { if (c.fly.state === 'glide') glides += DT; });
    assert.ok(c.alive && !c.fly.leaving && glides > 10, `${first}: ${glides} s open`);
  }
});

test('the same sector with it flies the same twice', () => {
  const end = () => { const sim = sector({ seed: 11 }), c = called(sim); run(sim, 30); return [...c.flight.position.toArray(), ...c.flight.quaternion.toArray()]; };
  assert.deepEqual(end(), end());
});

test('its fins\' jets are told where they are, as its skin comes home and as it launches', () => {
  const sim = sector(), c = called(sim), told = new Map();
  run(sim, 70, (t, events) => { for (const e of events) if (e.type === 'sheath') told.set(e.what, (told.get(e.what) ?? 0) + 1); });
  for (const what of ['jet', 'home', 'launch']) assert.ok(told.get(what) > 0, what);
  assert.ok(FINS.length === 3 && muzzleAt(0, 0, 1).z < 0 && c.alive);
});

test('its opening is told as it begins, and a jet with how hard it will push', () => {
  const sim = sector(), c = called(sim), pushes = [];
  let opens = 0;
  run(sim, 70, (t, events) => { for (const e of events) if (e.type === 'sheath') {
    if (e.what === 'opens') { opens++; assert.ok(c.fly.state === 'opens' && c.fly.act < 0.1, `open by ${c.fly.act} as it is told`); }
    if (e.what === 'jet') pushes.push(e.push);
  } });
  assert.ok(opens > 0);
  assert.ok(pushes.length > 3 && pushes.every((k) => k > 0.02 && k <= 1) && Math.max(...pushes) - Math.min(...pushes) > 0.2, `from ${Math.min(...pushes)} to ${Math.max(...pushes)}`);
});

test('flying it makes nothing anew a step, its hull and its parts stood with it', () => {
  const player = { id: 1, alive: true, flight: { position: V(), velocity: V(0, 0, -40), quaternion: new Quaternion() } };
  const sim = { time: 0, player, hurtYou: { by: -1, at: -Infinity }, wing: [], enemies: [], cruisers: [], solidHulls: [], waveCruiser: null, difficulty: { hull: 1 }, lastSeen: V(), lines: [], ordnance: { forEachActive() {}, spawn: () => null }, projectiles: { spawn() {} }, boss: null, station: null };
  let ids = 2;
  const its = createRogueCruisers({
    sim, seed: 3, emit() {}, newId: () => ids++, bodies: [], wreck: null, sees: () => true, foes() {}, shock() {}, grind() {}, withdraw() {},
    addPart(host, plan, { kind }) {
      const part = { id: ids++, role: kind, plan, alive: true, dmg: {}, flight: { position: V() }, mount: { host, offset: V(), rest: new Quaternion() } };
      host.parts.push(part);
      return part;
    },
    partHull(part, hull) { part.dmg.hull = part.dmg.hullMax = hull; },
  });
  const c = its.stand({ palette: {}, sector: 8 }), states = new Set(), io = { stop: () => false, player, wing: () => sim.wing, may: () => false }; // (its lines run out, as the world has them)
  const made = madeBy(() => { sim.time += DT; player.flight.position.addScaledVector(player.flight.velocity, DT); its.step(DT); stepLines(sim.lines, DT, io); states.add(c.fly.state); });
  assert.equal(states.size, 4);
  assert.ok(made < 0.2, `${made} objects and arrays a step`); // (some 0.05 are the look's own, the rest a choice every few seconds)
});

test('a part of it shot off may drop as a navy cruiser\'s does, and pays no bounty of its own', () => {
  let drops = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const sim = sector({ seed }), c = called(sim), bounty = sim.bounty, heard = [];
    sim.player.flight.position.set(0, 0, 0);
    for (const p of c.parts) {
      p.dmg.hull = 1;
      shoot(sim, p, p.flight.position.clone(), outOf(c, p), 60, 60);
      if (p.alive) continue;
      assert.equal(p.place.paid, true);
      heard.push(p);
    }
    assert.ok(heard.length > 3, `${heard.length} shot off`);
    assert.equal(sim.bounty, bounty);
    drops += sim.pickups.filter((x) => x.alive).length;
  }
  assert.ok(drops > 0, 'none dropped anything');
});
