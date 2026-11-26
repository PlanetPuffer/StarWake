// Shrapnel spit (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), from a host that isn't
// the Ironmaw: a gunboat spitting a spec of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS, leadCurve, leadTarget, spewCount } from '../src/sim/ai.js';
import { DT, arena, controls } from './simkit.js';

const SPEC = Object.freeze({ every: 4, reach: 400, cone: Math.PI / 3, count: 6, chew: 2, most: 6, fan: (12 * Math.PI) / 180, speed: 300, damage: 5, life: 1.5 });
const enemyBolts = (sim) => {
  const out = [];
  sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') out.push(b); });
  return out;
};

test('a spit is a fan of enemy bolts round its line, as wide as its fan, at its speed on top of its spitter\'s', () => {
  const sim = arena();
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -300));
  e.flight.velocity.set(10, 0, 0);
  const from = e.flight.position.clone(), dir = new Vector3(0, 0, 1);
  sim.difficulty = { ...sim.difficulty, damage: 2 };
  sim.spew(e, from, dir, SPEC, 9);
  const bolts = enemyBolts(sim);
  assert.equal(bolts.length, 9);
  assert.equal(sim.drainEvents().filter((ev) => ev.type === 'spew' && ev.id === e.id).length, 1);
  for (const b of bolts) {
    const own = b.vel.clone().sub(e.flight.velocity);
    assert.ok(Math.abs(own.length() - SPEC.speed) < 1e-6, `${own.length()}`);
    assert.ok(own.angleTo(dir) <= SPEC.fan / 2 + 1e-9, `${own.angleTo(dir)} off its line`);
    assert.equal(b.damage, SPEC.damage * 2);
    assert.equal(b.life, SPEC.life);
    assert.equal(b.source, e.id);
  }
  const spread = Math.max(...bolts.map((b) => b.vel.clone().sub(e.flight.velocity).angleTo(dir)));
  assert.ok(spread > SPEC.fan / 3, 'it fills its fan');
});

test('what it has chewed adds to a spit: its count, plus its chew for each, up to its most more', () => {
  assert.equal(spewCount(SPEC, 0), 6);
  assert.equal(spewCount(SPEC, 2), 10);
  assert.equal(spewCount(SPEC, 50), 12);
});

test('a role that spits, spits its act at the player\'s lead from its maw (its middle, without one), and spends what it chewed', (t) => {
  ROLE_STATS.gunboat.spew = SPEC;
  t.after(() => { delete ROLE_STATS.gunboat.spew; });
  const sim = arena();
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -300));
  e.ai.chewed = 1;
  sim.act(e, 'spew');
  const bolts = enemyBolts(sim);
  assert.equal(bolts.length, SPEC.count + SPEC.chew);
  assert.equal(e.ai.chewed, 0);
  const mean = bolts.reduce((v, b) => v.add(b.vel.clone().sub(e.flight.velocity).normalize()), new Vector3()).normalize();
  const toPlayer = sim.player.flight.position.clone().sub(e.flight.position).normalize();
  assert.ok(mean.angleTo(toPlayer) < 0.02, `${mean.angleTo(toPlayer)} off the player (who sits still)`);
  for (const b of bolts) assert.ok(b.pos.distanceTo(e.flight.position) < 6, 'from its middle');
  sim.step(DT, controls(sim));
});

test('a spitter that reads the player\'s turn spits along it: where they will be on their circle as the fan gets there', (t) => {
  ROLE_STATS.gunboat.spew = SPEC;
  t.after(() => { delete ROLE_STATS.gunboat.spew; });
  const sim = arena();
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -300));
  e.flight.velocity.set(0, 0, 0);
  const p = sim.player.flight;
  p.velocity.set(60, 0, 0);
  e.ai.turn = new Vector3(0, 60, 0); // pulling hard up off their flight
  sim.act(e, 'spew');
  const mean = enemyBolts(sim).reduce((v, b) => v.add(b.vel.clone().normalize()), new Vector3()).normalize();
  const straight = new Vector3(), curved = new Vector3();
  leadTarget(e.flight.position, p.position, p.velocity, SPEC.speed, straight);
  leadCurve(e.flight.position, p.position, p.velocity, e.ai.turn, SPEC.speed, curved);
  curved.sub(e.flight.position).normalize();
  const apart = curved.angleTo(straight.sub(e.flight.position).normalize());
  assert.ok(apart > 0.02, `the two leads part (${apart})`);
  assert.ok(mean.angleTo(curved) < apart / 5, `on the lead along their turn (${mean.angleTo(curved)} off it)`);
});
