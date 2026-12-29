// The prison barge met with only what a test lets her do, for the tests of her riot line, her broadside and her fire drums.
import { Vector3 } from 'three';
import { DT, arena, controls } from './simkit.js';

export const V = (...p) => new Vector3(...p);
const FAR = 1e9;
/** She at rest in the middle, you at `at`, which stays by her, in `stage`; `wants` (keys of her `ai`) are the attacks that may begin. */
export function meet(at, { stage = 2, wants = [], sector = 4, seed = 3, setup = {} } = {}) {
  const sim = arena({}, setup, seed), boss = sim.spawnBoss(V(), 'barge'), { ai } = boss;
  sim.sector = sector;
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.identity();
  sim.invincible = false;
  Object.assign(sim.player.dmg, { shield: 0, shieldMax: 0, hull: FAR, hullMax: FAR });
  for (const k of ['turnIn', 'scrap', 'grip', 'rockets', 'broadside', 'fuel', 'line']) ai[k].wait = wants.includes(k) ? 0 : FAR;
  ai.rockets.winds = FAR;
  boss.phase = stage;
  boss.dmg.hull = boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.01);
  sim.player.flight.position.copy(at);
  return { sim, boss, ai, at: at.clone(), events: [], hurt: 0 };
}
/** On for `seconds` or till `done`; you are kept at `m.at` in her frame, unless it is null: then you stay where you are. */
export function on(m, seconds, done = () => false, { each = () => {}, keys = {} } = {}) {
  const { sim, boss } = m, f = sim.player.flight;
  for (let t = 0; t < seconds; t += DT) {
    each(t);
    if (m.at) {
      const to = m.at.clone().applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
      f.velocity.copy(boss.flight.velocity);
      f.position.copy(to);
    } else f.velocity.set(0, 0, 0);
    const was = sim.player.dmg.hull;
    sim.step(DT, controls(sim, keys));
    m.hurt += was - sim.player.dmg.hull;
    m.events.push(...sim.drainEvents().filter((e) => e.type === 'barge'));
    if (done()) return true;
  }
  return false;
}
export const said = (m, what) => m.events.filter((e) => e.what === what);
/** A bolt of yours at `p`, which goes as `vel`, from `from`. */
export function shoot(m, from, p, vel = V(), damage = 60) {
  const way = p.clone().addScaledVector(vel, p.distanceTo(from) / 1200).sub(from).normalize();
  m.sim.projectiles.spawn({ pos: from.clone(), vel: way.multiplyScalar(1200), damage, owner: 'player', by: m.sim.player.id, life: 1, radius: 1 });
}
/** Every enemy bolt in flight. */
export const bolts = (sim) => { const list = []; sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') list.push(b); }); return list; };
