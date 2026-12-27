// What shows how sharp and how steady a picture is, for a change to how many pixels are drawn or how edges are smoothed: a
// fight from your seat, a slow turn past a capital ship, and low over your base. Film two builds with it at the density of a
// dense display (`--ratio 2`) and lay one beside the other.
//
//   npm run film -- sharpness <out> --ratio 2 [--html x.html]
import { engage, f, point, raid, run, sector, sim, sw, v } from '../kit.js';

let ship, near;
const side = (u) => { const t = 0.5 + 0.5 * u; return ship.flight.position.clone().add(v(Math.sin(t) * 330, 70, Math.cos(t) * 330).applyQuaternion(ship.flight.quaternion)); };

export const SCENES = {
  fight: {
    words: '', seconds: 9, seat: true,
    set: () => { sector(9, { sectorSeed: 29 }); run(6); near = null; },
    fly: () => {
      if (!near?.alive) near = sim.enemies.filter((e) => e.alive && !e.friendly).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0];
      if (near) engage(near); else sw.input.fire = false;
    },
  },
  capital: {
    words: '', seconds: 10,
    set: () => { raid(); ship = sim.capitals[0]; run(8); },
    fly: () => { f.position.copy(ship.flight.position).add(v(0, 900, 0)); f.velocity.set(0, 0, 0); point(ship.flight.position); },
    eye: (u) => side(u), at: () => ship.flight.position.clone(),
  },
  base: {
    words: '', seconds: 7,
    set: () => { sw.showBase('full', 'low'); },
    fly: () => {},
    eye: (u) => v(260 - 60 * u, 190, 330 - 150 * u), at: (u) => v(60 * u, 60, -60),
  },
};
