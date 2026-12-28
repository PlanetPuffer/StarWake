// What Cairn's moods put in the air over it (mood.js): the sirens' amber beams, going round over the roofs, and the rockets of a feast. A draw each, never both
// at once, moved in their shaders; seen only: nothing of them is solid, and close to you they are not there.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { LEVEL, STRIP, STRIP_DECK, WALL } from '../../gen/baseplan.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', floats = (list, n) => new THREE.Float32BufferAttribute(list, n);
const seen = (mesh, name) => Object.assign(mesh, { name, frustumCulled: false, renderOrder: 9, visible: false });

const LONG = 68, EVERY = 5, BRIGHT = 0.27; // units a beam reaches, s it takes to go round, how strong its light: a warm hint on the roofs
/** The beams of the sirens at `places`, [x, y, z] each: one from each, level. `light`: { uTime, uPower: how strong, uSince: s since they began: the nearest to the tower first }. */
export function beams(places, { uTime, uPower, uSince }) {
  const at = [], ray = [];
  places.forEach(([x, y, z], i) => { for (const flat of [0, 1]) for (const [u, w] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { at.push(x, y, z); ray.push(u, w, flat, i * 1.7); } });
  const g = new THREE.BufferGeometry().setAttribute('position', floats(at, 3)).setAttribute('ray', floats(ray, 4));
  return seen(new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime, uPower, uSince },
    vertexShader: `attribute vec4 ray; uniform float uTime, uPower, uSince; varying vec2 vRay; varying float vOn;
      void main() {
        float a = ray.w + uTime * ${((Math.PI * 2) / EVERY).toFixed(4)}, far = ray.x * ${LONG.toFixed(1)}, w = ray.y * (1.2 + far * 0.1);
        vec3 d = vec3(sin(a), 0.0, cos(a)), s = ray.z > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(d.z, 0.0, -d.x);
        vec4 v = viewMatrix * vec4(position + d * far + s * w, 1.0); vRay = ray.xy;
        vOn = uPower * smoothstep(0.0, 0.5, uSince - length(position.xz) / 130.0) * smoothstep(50.0, 170.0, length(v.xyz));
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying vec2 vRay; varying float vOn; void main() { gl_FragColor = vec4(vec3(1.0, 0.47, 0.07) * ${BRIGHT} * vOn * pow(max(0.0, 1.0 - abs(vRay.y)), 1.6) * pow(max(0.0, 1.0 - vRay.x), 1.3), 1.0); ${OUT} }`,
  })), 'beams');
}

const SPARKS = 100, RISE = 1.5, BURNS = 3.4; // of each rocket: its sparks, and s it climbs and burns
/** s after which the rockets come round again. */
export const ROUND = 61;
const TONES = [[1.5, 0.5, 0.95], [1.5, 1.0, 0.42], [1.3, 1.25, 1.1], [0.42, 1.15, 0.85], [0.85, 0.65, 1.5]]; // the town's own colours, none of them a warning's
/** The rockets of a round, in the order in which a waning feast loses them, the last first: { at: where it bursts, when: s into the round, wide, tone }. Out over the brink and behind the town, never over the strip's end. */
export const ROCKETS = Object.freeze((() => {
  const r = createRng(12).fork('rockets'), out = [];
  while (out.length < 60) {
    const a = r.range(0, 6.283), d = r.range(170, 400), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (x > 60 && Math.abs(z - STRIP.z) < 110) continue;
    const twin = out.length % 3 === 2 && out.at(-1); // now and then two or three close upon each other, then none for a while
    out.push(Object.freeze({ at: Object.freeze([x, LEVEL + r.range(120, 215), z]), when: twin ? (twin.when + r.range(0.3, 1.1)) % ROUND : r.range(0, ROUND), wide: r.range(44, 78), tone: TONES[Math.floor(r.range(0, 5))] }));
  }
  return out;
})());
/** How many rockets a feast of `feast`, 0 to 1, sends up in a round. */
export const rockets = (feast) => Math.ceil(ROCKETS.length * feast);
/** Calls `each(at)` for every rocket of a feast of `feast` that bursts after `from` and by `to`, s of the feast's clock; till `full` all of them go up. */
export function bursts(from, to, feast, each, full = 0) {
  for (let i = 0, n = rockets(feast); i < ROCKETS.length; i++) { const { at, when } = ROCKETS[i], k = Math.floor((to - when) / ROUND), then = k * ROUND + when; if (k >= 0 && then > from && (i < n || then < full)) each(at); }
}
/** The lanterns the town hangs out for a feast, on what stands there by `top`: along the wall and the strip, on the terraces: [x, y, z] each, none in a row at even gaps. */
export function lanterns(top) {
  const r = createRng(12).fork('lanterns'), out = [], hang = (x, z) => out.push([x, top(x, z) + 1.4, z]);
  WALL.forEach(([x, z], i) => { const [p, q] = WALL[(i + 1) % WALL.length], long = Math.hypot(p - x, q - z); for (let d = r.range(2, 12); d < long; d += r.range(5, 19)) hang(x + ((p - x) * d) / long, z + ((q - z) * d) / long); });
  for (let k = 0; k < 130; k++) { const a = r.range(0, 6.283), d = 40 + 95 * Math.sqrt(r.range(0, 1)); hang(Math.cos(a) * d, Math.sin(a) * d); }
  for (const e of [-1, 1]) for (let x = -170; x < 300; x += r.range(7, 24)) out.push([x, Math.max(top(x, STRIP.z + e * 17), STRIP_DECK) + 1.4, STRIP.z + e * 17]);
  return out;
}
/** A feast in one draw: its rockets, and `hung`, the lanterns. `light`: { uClock: the feast's, uTall, uPower: how many of the rockets go up, uFull: till when on that clock all of them do, uFeast: how many of the lanterns, uDusk }. By day they stand before the sky and the stone, by night they are light. */
export function fireworks({ uClock, uTall, uPower, uFull, uFeast, uDusk }, hung = []) {
  const r = createRng(3), at = [], way = [], tone = [], how = [];
  ROCKETS.forEach((o, i) => { for (let k = 0; k < SPARKS; k++) {
    const y = r.range(-1, 1), a = r.range(0, 6.283), q = Math.sqrt(1 - y * y), d = o.wide * (i % 3 === 1 ? 1 : r.range(0.7, 1));
    at.push(...o.at); way.push(Math.cos(a) * q * d, y * d, Math.sin(a) * q * d, k / SPARKS); tone.push(...(k % 6 ? o.tone : TONES[2])); how.push(o.when, i / ROCKETS.length);
  } });
  for (const p of hung) { at.push(...p); way.push(0, 0, 0, -1); tone.push(...TONES[Math.floor(r.range(0, 5))].map((v) => 0.8 * v ** 1.7)); how.push(r.range(0, 6), r.range(0, 1)); }
  const g = new THREE.BufferGeometry().setAttribute('position', floats(at, 3)).setAttribute('way', floats(way, 4)).setAttribute('tone', floats(tone, 3)).setAttribute('how', floats(how, 2));
  return seen(new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uClock, uTall, uPower, uFull, uFeast, uDusk },
    vertexShader: `attribute vec4 way; attribute vec3 tone; attribute vec2 how; uniform float uClock, uTall, uPower, uFull, uFeast; varying vec4 vTone;
      void main() {
        float t = mod(uClock - how.x + ${RISE.toFixed(1)}, ${ROUND.toFixed(1)}) - ${RISE.toFixed(1)}; vec3 p = position; float a = 0.0, size = 4.2;
        if (way.w < 0.0) { a = how.y < uFeast ? 0.72 + 0.14 * sin(uClock * 1.3 + how.x) : 0.0; size = 5.0; }
        else if (uClock > how.x - ${RISE.toFixed(1)} && (how.y < uPower || uClock - t < uFull)) {
          if (t > 0.0) { p += way.xyz * (1.0 - exp(-2.3 * t)) - vec3(0.0, 4.0 * t * t, 0.0); a = 1.0 - smoothstep(0.8, ${BURNS.toFixed(1)}, t); size *= 1.0 + 1.6 * exp(-7.0 * t); }
          else if (way.w < 0.14) { float back = t - way.w * 2.2; p.y -= 62.0 * back * back; a = 0.7 * (1.0 - way.w * 6.0); } // its tail as it climbs
        }
        vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(size * uTall * projectionMatrix[1][1] / gl_Position.w, 2.5, 30.0); vTone = vec4(tone, way.w < 0.0 ? a : a * smoothstep(45.0, 110.0, length(v.xyz)));
        if (a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float uDusk; varying vec4 vTone; void main() { float r = 2.0 * length(gl_PointCoord - 0.5), a = vTone.a * pow(max(0.0, 1.0 - r), 1.3); gl_FragColor = vec4(pow(max(vTone.rgb, 0.0), vec3(1.8)) * mix(0.6, 0.72, uDusk) * a, a * (1.0 - uDusk)); ${OUT} }`,
  })), 'fireworks');
}
