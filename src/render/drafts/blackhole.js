// Draft: by a black hole. It fills a good part of the sky, light bent round it; an old station that came too near is half whole,
// half drawn out toward it; a string of beacons marks how near is safe, and rock and dust stream past in long curves.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, STAND, builder, builtPaint, paintedSky, sunPicture } from './kit.js';
import { V, boulder, ease, noise } from './shapes.js';

const glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`;
/** The way to the hole, and the ring's own three ways: NORMAL its axis, tipped a little toward you and to one side. */
const HOLE = V(0.1, 0.17, -1).normalize(), OFF = 10, TIPPED = 0.095, ROLL = 0.3;
const level = V().crossVectors(HOLE, V(0, 1, 0)).normalize(), over = V().crossVectors(level, HOLE), NORMAL = over.clone().multiplyScalar(Math.cos(ROLL)).addScaledVector(level, Math.sin(ROLL)).multiplyScalar(Math.cos(TIPPED)).addScaledVector(HOLE, -Math.sin(TIPPED)).normalize();
const ACROSS = V().crossVectors(NORMAL, HOLE).normalize(), ALONG = V().crossVectors(ACROSS, NORMAL);
/** The ring's bright side lights the place. */
const SUN = HOLE.clone().multiplyScalar(0.55).addScaledVector(ACROSS, 0.62).addScaledVector(over, 0.55).normalize();

/** Where the station stands: the middle of its wheel's tear, and its three ways: to the side, its axle, and to the hole. */
const TORN = V(-560, -185, -820), WHEEL = 230, TUBE = 27, AXLE = over.clone().multiplyScalar(Math.cos(0.34)).addScaledVector(level, Math.sin(0.34)), SIDE = V().crossVectors(HOLE, AXLE).normalize();
const WHITE = 0xd9d4c8, PALE = 0xa9a9a6, STEEL = 0x6f767f, DARK = 0x2b3038, OCHRE = 0xb9822e, CELLS = 0x17305e, WARM = 0xffbe6a, COOL = 0xa8dcff, RED = 0xff4a22;

// Light's way past the hole, lengths in the hole's own radius, you OFF from it: where it crosses the ring's plane (the first and the second time, `hit`), how near it came, whether it got away.
const BEND = /* glsl */ `
bool bent(inout vec3 d, out vec4 hit, out float least) {
  vec3 x = ${glsl(HOLE)} * ${(-OFF).toFixed(1)}, v = d, h = cross(x, v), n = ${glsl(NORMAL)}; float hh = dot(h, h), side = dot(x, n), found = 0.0; least = 99.0; hit = vec4(0.0); vec2 last = vec2(0.0);
  vec3 a = -1.5 * hh * x / pow(max(dot(x, x), 0.01), 2.5);
  for (int i = 0; i < 420; i++) {
    float r = length(x); least = min(least, r); if (r < 1.0 || (r > 40.0 && dot(x, v) > 0.0)) break;
    float s = 0.035 * r; vec3 was = x; v += a * s * 0.5; x += v * s; a = -1.5 * hh * x / pow(max(dot(x, x), 0.01), 2.5); v += a * s * 0.5;
    float now = dot(x, n); last = vec2(dot(x, ${glsl(ACROSS)}), dot(x, ${glsl(ALONG)}));
    if (now * side < 0.0) { vec3 p = mix(was, x, side / (side - now)); vec2 at = vec2(dot(p, ${glsl(ACROSS)}), dot(p, ${glsl(ALONG)})); if (found < 0.5) hit.xy = at; else if (found < 1.5) hit.zw = at; found += 1.0; }
    side = now;
  }
  if (found < 0.5) hit.xy = last; if (found < 1.5) hit.zw = last;
  d = normalize(v); return least > 1.0;
}`;
/** Noise of many sizes, and fields of stars: for any painted sky. */
export const STARS = /* glsl */ `
float many(vec3 p) { return fbm(p) * 0.78 + 0.16 * fbm(p * 5.3 + 3.0) + 0.06 * fbm(p * 21.0 + 1.0); }
vec3 stars(vec3 d, float size, float share, float seed) { vec3 p = d * size, i = floor(p), o = vec3(n3(i + seed), n3(i.zxy + seed + 9.0), n3(i.yzx + seed + 21.0)); float w = n3(i.yxz + seed + 33.0), q = length(cross(normalize(i + 0.2 + 0.6 * o), d)) * size; return step(1.0 - share, w) * smoothstep(0.1, 0.0, q) * (0.35 + 4.0 * pow(max(o.x, 0.0), 4.0)) * mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.84, 0.64), o.y); }`;
const SKYWARD = /* glsl */ `
varying vec3 vDir;
${PARS}
${BEND}
${STARS}
vec3 heaven(vec3 d) {
  vec3 pole = normalize(${glsl(over)} * 0.8 + ${glsl(level)} * -0.62 + ${glsl(HOLE)} * 0.12); float w = many(d * 1.6 + 3.0), river = dot(d, pole) + 0.34 * (w - 0.5), milk = exp(-river * river * 15.0), fine = many(d * 4.2 + 1.5 * w), lane = smoothstep(0.47, 0.6, many(d * 3.1 + 9.0 + w)) * exp(-river * river * 60.0);
  vec3 c = vec3(0.006, 0.01, 0.026) + vec3(0.014, 0.03, 0.075) * smoothstep(0.35, 0.75, w);
  c += milk * smoothstep(0.28, 0.72, fine) * mix(vec3(0.06, 0.16, 0.4), vec3(0.66, 0.44, 0.24), smoothstep(0.44, 0.7, many(d * 2.3 + 20.0))) * 0.36;
  c += vec3(0.03, 0.12, 0.3) * pow(max(smoothstep(0.42, 0.8, many(d * 1.9 + 31.0)), 0.0), 2.0) * (0.4 + fine);
  c *= 1.0 - 0.85 * lane;
  float dim = 1.0 - 0.8 * lane;
  return c + (stars(d, 38.0, 0.16, 1.0) * 1.3 + stars(d, 95.0, 0.16 + 0.3 * milk, 5.0) * 0.6 + stars(d, 190.0, 0.14 + 0.4 * milk, 11.0) * 0.3) * dim;
}
void main() {
  vec3 d = normalize(vDir); vec4 hit; float least; bool free = bent(d, hit, least);
  vec3 c = free ? heaven(d) : vec3(0.0);
  // what light has gone round and round it, one narrow line about the black
  if (free) c += vec3(1.0, 0.9, 0.72) * (0.85 * exp(-max(least - 1.5, 0.0) / 0.035) + 0.06 * exp(-max(least - 1.5, 0.0) / 0.16));
  gl_FragColor = vec4(c, 1.0);
}`;
const HITS = `varying vec3 vDir;\n${BEND}\nvoid main() { vec3 d = normalize(vDir); float least; bent(d, gl_FragColor, least); }`;
// The ring: thin burning gas, each lane of it at its own pace, the far side seen over and under the hole by the bent light; what comes toward you bluer and brighter.
const RING = /* glsl */ `
varying vec3 vDir; uniform samplerCube uHits;
${PARS}
float lanes(vec2 p, float r, float t) { float a = -t * 1.9 / pow(max(r, 1.0), 1.5), s = sin(a), c = cos(a); vec2 q = mat2(c, s, -s, c) * p / r; return 0.62 * fbm(vec3(q * 1.3, r * 1.7)) + 0.3 * fbm(vec3(q * 2.2 + 5.0, r * 7.5)) + 0.2 * fbm(vec3(q * 4.0 + 9.0, r * 23.0)); }
vec4 burning(vec2 p) {
  float r = length(p), body = smoothstep(2.05, 2.75, r) * (1.0 - smoothstep(3.6, 7.2, r)); if (body <= 0.0) return vec4(0.0);
  float t = uTime * 0.25, k = fract(t / 9.0), gas = mix(lanes(p, r, k * 9.0 + 9.0), lanes(p, r, k * 9.0), k), thick = smoothstep(0.34, 0.66, gas * 0.9 + 0.24 * (1.0 - smoothstep(2.6, 4.4, r)) - 0.1);
  float speed = sqrt(0.5 / max(r - 1.0, 0.6)), to = dot(normalize(vec2(p.y, -p.x)), normalize(vec2(0.0, ${(-OFF).toFixed(1)}) - p)), shift = sqrt(1.0 - speed * speed * 0.9) / (1.0 - speed * to * 0.8);
  float heat = pow(max(2.7 / r, 0.0), 1.5) * shift, bright = pow(max(2.7 / r, 0.0), 1.3) * pow(max(shift, 0.0), 2.0);
  vec3 c = mix(vec3(0.75, 0.2, 0.05), vec3(1.0, 0.62, 0.24), smoothstep(0.18, 0.5, heat)); c = mix(c, vec3(1.0, 0.9, 0.72), smoothstep(0.45, 0.85, heat)); c = mix(c, vec3(0.62, 0.83, 1.0), smoothstep(0.85, 1.35, heat));
  return vec4(held(c * bright * (0.04 + 1.1 * thick * thick)) * 1.25, 1.0) * (body * (0.35 + 0.65 * thick));
}
void main() {
  vec4 hit = textureCube(uHits, normalize(vDir)), near = burning(hit.xy), far = burning(hit.zw);
  vec4 c = near + far * (1.0 - 0.8 * near.a); if (c.a < 0.002) discard;
  gl_FragColor = vec4(c.rgb, min(c.a, 1.0));
  ${OUT}
}`;

const AIR = /* glsl */ `
vec3 hazed(vec3 lit, vec3 at) { float deep = dot(at - ${glsl(TORN)}, ${glsl(HOLE)}); lit = mix(lit, vec3(0.62, 0.36, 0.16) * (0.15 + dot(lit, vec3(0.5))), smoothstep(900.0, 7000.0, deep)); return lit * (1.0 - 0.75 * smoothstep(7000.0, 20000.0, deep)); }
vec3 lightOn(vec3 c, float sun, vec3 f) { float ring = max(0.55 + 0.45 * dot(f, ${glsl(HOLE)}), 0.0), back = max(0.5 + 0.5 * dot(f, normalize(vec3(-0.35, 0.5, 0.8))), 0.0); return c * (vec3(2.3, 1.85, 1.3) * sun + vec3(0.5, 0.36, 0.2) * ring * ring + vec3(0.13, 0.24, 0.46) * back * back); }`;
const ROCK = /* glsl */ `
varying vec3 vAt, vFace;
${PARS}
${AIR}
void main() {
  vec3 f = normalize(vFace), p = vAt * 0.05; float e = 0.16, a = fbm(p * 3.0), grain = fbm(p * 9.0);
  f = normalize(f + 1.3 * (a - vec3(fbm((p + vec3(e, 0.0, 0.0)) * 3.0), fbm((p + vec3(0.0, e, 0.0)) * 3.0), fbm((p + vec3(0.0, 0.0, e)) * 3.0))));
  vec3 c = mix(vec3(0.15, 0.14, 0.15), vec3(0.42, 0.34, 0.27), smoothstep(0.3, 0.7, a)) * (0.5 + 0.9 * grain);
  gl_FragColor = vec4(held(hazed(lightOn(c, max(dot(f, uSunWay), 0.0), f), vAt)), 1.0);
  ${OUT}
}`;

// How the hole draws a thing out: `s` metres toward it (from the tear) become `reach(s)`, drawn `pull(s)` times as long and `slim(s)` times as wide.
const FROM = 4, GROWS = 34, FAR = 42, past = (s) => Math.max(0, s - FROM) / GROWS;
const reach = (s) => s + FAR * (Math.exp(past(s)) - 1 - past(s)), pull = (s) => 1 + (FAR / GROWS) * (Math.exp(past(s)) - 1), slim = (s) => 1 / (1 + 0.3 * past(s) ** 2);
/** The stream's middle, `l` metres down it: it swings out, then in to the hole. */
const course = (l, out = V()) => { const k = Math.max(0, l), swing = (k * k) / (k + 1400) / (1 + k / 5200); return out.copy(TORN).addScaledVector(HOLE, l).addScaledVector(SIDE, 0.5 * swing).addScaledVector(AXLE, -0.16 * swing); };
const heading = (l) => course(l + 20).sub(course(l - 20)).normalize();

/** A station part after part, each drawn out whole by where its middle is. `b`: its plan (x to the side, y up the axle, -z to the hole), `cuts`: where each part begins. */
function drawnOut(b, cuts, r, paint) {
  const mesh = b.mesh(paint), g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, v = V(), c = V(), turn = new THREE.Quaternion(), tip = V();
  cuts.forEach((from, k) => {
    const to = cuts[k + 1] ?? p.count; c.set(0, 0, 0); for (let i = from; i < to; i++) c.add(v.fromBufferAttribute(p, i)); c.divideScalar(to - from);
    const s = -c.z, t = past(s), drift = (k) => (noise(c.x / 17 + k, c.z / 15 + c.y / 21) - 0.5) * Math.min(1, t * 0.6), long = Math.min(1 + (pull(s) - 1) * 0.78, 70), thin = slim(s) ** 0.8, l = reach(s) + drift(3) * pull(s) * 16, ahead = t ? heading(l) : HOLE, side = V().crossVectors(ahead, AXLE).normalize(), up = V().crossVectors(side, ahead);
    const mid = course(l).addScaledVector(side, c.x * slim(s) + drift(40) * 26).addScaledVector(up, c.y * slim(s) + drift(80) * 26);
    turn.setFromAxisAngle(tip.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), Math.min(0.5, 0.12 * t) * r.next());
    for (let i = from; i < to; i++) {
      v.fromBufferAttribute(p, i).sub(c).applyQuaternion(turn); p.setXYZ(i, ...tip.copy(mid).addScaledVector(side, v.x * thin).addScaledVector(up, v.y * thin).addScaledVector(ahead, -v.z * long).toArray());
      v.fromBufferAttribute(n, i).applyQuaternion(turn); n.setXYZ(i, ...tip.set(0, 0, 0).addScaledVector(side, v.x / thin).addScaledVector(up, v.y / thin).addScaledVector(ahead, -v.z / long).normalize().toArray());
    }
  });
  return mesh;
}
/** The station as it was built: a great wheel, a lesser one within it, a hub on a long axle with its docks, tanks and wings. */
function station(r) {
  const raw = builder(), cuts = [], b = new Proxy(raw, { get: (o, k) => (['box', 'ball', 'rim', 'drum', 'beam', 'part'].includes(k) ? (...a) => { cuts.push(o.count); o[k](...a); return b; } : k === 'at' ? (...a) => { o.at(...a); return b; } : o[k]) });
  const one = new THREE.Matrix4(), turn = new THREE.Quaternion(), box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), AT = 42, SEGMENTS = 176, FACETS = 12;
  const on = (a, rad, y) => [Math.sin(a) * rad, y, AT + Math.cos(a) * rad];
  const plate = (a, rad, y, lean, size, color, glow = 0) => b.part(box, one.compose(V(...on(a, rad, y)), turn.setFromEuler(new THREE.Euler(0, a, -lean, 'YXZ')), V(...size)), color, glow);
  const tube = (rad, half, n, facets, painted) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, step = 6.2832 / n, bay = Math.floor(i / 8);
      for (let j = 0; j < facets; j++) {
        const f = (j / facets) * 6.2832 + 0.26, out = Math.cos(f), up = Math.sin(f), at = rad + out * half, old = r.next();
        if (old > 0.985) continue;
        // turned so that the plate's thin way is straight out from the tube
        b.part(box, one.compose(V(...on(a, at, up * half)), turn.setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -f)), V((6.2832 / n) * at * 0.94, ((6.2832 * half) / facets) * 0.96, 2.2)), painted(bay, j, old));
        if (Math.abs(up) < 0.55 && r.next() < 0.66) for (const o of [-0.25, 0.25]) b.part(box, one.compose(V(...on(a + o * step, rad + out * (half + 1.2), up * half * 1.02)), turn, V(step * at * 0.28, 3.4, 1)), r.next() > 0.12 ? WARM : COOL, 0.9);
      }
      if (i % 2 === 0) for (let j = 0; j < facets; j++) { const f = (j / facets) * 6.2832, g = ((j + 1) / facets) * 6.2832; b.beam(on(a, rad + Math.cos(f) * (half - 3), Math.sin(f) * (half - 3)), on(a, rad + Math.cos(g) * (half - 3), Math.sin(g) * (half - 3)), 2.4, j % 3 ? STEEL : OCHRE, { square: true }); }
      if (i % 8 === 0) for (let j = 0; j < facets; j++) { const f = (j / facets) * 6.2832 + 0.26; b.part(box, one.compose(V(...on(a, rad + Math.cos(f) * (half + 1.5), Math.sin(f) * (half + 1.5))), turn.setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -f)), V(3.6, ((6.2832 * half) / facets) * 1.08, 3.4)), STEEL); }
      plate(a, rad, 0, 0, [step * rad * 0.9, 5, 9], DARK); if (i % 3 === 0) plate(a, rad, 4, 0, [step * rad * 0.5, 2, 3], WARM, 0.9);
    }
  };
  tube(WHEEL, TUBE, SEGMENTS, FACETS, (bay, j, old) => (bay % 11 === 3 && j % 6 < 3 ? OCHRE : old > 0.9 ? STEEL : j > 6 ? PALE : old > 0.5 ? WHITE : 0xc6c2b8));
  tube(112, 9, 96, 8, (bay, j, old) => (old > 0.75 ? STEEL : PALE));
  // spokes: a lattice and a lift's shaft, bay by bay; what the great wheel carries outside
  for (let k = 0; k < 8; k++) {
    const a = k * 0.7854 + 0.2;
    for (let i = 0; i < 15; i++) {
      const u = 46 + i * 10.6, v = u + 10.6, w = 7; for (const [x, y] of [[-w, -w], [w, -w], [w, w], [-w, w]]) { const p = (d, sx, sy) => { const q = on(a, d, sy); return [q[0] + Math.cos(a) * sx, q[1], q[2] - Math.sin(a) * sx]; }; b.beam(p(u, x, y), p(v, x, y), 1.4, STEEL, { square: true }).beam(p(u, x, y), p(v, -y, x), 0.9, PALE, { square: true }).beam(p(u, x, y), p(u, -y, x), 1.1, STEEL, { square: true }); }
      plate(a, (u + v) / 2, 0, 0, [7, 7, 10], i % 4 ? WHITE : OCHRE); if (i % 2) plate(a, (u + v) / 2, 4, 0, [2.4, 1.6, 5], COOL, 0.9);
    }
  }
  for (let i = 0; i < 44; i++) { const a = r.next() * 6.283, y = TUBE + 3; r.next() > 0.5 ? plate(a, WHEEL + r.range(-9, 9), y + 2, 0, [r.range(8, 22), r.range(4, 10), r.range(7, 14)], r.next() > 0.5 ? STEEL : PALE) : b.at(...on(a, WHEEL + r.range(-8, 8), y)).drum([0, 3, 0], r.range(3, 7), r.range(6, 12), PALE).at(0, 0, 0); }
  for (let i = 2; i < 7; i++) { const a = -1.15 + i * 0.38, [x, y, z] = on(a, WHEEL - 4, TUBE); b.beam([x, y, z], [x, y + 46 + (i % 3) * 18, z], 0.8, PALE, { square: true }).ball([x, y + 47 + (i % 3) * 18, z], 2, RED, 1); }
  // the hub, its axle up and down
  b.at(0, 0, AT); b.drum([0, 0, 0], 44, 38, PALE).drum([0, 22, 0], 36, 12, WHITE).drum([0, -22, 0], 36, 12, STEEL).drum([0, 40, 0], 24, 30, WHITE).drum([0, -44, 0], 24, 34, PALE).drum([0, 96, 0], 9, 90, STEEL).drum([0, -110, 0], 10, 110, STEEL);
  for (const y of [-13, -4, 5, 14]) for (let i = 0; i < 36; i++) if (r.next() < 0.72) { const a = i * 0.1745; b.box([Math.sin(a) * 44.3, y, Math.cos(a) * 44.3], [3.6, 3, 3.6], WARM, 0.9); }
  for (const [y, rad, h] of [[62, 30, 5], [84, 18, 8], [112, 22, 7], [141, 14, 10], [-72, 30, 6], [-104, 20, 9]]) { b.drum([0, y, 0], rad, h, y % 4 ? WHITE : OCHRE); for (let i = 0; i < 14; i++) { const a = i * 0.4488; b.box([Math.sin(a) * rad, y, Math.cos(a) * rad], [2.2, 2, 2.2], y > 0 ? WARM : COOL, 0.9); } }
  for (let i = 0; i < 6; i++) { const a = i * 1.0472, x = Math.sin(a) * 24, z = Math.cos(a) * 24; b.drum([x, -138, z], 10, 34, i % 2 ? WHITE : OCHRE).ball([x, -121, z], 10, PALE, 0, 0.6).ball([x, -155, z], 10, PALE, 0, 0.6); }
  b.beam([0, 146, 0], [0, 232, 0], 1.6, STEEL).ball([0, 233, 0], 3.4, RED, 1); for (const y of [168, 184, 204]) b.beam([-16 + (y - 168) * 0.25, y, 0], [16 - (y - 168) * 0.25, y, 0], 0.8, PALE, { square: true });
  // its wings: cells in gold frames, either side of the axle
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const x = e * (52 + i * 37); b.beam([x - e * 19, 126, 0], [x + e * 19, 126, 0], 2.4, STEEL, { square: true }); for (const z of [-27, 27]) { b.box([x, 126, z], [34, 1.2, 46], OCHRE); for (const [u, w] of [[-8, -11.4], [8, -11.4], [-8, 11.4], [8, 11.4]]) b.box([x + u, 126.5, z + w], [15, 1.4, 21.6], i === 4 && e > 0 && z > 0 && u > 0 ? DARK : CELLS); } }
  return [raw, cuts];
}

/** Long soft lines of light, `lines` each { points, wide, color, strength }: never thinner than a pixel. */
export function strands(lines, uniforms) {
  const at = [], way = [], on = [], tint = [], index = [], c = new THREE.Color();
  for (const { points, wide, color, strength, dash = 0 } of lines) {
    c.set(color); points.forEach((p, i) => {
      const d = (points[i + 1] ?? p).clone().sub(points[i - 1] ?? p).normalize();
      for (const e of [-1, 1]) { at.push(...p.toArray()); way.push(...d.toArray()); on.push(e, i / (points.length - 1), wide, dash); tint.push(c.r * strength, c.g * strength, c.b * strength); }
      if (i) { const k = at.length / 3 - 4; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setIndex(index); for (const [name, list, n] of [['position', at, 3], ['aWay', way, 3], ['aOn', on, 4], ['aTint', tint, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aWay, aTint; attribute vec4 aOn; varying vec4 vOn; varying vec3 vTint; void main() { vOn = aOn; vec3 to = position - cameraPosition; float l = length(to), w = max(aOn.z, l * 0.0011); vTint = aTint * sqrt(aOn.z / w) * smoothstep(20.0, 160.0, l); gl_Position = projectionMatrix * viewMatrix * vec4(position + normalize(cross(aWay, to) + 1e-4) * w * aOn.x, 1.0); }',
    fragmentShader: `varying vec4 vOn; varying vec3 vTint; uniform float uTime; void main() { float a = (1.0 - vOn.x * vOn.x) * smoothstep(0.0, 0.16, vOn.y) * smoothstep(1.0, 0.84, vOn.y); if (vOn.w > 0.0) a = (1.0 - vOn.x * vOn.x) * smoothstep(0.5, 0.4, abs(fract(vOn.y * vOn.w - uTime * 0.4) - 0.5)); gl_FragColor = vec4(vTint * a * a, 1.0); ${OUT} }` }));
  mesh.frustumCulled = false;
  return mesh;
}
/** Soft round lights: [place, metres across, color]. */
export function glows(list) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([p]) => p.toArray()), 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(list.map(([, s]) => s), 1)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(list.flatMap(([, , color]) => c.set(color).toArray()), 3));
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aSize; attribute vec3 aTint; varying vec3 vTint; void main() { vTint = aTint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * 640.0 / gl_Position.w, 5.0, 220.0); }', fragmentShader: `varying vec3 vTint; void main() { float l = length(gl_PointCoord - 0.5) * 2.0, a = max(1.0 - l, 0.0); gl_FragColor = vec4(vTint * (0.3 * a * a + 1.1 * pow(max(a, 0.0), 9.0)), 1.0); ${OUT} }` }));
  mesh.frustumCulled = false;
  return mesh;
}

/** How far a place on a lane stands clear of the black itself, 0 to 1: nothing is seen against it but the station's own stream. */
const clear = (p) => ease(0.4, 0.52, p.clone().cross(HOLE).length() / Math.max(1, p.length()));
/** A way past you and in to the hole, `l` metres along it: `wide` off its middle, `turn` round it. */
const lane = (wide, turn, l, out = V()) => { const k = Math.max(0, l), a = turn + (2.6 * l) / (Math.abs(l) + 5200), w = wide / (1 + (k / 7000) ** 1.4); return out.set(0, -60, 0).addScaledVector(HOLE, l).addScaledVector(level, Math.cos(a) * w).addScaledVector(over, Math.sin(a) * w * 0.7); };

export function createBlackhole() {
  const r = createRng(17).fork('draft blackhole'), object = new THREE.Group(), sky = paintedSky(SKYWARD, {}, '', 1536), sun = sunPicture(SUN, TORN.clone().addScaledVector(HOLE, 40), 430);
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime: { value: 0 }, ...sun.uniforms };
  const round = new THREE.SphereGeometry(39000, 48, 24), hits = createCubeBake(round, { vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: HITS, uniforms: {} }, null, { face: 1536 });
  const ring = new THREE.Mesh(new THREE.SphereGeometry(39000, 32, 16, 0, Math.PI * 2, 0, 0.95).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), HOLE)), new THREE.ShaderMaterial({ uniforms: { ...uniforms, uHits: { value: hits.texture } }, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }', fragmentShader: RING, side: THREE.BackSide, depthWrite: false, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  ring.frustumCulled = false; ring.renderOrder = -0.5;

  const paint = builtPaint(AIR, uniforms, [0.34, 0.31, 0.27], { stain: 'c = mix(c, c * vec3(0.55, 0.42, 0.33), smoothstep(0.48, 0.7, streak * 0.6 + wear * 0.5) * 0.7);' });
  const torn = drawnOut(...station(r), r, paint), lines = [], lamps = [];
  // what is finest of it goes first: threads of light all down the stream
  for (let i = 0; i < 170; i++) { const from = r.range(0, 1) ** 2.2 * 9000, long = r.range(300, 1500) * (1 + from / 1800), a = r.next() * 6.283, wide = (16 + 120 * r.next()) / (1 + from / 900) + 5; lines.push({ points: Array.from({ length: 14 }, (_, k) => { const l = from + (k / 13) * long; return course(l).addScaledVector(SIDE, Math.cos(a) * wide * (1 - k / 30)).addScaledVector(AXLE, Math.sin(a) * wide * (1 - k / 30)); }), wide: r.range(0.25, 1.1) * (1 + from / 2500), color: r.pick([0xffd9a0, 0xffb860, 0xbfe0ff, 0xfff2dc]), strength: r.range(0.08, 0.34) }); }
  const ARMS = 3, arm = () => Math.floor(r.next() * ARMS) * (6.283 / ARMS) + 0.5 + (r.next() + r.next() - 1) * 0.75;
  for (let i = 0; i < 620; i++) { const from = r.range(-1800, 6000), long = r.range(500, 2200), a = arm(), wide = r.range(620, 2800); if (clear(lane(wide, a, from + long)) < 0.5) continue; lines.push({ points: Array.from({ length: 12 }, (_, k) => lane(wide, a, from + (k / 11) * long)), wide: r.range(1.5, 11) * (1 + Math.max(0, from) / 5000), color: r.pick([0xffcf96, 0x8fbfff, 0xe8c8a0, 0xbfd8ff]), strength: r.range(0.02, 0.085) }); }
  // the beacons, a string of them right across on your side of the station
  const buoys = builder(), posts = []; for (let i = -13; i <= 13; i++) { const u = i * 215 + 60; posts.push(TORN.clone().addScaledVector(HOLE, -400 - (u * u) / 9000).addScaledVector(level, u).addScaledVector(over, 26 + (u * u) / 15000 + 14 * Math.sin(i * 1.7))); }
  for (const p of posts) { buoys.at(p.x, p.y, p.z, p.x * 0.01); buoys.drum([0, -7, 0], 3.2, 12, WHITE).drum([0, -7, 0], 3.5, 3, OCHRE).drum([0, 0.5, 0], 4.6, 2, STEEL).drum([0, -14, 0], 2, 3, DARK).beam([0, 1, 0], [0, 12, 0], 0.5, STEEL).ball([0, 13.4, 0], 2.3, RED, 1).rim([0, 5, 0], 4, RED, 1); for (let k = 0; k < 3; k++) { const a = k * 2.094; buoys.beam([Math.sin(a) * 2, -9, Math.cos(a) * 2], [Math.sin(a) * 11, -17, Math.cos(a) * 11], 0.5, STEEL, { square: true }).box([Math.sin(a) * 9, -6, Math.cos(a) * 9], [5, 0.4, 5], CELLS); } lamps.push([p.clone().add(V(0, 13.4, 0)), 62, RED]); }
  posts.forEach((p, i) => { if (i) lines.push({ points: [posts[i - 1], p].map((q) => q.clone().add(V(0, 13.4, 0))), wide: 0.5, color: 0xff6a3a, strength: 0.9, dash: 12 }); });
  for (let i = 0; i < 46; i++) { const l = 60 + 5200 * r.next() ** 2.4; lamps.push([course(l).addScaledVector(SIDE, r.range(-90, 90) / (1 + l / 500)).addScaledVector(AXLE, r.range(-30, 30) / (1 + l / 500)), 16 + l * 0.012, r.pick([WARM, WARM, COOL])]); }

  const rocks = [1, 2, 3].map((k) => { const mesh = new THREE.InstancedMesh(boulder(k, 4), new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: ROCK }), 230); mesh.frustumCulled = false; mesh.userData.each = Array.from({ length: mesh.count }, () => ({ wide: r.range(640, 2600), turn: arm(), from: r.next(), size: 5 + 62 * r.next() ** 5, spin: r.range(-0.2, 0.2), way: V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), flat: r.range(0.55, 1) })); return mesh; });
  const DEEP = 9000, m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = V(), size = V();
  object.add(sky.mesh, ring, torn, buoys.mesh(paint), ...rocks, strands(lines, uniforms), glows(lamps));
  return {
    object, sun: SUN,
    bake(renderer) { sky.bake(renderer); hits.bake(renderer); sun.draw(renderer, [torn]); },
    update(time) {
      uniforms.uTime.value = time;
      for (const mesh of rocks) { mesh.userData.each.forEach((o, i) => { const k = (o.from + time * 0.004) % 1, s = o.size * ease(0, 0.06, k) * ease(1, 0.85, k) * clear(lane(o.wide, o.turn, -2200 + DEEP * k, at)); mesh.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(o.way, o.from * 9 + o.spin * time), size.set(s, s * o.flat, s))); }); mesh.instanceMatrix.needsUpdate = true; }
    },
  };
}
