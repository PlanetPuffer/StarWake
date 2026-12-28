// A squadron sector's boss, fought by you and your squadron or left to them (not a test file itself): read by
// tests/bossquarry.test.js and tests/tools/bossquarry.mjs. The boss comes at once, no waves before it. The pilots are
// tests/handskit.js's hands and two more who sit it out and only keep the wing hunting: `away`, as far off as the wing still
// finds the boss from, and `back`, hanging back just behind them.
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { shipGap } from '../src/sim/boss.js';
import { LEAD_RANGE } from '../src/sim/pairs.js';
import { PILOTS, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

const KEEP_OFF = Object.freeze({ away: [650, 800], back: [380, 520] }); // who sits it out turns away inside the first and back past the second (off its hull)
const TAP = 4.5;             // and shoots this often, so the wing never stops hunting (pairs.js LEAD_TIME)…
const WIDE = 8 * (Math.PI / 180); // …this far wide of the boss, so nothing of theirs lands

/** One who sits the fight out as well as it can be done: `near` to `far` off the boss, a shot past it now and then to send the wing in. */
function sitter([near, far]) {
  const to = new Vector3(), side = new Vector3();
  let flees = false, next = 0;
  return (sim) => {
    const f = sim.player.flight, boss = sim.boss;
    if (!boss?.alive) return controls(sim);
    to.copy(boss.flight.position).sub(f.position).normalize();
    const gap = shipGap(boss, f.position, 1);
    if (gap < near) flees = true;
    if (gap > far) flees = false;
    side.set(to.z, 0, -to.x).normalize();
    // Round it rather than straight out, which ends at the arena's edge.
    if (flees) return controls(sim, { aimDir: to.clone().multiplyScalar(f.position.length() > 0.7 * sim.plan.arena ? -0.2 : -1).addScaledVector(side, 0.8).normalize(), throttle: 1, boost: true });
    const aimDir = to.clone().applyAxisAngle(new Vector3(0, 1, 0), WIDE);
    const lined = forwardOf(f.quaternion, side).angleTo(aimDir) < 0.03 && gap < LEAD_RANGE;
    const fire = lined && sim.time >= next;
    if (fire) next = sim.time + TAP;
    return controls(sim, { aimDir, throttle: 0, fire });
  };
}

export const BOSS_PILOTS = Object.freeze({ ...PILOTS, away: () => sitter(KEEP_OFF.away), back: () => sitter(KEEP_OFF.back) });

/** The squadron sector of handskit's squadronSim with `boss` (a role) in it now, `ahead` of the player; the wing beside you. */
export function bossSim({ boss, ahead = 600, ...options }) {
  const sim = squadronSim({ boss, ...options });
  for (let i = 0; i < 120; i++) sim.step(DT, controls(sim)); // the wing jumps in
  sim.waveIndex = sim.waveTotal - 1;
  sim.phase = 'breather';
  while (!sim.boss && sim.time < 30) sim.step(DT, controls(sim));
  sim.drainEvents();
  return sim;
}

/**
 * One fight with `boss` in sector `number`, by `hands` (one of BOSS_PILOTS, or a maker of one's own: `(seed) => (sim) => controls`) for at most `seconds`: `{ down (the seconds it took
 * from its arrival, or null), left (the share of its hull and its parts' standing at the end), lost (mates shot down), taken (hull and shield you
 * lost), fell (when you would have died, or null: your hull is refilled, and flown on), hurt (hull and shield the wing lost), flown (how long it went on: one hit can end it) }`. `watch(sim, events, lost)` each step, your hull whole again by then: `lost`, the hull and shield you lost in it (the same object each step).
 */
export function flyBoss({ boss, hands = 'average', seconds = 240, seed = 1, watch = null, ...options }) {
  const sim = bossSim({ boss, seed, ...options }), fly = (BOSS_PILOTS[hands] ?? hands)(seed), me = sim.player, b = sim.boss, from = sim.time;
  const out = { down: null, left: 1, lost: 0, taken: 0, fell: null, hurt: 0 };
  // (a split boss's own hull is what its ships have left)
  const standing = () => b.parts.reduce((n, p) => n + (p.alive && !b.split?.bodies.includes(p) ? p.dmg.hull : 0), Math.max(0, b.dmg.hull)), whole = standing();
  const lost = { hull: 0, shield: 0 };
  let since = me.dmg.hull;
  while (sim.time - from < seconds && b.alive) {
    const hull = me.dmg.hull, shield = me.dmg.shield, wing = sim.wing.map((w) => [w, w.dmg.hull + w.dmg.shield]);
    sim.step(DT, fly(sim));
    lost.hull = Math.max(0, hull - me.dmg.hull);
    lost.shield = Math.max(0, shield - me.dmg.shield);
    out.taken += lost.hull + lost.shield;
    since -= lost.hull;
    if (since <= 0) out.fell ??= sim.time - from;
    me.dmg.hull = me.dmg.hullMax;
    for (const [w, had] of wing) out.hurt += Math.max(0, had - w.dmg.hull - w.dmg.shield);
    const events = sim.drainEvents();
    for (const e of events) if (e.type === 'wingDown') out.lost++;
    watch?.(sim, events, lost);
    if (!me.alive) break;
  }
  if (!b.alive) out.down = sim.time - from;
  out.left = b.alive ? standing() / whole : 0;
  out.flown = sim.time - from;
  return out;
}
