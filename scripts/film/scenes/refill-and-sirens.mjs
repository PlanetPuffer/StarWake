// Rockets coming back in sight (sim/vehicles.js) and Cairn's calmer sirens (render/base/mood.js, lights.js): both navies' great rockets and
// rocket racks fire and fill up again, time sped up where said, and an attack on Cairn begins by day and by night.
//
//   npm run film -- refill-and-sirens <out folder> [--stills]
import { attackBase, f, groundWar, hour, inShip, overCairn, park, run, sim, sw, tough, until, v } from '../kit.js';

const SEEDS = { greatrockets: 4242, rack: 4242 };
let fight, field, who = null, fast = 1;
const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const away = () => { f.position.copy(over(-300, 0, 500)); f.velocity.set(0, 0, 0); sw.input.fire = false; };
/** On for `most` seconds or till `done()`, every frame drawn, you out of their way. */
export function on(most, done = () => false) { for (let t = 0; t < most && !done(); t += 1 / 60) { away(); sw.advance(1 / 60); } }
/** Army `a`'s first `kind` that `fits`, waited for. */
export function find(kind, a, fits) {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker', 'seeker'] });
  groundWar('push', { n: 8, sectorSeed: SEEDS[kind] });
  fight = sim.groundFight;
  field = fight.field;
  sim.invincible = true;
  on(10);
  who = null;
  on(260, () => (who = fight.armies[a].driven.list.find((x) => x.kind === kind && x.ship.alive && fits(x)) ?? null));
  if (!who) throw new Error(`no ${kind} of army ${a} does so`);
  tough(who.ship, 50);
}
/** The place `far` before it, `up` over it and `off` to its side, never in the ground. */
export const by = (far, up, off) => { const p = who.ship.flight.position, s = Math.sin(who.yaw), c = Math.cos(who.yaw), x = p.x - s * far + c * off, z = p.z - c * far - s * off; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 5), z); };
export const vehicle = () => who;
const on_it = (up = 7) => who.ship.flight.position.clone().add(v(0, up, 0));
/** It, from `at`; the sim goes `times` as fast while `while_()` holds. */
const watched = (words, seconds, set, at, times = 1, while_ = () => true) => ({
  words, seconds, fov: 46, rigid: true, set: () => { set(); fast = times; }, eye: () => by(...at), at: () => on_it(),
  fly: () => { away(); if (while_()) on((fast - 1) / 60); },
});
const fired = () => who.salvo.mode !== 'set' && who.salvo.mode !== 'fire';
const rack = (side, a) => watched(`${side} rocket rack: fires, then fills up one rocket at a time (the wait at 4x speed)`, 6,
  () => find('rack', a, (x) => x.salvo.mode === 'set' && x.salvo.up < 0.5), [34, 30, 34], 4, fired);
const great = (side, a) => watched(`${side} great rockets: both go, then the wait at 9x speed. One back half way, the second shortly before it may fire`, 7,
  () => find('greatrockets', a, (x) => x.salvo.mode === 'set' && x.salvo.up > 0.8), [58, 30, 40], 9, fired);
const HIGH = () => park(v(-120, 620, -640));
const attack = (words, h) => ({
  words, seconds: 4.5, hud: 'comms', rigid: true, fov: 60, fly: HIGH,
  set: () => { attackBase({ how: 'fullport' }); hour(h); until(() => sim.time >= 1.5, 8); },
  eye: (u) => v(205, 330, 330).lerp(v(150, 310, 300), u), at: () => v(-10, 212, 60),
});

export const SCENES = {
  ours: great('The Compact\'s', 0),
  theirs: great('The Hegemony\'s', 1),
  rackours: rack('The Compact\'s', 0),
  racktheirs: rack('The Hegemony\'s', 1),
  day: attack('An attack on Cairn begins: one low beam a siren, for 8 seconds', 17),
  night: attack('The same by night', 23),
};
