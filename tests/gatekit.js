// Shared helpers for the Gate's tests (not a test file itself): one in open space, brought to any of its stages.
import { Vector3 } from 'three';
import { BOSS_PHASES, isShut, shipHit } from '../src/sim/boss.js';
import { changeOf } from '../src/sim/gatebody.js';
import { DT, arena, controls, landed, openSpace, shoot } from './simkit.js';

export const DEEP = 1e6;
/** The Gate in open space with you `off` from its middle, which holds still unless it `flies`, and you without a shield and never dying. */
export function gateFight({ seed = 5, off = new Vector3(0, 0, -2000), flies = false } = {}) {
  const sim = arena({}, {}, seed);
  openSpace(sim);
  sim.invincible = false;
  const boss = landed(sim.spawnBoss(sim.player.flight.position.clone().sub(off), 'greatgate'));
  Object.assign(sim.player.dmg, { hull: DEEP, hullMax: DEEP, shield: 0, shieldMax: 0, shieldRegen: 0 });
  if (!flies) still(boss);
  boss.ai.rest = Infinity; // it attacks nobody (its attacks: gateways.js)
  return { sim, boss };
}
/** It neither goes, turns nor rolls. */
export function still(boss) {
  boss.flight.velocity.set(0, 0, 0);
  boss.flight.quaternion.identity();
  boss.ai.wheels = boss.ai.spins = 0;
  boss.ai.fly.hold = { way: new Vector3(0, 0, -1), face: new Vector3(0, 0, -1), pace: 0, spin: 0 };
}
/** `part` of it shot off as it flies and rolls, by a shot from near by: a few steps at the most. */
export function shootOffInFlight(sim, boss, part) {
  for (let k = 0; k < 40 && part.alive; k++) {
    const way = new Vector3(Math.sin(k * 2.4), Math.cos(k * 1.7), Math.sin(k * 5.1)).normalize();
    part.dmg.hull = 0.01;
    sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(way, 40 + 4 * k), vel: way.multiplyScalar(-1200).add(boss.flight.velocity), damage: 2, owner: 'player', life: 0.5, radius: 20 });
    sim.step(DT, controls(sim));
  }
  if (part.alive) throw new Error(`${part.mount.joint} still stands`);
}
/** You, held at `p` in its frame. */
export function put(sim, boss, p) {
  sim.player.flight.position.copy(p).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
  sim.player.flight.velocity.set(0, 0, 0);
}
export const pass = (sim, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += DT) { each(t); sim.step(DT, controls(sim)); } };
/** Your shot of `damage` at it from `from` to `to`, both in its frame, flown out: how much of its hull it took. */
export function hit(sim, boss, from, to, damage = 10) {
  const was = boss.dmg.hull, at = (p) => p.clone().applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
  Object.assign(boss.dmg.staying, { heat: 0, spare: DEEP });
  boss.ai.hitAt = sim.time; // it mends nothing while it flies
  shoot(sim, at(from), at(to), { damage, hold: sim.player.flight.position.clone() });
  return was - boss.dmg.hull;
}
/** Its hull worn to stage `stage`'s mark, one stage after another, and each change gone through. */
export function bring(sim, boss, stage) {
  for (let s = boss.phase + 1; s <= stage; s++) {
    boss.dmg.hull = BOSS_PHASES.greatgate[s - 1].at * boss.dmg.hullMax + 1;
    hit(sim, boss, new Vector3(0, 0, -900), new Vector3(300, 250, 0), 60);
    pass(sim, changeOf(s - 1) + 0.1);
  }
}
/** Its part of `role`, on arc or petal `i`. */
export const partOn = (boss, role, i) => boss.parts.find((p) => p.role === role && p.mount.joint.endsWith(String(i)));
/** A line in its frame, [from, to], on which `part` is the first of it that a shot meets. */
export function lineTo(boss, part) {
  const o = boss.flight.position, mid = part.flight.position.clone().sub(o), ways = [];
  for (let a = 0; a < 26; a++) { const y = 1 - (2 * a + 1) / 26, r = Math.sqrt(1 - y * y), q = a * 2.4; ways.push(new Vector3(r * Math.cos(q), y, r * Math.sin(q))); }
  const first = (from, to) => [boss, ...(boss.ai.husk ? [boss.ai.husk] : []), ...boss.parts.filter((p) => p.alive && !isShut(p))].map((s) => [s, shipHit(s, from, to, 0.6, 1)]).filter(([, t]) => t !== null).sort((a, b) => a[1] - b[1])[0]?.[0];
  const aims = part.hull ? part.hull.solids.map((s) => s.center.clone().applyQuaternion(part.flight.quaternion).add(part.flight.position).sub(o)) : [mid];
  for (const at of aims) for (const way of ways) {
    const from = at.clone().addScaledVector(way, 700);
    if (first(from.clone().add(o), at.clone().add(o)) === part) return [from, at];
  }
  throw new Error(`nothing reaches ${part.mount.joint}`);
}
/** Shot off it, by you, with one shot. */
export function shootOff(sim, boss, part) {
  part.dmg.hull = 0.01;
  hit(sim, boss, ...lineTo(boss, part), 1);
  if (part.alive) throw new Error(`${part.mount.joint} still stands`);
}
