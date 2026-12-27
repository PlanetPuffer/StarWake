// The GLSL that moves a kit ship's parts (gen/shipkit/motion.js stands them), shared by its hull's shader and its
// flames' (kitship.js, kitflames.js).
import { DEEP, PARTS } from '../gen/shipkit/kit.js';
import { MAX_SECONDARY_SLOTS } from '../sim/loadout.js';

/** What moves a point on moving part `part` (kit.js `move`): its own turn, then the turn of what it rides on. Three vectors a part. */
export const MOVES = `
attribute float part;
uniform vec4 uAt[${PARTS}]; uniform vec4 uTurn[${PARTS}]; uniform vec4 uSlide[${PARTS}]; uniform vec3 uSize[${PARTS}]; // its hinge and what it rides on; its turn; its slide and flare; how it swells
attribute float round; uniform float uStock[${MAX_SECONDARY_SLOTS}]; // the rounds each rack holds
#ifdef POISED // many of one ship drawn at once: each has its own turn, about X, for its first four parts
attribute vec4 poise;
vec4 turnOf(int k) { float a = 0.5 * poise[k]; return vec4(sin(a), 0.0, 0.0, cos(a)); }
#else
vec4 turnOf(int k) { return uTurn[k]; }
#endif
vec3 turned(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
bool carry(inout vec3 p, inout vec3 n) {
  int k = int(part + 0.5 * sign(part));
  for (int i = 0; i < ${DEEP} && k >= 0; i++) {
    if (uAt[k].w < -1.5) { p = uAt[k].xyz; return false; } // it has come off: nothing is left to draw of it
    p -= uAt[k].xyz; p *= uSize[k]; n /= uSize[k]; p.xy *= 1.0 + uSlide[k].w * max(0.0, p.z); vec4 turn = turnOf(k); p = turned(p + uSlide[k].xyz, turn) + uAt[k].xyz;
    n = turned(normalize(n), turn); k = int(uAt[k].w + 0.5 * sign(uAt[k].w));
  }
  return true;
}`;
