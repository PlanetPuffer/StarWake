// The attack on your base at its fullest, for what a step of it costs (baseperf.test.js, tools/stepcost.mjs, tools/simtrace.mjs), made of any
// checkout's own sim: `kit` is its `{ baseSim, baseWith (basefightkit.js), DT, controls (simkit.js), SPOTS (gen/baseplan.js) }`.

const FILLS = 480; // how long an attack may take to fill (s)
/** A gun for every spot, in turn those its zone takes; a dome, a rig and a smoke gun inside. */
const IN_ZONE = { inside: ['battery', 'flakbattery', 'mortar'], wall: ['fieldgun', 'flak', 'beamtower', 'pointdef'], outside: ['popup', 'rocketcarrier'], strip: ['flak'] };
const every = (spots) => ({
  ...Object.fromEntries(spots.map(({ id, zone }, i) => [id, [IN_ZONE[zone][i % IN_ZONE[zone].length], 3]])),
  i1: ['generator', 3], i2: ['repairrig', 3], i3: ['smokegun', 3],
});

/**
 * The attack of `seed` at its fullest, every defence a base can hold bought: eight fliers, two dropships still on their way down or just down, and
 * vehicles; null if it never fills in FILLS seconds.
 */
export function fullAttack({ baseSim, baseWith, DT, controls, SPOTS }, seed) {
  const sim = baseSim({ seed, sector: 16, base: { ...baseWith(every(SPOTS), { wall: 3 }), lots: { l1: { id: 'gunnery', level: 3 }, l2: { id: 'beacon', level: 3 } } } });
  const full = ({ fliers, landings, vehicles }) => fliers.length >= 7 && landings.some((k) => k.ship.alive && k.phase === 'glide') && vehicles.length > 0;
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
