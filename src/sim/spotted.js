// What a hit of yours marks in a ground fight: your side's guns lay on it for a while, and hit it harder (the home-planet
// design's §4 "Your guns"). How hard, and what they do to the rest, are the fight's own (your base's: baseguns.js).

/** They do for this long after you hit it (s). */
export const SPOTTED_FOR = 8;
const isSpotted = (e, now) => now - e.spottedAt <= SPOTTED_FOR; // (never hit by you: `spottedAt` undefined, and no time is near it)
/** Whether your guns lay on `e` now, a dropship or a vehicle of theirs that you hit a moment ago: what the HUD marks. */
export const spotted = (e, now) => Boolean(e.ofLanding) && e.alive && isSpotted(e, now);
/** What a hit on `e` by one of your guns is worth: `on` one spotted, else `off`. */
export const gunFire = (e, now, on, off) => (isSpotted(e, now) ? on : off);
