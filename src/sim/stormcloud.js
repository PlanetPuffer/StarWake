// A Storm Fort's Thunderhead (docs/superpowers/specs/2026-12-25-storm-fort-design.md, §8): it stops its ring and vents all its gas,
// a cloud that rolls out over the whole fight, calm only close round the fort. Lightning runs through the cloud down ways laid in
// glowing gas first, a turn to each great coil and every fourth to its spire, faster and faster, to one great strike out of the fort
// itself; then it is spent. The rules only: stormfortfight.js says when, render/stormcloud.js and stormlight.js draw it.
import { Vector3 } from 'three';

/**
 * It comes as the fort's hull falls to each of `at` (shares of it). Its cloud takes `vent` to roll out to `wide` from its middle, all but
 * its `eye`; while it hangs a shot from outside the bubble does only `shade` of what it would. Then come `turns` strikes, `first`
 * apart and by the end `last`; its great strike; and for `spent` its bubble is down and its coils cold, while the cloud `clears`.
 */
export const THUNDER = Object.freeze({ at: [1 / 3, 1 / 8], vent: 3, from: 200, wide: 840, eye: 285, shade: 0.3, turns: 11, first: 1.15, last: 0.6, spent: 6, clears: 3 });
/** A strike: its ways show for `tell` (at first, and by the last), then lightning runs down them, `width` to each side. The one through them is `long` each way, and there is one beside it, `beside` away. */
export const STRIKE = Object.freeze({ tell: [1.35, 1], damage: 15, width: 9, long: 250, beside: 150, fork: 150, fades: 0.55 });
/** The great strike: its ways follow them for `grow` and hold still for `hold`: one through them, and one for each great coil that stands round it, `apart` where they are; the others, of `rest` spread all round the fort, go where nobody is asked for. It does `damage` with all its coils, down to `least` of that with none. */
export const GREAT = Object.freeze({ grow: 1.1, hold: 1.6, damage: 32, least: 0.4, width: 13, apart: 125, rest: 11, fork: 170, fades: 1.1 });

const GOLD = 2.39996; // radians: turned by this each time, no way is like the last
const UP = new Vector3(0, 1, 0), _out = new Vector3(), _a = new Vector3(), _b = new Vector3(), _p = new Vector3();
const mix = (a, b, u) => a + (b - a) * Math.min(1, Math.max(0, u));
const ease = (u) => u * u * (3 - 2 * u);

/** How far out cloud `s` has rolled. */
export const cloudWide = (s) => mix(THUNDER.from, THUNDER.wide, ease(Math.min(1, s.t / THUNDER.vent)));
/** How thick it is, 0 to 1: as it comes up, and as it clears. */
export const cloudThick = (s) => Math.min(1, s.t / (0.6 * THUNDER.vent)) * (s.ended === null ? 1 : Math.max(0, 1 - (s.t - s.ended) / THUNDER.clears));
/** Whether its lightning has yet to end: its cloud shades the fort, and its round waits. */
export const storming = (s) => s !== null && s.ended === null;
/** Whether `p` is in the cloud and out of its eye. */
export function inCloud(ship, p) {
  const off = p.distanceTo(ship.flight.position);
  return off > THUNDER.eye && off < cloudWide(ship.ai.thunder);
}

export const beginThunder = (serial) => ({ t: 0, turn: 0, wait: THUNDER.vent, strikes: [], ended: null, serial });

/** Two ways square to `out` and to each other, into `_a` and `_b`. */
function square(out) {
  _a.crossVectors(out, Math.abs(out.y) > 0.9 ? _b.set(1, 0, 0) : UP).normalize();
  _b.crossVectors(out, _a).normalize();
}

/** Lays a limb of `s` from `from` along `way` for `long`, `kinks` pieces bent a little off its line: the next of its places, and where it ends. Never into the eye. */
function limb(ship, s, from, way, long, kinks, seed) {
  const middle = ship.flight.position;
  let was = from;
  for (let k = 1; k <= kinks; k++) {
    const piece = (s.limbs[s.n] ??= [new Vector3(), new Vector3()]), swing = 0.13 * (long / kinks) * (k < kinks ? 1 : 0.4);
    piece[0].copy(was);
    piece[1].copy(from).addScaledVector(way, (long * k) / kinks);
    piece[1].x += swing * Math.sin(seed * 3.1 + k * 2.3);
    piece[1].y += swing * Math.sin(seed * 1.7 + k * 4.1);
    piece[1].z += swing * Math.cos(seed * 2.3 + k * 3.7);
    const d = piece[1].distanceTo(middle), least = THUNDER.eye + 25;
    if (d < least) piece[1].sub(middle).multiplyScalar(least / Math.max(1, d)).add(middle);
    was = piece[1];
    s.n++;
  }
  return was;
}

/** A strike's way across the cloud through `at`, square to the way out so that it never runs into the eye, and its forks. */
function across(ship, s, at, seed) {
  const out = _out.copy(at).sub(ship.flight.position).normalize();
  square(out);
  const way = _a.clone().multiplyScalar(Math.cos(seed * GOLD)).addScaledVector(_b, Math.sin(seed * GOLD)), first = s.n;
  limb(ship, s, at, way, STRIKE.long, 2, seed);
  limb(ship, s, at, way.clone().negate(), STRIKE.long, 2, seed + 5);
  for (const [k, sign] of [[first, 1], [first + 2, -1]]) limb(ship, s, s.limbs[k][1].clone(), out.clone().addScaledVector(way, sign).normalize(), STRIKE.fork, 2, seed + 9 * sign);
}

/** The great strike `s` laid out of the fort through where it is for: one way there, and one for each of its coils round it. */
function outward(ship, s) {
  const middle = ship.flight.position, out = s.at.clone().sub(middle), far = Math.max(THUNDER.eye + 60, out.length()), end = THUNDER.wide - THUNDER.eye;
  square(out.normalize());
  const x = _a.clone(), y = _b.clone();
  s.n = 0;
  const lay = (way, seed) => {
    const from = middle.clone().addScaledVector(way, THUNDER.eye), last = limb(ship, s, from, way, end, 4, seed);
    limb(ship, s, from.lerp(last, 0.6), way.addScaledVector(x, 0.6 * Math.sin(seed)).addScaledVector(y, 0.6 * Math.cos(seed)).normalize(), GREAT.fork, 2, seed + 3);
  };
  lay(out.clone(), s.serial);
  for (let k = 0; k < s.arms; k++) {
    const a = (k * Math.PI) / 3 + s.serial;
    lay(out.clone().multiplyScalar(far).addScaledVector(x, GREAT.apart * Math.cos(a)).addScaledVector(y, GREAT.apart * Math.sin(a)).normalize(), s.serial + k + 1);
  }
  for (let k = 0; k < GREAT.rest; k++) { // …and the rest of the cloud all round
    const up = 1 - (2 * k + 1) / GREAT.rest, a = k * GOLD + s.serial, way = new Vector3(Math.sqrt(1 - up * up) * Math.cos(a), 0.8 * up, Math.sqrt(1 - up * up) * Math.sin(a)).normalize();
    if (way.dot(out) < 0.6) lay(way, s.serial + k + 20);
  }
}

/**
 * Its clock a step on, while the fort's mind is its own; whether it is over. `markOf()`: whom the next strike is for (null: nobody, and it lands off `near`); `wayTo(who, t)`: where
 * they will be; `coils`: its great coils, lost ones too; `did(what, who, pos)`; `serial()`: a new number.
 */
export function keepThunder(ship, dt, { markOf, near, wayTo, coils, did, serial }) {
  const s = ship.ai.thunder, middle = ship.flight.position;
  s.t += dt;
  for (const g of s.strikes) if (g.great && g.t < -GREAT.hold && g.who?.alive) { // it follows them, and then holds still
    g.at.copy(wayTo(g.who, GREAT.hold));
    outward(ship, g);
  }
  s.wait -= dt;
  if (s.wait > 0) return false;
  if (s.turn > THUNDER.turns) return true;
  const turn = s.turn++, great = turn === THUNDER.turns, u = turn / (THUNDER.turns - 1), own = great || turn % 4 === 3, part = own ? null : coils[(turn * 5) % coils.length];
  const tell = great ? GREAT.grow + GREAT.hold : mix(...STRIKE.tell, u);
  s.wait += great ? tell : mix(THUNDER.first, THUNDER.last, u) + (turn === THUNDER.turns - 1 ? tell : 0);
  if (!own && !(part.alive && !(part.stun > 0))) return false; // a lost coil's turn goes by
  const who = markOf(), k = serial(), at = who ? wayTo(who, tell).clone() : near.clone().sub(middle).normalize().add(_p.set(Math.sin(k * GOLD), 0.4 * Math.sin(k * 1.3), Math.cos(k * GOLD)).multiplyScalar(0.8)).setLength(430).add(middle); // with nobody in the cloud, about where you see it
  const off = at.distanceTo(middle), least = THUNDER.eye + 30;
  if (off < least) at.sub(middle).multiplyScalar(least / Math.max(1, off)).add(middle);
  const { width, fades, damage } = great ? GREAT : STRIKE, standing = coils.filter((c) => c.alive).length;
  const strike = { great, part, who, t: -tell, tell, at, limbs: [], n: 0, arms: standing, harm: great ? damage * mix(GREAT.least, 1, standing / coils.length) : damage, width, fades, struck: false, serial: k };
  if (great) outward(ship, strike);
  else {
    across(ship, strike, at, k);
    square(_out.copy(at).sub(middle).normalize());
    across(ship, strike, at.clone().addScaledVector(_a, STRIKE.beside * Math.cos(k * 1.9)).addScaledVector(_b, STRIKE.beside * Math.sin(k * 1.9)).addScaledVector(_out, 40), k + 0.35);
  }
  s.strikes.push(strike);
  did(great ? 'gather' : 'vein', who, great ? middle.clone() : at.clone());
  return false;
}

/** How near `p` comes to any way `s` has laid, less its width. */
export function clearOf(s, p) {
  let near = Infinity;
  for (let i = 0; i < s.n; i++) {
    const [a, b] = s.limbs[i], ab = _a.copy(b).sub(a), u = Math.min(1, Math.max(0, _b.copy(p).sub(a).dot(ab) / (ab.lengthSq() || 1)));
    near = Math.min(near, _b.copy(a).addScaledVector(ab, u).distanceTo(p));
  }
  return near - s.width;
}

/** Its strikes a step on: hanging, then lightning through whoever is on any of a strike's ways, once each. One whose coil was shot away before it struck comes to nothing. */
export function stepThunder(ship, dt, { damage, each, emit, radius }) {
  const { thunder } = ship.ai;
  thunder.strikes = thunder.strikes.filter((s) => s.t < s.fades && (s.struck || !s.part || s.part.alive));
  for (const s of thunder.strikes) {
    s.t += dt;
    if (s.t < 0 || s.struck) continue;
    s.struck = true;
    emit(s.great ? 'great' : 'strike', s.at.clone());
    each((o) => {
      const at = o.flight.position;
      if (ship.alive && at.distanceTo(ship.flight.position) > THUNDER.eye && clearOf(s, at) < radius(o)) damage(o, s.harm, at.clone(), _p.copy(s.at).sub(at).normalize().clone(), ship);
    });
  }
}
