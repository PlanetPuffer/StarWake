// The Arsenal in the game (the Arsenal design, §13 PR 3): in no run yet; met, it has its parts, its shut doors are hull,
// it fights with its turrets, and it dies in two. Its doors' own rules: launchdoors.test.js; its course: bosscourse.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { targetable } from '../src/sim/ai.js';
import { isShut, shipHit } from '../src/sim/boss.js';
import { FALLS, piecePose } from '../src/sim/breakup.js';
import { ON_AIM, barrel, gunPoint, pivotPoint, turnPivot } from '../src/sim/pivots.js';
import { GRAZE } from '../src/sim/ai.js';
import { BOSS_DRAW, bossPool, drawBoss } from '../src/sim/run.js';
import { bossStats, isGuarded } from '../src/sim/stages.js';
import { closedWord } from '../src/ui/hud.js';
import { BOSS_NAMES } from '../src/ui/messages.js';
import { debugCommand } from '../src/input/debugkeys.js';
import { ENCOUNTER_IDS } from '../src/sim/encounters.js';
import { encounterName } from '../src/sim/encounterfacts.js';
import { createRng } from '../src/core/rng.js';
import { DT, arena, controls, landed, openDoors, openSpace, run } from './simkit.js';

const FORWARD = new Vector3(0, 0, -1);
const ofType = (events, type) => events.filter((e) => e.type === type);
const kindOf = (boss, role) => boss.parts.filter((p) => p.role === role);

/** An Arsenal alone in open space, `asleep` with all its parts or not. */
function met({ asleep = true, at = new Vector3(0, 0, -300) } = {}) {
  const sim = openSpace(arena({}, {}, 3));
  const boss = landed(sim.spawnBoss(at, 'arsenal'));
  if (asleep) for (const e of sim.enemies) e.stun = 1000;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss };
}

/** One shot of the player's, `damage`, landing on `ship` where it is, from out along `up`. */
function hit(sim, ship, damage, up = ship.mount?.up ?? new Vector3(0, 1, 0)) {
  sim.projectiles.spawn({ pos: ship.flight.position.clone().addScaledVector(up, 40), vel: up.clone().multiplyScalar(-500), damage, owner: 'player', life: 1, radius: 0.6 });
  return run(sim, 0.2, () => controls(sim));
}

test('no run meets it: known from sector 3 and drawn never, whatever the sector', () => {
  assert.equal(BOSS_DRAW.arsenal, 0);
  assert.ok(!bossPool(2).includes('arsenal') && bossPool(3).includes('arsenal'));
  const rng = createRng(3);
  for (const s of [3, 4, 8, 12]) for (let i = 0; i < 5000; i++) assert.notEqual(drawBoss(rng, bossPool(s)), 'arsenal');
  assert.ok(!ENCOUNTER_IDS.includes('arsenal'), 'nor is it in the encounters guide, which counts what can be met');
});

test('the debug key brings it in, with its name and its parts', () => {
  assert.deepEqual(debugCommand({ code: 'KeyM', shiftKey: false }, 'playing', true), ['boss', 'arsenal']);
  assert.equal(BOSS_NAMES.arsenal, 'ARSENAL');
  const { boss } = met(), { hull, shield } = bossStats('arsenal', 1);
  assert.deepEqual([hull, shield], [1600, 150]);
  assert.deepEqual(['frame', 'hatch', 'rockets', 'turret'].map((role) => kindOf(boss, role).length), [6, 2, 2, 5]);
  for (const [role, name] of [['arsenal', 'Arsenal'], ['frame', 'Launch doors'], ['hatch', 'Torpedo hatch'], ['rockets', 'Rocket box']]) assert.equal(encounterName(role), name);
});

test('a shut frame is hull: it takes nothing, the shot on it lands on the armoured hull, and it cannot be picked', () => {
  const { sim, boss } = met(), [frame] = kindOf(boss, 'frame');
  boss.dmg.shield = 0;
  assert.ok(kindOf(boss, 'frame').every((f) => isShut(f) && !targetable(f)));
  const { hull } = boss.dmg;
  hit(sim, frame, 20);
  assert.equal(frame.dmg.hull, frame.dmg.hullMax);
  assert.ok(hull - boss.dmg.hull > 0 && hull - boss.dmg.hull < 20, `${hull - boss.dmg.hull}: through its armour`);
  const f = sim.player.flight, out = frame.mount.up.clone();
  const point = () => run(sim, 1, () => {
    f.position.copy(frame.flight.position).addScaledVector(out, 150);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, out.clone().negate());
    return controls(sim);
  });
  point();
  assert.notEqual(sim.player.target, frame);
  assert.equal(closedWord(sim.player.why, sim.player.closed), 'SHUT');
  openDoors(boss);
  point();
  assert.equal(sim.player.target, frame, 'open, it is picked');
});

test('an open frame is hurt, and its hull is armoured till the last frame is gone; its other parts guard nothing', () => {
  const { sim, boss } = met();
  openDoors(boss);
  for (const p of boss.parts.filter((q) => q.role !== 'frame')) p.alive = false;
  for (const frame of kindOf(boss, 'frame')) {
    assert.equal(isGuarded(boss), true);
    hit(sim, frame, 20);
    assert.ok(frame.dmg.hull < frame.dmg.hullMax, 'open, it takes what hits it');
    frame.dmg.hull = 1;
    hit(sim, frame, 20);
    assert.equal(frame.alive, false);
  }
  assert.equal(isGuarded(boss), false);
});

test('no direction is out of every gun\'s reach, and none of them fires through its own hull', () => {
  const { boss } = met(), guns = kindOf(boss, 'turret'), way = new Vector3(), at = new Vector3(), want = new Vector3();
  /** Whether gun `g` can fire on `at`: in its cone, a barrel on it, and the line clear of its own hull. */
  const bears = (g) => {
    way.copy(at).sub(g.flight.position);
    if (way.dot(g.mount.up) <= g.mount.cone * way.length()) return false;
    want.copy(at).sub(pivotPoint(g, 0, new Vector3())).normalize();
    turnPivot(g, 0, want, 100);
    if (barrel(g, 0, way).angleTo(want) > ON_AIM) return false;
    return g.plan.guns.some((_, k) => { const from = gunPoint(g, k, new Vector3()); return shipHit(boss, from, barrel(g, 0, new Vector3()).multiplyScalar(2 * boss.radius).add(from), GRAZE, 1) === null; });
  };
  const out = [];
  for (const off of [200, 250, 380, 450]) for (let up = -90; up <= 90; up += 7.5) for (let round = 0; round < 360; round += Math.abs(up) === 90 ? 360 : 7.5) {
    const e = (up * Math.PI) / 180, a = (round * Math.PI) / 180;
    at.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(off).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
    if (!guns.some(bears)) out.push(`${off} off, ${round} round from the bow, ${up} up`);
  }
  assert.deepEqual(out, []);
});

test('wherever you are a turret fires on you, and never through its own hull', () => {
  const { sim, boss } = met({ asleep: false }), at = new Vector3(), still = boss.flight.position.clone(), way = new Quaternion();
  sim.invincible = true;
  for (const off of [250, 380]) for (const up of [-120, -15, 0, 15, 120]) for (let k = 0; k < 12; k++) {
    at.set(Math.sin((k * Math.PI) / 6) * off, up, -Math.cos((k * Math.PI) / 6) * off).add(still);
    let shots = 0;
    for (let t = 0; t < 2.5; t += DT) {
      boss.flight.position.copy(still);
      boss.flight.velocity.set(0, 0, 0);
      boss.flight.quaternion.copy(way);
      sim.player.flight.position.copy(at);
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { throttle: -1 }));
      for (const e of ofType(sim.drainEvents(), 'shot')) {
        const gun = boss.parts.find((p) => p.id === e.id);
        if (!gun) continue;
        shots++;
        const away = barrel(gun, 0, new Vector3()).multiplyScalar(off).add(e.pos);
        assert.equal(shipHit(boss, e.pos, away, 0, 1), null, `${off} off, ${30 * k}° round, ${up} up: a shot through its hull`);
      }
    }
    assert.ok(shots > 1, `${off} off, ${30 * k}° round from the bow, ${up} up: ${shots} shots`);
  }
});

test('it is never quiet for long: its turrets fire at you, over it or level with it', () => {
  for (const up of [60, 0]) {
    const { sim, boss } = met({ asleep: false, at: new Vector3(0, up, -420) });
    let last = 0, longest = 0, shots = 0;
    sim.invincible = true;
    for (let t = 0; t < 60; t += DT) {
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { throttle: -1 }));
      const fired = ofType(sim.drainEvents(), 'shot').filter((e) => boss.parts.some((p) => p.id === e.id)).length;
      if (!fired) continue;
      shots += fired;
      longest = Math.max(longest, t - last);
      last = t;
    }
    assert.ok(shots > 40 && last > 50 && longest < 8, `${up} up: ${shots} shots, ${longest.toFixed(1)} s the longest without one`);
  }
});

test('downed, it holds together for FALLS seconds, then breaks in two, and the halves drift apart as solid as they look', () => {
  const { sim, boss } = met({ at: new Vector3(0, 0, -500) });
  boss.phase = 3;
  boss.dmg.shieldMax = boss.dmg.shield = 0;
  boss.dmg.hull = 1;
  hit(sim, boss, 50, new Vector3(0, -1, 0)); // into its belly: a hatch lies in its deck
  assert.equal(boss.alive, false);
  const pieces = sim.wreckHulks.filter((h) => h.piece), { fall } = pieces[0].piece;
  assert.equal(new Set(pieces.map((h) => h.piece.n)).size, 2);
  const at = (time) => [0, 1].map((n) => { const p = new Vector3(); piecePose(fall, n, time, p, new Quaternion()); return p; });
  const gap = (time) => { const [a, b] = at(time); return a.distanceTo(b); };
  assert.ok(Math.abs(gap(fall.time + FALLS) - gap(fall.time)) < 1e-6);
  assert.ok(gap(fall.time + 12) > gap(fall.time) + 80, `${gap(fall.time + 12) - gap(fall.time)}: each as fast as the ends of a ship in three`);
});
