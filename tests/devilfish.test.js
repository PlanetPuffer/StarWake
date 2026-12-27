// The Devilfish: its size, its parts where its body has them, its wheel round you, and what a save of the Leviathan's becomes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { arriving } from '../src/sim/hyperspace.js';
import { mergeProgress, ownsShip, startingProgress } from '../src/sim/progress.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { isGuarded } from '../src/sim/stages.js';
import { RAY_TEARS } from '../src/sim/devilfishfight.js';
import { HIT } from '../src/gen/warships/devilfish.js';
import { EYE, UNIT, placeOf } from '../src/gen/warships/devilfishrig.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const PARTS = ['rayhorn', 'rayhorn', 'raywing', 'raywing', 'raytail'];

/** An open arena with the Devilfish there, the player unhurt by anything. */
function sea({ seed = 5, at = new Vector3(0, 0, -500) } = {}) {
  const sim = arena({}, {}, seed);
  openSpace(sim);
  const boss = landed(sim.spawnBoss(at, 'devilfish'));
  sim.player.dmg.invincible = true;
  return { sim, boss };
}
const partOf = (boss, joint) => boss.parts.find((p) => p.mount.joint === joint);

test('it comes whole: two horns, two outer wings and a tail that can be shot off it, none of them a guard of its hull', () => {
  const { boss } = sea();
  assert.deepEqual(boss.parts.map((p) => p.role).sort(), [...PARTS].sort());
  assert.deepEqual(boss.parts.map((p) => p.mount.joint).sort(), ['horn left', 'horn right', 'tail', 'wing left', 'wing right']);
  assert.equal(isGuarded(boss), false);
  assert.equal(BOSS_PHASES.devilfish.length, 3);
});

test('its parts are where its body has them, however it bends: what is seen is what is hit', () => {
  const { sim, boss } = sea(), at = new Vector3(), q = new Quaternion();
  const { want } = boss.ai;
  for (const asked of [{}, { cock: 1, sway: 0 }, { open: 1, lift: 1 }, { bend: -1, sweep: 0.6, sway: 1 }]) {
    Object.assign(want, asked);
    Object.assign(boss.ai.body, asked);
    for (let k = 0; k < 5; k++) sim.step(DT, controls(sim));
    for (const [joint, on, p, far] of [['wing right', 'mid right', HIT.raywing.middle, 0.1], ['tail', 'head', EYE, 1], ['horn left', 'fore left', [-2.75, 0.05, -17], 6]]) {
      const part = partOf(boss, joint);
      placeOf(on, new Vector3(...p), boss.ai.body, at).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
      const box = joint === 'wing right' ? [0, 0, 0] : joint === 'tail' ? [0, 0, (EYE[2] - HIT.raytail.middle[2]) * UNIT] : [(-2.75 + HIT.rayhorn.middle[0]) * UNIT, 0, (-17 - HIT.rayhorn.middle[2]) * UNIT];
      const hit = new Vector3(...box).applyQuaternion(q.copy(part.flight.quaternion)).add(part.flight.position);
      assert.ok(hit.distanceTo(at) < far, `${joint} with ${JSON.stringify(asked)}: ${hit.distanceTo(at).toFixed(1)} from where it is drawn`);
    }
  }
});

test('it wheels round you and never stops: over you, then under you, and ahead of you most of the time', () => {
  const { sim, boss } = sea(), { player } = sim, up = new Vector3(), way = new Vector3();
  let slowest = Infinity, over = 0, under = 0, ahead = 0, near = Infinity, turned = 0, last = null;
  for (let i = 0; i < 60 / DT; i++) {
    way.copy(boss.flight.position).sub(player.flight.position);
    boss.ai.rest = Infinity; // its wheel alone: some of its attacks begin from farther out
    boss.ai.last = ['lance'];
    sim.step(DT, controls(sim, { aimDir: way.clone().normalize(), throttle: 0.4 }));
    slowest = Math.min(slowest, boss.flight.velocity.length());
    if (last) turned = Math.max(turned, last.angleTo(boss.flight.velocity));
    last = boss.flight.velocity.clone();
    up.copy(boss.flight.position).sub(player.flight.position);
    const d = up.length();
    near = Math.min(near, d);
    if (d < 260 && up.y > 40) over++;
    if (d < 260 && up.y < -40) under++;
    if (d < 700) ahead++;
  }
  assert.ok(slowest >= 85, `never under 85: ${slowest.toFixed(0)}`);
  assert.ok(turned < 0.06, `no jerk in its way: ${turned.toFixed(3)} rad in a step`);
  assert.ok(over > 60 && under > 60, `over ${(over * DT).toFixed(1)} s, under ${(under * DT).toFixed(1)} s`);
  assert.ok(ahead > 0.95 * 60 / DT, `it stays about you: ${((100 * ahead * DT) / 60).toFixed(0)}% within 700`);
  assert.ok(near > 25, `and does not fly through you: ${near.toFixed(0)}`);
});

test('with a wing gone it turns wide, and flies on with every part of it lost, each taking its share of the hull', () => {
  const { sim, boss } = sea(), full = boss.dmg.hullMax;
  sim.step(DT, controls(sim)); // its parts are laid along its body
  let left = boss.dmg.hull;
  for (const part of boss.parts) {
    part.dmg.hull = 0.001;
    const at = part.hull.solids.at(-1).center.clone().applyQuaternion(part.flight.quaternion).add(part.flight.position), from = new Vector3(0, 60, 0).applyQuaternion(boss.flight.quaternion).add(at);
    sim.projectiles.spawn({ pos: from, vel: at.clone().sub(from).normalize().multiplyScalar(3000).add(boss.flight.velocity), damage: 1, owner: 'player', life: 0.2, radius: 0.6 });
    for (let k = 0; k < 4; k++) sim.step(DT, controls(sim));
    assert.equal(part.alive, false, part.mount.joint);
    assert.ok(Math.abs(left - boss.dmg.hull - RAY_TEARS * full) < 0.02 * full, `${part.mount.joint} took ${(left - boss.dmg.hull).toFixed(0)}`);
    left = boss.dmg.hull;
  }
  assert.ok(Object.values(boss.ai.lost).every(Boolean));
  for (let i = 0; i < 20 / DT; i++) sim.step(DT, controls(sim));
  assert.ok(boss.flight.velocity.length() > 80 && boss.flight.position.distanceTo(sim.player.flight.position) < 900);
});

test("a save of the Leviathan's goes on under the Devilfish: its kills, by side as well, and the ship it opened", () => {
  const p = mergeProgress({ ...startingProgress(1), defeated: { leviathan: 3, carrier: 1 }, sideDefeats: { bloom: { leviathan: 2 } } }, 1);
  assert.deepEqual(p.defeated, { carrier: 1, devilfish: 3 });
  assert.equal(p.sideDefeats.bloom?.leviathan, undefined);
  assert.equal(mergeProgress({ defeated: { leviathan: 3, devilfish: 2 } }, 1).defeated.devilfish, 5, 'added to what it has');
  assert.equal(mergeProgress(p, 1).defeated.devilfish, 3, 'and once only');
  const owned = mergeProgress({ ...startingProgress(1), defeated: { leviathan: 1 }, fleet: { mattock: {} } }, 1);
  assert.equal(ownsShip(owned, 'mattock'), Boolean(owned.fleet.mattock));
});

test('it comes in straight, the way it jumped in, whichever way that is', () => {
  for (const at of [[700, 0, 0], [-700, 0, 0], [0, 0, 700], [0, 0, -700]]) {
    const sim = openSpace(arena({}, {}, 5)), boss = sim.spawnBoss(new Vector3(...at).add(sim.player.flight.position), 'devilfish'), was = forwardOf(boss.flight.quaternion, new Vector3());
    assert.ok(arriving(boss));
    while (arriving(boss)) sim.step(DT, controls(sim));
    assert.ok(forwardOf(boss.flight.quaternion, new Vector3()).angleTo(was) < 0.06, `from ${at}`);
  }
});
