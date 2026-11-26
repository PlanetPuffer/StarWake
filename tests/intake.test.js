// The intake (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts): a gravity well (see
// wells.js) with a cone, a drag on rocks and hulks, and a bite. Pure first, then carried by a host that isn't the
// Ironmaw: a gunboat given one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { createWell, placeWell, wellDrag, wellPull } from '../src/sim/wells.js';
import { DT, arena, controls } from './simkit.js';

const INTAKE = Object.freeze({ strength: 20, core: 50, reach: 300, swirl: 0, bend: 0, at: [0, 0, -5], pulse: null, cone: Math.PI / 4, drift: 30, bite: 15 });
const carrier = (q = new Quaternion()) => ({ flight: { position: new Vector3(), quaternion: q } });
const placed = (spec, plan = null, at = carrier()) => {
  const w = createWell(spec, plan);
  placeWell(w, at);
  return w;
};

test('an intake pulls only within its cone off its carrier\'s nose', () => {
  const w = placed(INTAKE), out = new Vector3();
  assert.ok(wellPull(w, new Vector3(0, 0, -100), out).z > 0, 'ahead: pulled back in');
  assert.ok(wellPull(w, new Vector3(60, 0, -100), out).length() > 0, 'inside the cone');
  assert.equal(wellPull(w, new Vector3(120, 0, -100), out).length(), 0, 'outside it');
  assert.equal(wellPull(w, new Vector3(0, 0, 100), out).length(), 0, 'behind');
  const turned = placed(INTAKE, null, carrier(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)));
  assert.ok(wellPull(turned, new Vector3(-100, 0, 0), out).length() > 0, 'its cone turns with its carrier');
  assert.equal(wellPull(turned, new Vector3(0, 0, -100), out).length(), 0);
});

test('an intake drags at its drift, as its pull falls off; a well without a drift drags nothing', () => {
  const w = placed(INTAKE);
  assert.ok(Math.abs(wellDrag(w, new Vector3(0, 0, -40)) - INTAKE.drift) < 1e-9, 'in its core');
  assert.ok(Math.abs(wellDrag(w, new Vector3(0, 0, -180)) - INTAKE.drift * 0.5) < 1e-9, 'half way out');
  assert.equal(wellDrag(w, new Vector3(0, 0, 100)), 0);
  assert.equal(wellDrag(placed({ ...INTAKE, drift: undefined }), new Vector3(0, 0, -40)), 0);
});

test('a well\'s centre can be a point of its carrier\'s plan, by name', () => {
  const w = placed({ ...INTAKE, at: 'maw' }, { maw: [0, 0, -30] });
  assert.ok(w.center.distanceTo(new Vector3(0, 0, -30)) < 1e-9);
});

/** A gunboat 200 ahead carrying INTAKE, nose to the player, held still. */
function host(t) {
  ROLE_STATS.gunboat.well = INTAKE;
  t.after(() => { delete ROLE_STATS.gunboat.well; });
  const sim = arena();
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -200));
  e.stun = 1e6;
  return { sim, e };
}

test('carried, an intake pulls the player in front of it, and not one beside it', (t) => {
  const { sim, e } = host(t);
  const p = sim.player;
  const pulled = (at) => {
    p.flight.position.copy(at);
    p.flight.velocity.set(0, 0, 0);
    e.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    return p.flight.velocity.clone();
  };
  assert.ok(pulled(new Vector3(0, 0, -50)).z < -0.67 - 0.1, 'in front: drawn in, past its own drift ahead');
  assert.ok(Math.abs(pulled(new Vector3(200, 0, -200)).x) < 1e-9, 'beside it: nothing draws it across');
});

test('it drags rocks and hulks in its cone toward its centre and chews them up at its bite, counting each', (t) => {
  const { sim, e } = host(t);
  const front = sim.player.flight.position.clone().sub(e.flight.position).normalize();
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.pos.copy(e.flight.position).addScaledVector(front, 120);
  const hulk = { pos: e.flight.position.clone().addScaledVector(front, 90).add(new Vector3(20, 0, 0)), vel: new Vector3(), radius: 6, base: 6, life: 100, hp: Infinity, hpMax: Infinity, alive: true };
  sim.wreckHulks.push(hulk);
  const behind = sim.asteroids.find((a) => a.alive && !a.satellite && a !== rock);
  behind.pos.copy(e.flight.position).addScaledVector(front, -120);
  const still = behind.pos.clone();
  let chews = 0;
  for (let i = 0; i < Math.round(12 / DT); i++) {
    e.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    chews += sim.drainEvents().filter((ev) => ev.type === 'chew' && ev.id === e.id).length;
  }
  assert.equal(rock.alive, false, 'the rock chewed up');
  assert.equal(hulk.alive, false, 'the hulk chewed up');
  assert.equal(chews, 2);
  assert.equal(e.ai.chewed, 2);
  assert.ok(behind.alive && behind.pos.distanceTo(still) < 1e-9, 'one behind it left be');
});

test('a swirling intake drags only by its pull toward its centre, not by its swirl', () => {
  const w = placed({ ...INTAKE, swirl: 1 });
  assert.ok(Math.abs(wellDrag(w, new Vector3(0, 0, -40)) - INTAKE.drift) < 1e-9, `${wellDrag(w, new Vector3(0, 0, -40))}`);
});
