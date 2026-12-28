// The trade port on Cairn's cliff: its five levels one after another from one place, each with what it pays; its piers, cranes and carts from
// near by; the bulker coming into the great arch; the port at night; and raiders at it, its top level broken and the comms' line. The seconds are
// those of the traffic's round over the base with the port at V: node tests/tools/cairntraffic.mjs --states port5 --when.
import { attackBase, fight, hour, overCairn, park, roundAt, run, sim, until, v } from '../kit.js';
import { PORT_PAYS } from '../../../src/sim/base.js';

const AWAY = () => park(v(900, 320, 900)), NAMES = ['', 'I', 'II', 'III', 'IV', 'V'], SAYS = ['', 'One bay in the rock', 'Two bays', 'The first pier, and a harbour tower', 'Two floors, a pier each side', 'The great arch, four piers'];
const EYE = [95, 235, 760], LOOK = [92, 158, 400];
const seen = (words, seconds, { level = 5, h = 11, at = 0, eye, to = eye, look, fov = 46 }) => ({
  words, seconds, rigid: true, fov, fly: AWAY,
  set: () => { overCairn(`port${level}`); hour(h); AWAY(); roundAt(at); run(1); },
  eye: (u) => v(...eye).lerp(v(...to), u), at: () => v(...look),
});
const whole = (level) => seen(`Trade port, level ${NAMES[level]}. ${SAYS[level]}. Pays ${PORT_PAYS[level]} for a sector cleared`, 4.5, { level, at: 60, eye: EYE, look: LOOK });
const port = () => sim.standing.find((s) => s.stand.kind === 'port');

export const SCENES = {
  one: whole(1), two: whole(2), three: whole(3), four: whole(4), five: whole(5),
  piers: seen('Carts and cranes work the piers', 7, { at: 300, eye: [330, 196, 520], to: [300, 204, 500], look: [120, 165, 425], fov: 50 }),
  bulker: seen('The bulker comes into the great arch', 10, { at: 548, eye: [30, 205, 640], to: [60, 190, 600], look: [95, 160, 430], fov: 56 }),
  night: seen('At night', 6, { h: 23, at: 420, eye: [-40, 250, 700], to: [150, 235, 720], look: LOOK }),
  raid: {
    words: 'Now and then a raid goes for it. Hit, it pays a level less until fixed', seconds: 10, hud: 'comms', rigid: true, fov: 52, fly: AWAY,
    set() {
      attackBase({ how: 'fullport' });
      hour(11);
      until(() => fight.fliers.some((e) => e.raid && e.alive), 260);
      const to = port();
      to.dmg.hull = 100;
      for (const e of fight.fliers) if (e.raid) { e.raid = { ...e.raid, port: true, wait: 0, left: 9 }; e.raids = null; e.dmg.hull = e.dmg.hullMax = 1e5; }
      until(() => fight.fliers.some((e) => e.raids === to && e.flight.position.distanceTo(to.flight.position) < 330), 60);
    },
    eye: (u) => v(150 - 60 * u, 215, 700), at: () => v(98, 170, 400),
  },
};
