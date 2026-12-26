// What an attack breaks at your base when you are not there to fight it, or no longer (the home-planet design's §5): the
// attack's force against what guards it. Pure, from the attack's own fork. Your defending ships are not in it yet.
import { DEFENCES, breakAt, keysOf, levelOf, placeOf, thingAt } from './base.js';

/** What a dropship and a vehicle weigh in an attack's force. */
export const FORCE = Object.freeze({ dropship: 2, vehicle: 2 / 3 });
const BIG = new Set(['battery', 'flakbattery', 'rocketcarrier', 'beamtower', 'generator']);
const BY_LEVEL = Object.freeze([0, 1, 1.25, 1.5]), SCHOOL = Object.freeze([1, 1.08, 1.16, 1.25]), ARMOUR = Object.freeze([0, 0, 2, 3]);
const WALL = 0.25;       // a section's guard, a level
const OUTER = 3;         // how many times as likely what stands outside, by the strip or on the wall breaks as what is inside

const standing = (base) => keysOf(base).filter((at) => at !== 'tower' && placeOf(at) !== 'ship' && !thingAt(base, at).broken);

/** What stands guard at `base`: its whole defences by size and level, its wall, its Beacon and Medical bay, and its tower's armour. */
export function guardOf(base) {
  let guns = 0, rest = ARMOUR[base.tower?.broken ? 0 : base.tower?.level ?? 1] ?? 0;
  for (const at of standing(base)) {
    const { id, level = 1 } = thingAt(base, at);
    if (Object.hasOwn(DEFENCES, id)) guns += (BIG.has(id) ? 2 : 1) * BY_LEVEL[level];
    else if (placeOf(at) === 'wall') rest += WALL * level;
    else if (id === 'beacon' || id === 'medical') rest += level;
  }
  return guns * SCHOOL[levelOf(base, 'gunnery')] + rest;
}

/** How many things an attack of `force` breaks of what `guard` stands against, its fraction the chance of one more. */
export const breaks = (force, guard) => (force > 0 ? (force * force) / (force + 1.5 * guard) : 0);

/** Whether what stands at `at` is inside the wall. */
const inside = (at) => at[0] === 'i' || at[0] === 'l';

/** The keys of `n` things of `base` broken, drawn from `rng`, at most half of what stands: a gun that goes down with its section is one of them, and goes alone where it is the last. */
export function drawBroken(base, n, rng) {
  const most = Math.min(Math.floor(n) + (rng.next() < n % 1 ? 1 : 0), Math.ceil(standing(base).length / 2)), keys = [];
  let now = base;
  while (keys.length < most) {
    const left = standing(now);
    let at = rng.pick(left.flatMap((k) => (inside(k) ? [k] : Array(OUTER).fill(k))));
    const gun = placeOf(at) === 'wall' && left.includes(`w${at.slice(4)}`) ? `w${at.slice(4)}` : null;
    if (gun && most - keys.length < 2) at = gun;
    keys.push(at);
    if (gun && at !== gun) keys.push(gun);
    now = breakAt(now, at);
  }
  return keys;
}
