// How a Ghost is drawn as it flies and hides (docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §2 and §6), for
// warshipview.js: what its rules have it do (sim/ghostfight.js) shown on its hull, its masts, doors and lamps, its veil,
// the short lines its engines leave while it can be seen, in the dark a wisp at each kick and the stars behind it bent, and
// before a jump the light of its veil running in from both ends, and a light where it will come out.
import * as THREE from 'three';
import { LINES } from '../gen/warships/ghost.js';
import { FADE, GUN_TELL, JUMP } from '../sim/ghostfight.js';
import { createExhaust } from './exhaust.js';
import { createJumpLight } from './jumplight.js';

const ENDS = 45;                 // its veil runs from this far ahead of its middle to this far behind it
const CREEPS = [0.15, 1];        // when in its fade the veil sets out, and has come all the way…
const GOES = [0.82, 1];          // …and when the last glimmer of it goes
const LIFTS = 0.8;               // it draws off forward over the first this long of a strike
const MEETS = [28, 0];           // before a jump its veil's lights run in from this far off its middle to here
const ENGINES_OUT = 0.5;         // its lines stop, and its fires are out, this far into the fade
const EDGE = [70, 50, 0.25];     // in the dark a faint edge of it shows from this near, at its most from here, this much of the veil
const GLINT = [0.3, 0.18];       // so long after a shot lands in the dark, this much of it shows
const BEND = { size: 34, most: 0.5, rise: 0.5 }; // the stars are bent within so far of its middle; the sine of the widest that is ever seen; it comes on and goes over this long
const TRIES = [[0.15, 0.6], [0.8, 1.35]], COUGHS = [[0, 0.2], [0.4, 0.52], [0.7, 0.78], [1.15, 1.22]]; // as it falls: when its veil tries to come down again, and when its engines catch
const ENDED = [0.45, 0.7];       // a false ghost is this long torn to nothing, or going out
const RIPPLE = { from: 0.5, every: 1.3, lasts: 0.7 }; // over a false ghost's hull a light runs out from its middle to both ends: the first so long after the three show, then every so often
const warm = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const SEEN = { lines: 3, most: 90, life: 1.3, wide: 1.3, step: 4, hot: warm(0xffb88a, 0.41), cool: warm(0x6b3a28, 0.255) };
const WISP = { lines: 1, most: 40, life: 0.9, wide: 1.5, step: 2, hot: warm(0x9aa6bc, 0.5), cool: warm(0x5b6474, 0.315) };

/** How far `t` has come from `a` to `b`, either way round: 0 to 1. */
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const _p = new THREE.Vector3();

/** How far off its middle the light that runs over a false ghost is, `at` since the three showed themselves: null between two of them. */
export function rippleOf(at) {
  const t = (at - RIPPLE.from) % RIPPLE.every;
  return t >= 0 && t < RIPPLE.lasts ? (ENDS * t) / RIPPLE.lasts : null;
}

/** How much of a Ghost in the dark shows, `far` from you and `since` a shot last landed on it: 0 none of it. */
export const glimpse = (far, since) => Math.max(EDGE[2] * ramp(far, EDGE[0], EDGE[1]), since < GLINT[0] ? GLINT[1] * (1 - since / GLINT[0]) : 0);

/**
 * How its veil stands: `out.aft` how far it has come (null: none), `out.out` how much of the last of it is put out,
 * `out.near` how much more shows for being close, `out.meet` where its two lights are before a jump (null: none). `far`: how far it is from you; `since`: how long since a shot landed.
 */
export function veilOf({ mode, t, lifts }, far, since, out = {}) {
  out.near = 0.1;
  out.out = 0;
  if (mode === 'fade') Object.assign(out, { aft: 2 * ENDS * ramp(t / FADE, ...CREEPS) - ENDS, out: ramp(t / FADE, ...GOES), near: 0 });
  else if (mode === 'dark') Object.assign(out, { aft: 1e3, out: 1 - glimpse(far, since), near: 0.25 });
  else if (mode === 'strike' && lifts && t < LIFTS) out.aft = ENDS - 2 * ENDS * ramp(t, 0, LIFTS);
  else out.aft = null;
  out.meet = mode === 'jump' ? MEETS[0] + (MEETS[1] - MEETS[0]) * Math.min(1, t / JUMP.tell) : null;
  return out;
}

/** The `fittings` (warship.js, by name) of `host`, a Ghost or a false one, which stands as it does, this frame, and those of its parts, `rows` (warshipview.js). */
export function poseGhost(fittings, rows, host) {
  const { ai } = host.falseOf ?? host, { mode, t, lay, burst, up } = ai, lit = mode === 'strike' ? 1 : lay > 0 ? 1 - lay / GUN_TELL : burst > 0 ? 1 : 0;
  const masts = mode === 'fade' ? ramp(t, 0, 0.5) : ramp(up, 0, 0.5);
  for (const { part, state } of rows) {
    if (part.role === 'veilmast') state.open = masts;
    else if (part.role === 'nose') state.heat = lit;
    else if (part.role === 'tailgun') state.open = state.heat = ai.tailLit;
  }
  fittings.bays.open = mode === 'fade' ? ramp(t, 0, 0.3) : 0;
}

/** The Ghost `ship` (warship.js) as it falls, `t` in, still whole: its veil tries twice to run down it, and its engines cough. */
export function ghostDies(ship, t) {
  const at = TRIES.find(([a, b]) => t > a && t < b);
  ship.veil(at ? ENDS * (1.6 * Math.sin((Math.PI * (t - at[0])) / (at[1] - at[0])) - 1) : null);
  ship.flame.visible = COUGHS.some(([a, b]) => t >= a && t < b);
}

/** A false ghost's hull `dt` on, once nothing of it is left in the sim: its veil runs over it and pulls it out thin, torn faster than one that only goes out. Whether there is more of it to see. */
export function falseEnds(v, dt, time) {
  const { ship, host } = v, t = v.ended = (v.ended ?? 0) + dt, long = ENDED[host.torn ? 0 : 1], k = Math.min(1, t / long);
  ship.flame.visible = false;
  ship.veil(ENDS * (2.6 * Math.min(1, 2 * k) - 1), k * k, 0.6 * (1 - k));
  const pulled = host.torn ? k * k : 0;
  ship.object.scale.set(1 + 0.5 * pulled, 1 - 0.75 * pulled, 1 + 0.9 * pulled).multiplyScalar(ship.design.unit);
  ship.object.position.addScaledVector(host.flight.velocity, dt);
  v.more.fades(time);
  return k < 1;
}

/** What one of them draws in `group` besides its hull: its lines, its wisps, and its veil. See the top of this file. */
export function createGhostView(group) {
  const seen = createExhaust(group, SEEN), wisps = createExhaust(group, WISP), light = createJumpLight(group), veil = {};
  let dark = false, bend = 0; // whether nothing but a glimpse of it is there; how much the stars behind it are bent, 0 to 1: less the more of it shows
  /** Where the mouth of engine `i` of `view` is, in the world: null once it is shot off. */
  const mouth = (view, i) => (view.ship.fittings[`engine-${i + 1}`].gone ? null : view.ship.stood(LINES[i].at, LINES[i].rides, _p).applyQuaternion(view.mesh.quaternion).add(view.mesh.position));
  return {
    /** A frame on, `view` (warshipview.js) standing where it is drawn: `time` the sim's, `you` where you are. */
    update(view, time, you) {
      const { host, ship, mesh } = view, { ai } = host.falseOf ?? host, real = !host.falseOf; // a false one is drawn as the real one stands
      const far = mesh.position.distanceTo(you), since = time - ai.struck;
      veilOf(ai, far, since, veil);
      ship.veil(veil.aft, veil.out, veil.near, real ? veil.meet : rippleOf(ai.falses.at));
      if (real) light.update(ai.jump.at, ai.mode === 'jump' ? ai.t / JUMP.tell : 0, time - ai.jump.landed);
      ship.fittings.brakes.open = ship.flying.brake;
      dark = ai.mode === 'dark' || (ai.mode === 'fade' && ai.t > ENGINES_OUT * FADE);
      ship.flame.visible = !dark;
      bend = (ai.mode === 'dark' ? Math.min(1, ai.t / BEND.rise) : ai.mode === 'strike' && ai.lifts ? Math.max(0, 1 - ai.t / BEND.rise) : 0) * ramp(glimpse(far, since), EDGE[2], 0);
      if (!real) bend = 0;
      const here = host.arrival <= 0;
      for (let i = 0; i < 3; i++) seen.lay(i, here && !dark ? mouth(view, i) : null, time);
      wisps.lay(0, ai.mode === 'dark' && ai.kick > 0 ? mouth(view, 1) ?? _p.copy(mesh.position) : null, time);
      seen.update(time);
      wisps.update(time);
    },
    /** Its lines as they stood fade: it is there no more. */
    fades(time) {
      for (let i = 0; i < 3; i++) seen.lay(i, null, time);
      seen.update(time);
    },
    /** Whether its engines, and what of it burns, are out of sight. */
    get dark() { return dark; },
    /** Where the stars are bent as seen from `eye`: into `out` (a Vector4: the way there, and the sine of how wide), and whether they are. */
    bends(view, eye, out) {
      if (!bend) return false;
      const far = _p.copy(view.mesh.position).sub(eye).length();
      if (far < 1) return false;
      _p.divideScalar(far);
      out.set(_p.x, _p.y, _p.z, bend * Math.min(BEND.most, BEND.size / far));
      return true;
    },
    dispose() {
      seen.dispose();
      wisps.dispose();
      light.dispose();
    },
  };
}
