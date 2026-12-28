// Shared helpers for sim tests (not a test file itself: npm test runs tests/*.test.js).
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { BOSS_PHASES, hullOf } from '../src/sim/boss.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { STRUCTURES } from '../src/gen/sites.js';

export const DT = 1 / 60;

/**
 * A quiet, invincible belt sim (no sector, so nothing spawns; rocks moved far away) armed with `loadout` (merged, so
 * partial is fine). Its raiders are the rogues', who build every role as its stats say (no side's lean: see sides.js).
 */
export function arena(loadout = {}, tuning = {}, seed = 5, options = {}) {
  const sim = createSim({ seed, environment: 'belt', tuning: { ...TUNING_DEFAULTS, ...tuning }, loadout: mergeLoadout(loadout), raiders: 'rogue', ...options });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

/**
 * `sim` with its big bodies gone from its list (no planet, moon or star to pull, block or steer by; a star's heat, far
 * off, still burns), as arena() moves its rocks away: open space for a capital placed by hand, which steers off a body
 * near it (see capital.js stepCapital).
 */
export function openSpace(sim) {
  sim.bodies.length = 0;
  return sim;
}

/** Controls that hold the player's heading, plus overrides. */
export function controls(sim, extra = {}) {
  const p = sim.player.flight;
  return {
    aimDir: forwardOf(p.quaternion, new Vector3()), aimUp: upOf(p.quaternion, new Vector3()),
    throttle: 0, boost: false, fire: false, secondary: false, select: null, ...extra,
  };
}

/** Break `rock` with one overwhelming player shot from straight above; returns the step's events. */
export function breakRock(sim, rock) {
  const from = rock.pos.clone().add(new Vector3(0, rock.radius + 5, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  return sim.drainEvents();
}

/** Step `seconds`, with controls from `make(stepIndex)`; returns every event. */
export function run(sim, seconds, make) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make(i));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Put ship `e` `ahead` units in front of the player (and `side` to its right), at rest. Call it every step to keep it there. */
export function placeAhead(sim, e, ahead, side = 0) {
  const p = sim.player.flight;
  e.flight.position.copy(forwardOf(p.quaternion, new Vector3()).multiplyScalar(ahead).add(p.position))
    .addScaledVector(rightOf(p.quaternion, new Vector3()), side);
  e.flight.velocity.set(0, 0, 0);
  return e;
}

/** A dart `ahead` units in front of the player (and `side` to its right), stunned, with no shield and a deep hull. */
export function dartAhead(sim, ahead, side = 0) {
  const p = sim.player.flight;
  const pos = forwardOf(p.quaternion, new Vector3()).multiplyScalar(ahead).add(p.position)
    .addScaledVector(rightOf(p.quaternion, new Vector3()), side);
  const e = placeAhead(sim, sim.spawnEnemy('dart', pos), ahead, side);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1000;
  e.stun = 100;
  return e;
}

// ---- Surfaces: a sector-`n` run's sim over `biome`, its structures and shots at them ----

/** A sector-`n` run's sim on a `biome` surface, its boss the carrier (none flies over a surface). */
export const inRun = (biome, n, seed = 1, { environment = 'belt', loadout, ship } = {}) => createSim({
  seed, environment, surface: { biome }, sector: { number: n, boss: 'carrier', hull: null, score: 0, slot: 0 }, ...(loadout ? { loadout: mergeLoadout(loadout) } : {}),
  ...(ship ? { ship } : {}),
});
export const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Structures of `kind` standing in `sim` out from under every dome (where a shot at one would stop at the dome). */
export const openStructures = (sim, kind) => sim.structures.filter((s) => s.kind === kind && sim.domes.every((d) => Math.hypot(s.x - d.center.x, s.z - d.center.z) > d.radius + 20));
/** A rocky run at sector 6 (seed 1 on) standing `kinds` (`count` of each) out from under its domes. */
export function openRun(kinds, count = 1, opts) {
  for (let seed = 1; ; seed++) {
    const sim = inRun('rocky', 6, seed, opts);
    if (kinds.every((k) => openStructures(sim, k).length >= count)) return sim;
  }
}
export const topOf = (s) => new Vector3(s.x, s.y + STRUCTURES[s.kind].height, s.z);

/** Step the sim `steps` times with the player held still at `hold` (if given); every event. */
export function settle(sim, steps, hold = null) {
  const events = [];
  for (let i = 0; i < steps; i++) {
    if (hold) { sim.player.flight.position.copy(hold); sim.player.flight.velocity.set(0, 0, 0); }
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A bolt from `from` straight at `to` (and a little past it), then the steps it takes to get there; the events. */
export function shoot(sim, from, to, { damage = 1, owner = 'player', hold = null, damageKind = null } = {}) {
  const speed = 600, life = from.distanceTo(to) / speed + 0.1;
  sim.projectiles.spawn({ pos: from, vel: to.clone().sub(from).normalize().multiplyScalar(speed), damage, owner, life, radius: 0.6, damageKind });
  return settle(sim, Math.ceil(life / DT) + 1, hold);
}
export const high = (sim) => sim.startPoint.clone().add(new Vector3(0, 300, 0)); // where a held player is out of everything's way

/** Destroy the player with an enemy bolt, holding `extra` controls; returns the events. */
export function killPlayer(sim, extra = {}) {
  const invincible = sim.invincible;
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 1;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, DT * 3, () => controls(sim, extra));
  sim.invincible = invincible;
  assert.ok(ev.some((e) => e.type === 'playerDestroyed'));
  return ev;
}

/**
 * `ships` (a ship, a list of them or null, as a spawn or a call returns them) with their hyperspace arrival over, as
 * if it had run (see hyperspace.js), a boss's parts with it: for tests of what they do once here.
 */
export function landed(ships) {
  for (const s of [ships].flat()) {
    if (!s) continue;
    s.arrival = 0;
    for (const p of s.parts ?? []) p.arrival = 0;
  }
  return ships;
}

/** Hold `boss` in `phase` as its mark would leave it: what guarded the stages before gone (see boss.js BOSS_FORMS). */
export function inPhase(boss, phase) {
  boss.phase = phase;
  for (const p of boss.parts) if (p.mount.stage && p.mount.stage < phase) p.alive = false;
  if (boss.plan.bared && phase === BOSS_PHASES[boss.role].length) boss.hull = hullOf({ boxes: boss.plan.bared });
}

/** What `boss` keeps shut away stands open, if it has any: launch doors (an Arsenal's: shut, they are hull; see launchdoors.js), a Ghost's veil masts (see boss.js isShut). Returns the boss. */
export function openDoors(boss) {
  for (const f of boss.ai.doors?.frames ?? []) f.age = 0;
  if (boss.role === 'ghost') boss.ai.up = 1e9;
  if (boss.role === 'organ') boss.ai.bay.open = 1;
  return boss;
}

/** A Carrier come to its last stage and held still, its bridge bare: a part that never breaks and passes what it takes to the hull. `struck(damage)`: that much hull and shield a kinetic missile's worth on the bridge costs it. */
export function bareBridge(sim) {
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'carrier')), bridge = boss.parts.find((p) => p.role === 'bridge');
  for (const p of boss.parts) if (p !== bridge) p.alive = false;
  boss.dmg.hull = 0.25 * boss.dmg.hullMax;
  boss.stun = 1e6;
  sim.updateBossPhase();
  sim.step(DT, controls(sim));
  const at = new Vector3().addScaledVector(bridge.hull ? bridge.hull.min.clone().add(bridge.hull.max).multiplyScalar(0.5) : new Vector3(), 1).applyQuaternion(bridge.flight.quaternion).add(bridge.flight.position);
  return { boss, bridge, at, up: bridge.mount.up };
}
