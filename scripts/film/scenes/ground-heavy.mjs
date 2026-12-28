// The heavy hull of both navies and the wall of light it holds up, in the war on the strip: each near, the wall going up, fire stopped at it and
// a tank firing from behind it; then you before it: over it, round it, and through it. You fly for the Compact, their walls are the Hegemony's.
//
//   npm run film -- ground-heavy <out folder> [--stills]
import { eye, f, groundWar, inShip, nose, point, ride, sim, sw, tough, v } from '../kit.js';

const BEFORE = 24; // s they have been at it
let fight, field, who = null, path = null, spot = null;
const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const away = () => { f.position.copy(over(-300, 0, 500)); f.velocity.set(0, 0, 0); sw.input.fire = false; };
/** On for `most` seconds or till `done()`, every frame drawn, you out of their way. */
function on(most, done = () => false) { for (let t = 0; t < most && !done(); t += 1 / 60) { away(); sw.advance(1 / 60); } }
/** A battle `been` seconds old, another for each scene. */
function war(been = BEFORE) {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker', 'seeker'] });
  groundWar('push', { n: 5 });
  fight = sim.groundFight;
  field = fight.field;
  sim.invincible = true;
  on(been);
}
/** The shield vehicle of army `a` that `fits`, waited for. */
const find = (a, fits = () => true, been) => { war(been); on(240, () => (who = fight.armies[a].driven.list.find((x) => x.wall && x.ship.alive && fits(x)))); };
const mate = (x) => x.war.squad.all.find((o) => o.kind === 'tank' && o.ship.alive);
/** The place `far` before it (behind it under nought), `up` over it and `off` to its side, never in the ground. */
const by = (far, up, off) => { const p = who.ship.flight.position, s = Math.sin(who.yaw), c = Math.cos(who.yaw), x = p.x - s * far + c * off, z = p.z - c * far - s * off; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 5), z); };
const near = (words, seconds, a, fits, at, up = 3, been = BEFORE) => ({
  words, seconds, fov: 45, rigid: true, set: () => { find(a, fits, been); tough(who.ship, 20); }, fly: away, eye: () => by(...at), at: () => who.ship.flight.position.clone().add(v(0, up, 0)),
});
const packed = (x) => x.ship.flight.velocity.length() > 4 && x.ship.ai.out < 0.01;
/** The seat's camera behind you again, wherever you were put. */
function settle() {
  const p = f.position.clone(), way = nose().multiplyScalar(55);
  for (let i = 0; i < 40; i++) { f.position.copy(p); f.velocity.copy(way); sw.advance(1 / 60); }
  f.position.copy(p);
}
/** You before a wall of theirs that stands with a tank behind it, `strain` of the way to bursting. */
function before(strain, at, seconds, { mark = 'tank', tank = 1 } = {}) {
  find(1, (x) => x.wall.up && x.faces !== null && mate(x) && mate(x).ship.flight.position.distanceTo(x.ship.flight.position) < 70);
  tough(who.ship, mark === 'tank' ? 20 : 1);
  if (tank !== 1) tough(mate(who).ship, tank);
  who.wall.strain = strain * who.wall.breakAt;
  const p = who.ship.flight.position.clone(), yaw = who.yaw;
  path = (t) => { const [turn, far, up] = at(t), a = yaw + turn; const x = p.x - Math.sin(a) * far, z = p.z - Math.cos(a) * far; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 14), z); };
  spot = (mark === 'tank' ? mate(who).ship : who.ship);
  ride(path, 0); point(spot.flight.position); settle();
}
const flown = (seconds, from = 0.08, till = 1) => (u) => {
  f.position.copy(path(u * seconds));
  const p = spot.flight.position; // (it goes on to where that lay)
  point(v(p.x, p.y + 2, p.z));
  sw.input.fire = u > from && u < till;
};
const mix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, t)));

export const SCENES = {
  hegemony: near('The Hegemony\'s heavy hull', 4.5, 1, packed, [34, 17, 30], 3, 2),
  compact: near('The Compact\'s', 4.5, 0, packed, [34, 17, -30], 3, 2),
  up: near('Its arms swing out, and the wall goes up', 6, 1, (x) => x.ship.ai.out > 0.02 && x.ship.ai.out < 0.1, [62, 26, 44], 10, 0),
  stops: near('What comes at its front stops there', 6.5, 1, (x) => x.wall.up && x.wall.strain < 0.3 * x.wall.breakAt && x.war.squad.exchange, [46, 30, 62], 10),
  behind: near('Those behind it fire on', 5.5, 0, (x) => x.wall.up && mate(x) && x.war.squad.exchange && mate(x).aim?.e.alive && mate(x).wait < 0.8, [-88, 26, 26], 10),
  above: {
    words: 'Yours stops too. Go over it', seconds: 8, seat: true,
    set: () => before(0, (t) => [0.12, mix(190, 120, t / 7), mix(34, 128, (t - 2.6) / 2.4)], 8), fly: flown(8),
  },
  round: {
    words: 'Or round it: it turns slowly', seconds: 7, seat: true,
    set: () => before(0, (t) => [mix(0.5, 2.7, t / 5.5), 120, 40], 7, { mark: 'shield' }), fly: flown(7, 0.2),
  },
  through: {
    words: 'Or break it: ten seconds till it is back', seconds: 7, seat: true,
    set: () => before(0.35, (t) => [-0.1, mix(170, 115, t / 7), 36], 7, { tank: 1.5 }), fly: flown(7),
  },
};
