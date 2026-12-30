// One attack on Cairn fought on its ground and over it (src/sim/baseboth.js): the ground, the cruiser over it, the climb through the clouds, its gun from near while the comms tell of the ground, the dive back
// and the end. For a change to the crossing, to what is told of the place you left, or to the goal line.
import { attackBase, f, fight, nose, park, point, sim, sw, taken, v } from '../kit.js';
import { OUT, at, before } from './cairn-space.mjs';

let foe = null;
const begin = (how = {}) => { attackBase({ n: 8, how: 'full', by: 'hegemony', kind: 'both', seed: 4265, ...how }); };
/** On to `done()`, you out of it all. */
export const on = (done, each) => {
  for (let i = 0; !done(); i++) {
    if (i > 24000) throw new Error(`never came: ${done}`);
    if (fight.inSpace) { f.position.copy(OUT().multiplyScalar(500)); f.velocity.setLength(1); } else park(v(0, 900, 1900));
    sw.input.fire = false;
    if (!fight.inSpace) fight.stands.tower.dmg.hull = fight.stands.tower.dmg.hullMax;
    each?.();
    sw.advance(1 / 30);
    taken();
  }
};
/** Through the clouds to the other place, flown there at once. */
export function cross() {
  const was = fight.inSpace;
  for (let i = 0; fight.inSpace === was; i++) {
    if (i > 900) throw new Error('never crossed');
    if (was) dive(150); else climb(120);
    sw.advance(1 / 60);
    taken();
  }
}
const middle = () => { const [x, y, z] = sim.plan.planets[0].pos; return v(x, y, z); };
export const climb = (speed) => { if (fight.inSpace) return; f.position.y = Math.max(f.position.y, sim.terrain.ceiling - 260); point(v(f.position.x, f.position.y + 400, f.position.z - 60)); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 1; };
const dive = (speed, from = 420) => { if (!fight.inSpace) return; const to = middle(), down = to.clone().sub(f.position), high = down.length() - sim.plan.planets[0].radius; if (high > from) f.position.addScaledVector(down.normalize(), high - from); point(to); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 1; };
const lens = () => fight.cruiser.parts.find((p) => p.role === 'breech' || p.role === 'keellens');
export const tanks = () => fight.vehicles.filter((x) => x.ship.alive);
const face = (to, back, high) => { const p = to.clone(), out = v(p.x, 0, p.z).normalize(); f.position.copy(p).addScaledVector(out, -back).setY(p.y + high); point(p); f.velocity.copy(nose()).multiplyScalar(30); };

/** Still over the ground outside of `ship`, looking at it with the town behind. */
const over = (ship) => { face(ship.flight.position, -150, 62); f.velocity.setLength(1); f.throttle = 0; };

export const SCENES = {
  call: {
    words: 'One attack on Cairn, on the ground and above it', seconds: 5, seat: true,
    set: () => { begin(); on(() => fight.landings.length > 0 && fight.landings[0].phase === 'settle'); foe = fight.landings[0].ship; face(foe.flight.position, 330, 60); },
    fly: () => { f.throttle = 0.15; point(foe.flight.position); },
  },
  ground: {
    words: 'Stay down, and fight what lands', seconds: 6, seat: true,
    set: () => { begin(); on(() => tanks().length > 2 && fight.landings[0].phase === 'landed'); foe = tanks()[0].ship; over(foe); },
    fly: (u) => { if (!foe.alive) foe = tanks()[0]?.ship ?? foe; over(foe); sw.input.fire = u > 0.15 && foe.alive; if (u > 0.5) foe.dmg.hull = Math.min(foe.dmg.hull, 4); },
  },
  up: {
    words: 'Their cruiser fires down on Cairn', seconds: 6, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 9); const c = fight.above.place; f.position.set(c.x * 0.06, 230, c.z * 0.06); point(c); f.velocity.setLength(1); },
    fly: () => { f.throttle = 0; f.velocity.setLength(1); point(fight.above.place); },
  },
  climb: {
    words: 'Climb through the clouds, and you are above', seconds: 7, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 26 && tanks().length > 0); f.position.set(0, sim.terrain.ceiling - 250, 300); climb(95); },
    fly: () => { taken(); climb(95); },
  },
  gun: {
    words: 'Break its gun, and their cruiser leaves', seconds: 15, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 34 && fight.above.left < 10); cross(); on(() => fight.cruiser?.volley && fight.cruiser.wait < 5.4); for (const e of fight.fliers) e.alive = false; foe = lens(); before(foe, 520, 60); },
    fly: (u) => { if (foe.alive) at(foe); else { sw.input.fire = false; f.throttle = 0; f.velocity.setLength(1); } if (u > 0.25) foe.dmg.hull = Math.min(foe.dmg.hull, 3); },
  },
  dive: {
    words: 'Dive at Cairn, and you are back on the ground', seconds: 8, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 20); cross(); on(() => fight.whereabouts().ground.vehicles > 0); dive(210, 1000); },
    fly: () => { taken(); dive(210, 1000); },
  },
  end: {
    words: 'Both places clear: Cairn stands', seconds: 7, seat: true,
    set: () => { // the last of their tanks, all else of it done with
      begin();
      on(() => fight.above.settled && fight.whereabouts().above.drops === 0 && tanks().length > 0 && fight.landings.every((k) => k.out || !k.ship.alive));
      for (const { ship } of fight.landings) ship.alive = false;
      for (const e of fight.fliers) e.alive = false;
      const [last, ...rest] = tanks().sort((a, b) => b.ship.flight.position.length() - a.ship.flight.position.length());
      for (const { ship } of rest) ship.alive = false;
      foe = last.ship; over(foe);
    },
    fly: (u) => { if (foe.alive) over(foe); sw.input.fire = foe.alive && u > 0.1; if (u > 0.2) foe.dmg.hull = Math.min(foe.dmg.hull, 1); },
  },
};
