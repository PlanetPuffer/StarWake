// The extra wave of a fleet battle: a capital that falls far behind calls in more of its side's ships, once a battle,
// the same rule for both (docs/superpowers/specs/2026-12-21-fleet-war-design.md, "Built: the extra wave"). They jump in
// behind it: the heavy ones fire on the other capital's guns, and their hits go through to its hull bar, so every one shot
// down early is that much harm not done; the fighters go for whoever lately did their capital the most (fleetjobs.js
// `avenge`). When it calls, who comes and what a hit takes off a bar: the world brings them in (see world.js callWave).
// Pure: it reads the bars it is handed.
import { BATTLE_FROM } from './battleroute.js';

/** A capital calls once its bar is this far behind the other's (a share of a full one)… */
export const CALL_BEHIND = 0.25;
/** …no sooner than this into the battle (s)… */
export const CALL_AFTER = 60;
/** …and with more than this of its own left: one nearly down calls nobody. */
export const CALL_LEAST = 0.2;

/**
 * What a hit of its heavy ships does to a part, it does this many times over to the bar of the capital that carries it, by
 * the side that calls: a Bastion's guns stop more of a wave than a Meridian's, and a pilot flying from one leads by more.
 */
export const PIERCE = Object.freeze({ compact: 14, hegemony: 6 });
/** Its ships' hulls and shields are this many times a fleet ship's: they cross the whole battle to get there. */
export const WAVE_HULL = 3;
/** They jump in this far behind their capital, from the other, and this far over it… */
export const WAVE_BEHIND = 300;
export const WAVE_OVER = 200;
/** …in a line along it, this far apart. */
export const WAVE_SPREAD = 70;

const HEAVY_BREAK = Object.freeze({ role: 'gunboat', kind: 'break', job: 'breakers' });
const HEAVY_BOMB = Object.freeze({ role: 'frigate', kind: 'bomb', job: 'bombing' });
const FIGHTER = Object.freeze({ role: 'strafer', kind: 'avenge', job: 'interceptors' });
/** Its ships, the first of them those that come to the first battles (see waveFor). */
const WAVE = Object.freeze([HEAVY_BREAK, HEAVY_BOMB, HEAVY_BREAK, FIGHTER, HEAVY_BOMB, FIGHTER, HEAVY_BREAK, FIGHTER, HEAVY_BOMB, FIGHTER]);
/** So many at BATTLE_FROM, one more every this many sectors, up to all of them. */
const WAVE_FIRST = 8, WAVE_GROWS = 4;
export const WAVE_MOST = WAVE.length;

/** The ships of the wave called in sector `sector`: each a `{ role, kind, job }` (see fleetjobs.js JOBS). */
export const waveFor = (sector) => WAVE.slice(0, WAVE_FIRST + Math.max(0, Math.floor((sector - BATTLE_FROM) / WAVE_GROWS)));

/** Whether a capital with hull bar `mine` against `theirs` calls its wave, `since` seconds into the battle. */
export function calls(mine, theirs, since) {
  const left = mine.hp / mine.max;
  return since >= CALL_AFTER && left > CALL_LEAST && theirs.hp / theirs.max - left >= CALL_BEHIND;
}

/** A hit of `amount` by one of `side`'s wave's heavy ships on a part of the capital with hull bar `bar` goes through to it: never its last point, which is its foe's broadsides' to take. */
export function pierce(bar, amount, side) {
  bar.hp = Math.min(bar.hp, Math.max(1, bar.hp - amount * PIERCE[side]));
}
