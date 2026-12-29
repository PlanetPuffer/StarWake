// The strikes of the story's first two sectors (beacon.js, wound.js), written out and not drawn as a wave is, so that each
// plays the same fight whoever flies it: what comes, from which sides, and who it is for. Of each group so many `hunt`: they
// come for you (the standoff's for whoever of yours is near). The rest are sent at what you guard and stay on it, but that one you hit turns on you for a
// while (`provoke`, the standoff's rogues too: standoff.js). The world's escort and defend directors bring them in.
import { gunsAtSector, planKit } from './kits.js';

/** One you hit turns on whoever is near (ai.js RAID_TURNS), then goes back to what it was sent at until so long (s) after that hit, however many more land: a gun that fires by itself never holds it. */
export const TURNS_AGAIN = 8;
/** `rogue` is hit by one of you `now`. */
export const provoke = (rogue, now) => { if (!(now - rogue.spottedAt < TURNS_AGAIN)) rogue.spottedAt = now; };

/** A group that `grows` has so many ships more for each sector past the first the chapter is dealt in, for this many sectors: your gear grows too. */
export const GROWS_FOR = 6;

/**
 * `strikes` as they come on sector `s` (`from`, the first the chapter is dealt in), from `rng`, their groups as the world
 * queues them, each with the place it comes in at; a `lead` one's first is an elite with a kit of its own. The part of a ship
 * a grown group leaves over goes to the next that grows. One more of a group that hunts hunts too.
 */
export function planStoryStrikes(rng, strikes, { s, from }) {
  const past = Math.min(GROWS_FOR, Math.max(0, s - from)), kits = rng.fork('kits');
  let owed = 0;
  return strikes.map(({ groups, ...strike }) => ({ ...strike, groups: groups.map(({ grows = 0, ...g }) => {
    if (grows) owed += grows * past;
    const more = grows ? Math.floor(owed + 1e-9) : 0, kit = g.lead ? planKit(kits, g.role, null, gunsAtSector(s)) : null;
    owed -= more;
    return { side: 'rogue', ...g, count: g.count + more, hunt: g.hunt ? g.hunt + more : 0, ...(kit && { kit }) };
  }) }));
}

/** A group that comes in `behind` you does so this far off your tail, facing it, one after another from one spot, and the comms say so (`huntersBehind`): time to turn on them. */
export const BEHIND_YOU = 420;
/** With a world or the sector's edge there, they come from this far round (radians) instead, the least that is clear. */
export const BEHIND_ROUND = Object.freeze([0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]);

/** At most so many hunt you at once in the first two (the standoff has its own HUNTED): more go for what you guard until one of those is gone, so that a slow pilot is not simply buried. */
export const HUNT_MOST = 3;

/**
 * Whom a strike's ships go for: `sent(group, came, mark)` as those of a group are in, `mark(ship)` what each that does not hunt is sent
 * at; and `step(dt)`. A hunter is sent at `you`, or with that null at whoever of yours is near (ai.js pickQuarry); one of a group that hunts only
 * `huntsFor` so many seconds goes for its mark after them, and those that come in `behind` you are on you before any other hunter.
 */
export function createHunt(you = null, most = HUNT_MOST) {
  let hunters = [];
  const gone = ({ e, left }) => !e.alive || e.friendly || left <= 0; // shot down, turned to your side by a rider, or its time on you is up
  /** Those of them still on you; one that hunts only for so long and is turned goes for its mark once it is freed. */
  const still = (h) => {
    if (h.e.friendly && h.left < Infinity) h.e.raids = h.mark;
    return !gone(h);
  };
  return {
    sent(g, came, mark) {
      for (const e of came) {
        e.raids = mark(e);
        if (g.hunt > 0) {
          g.hunt--;
          hunters[g.behind ? 'unshift' : 'push']({ e, mark: e.raids, left: g.huntsFor ?? Infinity });
        }
      }
    },
    step(dt = 0) {
      if (hunters.some(gone)) hunters = hunters.filter(still);
      for (let i = 0; i < hunters.length; i++) {
        const h = hunters[i], on = i < most;
        if (on) h.left -= dt;
        h.e.raids = on && h.left > 0 ? you : h.mark;
      }
    },
  };
}
