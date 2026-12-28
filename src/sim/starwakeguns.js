// The Starwake's guns in the last duel (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its weapons"): all
// your main guns and seconds, fired by your own weapon code (guns.js, weapons.js, the world's fireKit and fireSecondary).
// Here is only what differs in its hands: the harm, the pace, the warning; and which pair it takes next.
import { MAX_LEVEL, MIN_LEVEL, PRIMARY_IDS, SECONDARY_IDS, statsFor } from './arsenal.js';
import { createPrimary } from './guns.js';
import { createSecondary } from './weapons.js';

const LEVEL = Math.round((MIN_LEVEL + MAX_LEVEL) / 2); // the shape of a gun (its speed, its leaps, its bounces) is a level 3 one's

/**
 * Each main gun in its hands. `harm` is of a stock ship's full hull (100), a shot, pellet or tick; `rate` shots a second; it
 * holds the trigger `on` seconds and rests `off`; `warns` seconds of its sign come first (a rail's lit line, an arc's
 * crackle, a driver's spin); it fires within `reach`, faces you from as `near` as this, and goes out as `far` before you; `burn` harm a second for `burnTime` after.
 */
export const MAIN = Object.freeze({
  pulse: { harm: 13, rate: 5, on: 1.2, off: 0.4, warns: 0, reach: 420, near: 58, far: 110 },
  scatter: { harm: 40 / 8, rate: 1.1, on: 1.6, off: 0.9, warns: 0, reach: 110, near: 52, far: 85 },
  rail: { harm: 40, rate: 0.73, on: 99, off: 0, warns: 0.6, reach: 900, near: 72, far: 130 },
  needlegun: { harm: 4.7, rate: 10, on: 1.6, off: 0.45, warns: 0, reach: 380, near: 58, far: 110 },
  arccaster: { harm: 33, rate: 0.9, on: 1.8, off: 0.9, warns: 0.5, reach: 110, near: 54, far: 85 },
  ricochet: { harm: 25, rate: 1.8, on: 2, off: 0.4, warns: 0, reach: 520, near: 58, far: 110 },
  beamcarbine: { harm: 42 / 11, rate: 11, on: 2.6, off: 0.6, warns: 0, reach: 420, near: 58, far: 115 },
  massdriver: { harm: 17.5, rate: 6, on: 2, off: 0.8, warns: 1.5, reach: 700, near: 64, far: 125 },
  acidsprayer: { harm: 24 / 21, rate: 10.5, on: 1.2, off: 1.1, warns: 0, reach: 120, near: 52, far: 85, burn: 8.3, burnTime: 2 },
});

/** Its missiles leave it so far off its nose, to either side (radians): straight at you, they would fly into whatever you fire at it, and a gun that never stops would bring down half of them. */
const ASIDE = 0.9;
/** Each second in its hands: what of its stats differ from yours (weapons.js), `reach` and `cone` (degrees off its nose; mines: its tail) it is used in, and `least`, no nearer than this. */
export const SECOND = Object.freeze({
  seeker: { stats: { damage: 21, lockTime: 1.5, charges: 1, recharge: 3, pair: 2, aside: ASIDE }, reach: 600, cone: 25 },
  penetrator: { stats: { damage: 13, lockTime: 1.5, charges: 1, recharge: 3.5, breachFactor: 1.25, breachTime: 6, aside: ASIDE }, reach: 600, cone: 25 },
  swarm: { stats: { damage: 6.5, targets: 1, perTarget: 8, paintInterval: 0.9, charges: 1, recharge: 3.5, aside: ASIDE }, reach: 450, cone: 30 },
  lance: { stats: { damage: 36, chargeTime: 1.2, overchargeTime: 0, charges: 1, recharge: 2.75 }, reach: 800, cone: 12 },
  flak: { stats: { damage: 20, charges: 1, recharge: 1.5 }, reach: 380, cone: 9 },
  mines: { stats: { damage: 20, charges: 3, recharge: 1 }, reach: 260, cone: 70 },
  emp: { stats: { radius: 80, stun: 2, charges: 1, recharge: 4.5 }, reach: 80, cone: 180, least: 50, wind: 1.6 },
  siegemortar: { stats: { damage: 30, blast: 50, flies: 2.1, charges: 1, recharge: 2.25 }, reach: 700, cone: 60, least: 70 },
  sporepod: { stats: { damage: 8, blast: 20, linger: 6, charges: 1, recharge: 2.5 }, reach: 500, cone: 9 },
});

/** What you did these last ten seconds, and the guns it reaches for then (the spec's table). */
export const REACHES = Object.freeze({
  far: { main: ['rail', 'beamcarbine', 'massdriver'], second: ['lance', 'siegemortar', 'seeker'] },
  close: { main: ['scatter', 'arccaster', 'acidsprayer'], second: ['emp', 'sporepod', 'flak'] },
  tail: { main: ['ricochet', 'scatter'], second: ['mines', 'sporepod'] },
  straight: { main: ['pulse', 'massdriver'], second: ['lance', 'siegemortar'] },
  turning: { main: ['needlegun', 'ricochet'], second: ['swarm', 'seeker', 'penetrator'] },
});

/** All eighteen, armed once, before the fight: nothing is made in it. `main[id]` as armKit's `primary`, `second[id]` as its `secondaries`. */
export function armoury() {
  const main = {}, second = {};
  for (const id of PRIMARY_IDS) {
    const { harm, rate, burn = 0, burnTime = 0, reach } = MAIN[id], gun = main[id] = createPrimary(id, LEVEL), st = gun.stats;
    gun.stats = { ...st, damage: harm, rate, burn, burnTime, ...(st.range && { range: Math.max(reach * 1.15, Math.min(st.range, reach * 2)) }) };
  }
  for (const id of SECONDARY_IDS) second[id] = [createSecondary(id, LEVEL, 0, { ...statsFor(id, LEVEL), ...SECOND[id].stats })];
  return { main, second };
}

const _fits = [];
/** One of `left` for one who flew `how` (keys of REACHES, the plainest first), of `slot`: what that asks for, else any left, by `rng`. It is taken out of `left`, which is filled again once empty. */
export function takeNext(left, how, slot, rng, last) {
  if (left.length === 0) left.push(...(slot === 'main' ? PRIMARY_IDS : SECONDARY_IDS));
  _fits.length = 0;
  for (const key of how) {
    for (const id of REACHES[key][slot]) if (id !== last && left.includes(id)) _fits.push(id);
    if (_fits.length > 0) break;
  }
  if (_fits.length === 0) for (const id of left) if (id !== last || left.length === 1) _fits.push(id);
  const id = _fits[rng.int(0, _fits.length - 1)];
  left.splice(left.indexOf(id), 1);
  return id;
}

/** How you flew, as it saw it: a share of time for each key of REACHES, over some ten seconds. */
export const createHabits = () => ({ far: 0, close: 0, tail: 0, straight: 0, turning: 0 });
const LASTS = 10, SHOWS = Object.freeze({ far: 0.45, close: 0.3, tail: 0.25, straight: 0.5, turning: 0.4 });
/** `habits` a step on: you are `d` from it, `tail` on its tail, your nose turning `turn` radians a second. */
export function noteHabits(habits, d, tail, turn, dt) {
  const k = Math.min(1, dt / LASTS), to = (key, on) => { habits[key] += ((on ? 1 : 0) - habits[key]) * k; };
  to('far', d > 350);
  to('close', d < 120);
  to('tail', tail);
  to('straight', turn < 0.15);
  to('turning', turn > 0.7);
}
/** The keys of REACHES you showed enough of, the most shown first, into `out`. */
export function shown(habits, out) {
  out.length = 0;
  for (const key of Object.keys(SHOWS)) if (habits[key] >= SHOWS[key]) out.push(key);
  return out.sort((a, b) => habits[b] / SHOWS[b] - habits[a] / SHOWS[a]);
}
