// Draft only (see index.js): in a nebula. Standing pillars of gas with a canyon of open space between them, each lit from
// inside by new stars; at the foot of one an old lighthouse, whose turning beam shows the shape of the gas it sweeps.
// The gas's shape and its light are worked out once, into a volume; each frame walks through that volume for what is seen.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createCubeBake } from '../cubebake.js';
import { OUT, PARS, builder, builtPaint, sunPicture } from './kit.js';
import { uNoise } from '../roguenoise.js';

const SIDE = 192, LOW = new THREE.Vector3(-2600, -1500, -5200), SIZE = new THREE.Vector3(5200, 3600, 5400); // the volume, and where it lies
const SUN = new THREE.Vector3(0.42, 0.5, -0.76).normalize(); // the great light that gives the pillars their rose edges, beyond the canyon's end
const vec = (v) => `vec3(${(v.toArray?.() ?? v).map((x) => x.toFixed(5)).join(', ')})`;
// Each pillar: its foot's x and z, its top's, its height, its half width at the foot, the waist and the head.
const PILLARS = [
  [-1060, -1250, -820, -1420, 1750, 620, 330, 470], [1180, -1950, 930, -2000, 1500, 640, 300, 430], [-760, -2900, -960, -2760, 1350, 560, 330, 400],
  [1900, -900, 1750, -1100, 1300, 620, 380, 420], [640, -3750, 480, -3650, 1050, 480, 230, 330], [-2050, -2200, -1900, -2300, 2050, 620, 440, 560], [2050, -3100, 2150, -3000, 1900, 620, 420, 520], [-300, -4550, -380, -4500, 800, 430, 220, 270],
];
const YOUNG = [[-690, 560, -1130, 1.0], [-800, -240, -900, 0.8], [960, 470, -1690, 1.0], [830, -330, -1560, 0.7], [-640, 420, -2520, 1.1], [520, 250, -3420, 0.9], [-1500, 900, -2050, 1.0], [1700, 700, -2800, 0.9]]; // the new stars
const LAMP = new THREE.Vector3(395, 62, -1330), BEAM = new THREE.Vector3(-900, 330, -760).normalize(); // the lighthouse's, and where its beam points now
const FLASH = new THREE.Vector3(1010, 760, -1830);

const SHAPE = /* glsl */ `
float body(vec3 p) { // how deep in the gas, in units: below 0 outside
  float deep = -1e4;
  ${PILLARS.map(([x, z, tx, tz, h, foot, waist, head]) => `{ float t = clamp((p.y + 1500.0) / ${(h + 1500).toFixed(1)}, 0.0, 1.0); vec2 c = mix(vec2(${x.toFixed(1)}, ${z.toFixed(1)}), vec2(${tx.toFixed(1)}, ${tz.toFixed(1)}), t) + vec2(sin(t * 5.0 + ${x.toFixed(1)}), cos(t * 4.0 + ${z.toFixed(1)})) * 70.0;
    float w = mix(mix(${foot.toFixed(1)}, ${waist.toFixed(1)}, smoothstep(0.0, 0.5, t)), ${head.toFixed(1)}, smoothstep(0.55, 0.88, t)); w *= sqrt(max(0.0, 1.0 - pow(max(0.0, (p.y - ${(h - head * 1.1).toFixed(1)}) / ${(head * 1.1).toFixed(1)}), 2.0)));
    deep = max(deep, min(w - length(p.xz - c), (${h.toFixed(1)} - p.y) * 0.8)); }`).join('\n  ')}
  float floorOf = -760.0 + 190.0 * (fbm(vec3(p.xz * 0.0016, 1.0)) - 0.45) - p.y; // a bank of it lies low between them
  return max(deep, floorOf * 0.8);
}
float billow(vec3 p) { float s = 0.0, a = 0.56; for (int i = 0; i < 4; i++) { s += a * (1.0 - abs(2.0 * n3(p) - 1.0)); p = p * 2.07 + 11.3; a *= 0.5; } return s; }
float deepAt(vec3 p) {
  float d = body(p);
  if (d < -420.0) return d;
  vec3 w = p + 130.0 * (vec3(fbm(p * 0.0032), fbm(p * 0.0032 + 5.0), fbm(p * 0.0032 + 9.0)) - 0.47);
  return d + 360.0 * (billow(w * 0.0042) - 0.56) + 110.0 * (billow(w * 0.014 + 7.0) - 0.56);
}`;
const BAKE = /* glsl */ `
varying vec2 vUv; uniform float uLayer;
${PARS}
${SHAPE}
void main() {
  vec3 p = ${vec(LOW)} + vec3(vUv, uLayer) * ${vec(SIZE)};
  float d = deepAt(p), key = 0.0, young = 0.0, open = 0.0;
  if (d > -140.0) {
    float s = 0.0;
    for (int i = 1; i <= 22; i++) s += smoothstep(-20.0, 90.0, deepAt(p + ${vec(SUN)} * float(i) * float(i) * 2.6)) * float(i) * 5.2;
    key = exp(-s / 120.0);
    s = 0.0;
    for (int i = 1; i <= 6; i++) s += smoothstep(-20.0, 120.0, deepAt(p + vec3(-0.35, 0.8, 0.48) * float(i) * 42.0));
    open = exp(-s * 0.55);
    ${YOUNG.map(([x, y, z, k]) => `{ vec3 v = vec3(${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) - p; float l = length(v), h = 0.0; if (l < 900.0) { for (int i = 1; i <= 6; i++) h += smoothstep(0.0, 130.0, deepAt(p + v * float(i) / 7.0)) * l / 7.0; young += ${k.toFixed(2)} * exp(-h / 210.0) * 1.0 / (1.0 + l * l / 30000.0); } }`).join('\n    ')}
  }
  gl_FragColor = vec4(d / 400.0, key, young, open);
}`;
const SKYWARD = /* glsl */ `
varying vec3 vDir;
${PARS}
void main() {
  vec3 d = normalize(vDir), q = d * 1.9 + 8.0;
  float f = fbm(q), g = fbm(q * 2.2 + f * 2.8), fine = fbm(q * 7.0 + g * 3.0), sun = max(dot(d, ${vec(SUN)}), 0.0), gas = smoothstep(0.36, 0.64, f * 0.5 + g * 0.55);
  vec3 c = mix(vec3(0.008, 0.02, 0.045), vec3(0.02, 0.1, 0.14), gas * (0.3 + fine)) + vec3(0.1, 0.03, 0.17) * smoothstep(0.45, 0.7, g) * fine;
  c += vec3(0.5, 0.2, 0.22) * pow(sun, 5.0) * (0.3 + 0.9 * smoothstep(0.35, 0.65, g * 0.6 + fine * 0.4)) + vec3(0.95, 0.6, 0.42) * 0.55 * pow(sun, 34.0) * (0.55 + 0.9 * fine);
  c = mix(c, vec3(0.035, 0.07, 0.12), smoothstep(0.05, -0.5, d.y) * 0.8);
  vec2 star = vec2(n3(floor(d * 300.0)), n3(floor(d * 300.0) + 50.0));
  c += vec3(0.85, 0.92, 1.0) * step(0.9972, star.x) * (0.4 + 2.0 * star.y * star.y) * smoothstep(0.45, 0.05, length(fract(d * 300.0) - 0.5));
  gl_FragColor = vec4(held(c), 0.0);
}`;
const WALK = /* glsl */ `
varying vec2 vUv;
uniform sampler3D uGas; uniform sampler2D uSeen; uniform mat4 uBack; uniform vec3 uEye;
${PARS}
vec4 gas(vec3 p) { return textureLod(uGas, (p - ${vec(LOW)}) / ${vec(SIZE)}, 0.0); }
void main() {
  vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0), b = uBack * vec4(vUv * 2.0 - 1.0, texture2D(uSeen, vUv).r * 2.0 - 1.0, 1.0);
  vec3 d = normalize(a.xyz / a.w - uEye), lo = (${vec(LOW)} - uEye) / d, hi = (${vec(LOW)} + ${vec(SIZE)} - uEye) / d, near = min(lo, hi), far = max(lo, hi);
  float t = max(max(near.x, max(near.y, near.z)), 0.0), end = min(min(far.x, min(far.y, far.z)), length(b.xyz / b.w - uEye));
  vec3 c = vec3(0.0), sky = textureLod(uSky, d, 3.0).rgb, lamp = ${vec(LAMP)}, way = ${vec(BEAM)};
  float clear = 1.0;
  t += 14.0 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  // The beam in open space, met where the look passes nearest to it.
  vec3 w = uEye - lamp; float dw = dot(d, way), k = 1.0 - dw * dw, tb = (dw * dot(way, w) - dot(d, w)) / k, along = dot(w + d * tb, way), wide = 9.0 + max(along, 0.0) * 0.032, apart = length(w + d * tb - way * along);
  float ray = along > 0.0 && tb > 0.0 && tb < end ? (exp(-pow(apart / wide, 2.0) * 1.6) + 0.16 * exp(-apart / (wide * 2.2))) * min(0.6 * 30.0 / (wide + 12.0) / sqrt(k) + 0.14, 1.5) * exp(-along / 1500.0) : 0.0;
  bool met = ray <= 0.0;
  for (int i = 0; i < 170; i++) {
    if (t >= end || clear < 0.015) break;
    if (!met && t > tb) { c += vec3(0.85, 0.95, 1.0) * ray * clear; met = true; }
    vec3 p = uEye + d * t;
    vec4 g = gas(p);
    float deep = g.r * 400.0, step_ = clamp(-deep * 0.45, 9.0 + t * 0.0035, 160.0);
    if (deep > -60.0) {
      float fine = (billow4(p * 0.028) - 0.5) * 74.0 + (n3(p * 0.16) - 0.5) * 15.0 * smoothstep(1700.0, 300.0, t), dense = smoothstep(0.0, 62.0, deep + fine);
      if (dense > 0.002) {
        float much = fbm(p * 0.0016 + 2.0), high = smoothstep(-900.0, 1300.0, p.y), crease = smoothstep(-36.0, 34.0, fine + 8.0);
        vec3 tint = mix(vec3(0.07, 0.33, 0.4), vec3(0.27, 0.13, 0.46), smoothstep(0.38, 0.6, much * 0.7 + 0.35 * high));
        vec3 light = tint * (0.1 + 0.85 * g.a) * (0.45 + 0.75 * crease) + vec3(1.55, 0.62, 0.48) * g.g * (0.4 + 0.6 * crease) * 1.25;
        light += mix(vec3(1.0, 0.34, 0.3), vec3(1.5, 1.05, 0.72), min(g.b * 1.3, 1.0)) * g.b * 2.1 * (0.5 + 0.6 * crease);
        vec3 f = p - ${vec(FLASH)}; light += vec3(0.5, 0.62, 1.35) * 1.5 * exp(-dot(f, f) / 42000.0) + vec3(0.25, 0.3, 0.8) * 0.5 * exp(-length(f) / 210.0);
        vec3 v = p - lamp; float s = dot(v, way), o = length(v - way * s), r = 9.0 + max(s, 0.0) * 0.032;
        if (s > 0.0) light += vec3(1.0, 1.05, 1.1) * 4.2 * (exp(-pow(o / r, 2.0)) + 0.13 * exp(-o / (r * 2.6))) * exp(-s / 2200.0) * exp(-max(deep - 25.0, 0.0) / 55.0);
        light += vec3(1.0, 0.7, 0.4) * 0.9 / (1.0 + dot(v, v) / 9000.0);
        light = mix(light, sky * 1.15, 1.0 - exp(-t / 5200.0));
        float took = 1.0 - exp(-dense * step_ / 20.0);
        c += light * took * clear; clear *= 1.0 - took;
      }
    }
    t += step_;
  }
  if (!met) c += vec3(0.85, 0.95, 1.0) * ray * clear;
  float m = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c, clear);
  ${OUT.replace('#include <colorspace_fragment>', '')}
  gl_FragColor.a = clear;
}`.replaceAll('billow4(', 'billow(');
const AIR = /* glsl */ `
vec3 hazed(vec3 c, vec3 at) { float far = length(at - cameraPosition); return mix(c, textureLod(uSky, normalize(at - cameraPosition), 4.0).rgb, 1.0 - exp(-far / 5200.0)); }
vec3 lightOn(vec3 paint, float sun, vec3 f) { return paint * (vec3(2.3, 1.2, 0.95) * sun + mix(vec3(0.14, 0.24, 0.36), vec3(0.3, 0.36, 0.6), f.y * 0.5 + 0.5)); }`;

/** The lighthouse: a tall thin tower, its lamp room at the top, a ring of docks round its waist. Its lamp stands at the frame's `top`. */
function lighthouse(b, top) {
  const white = 0xd9d4c8, red = 0xa8443a, steel = 0x7d8894, lamp = 0xffc070, foot = top - 560;
  const ring = (y, r, h, color) => b.drum([0, y, 0], r, h, color);
  for (let i = 0; i < 13; i++) ring(foot + 20 + i * 40, 21 - i * 0.8, 40, i % 4 === 1 ? red : white);
  for (let i = 0; i < 13; i++) { ring(foot + 40 + i * 40, 22.6 - i * 0.8, 3, steel); for (let k = 0; k < 6; k++) if ((i * 5 + k * 3) % 4) { const a = (k / 6) * 6.283 + i, r = 21.4 - i * 0.8; b.box([Math.cos(a) * r, foot + 24 + i * 40, Math.sin(a) * r], [2.6, 5, 2.6], lamp, 2.2); } }
  ring(top - 34, 27, 5, steel); ring(top - 24, 15, 16, white); ring(top + 20, 19, 5, steel); b.ball([0, top + 24, 0], 16, red, 0, 0.75); b.beam([0, top + 30, 0], [0, top + 74, 0], 1.2, steel).ball([0, top + 75, 0], 2.6, 0xff5a3c, 5);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; b.beam([Math.cos(a) * 15, top - 18, Math.sin(a) * 15], [Math.cos(a) * 15, top + 18, Math.sin(a) * 15], 0.9, steel).beam([Math.cos(a) * 26, top - 32, Math.sin(a) * 26], [Math.cos(a) * 26, top - 22, Math.sin(a) * 26], 0.6, steel); }
  b.ball([0, top, 0], 9, 0xffffff, 9);
  const mid = foot + 190, R = 118, n = 20, on = (k, r) => [Math.cos((k / n) * 6.283) * r, mid, Math.sin((k / n) * 6.283) * r];
  for (let k = 0; k < n; k++) { b.truss(on(k, R), on(k + 1, R), 13, 3, steel); b.beam(on(k, R + 9), on(k + 1, R + 9), 5, white, { square: true }); if (k % 2) b.ball(on(k, R + 13), 2.2, lamp, 3.5); }
  for (let k = 0; k < 4; k++) { const a = k * 5 + 1.5; b.truss(on(a, 18), on(a, R), 9, 7, steel); const p = on(a, R + 34), q = on(a, R + 62); b.beam(on(a, R), q, 6, white, { square: true }); b.ball([q[0], q[1] + 6, q[2]], 2.6, 0x86ffd0, 4); b.box([p[0], p[1] + 7, p[2]], [13, 8, 13], red); }
  ring(mid, 34, 30, white); ring(mid + 17, 30, 4, steel); ring(foot, 40, 22, steel); ring(foot - 30, 26, 40, white); ring(foot - 70, 9, 60, steel);
}
function freighter(b) { // some 120 long, its nose to -z
  const colors = [0xc8702c, 0x3c6f9c, 0xb9b4a4, 0x9a3b30];
  b.box([0, 0, 0], [9, 7, 104], 0x8d939a).box([0, 5, 46], [22, 16, 22], 0xb9bcc0).box([0, 15, 42], [14, 6, 10], 0xa4a9ae).box([0, 16, 36.8], [12, 2, 0.6], 0xffd9a0, 2.2).box([0, 1, -52], [16, 10, 14], 0xa9adb2);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box([s * 9.5, 1, 24 - i * 15], [10, 11, 13], colors[(i * 3 + (s > 0 ? 1 : 2)) % 4]);
  for (const s of [-1, 1]) b.drum([s * 7, 5, 58], 4, 4, 0x555a60).box([s * 7, 5, 60.5], [5, 5, 0.6], 0x9fd0ff, 3.5);
}

export function createPillars() {
  const r = createRng(5).fork('pillars'), object = new THREE.Group(), round = new THREE.SphereGeometry(40000, 48, 24);
  const map = createCubeBake(round, { vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKYWARD, uniforms: { uNoise } }, null, { face: 1280, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sky = new THREE.Mesh(round, new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }', fragmentShader: `uniform samplerCube uSky; varying vec3 vDir; void main() { gl_FragColor = vec4(textureCube(uSky, normalize(vDir)).rgb, 1.0); ${OUT} }`, side: THREE.BackSide, depthWrite: false, uniforms: { uSky: { value: map.texture } } }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  const sun = sunPicture(SUN, new THREE.Vector3(300, -200, -1300), 900), uniforms = { uSky: { value: map.texture }, uSunWay: { value: SUN }, uTime: { value: 0 }, ...sun.uniforms };
  const b = builder();
  lighthouse(b.at(LAMP.x, LAMP.y, LAMP.z), 0);
  freighter(b.at(205, -255, -1180, -2.0, 0.03, 0.04));
  freighter(b.at(-170, -60, -2050, 0.25, 0, 0));
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { // the lamps that mark the way through
    const z = -420 - i * 330, mid = 60 * Math.sin(i * 0.7) - 20, x = mid + s * (135 + i * 5), y = -190 + i * 14;
    b.at(x, y, z).beam([0, -16, 0], [0, 8, 0], 1, 0x8a949c).box([0, -16, 0], [6, 4, 6], 0x8a949c).ball([0, 11, 0], 3.2 + i * 0.35, s < 0 ? 0xffb04a : 0x7dffc8, 7);
  }
  const bolt = (from, to, wide, turns) => { let p = new THREE.Vector3(...from); const last = new THREE.Vector3(...to); for (let i = 1; i <= turns; i++) { const q = new THREE.Vector3(...from).lerp(last, i / turns); if (i < turns) q.add(new THREE.Vector3(r.range(-38, 38), r.range(-20, 20), r.range(-20, 20))); b.at(0, 0, 0).beam(p.toArray(), q.toArray(), wide, 0xc4d0ff, { glow: 5 }); if (i === 3 && wide > 2) bolt(q.toArray(), q.clone().add(new THREE.Vector3(-90, -170, 30)).toArray(), 1.3, 5); p = q; } };
  bolt([1090, 1010, -1560], [760, 470, -1610], 2.6, 9);
  const built = b.mesh(builtPaint(AIR, uniforms, [0.3, 0.32, 0.36]));

  const volume = new THREE.WebGL3DRenderTarget(SIDE, SIDE, SIDE, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const seen = new THREE.WebGLRenderTarget(1600, 900, { depthTexture: new THREE.DepthTexture(1600, 900, THREE.FloatType) }), back = { value: new THREE.Matrix4() }, eye = { value: new THREE.Vector3() };
  const flat = (z) => `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, ${z}, 1.0); }`, plane = new THREE.PlaneGeometry(2, 2);
  const walk = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    vertexShader: flat('0.95'), fragmentShader: WALK.replace('void main()', `${SHAPE.slice(SHAPE.indexOf('float billow'), SHAPE.indexOf('float deepAt'))}\nvoid main()`), uniforms: { uNoise, ...uniforms, uGas: { value: volume.texture }, uSeen: { value: seen.depthTexture }, uBack: back, uEye: eye },
    depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendEquation: THREE.AddEquation,
  }));
  walk.frustumCulled = false;
  walk.renderOrder = 50;
  object.add(sky, built, walk);
  return {
    object, sun: SUN,
    bake(renderer) {
      map.bake(renderer);
      sun.draw(renderer, [built]);
      const was = renderer.getRenderTarget(), layer = { value: 0 }, scene = new THREE.Scene(), lens = new THREE.Camera();
      const drawn = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: flat('0.0'), fragmentShader: BAKE, uniforms: { uNoise, uLayer: layer }, depthTest: false }));
      drawn.frustumCulled = false;
      scene.add(drawn);
      for (let i = 0; i < SIDE; i++) { layer.value = (i + 0.5) / SIDE; renderer.setRenderTarget(volume, i); renderer.render(scene, lens); }
      renderer.setRenderTarget(was);
    },
    update(time, camera, renderer) {
      back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      eye.value.copy(camera.position);
      const was = renderer.getRenderTarget(), scene = new THREE.Scene();
      scene.overrideMaterial = new THREE.MeshBasicMaterial({ colorWrite: false });
      scene.add(built);
      renderer.setRenderTarget(seen);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(was);
      object.add(built);
    },
  };
}
