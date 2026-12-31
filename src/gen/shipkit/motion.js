// What moves on a kit ship. A ship's `state` is what it is doing, eased: `pitch`, `yaw`, `roll` (-1 to 1, nose up, right,
// right wing down), `speed`, `boost`, `brake` (0 to 1), `kick` (its guns' recoil, 1 as a shot leaves), `spin` (how far
// round its barrels have turned), `act` (its own motion, by ship: 0 at rest), `hurt` (how badly it is, 0 to 1: a grown ship's flesh
// splits), `breath` (a Starwake's breath: 0 at rest, 1 held while a boost lasts, on to 2 as it settles, which is rest again), `tornR` and `tornL`
// (how many plates stand open on each of its wings, 0 to 6), `time` (the seconds that has been asked of it) and `turrets` ({ yaw, pitch, kick, load } each). Every
// moving part (kit.js `move`) stands where its `pose` puts it for that state; the vertex shader (render/kitmoves.js)
// does the rest.
import { Matrix4, Quaternion, Vector3, Vector4 } from 'three';
import { DEEP, PARTS, STOCKS } from './kit.js';

/** Seconds for each to come most of the way to what is asked of it: quick controls, slower doors. */
const EASE = Object.entries({ pitch: 0.07, yaw: 0.07, roll: 0.07, speed: 0.25, boost: 0.14, brake: 0.09, act: 0.12, hurt: 0.5, tornR: 0.4, tornL: 0.4 });
const STICK = new Set(['pitch', 'yaw', 'roll']);
const CALM = 0.4; // with less motion asked for, controls move this share of their travel

/** A ship nothing flies, its own motion at `act`. */
export const restState = (act = 0) => ({ pitch: 0, yaw: 0, roll: 0, speed: 0.5, boost: 0, brake: 0, kick: 0, spin: 0, act, hurt: 0, breath: 0, tornR: 0, tornL: 0, time: 0, turrets: Array.from({ length: 4 }, () => ({ yaw: 0, pitch: 0, kick: 0, load: 0 })) });

const BREATH = 1.1; // seconds for a breath to run out along the wings, and as long to settle
/** `breath` after `dt` seconds of a ship that is boosting, or is not: one begun always runs its whole way out and back. */
export function breathAfter(breath, boosting, dt) {
  if (breath === 0) return boosting ? dt / BREATH : 0;
  if (breath >= 1 && breath < 1 + 1e-9 && boosting) return 1;
  const on = breath + dt / BREATH;
  return breath < 1 && on >= 1 ? 1 : on >= 2 ? 0 : on;
}

/** What moves an attacker's vehicle (vehicles.js) besides: how far it has driven and how hard it does now (`drives`, 0 to 1), its coils, its belts, each barrel's kick, how far it is drawn in for the ride in a dropship (`tuck`), and a walker's legs and jets. */
export const DRIVEN = () => ({ charge: 0, walk: 0, drives: 0, feed: 0, jab: [0, 0, 0, 0, 0], stride: 0, low: 0, tuck: 0, jet: 0, feet: null });

/** `state` eased toward `want` over `dt` seconds, the same whatever the frame rate. `breathes`: it is alive, and moves at rest too. */
export function easeState(state, want, dt, calm = false, breathes = false) {
  for (const [k, time] of EASE) state[k] += ((want[k] ?? 0) * (calm && STICK.has(k) ? CALM : 1) - state[k]) * (1 - Math.exp(-dt / time));
  if ((want.act > 0 || breathes) && !calm) state.time += dt;
  state.breath = breathAfter(state.breath, !calm && want.boost > 0.3, dt); // (one under way when less motion is asked for settles)
  state.kick = want.kick ?? 0;
  state.spin = want.spin ?? 0;
  if (want.turrets) state.turrets = want.turrets;
  return state;
}

const _v = new Vector3(), _p = new Vector3(), _m = new Matrix4();
/** The moving `parts` of a ship as its shaders read them, stood by `set(state)`. */
export function createMoves(parts) {
  const fill = (make) => Array.from({ length: PARTS }, (_, k) => make(parts[k]));
  const uAt = fill((p) => new Vector4(...(p?.at ?? [0, 0, 0]), p?.on ?? -1)), uTurn = fill(() => new Quaternion()), uSlide = fill(() => new Vector4()), uSize = fill(() => new Vector3(1, 1, 1));
  const uStock = Array.from({ length: STOCKS }, () => 99); // the rounds each slot's rack holds, and the plates bolted on
  const other = {}, mirrored = parts.some((p) => p.mirror); // the state as a mirrored part sees it: left for right
  return {
    uniforms: { uAt: { value: uAt }, uTurn: { value: uTurn }, uSlide: { value: uSlide }, uSize: { value: uSize }, uStock: { value: uStock } },
    /** The rack of slot `slot` holds `count` rounds. */
    stock(slot, count) { uStock[slot] = count; },
    /** The part named `name` comes off the ship (`gone`), or is back on it. */
    hide(name, gone = true) { const k = parts.findIndex((p) => p.name === name); if (k >= 0) uAt[k].w = gone ? -9 : parts[k].on; return k; },
    /** Whether nothing is drawn of a corner on part `part` (-1 none) that is round `round` (0 none) of a rack: it has come off, or the round is spent. */
    gone(part, round) {
      if (round > 0 && (round - 1) % 16 >= uStock[Math.floor((round - 1) / 16)]) return true;
      for (let k = part, i = 0; i < DEEP && k >= 0; i++, k = uAt[k].w) if (uAt[k].w < -1.5) return true;
      return false;
    },
    /** Point `p` of what is drawn on part `part`, moved as the shader moves it (render/kitmoves.js `carry`), in place. */
    carry(p, part) {
      for (let k = part, i = 0; i < DEEP && k >= 0; i++, k = uAt[k].w) {
        const wide = 1 + uSlide[k].w * Math.max(0, p.z - uAt[k].z);
        _p.copy(uAt[k]);
        p.sub(_p).multiply(uSize[k]);
        p.x *= wide;
        p.y *= wide;
        p.add(uSlide[k]).applyQuaternion(uTurn[k]).add(_p);
      }
      return p;
    },
    /** All that `carry` does to a point on part `part`, as one matrix (`out`); null where it flares on the way, which is none. */
    standing(part, out = new Matrix4()) {
      out.identity();
      for (let k = part, i = 0; i < DEEP && k >= 0; i++, k = uAt[k].w) {
        if (uSlide[k].w !== 0) return null;
        _p.copy(uAt[k]);
        out.premultiply(_m.makeTranslation(-_p.x, -_p.y, -_p.z)).premultiply(_m.compose(_p.add(_v.copy(uSlide[k]).applyQuaternion(uTurn[k])), uTurn[k], uSize[k]));
      }
      return out;
    },
    set(state) {
      if (mirrored) {
        Object.assign(other, state);
        other.yaw = -state.yaw;
        other.roll = -state.roll;
        other.tornR = state.tornL;
        other.tornL = state.tornR;
      }
      for (let k = 0; k < parts.length; k++) {
        const p = parts[k];
        const { turn, slide, size, flare = 0 } = p.pose(p.mirror ? other : state), m = p.mirror ? -1 : 1;
        // A turn vector; its mirror image turns the other way about Y and Z.
        _v.set(turn?.[0] ?? 0, m * (turn?.[1] ?? 0), m * (turn?.[2] ?? 0));
        const angle = _v.length();
        uTurn[k].setFromAxisAngle(_v.divideScalar(angle || 1), angle);
        uSize[k].set(size?.[0] ?? 1, size?.[1] ?? 1, size?.[2] ?? 1);
        uSlide[k].set(slide ? m * slide[0] : 0, slide ? slide[1] : 0, slide ? slide[2] : 0, flare);
      }
    },
  };
}
