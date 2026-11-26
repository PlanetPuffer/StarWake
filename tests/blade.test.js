// The returning blade (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), thrown by a host
// that isn't a saw: a gunboat throwing a spec of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { curveAhead } from '../src/sim/ai.js';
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

test('nearer than its reach, a blade flies out to where the player will be as it gets there, and meets them', () => {
  const { sim, e } = thrower({ ahead: 300 });
  const p = sim.player;
  const fly = () => { p.flight.velocity.set(60, 0, 0); };
  fly();
  sim.throwBlade(e, SPEC);
  let met = null;
  for (let i = 0; i < Math.round(SPEC.reach / SPEC.speed / DT) && met === null; i++) {
    hold(e);
    fly();
    sim.step(DT, controls(sim));
    if (sim.drainEvents().some((ev) => ev.type === 'bladeHit')) met = (i + 1) * DT;
  }
  assert.ok(met !== null, 'it met a player flying straight across it');
  let out = 0; // its flight out: along its arc (an arc of twice its bend) to where they will be by its end
  for (let k = 0; k < 20; k++) out = (Math.hypot(300, 60 * out) * SPEC.bend) / Math.sin(SPEC.bend) / SPEC.speed;
  assert.ok(Math.abs(met - out) < 0.15, `at the end of its flight out (${met.toFixed(2)} of ${out.toFixed(2)})`);
});

test('a thrower that reads the player\'s turn throws along it: to where they will be on their circle', () => {
  const { sim, e } = thrower({ ahead: 300 });
  const p = sim.player.flight, from = e.flight.position.clone();
  p.velocity.set(60, 0, 0);
  e.ai.turn = new Vector3(0, 60, 0); // pulling hard up off their flight
  sim.throwBlade(e, SPEC);
  const [b] = bladesOf(sim);
  let out = 0, at = new Vector3();
  for (let k = 0; k < 20; k++) out = Math.min(SPEC.reach, Math.max(SPEC.radius, curveAhead(p.position, p.velocity, e.ai.turn, out, at).distanceTo(from)) * (SPEC.bend / Math.sin(SPEC.bend))) / SPEC.speed;
  at = curveAhead(p.position, p.velocity, e.ai.turn, out, at).sub(from);
  const straight = p.position.clone().addScaledVector(p.velocity, out).sub(from);
  assert.ok(at.angleTo(straight) > 0.05, 'the two leads part');
  assert.ok(Math.abs(b.vel.angleTo(at) - SPEC.bend) < 1e-3, `its bend off the line to their place along their turn (${b.vel.angleTo(at)})`);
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
