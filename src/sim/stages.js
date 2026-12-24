// Who guards a boss, and its numbers where it has forms (the warship bosses design, §4). A boss with forms (boss.js
// BOSS_FORMS) is guarded by the parts of the stage its fight is in; any other by its roles' `guard`s, all fight long.
import { ROLE_STATS } from './ai.js';
import { bossForm, stageOf } from './boss.js';

/** `role`'s numbers at sector `s`: its ROLE_STATS, with its form's over them for a boss that has forms. */
export function bossStats(role, s) {
  const form = bossForm(role, s);
  return form ? { ...ROLE_STATS[role], ...form } : ROLE_STATS[role];
}

/** Whether `part` is one of those that guard `host` now, standing or fallen; its weak point is no guard. */
export const guarding = (host, part) => (host.form ? part.mount.stage === stageOf(host) && !ROLE_STATS[part.role].weak : ROLE_STATS[part.role].guard === true);

/** The parts that guard `boss` now. */
export const guardsNow = (boss) => boss.parts.filter((p) => p.alive && guarding(boss, p));

/** Whether one does: its hull is armoured (see boss.js BOSS_ARMOR). */
export const isGuarded = (boss) => boss.parts.some((p) => p.alive && guarding(boss, p));
