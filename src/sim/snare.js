// The Snare in the sim (see docs/superpowers/specs/2026-12-23-jump-trap-design.md): the machine that pulls you out of
// hyperspace. It holds still and does not fire. It is a hull (its plan's, see gen/snareplan.js) ships are pushed out of
// and shots stop on, with three joints as parts (see the world's standSnare); break all three and the tear it holds
// opens as the warp gate. Pure: the world flies it.
import { Quaternion, Vector3 } from 'three';
import { TEAR_Z, snareSolids } from '../gen/snareplan.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { hulkSpheres } from '../gen/hulks.js';
import { RAIDER_FINISH } from '../gen/palettes.js';
import { hullOf } from './boss.js';
import { ROLE_STATS } from './ai.js';

/** How far ahead of you it lies as you drop in. */
export const SNARE_AHEAD = 450;
/** Each claw's hull, times the sector's own hull multiplier. */
export const CLAW_HULL = 60;
/** No rock or hulk lies within this of the middle of the field between you and it. */
export const SNARE_CLEARING = 600;
/** It is turned this far from dead on, so it reads as a machine and two joints still face you. */
const YAW = 0.35;
const UP = new Vector3(0, 1, 0);

/** Where it stands: ahead of your start at the arena's middle (you face -z), its claws toward you. */
export const snarePose = () => ({ position: new Vector3(0, 0, -SNARE_AHEAD), quaternion: new Quaternion().setFromAxisAngle(UP, Math.PI + YAW) });

/** A sector's `plan` with the field round the Snare nearly bare. */
export function clearField(plan) {
  const middle = [0, 0, -SNARE_AHEAD / 2];
  const clear = (pos, radius) => Math.hypot(pos[0] - middle[0], pos[1] - middle[1], pos[2] - middle[2]) - radius >= SNARE_CLEARING;
  return {
    ...plan,
    asteroids: plan.asteroids.filter((a) => clear(a.pos, a.radius)),
    satellites: plan.satellites.filter((s) => clear(s.pos, s.radius)),
    wrecks: plan.wrecks.filter((w) => hulkSpheres([w]).every((s) => clear(s.pos, s.radius))),
  };
}

/** The paint of its joints by who built it; rogues build it from scrap. */
const ROGUE_PARTS = Object.freeze({ body: 0x9a7a55, accent: 0x5c6a4a, dark: 0x1c1b18, glow: 0xffa21e, rim: 0xffa21e });
export const snarePaint = (side) => ({ ...(side === 'compact' ? CAPITAL_PLANS.meridian.partColors : side === 'hegemony' ? CAPITAL_PLANS.bastion.partColors : ROGUE_PARTS), ...RAIDER_FINISH });

/**
 * The Snare built by `side` (compact, hegemony or rogue), id `id`: its hull, and `broken`, one flag a claw. It is
 * fenced, as a boss is: only you and yours fight it.
 */
export function createSnare(id, side) {
  const hull = hullOf({ solids: snareSolids() });
  const { position, quaternion } = snarePose();
  return {
    id, design: 'snare', side, palette: snarePaint(side), fenced: true, alive: true, arrival: 0, hull, radius: hull.reach,
    flight: { position, quaternion, velocity: new Vector3() },
    parts: [], broken: [false, false, false], whole: 3,
  };
}

/** Claw `i`'s joint is broken: the talon past it is gone, from its hull too. */
export function snapClaw(snare, i) {
  snare.broken[i] = true;
  snare.whole--;
  snare.hull = hullOf({ solids: snareSolids(snare.broken) });
  snare.radius = snare.hull.reach;
}

/** Where the tear hangs, in the world, into `out`. */
export const tearPoint = (snare, out = new Vector3()) => out.set(0, 0, TEAR_Z).applyQuaternion(snare.flight.quaternion).add(snare.flight.position);

/**
 * The fighters you left behind, as wave groups for the sector (see run.js planWaves): each of `enemies` still alive that
 * is no part of anything and is yours to fight, and the groups of `queue` that never came. A Bloom husk and the wreck
 * risen from one (see world.js rise) are what is left of a ship you killed, and stay where they are.
 */
export function survivorsOf(enemies, queue) {
  const flown = enemies.filter((e) => e.alive && !e.mount && !e.friendly && e.role !== 'husk' && !e.woken).map((e) => ({
    role: e.role, count: 1, side: e.side, elite: e.elite === true, ace: Boolean(e.ace), kit: e.kit?.plan ?? null, host: e.fusion ?? undefined,
  }));
  return [...flown, ...queue.filter((g) => g.count > 0).map(({ clump, flight, raid, ...g }) => ({ ...g }))];
}

/** What a ship of group `g` takes to kill, of its role's own hull and shield (before the sector's multiplier). */
const toughness = (g) => ROLE_STATS[g.role].hull + ROLE_STATS[g.role].shield;
/** A group a ship may be left out of: plain ships, none of them anyone in particular. */
const spare = (g) => g.count > 0 && !g.elite && !g.ace && !g.lead && !g.finale && !g.raid && !g.flight && !g.kit;

/**
 * The waves of a sector reached through a jump trap: from wave `from`, ships as tough as the three claws left out, one at
 * a time from whichever wave has the most to spare, its weakest. The claws' work so comes out of the sector's own, and
 * the sector costs what any other does (the difficulty bands).
 */
export function lighten(waves, from) {
  const out = waves.map((w) => w.map((g) => ({ ...g })));
  const spares = (w) => w.filter(spare).reduce((n, g) => n + g.count, 0);
  for (let left = 3 * CLAW_HULL; left > 0;) {
    const wave = out.slice(from).sort((a, b) => spares(b) - spares(a))[0];
    const g = wave.filter(spare).sort((a, b) => toughness(a) - toughness(b))[0];
    if (!g) break;
    g.count--;
    left -= toughness(g);
  }
  return out.map((w) => w.filter((g) => g.count > 0));
}
