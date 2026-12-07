// Contact hurt (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts): any role with a `contact`
// hurts and shoves a player who touches it. Tested on a dart given one, which no game role is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { CONTACT_GAP } from '../src/sim/world.js';
import { DT, arena, controls } from './simkit.js';

const CONTACT = Object.freeze({ damage: 20, shove: 50, rest: 1 });
const total = (d) => d.hull + d.shield;
const ofType = (events, type) => events.filter((e) => e.type === type);

/** A sim with a still dart 100 ahead of the player that hurts by CONTACT; the player mortal with a deep hull. */
function touchArena(t) {
  ROLE_STATS.dart.contact = CONTACT;
  t.after(() => { delete ROLE_STATS.dart.contact; });
  const sim = arena();
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 10000;
  const e = sim.spawnEnemy('dart', new Vector3(0, 0, -100));
  return { sim, e };
}

/** The player put `gap` past touching the dart (its radius and theirs), on the side `out` of it, at rest. */
function touch(sim, e, gap, out = new Vector3(0, 1, 0)) {
  const p = sim.player;
  e.flight.velocity.set(0, 0, 0);
  e.flight.throttle = 0;
  p.flight.position.copy(e.flight.position).addScaledVector(out, e.radius + p.radius * 0.8 + gap);
  p.flight.velocity.set(0, 0, 0);
}

test('a player touching a ship with a contact is hurt its damage (times the damage scale) and shoved out of it', (t) => {
  const { sim, e } = touchArena(t);
  sim.difficulty = { ...sim.difficulty, damage: 1.5 };
  const p = sim.player, out = new Vector3(0, 1, 0);
  touch(sim, e, CONTACT_GAP / 2, out);
  const before = total(p.dmg);
  sim.step(DT, controls(sim));
  const evs = ofType(sim.drainEvents(), 'contact');
  assert.equal(evs.length, 1);
  assert.equal(evs[0].id, e.id);
  assert.equal(evs[0].role, 'dart');
  assert.equal(sim.hurtYou.by, e.id, 'it is who hurt you last (a guardian mate\'s charge)');
  assert.ok(Math.abs(before - total(p.dmg) - CONTACT.damage * 1.5) < 1e-6, `took ${before - total(p.dmg)}`);
  assert.ok(p.flight.velocity.dot(out) > CONTACT.shove * 0.9, `shoved out at ${p.flight.velocity.dot(out).toFixed(1)}`);
});

test('a player further off than CONTACT_GAP is not touched', (t) => {
  const { sim, e } = touchArena(t);
  touch(sim, e, CONTACT_GAP + 1);
  sim.step(DT, controls(sim));
  assert.equal(ofType(sim.drainEvents(), 'contact').length, 0);
});

test('a ship rests its contact\'s rest before it hurts again', (t) => {
  const { sim, e } = touchArena(t);
  let hits = 0;
  for (let i = 0; i < Math.round(CONTACT.rest / DT) - 2; i++) {
    touch(sim, e, 0);
    sim.step(DT, controls(sim));
    hits += ofType(sim.drainEvents(), 'contact').length;
  }
  assert.equal(hits, 1, 'once, then it rests');
  for (let i = 0; i < 4; i++) {
    touch(sim, e, 0);
    sim.step(DT, controls(sim));
    hits += ofType(sim.drainEvents(), 'contact').length;
  }
  assert.equal(hits, 2, 'then hurts again');
});

test('a stunned ship hurts nothing by contact', (t) => {
  const { sim, e } = touchArena(t);
  e.stun = 5;
  touch(sim, e, 0);
  sim.step(DT, controls(sim));
  assert.equal(ofType(sim.drainEvents(), 'contact').length, 0);
});

test('the leviathan\'s body segments hurt by contact, with their old numbers', () => {
  assert.deepEqual({ ...ROLE_STATS.coil.contact }, { damage: 12, shove: 30, rest: 1 });
});

test('a ship still jumping in hurts nothing by contact', (t) => {
  const { sim, e } = touchArena(t);
  e.arrival = 1;
  touch(sim, e, 0);
  const before = total(sim.player.dmg);
  sim.step(DT, controls(sim));
  assert.equal(ofType(sim.drainEvents(), 'contact').length, 0);
  assert.equal(total(sim.player.dmg), before);
});
