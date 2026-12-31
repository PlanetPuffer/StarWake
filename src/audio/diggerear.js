// When the Bloom's diggers are heard (sim/digger.js; their sounds: digger.js): breaking out, thrown, landing and broken by their events; rolling, cutting, under the ground
// and drilling by how each stands, frame by frame, the nearest at each alone. A blade is heard as it comes down, so the knocks keep time with the ring that is seen.
import { DIGGER } from '../sim/digger.js';

const FIFTH = (2 * Math.PI) / 5;                       // radians of rim from one of its blades to the next
const WEIGHTS = [1, 0.35, 0.7, 0.2, 0.55];             // …and how heavily each comes down: no two alike
const ROLLS = 300, UNDER = 340, TEARS = 0.32, GRINDS = 0.6; // units a roll and a grind carry; s from one rip, one grind, to the next
const HOT = 8;                                         // s of drilling till its saw is at its highest
const DRILLS = Object.freeze({ least: 0.2 });          // how loud at the least a wall being drilled is, from anywhere: come here
const WORKS = new Set(['tips', 'cuts', 'rises']);

/** `heard` is createHearing's. `told(ev)`: a 'digger' event heard; `listen(sim)`, every frame. */
export function createDiggerEar(audio, heard) {
  const bladeOf = new Map(); // by id: which blade it last came down on
  let last = null, tears = 0, grinds = 0, drills = 0;
  const HEARD = {
    rises: (ev) => audio.diggerBreaks(heard(ev.pos)),
    out: (ev) => audio.diggerThrown(heard(ev.pos)),
    stands: (ev) => audio.diggerLands(heard(ev.pos)),
    dies: (ev) => audio.diggerDies(heard(ev.pos)),
  };
  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen(sim) {
      if (sim !== last) { last = sim; tears = grinds = drills = 0; bladeOf.clear(); }
      const fight = sim.baseFight;
      if (!fight?.packs || fight.over !== null) return;
      const you = sim.player.flight.position;
      let rolling = null, working = null, under = null, drilling = null;
      const nearer = (best, b) => (best && best.ship.flight.position.distanceTo(you) <= b.ship.flight.position.distanceTo(you) ? best : b);
      for (const { bells } of fight.packs) for (const b of bells) {
        if (!b.digger || !b.ship.alive) continue;
        const { phase, ship } = b;
        if (phase === 'rolls' || phase === 'goes') {
          const blade = Math.floor(b.roll / FIFTH), was = bladeOf.get(ship.id);
          bladeOf.set(ship.id, blade);
          if (was !== undefined && blade !== was && ship.flight.position.distanceTo(you) < ROLLS) rolling = nearer(rolling, b);
        } else if (WORKS.has(phase)) working = nearer(working, b);
        else if (phase === 'under') { if (ship.flight.position.distanceTo(you) < UNDER) under = nearer(under, b); }
        else if (phase === 'drills' && b.face >= 1 && ship.stun <= 0 && b.on?.alive) drilling = nearer(drilling, b);
      }
      const { time } = sim;
      if (rolling) audio.diggerRolls(WEIGHTS[((bladeOf.get(rolling.ship.id) % 5) + 5) % 5], heard(rolling.ship.flight.position));
      if (working && time >= tears) { tears = time + TEARS; audio.diggerTears(heard(working.ship.flight.position)); }
      if (under && time >= grinds) { grinds = time + GRINDS; audio.diggerGrinds(heard(under.ship.flight.position)); }
      if (drilling && time >= drills) { drills = time + DIGGER.bites; audio.diggerDrills(Math.min(1, drilling.t / HOT), heard(drilling.ship.flight.position, DRILLS)); }
    },
  };
}
