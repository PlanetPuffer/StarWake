// The end of the road, the last duel's second half (src/sim/starwakerounds.js), from the seat: its five breaths, and its constellation's ends. For a change to how it fights there or shows it.
import { seedFor } from '../../../src/gen/scene.js';
import { f, inShip, nose, point, sector, sim, slow, steer, sw, v } from '../kit.js';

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
let turned = 0, fell = 0;
/** The chase from before you and aside, you and your violet self behind you in the picture. */
const behind = () => { const n = nose(), up = v(0, 1, 0), side = n.clone().cross(up).normalize(); return f.position.clone().addScaledVector(n, 17).addScaledVector(side, 13).addScaledVector(up, 7); };
/** A long bend, and a hard turn as it takes aim. */
function hunted() {
  hush();
  const g = road.again;
  if (g.mode === 'commits' && done !== g.chase) { done = g.chase; broke = now(); way = v(g.chase % 2 ? -1 : 1, 0.45, -0.25).applyQuaternion(f.quaternion).normalize(); }
  if (now() - broke < 1.3) { steer(f.position.clone().addScaledVector(way, 100), 0.08); f.throttle = 1; return; }
  turned += 1 / 60;
  steer(f.position.clone().addScaledVector(v(0.25 * Math.sin(turned * 0.8), 0.1, -1).applyQuaternion(f.quaternion), 100), 0.05);
  f.throttle = 0.8;
}
/** `seconds` of what has begun, before the picture opens. */
const skip = (seconds, fly) => { for (let t = 0; t < seconds; t += 1 / 60) { fly(); sw.advance(1 / 60); } };
/** Chase `k` of the three, a second before it takes aim. */
const chaseAt = (k) => () => {
  done = null;
  turned = 0;
  open('again', 2, 420, 260);
  const { again } = road, gains = [300 / 4.2, 240 / 3.4, 180 / 2.7][k];
  for (let t = 0; t < 4; t += 1 / 60) { again.t = 0; again.mode = 'rests'; again.on = 0; hunted(); sw.advance(1 / 60); }
  Object.assign(again, { mode: 'hunts', t: 0, chase: k, on: 1, gap: gains * 2.1 });
};
const between = () => road.again.position.clone().lerp(f.position, 0.62);
const loose = () => { const { stars } = road, n = stars.busy ? stars.stars.filter((s) => s.done).length >> 1 : 0; breaks(n > 0 ? n : null, n % 2 ? 1 : -1, 0.5, 0.7); };
/** After your violet self, the trigger held as it bears; at the last one hit is enough. */
function duelIt() {
  hush();
  const { twin } = road, to = twin?.alive ? twin : foe, { target, lead, hasLead } = sim.player, at = target === to && hasLead ? lead : to.flight.position;
  const gap = to.flight.position.distanceTo(f.position);
  point(f.position.clone().addScaledVector(nose().lerp(at.clone().sub(f.position).normalize(), 0.16), 100));
  f.throttle = gap > 45 ? 1 : 0.6;
  sw.input.boost = gap > 80;
  sw.input.fire = Boolean(twin?.alive) && at.clone().sub(f.position).angleTo(nose()) < 0.1;
  if (twin?.alive && sim.time - fell > 4.2) Object.assign(twin.dmg, { shield: 0, regenTimer: 9, hull: Math.min(twin.dmg.hull, 2) });
}
export const SCENES = {
  one: { words: 'Starfall: one shell', seconds: 3.4, seat: true, set: breath(0), fly: dodge() },
  two: { words: 'Two shells: go, and turn again', seconds: 4.8, seat: true, set: breath(1), fly: dodge(-1) },
  breathes: { words: 'A shell that breathes: wait for the third', seconds: 4.6, seat: true, set: breath(2), fly: dodge() },
  both: { words: 'Two that breathe', seconds: 4.9, seat: true, set: breath(3), fly: dodge(-1) },
  plain: { words: 'The constellation: fire runs along its lines', seconds: 4.8, seat: true, set: () => { open('plain'); skip(0.6, through); }, fly: through },
  bursts: { words: 'It bursts, star after star', seconds: 4.7, seat: true, set: () => { open('bursts', 1); skip(0.6, through); }, fly: through },
  charges: { words: 'Its stars tear loose and come', seconds: 4.9, seat: true, set: () => { done = null; open('charges', 3); skip(0.6, loose); }, fly: loose },
  last: { words: 'The last breath, inside a constellation', seconds: 5.4, seat: true, set: () => { breath(4)(); skip(0.8, hush); }, fly: dodge() },
  warm: { words: 'Stay warm', seconds: 6.8, seat: true, set: () => { open('warm', 1, 330, 20); road.step = () => null; }, fly: () => { hush(); const d = foe.flight.position.distanceTo(f.position); steer(foe.flight.position, 0.06); f.throttle = d > 75 ? 1 : 0.55; sw.input.boost = d > 190 && road.warm.t > 1.6; sw.input.fire = d < 170; } },
  again: { words: 'You, again', seconds: 2.7, eye: behind, at: between, hud: 'comms', set: chaseAt(0), fly: hunted },
  twice: { words: 'nearer', seconds: 2.6, eye: behind, at: between, hud: 'comms', set: chaseAt(1), fly: hunted },
  thrice: { words: 'and quicker', seconds: 2.5, eye: behind, at: between, hud: 'comms', set: chaseAt(2), fly: hunted },
  real: { words: 'Then it is real', seconds: 7.5, seat: true, set: () => { open('again', 2, 110, 25); fell = sim.time; Object.assign(road.again, { mode: 'gathers', t: 0, chase: 2 }); road.step = () => null; }, fly: duelIt },
};
