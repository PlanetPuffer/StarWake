// The Storm Fort in the game (docs/superpowers/specs/2026-12-25-storm-fort-design.md): what a run knows of it, its parts, how
// it holds its ground, and how it falls. Its hull: stormforthull.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FALLS, piecePose } from '../src/sim/breakup.js';
import { BOSS_DRAW, bossPool } from '../src/sim/run.js';
import { TURN } from '../src/sim/stormfortfight.js';
import { bossStats, isGuarded } from '../src/sim/stages.js';
import { debugCommand } from '../src/input/debugkeys.js';
import { ENCOUNTER_IDS } from '../src/sim/encounters.js';
import { encounterName } from '../src/sim/encounterfacts.js';
import { BOSS_NAMES } from '../src/ui/messages.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const kindOf = (boss, role) => boss.parts.filter((p) => p.role === role);

/** A Storm Fort alone in open space, `off` ahead of you. */
function met({ off = 420, loadout = {}, seed = 3 } = {}) {
  const sim = openSpace(arena(loadout, {}, seed)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -off), 'stormfort'));
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss };
}
/** You held where you are for `seconds`. */
const held = (sim, seconds, at = sim.player.flight.position.clone()) => run(sim, seconds, () => { sim.player.flight.position.copy(at); sim.player.flight.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); });

test('no run draws it yet, and the guide does not list it', () => {
  assert.equal(BOSS_DRAW.stormfort, 0);
  assert.ok(!bossPool(3).includes('stormfort') && bossPool(4).includes('stormfort'), 'known from the sector it will join from');
  assert.ok(!ENCOUNTER_IDS.includes('stormfort'));
});

test('the debug key brings it in, with its name, six great coils that guard it and six spear guns', () => {
  assert.deepEqual(debugCommand({ code: 'KeyT', shiftKey: false }, 'playing', true), ['boss', 'stormfort']);
  assert.equal(BOSS_NAMES.stormfort, 'STORM FORT');
  const { boss } = met();
  assert.deepEqual([bossStats('stormfort', 1).hull, bossStats('stormfort', 1).shield], [1700, 0]);
  assert.deepEqual(['stormcoil', 'speargun'].map((role) => kindOf(boss, role).length), [6, 6]);
  for (const [role, name] of [['stormfort', 'Storm Fort'], ['stormcoil', 'Storm coil'], ['speargun', 'Spear gun']]) assert.equal(encounterName(role), name);
  assert.equal(isGuarded(boss), true);
  for (const p of kindOf(boss, 'speargun')) p.alive = false;
  assert.equal(isGuarded(boss), true, 'its guns guard nothing');
  for (const p of kindOf(boss, 'stormcoil')) p.alive = false;
  assert.equal(isGuarded(boss), false);
});

test('it holds its ground, turning on its upright axis; far off, it drifts after you, level', () => {
  const { sim, boss } = met(), at = boss.flight.position.clone(), front = () => new Vector3(0, 0, -1).applyQuaternion(boss.flight.quaternion), was = front();
  held(sim, 10);
  assert.ok(boss.flight.position.distanceTo(at) < 4, `${boss.flight.position.distanceTo(at)} from where it was`);
  assert.ok(Math.abs(was.angleTo(front()) - 10 * TURN) < 0.03, `${was.angleTo(front())} round in 10 s`);
  assert.ok(Math.abs(front().y) < 1e-3, 'upright');
  const far = new Vector3(0, 300, 500);
  held(sim, 12, far);
  const off = boss.flight.position.clone().sub(at);
  assert.ok(off.z > 60 && Math.abs(off.y) < 2, `it came ${off.z.toFixed(0)} your way, ${off.y.toFixed(1)} up`);
});

test('a ship can cross it, in by one gate and out by another, and never touch its hull', () => {
  const { sim, boss } = met(), gate = (k, r) => { const a = (k + 0.5) * ((2 * Math.PI) / 3); return new Vector3(-Math.sin(a) * r, 0, -Math.cos(a) * r).applyQuaternion(boss.flight.quaternion).add(boss.flight.position); };
  const lane = (k, y) => { const a = (k * Math.PI) / 12, p = new Vector3(-Math.sin(a) * 114, y, -Math.cos(a) * 114); return p.applyQuaternion(boss.flight.quaternion).add(boss.flight.position); };
  const { hull, shield } = sim.player.dmg;
  for (const stop of [() => gate(0, 260), () => gate(0, 150), ...Array.from({ length: 9 }, (_, i) => () => lane(4 + i, i > 1 && i < 7 ? 26 : 0)), () => gate(1, 260)]) {
    const from = sim.player.flight.position.clone();
    for (let i = 1; i <= 30; i++) { sim.player.flight.position.lerpVectors(from, stop(), i / 30); sim.player.flight.velocity.set(0, 0, 0); if (from.distanceTo(stop()) < 200) sim.step(DT, controls(sim)); }
  }
  assert.deepEqual([sim.player.dmg.hull, sim.player.dmg.shield], [hull, shield]);
});

test('downed, it holds together for FALLS seconds, its blasts walking round its ring, then its thirds part from its keep each its own way', () => {
  const { sim, boss } = met({ off: 700 }), blasts = [];
  Object.assign(boss, { phase: 3 });
  for (const p of boss.parts) p.alive = false;
  boss.dmg.hull = 1;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 150, 0)), vel: new Vector3(0, -500, 0), damage: 50, owner: 'player', life: 1, radius: 0.6 });
  for (const e of run(sim, FALLS + 0.6, () => controls(sim, { throttle: -1 }))) if (e.type === 'explode' && e.id === -1) blasts.push(e.pos.clone().sub(boss.flight.position).applyQuaternion(boss.flight.quaternion.clone().invert()));
  assert.equal(boss.alive, false);
  const pieces = sim.wreckHulks.filter((h) => h.piece), { fall } = pieces[0].piece;
  assert.deepEqual([0, 1, 2, 3].map((n) => pieces.filter((h) => h.piece.n === n).length), [3, 3, 3, 3]);
  assert.equal(blasts.length, 11, 'seven as it holds together, four as it parts');
  assert.ok(new Set(blasts.filter((p) => Math.hypot(p.x, p.z) > 150).map((p) => Math.floor((Math.atan2(p.x, p.z) + Math.PI) / (Math.PI / 3)))).size >= 5, 'all round the ring');
  const at = (n, time) => { const p = new Vector3(); piecePose(fall, n, time, p, new Quaternion()); return p; };
  for (let n = 0; n < 3; n++) {
    const from = at(n, fall.time + FALLS), to = at(n, fall.time + 12), out = from.clone().sub(at(3, fall.time + FALLS)).setY(0).normalize();
    assert.ok(to.clone().sub(from).dot(out) > 40, `third ${n} goes out: ${to.clone().sub(from).dot(out).toFixed(0)}`);
  }
});
