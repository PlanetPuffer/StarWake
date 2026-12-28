// Shared helpers for the Gate's attacks (not a test file itself): one of them taken at you from any side, in any stock ship, you
// flying on or taking its way out, and what of it landed.
import { Quaternion, Vector3 } from 'three';
import { ATTACKS, begin } from '../src/sim/gateattacks.js';
import { wallAt } from '../src/sim/gateshapes.js';
import { createRng } from '../src/core/rng.js';
import { forwardOf } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { WAYS_OUT, inFire } from './gateout.js';
import { windingUp } from '../src/ui/hud.js';
import { HANDS, shooter } from './handskit.js';
import { SHIP_IDS, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

export const DEEP = 1e6;
/** Every ship you can fly, stock. */
export const SHIPS = Object.freeze(Object.fromEntries(SHIP_IDS.map((id) => {
  const start = startingProgress(1);
  return [id, shipStats({ ...start, fleet: { ...start.fleet, [id]: { secondarySlots: 1, moduleSlots: 1, tracks: Object.fromEntries(trackIds(id).map((t) => [t, 1])) } } }, id)];
})));
/** The Gate in open space, `at` from you, in stage `stage`, at nothing till it is told; you in stock ship `ship`, without a shield and never dying. */
export function gate({ seed = 5, at = new Vector3(0, 0, -1100), stage = 1, ship = 'wayfarer' } = {}) {
  const sim = arena({}, {}, seed, { ship: SHIPS[ship] });
  openSpace(sim);
  sim.invincible = false;
  const boss = landed(sim.spawnBoss(at.clone().add(sim.player.flight.position), 'greatgate')), to = at.clone().negate().normalize();
  if (stage > 1) sim.wearGate(stage, true);
  boss.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), to);
  boss.flight.velocity.copy(to).multiplyScalar(60);
  const full = sim.player.dmg.hullMax + sim.player.dmg.shieldMax;
  Object.assign(sim.player.dmg, { hull: DEEP, shield: 0, shieldMax: 0, shieldRegen: 0 });
  boss.ai.rest = Infinity;
  return { sim, boss, full };
}
/** Where it comes from: ahead, behind, from either side, over and under. */
export const SIDES = [[0, 0, -1], [0, 0, 1], [1, 0.1, 0], [-1, -0.1, 0], [0.3, 0.85, -0.4], [-0.3, -0.85, 0.4]].map((p) => new Vector3(...p).normalize());

/** The controls that fly `way`, as fast as it is long (1: flat out), braking to come down to it. */
export function flownBy(sim, way, boost = false) {
  const now = sim.player.flight.throttle, want = Math.min(1, way.length());
  return { aimDir: way.clone().normalize(), throttle: Math.max(-1, Math.min(1, (want - now) * 5)), brake: want < 0.5 && now > want, boost: boost && want > 0.9 };
}
/**
 * `what` taken at you, till it is over and all it lit has gone. You fly on at `throttle`, or with `out` take its way out, `form`: which barrel, `late` seconds into its sign (with `boost`: boosting); `watch` is
 * shown each step. What came of it: `lost`, the share of your stock ship's full hull and shield it took, `hits` the blows, `most` the greatest, `warned` the seconds from its sign to the first harm, `events` of it.
 */
export function attacked({ sim, boss, full }, what, { throttle = 0, out = false, late = 0.3, boost = false, watch = null, hands = null, seconds = 40, form = null } = {}) {
  const { player } = sim, { ai } = boss, events = [];
  for (let k = 0; k < 90; k++) sim.step(DT, controls(sim, { throttle, fire: true })); // (a Nightjar that fires is seen)
  sim.drainEvents();
  if (form) ai.filled = form === 'filled';
  if (what === 'whole') ai.whole = 'due'; // (as at its last quarter)
  for (const gun of ai.guns) Object.assign(gun, { t: Infinity, fired: 0 }); // (its small guns are silent: a bolt that hits as the attack does is no part of its blow)
  const act = begin(boss, what, player);
  let warned = null, began = null, hits = 0, most = 0, lost = 0, way = null;
  for (let t = 0; t < seconds; t += DT) {
    if (out && began !== null && t - began >= late) way = act.fire && ai.fire.includes(act.fire) ? WAYS_OUT[what](sim, boss, act) : null;
    const was = player.dmg.hull;
    sim.step(DT, controls(sim, { throttle, fire: true, ...(way && flownBy(sim, way, boost)), ...hands?.(boss, act) }));
    for (const ev of sim.drainEvents()) if (ev.type === 'greatgate') events.push({ ...ev, t });
    const took = ai.fire.some((f) => f.of && f.struck.get(player.id) === f.t) ? (was - player.dmg.hull) / full : 0; // (its hull flown into is none of it)
    if (began === null && act.mode !== 'set') [began, act.chains] = [t, false]; // (one form of the barrel at a time)
    if (took > 0) { hits++; most = Math.max(most, took); lost += took; warned ??= t - began; }
    watch?.({ sim, boss, act, t, took });
    if (ai.act !== act) ai.rest = Infinity;
    if (ai.act !== act && !ai.fire.some((f) => f.who && (f.kind !== 'wall' || -inFire(f, player.flight.position).z > wallAt(f.t, {}).ahead - 100))) break;
  }
  return { lost, hits, most, landed: hits > 0, warned, began, events, act };
}

/** How the hands of handskit.js heed its signs: the share of them they notice, how long that takes them (longer for one behind them, which only the mark at the screen's edge tells of), and how far off its way out they fly (radians, at most). */
const HEEDS = { average: { sees: 0.75, late: 0.6, turns: 0.4, strays: 0.6 }, good: { sees: 0.92, late: 0.4, turns: 0.25, strays: 0.3 } };
const HALF_SCREEN = 0.6; // radians off your nose that the screen shows whichever way it is
const _to = new Vector3();
/** They fight it, and not what else the sector they are measured in happens to hold (a relay, a tender). */
const ofGate = (foe) => (foe.mount?.host ?? foe).role === 'greatgate';
/** …where it is nearest them, and not at its middle, which is a hole. */
function nearestOf(foe, from) {
  if (foe.role !== 'greatgate') return foe.flight.position;
  let least = Infinity;
  _to.copy(from).sub(foe.flight.position).applyQuaternion(_back.copy(foe.flight.quaternion).conjugate());
  for (const s of foe.hull.solids) { const far = s.type === 'ring' ? Infinity : s.center.distanceTo(_to); if (far < least) { least = far; _spot.copy(s.center); } }
  return least === Infinity ? foe.flight.position : _spot.applyQuaternion(foe.flight.quaternion).add(foe.flight.position);
}
const _spot = new Vector3(), _back = new Quaternion();
const canBoost = (sim) => sim.player.flight.boosting || sim.player.flight.boost >= TUNING_DEFAULTS.boostMinStart;
/** …and fight it otherwise, as `(seed) => (sim) => controls`: a pilot who takes the way out of what they see coming, as a person might. */
export const heeder = (hands) => (seed) => {
  const fly = shooter(HANDS[hands], seed, { takes: ofGate, spot: nearestOf }), rng = createRng(seed).fork('heeds'), { sees, late, turns, strays } = HEEDS[hands], stray = new Vector3(), known = [], to = new Vector3();
  let fire = null, act = null, notes = false, way = null, until = 0, wait = late;
  const flies = (sim) => {
    const { boss, player } = sim, shoots = fly(sim), ai = boss?.role === 'greatgate' && boss.alive ? boss.ai : null;
    if (!ai) return shoots;
    const now = ai.act;
    const seen = forwardOf(player.flight.quaternion, to).angleTo(_to.copy(boss.flight.position).sub(player.flight.position)) < HALF_SCREEN;
    if (now && now.mode !== 'set' && now.fire !== fire && now.who === player && (seen || windingUp(boss))) { // only what is on the screen, or marked at its edge (tests/gateseen.test.js)
      [act, fire, notes, known.length] = [now, now.fire, rng.next() < sees, 0];
      wait = late + (seen ? 0 : turns);
      stray.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(Math.tan(strays) / Math.sqrt(3));
    }
    if (fire && notes && ai.fire.includes(fire)) {
      const out = WAYS_OUT[act.what](sim, boss, { ...act, fire });
      known.push([sim.time, out && out.clone()]);
    }
    while (known.length > 0 && known[0][0] <= sim.time - wait) { // what they see they have acted on so long after
      const [, out] = known.shift();
      way = out && out.length() > 0.3 ? out.addScaledVector(stray, out.length()) : null; // where they are safe they fight on
      until = sim.time + 0.1;
    }
    if (!way || sim.time > until) return shoots;
    return { ...controls(sim), ...flownBy(sim, way, (fire.kind === 'filled' || fire.kind === 'face') && canBoost(sim)), fire: shoots.fire };
  };
  return Object.assign(flies, { foe: fly.foe, heeds: (sim) => Boolean(way) && sim.time <= until }); // who they are after, and whether they are on their way out of something
};
export { ATTACKS, WAYS_OUT };
