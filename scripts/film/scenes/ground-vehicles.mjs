// The light vehicles of the two navies in the war on the strip, each close by: driving, firing, wrecked.
//
//   npm run film -- ground-vehicles <out folder> [--stills]
import { eye, f, groundWar, sim, sw, v } from '../kit.js';

let fight, field;
const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
/** The war begun, `most` seconds on or till `done()`, you out of its way over your own end. */
function on(most, done = () => false) {
  if (!sim?.groundFight?.places) { groundWar('push', { n: 8 }); fight = sim.groundFight; field = fight.field; }
  for (let t = 0; t < most && !done(); t += 1 / 60) { f.position.copy(over(-300, 0, 500)); f.velocity.set(0, 0, 0); sw.input.fire = false; sw.advance(1 / 60); }
}
let who = null;
/** The first of army `a`'s `kind` that `fits`, waited for. */
const find = (a, kind, fits = () => true) => { on(200, () => (who = fight.armies[a].driven.list.find((x) => x.kind === kind && x.ship.alive && fits(x)))); };
/** The eye `far` from it, `up` over it and `off` to its side, ahead of it if `far` is under nought. */
const by = (far, up, off) => () => { const p = who.ship.flight.position, s = Math.sin(who.yaw), c = Math.cos(who.yaw); return v(p.x + s * far + c * off, p.y + up, p.z + c * far - s * off); };
const shot = (words, a, kind, fits, [far, up, off], seconds = 4) => {
  const at = by(far, up, off);
  return { words, seconds, fov: 45, rigid: true, set: () => { on(1); find(a, kind, fits); eye.copy(at()); }, fly: () => { f.position.copy(over(-300, 0, 500)); f.velocity.set(0, 0, 0); }, eye: at, at: () => who.ship.flight.position };
};
const drives = (x) => x.ship.flight.velocity.length() > 6, fires = (x) => x.aim && x.ship.ai.charge > 0.5, digs = (x) => x.ship.ai.charge > 0.1;
export const SCENES = {
  heavydrives: shot('Hegemony rack', 1, 'rack', drives, [-28, 15, 22]),
  rackfires: shot('Compact rocket rack', 0, 'rack', (x) => x.salvo.mode === 'set', [-40, 22, 34], 5),
  heavyfires: shot('Hegemony rocket rack', 1, 'rack', (x) => x.salvo.mode === 'set', [36, 20, 40], 5),
  compactdrives: shot('Compact tank', 0, 'tank', drives, [-26, 15, 22]),
  compacttank: shot('Compact tank fires', 0, 'tank', fires, [-24, 12, 20]),
  compactsiege: shot('Compact siege gun', 0, 'siegegun', digs, [-30, 14, 26]),
  compactquick: shot('Compact quick guns', 0, 'flaktank', () => true, [-26, 14, 20]),
};
