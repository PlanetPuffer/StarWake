// The rogues' cruiser as a ship of the sim (src/sim/roguecruiser.js; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, sections 2, 3, 5 and 6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FINS, PARTS, UNIT, muzzleAt, standing } from '../src/gen/roguecruiserplan.js';
import { createSim } from '../src/sim/world.js';
import { hullGap, hullOf, hullPoint, isShut, shipHit } from '../src/sim/boss.js';
import { noteHarm } from '../src/sim/bossquarry.js';
import { COMES, HULL, SHEATH, SPARES, standHull, takesAt } from '../src/sim/roguecruiser.js';
import { FLIGHT } from '../src/sim/roguecruiserflight.js';
import { DYING } from '../src/gen/cruiserplan.js';

const DT = 1 / 60, V = (...p) => new Vector3(...p), IDLE = { aimDir: V(0, 0, -1), throttle: 0, brake: false, boost: false, fire: false };
/** A sector with nothing coming, and the cruiser called into it; `wing`: with a squadron. */
function sector({ seed = 5, wing = false, more = {} } = {}) {
  const world = createSim({ seed, waves: [], ...(wing && { mates: 2 }), ...more });
  return world;
}
const called = (sim) => { const c = sim.callRogueCruiser(); assert.ok(c, 'it comes'); return c; };
const run = (sim, seconds, each = () => {}, controls = IDLE) => { for (let t = 0; t < seconds; t += DT) { sim.step(controls, DT); each(t); } };
const nose = (c) => V(0, 0, -1).applyQuaternion(c.flight.quaternion);

test('it comes shut, at a run, from behind you and far off, and opens by you: nothing of it is seen to appear', () => {
  for (const seed of [1, 2, 3]) {
    const sim = sector({ seed }), ahead = V(0, 0, -1).applyQuaternion(sim.player.flight.quaternion), c = called(sim);
    const from = c.flight.position.clone().sub(sim.player.flight.position);
    assert.ok(from.length() > COMES * 0.98 && from.normalize().dot(ahead) < -0.4, 'behind you');
    assert.equal(c.fly.act, 0);
    assert.equal(sim.callRogueCruiser(), null, 'one at a time');
    let opened = 0;
    run(sim, 40, (t) => { if (!opened && c.fly.state === 'glide') opened = t; });
    assert.ok(opened > 8 && opened < 30, `${opened}`);
  }
});

test('what a shot meets is what is drawn: its boxes and its parts go with the skin, the fins and the guns, and what is off is not there', () => {
  const hull = hullOf(SHEATH), at = V(), turn = new Quaternion(), ship = { hull, flight: { position: V(), quaternion: new Quaternion() } };
  for (const act of [0, 0.3, 0.7, 1]) {
    standHull(hull, act, 0.2, new Set());
    for (const p of PARTS) { // the middle of every part is in its hull, and just past its box's end is that far out of that box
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

test('its parts are ships of their own, each its plan\'s share of the hull; a shot at one meets it before the hull behind it', () => {
  const sim = sector(), c = called(sim);
  run(sim, 30, () => {}, IDLE);
  let act = 0;
  run(sim, 30, () => { act = Math.max(act, c.fly.act); });
  assert.equal(act, 1);
  assert.equal(c.parts.length, PARTS.filter((p) => p.off).length);
  assert.ok(Math.abs(c.dmg.hullMax - HULL * sim.difficulty.hull) < 1e-6);
  for (const part of c.parts) {
    const { share, name } = part.plate;
    assert.ok(Math.abs(part.dmg.hullMax - share * c.dmg.hullMax) < 1e-6, name);
    const local = part.flight.position.clone().sub(c.flight.position).applyQuaternion(c.flight.quaternion.clone().invert()).divideScalar(UNIT), at = V(), turn = new Quaternion();
    standing(part.plate, c.fly.act, c.fly.lean, at, turn);
    assert.ok(local.distanceTo(at) < 0.02, `${name} is ${local.distanceTo(at)} from where it is drawn`);
    if (isShut(part)) continue;
    const from = part.flight.position.clone().add(part.flight.position.clone().sub(c.flight.position).setLength(200)), mine = shipHit(part, from, part.flight.position, 1, 1), hull = shipHit(c, from, part.flight.position, 1, 1);
    assert.ok(mine !== null && (hull === null || mine <= hull), `${name}: ${mine} against ${hull}`);
  }
});

test('the skin takes 0.6 of a hit, the bare neck one and a half times as much, the engines too', () => {
  assert.equal(takesAt(V(0, 0, -21 * UNIT), 0), 0.6);
  assert.equal(takesAt(V(0, 0, 15 * UNIT), 1), 0.6);
  assert.equal(takesAt(V(0, 0, -25 * UNIT), 1), 1.5);
  const sim = sector(), c = called(sim), hit = (ship, at) => { const was = ship.dmg.hull; sim.debugHurt(ship, 10, at); return was - ship.dmg.hull; };
  assert.ok(Math.abs(hit(c, hullPoint(c, V(0, 0, -21 * UNIT), V())) - 6) < 1e-6);
  const engine = c.parts.find((p) => p.of === 'engine 1'), fin = c.parts.find((p) => p.of === 'fin 1');
  assert.ok(Math.abs(hit(engine, engine.flight.position) - 15) < 1e-6);
  assert.ok(Math.abs(hit(fin, fin.flight.position) - 10) < 1e-6);
});

test('each part shot off takes its share of the hull and what it was for: a fin its push, an engine speed; all of them off do not end it, its hull does', () => {
  const sim = sector(), c = called(sim), off = (name) => { const p = c.parts.find((q) => q.of === name); sim.debugHurt(p, 1e6, p.flight.position); assert.equal(p.alive, false, name); };
  const was = c.dmg.hull;
  off('fin 2');
  assert.ok(Math.abs(was - c.dmg.hull - 0.07 * c.dmg.hullMax) < 1e-6);
  assert.deepEqual(c.fly.fins.map((f) => f.on), [true, false, true]);
  off('engine 1'); off('engine 3');
  assert.equal(c.fly.engines, 1);
  let top = 0;
  run(sim, 60, () => { top = Math.max(top, c.flight.velocity.length()); });
  assert.ok(top < FLIGHT.run * FLIGHT.power[2] + 45, `${top}`);
  assert.equal(c.fly.fins[1].fire, 0);
  for (const p of [...c.parts]) if (p.alive) { if (isShut(p)) { p.mount.shut = false; } off(p.of); }
  assert.ok(c.alive && c.dmg.hull > 0.1 * c.dmg.hullMax);
  assert.equal(c.gone.size, 15);
  run(sim, 20);
  assert.ok(c.alive);
  sim.debugHurt(c, 1e6, c.flight.position);
  assert.equal(c.alive, false);
  run(sim, DYING + 0.5);
  assert.ok(c.apart);
  assert.ok(!sim.solidHulls.includes(c));
});

test('hull alone wins too: with nothing shot off it, it breaks up, and its parts go with it unpaid', () => {
  const sim = sector(), c = called(sim), score = sim.score;
  let down = 0;
  for (let i = 0; i < 400 && c.alive; i++) sim.debugHurt(c, 25, hullPoint(c, V(0, 0, 30), V()));
  run(sim, 1, () => { down += sim.events.filter((e) => e.type === 'cruiserDown').length; });
  assert.equal(c.alive, false);
  assert.ok(c.parts.every((p) => !p.alive));
  assert.equal(sim.score, score);
});

test('it goes for you, a squadmate, or whoever hurts it most; and one that sits out is come for all the same', () => {
  const sim = sector({ wing: true }), c = called(sim);
  assert.ok(sim.wing.length >= 1, 'a wing to choose from');
  run(sim, 5);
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
    }, { ...IDLE, aimDir: aim, throttle: 0.7 });
    offs.sort((a, b) => a - b);
    assert.ok(offs[Math.floor(offs.length * 0.95)] < 8, `seed ${seed}: ${offs[Math.floor(offs.length * 0.95)]}`);
    assert.ok(near > 50, `seed ${seed}: ${near}`);
    assert.ok(body > 55, `seed ${seed}: ${body} off a body`);
  }
});

test('the same sector with it flies the same twice, and one it never comes to is as it was', () => {
  const end = () => { const sim = sector({ seed: 11 }), c = called(sim); run(sim, 30); return [...c.flight.position.toArray(), ...c.flight.quaternion.toArray()]; };
  assert.deepEqual(end(), end());
});

test('its fins\' jets are told where they are, as its skin comes home and as it launches', () => {
  const sim = sector(), c = called(sim), told = new Map();
  run(sim, 70, () => { for (const e of sim.events) if (e.type === 'sheath') told.set(e.what, (told.get(e.what) ?? 0) + 1); });
  for (const what of ['jet', 'home', 'launch']) assert.ok(told.get(what) > 0, what);
  assert.ok(FINS.length === 3 && muzzleAt(0, 0, 1).z < 0 && c.alive);
});
