// The dropship of an attack on your base as the sim has it (gen/shipkit/dropships.js draws it): how far it is open, what is
// solid of it as it flies and as it stands open, and what is shot off it: a gun, an engine or a fan, its jaws, or its deck
// with all that rides on it. dropships.js flies it down and up, basefight.js says what it carries.
import { Quaternion, Vector3 } from 'three';
import { DROPSHIPS, STAGES } from '../gen/shipkit/dropships.js';
import { LANDER_RADIUS } from '../gen/shipplan.js';
import { hullOf } from './boss.js';

/** Seconds its hold takes to open, and to shut again before it lifts. */
export const OPENS = 1.5;
/** `act` as it stands on its legs, still shut. */
export const SHUT = STAGES.open[0];
/** Of its hull, what a part takes of the hits that land on it before it comes off. */
export const HOLDS = Object.freeze({ gun: 0.12, engine: 0.22, fan: 0.18, jaw: 0.3, deck: 0.4 });
const NEAR = 3; // units off a part a hit still counts for it
/** One engine or fan off, it flies this much slower and hangs this low on that side (radians); each more, as much again. */
const LIMPS = { slower: 0.2, hangs: 0.16 };
const DODGES = { yaw: 0.8, pitch: 0.28 }; // radians: a gun on its middle line does not fire this near straight ahead and this low while its jaw stands up before it
/** Which part lets its load out, by who built it: with that gone it neither opens nor shuts. */
export const RAMP = Object.freeze({ hegemony: 'jaw', compact: 'deck' });

const poses = ['flying', 'landed'], hulls = new Map();
/** Its solids by pose, `size` times as large, without what of `side`'s has come `off`. */
function hullFor(side, pose, off, size) {
  const { solids } = DROPSHIPS[side], key = `${side} ${size} ${pose} ${[...off].filter((name) => solids.of[pose][name]).sort()}`;
  if (!hulls.has(key)) hulls.set(key, hullOf({ boxes: [...solids.hull, ...(solids.room && pose === 'flying' && !off.has('deck') ? solids.room : []), ...solids[pose].filter((_, i) => ![...off].some((name) => solids.of[pose][name]?.includes(i)))].map((box) => box.map((v) => v * size)) }));
  return hulls.get(key);
}

/** `ship`, just made, is `side`'s dropship with `cargo` aboard (vehicles.js `load`): in the air, shut. It is as many times the drawing's size as its plan is. */
export function fitOut(ship, side, cargo) {
  ship.lander = { side, size: ship.plan.radius / LANDER_RADIUS, shielded: true, act: 0, pose: null, shed: 0, off: new Set(), took: {}, cargo, pace: 1, hang: new Quaternion(), hangs: new Quaternion() };
  setAct(ship, 0);
}

/** `ship` stands `act` of the way (dropships.js STAGES) from flying to landed and open. */
export function setAct(ship, act) {
  const { lander } = ship, { side, off, size } = lander, pose = poses[Number(act > (SHUT + 1) / 2)];
  lander.act = act;
  if (pose !== lander.pose || off.size !== lander.shed) [lander.pose, lander.shed, ship.hull] = [pose, off.size, hullFor(side, pose, off, size)];
  DROPSHIPS[side].guns.forEach(({ at }, n) => {
    const p = ship.pivots[n];
    p.out = off.has(`gun${n}`) || (side === 'hegemony' && at[0] === 0 && act > SHUT && !off.has('jaw') && Math.abs(p.yaw) < DODGES.yaw && p.pitch < DODGES.pitch);
  });
}

/** Whether `ship`'s shield fails now, shot through or let go as its hold begins to open: it has none after that. */
export function shieldFails(ship) {
  const { lander, dmg } = ship;
  if (!lander.shielded || (dmg.shield > 0 && lander.act <= SHUT)) return false;
  lander.shielded = false;
  dmg.shield = dmg.shieldMax = 0;
  return true;
}

const NOSE = new Vector3(0, 0, -1), _p = new Vector3(), _q = new Quaternion();
/** What of `ship` a hit at `pos` lands on that can come off it, or null. */
export function partAt(ship, pos) {
  const { side, size, pose, off } = ship.lander, { solids, targets } = DROPSHIPS[side];
  _p.copy(pos).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert()).divideScalar(size); // (as it is drawn)
  for (const [name, { at: [x, y, z], wide }] of Object.entries(targets)) if (name.startsWith('gun') && !off.has(name) && Math.hypot(_p.x - x, _p.y - y, _p.z - z) < wide + NEAR) return name;
  for (const [name, of] of Object.entries(solids.of[pose])) {
    if (!off.has(name) && of.some((i) => { const [x, y, z, a, b, c] = solids[pose][i]; return Math.abs(_p.x - x) < a + NEAR && Math.abs(_p.y - y) < b + NEAR && Math.abs(_p.z - z) < c + NEAR; })) return name;
  }
  return null;
}
/** `ship` without the engines or fans that are off it: its `pace` as it is flown down and up and its own speed after, and how it comes to `hang` as it is (`hangs`, now). */
function limp(ship) {
  const { lander, params } = ship, { targets } = DROPSHIPS[lander.side], gone = [...lander.off].filter((name) => name.startsWith('engine') || name.startsWith('fan'));
  const pace = Math.max(0.4, 1 - LIMPS.slower * gone.length), side = gone.reduce((sum, name) => sum + Math.sign(targets[name].at[0]), 0);
  ship.params = { ...params, maxSpeed: (params.maxSpeed * pace) / lander.pace };
  lander.pace = pace;
  lander.hang.setFromAxisAngle(NOSE, LIMPS.hangs * side);
}
/** `ship`, just fitted out, without the parts `off` of it: one that comes after you from the other place of an attack (basefight.js comeAfter). */
export function shedAgain(ship, off) {
  for (const name of off) ship.lander.off.add(name);
  limp(ship);
  setAct(ship, ship.lander.act);
}
const holdOf = (name) => HOLDS[Object.keys(HOLDS).find((kind) => name.includes(kind))];

/** A hit of `amount` on `ship`'s hull at `pos`: the part it brings off, or null. The hull has taken it whole besides. */
export function tear(ship, pos, amount) {
  const { lander } = ship, name = partAt(ship, pos);
  if (!name) return null;
  lander.took[name] = (lander.took[name] ?? 0) + amount;
  if (lander.took[name] < holdOf(name) * ship.dmg.hullMax) return null;
  lander.off.add(name);
  if (name.startsWith('engine') || name.startsWith('fan')) limp(ship);
  setAct(ship, lander.act); // its solids and its guns without it
  return name;
}
/** For the view, part `name` of `ship` as it is torn off: the moving parts it `takes`, where `from`, in the ship's frame, and at what `pos` in the world; `blows`, where what held it bursts (a deck's winches), and how big each is. */
export function tornFrom(ship, name) {
  const { side, size } = ship.lander, { takes, at, wide, torn = [at] } = DROPSHIPS[side].targets[name], placed = (p) => new Vector3().fromArray(p).multiplyScalar(size);
  const over = (p) => placed(p).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  return { takes, from: placed(at), pos: over(at), blows: torn.map(over), size: size * wide * 0.35 / Math.sqrt(torn.length) };
}
