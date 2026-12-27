// The gas giant's sea of cloud: a real body of cloud, not a floor. Before each frame's picture is drawn it is marched
// through at a fraction of the frame's size (the map and the noise of bake.js say how thick it is where), laid over what the
// last frames saw of it, and kept as its light, how much it covers and how far off it lies. One whole screen in the
// scene then lays it over everything solid: a ship, a pipe or a shot goes into it as deep as the cloud there says, never
// cut by a plane. Nothing in the sim knows of its billows: they are drawn, not solid.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RISE, TILE, createSeaBake } from './bake.js';

const INSIDE = 40;         // units under the level at which the light has wholly turned to come from above
export const BOLTS = 3;    // the lightnings it can glow from at once
export const SHADERS = 4;  // the works whose shade falls on it
/** Of the frame's height, how much the march has, its most steps and how long they are: by quality. */
const DETAIL = Object.freeze({ high: Object.freeze({ scale: 0.29, steps: 78, stride: 1 }), low: Object.freeze({ scale: 0.36, steps: 48, stride: 1.4 }) });
const KEPT = 0.9;          // of what the last frames saw, how much a frame keeps
const LEAP = 60;           // the camera gone further than this in a frame has cut: nothing is kept
const FAR = 5600;          // where it ends in haze
const PARTED = [7, 46];    // round the camera, from none of it to all of it: your own ship is always seen
const LOOSE = [70, 330];   // the heights, over the level, that the loose cloud drifts at

const SCREEN = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';

const MARCH = /* glsl */ `
precision highp sampler3D;
layout(location = 1) out highp vec4 oFar;
varying vec2 vUv;
uniform sampler2D uMap;
uniform sampler3D uNoise;
uniform mat4 uToWorld;
uniform vec3 uEye, uSunDir, uSunLight, uSkyLight, uDeep, uUmber, uCream, uHaze;
uniform vec2 uDrift;
uniform vec4 uBolt[${BOLTS}], uWorks[${SHADERS}];
uniform float uLevel, uTime, uShift, uLit;
uniform float uFog;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// How thick it is at p (over the level), under the top the map gives it: 0 to 1.
float thick(vec3 p, float top, float far, out float deep, out float grain) {
  vec3 q = (p + vec3(uDrift.x, 0.0, uDrift.y)) / 430.0;
  vec4 n = texture(uNoise, q);
  float lifted = top + (n.r - 0.5) * 118.0;
  deep = lifted - p.y;
  grain = n.r;
  if (deep < -26.0) return 0.0;
  float fine = far * 0.62;
  if (fine > 0.02) {
    vec4 m = texture(uNoise, (p + vec3(uDrift.x * 1.6, -uTime * 2.2, uDrift.y * 1.6)) / 104.0);
    deep -= (1.0 - m.g) * 46.0 * fine - 9.0 * fine;
    grain = mix(grain, m.g, 0.45);
    float close = far * 6.0 - 5.0; // shreds, near by
    if (close > 0.0) deep -= (1.0 - texture(uNoise, (p + vec3(uDrift.x * 2.2, -uTime * 3.0, uDrift.y * 2.2)) / 33.0).g) * 17.0 * close - 6.0 * close;
  }
  return smoothstep(0.0, 1.0, deep / 26.0);
}
// The loose cloud over it, that goes its own way: 0 to 1.
float loose(vec3 p) {
  float band = smoothstep(${LOOSE[0].toFixed(1)}, ${(LOOSE[0] + 60).toFixed(1)}, p.y) * (1.0 - smoothstep(${(LOOSE[1] - 130).toFixed(1)}, ${LOOSE[1].toFixed(1)}, p.y));
  if (band <= 0.0) return 0.0;
  vec3 q = (p - vec3(uDrift.x * 2.6, 0.0, uDrift.y * 2.6)) * vec3(1.0, 2.1, 1.0) / 940.0;
  float n = texture(uNoise, q).b;
  if (n < 0.44) return 0.0; // whatever its grain
  float m = texture(uNoise, q * 4.3).r;
  return smoothstep(0.66, 0.86, n * 0.82 + m * 0.3 * band) * band;
}
void reached(float cover, float t, inout vec3 depths) { depths = min(depths, vec3(cover > 0.2 ? t : 1e4, cover > 0.5 ? t : 1e4, cover > 0.8 ? t : 1e4)); }
void main() {
  vec4 far4 = uToWorld * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 way = normalize(far4.xyz / far4.w - uEye), eye = uEye - vec3(0.0, uLevel, 0.0);
  float top = ${(RISE.high + 60).toFixed(1)}, t = 0.0, end = ${FAR.toFixed(1)};
  if (eye.y > top) t = way.y < -1e-4 ? (top - eye.y) / way.y : end;
  else if (way.y > 1e-4) end = min(end, (top - eye.y) / way.y);
  float jitter = fract(ign(gl_FragCoord.xy) + uShift), left = 1.0, at = 0.0, sum = 0.0, body = 1.0, veil = 0.0;
  vec3 depths = vec3(end); // how far off a fifth, a half and four fifths of it lies: what a solid thing goes into it by
  vec3 light = vec3(0.0);
  float sunward = dot(way, uSunDir), glow = 0.62 + 0.9 * pow(max(sunward, 0.0), 6.0) + 0.22 * max(-sunward, 0.0);
  float last = 6.0;
  t += jitter * (6.0 + t * 0.012);
  for (int i = 0; i < STEPS; i++) {
    if (t >= end || left < 0.015) break;
    vec3 p = eye + way * t;
    vec4 m = texture(uMap, p.xz / ${TILE.toFixed(1)} + 0.5);
    float fineStep = STRIDE * (6.0 + t * 0.0135), over = p.y - m.r;
    if (over > 96.0) { // clear of it: on in long steps, short among the loose cloud
      last = clamp((over - 60.0) * 0.62, fineStep, STRIDE * (34.0 + t * 0.05));
      float w = p.y < ${LOOSE[1].toFixed(1)} && t < 3000.0 ? loose(p) : 0.0;
      if (w > 0.0) {
        last = min(last, STRIDE * (19.0 + t * 0.016));
        float a = (1.0 - exp(-w * 0.012 * last)) * smoothstep(20.0, 150.0, t);
        vec3 c = mix(uUmber, uCream, 0.72) * (uSunLight * glow * 0.8 * (1.0 - 0.4 * w) + uSkyLight);
        float haze = 1.0 - exp(-pow(max(t / uFog, 0.0), 1.6));
        light += left * a * mix(c, uHaze, haze);
        at += left * a * t; sum += left * a;
        left *= 1.0 - a;
        veil += (1.0 - veil) * a;
        reached(1.0 - body * (1.0 - 0.45 * smoothstep(0.5, 1.0, veil)), t, depths); // the thin of it hides nothing
      }
      t += last * (0.9 + 0.2 * jitter);
      continue;
    }
    float deep, grain, near = clamp(1.0 - t / 2600.0, 0.0, 1.0), d = thick(p, m.r, near, deep, grain);
    if (d > 0.0) {
      d *= smoothstep(${PARTED[0].toFixed(1)}, ${PARTED[1].toFixed(1)}, t);
      float lie = clamp(deep / 90.0, 0.0, 1.0), knot = smoothstep(0.38, 0.78, grain);
      float a = 1.0 - exp(-d * mix(0.35 + 1.3 * grain, 0.12 + 1.5 * knot, lie) * fineStep * 0.048);
      // Sunward of here: the shade of the great shapes, off the map, and of the billow it is in, a sample on.
      float sun = smoothstep(-34.0, 30.0, p.y - m.g), beyond, still;
      if (sun > 0.0) {
        vec3 s = p + uSunDir * 24.0;
        float o = thick(s, texture(uMap, s.xz / ${TILE.toFixed(1)} + 0.5).r, 0.0, beyond, still);
        sun *= mix(1.0, exp(-max(0.0, beyond + 14.0) * 0.026), 0.9);
      }
      if (sun > 0.0 && t < 2200.0) for (int k = 0; k < ${SHADERS}; k++) { vec3 o = p + vec3(0.0, uLevel, 0.0) - uWorks[k].xyz; float down = dot(o, uSunDir); if (down < 0.0) { vec3 off = o - uSunDir * down; sun *= 1.0 - 0.62 * (1.0 - smoothstep(uWorks[k].w * 0.45, uWorks[k].w, length(off))) * exp(down / 700.0); } }
      float open = m.a * (1.0 - 0.72 * lie);
      vec3 tone = mix(uUmber, uCream, m.b);
      // In the thick of it what is left is the day let down through it, thinner the deeper, and light and dark as it is thin and thick.
      vec3 c = tone * (uSunLight * sun * glow + uSkyLight * open + uDeep * exp(min(0.0, p.y - 20.0) / 150.0) * (1.5 - 1.05 * knot));
      if (uLit > 0.0) for (int k = 0; k < ${BOLTS}; k++) if (uBolt[k].w > 0.0) { vec3 o = p - uBolt[k].xyz; float r2 = dot(o, o); c += vec3(1.0, 0.93, 0.86) * uBolt[k].w * exp(-r2 / 95000.0) * (0.55 + 1.1 * exp(-r2 / 9000.0)) * (0.45 + 1.1 * grain); }
      float haze = 1.0 - exp(-pow(max(t / uFog, 0.0), 1.6));
      c = mix(c, uHaze * (1.0 + 0.5 * pow(max(sunward, 0.0), 5.0)), haze);
      light += left * a * c;
      at += left * a * t; sum += left * a;
      left *= 1.0 - a;
      body *= 1.0 - a;
      reached(1.0 - body * (1.0 - 0.45 * smoothstep(0.5, 1.0, veil)), t, depths);
      last = fineStep;
    } else last = max(fineStep, min((-26.0 - deep) * 0.5, 40.0));
    t += last;
  }
  float cover = 1.0 - left;
  if (left < 0.03) { light /= cover; cover = 1.0; }
  float mean = sum > 1e-4 ? at / sum : ${FAR.toFixed(1)};
  // Out at the edge it goes over into the haze the sky ends in.
  float edge = 1.0 - smoothstep(${(FAR * 0.72).toFixed(1)}, ${FAR.toFixed(1)}, mean);
  gl_FragColor = vec4(light, cover) * edge;
  oFar = vec4(depths, mean);
}`;

// What the last frames saw, where it was then, no brighter nor darker than what this one sees about it.
const SETTLE = /* glsl */ `
layout(location = 1) out highp vec4 oFar;
varying vec2 vUv;
uniform sampler2D tNow, tFar, tWas, tWasFar;
uniform mat4 uToWorld, uWasClip;
uniform vec3 uEye;
uniform vec2 uTexel;
uniform float uKept;
void main() {
  vec4 now = texture2D(tNow, vUv), low = now, high = now, away = texture2D(tFar, vUv);
  vec4 seen = now, seenFar = away;
  if (uKept > 0.0) {
    vec4 mean = now, square = now * now;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue; vec4 c = texture2D(tNow, vUv + vec2(x, y) * uTexel); mean += c; square += c * c; }
    mean /= 9.0;
    seen = now = mix(now, mean, 0.7); // the march's own grain, more of it the faster you go
    vec4 wide = sqrt(max(square / 9.0 - mean * mean, 0.0)) * 1.4 + 0.004;
    vec4 far4 = uToWorld * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec4 clip = uWasClip * vec4(uEye + normalize(far4.xyz / far4.w - uEye) * away.w, 1.0);
    vec2 was = clip.xy / max(clip.w, 1e-3) * 0.5 + 0.5;
    if (clip.w > 0.0 && all(greaterThan(was, vec2(0.0))) && all(lessThan(was, vec2(1.0)))) {
      seen = mix(now, clamp(texture2D(tWas, was), mean - wide, mean + wide), uKept);
      seenFar = mix(away, texture2D(tWasFar, was), uKept * 0.8);
    }
  }
  // A number that is none would be kept for good.
  if (any(equal(floatBitsToUint(seen) & uvec4(0x7f800000u), uvec4(0x7f800000u)))) seen = vec4(0.0);
  if (any(equal(floatBitsToUint(seenFar) & uvec4(0x7f800000u), uvec4(0x7f800000u)))) seenFar = vec4(5000.0);
  gl_FragColor = seen;
  oFar = seenFar;
}`;

// Over everything solid: at each point as far off as the cloud there, that far taken by chance from where it begins to where it is thick,
// so what goes into it goes out of sight by degrees.
const LAID = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tCloud, tFar;
uniform mat4 uToWorld;
uniform vec3 uEye, uAhead;
uniform vec2 uNearFar;
uniform float uShift, uUnder;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec4 c = texture2D(tCloud, vUv);
  if (c.a < 0.004) discard;
  vec3 far = texture2D(tFar, vUv).xyz;
  float u = fract(ign(gl_FragCoord.xy) + uShift), d = max(u < 0.5 ? mix(far.y - (far.y - far.x) * 0.8, far.y, u * 2.0) : mix(far.y, far.y + min(far.z - far.y, 160.0) * 1.6, u * 2.0 - 1.0), 2.0);
  vec4 far4 = uToWorld * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 way = normalize(far4.xyz / far4.w - uEye);
  float z = max(d * dot(way, uAhead), uNearFar.x * 1.01);
  gl_FragDepth = clamp((uNearFar.y / (uNearFar.y - uNearFar.x)) * (1.0 - uNearFar.x / z), 0.0, 0.99999);
  gl_FragColor = vec4(c.rgb / c.a, 1.0); // as thick cloud is seen; then as much of it as there is
  gl_FragColor.rgb *= mix(1.0, exp2(way.y * (way.y > 0.0 ? 0.95 : 1.7)), uUnder); // down inside it the light comes from above, so you know the way out
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb, 1.0) * c.a;
}`;

// The same worn by a solid thing's own material, smoothly: how much of the cloud lies before it, laid over it there.
const VEIL_PARS = /* glsl */ `
uniform sampler2D uSeaLight, uSeaFar;
uniform vec2 uSeaFrame;`;
const VEIL = /* glsl */ `
{
  vec2 seaAt = gl_FragCoord.xy / uSeaFrame;
  vec3 far = texture2D(uSeaFar, seaAt).xyz;
  vec4 sea = texture2D(uSeaLight, seaAt);
  float from = far.x - min((far.y - far.x) * 0.7 + 6.0, far.x * 0.6); // begun a little before the cloud, never at the eye where it is thin and long
  float d = length(vViewPosition), into = d < far.y ? 0.5 * smoothstep(from, far.y, d) : 0.5 + 0.5 * smoothstep(far.y, far.y + min(far.z - far.y, 160.0) * 1.7 + 6.0, d);
  outgoingLight = mix(outgoingLight, sea.rgb / max(sea.a, 0.05), into * into * (3.0 - 2.0 * into) * sea.a);
}`;

const pair = () => new THREE.WebGLRenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });

/**
 * The sea of cloud of a gas giant, its level at `level`, lit from `sunDir`. `tones`: `{ sun, sky, deep, umber, cream, haze }`, colours as drawn.
 * `object` goes in the scene; `draw(renderer, camera, quality)` before the scene is drawn each frame (it leaves the render
 * target as it was); `update(time)`; `bolts` and `works` are what lights and shades it: a Vector4 each, a bolt's place over
 * the level and its strength, a work's place and the half-width of its shade. `veil(material)`: that material, one of the kit's, goes into
 * the cloud smoothly, where by itself a solid thing does so by specks.
 */
export function createCloudSea({ level, sunDir, tones, wind, seed, fog }) {
  const bake = createSeaBake(sunDir, seed);
  const bolts = Array.from({ length: BOLTS }, () => new THREE.Vector4()), works = Array.from({ length: SHADERS }, () => new THREE.Vector4(0, 1e6, 0, 1));
  const toWorld = { value: new THREE.Matrix4() }, eye = { value: new THREE.Vector3() }, shift = { value: 0 }, texel = { value: new THREE.Vector2() };
  const march = {
    uMap: { value: bake.map }, uNoise: { value: bake.noise }, uToWorld: toWorld, uEye: eye, uSunDir: { value: sunDir },
    uSunLight: { value: tones.sun }, uSkyLight: { value: tones.sky }, uDeep: { value: tones.deep }, uUmber: { value: tones.umber }, uCream: { value: tones.cream }, uHaze: { value: tones.haze },
    uDrift: { value: new THREE.Vector2() }, uBolt: { value: bolts }, uWorks: { value: works }, uLevel: { value: level }, uTime: { value: 0 }, uLit: { value: 0 }, uShift: shift, uFog: { value: fog },
  };
  const whole = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SCREEN, fragmentShader: `layout(location = 0) out highp vec4 oLight;\n#define gl_FragColor oLight\n${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const marches = Object.fromEntries(Object.entries(DETAIL).map(([q, { steps, stride }]) => [q, whole(MARCH.replace('STEPS', String(steps)).replaceAll('STRIDE', stride.toFixed(2)), march)]));
  const settle = whole(SETTLE, { tNow: { value: null }, tFar: { value: null }, tWas: { value: null }, tWasFar: { value: null }, uToWorld: toWorld, uWasClip: { value: new THREE.Matrix4() }, uEye: eye, uTexel: texel, uKept: { value: 0 } });
  const now = pair(), kept = [pair(), pair()];
  const screen = new FullScreenQuad(settle);
  const laid = new THREE.ShaderMaterial({
    vertexShader: SCREEN, fragmentShader: LAID, transparent: true, depthWrite: true, fog: false, toneMapped: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { tCloud: { value: null }, tFar: { value: null }, uToWorld: toWorld, uEye: eye, uAhead: { value: new THREE.Vector3() }, uNearFar: { value: new THREE.Vector2() }, uShift: shift, uUnder: { value: 0 } },
  });
  const object = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), laid);
  object.name = 'sea of cloud';
  object.userData.bolts = bolts; // for whoever films a flash
  object.frustumCulled = false;
  object.renderOrder = -5; // after all that is solid, before all else that is see-through

  // Never seen: what it is worked out with, in the scene so that a view compiles it with the rest, before it is first drawn.
  for (const material of [...Object.values(marches), settle]) {
    const swatch = new THREE.Mesh(object.geometry, material);
    swatch.visible = false;
    object.add(swatch);
  }

  const wasClip = new THREE.Matrix4(), wasEye = new THREE.Vector3(0, 1e9, 0), size = new THREE.Vector2();
  const seen = { uSeaLight: laid.uniforms.tCloud, uSeaFar: laid.uniforms.tFar, uSeaFrame: { value: size } };
  let turn = 0, frames = 0;
  return {
    object, bolts, works,
    veil(material) {
      const { onBeforeCompile } = material, key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        onBeforeCompile.call(material, shader, renderer);
        Object.assign(shader.uniforms, seen);
        shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${VEIL_PARS}\nvoid main() {`).replace('#include <opaque_fragment>', `${VEIL}\n#include <opaque_fragment>`);
        if (!shader.fragmentShader.includes('seaAt')) throw new Error("the kit's material no longer ends as it did");
      };
      material.customProgramCacheKey = () => `${key} in the sea`;
      return material;
    },
    bake: (renderer) => { bake.bake(renderer); wasEye.y = 1e9; },
    /** After this frame's `bolts` are set. */
    update(time) {
      march.uTime.value = time;
      march.uLit.value = 0;
      for (const b of bolts) march.uLit.value = Math.max(march.uLit.value, b.w);
      march.uDrift.value.set(-wind.x * time, -wind.y * time);
    },
    draw(renderer, camera, quality) {
      const target = renderer.getRenderTarget(), { scale } = DETAIL[quality];
      if (target) size.set(target.width, target.height); else renderer.getDrawingBufferSize(size);
      const w = Math.max(1, Math.round(size.x * scale)), h = Math.max(1, Math.round(size.y * scale));
      const fresh = now.width !== w || now.height !== h;
      if (fresh) { now.setSize(w, h); kept[0].setSize(w, h); kept[1].setSize(w, h); }
      texel.value.set(1 / w, 1 / h);
      eye.value.setFromMatrixPosition(camera.matrixWorld);
      toWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      shift.value = (frames++ * 0.61803398875) % 1;
      const cut = fresh || wasEye.distanceTo(eye.value) > LEAP;
      settle.uniforms.uKept.value = cut ? 0 : KEPT;
      const was = kept[turn], next = kept[turn ^= 1];
      screen.material = marches[quality];
      renderer.setRenderTarget(now);
      screen.render(renderer);
      const s = settle.uniforms;
      s.tNow.value = now.textures[0]; s.tFar.value = now.textures[1]; s.tWas.value = was.textures[0]; s.tWasFar.value = was.textures[1];
      s.uWasClip.value.copy(wasClip);
      screen.material = settle;
      renderer.setRenderTarget(next);
      screen.render(renderer);
      wasClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      wasEye.copy(eye.value);
      const u = laid.uniforms;
      u.tCloud.value = next.textures[0]; u.tFar.value = next.textures[1];
      camera.getWorldDirection(u.uAhead.value);
      u.uNearFar.value.set(camera.near, camera.far);
      u.uUnder.value = Math.min(1, Math.max(0, (level - eye.value.y) / INSIDE));
      renderer.setRenderTarget(target);
    },
    dispose() {
      bake.dispose();
      for (const t of [now, ...kept]) t.dispose();
      for (const m of [...Object.values(marches), settle]) m.dispose();
      screen.dispose();
    },
  };
}
