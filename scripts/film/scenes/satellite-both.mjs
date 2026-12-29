// Your satellite in an attack on Cairn fought above and below, and on its ground (src/sim/satellite.js createSatelliteFar): your ships up as you arrive, their cruiser's shot on it seen from the strip, the climb to it, the same shot from
// near, the great gun's line down on the tank you hit, its fall seen from Cairn, and the first marker after. For a change to any of these. In space alone: cairn-satellite.mjs.
import { SAT_SKY } from '../../../src/gen/satplan.js';
import { SAT_STANDS } from '../../../src/sim/basespace.js';
import { attackBase, f, fight, point, sim, sw, v } from '../kit.js';
import { climb, cross, on, tanks } from './cairn-both.mjs';

const { place: SAT, faces, up } = SAT_STANDS, OUT = () => v(...up), right = () => OUT().cross(faces).normalize();
/** A place in its own frame, over Cairn: across, up, and toward them. */
const off = (x, y, z) => v(...SAT).addScaledVector(right(), x).addScaledVector(OUT(), y).addScaledVector(faces, z);
/** Where it is in Cairn's sky, from `p`, `far` off. */
const inSky = (p, far = 1000) => v(0, 0, 0).setFromSphericalCoords(far, Math.PI / 2 - SAT_SKY.high, SAT_SKY.round).add(p);
const begin = (level = 4, how = {}) => { sw.satellite(level); attackBase({ n: 8, how: 'full', by: 'hegemony', kind: 'both', seed: 4265, ...how }); };
const still = (p, to) => { f.position.copy(p); point(to); f.velocity.setLength(1); f.throttle = 0; sw.input.fire = false; };
const STRIP = () => v(-120, 262, 420);
/** At the strip, high enough to see over the town, looking up past the tower at it, their cruiser by its side. */
const watch = (toward = 0) => still(STRIP(), inSky(STRIP()).lerp(fight.above ? fight.above.place.clone().normalize().multiplyScalar(1000).add(STRIP()) : inSky(STRIP()), toward).add(v(0, -170, 0)));
let foe = null;

/** From a tank to the eye: out from Cairn, turned a little so that the line comes down at one side of it. */
const back = (p) => v(p.x, 0, p.z).normalize().applyAxisAngle(v(0, 1, 0), -0.35);
const from = (ship, far, up) => ship.flight.position.clone().addScaledVector(back(ship.flight.position), far).add(v(0, up, 0));
/** A tank out in the open: no dropship near it, nor between it and the eye, and well out of the town. */
function open() {
  const clear = ({ ship: { flight: { position: p } } }) => Math.hypot(p.x, p.z) > 260 && fight.landings.every(({ ship }) => {
    const d = ship.flight.position.clone().sub(p).setY(0), along = d.dot(back(p));
    return d.length() > 80 && (along < 0 || along > 140 || d.addScaledVector(back(p), -along).length() > 60);
  });
  return tanks().find(clear)?.ship;
}

export const SCENES = {
  alert: {
    words: 'Your satellite sees them first: your ships are up as you arrive', seconds: 7, seat: true,
    set: () => { begin(); on(() => sim.time > 0.1); f.position.set(0, 400, 720); point(v(0, 330, 0)); f.velocity.setLength(60); }, fly: () => { f.throttle = 0.25; },
  },
  struck: {
    words: 'Their cruiser fires on the satellite before it fires on Cairn', seconds: 8, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 5); watch(0.42); }, fly: () => watch(0.42),
  },
  climb: {
    words: 'Climb through the clouds to stop the next shot', seconds: 7, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 30 && fight.sat.kept.struck > 0); f.position.set(0, sim.terrain.ceiling - 250, 300); climb(95); }, fly: () => climb(95),
  },
  above: {
    words: 'Up there, hit their gun as it takes aim on your satellite', seconds: 8, up: OUT, fov: 50,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 32 && fight.sat.kept.struck > 0); cross(); on(() => fight.cruiser?.volley && fight.cruiser.wait < 4); },
    fly: () => { f.position.copy(off(0, 700, 900)); f.velocity.setLength(1); }, eye: (u) => off(-330 + 50 * u, 120, -430), at: () => off(0, -20, 0),
  },
  great: {
    words: 'Level IV: hit a tank, and the great gun comes down on it', seconds: 9, fov: 50,
    set: () => { begin(); on(() => fight.sat.great.ready && !fight.landings.some((k) => k.phase === 'settle') && (foe = open())); for (const { ship } of tanks()) ship.dmg.hull = ship.dmg.hullMax; },
    fly: (u) => { still(from(foe, 420, 200), foe.flight.position); if (u > 0.3 && fight.sat.great.fired === 0) fight.mark(foe); },
    eye: (u) => from(foe, 160 - 20 * u, 46), at: () => foe.flight.position.clone().add(v(0, 24, 0)),
  },
  falls: {
    words: 'Broken, it comes down burning. You fix it after', seconds: 9, seat: true,
    set: () => { begin(1); on(() => fight.sat.left === 1 && fight.above.due < 2.2); watch(); }, fly: () => watch(),
  },
  next: {
    words: 'Then their shots are for Cairn', seconds: 7, seat: true,
    set: () => { begin(1); on(() => !fight.sat.whole && fight.above.marker && fight.above.due < 10); const p = fight.above.mark.pos, out = v(p.x, 0, p.z).normalize(); still(p.clone().addScaledVector(out, 210).setY(p.y + 70), p.clone().add(v(0, 70, 0))); },
    fly: () => { f.velocity.setLength(1); },
  },
};
