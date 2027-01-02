// Whole outfits for tests and tools (not a test file itself): a ship, its tracks and all it carries, as `{ ship, loadout }` for createSim, and hands that use the lot. Flown with the hands of
// handskit.js, whose own gear is a gun, one missile and a shield.
import { Vector3 } from 'three';
import { ITEMS } from '../src/sim/arsenal.js';
import { leadTarget } from '../src/sim/ai.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createStaying, stepStaying } from '../src/sim/staying.js';
import { DT, controls } from './simkit.js';
import { HANDS, handAim } from './handskit.js';

/** `half`: the tests' half-upgraded pilot. `full`: a fully upgraded gunship with a rail driver, three missiles, a nova shield, flares and a drone. */
export const GEARS = Object.freeze({
  half: Object.freeze({ id: 'wayfarer', level: 3, gun: 'pulse', seconds: ['seeker'], shield: 'standard', modules: [] }),
  full: Object.freeze({ id: 'gunship', level: 5, gun: 'rail', seconds: ['seeker', 'swarm', 'flak'], shield: 'nova', modules: ['flares', 'drone'] }),
});
/** The ship and loadout of `gear` (a name in GEARS), with another `gun` if one is given. */
export function geared(gear, { seed = 1, side = 'compact', gun = GEARS[gear].gun } = {}) {
  const { id, level, seconds, shield, modules } = GEARS[gear], item = (of) => ({ id: of, level }), start = startingProgress(seed);
  const tracks = Object.fromEntries(trackIds(id).map((t) => [t, level])), own = { secondarySlots: seconds.length, moduleSlots: Math.max(1, modules.length), tracks };
  return {
    ship: shipStats({ ...start, side, fleet: { ...start.fleet, [id]: own } }, id),
    loadout: mergeLoadout({ primary: item(gun), secondarySlots: seconds.length, secondaries: seconds.map(item), shield: item(shield), moduleSlots: own.moduleSlots, modules: modules.map(item) }),
  };
}
/** How fast what `gear` fires flies, for a hand's lead. */
export const boltOf = (gear, gun = GEARS[gear].gun) => ITEMS[gun].speed;

const TURNS = 3; // seconds they stay with one missile before they take up the next
/** `fly`, using all there is: every missile in its turn, every module as it is ready. */
export const usesAll = (fly) => (sim) => {
  const { secondaries: has } = sim.player, all = { ...fly(sim), modules: [true, true, true] };
  if (has.length < 2) return all;
  const select = Math.floor(sim.time / TURNS) % has.length;
  return { ...all, select, secondary: all.secondary && select === sim.player.selected }; // (a trigger still down would not fire the next one)
};

/** The places of `hangs`, in her own frame (x her right, y up, z astern). */
export const PLACES = Object.freeze({ above: [0, 1, 0], under: [0, -1, 0], abeam: [1, 0, 0], behind: [0, 0, 1], ahead: [0, 0, -1] });
const OUT = Math.cos(0.75), IN = Math.cos(0.45), _at = new Vector3(), _way = new Vector3(), _up = new Vector3(), _side = new Vector3();
/**
 * One who keeps to one place by the boss, from `near` to `far` off her hull's middle line, goes on shooting and dodges nothing: `place` is a name in PLACES, in her own frame, so it turns as
 * she rolls. They shoot standing nearly still, and fly back to their place once they have slid out of it.
 */
export function hangs(place, seed, { hand = HANDS.good, bolt, near = 150, far = 300 } = {}) {
  const aims = handAim(hand, seed), want = new Vector3(), rel = new Vector3(), nose = new Vector3(), goal = new Vector3();
  let moves = true;
  const fly = (sim) => {
    const b = sim.boss, f = sim.player.flight;
    if (!b?.alive) return controls(sim, { throttle: 0.5 });
    _way.fromArray(PLACES[place]).applyQuaternion(b.flight.quaternion);
    rel.copy(f.position).sub(b.flight.position);
    // At her ends the place is measured from her end, not her middle.
    const ends = PLACES[place][2] ? halfOf(b) : 0;
    rel.addScaledVector(_way, -ends);
    const d = rel.length(), is = rel.dot(_way) / d;
    if (is < OUT || d > far || d < near) moves = true;
    else if (is > IN && d > near + 20 && d < far - 20) moves = false;
    fly.placed = !moves;
    want.copy(b.flight.position);
    leadTarget(f.position, want, _at.copy(b.flight.velocity).sub(f.velocity), bolt, want);
    want.sub(f.position).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(want);
    if (!moves) return controls(sim, { aimDir: aims(sim, want).clone(), throttle: 0, brake: f.velocity.length() > b.flight.velocity.length(), fire: off < 0.2, secondary: sim.player.secondaries[sim.player.selected]?.phase !== 'locked' });
    goal.copy(b.flight.position).addScaledVector(_way, ends + (near + far) / 2).addScaledVector(b.flight.velocity, 1);
    _at.copy(goal).sub(f.position);
    // Round her, not through her: with her between, out to the side first.
    if (is < 0.3 && d < 2 * far) _at.copy(rel).addScaledVector(_way, -rel.dot(_way)).normalize().addScaledVector(_way, 0.8);
    const gap = goal.distanceTo(f.position);
    return controls(sim, { aimDir: aims(sim, _at.normalize()).clone(), throttle: gap > 60 ? 1 : 0.5, boost: gap > 250, fire: off < 0.15, secondary: false });
  };
  return fly;
}
const halfOf = (b) => b.hull ? (b.hull.max.z - b.hull.min.z) / 2 : b.radius;

/** What takes your hull and shield off, by who did it and through which of the game's files: `each(sim)` before every step once, then `by` holds `{ [what]: { n (steps it hurt in), harm, most (a share of a healthy ship, in any one second) } }`. */
export function harmBy(sim) {
  const { dmg } = sim.player, by = {}, full = dmg.hullMax + dmg.shieldMax;
  for (const key of ['hull', 'shield']) {
    let v = dmg[key];
    Object.defineProperty(dmg, key, { configurable: true, enumerable: true, get: () => v, set(x) {
      if (x < v - 1e-9) note(v - x);
      v = x;
    } });
  }
  function note(harm) {
    const limit = Error.stackTraceLimit;
    Error.stackTraceLimit = 25;
    const stack = new Error().stack, from = sim.hurtYou.by, foe = from === sim.boss?.id ? null : sim.enemies.find((e) => e.id === from);
    Error.stackTraceLimit = limit;
    const file = /sim\/(barge(?!fight)\w+)\.js/.exec(stack)?.[1] ?? (stack.includes('sim/bargefight.js') ? 'scrap' : null), screw = sim.boss?.ai?.rockets?.screw?.mode === 'flies' ? ' (corkscrew in the air)' : '';
    const way = file ?? (/metOrdnance/.test(stack) ? `missiles${screw}` : /collideBolts/.test(stack) ? 'bolts' : /at (?:Object\.)?(crash|hit\w*|step[A-Z]\w*|\w*Grind\w*|\w*[Bb]last\w*|explode\w*)/.exec(stack)?.[1] ?? 'other');
    const what = `${foe && sim.hurtYou.at === sim.time ? `${foe.role}: ` : ''}${way}`;
    const k = (by[what] ??= { n: 0, harm: 0, most: 0, at: -1, now: 0 });
    if (k.step !== sim.time) { k.n++; k.step = sim.time; }
    k.now = sim.time - k.at < 1 ? k.now + harm / full : harm / full;
    if (sim.time - k.at >= 1) k.at = sim.time;
    k.harm += harm; k.most = Math.max(k.most, k.now);
  }
  return by;
}

/** A trial of parts that harden as a boss's hull does (staying.js): `[knee, free]` by a part's size. */
const PART_HOLDS = { small: [0.1, 0.14], big: [0.07, 0.1], core: [0.055, 0.055] };
const sizeOf = (role) => (/core$|breech|reactor/.test(role) ? 'core' : /gun$|turret|peak$|drum|speargun|launcher|emitter|gland/.test(role) ? 'small' : 'big');

/**
 * To call before each step of `sim`: gives every part as it comes its hold, by its size (`holds` over PART_HOLDS, null
 * for none), and a rogues' cruiser's hull `holds.hull`, and steps them. It tries the rule before the game has it.
 */
export function tryHolds(sim, holds = {}) {
  const sizes = { ...PART_HOLDS, ...holds }, held = new Set();
  const hold = (dmg, by) => {
    if (!by || dmg.staying) return;
    dmg.staying = createStaying(dmg.hullMax, by[0], [], by[1]);
    held.add(dmg);
  };
  return () => {
    for (const e of sim.enemies) if (e.mount) hold(e.dmg, sizes[sizeOf(e.role)]);
    if (sim.waveCruiser) hold(sim.waveCruiser.dmg, sizes.hull);
    for (const dmg of held) stepStaying(dmg.staying, DT);
  };
}
