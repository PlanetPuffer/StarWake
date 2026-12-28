// The end of the road, the last duel's second half (src/sim/starwakerounds.js), from the seat: its five breaths, and its constellation's ends. For a change to how it fights there or shows it.
import { seedFor } from '../../../src/gen/scene.js';
import { f, inShip, nose, sector, sim, slow, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
let foe, road, way = null, broke = -9;
const now = () => sim.time;
/** The duel past half its hull, its guns silent; the Starwake `far` before you and `off` aside, flying across; `what` of round `k` begun. */
function open(what, k = 0, far = 150, off = 60) {
  slow(1);
  sw.input.fire = sw.input.secondary = false;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: seedFor('belt', 11), boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0 } });
  sim.invincible = true;
  foe = sim.starwake.foe;
  road = sim.starwake.road;
  for (let s = 0; s < 6; s += 1 / 60) { steer(foe.flight.position, 0.05); f.throttle = 0.6; hush(); sw.advance(1 / 60); }
  clear();
  foe.flight.position.copy(f.position).addScaledVector(nose(), far).add(v(off, off * 0.5, 0).applyQuaternion(f.quaternion));
  foe.flight.quaternion.copy(f.quaternion).multiply(f.quaternion.clone().setFromAxisAngle(v(0, 1, 0), 2.4));
  foe.flight.velocity.copy(v(0, 0, -60).applyQuaternion(f.quaternion));
  sim.starwake.trail.born.fill(-Infinity);
  foe.dmg.hull = ([0.41, 0.32, 0.23, 0.14, 0.04][k] + 0.05) * foe.dmg.hullMax;
  road.round = k;
  road.begin(what, f);
  [way, broke] = [null, -9];
}
function clear() {
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  sim.projectiles.forEachActive((b) => sim.projectiles.kill(b));
  sim.spores.clear();
}
/** Its answers and guns held: one thing at a time in the picture. */
function hush() { sim.starwake.answers.gap = 1; sim.starwake.great.nextAt = Infinity; foe.kit.primary = null; foe.kit.secondaries = []; }
/** Straight on, and away to a side (`x`, `y`) for `lasts` s from when `when()` first holds; again for each `key`. */
let done = null;
function breaks(key, x, y, lasts = 1) {
  hush();
  if (key !== null && key !== done) { done = key; broke = now(); way = v(x, y, -0.55).applyQuaternion(f.quaternion).normalize(); }
  const on = now() - broke < lasts;
  sw.input.boost = on;
  if (on) steer(f.position.clone().addScaledVector(way, 100), 0.075);
  f.throttle = on ? 1 : 0.7;
}
const turning = () => { const { shells } = road.breath; for (let i = 0; i < 2; i++) if (shells[i].loose && !shells[i].over && shells[i].turned > 0.5) return `${road.breaths} ${i}`; return null; };
const breath = (k) => () => { done = null; open('breath', k); };
const dodge = (side = 1) => () => { const key = turning(); breaks(key, key?.endsWith('1') ? -side : side, 0.4); };
/** Off whichever star does its work next. */
function through() {
  hush();
  const { stars } = road, k = stars.busy ? stars.stars.findIndex((s, i) => !s.done && stars.t > stars.works(i) - 0.9) : -1;
  if (k < 0) { f.throttle = 0.7; return; }
  const off = f.position.clone().sub(stars.stars[k].at), n = nose(), lateral = off.addScaledVector(n, -off.dot(n));
  if (lateral.length() < 80) steer(f.position.clone().add(lateral.setLength(60)).addScaledVector(n, 80), 0.05);
  f.throttle = 1;
}
export const SCENES = {
  one: { words: 'Its breath: one shell', seconds: 4.2, seat: true, set: breath(0), fly: dodge() },
  two: { words: 'Two shells: go, and turn again', seconds: 5.6, seat: true, set: breath(1), fly: dodge(-1) },
  breathes: { words: 'A shell that breathes: wait for the third', seconds: 5, seat: true, set: breath(2), fly: dodge() },
  both: { words: 'Two that breathe', seconds: 6, seat: true, set: breath(3), fly: dodge(-1) },
  plain: { words: 'The constellation: fire runs along its lines', seconds: 6.5, seat: true, set: () => open('plain'), fly: through },
  bursts: { words: 'It bursts, star after star', seconds: 6, seat: true, set: () => open('bursts', 1), fly: through },
  charges: { words: 'Its stars tear loose and come', seconds: 6, seat: true, set: () => { done = null; open('charges', 3); }, fly: () => { const { stars } = road, n = stars.busy ? stars.stars.filter((s) => s.done).length >> 1 : 0; breaks(n > 0 ? n : null, n % 2 ? 1 : -1, 0.5, 0.7); } },
  last: { words: 'The last breath, inside a constellation', seconds: 7.6, seat: true, set: breath(4), fly: dodge() },
};
