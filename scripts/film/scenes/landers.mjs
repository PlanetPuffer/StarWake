// The dropships of an attack on your base (src/gen/shipkit/dropships.js, src/sim/lander.js), each navy's: coming down, opening, letting its
// three out and shutting, by day and by night, a part shot off, and one shot down. For a change to how they look or land.
import { DROPSHIPS } from '../../../src/gen/shipkit/dropships.js';
import { attackBase, eye, f, fight, follow, from, keep, engage, point, round, sim, tough, until, v } from '../kit.js';

let k, shot;
/** `by`'s attack, flown till its first dropship is at `phase`. */
const land = (by, phase, more = {}) => { attackBase({ by, ...more }); keep(); until(() => fight.landings[0]?.phase === phase, 120); k = fight.landings[0]; tough(k.ship, 30); };
/** A point in the dropship's own frame. */
const about = (x, y, z) => v(x, y, z).applyQuaternion(k.ship.flight.quaternion).add(k.ship.flight.position);
const both = (name, make) => Object.fromEntries(['hegemony', 'compact'].map((by) => [`${by}-${name}`, make(by)]));

export const SCENES = {
  ...both('settles', (by) => ({ seconds: 7, cut: true, set: () => { land(by, 'glide'); until(() => k.t > 17, 40); }, eye: (u) => about(-95 + 20 * u, 14 - 10 * u, -88), at: () => k.ship.flight.position.clone() })),
  ...both('unloads', (by) => ({ seconds: 12, cut: true, set: () => land(by, 'unload'), eye: (u) => about(-52 + 20 * u, 4 + 8 * u, -92 - 14 * u), at: () => about(0, -8, -24) })),
  ...both('seat', (by) => ({
    seconds: 7, cut: true, hud: 'all',
    set: () => { land(by, 'glide'); until(() => k.t > 11, 40); tough(k.ship, 1 / 30); from(k.ship.flight.position, 420, 40, 60); point(k.ship.flight.position); eye.copy(f.position).add(v(0, 16, 50)); },
    fly: () => { if (k.ship.alive) engage(k.ship); }, eye: () => follow(20, 8), at: () => f.position.clone().lerp(k.ship.flight.position, 0.5),
  })),
  ...both('torn', (by) => ({
    seconds: 5, cut: true, set: () => { land(by, 'glide'); until(() => k.t > 14, 40); shot = new Set(); },
    fly: (u) => {
      const name = by === 'compact' ? (u > 0.5 ? 'deck' : u > 0.15 ? 'fan' : null) : u > 0.5 ? 'jaw' : u > 0.15 ? 'engine' : null;
      if (!name || shot.has(name)) return;
      shot.add(name);
      const { at } = DROPSHIPS[by].targets[name], p = about(...at), side = about(at[0] * 2.4 || 0, at[1] - (at[0] ? 0 : 40), at[2] - (name === 'jaw' ? 60 : 0)), vel = p.clone().sub(side).setLength(900);
      k.ship.dmg.shield = 0;
      sim.projectiles.spawn({ pos: side, vel, damage: 0.42 * k.ship.dmg.hullMax, life: 0.3, radius: 1, owner: 'player' });
    },
    eye: () => about(-110, 22, -95), at: () => k.ship.flight.position.clone(),
  })),
  ...both('downed', (by) => ({
    seconds: 7, cut: true, set: () => { land(by, 'settle'); tough(k.ship, 1 / 30); },
    fly: (u) => { if (u > 0.15 && k.ship.alive) sim.projectiles.spawn({ pos: about(0, 60, 0), vel: about(0, -900, 0).sub(k.ship.flight.position), damage: 1e6, life: 0.3, radius: 1, owner: 'player' }); },
    eye: () => round(k.ship.flight.position, 130, 30, 0.6), at: () => k.ship.flight.position.clone().setY(k.ship.flight.position.y - 20),
  })),
};
