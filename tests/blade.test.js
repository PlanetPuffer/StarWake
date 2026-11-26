// The returning blade (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), thrown by a host
// that isn't a saw: a gunboat throwing a spec of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DT, arena, controls } from './simkit.js';

const SPEC = Object.freeze({ speed: 150, reach: 450, bend: (35 * Math.PI) / 180, turn: 2.5, damage: 18, radius: 3 });
const bladesOf = (sim) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'blade') out.push(o); });
  return out;
};

/** A gunboat held still 400 ahead of a player who sits still; the player mortal with a deep hull. */
function thrower({ ahead = 400 } = {}) {
  const sim = arena();
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 10000;
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -ahead));
  e.stun = 1e6; // it holds still and fires nothing
  return { sim, e };
}
const hold = (e) => { e.flight.velocity.set(0, 0, 0); };

test('a blade leaves turned its bend off the line to the player, and flies out its reach curving back onto that line', () => {
  const { sim, e } = thrower({ ahead: 1000 });
  const from = e.flight.position.clone(), line = sim.player.flight.position.clone().sub(from).normalize();
  sim.throwBlade(e, SPEC);
  const [b] = bladesOf(sim);
  assert.ok(b, 'thrown');
  assert.ok(Math.abs(b.vel.angleTo(line) - SPEC.bend) < 1e-6, `${b.vel.angleTo(line)} off its line`);
  assert.equal(sim.drainEvents().filter((ev) => ev.type === 'bladeThrow' && ev.id === e.id).length, 1);
  const out = SPEC.reach / SPEC.speed;
  let wide = 0;
  for (let i = 0; i < Math.round(out / DT) - 1; i++) {
    hold(e);
    sim.step(DT, controls(sim));
    wide = Math.max(wide, b.pos.clone().sub(from).cross(line).length());
  }
  const along = b.pos.clone().sub(from).dot(line), off = b.pos.clone().sub(from).cross(line).length();
  const sag = (SPEC.reach / (2 * SPEC.bend)) * (1 - Math.cos(SPEC.bend)); // an arc's bulge off its chord
  assert.ok(Math.abs(wide - sag) < 2, `it swings out ${wide.toFixed(0)} from its line, not ${sag.toFixed(0)}`);
  assert.ok(off < 0.05 * SPEC.reach, `back on its line at the end of its flight out (${off.toFixed(1)} off)`);
  assert.ok(along > 0.85 * SPEC.reach, `${along.toFixed(0)} along it`);
});

test('then it comes back to its thrower and is caught there', () => {
  const { sim, e } = thrower({ ahead: 1000 });
  sim.throwBlade(e, SPEC);
  const [b] = bladesOf(sim);
  let caught = 0;
  for (let i = 0; i < Math.round(12 / DT) && !caught; i++) {
    hold(e);
    sim.step(DT, controls(sim));
    caught = sim.drainEvents().filter((ev) => ev.type === 'bladeCaught' && ev.id === e.id).length;
  }
  assert.equal(caught, 1);
  assert.equal(b.active, false);
});

test('a blade hurts the player once a throw, passing within its radius of them; shots don\'t stop it', () => {
  const { sim, e } = thrower({ ahead: 300 });
  const p = sim.player;
  sim.throwBlade(e, SPEC);
  const [b] = bladesOf(sim);
  b.vel.copy(p.flight.position).sub(b.pos).setLength(SPEC.speed); // straight at them
  b.out = 0;
  b.target = null; // and on, past them
  const before = p.dmg.hull + p.dmg.shield;
  let hits = 0;
  for (let i = 0; i < Math.round(3 / DT); i++) {
    hold(e);
    p.flight.position.set(0, 0, 0);
    if (i === 30) sim.projectiles.spawn({ pos: b.pos.clone().addScaledVector(b.vel.clone().normalize(), 30), vel: b.vel.clone().setLength(-600), damage: 100, owner: 'player', life: 1, radius: 0.6 });
    sim.step(DT, controls(sim));
    hits += sim.drainEvents().filter((ev) => ev.type === 'bladeHit').length;
  }
  assert.equal(hits, 1, 'once');
  assert.ok(Math.abs(before - p.dmg.hull - p.dmg.shield - SPEC.damage * sim.difficulty.damage) < 1e-6);
  assert.equal(b.active, true, 'flying on through the shot');
});

test('a blade whose thrower has gone flies on, straight, until its life runs out', () => {
  const { sim, e } = thrower({ ahead: 1000 });
  sim.throwBlade(e, SPEC);
  const [b] = bladesOf(sim);
  e.alive = false;
  for (let i = 0; i < Math.round((SPEC.reach / SPEC.speed + 0.5) / DT); i++) sim.step(DT, controls(sim));
  const dir = b.vel.clone();
  sim.step(DT, controls(sim));
  assert.ok(b.vel.angleTo(dir) < 1e-9, 'straight');
  for (let i = 0; i < Math.round(30 / DT); i++) sim.step(DT, controls(sim));
  assert.equal(b.active, false);
});
