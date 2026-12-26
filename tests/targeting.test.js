// What your weapons may go for (see docs/superpowers/specs/2026-12-22-honest-targeting-design.md): only what can be
// hurt and reached, without flicker, and the reason when what you point at cannot be.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createDome } from '../src/sim/domes.js';
import { facing } from '../src/sim/targeting.js';
import { work } from '../src/sim/work.js';
import { createSecondary } from '../src/sim/weapons.js';
import { partFor } from '../src/sim/fleetjobs.js';
import { foeOf, huntable } from '../src/sim/wing.js';
import { behindDoor, open, settle } from '../src/sim/capitalraid.js';
import { closedWord, targetLine } from '../src/ui/hud.js';
import { DT, arena, controls, openSpace } from './simkit.js';
import { withParts } from './capitalkit.js';

const FORWARD = new Vector3(0, 0, -1);

/** Hold the player at `from` pointing at `at` (a point, or a ship's middle) for `seconds`. */
function point(sim, from, at, seconds = 0.5, extra = {}, hold = () => {}) {
  const f = sim.player.flight;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    const to = at.flight ? at.flight.position : at;
    f.position.copy(from);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, to.clone().sub(from).normalize());
    sim.step(DT, controls(sim, extra));
    sim.drainEvents();
  }
}

/** A Meridian whose turret underneath is open (its ring's emitters down), and the views above and below it. */
function meridian({ shields = false } = {}) {
  const { sim, cap } = withParts();
  if (!shields) {
    for (const p of cap.parts) if (p.role === 'emitter') p.alive = false;
    settle(cap);
  }
  const part = cap.parts.find((p) => p.role === 'pdturret' && p.mount.up.y < -0.8);
  assert.ok(part, 'a turret underneath');
  const below = part.flight.position.clone().add(new Vector3(0, -200, 0));
  const above = part.flight.position.clone().add(new Vector3(0, 200, 0));
  return { sim, cap, part, below, above };
}

test('a part in the open under your aim is picked', () => {
  const { sim, part, below } = meridian();
  point(sim, below, part);
  assert.equal(sim.player.target, part);
  assert.equal(sim.player.closed, null);
  assert.equal(sim.player.why, null);
});

test('a part behind the hull is not picked, and with nothing else to shoot it is said to be behind', () => {
  const { sim, cap, part, above } = meridian();
  for (const p of cap.parts) if (p !== part) p.alive = false;
  point(sim, above, part);
  assert.equal(sim.player.target, null);
  assert.equal(sim.player.closed, part);
  assert.equal(sim.player.why, 'own');
});

test('a shielded part you point at is not picked, and says it is shielded', () => {
  const { sim, part, below } = meridian({ shields: true });
  assert.ok(!open(part));
  point(sim, below, part);
  assert.equal(sim.player.target, null);
  assert.equal(sim.player.closed, part);
  assert.equal(sim.player.why, 'shield');
});

test('a pick out of sight is held a moment, then let go', () => {
  const { sim, cap, part, below, above } = meridian();
  for (const p of cap.parts) if (p !== part) p.alive = false;
  point(sim, below, part);
  point(sim, above, part, 0.3);
  assert.equal(sim.player.target, part, 'held');
  point(sim, above, part, 1);
  assert.equal(sim.player.target, null);
});

test('a swarm paints nothing behind the hull', () => {
  const { sim, cap, part, below, above } = meridian();
  for (const p of cap.parts) if (p !== part) p.alive = false;
  const swarm = createSecondary('swarm', 1);
  sim.player.secondaries.splice(0, 4, swarm);
  sim.player.selected = 0;
  point(sim, above, part, 0.5, { secondary: true });
  assert.deepEqual(swarm.painted, []);
  point(sim, above, part, 0.1);
  point(sim, below, part, 0.6, { secondary: true });
  assert.deepEqual(swarm.painted, [part]);
});

test('under a standing dome a target is not picked, and says it is domed', () => {
  const sim = openSpace(arena());
  const e = sim.spawnEnemy('dart', new Vector3(0, 0, -200));
  e.arrival = 0;
  e.grounded = true; // as the sites a dome covers are (it pushes what flies out)
  const hold = () => { e.stun = 1; e.flight.position.set(0, 0, -200); e.flight.velocity.set(0, 0, 0); };
  hold();
  sim.domes.push(createDome(new Vector3(0, 0, -200), 40, [{ id: -5 }]));
  point(sim, new Vector3(), e, 0.5, {}, hold);
  assert.equal(sim.player.target, null);
  assert.equal(sim.player.closed, e);
  assert.equal(sim.player.why, 'domed');
  sim.domes.length = 0;
  point(sim, new Vector3(), e, 0.5, {}, hold);
  assert.equal(sim.player.target, e);
});

test('a jammed gear is not picked and says so', () => {
  const sim = openSpace(arena());
  const e = sim.spawnEnemy('dart', new Vector3(0, 0, -200));
  e.arrival = 0;
  e.jam = 5;
  e.stun = 5;
  point(sim, new Vector3(), e, 0.2);
  assert.equal(sim.player.target, null);
  assert.equal(sim.player.why, 'jammed');
});

test('a part past every weapon says it is too far', () => {
  const { sim, part } = meridian();
  const from = part.flight.position.clone().add(new Vector3(0, -600, 0));
  sim.player.secondaries.length = 0;
  sim.player.selected = 0;
  point(sim, from, part);
  assert.equal(sim.player.target, part);
  assert.equal(sim.player.why, 'far');
});

test('a boss whose hull is sealed stays picked, and says it is sealed', () => {
  const sim = openSpace(arena());
  const boss = sim.spawnBoss(new Vector3(0, 0, -300), 'carrier');
  boss.arrival = 0;
  for (const p of boss.parts) p.alive = false;
  boss.dmg.shield = boss.dmg.shieldMax = 0;
  boss.stun = 5;
  boss.dmg.staying.seal = 2;
  point(sim, new Vector3(), boss, 0.2);
  assert.equal(sim.player.target, boss);
  assert.equal(sim.player.why, 'sealed');
});

test('a bomber goes for a part that faces it before one its hull hides', () => {
  const { cap } = meridian();
  const bays = cap.parts.filter((p) => p.role === 'bay' && p.alive);
  const under = cap.parts.filter((p) => p.role === 'pdturret' && p.mount.up.y < -0.8);
  assert.ok(bays.length && under.length);
  const from = under[0].flight.position.clone().add(new Vector3(0, -100, 0));
  const mark = partFor('bomb', cap, from, open);
  assert.ok(mark.mount.up.dot(from.clone().sub(mark.flight.position)) > 0, `${mark.role} faces it`);
});

test('the words: a few each, the raid marks\' own for a capital\'s hidden part', () => {
  const { part } = meridian();
  assert.equal(closedWord('shield', part), 'SHIELDED');
  assert.equal(closedWord('door', part), 'DOOR SHUT');
  assert.equal(closedWord('shut', part), 'SHUT');
  assert.equal(closedWord('jammed', part), 'JAMMED');
  assert.equal(closedWord('domed', part), 'DOMED');
  assert.equal(closedWord('own', part), 'UNDERNEATH');
  assert.equal(closedWord('own', { mount: { host: {} } }), 'BEHIND THE HULL');
  assert.equal(closedWord('hull', part), 'BEHIND THE HULL');
  assert.equal(closedWord('cover', { grounded: false }), 'BEHIND COVER');
  assert.equal(targetLine({ wardedBy: null }, { enemies: [], player: { why: 'far' } }), 'TOO FAR');
  assert.equal(targetLine({ wardedBy: null }, { enemies: [], player: { why: 'sealed' } }), 'SEALED');
});

/** A still, open-space arena with darts at `places`, held where they are; `[sim, darts, hold]`. */
function darts(places, tune = () => {}) {
  const sim = openSpace(arena());
  const list = places.map((at) => {
    const e = sim.spawnEnemy('dart', at.clone());
    e.arrival = 0;
    return e;
  });
  const hold = () => list.forEach((e, i) => {
    e.stun = 1;
    e.flight.position.copy(places[i]);
    e.flight.velocity.set(0, 0, 0);
    tune(e, i);
  });
  return [sim, list, hold];
}

/** A point `range` out, `degrees` to the right of dead ahead. */
const off = (degrees, range) => new Vector3(Math.sin((degrees * Math.PI) / 180) * range, 0, -Math.cos((degrees * Math.PI) / 180) * range);
const AHEAD = off(0, 100);

test('among ground targets, one the gun reaches comes before a nearer-aimed one past it; a ship in flight goes by angle', () => {
  const [sim, [farOne, nearOne], hold] = darts([off(3, 600), off(-8, 300)], (e) => { e.grounded = true; });
  point(sim, new Vector3(), AHEAD, 0.5, {}, hold);
  assert.equal(sim.player.target, nearOne);
  farOne.grounded = nearOne.grounded = false;
  const [other, [flying, ground], keep] = darts([off(10, 300), off(3, 600)], (e, i) => { e.grounded = i === 1; });
  point(other, new Vector3(), AHEAD, 0.5, {}, keep);
  assert.equal(other.player.target, ground, 'a part past the gun still beats a ship in flight farther off the aim');
  assert.ok(flying.alive);
});

test('a ship in flight you hold is not lost as your aim crosses a closed thing', () => {
  const [sim, [flyer, gear], hold] = darts([off(3, 300), off(0, 200)], (e, i) => { e.jam = i === 1 ? 5 : 0; });
  point(sim, new Vector3(), off(6, 100), 0.3, {}, hold);
  assert.equal(sim.player.target, flyer);
  point(sim, new Vector3(), gear, 0.6, {}, hold);
  assert.equal(sim.player.target, flyer);
  assert.equal(sim.player.closed, null);
});

test('a part you hold gives way to a closed thing only once your aim rests on it', () => {
  const [sim, [part, gear], hold] = darts([off(6, 300), off(0, 200)], (e, i) => { e.grounded = true; e.jam = i === 1 ? 5 : 0; });
  point(sim, new Vector3(), off(6, 100), 0.3, {}, hold);
  point(sim, new Vector3(), gear, 0.1, {}, hold);
  assert.equal(sim.player.target, part);
  point(sim, new Vector3(), gear, 0.4, {}, hold);
  assert.equal(sim.player.closed, gear);
});

test('the swarm paints its fill with a crowd of open parts behind you', () => {
  const { sim, cap } = meridian();
  const places = [];
  for (let i = 0; i < 8; i++) places.push(off(-7 + 2 * i, 250));
  sim.player.secondaries.splice(0, 4, createSecondary('swarm', 3));
  sim.player.selected = 0;
  const swarm = sim.player.secondaries[0], from = cap.flight.position.clone().add(new Vector3(0, -350, 0));
  const list = places.map((at) => sim.spawnEnemy('dart', from.clone().add(new Vector3(at.x, at.z, 0)))); // below you
  const hold = () => list.forEach((e, i) => {
    e.arrival = 0;
    e.stun = 1;
    e.flight.position.copy(from).add(new Vector3(places[i].x, places[i].z, 0));
    e.flight.velocity.set(0, 0, 0);
  });
  hold();
  point(sim, from, from.clone().add(new Vector3(0, -250, 0)), 3, { secondary: true }, hold); // the ship at your back
  assert.equal(swarm.painted.length, Math.min(8, swarm.stats.targets));
});

test('the player looks at most twice a step, and along the aim once more', () => {
  const { sim, cap } = meridian();
  const from = cap.flight.position.clone().add(new Vector3(0, -350, 0));
  for (let i = 0; i < 60; i++) {
    const before = work.looks;
    point(sim, from, cap.flight.position, DT);
    assert.ok(work.looks - before <= 3, `${work.looks - before} looks`);
  }
  assert.ok(work.looks > 0);
});

test('a boss\'s own body hides what is behind it', () => {
  const sim = openSpace(arena());
  const boss = sim.spawnBoss(new Vector3(0, 0, -400), 'carrier');
  boss.arrival = 0;
  for (const p of boss.parts) p.alive = false;
  const e = sim.spawnEnemy('dart', new Vector3(0, 0, -700));
  e.arrival = 0;
  const hold = () => {
    boss.stun = e.stun = 1;
    boss.flight.position.set(0, 0, -400);
    e.flight.position.set(0, 0, -700);
  };
  point(sim, new Vector3(), e, 0.5, {}, hold);
  assert.equal(sim.player.target, boss);
  boss.alive = false;
  point(sim, new Vector3(), e, 0.5, {}, hold);
  assert.equal(sim.player.target, e);
});

test('a planet hides what is behind it, and says it is behind cover', () => {
  const [sim, [e], hold] = darts([off(0, 500)]);
  sim.bodies.push({ pos: new Vector3(0, 0, -250), radius: 60, kind: 'planet', mass: 0 });
  point(sim, new Vector3(), e, 0.1, {}, hold);
  assert.equal(sim.player.target, null);
  assert.equal(sim.player.why, 'cover');
});

test('your wing leaves a jammed gear alone on every path, and counts a part facing away as farther', () => {
  const [sim, [e]] = darts([off(0, 300)]);
  const w = { attacker: -1, carrier: null, mind: { foe: e } };
  assert.equal(foeOf(w), e);
  e.jam = 3;
  assert.equal(foeOf(w), null);
  assert.equal(huntable(w, e, sim), false);
  const { part, below, above } = meridian();
  assert.ok(facing(part, below));
  assert.ok(!facing(part, above));
});

test('a bay behind its shut door says so', () => {
  const { sim, cap } = withParts(5, 'bastion');
  const bay = cap.parts.find((p) => p.role === 'bay' && behindDoor(p));
  assert.ok(bay, 'a shut bay');
  point(sim, bay.flight.position.clone().addScaledVector(bay.mount.up, 150), bay);
  assert.equal(sim.player.closed, bay);
  assert.equal(sim.player.why, 'door');
});
