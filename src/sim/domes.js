// A shield dome's state: a one-way shell over its targets (a city's district's, a shield network's), powered by its
// sources: a district's generator, a network's relays, and a district's rooftop relays (see the world's placeDistricts
// and placeGround; the ground sites design, §2 and §4). It stands while any source does. Heavy fire can break it for a while: what of your side's fire stops at
// it puts strain on it, the strain leaking away at DOME_LEAK a second, so it takes a burst to break it: `breakAt` at
// once, or fire well over the leak for a few seconds (a steady stream under the leak never does). Broken, it stays down
// DOME_DOWN, charging over its last DOME_CHARGE (the view's flicker), then comes back unstrained (while any source
// stands), but never onto one of your side: while you or a wingman is under it, it waits, charged. Each source dying
// drains its own line for LINE_DRAIN (the view dims the dome a step); the last one's drained, it drops for good,
// whether it stood or was broken. Pure: the world calls these.

export const DOME_BREAK = 300;  // the strain that breaks a dome, at sector 1's hull (scaled as the enemies' hull is)…
export const DOME_LEAK = 85;    // …leaking away this much a second (unscaled: a maxed primary's few seconds stay a few)
export const DOME_DOWN = 10;    // seconds a broken dome stays down…
export const DOME_CHARGE = 2.5; // …the last of them charging, flickering back
export const LINE_DRAIN = 0.6;  // seconds a dead generator's line takes to go dark, out to its dome, before it falls

/**
 * A standing dome over `center` (on the ground) of `radius`, powered by `sources` (`[{ id, from, roof }]`: each a ship's
 * id, where its line starts and, for one on a roof, the roof it runs over: see render/domes.js), breaking at DOME_BREAK
 * times `hull` (the sector's hull scaling, see run.js difficulty). `yours`, set by the world: your base's, which stops the attackers' fire and ships and lets yours through. `targets`, the ids of the targets it covers (the world
 * sets them). Each source carries `lost` and `fall`, its line's drain.
 */
export const createDome = (center, radius, sources, hull = 1) => ({
  center, radius, yours: false, sources: sources.map(({ id, from = null, roof = null }) => ({ id, from, roof, lost: false, fall: 0 })), targets: [],
  up: true, strain: 0, breakAt: DOME_BREAK * hull, leak: DOME_LEAK, down: 0, lost: false, fall: 0,
});

/** The ids of `dome`'s standing sources, in order. */
export const liveSources = (dome) => dome.sources.filter((s) => !s.lost).map((s) => s.id);

/** `damage` of your side's fire stopping at `dome`: its strain, if it stands; true when this breaks it. */
export function strainDome(dome, damage) {
  if (!dome.up || dome.lost) return false;
  dome.strain += damage;
  if (dome.strain < dome.breakAt) return false;
  dome.up = false;
  dome.strain = 0;
  dome.down = DOME_DOWN;
  return true;
}

/**
 * `dome`'s source `id` is gone: its line drains; the last one gone, the dome falls once it has (see stepDome). True
 * when that was its last. Once a source.
 */
export function powerLost(dome, id) {
  const source = dome.sources.find((s) => s.id === id);
  if (!source || source.lost) return false;
  source.lost = true;
  source.fall = LINE_DRAIN;
  if (dome.sources.some((s) => !s.lost)) return false;
  dome.lost = true;
  dome.fall = LINE_DRAIN;
  return true;
}

/**
 * `dome` over `dt`, `occupied` while the player or a wingman is under it: its strain leaks; a broken one counts down
 * and comes back ('back') once clear; a lost one falls ('down') as its line goes dark. Otherwise null.
 */
export function stepDome(dome, dt, occupied) {
  for (const s of dome.sources) if (s.fall > 0) s.fall = Math.max(0, s.fall - dt);
  if (dome.lost) {
    if (dome.fall <= 0) return null;
    dome.fall = Math.max(0, dome.fall - dt);
    if (dome.fall > 0) return null;
    dome.up = false;
    dome.down = 0;
    return 'down';
  }
  if (dome.up) {
    dome.strain = Math.max(0, dome.strain - dome.leak * dt);
    return null;
  }
  dome.down = Math.max(0, dome.down - dt);
  if (dome.down > 0 || occupied) return null;
  dome.up = true;
  return 'back';
}

/** How far a broken dome is through its charge: 0 until its last DOME_CHARGE seconds, 1 once it waits to come back. */
export const chargeOf = (dome) => (dome.up || dome.lost ? 0 : Math.min(1, Math.max(0, 1 - dome.down / DOME_CHARGE)));
