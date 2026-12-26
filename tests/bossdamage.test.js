// A boss's own attacks grow past sector 6 (boss offence design, §5): its hull's and its parts', by one scale; not its
// fighters', an ordinary enemy's or a wingman's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES, bossPhase } from '../src/sim/boss.js';
import { BOSS_DRAW, bossGrowth, difficulty } from '../src/sim/run.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { DT, controls, inPhase, landed } from './simkit.js';

const BOSSES = Object.keys(BOSS_PHASES).filter((role) => BOSS_DRAW[role] > 0); // those a run meets
const GROWN = 1.8 / 1.3; // the cap over sector 6's scale
test('the growth is 0.04 a sector on the 1.3 of sector 6, to 1.8 at sector 19, and nothing up to sector 6', () => {
  const at = (s) => difficulty(s).damage * bossGrowth(s);
  for (let s = 1; s <= 6; s++) assert.equal(bossGrowth(s), 1, `sector ${s}`);
  for (const [s, want] of [[7, 1.34], [10, 1.46], [14, 1.62], [18, 1.78], [19, 1.8], [40, 1.8]]) assert.ok(Math.abs(at(s) - want) < 1e-9, `sector ${s}: ${at(s)}`);
});

/**
 * A `role` boss in `phase` at the difficulty of sector 8, on a curve at `curve` (so only its own growth differs between
 * two runs), its player circling `ring` out and never dying: every shot and piece of ordnance in the air, by who sent it
 * (`[boss?, damage]`), and each step's loss.
 */
function fight(role, phase, curve, ring, seconds = 40) {
  const sim = createSim({ seed: 3, environment: 'belt', bare: {}, loadout: mergeLoadout({}) });
  sim.difficulty = difficulty(8);
  sim.curve = 8; // one form of it in both, whose guns are the same (boss.js BOSS_FORMS)…
  sim.invincible = false;
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -ring), role));
  sim.curve = curve; // …and only its growth not
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e6;
  d.shield = d.shieldMax = 0; // every loss is the hit's whole damage
  const shots = new Map(), losses = [];
  const own = (id) => id === boss.id || boss.parts.some((p) => p.id === id);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    boss.dmg.hull = Math.min(boss.dmg.hull, boss.dmg.hullMax * BOSS_PHASES[role][phase - 1].at);
    inPhase(boss, phase);
    const p = sim.player.flight, off = p.position.clone().sub(boss.flight.position), r = off.length();
    off.divideScalar(r);
    const aimDir = new Vector3(0.3, 1, 0.2).cross(off).normalize().addScaledVector(off, (ring - r) / 100).normalize();
    for (const e of sim.enemies) if (e !== boss && e.mount?.host !== boss) e.alive = false; // every hit is the boss's own
    const before = d.hull;
    sim.step(DT, controls(sim, { aimDir, aimUp: upOf(p.quaternion, new Vector3()), throttle: 1 }));
    sim.drainEvents();
    if (before > d.hull) losses.push(before - d.hull);
    sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') shots.set(b, [own(b.source), b.damage]); });
    sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy' && o.damage > 0) shots.set(`${o.index}:${o.serial}`, [own(o.source), o.damage]); });
  }
  return { sim, boss, losses, shots: [...shots.values()] };
}

/** How far out it is circled, where not 220 and 320: farther round a wider hull. */
const RINGS = { carrier: [320, 420], dreadnought: [300, 340], stormfort: [300, 420], organ: [400, 520], prism: [420, 560] };

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

for (const role of BOSSES) {
  test(`a ${role}'s own attacks ${ROLE_STATS[role].grows === false ? 'do not grow' : 'grow'} past sector 6, in every phase, close and far`, () => {
    let lost = 0;
    for (const phase of [1, 2, 3]) {
      for (const ring of RINGS[role] ?? [220, 320]) { // clear of its hull, whose touch is no attack of its own
        const a = fight(role, phase, 6, ring), b = fight(role, phase, 19, ring);
        assert.equal(b.losses.length, a.losses.length, `phase ${phase} at ${ring}: the same hits`);
        a.losses.forEach((x, k) => {
          assert.ok(Math.abs(b.losses[k] / x - GROWN) < 1e-6, `phase ${phase} at ${ring}: ${x} then ${b.losses[k]}`);
        });
        lost += sum(a.losses);
        assert.equal(b.shots.length, a.shots.length, `phase ${phase} at ${ring}: the same shots`);
        a.shots.forEach(([own, x], k) => {
          const want = own ? x * GROWN : x;
          assert.ok(Math.abs(b.shots[k][1] - want) < 1e-6, `phase ${phase} at ${ring}: ${own ? 'its own' : "another's"} shot ${x} then ${b.shots[k][1]}`);
        });
      }
    }
    assert.ok(lost > 0);
  });
}

// The coil hurts by touch, which a pilot circling at range never meets.
for (const role of ['leviathan']) {
  test(`a ${role}'s touch grows too`, () => {
    const touch = (curve) => {
      const sim = createSim({ seed: 3, environment: 'belt', bare: {} });
      sim.difficulty = difficulty(8);
      sim.curve = curve;
      sim.invincible = false;
      const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), role));
      const part = boss.parts.find((p) => ROLE_STATS[p.role].contact);
      const d = sim.player.dmg;
      d.hull = d.hullMax = 1e6;
      d.shield = d.shieldMax = 0;
      sim.step(DT, controls(sim));
      sim.drainEvents();
      sim.player.flight.position.copy(part.flight.position);
      part.touched = -Infinity;
      for (const other of boss.parts) if (other !== part) other.stun = 1;
      const before = d.hull;
      sim.step(DT, controls(sim));
      const hit = sim.drainEvents().filter((e) => e.type === 'contact');
      assert.equal(hit.length, 1);
      return { lost: before - d.hull, want: ROLE_STATS[part.role].contact.damage };
    };
    const a = touch(6), b = touch(19);
    assert.ok(Math.abs(b.lost - a.lost - a.want * difficulty(8).damage * (GROWN - 1)) < 1e-6, `${a.lost} then ${b.lost}`);
  });
}

test('an ordinary enemy and its shots do not move', () => {
  const shot = (curve) => {
    const sim = createSim({ seed: 3, environment: 'belt', bare: {} });
    sim.difficulty = difficulty(12);
    sim.curve = curve;
    const at = sim.player.flight.position.clone().addScaledVector(forwardOf(sim.player.flight.quaternion, new Vector3()), 200);
    for (const role of ['strafer', 'gunboat', 'minelayer', 'frigate']) sim.spawnEnemy(role, at.clone().add(new Vector3(role.length * 8, 0, 0)));
    const out = new Map();
    for (let i = 0; i < 20 / DT; i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') out.set(b, b.damage); });
      sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy') out.set(`${o.index}:${o.serial}`, o.damage); });
    }
    return [...out.values()];
  };
  const low = shot(6);
  assert.ok(low.length > 0);
  assert.deepEqual(shot(19), low);
});
