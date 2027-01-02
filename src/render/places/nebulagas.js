// The gas of a nebula laid out by seed (gen/places/nebula.js): its pillars and its sea of cloud. Their shape and the light in them are worked
// out once, in slabs behind the jump, into a volume; each frame walks through that at half size, for color and for how far off the gas
// is, and lays it over what is built at full size by that distance: no ship ever has the gas's coarse edge.
import * as THREE from 'three';
import { uNoise } from '../roguenoise.js';
import { PARS } from './kit.js';

const SIDE = [256, 96, 256], SLAB = 32, SPINE = 160, YOUNG = 8; // the volume, the layers baked at a time, and the most its shaders hold
const WIDE = 11200, AHEAD = -7000, TOP = 2150; // the box: its width, and where it begins ahead of you and ends above
const WALKED = 960, LOW_WALKED = 480; // how wide the walk's own picture is, on High and on Low
const BOX = 'uniform vec3 uBoxLow, uBoxSize;';

const BILLOW = /* glsl */ `
float billow(vec3 p, int n) { float s = 0.0, a = 0.56; for (int i = 0; i < n; i++) { float l = 2.0 * n3(p) - 1.0; s += a * (sqrt(l * l + 0.012) - 0.06); // round lobes, creased where they meet
    p = p * 2.07 + 11.3; a *= 0.5; } return s; }`;
// How deep in the gas a place is, in units: below 0 outside. A pillar's first point has its width below 0.
const SHAPE = /* glsl */ `
varying vec2 vUv; uniform float uLayer; ${BOX}
uniform vec4 uSpine[${SPINE}], uYoung[${YOUNG}]; uniform int uPoints; uniform vec4 uSea, uLake, uOpen; // the sea: its height, its tilt along x and z
${PARS}
${BILLOW}
void main() {
  vec3 p = uBoxLow + vec3(vUv, uLayer) * uBoxSize;
  float deep = -1e4, thick = 330.0;
  for (int i = 1; i < uPoints; i++) {
    vec4 a = uSpine[i - 1], b = uSpine[i];
    if (b.w < 0.0) continue;
    vec3 v = b.xyz - a.xyz; float t = clamp(dot(p - a.xyz, v) / dot(v, v), 0.0, 1.0), w = mix(abs(a.w), b.w, t), d = w - length(p - a.xyz - v * t);
    if (d > deep) { deep = d; thick = w; }
  }
  float calm = uLake.z > 0.0 ? smoothstep(uLake.z - 160.0, uLake.z + 240.0, length(p.xz - uLake.xy) + 420.0 * smoothstep(0.35, 0.65, fbm(vec3(p.xz * 0.0024, 4.0)))) : 1.0; // its shore in bays
  float sea = uSea.x + dot(p.xz, uSea.yz) + 210.0 * (fbm(vec3(p.xz * 0.0016, 1.0)) - 0.45) * mix(0.1, 1.0, calm) - 200.0 * (1.0 - calm) - p.y; // the lake's own bed lies under its mirror (WALK)
  if (uOpen.z > 0.0) sea = min(sea, length(p.xz - uOpen.xy) - uOpen.z);
  float size = mix(clamp(thick / 360.0, 0.55, 1.1), 1.0, step(deep, sea)), still = mix(1.0, mix(0.13, 1.0, calm), smoothstep(-60.0, 60.0, sea - deep));
  float d = max(deep, sea * 0.85);
  if (d > -460.0) {
    vec3 w = p + 130.0 * (vec3(fbm(p * 0.0032), fbm(p * 0.0032 + 5.0), fbm(p * 0.0032 + 9.0)) - 0.47);
    float rough = 520.0 * (billow(w * 0.0036, 2) - 0.3) + 110.0 * (billow(w * 0.0105 + 7.0, 1) - 0.24);
    d += clamp(rough * size * still, -240.0, 200.0);
    for (int i = 0; i < ${YOUNG}; i++) if (uYoung[i].w > 0.0) { vec3 v = p - uYoung[i].xyz; d -= 330.0 * uYoung[i].w * exp(-dot(v, v) / (26000.0 * uYoung[i].w)); } // a hollow each new star has blown for itself
  }
  gl_FragColor = vec4(d, 0.0, 0.0, 1.0);
}`;
// The light in it: the great light through the gas that stands before it, the new stars', and how open it is to the sky.
const LIGHT = /* glsl */ `
varying vec2 vUv; uniform float uLayer; ${BOX}
uniform sampler3D uShape; uniform vec4 uYoung[${YOUNG}]; uniform vec3 uGlowWay;
float deepAt(vec3 p) { return textureLod(uShape, (p - uBoxLow) / uBoxSize, 0.0).r; }
void main() {
  vec3 p = uBoxLow + vec3(vUv, uLayer) * uBoxSize;
  float d = deepAt(p), key = 0.0, young = 0.0, open = 0.0;
  if (d > -240.0) {
    float s = 0.0;
    for (int i = 1; i <= 24; i++) s += smoothstep(-20.0, 90.0, deepAt(p + uGlowWay * float(i) * float(i) * 2.8)) * float(i) * 5.6;
    key = exp(-s / 130.0);
    s = 0.0;
    for (int i = 1; i <= 6; i++) s += smoothstep(-20.0, 120.0, deepAt(p + vec3(-0.35, 0.8, 0.48) * float(i) * 48.0));
    open = exp(-s * 0.55);
    for (int k = 0; k < ${YOUNG}; k++) {
      vec3 v = uYoung[k].xyz - p; float l = length(v), h = 0.0;
      if (uYoung[k].w > 0.0 && l < 900.0) { for (int i = 1; i <= 6; i++) h += smoothstep(0.0, 130.0, deepAt(p + v * float(i) / 7.0)) * l / 7.0; young += uYoung[k].w * exp(-h / 160.0) / (1.0 + l * l / 8000.0); }
    }
  }
  gl_FragColor = vec4(d, key, young, open);
}`;
const WALK = /* glsl */ `
layout(location = 0) out vec4 outColor; layout(location = 1) out vec4 outFar;
varying vec2 vUv; ${BOX}
uniform sampler3D uGas; uniform mat4 uBack; uniform vec3 uEye, uSeaTint, uBodyTint, uEdgeTint, uLamp, uBeam; uniform vec4 uBolts[2], uSea, uLake; uniform vec4 uStar; uniform vec3 uStarTint, uGlowSide; uniform float uLampSize; uniform int uSteps; uniform float uDeep, uHeld;
${PARS}
${BILLOW}
const mat3 ASKEW = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64); // the lobes' noise lies square: turned, no wall of them is seen square on
#ifdef LAKE
// The light goes on from hit, far along it, off the lake: as if it came from your own image under it.
void mirrored(vec3 hit, float far, inout vec3 from, inout vec3 way, out vec3 sheen) {
  vec3 up = normalize(vec3(-uSea.y, 1.0, -uSea.z) + 0.05 * smoothstep(2600.0, 300.0, far) * (vec3(fbm(hit * 0.011), 0.5, fbm(hit * 0.011 + 7.0)) - 0.5));
  sheen = mix(uSeaTint * 0.25 + 0.12, uSeaTint * 0.7 + 0.45, pow(1.0 - clamp(-dot(way, up), 0.0, 1.0), 3.0));
  way = reflect(way, up); way.y = max(way.y, 0.004); way = normalize(way); from = hit - way * far;
}
#endif
void main() {
  vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(a.xyz / a.w - uEye), c = vec3(0.0), glow = vec3(0.0), from = uEye, sheen = vec3(1.0), sky = textureLod(uSky, d, 4.0).rgb;
  float end = d.y > 0.0 ? min((uBoxLow.y + uBoxSize.y - uEye.y) / max(d.y, 1e-4), 13000.0) : 13000.0;
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), coarse = 170.0 / float(uSteps), t = 12.0 + 16.0 * dither, clear = 1.0, far = 0.0, all = 0.0;
#ifdef LAKE
  float over = uEye.y + 100.0 - uSea.x - dot(uEye.xz, uSea.yz), sinks = dot(d.xz, uSea.yz) - d.y, lake = uLake.z > 0.0 && over > 0.0 && sinks > 0.0 ? over / sinks : -1.0, met = 0.0;
  if (lake > 0.0 && length(uEye.xz + d.xz * lake - uLake.xy) > uLake.z + 240.0) lake = -1.0;
#else
  const float lake = -1.0, met = 0.0;
#endif
  for (int i = 0; i < uSteps; i++) {
#ifdef LAKE
    if (lake > 0.0 && t >= lake) {
      mirrored(uEye + d * lake, lake, from, d, sheen);
      met = lake; lake = -1.0; sky = textureLod(uSky, d, 4.0).rgb; end = min(met + (uBoxLow.y + uBoxSize.y - from.y - d.y * met) / d.y, 13000.0);
    }
#endif
    if (t >= end || clear < 0.04) break;
    vec3 p = from + d * t;
    vec4 g = textureLod(uGas, (p - uBoxLow) / uBoxSize, 0.0); // past its sides it comes mirrored, far off in the haze
    float cut = 170.0 * smoothstep(760.0, 140.0, t) + 520.0 * smoothstep(340.0, 60.0, t); // open about you, for a fight within it to be seen: cut away, its new skin as sharp as any
    float deep = g.r - cut, pace = clamp(max(-g.r * 0.5, -deep * 0.2), (9.0 + t * 0.0045) * coarse * (1.0 + 1.2 * (1.0 - clear)), 800.0) * (0.86 + 0.28 * dither);
    if (deep > -75.0) {
      vec3 q = ASKEW * (p * 0.013) + 3.0 * fbm(p * 0.006); float near = smoothstep(3200.0, 500.0, t), close = smoothstep(1100.0, 250.0, t), lobes = billow(q, 2), small = billow(ASKEW * q * 4.3 + 35.0, 2);
      float fine = (lobes + mix(0.25, 0.42, close) * small - 0.34) * (92.0 + cut * 0.35);
      if (t < 1900.0) fine += (fbm(p * 0.09) - 0.47) * 34.0 * smoothstep(1900.0, 200.0, t);
      float dense = smoothstep(0.0, mix(mix(48.0, 105.0, smoothstep(300.0, 1800.0, t)), 24.0, close), deep + fine);
      if (dense > 0.002) {
        float much = fbm(p * 0.0016 + 2.0), high = smoothstep(0.0, 1900.0, p.y - uSea.x - dot(p.xz, uSea.yz)), crease = smoothstep(-34.0, 30.0, fine);
        vec3 tint = mix(uSeaTint, uBodyTint, smoothstep(0.36, 0.62, much * 0.55 + 0.5 * high));
        vec3 hue = mix(tint / max(max(tint.r, tint.g), tint.b), vec3(0.6), 0.12); float fight = smoothstep(3800.0, 1700.0, t) * smoothstep(1000.0, 350.0, p.y) * smoothstep(0.03, 0.36, high); // behind a fight the pale light takes the gas's own deep colour, and none is as bright as a ship; the crowns, the sea and all far off keep theirs
        vec3 light = tint * (0.11 + 0.8 * g.a * g.a) * (0.45 + 0.65 * crease) + uEdgeTint * mix(vec3(1.0), hue * 0.62, fight) * pow(max(g.g, 0.0), 2.6) * (0.5 + 0.5 * crease) * mix(1.0, 0.12 + 0.88 * smoothstep(0.55, 0.4, much), uDeep * (1.0 - high)); // uDeep: clouds' shadows on a wide open sea
        light += mix(uBodyTint * vec3(2.6, 1.6, 0.9), vec3(1.0, 0.66, 0.3), min(g.b * 1.8, 1.0)) * pow(max(g.b, 0.0), 1.25) * (3.0 - 1.7 * fight) * (0.7 + 0.3 * crease);
        for (int k = 0; k < 2; k++) if (uBolts[k].w > 0.0) { vec3 f = p - uBolts[k].xyz; light += uBolts[k].w * (vec3(0.4, 0.5, 1.1) * 0.7 * exp(-dot(f, f) / 60000.0) + vec3(0.2, 0.25, 0.8) * 0.4 * exp(-length(f) / 260.0)) * (0.3 + 0.8 * crease); }
        vec3 v = p - uLamp, lit = vec3(0.0); float s = dot(v, uBeam), o = length(v - uBeam * s), r = 9.0 * uLampSize + max(s, 0.0) * 0.05;
        if (s > 0.0) lit = vec3(0.8, 1.0, 1.1) * 1.3 * (exp(-o * o / (r * r)) + 0.13 * exp(-o / (r * 2.6))) * exp(-s / (2200.0 * uLampSize)) * exp(-max(deep - 25.0, 0.0) / 55.0);
        light += vec3(1.0, 0.7, 0.4) * 0.3 / (1.0 + dot(v, v) / 9000.0);
        if (near > 0.0) light *= mix(1.0, 0.3 + 1.4 * clamp(0.5 + 1.9 * (lobes - billow(q + ASKEW * uGlowSide, 2)), 0.0, 1.0), near); // each lobe round: lit on the side of the light
        light /= 1.0 + uHeld * fight * max(max(light.r, light.g), light.b); // the brighter the gas, the more it is held
        light = mix(light, sky * 1.1, 1.0 - exp(-t / 5600.0));
        float took = (1.0 - exp(-dense * pace / 26.0)) * clear;
        c += light * took * sheen; glow += lit * took * sheen; far += (met > 0.0 ? met : t) * took; all += took; clear -= took;
      }
    }
    t = lake > 0.0 ? min(t + pace, lake) : t + pace;
  }
#ifdef LAKE
  if (lake > 0.0 && clear > 0.02) { mirrored(uEye + d * lake, lake, from, d, sheen); met = lake; }
#endif
  if (clear < 0.04) { c /= 1.0 - clear; clear = 0.0; } // nothing more shows
  vec3 star = uStar.xyz - from; float wide = length(star), off = acos(clamp(dot(d, star) / wide, -1.0, 1.0)) / asin(min(uStar.w / wide, 1.0)), veil = off < 6.0 ? smoothstep(0.3, 0.62, fbm(d * 9.0 + 3.0)) : 0.5;
  c += sheen * uStarTint * (0.85 * exp(-off * off * 3.2) * (0.45 + 0.55 * veil) + 0.34 * exp(-off * 1.1) * (0.6 + 0.4 * veil)) * (0.12 + 0.88 * clear); // the star: no disc, a glow behind the cloud
  if (met > 0.0) { c += textureLod(uSky, d, 2.0).rgb * sheen * clear; far += met * clear; all += clear; clear = 0.0; }
  outColor = vec4(held(c) + glow, clear); outFar = vec4(all > 0.0 ? far / all : 20000.0);
}`;
const LAID = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSeen, uFar; uniform vec4 uLens; // half the view's tangents, near and far
void main() {
  vec2 o = 0.95 / vec2(textureSize(uSeen, 0)), q = vec2(-o.x, o.y); // four between its points: the walk's grain averaged out
  vec4 c = 0.25 * (texture2D(uSeen, vUv + o) + texture2D(uSeen, vUv - o) + texture2D(uSeen, vUv + q) + texture2D(uSeen, vUv - q));
  float z = texture2D(uFar, vUv).r / length(vec3((vUv * 2.0 - 1.0) * uLens.xy, 1.0));
  gl_FragColor = c;
  gl_FragDepth = clamp(uLens.w / (uLens.w - uLens.z) * (1.0 - uLens.z / max(z, uLens.z)), 0.0, 0.999999);
}`;
const plane = new THREE.PlaneGeometry(2, 2), FLAT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const full = (material) => { const m = new THREE.Mesh(plane, material); m.frustumCulled = false; return m; };
const pad = (list, n) => [...list, ...Array.from({ length: n - list.length }, () => new THREE.Vector4())];

/** A volume of halves that comes mirrored past its sides. */
function volume(format) {
  const v = new THREE.WebGL3DRenderTarget(...SIDE, { depthBuffer: false });
  Object.assign(v.texture, { format, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapR: THREE.MirroredRepeatWrapping });
  return v;
}

/**
 * The gas of `place`, made in steps: `mesh`, laid over what is built; `update(camera, quality)` before each frame, the walk. `tints`: the sea's, the
 * bodies' and the edges' colors; `glowWay`: the great light's; `young`: its new stars, `[x, y, z, strength]`; `deep`: how far clouds shade its sea, 0 to 1; `uniforms`: `uSky`, `uLamp`, `uBeam`, `uLampSize`, `uBolts`.
 */
export function* buildGas(place, gfx, { tints, glowWay, young, uniforms, deep, held }) {
  const { level, way, slope, lake, open } = place.sea, low = level - slope * WIDE * 0.6 - 260, forget = [];
  const spine = place.pillars.flatMap((p) => p.spine.map(([x, y, z, w], i) => new THREE.Vector4(x, y, z, i ? w : -w))), points = spine.length;
  if (points > SPINE) throw new Error(`${points} points of gas, room for ${SPINE}`);
  const shape = volume(THREE.RedFormat), gas = volume(THREE.RGBAFormat), all = {
    uNoise, ...uniforms, uBoxLow: { value: new THREE.Vector3(-WIDE / 2, low, AHEAD) }, uBoxSize: { value: new THREE.Vector3(WIDE, TOP - low, WIDE) }, uGlowWay: { value: glowWay }, uGlowSide: { value: glowWay.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 0.8, 0)).setLength(0.24) },
    uSea: { value: new THREE.Vector4(level, slope * Math.sin(way), -slope * Math.cos(way), 0) }, uYoung: { value: pad(young.slice(0, YOUNG).map((y) => new THREE.Vector4(...y)), YOUNG) },
  };
  const layer = { value: 0 }, lens = new THREE.Camera(), made = [];
  const quad = (fragmentShader, more, extra = {}) => {
    const m = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader, uniforms: { ...all, ...more }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra });
    made.push(m);
    return new THREE.Scene().add(full(m));
  };
  const ring = (o) => ({ value: new THREE.Vector4(o?.x ?? 0, o?.z ?? 0, o?.radius ?? 0, 0) });
  const shaping = quad(SHAPE, { uLayer: layer, uSpine: { value: pad(spine, SPINE) }, uPoints: { value: points }, uLake: ring(lake), uOpen: ring(open) });
  const lighting = quad(LIGHT, { uLayer: layer, uShape: { value: shape.texture } });
  for (const [scene, target] of [[shaping, shape], [lighting, gas]]) {
    for (let from = 0; from < SIDE[2]; from += SLAB) {
      forget.push(gfx.bake((renderer) => {
        const was = renderer.getRenderTarget();
        for (let i = from; i < from + SLAB; i++) { layer.value = (i + 0.5) / SIDE[2]; renderer.setRenderTarget(target, i); renderer.render(scene, lens); }
        renderer.setRenderTarget(was);
      }));
      yield;
    }
  }
  const seen = new THREE.WebGLRenderTarget(WALKED, 540, { count: 2, type: THREE.HalfFloatType, depthBuffer: false }), back = { value: new THREE.Matrix4() }, eye = { value: new THREE.Vector3() }, steps = { value: 150 }, view = { value: new THREE.Vector4() };
  const walk = quad(WALK, { uGas: { value: gas.texture }, uBack: back, uEye: eye, uSteps: steps, uLake: ring(lake), uDeep: { value: deep }, uHeld: { value: held }, uSeaTint: { value: tints[0] }, uBodyTint: { value: tints[1] }, uEdgeTint: { value: tints[2] } }, { glslVersion: THREE.GLSL3, defines: lake ? { LAKE: 1 } : {} });
  const mesh = full(new THREE.ShaderMaterial({
    vertexShader: FLAT, fragmentShader: LAID, uniforms: { uSeen: { value: seen.textures[0] }, uFar: { value: seen.textures[1] }, uLens: view },
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendEquation: THREE.AddEquation,
  }));
  mesh.renderOrder = -60; // before all else that is seen through: what lies behind the gas is behind it
  let renderer = null;
  forget.push(gfx.bake((by) => { renderer = by; }));
  return {
    mesh,
    update(camera, quality) {
      const coarse = quality === 'low', w = coarse ? LOW_WALKED : WALKED, h = Math.round(w / camera.aspect), was = renderer.getRenderTarget(), lens4 = camera.projectionMatrix.elements;
      if (seen.width !== w || seen.height !== h) seen.setSize(w, h);
      steps.value = coarse ? 70 : 150;
      camera.updateMatrixWorld();
      back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      eye.value.setFromMatrixPosition(camera.matrixWorld);
      view.value.set(1 / lens4[0], 1 / lens4[5], camera.near, camera.far);
      renderer.setRenderTarget(seen);
      renderer.render(walk, lens);
      renderer.setRenderTarget(was);
    },
    dispose() {
      for (const f of forget) f();
      for (const o of [...made, mesh.material, shape, gas, seen]) o.dispose();
    },
  };
}
