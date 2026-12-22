// What your weapons may go for (see docs/superpowers/specs/2026-12-22-honest-targeting-design.md): only what can be
// hurt and reached, without flicker, and the reason when what you point at cannot be.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createDome } from '../src/sim/domes.js';
import { createSecondary } from '../src/sim/weapons.js';
import { bombTarget } from '../src/sim/battle.js';
import { huntable } from '../src/sim/wing.js';
import { open, settle } from '../src/sim/capitalraid.js';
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
  const part = cap.parts.find((p) => p.role === 'pdturret' && p.mount.up.y < -0.9);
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
  assert.equal(sim.player.why, 'hidden');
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

test('under a standing dome a target is not picked, not hunted by your wing, and says it is domed', () => {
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
  assert.equal(huntable({ attacker: -1, carrier: null }, { ...e, grounded: false }, sim), false);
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

test('a part past your gun comes after one within it, and past every weapon says it is too far', () => {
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
  const under = cap.parts.filter((p) => p.role === 'pdturret' && p.mount.up.y < -0.9);
  assert.ok(bays.length && under.length);
  const from = under[0].flight.position.clone().add(new Vector3(0, -100, 0));
  const mark = bombTarget(cap, from, open);
  assert.ok(mark.mount.up.dot(from.clone().sub(mark.flight.position)) > 0, `${mark.role} faces it`);
});

test('the words: a few each, the raid marks\' own for a capital\'s hidden part', () => {
  const { part } = meridian();
  assert.equal(closedWord('shield', part), 'SHIELDED');
  assert.equal(closedWord('door', part), 'DOOR SHUT');
  assert.equal(closedWord('jammed', part), 'JAMMED');
  assert.equal(closedWord('domed', part), 'DOMED');
  assert.equal(closedWord('hidden', part), 'UNDERNEATH');
  assert.equal(closedWord('hidden', { mount: { host: {} } }), 'BEHIND THE HULL');
  assert.equal(closedWord('hidden', { grounded: true }), 'BEHIND COVER');
  assert.equal(targetLine({ wardedBy: null }, { enemies: [], player: { why: 'far' } }), 'TOO FAR');
  assert.equal(targetLine({ wardedBy: null }, { enemies: [], player: { why: 'sealed' } }), 'SEALED');
});
