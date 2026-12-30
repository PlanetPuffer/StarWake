// The attack on your base at its fullest, for what a step of it costs (baseperf.test.js, tools/stepcost.mjs, tools/simtrace.mjs), and six
// whole ones to trace, made of any checkout's own sim: `kit` is its `{ baseSim, baseWith (basefightkit.js), DT, controls (simkit.js), SPOTS (gen/baseplan.js) }`.

const FILLS = 480; // how long an attack may take to fill (s)
/** A gun for every spot, in turn those its zone takes; a dome, a rig and a smoke gun inside. */
const IN_ZONE = { inside: ['battery', 'flakbattery', 'mortar'], wall: ['fieldgun', 'flak', 'beamtower', 'pointdef'], outside: ['popup', 'rocketcarrier'], strip: ['flak'] };
const every = (spots) => ({
  ...Object.fromEntries(spots.map(({ id, zone }, i) => [id, [IN_ZONE[zone][i % IN_ZONE[zone].length], 3]])),
  i1: ['generator', 3], i2: ['repairrig', 3], i3: ['smokegun', 3],
});

/**
 * The attack of `seed` at its fullest, a siege, every defence a base can hold bought: seven or eight fliers, a dropship still on its way down, vehicles, and most guns
 * with something to fire at; null if it never fills in FILLS seconds. `posts`: its outposts, as the save has them.
 */
export function fullAttack({ baseSim, baseWith, DT, controls, SPOTS }, seed, posts = {}) {
  const sim = baseSim({ seed, sector: 16, size: 'siege', base: { ...baseWith(every(SPOTS), { wall: 3 }), lots: { l1: { id: 'gunnery', level: 3 }, l2: { id: 'beacon', level: 3 } }, posts } });
  const full = ({ fliers, landings, vehicles, guns }) => fliers.length >= 7 && guns.guns.filter((g) => g.ship.ai.quarry).length > 14 && landings.some((k) => k.ship.alive && k.phase === 'glide') && vehicles.length > 0;
  for (let i = 0; !full(sim.baseFight); i++) {
    if (i > FILLS / DT) return null;
    for (const e of [...sim.baseFight.fliers, ...sim.baseFight.landings.map((k) => k.ship), ...sim.baseFight.vehicles.map((v) => v.ship)]) { e.dmg.hull = e.dmg.hullMax; e.dmg.shield = e.dmg.shieldMax; }
    const { guns, vehicles } = sim.baseFight; // it is neither lost nor worn down before it fills, and there is room for the next lot's vehicles
    for (const { dmg } of [...sim.standing, ...guns.guns.map((g) => g.ship)]) dmg.hull = dmg.hullMax;
    for (const v of vehicles.slice(6)) v.ship.alive = false;
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  sim.baseFight.stands.tower.dmg.hull *= 0.49;
  for (let i = 0; i < 60; i++) sim.step(DT, controls(sim));
  sim.drainEvents();
  return sim;
}

/** The first attack after seed `after` that `fill(seed)` gets full, `{ seed, sim }`: which do changes with the land, so they are never listed by hand. */
export function nextFilling(fill, after = 0) {
  for (let seed = after + 1; seed <= after + 20; seed++) {
    const sim = fill(seed);
    if (sim) return { seed, sim };
  }
  throw new Error(`no attack of seeds ${after + 1} to ${after + 20} fills`);
}

/**
 * The six attacks simtrace.mjs flies from their start: both navies' at each sector an attack's size changes at. Their pilot fights from `fights` (s) on:
 * the first squads come ashore and through the wall, then the base's guns turn to whom he hits.
 */
export const TRACED = Object.freeze({
  seconds: 200, fights: 100, attacks: [['compact', 'hegemony'], ['hegemony', 'compact']].flatMap(([side, by]) => [5, 8, 12].map((sector) => Object.freeze({ side, by, sector }))),
});
/**
 * One of those by its `seed`, the average hands at the stick (`sim.benchPilot`): on the base a pilot usually has four sectors before, two ships at
 * least on it, its walls worn, so that one falls, and a trade port of level `port`. `kit` has the checkout's own `{ baseSim, usualAt }` (basefightkit.js), `{ HANDS, defender }`
 * (basepilots.js), `mergeLoadout` (sim/loadout.js) and `{ shipStats, startingProgress, trackIds }` (sim/progress.js).
 */
export function tracedAttack({ baseSim, usualAt, HANDS, defender, mergeLoadout, shipStats, startingProgress, trackIds }, { side, by, sector, port = 0 }, seed) {
  const hands = HANDS.average, { level } = hands, base = usualAt(sector - 4), id = 'wayfarer', start = startingProgress(seed);
  const ship = shipStats({ ...start, side, fleet: { ...start.fleet, [id]: { secondarySlots: 1, moduleSlots: 1, tracks: Object.fromEntries(trackIds(id).map((t) => [t, level])) } } }, id);
  const loadout = mergeLoadout({ primary: { id: 'pulse', level }, secondaries: [{ id: 'seeker', level }], shield: { id: 'standard', level }, modules: [] });
  const sim = baseSim({ seed, sector, side, by, ship, loadout, base: { ...base, ...(port && { port: { level: port } }), ships: base.ships?.length ? base.ships : [{ ship: 'wayfarer', level: 1, look: 0 }, { ship: 'interceptor', level: 1, look: 1 }] } });
  for (const { stand, dmg } of sim.standing) if (stand.kind === 'wall') dmg.hull /= 4;
  const fly = defender(hands, seed);
  sim.benchPilot = (s) => { const c = fly(s); return s.time < TRACED.fights ? { ...c, fire: false, secondary: false } : c; };
  return sim;
}
