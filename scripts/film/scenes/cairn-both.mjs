// One attack on Cairn fought on its ground and over it (src/sim/baseboth.js): the ground, the cruiser over it, the climb through the clouds, its gun from near while the comms tell of the ground, the dive back
// and the end. For a change to the crossing, to what is told of the place you left, or to the goal line.
import { attackBase, f, fight, nose, park, point, sim, sw, taken, v } from '../kit.js';
import { OUT, at as shootAt, before } from './cairn-space.mjs';

let foe = null;
const begin = (how = {}) => { attackBase({ n: 8, how: 'full', by: 'hegemony', kind: 'both', seed: 4265, ...how }); };
/** On to `done()`, you out of it all. */
function on(done, each = () => {}) {
  for (let i = 0; !done(); i++) {
    if (i > 24000) throw new Error(`never came: ${done}`);
    if (fight.inSpace) { f.position.copy(OUT().multiplyScalar(500)); f.velocity.setLength(1); } else park(v(0, 900, 1900));
    sw.input.fire = false;
    if (!fight.inSpace) fight.stands.tower.dmg.hull = fight.stands.tower.dmg.hullMax;
    each();
    sw.advance(1 / 30);
    taken();
  }
}
/** Through the clouds to the other place, flown there at once. */
function cross() {
  const was = fight.inSpace;
  for (let i = 0; fight.inSpace === was; i++) {
    if (i > 900) throw new Error('never crossed');
    if (was) dive(150); else climb(120);
    sw.advance(1 / 60);
    taken();
  }
}
const middle = () => { const [x, y, z] = sim.plan.planets[0].pos; return v(x, y, z); };
const climb = (speed) => { if (fight.inSpace) return; f.position.y = Math.max(f.position.y, sim.terrain.ceiling - 260); point(v(f.position.x, f.position.y + 400, f.position.z - 60)); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 1; };
const dive = (speed) => { if (!fight.inSpace) return; const to = middle(), down = to.clone().sub(f.position), high = down.length() - sim.plan.planets[0].radius; if (high > 420) f.position.addScaledVector(down.normalize(), high - 420); point(to); f.velocity.copy(nose()).multiplyScalar(speed); f.throttle = 1; };
const lens = () => fight.cruiser.parts.find((p) => p.role === 'breech' || p.role === 'keellens');
const tanks = () => fight.vehicles.filter((x) => x.ship.alive);
const face = (to, back, high) => { const p = to.clone(), out = v(p.x, 0, p.z).normalize(); f.position.copy(p).addScaledVector(out, -back).setY(p.y + high); point(p); f.velocity.copy(nose()).multiplyScalar(30); };

export const SCENES = {
  call: {
    words: 'One attack on Cairn, on the ground and above it', seconds: 6, seat: true,
    set: () => { begin(); on(() => fight.landings.length > 0 && fight.landings[0].phase === 'settle'); foe = fight.landings[0].ship; face(foe.flight.position, 330, 60); },
    fly: () => { f.throttle = 0.15; point(foe.flight.position); },
  },
  ground: {
    words: 'Stay down, and fight what lands', seconds: 7, seat: true,
    set: () => { begin(); on(() => tanks().length > 2 && fight.landings[0].phase === 'landed'); foe = tanks()[0].ship; face(foe.flight.position, 230, 70); },
    fly: (u) => { f.throttle = 0.1; if (!foe.alive) foe = tanks()[0]?.ship ?? foe; point(foe.flight.position); sw.input.fire = u > 0.15 && foe.alive; if (u > 0.5) foe.dmg.hull = Math.min(foe.dmg.hull, 4); },
  },
  up: {
    words: 'Their cruiser fires down on Cairn', seconds: 6, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 9); const c = fight.above.place; f.position.set(c.x * 0.06, 230, c.z * 0.06); point(c); f.velocity.copy(nose()).multiplyScalar(30); },
    fly: () => { f.throttle = 0.1; point(fight.above.place); },
  },
  climb: {
    words: 'Climb through the clouds, and you are above', seconds: 7, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 26 && tanks().length > 0); f.position.set(0, sim.terrain.ceiling - 250, 300); climb(95); },
    fly: () => { taken(); climb(95); },
  },
  gun: {
    words: 'Break its gun, while Cairn holds the ground', seconds: 11, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 34 && fight.above.left < 10); cross(); on(() => fight.cruiser?.volley && fight.cruiser.wait < 5.4); for (const e of fight.fliers) e.alive = false; foe = lens(); before(foe, 520, 60); },
    fly: (u) => { if (foe.alive) shootAt(foe); else sw.input.fire = false; if (u > 0.6) foe.dmg.hull = Math.min(foe.dmg.hull, 3); },
  },
  dive: {
    words: 'Dive at Cairn, and you are back on the ground', seconds: 7, seat: true,
    set: () => { begin(); on(() => fight.above.here && fight.above.due < 20); cross(); on(() => fight.whereabouts().ground.vehicles > 0); dive(90); },
    fly: () => { taken(); dive(90); },
  },
  end: {
    words: 'Both places clear: Cairn stands', seconds: 7, seat: true,
    set: () => {
      begin();
      on(() => fight.dropsLeft() <= 1 && fight.wave === 2 && tanks().length > 0 && tanks().length < 4, () => { for (const { ship } of fight.landings) if (ship.alive && ship.lander && !ship.lander.cargo && !ship.landing) ship.alive = false; if (fight.above.marker) fight.above.marker.dmg.hull = 1; });
      foe = tanks()[0].ship; face(foe.flight.position, 240, 80);
    },
    fly: (u) => { f.throttle = 0.1; point(foe.flight.position); sw.input.fire = foe.alive; if (u > 0.3) for (const { ship } of tanks()) ship.dmg.hull = Math.min(ship.dmg.hull, 1); },
  },
};
