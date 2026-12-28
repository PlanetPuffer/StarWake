// The Compact's new hull with each of its mounts, and the rocket rack of both navies, in the war on the strip: each near, driving and firing; a salvo
// walking over a line of vehicles; then you in the fight, a rack of yours below you and one of theirs that you have hit. You fly for the Hegemony.
//
//   npm run film -- ground-vehicles <out folder> [--stills]
import { eye, f, groundWar, inShip, nose, point, ride, sim, sw, tough, v } from '../kit.js';

const BEFORE = 40; // s they have been at it
let fight, field, who = null, spot = null, path = null;
const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const uv = (e) => { const p = e.flight.position; return [field.at.u(p.x, p.z), field.at.v(p.x, p.z)]; };
/** On for `most` seconds or till `done()`, every frame drawn, you out of their way. */
function on(most, done = () => false) {
  for (let t = 0; t < most && !done(); t += 1 / 60) { f.position.copy(over(-300, 0, 500)); f.velocity.set(0, 0, 0); sw.input.fire = false; sw.advance(1 / 60); }
}
function war() {
  if (sim?.groundFight?.places) return;
  inShip('wayfarer', { side: 'hegemony', secondaries: ['seeker', 'seeker'] });
  groundWar('push', { n: 8 });
  fight = sim.groundFight;
  field = fight.field;
  on(BEFORE);
}
/** The first of army `a`'s `kind` that `fits`, waited for. */
const find = (a, kind, fits = () => true) => { war(); on(200, () => (who = fight.armies[a].driven.list.find((x) => x.kind === kind && x.ship.alive && fits(x)))); };
/** The place `far` behind it (ahead of it under nought), `up` over it and `off` to its side, never in the ground. */
const by = (far, up, off) => { const p = who.ship.flight.position, s = Math.sin(who.yaw), c = Math.cos(who.yaw), x = p.x + s * far + c * off, z = p.z + c * far - s * off; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 5), z); };
const away = () => { f.position.copy(over(-300, 0, 500)); f.velocity.set(0, 0, 0); };
const near = (words, seconds, a, kind, fits, at, up = 3) => ({
  words, seconds, fov: 45, rigid: true, set: () => { find(a, kind, fits); tough(who.ship, 20); eye.copy(by(...at)); }, fly: away, eye: () => by(...at), at: () => who.ship.flight.position.clone().add(v(0, up, 0)),
});
const drives = ({ ship }) => { const { squad, late } = ship.ai.war; return ship.flight.velocity.length() > 12 && squad.order === 'rush' && squad.left > 3.6 && late <= 0; };
const rises = (x) => x.salvo.mode === 'set' && !x.foe && x.ship.ai.out < 0.1;
/** The seat's camera behind you again, wherever you were put. */
function settle() {
  const p = f.position.clone(), way = nose().multiplyScalar(55);
  for (let i = 0; i < 40; i++) { f.position.copy(p); f.velocity.copy(way); sw.advance(1 / 60); }
  f.position.copy(p);
}

export const SCENES = {
  drives: near('The Compact\'s new hull, on four lift fans', 4, 1, 'tank', drives, [-27, 13, 21]),
  tank: near('Its tank', 4, 1, 'tank', (x) => x.ship.ai.war.squad.exchange && x.aim?.e.alive && x.wait > 0.4 && x.wait < 1, [21, 13, 22]),
  siege: near('Its siege gun', 5, 1, 'siegegun', (x) => x.lit > 1.9, [-30, 12, 28], 5),
  quick: {
    words: 'Its quick guns, at you', seconds: 5, fov: 58, rigid: true,
    set: () => {
      find(1, 'flaktank', (x) => x.ship.flight.velocity.length() < 1);
      tough(who.ship, 20);
      const [u, w] = uv(who.ship);
      path = (t) => over(u - 190, w - 90 + 34 * t, 0).setY(who.ship.flight.position.y + 105);
      for (let t = 0; t < 1.6; t += 1 / 60) { ride(path, 0); sw.advance(1 / 60); }
      
    },
    fly: (u) => ride(path, u * 5), eye: () => by(30, 16, -22), at: () => who.ship.flight.position.clone().lerp(f.position, 0.09).add(v(0, 1, 0)),
  },
  rack: near('The rocket rack: twelve, one after another, then empty', 6, 1, 'rack', rises, [-27, 13, 27], 6),
  walks: {
    words: 'Its salvo walks over a line', seconds: 6, fov: 55, rigid: true,
    set: () => {
      find(1, 'rack', rises);
      on(0.9);
      const p = who.ship.flight.position, way = who.over.clone().sub(p).setY(0).normalize(), side = v(-way.z, 0, way.x);
      spot = who.over.clone();
      eye.copy(spot).addScaledVector(side, 62).addScaledVector(way, 30);
      eye.y = Math.max(spot.y + 24, sim.terrain.surfaceAt(eye.x, eye.z) + 10);
    },
    fly: away, eye: () => eye, at: () => spot,
  },
  hegemony: near('The Hegemony has one too', 5, 0, 'rack', rises, [-30, 14, 26], 6),
  yours: {
    words: 'Yours, from the seat', seconds: 6, seat: true, hud: false,
    set: () => {
      find(0, 'rack', (x) => rises(x) && Math.abs(uv(x.ship)[1]) < 150);
      const [u, w] = uv(who.ship), y = who.ship.flight.position.y;
      path = (t) => over(u - 150 + 26 * t, w - 30 + 3 * t).setY(y + 62);
      ride(path, 0); point(over(u + 60, w + 5, 0)); settle();
    },
    fly: (u) => ride(path, u * 6),
  },
  hit: {
    words: 'Hit one, and the next salvo is for you', seconds: 9, seat: true,
    set: () => {
      find(1, 'rack', (x) => x.salvo.mode === 'pack' && x.salvo.timer < 4 && x.salvo.timer > 3);
      tough(who.ship, 30);
      const [u, w] = uv(who.ship), y = who.ship.flight.position.y;
      path = (t) => over(u - 175 + 5 * t, w + 40 - 9 * t).setY(y + 118 - 2 * t);
      ride(path, 0); point(who.ship.flight.position); settle();
    },
    fly: (u) => { f.position.copy(path(u * 9)); point(who.ship.flight.position.clone().add(v(0, 3, 0))); sw.input.fire = u < 0.6; },
  },
};
