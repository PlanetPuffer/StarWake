// The prison barge met with only what a test lets her do, for the tests of her riot line, her broadside and her fire drums.
import { Euler, Quaternion, Vector3 } from 'three';
import { squadronSim } from './handskit.js';
import { DT, arena, controls } from './simkit.js';

export const V = (...p) => new Vector3(...p);
const FAR = 1e9;
/** She at rest in the middle, you at `at`, which stays by her, in `stage`; `wants` (keys of her `ai`) are the attacks that may begin; `wing` squadmates with you. */
export function meet(at, { stage = 2, wants = [], sector = 4, seed = 3, loadout = {}, wing = 0, before = () => {} } = {}) {
  const sim = wing ? winged(wing, seed) : arena(loadout, {}, seed);
  before(sim); // she is not in it yet
  const boss = sim.spawnBoss(V(), 'barge'), { ai } = boss;
  sim.sector = sim.curve = sector;
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.identity();
  sim.invincible = false;
  Object.assign(sim.player.dmg, { shield: 0, shieldMax: 0, hull: FAR, hullMax: FAR });
  for (const k of ['turnIn', 'scrap', 'grip', 'rockets', 'broadside', 'fuel', 'flak']) ai[k].wait = wants.includes(k) ? 0 : FAR;
  const wave = ['line', 'elites'].find((k) => wants.includes(k));
  Object.assign(ai.waves, { kind: wave ?? 'line', wait: wave ? 0 : FAR });
  ai.rockets.winds = FAR;
  boss.phase = stage;
  boss.dmg.hull = boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.01);
  sim.player.flight.position.copy(at);
  return { sim, boss, ai, at: at.clone(), events: [], hurt: 0 };
}
/** Open space, and `wing` of your squadron come in beside you: no wave, no rock. */
function winged(wing, seed) {
  const sim = squadronSim({ wing, seed });
  sim.waveIndex = sim.waveTotal;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  for (let i = 0; i < 120; i++) sim.step(DT, controls(sim));
  for (const e of sim.enemies) e.alive = false;
  sim.drainEvents();
  return sim;
}
const _e = new Euler(), headingOf = (q) => { _e.setFromQuaternion(q, 'YXZ'); return new Quaternion().setFromEuler(_e.set(0, _e.y, 0)); };
/** On for `seconds` or till `done`; you are kept at `m.at` in her frame (`m.level`: turned as she heads, not leaning as she does), unless it is null: then you stay where you are. */
export function on(m, seconds, done = () => false, { each = () => {}, keys = {} } = {}) {
  const { sim, boss } = m, f = sim.player.flight;
  let stays = null;
  for (let t = 0; t < seconds; t += DT) {
    each(t);
    if (m.at) {
      const to = m.at.clone().applyQuaternion(m.level ? headingOf(boss.flight.quaternion) : boss.flight.quaternion).add(boss.flight.position);
      f.velocity.copy(boss.flight.velocity);
      if (stays && stays.distanceTo(to) < 5) f.velocity.copy(to).sub(stays).divideScalar(DT); // and as she turns
      stays = to;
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
/** The wingman the next `attack` (its key in bossquarry.js) is for, kept at `place` in her frame, whole, by `keeps`, once a step. */
export function forMate(m, attack, place) {
  const [mate] = m.sim.wing;
  (m.ai.marks ??= {})[attack] = { on: null, wing: true, spared: false, held: false, picked: false, from: 0, next: 0, flies: null, until: 0 };
  Object.assign(mate.dmg, { shield: 0, shieldMax: 0, hull: FAR, hullMax: FAR });
  return { mate, keeps() {
    mate.flight.position.copy(place).applyQuaternion(m.boss.flight.quaternion).add(m.boss.flight.position);
    mate.flight.velocity.copy(m.boss.flight.velocity);
    mate.stun = 1; // he does nothing of his own
  } };
}
