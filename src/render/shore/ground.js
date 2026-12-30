// The Breaking Shore's ground, one mesh out to the hills, and the sea it runs down into: pale sand, a mirror at the tide's
// edge, drag marks up from the water, pools, green inland, slag still hot; the water clear over the shallows, with surf.
// Whole from the first frame: nothing of it comes in later, or is drawn another way near by.
import * as THREE from 'three';
import { HELD_GLSL, VOLUME_GLSL } from '../roguenoise.js';
import { LIGHT_GLSL, SHADOW_GLSL } from './light.js';

const CELLS = 400, NEAR = 2050, FAR = 10500; // squares each way; what may be flown over, and how far it goes on
const INNER = 0.7;                           // the share of the squares that the near part has
const CHART = Object.freeze([-1500, -5200, 2700, 5200]); // the part of the sea whose depth is known: x and z from, x and z to
const DEEP = 90;

/** From the middle of the ground to its edge, by -1 to 1: even squares near by, wider and wider far off. */
const spread = (u) => {
  const a = Math.abs(u), v = Math.max(0, a - INNER), k = NEAR / INNER, left = 1 - INNER;
  return Math.sign(u) * (a * k + ((FAR - k) / (left * left)) * v * v);
};

const VERTEX = /* glsl */ `
#ifdef LAND
attribute vec3 aLand;
varying vec3 vLand, vFace;
#endif
varying vec3 vAt;
void main() {
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
#ifdef LAND
  vLand = aLand;
  vFace = normal;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;
const PARS = /* glsl */ `
precision highp sampler2DShadow;
varying vec3 vAt;
uniform samplerCube uSky;
uniform vec3 uSunWay;
uniform float uTime, uFine;
${VOLUME_GLSL}
${HELD_GLSL}
${LIGHT_GLSL}
${SHADOW_GLSL}
const vec3 SAND = vec3(0.72, 0.62, 0.55), SHALLOW = vec3(0.1, 0.48, 0.58), DEEP = vec3(0.02, 0.13, 0.34);`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
const LAND = /* glsl */ `
${PARS}
varying vec3 vLand, vFace; // how far inland, then how near the nearest slag heap is, in its own radii, and how hot it is
void main() {
  vec3 face = normalize(vFace), q = vec3(vAt.xz * 0.01, 0.0);
  float big = fbm(q * 0.8), mid = fbm(q * 5.0), fine = fbm(vec3(vAt.xz * 0.45, 0.0)), in_ = vLand.x - 670.0 + max(0.0, abs(vAt.z) - 2500.0) * 0.6;
  // Drag marks, from the water up to where the winches stand.
  float drag = n3(vec3(vAt.z * 0.11 + 1.5 * n3(vec3(vAt.xz * 0.006, 2.0)), vAt.x * 0.0035, 8.0)), track = smoothstep(0.62, 0.76, drag) * smoothstep(720.0, 500.0, vLand.x) * smoothstep(2900.0, 2500.0, abs(vAt.z));
  vec3 paint = SAND * (0.58 + 0.36 * mid + 0.22 * fine) * (1.0 - 0.3 * track);
  float grown = smoothstep(150.0, 900.0, in_) * smoothstep(0.36, 0.44, fbmAt(q * 0.6 + 3.0, 0.0) + 0.1 * mid) + smoothstep(900.0, 2000.0, in_);
  paint = mix(paint, mix(vec3(0.05, 0.13, 0.045), vec3(0.17, 0.27, 0.09), fine) * (0.7 + 0.7 * mid), clamp(grown, 0.0, 1.0) * smoothstep(0.4, 0.75, face.y));
  paint = mix(paint, vec3(0.3, 0.31, 0.35) * (0.6 + 0.6 * mid), smoothstep(0.8, 0.6, face.y + 0.12 * (mid - 0.5)) * smoothstep(900.0, 2000.0, in_));
  float wet = smoothstep(9.0, 1.0, vAt.y + 5.0 * (mid - 0.45)), pool = smoothstep(0.535, 0.57, big * 0.62 + mid * 0.2 + 0.15 * smoothstep(12.0, 1.0, vAt.y)) * smoothstep(0.95, 0.99, face.y) * smoothstep(15.0, 8.0, vAt.y);
  float ash = vLand.z * smoothstep(1.15, 0.6, vLand.y + 0.6 * (mid - 0.5)), hot = vLand.z * smoothstep(0.42, 0.05, vLand.y + 0.5 * (mid - 0.5));
  paint = mix(paint * mix(1.0, 0.55, wet), vec3(0.17, 0.165, 0.18) * (0.6 + 0.9 * fine), ash * 0.85);
  paint = mix(paint, mix(SAND * 0.3, SHALLOW * 0.5, 0.6), pool * 0.85);
  float sunny = max(0.0, dot(face, uSunWay));
  if (sunny > 0.0) sunny *= sunAt(vAt + face * 1.5);
  vec3 lit = lightOn(paint, sunny, vAt, face), eye = normalize(vAt - cameraPosition);
  // The wet sand and the pools have the sky in them.
  vec3 back = reflect(eye, normalize(face + vec3(0.02 * (fine - 0.45), 0.0, 0.02 * (mid - 0.45))));
  back.y = abs(back.y);
  lit += max(pool, wet * 0.72) * (0.03 + 0.97 * pow(1.0 - clamp(dot(-eye, face), 0.0, 1.0), 4.0)) * textureLod(uSky, back, 3.0 * (1.0 - pool)).rgb * openAt(vAt + face * 9.0);
  lit = held(hazed(lit, vAt));
  if (hot > 0.0) lit += hot * vec3(1.0, 0.2, 0.03) * (0.1 + 1.5 * pow(max(1.0 - abs(2.0 * fbmAt(vec3(vAt.xz * 0.075, uTime * 0.02), 0.0) - 1.0), 0.0), 5.0));
  gl_FragColor = vec4(lit, 1.0);
${OUT}
}`;
const f = (v) => v.toFixed(1), [X0, Z0, X1, Z1] = CHART;
const SEA = /* glsl */ `
${PARS}
uniform sampler2D uChart;
void main() {
  vec2 on = (vAt.xz - vec2(${f(X0)}, ${f(Z0)})) / vec2(${f(X1 - X0)}, ${f(Z1 - Z0)}), w = vAt.xz * 0.03;
  float r = texture2D(uChart, on).r, depth = r * r * ${f(DEEP)} + max(0.0, max(on.x - 1.0, abs(on.y - 0.5) - 0.5)) * 300.0, calm = 1.0 / (1.0 + distance(vAt, cameraPosition) * 0.0022);
  float a1 = n3(vec3(w * vec2(1.0, 0.45), uTime * 0.35)), a2 = n3(vec3(w * 4.1 + a1, uTime * 0.7)), a3 = n3(vec3(w.yx * vec2(1.4, 0.8) + 9.0, uTime * 0.3)), a4 = n3(vec3(w.yx * 3.3, uTime * 0.6)), patch_ = fbm(vec3(vAt.xz * 0.0011, 5.0));
  vec3 bed = SAND * 0.62 * exp(-depth * vec3(0.32, 0.055, 0.07)), body = mix(SHALLOW, DEEP, 1.0 - exp(-depth * 0.034 * (0.7 + 0.7 * patch_)));
  vec3 paint = bed * exp(-depth * 0.09) + body * (1.0 - exp(-depth * 0.22)) * (0.86 + 0.3 * a1);
  float shore = exp(-depth * 0.75), roll = sin(depth * 1.5 + uTime * 1.1 + a3 * 5.0 + n3(vec3(vAt.xz * 0.008, 1.0)) * 9.0), lace = n3(vec3(vAt.xz * 0.22, uTime * 0.5));
  float foam = max(shore * smoothstep(0.35, 0.7, lace + shore * 0.45), smoothstep(0.8, 1.0, roll) * exp(-depth * 0.22) * smoothstep(0.35, 0.6, lace));
  paint = mix(paint, vec3(0.86, 0.9, 0.92), clamp(foam, 0.0, 1.0) * 0.8);
  float sunny = sunAt(vAt);
  vec3 eye = normalize(vAt - cameraPosition), n = normalize(vec3((a1 - 0.5 + 0.7 * (a2 - 0.5)) * 0.3 * calm, 1.0, (a3 - 0.5 + 0.7 * (a4 - 0.5)) * 0.3 * calm)), back = reflect(eye, n);
  back.y = abs(back.y) + 0.02;
  back = normalize(back);
  vec3 lit = lightOn(paint, sunny * uSunWay.y, vAt, vec3(0.0, 1.0, 0.0));
  lit += (0.02 + 0.98 * pow(1.0 - clamp(dot(-eye, n), 0.0, 1.0), 5.0)) * 0.75 * textureLod(uSky, back, 1.5).rgb;
  gl_FragColor = vec4(held(hazed(lit, vAt)) + vec3(1.0, 0.64, 0.4) * 1.3 * sunny * pow(max(dot(back, uSunWay), 0.0), 420.0), 1.0);
${OUT}
}`;

/** The ground of `terrain` (a shore's, its pads and all) and its sea, in steps: `object`, `dispose()`. `uniforms`: light.js's, the sun map's, `uSky`, `uSunWay`, `uNoise`, `uTime`, `uFine`. */
export function* buildShoreGround(terrain, uniforms) {
  const { shore } = terrain.plan, side = CELLS + 1, position = new Float32Array(side * side * 3), land = new Float32Array(side * side * 3), index = new Uint32Array(CELLS * CELLS * 6);
  const at = Array.from({ length: side }, (_, i) => spread((i / CELLS) * 2 - 1));
  for (let j = 0, i = 0; j < side; j++) {
    if (j % 50 === 49) yield;
    const z = at[j], edge = shore.edge(z);
    for (let k = 0; k < side; k++, i++) {
      const x = at[k];
      let near = 3, heat = 0;
      for (const [sx, sz, radius, hot] of shore.slag) { const d = Math.hypot(x - sx, z - sz) / radius; if (d < near) { near = d; heat = hot; } }
      position.set([x, terrain.heightAt(x, z), z], i * 3);
      land.set([edge - x, near, heat], i * 3);
    }
  }
  for (let j = 0, i = 0; j < CELLS; j++) for (let k = 0; k < CELLS; k++) { const a = j * side + k; index.set([a, a + side, a + 1, a + 1, a + side, a + side + 1], i); i += 6; }
  yield;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('aLand', new THREE.BufferAttribute(land, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  yield;
  const [nx, nz] = [256, 512], chart = new Uint8Array(nx * nz);
  for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) chart[i] = 255 * Math.sqrt(Math.min(1, Math.max(0, -shore.land(X0 + ((k + 0.5) / nx) * (X1 - X0), Z0 + ((j + 0.5) / nz) * (Z1 - Z0)) / DEEP)));
  const depths = new THREE.DataTexture(chart, nx, nz, THREE.RedFormat);
  Object.assign(depths, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  const object = new THREE.Group(), sand = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: LAND, uniforms, defines: { LAND: '' } }));
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(38000, 38000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SEA, uniforms: { ...uniforms, uChart: { value: depths } } }));
  sand.name = 'shore sand';
  sea.name = 'shore sea';
  sand.frustumCulled = sea.frustumCulled = false;
  sea.renderOrder = -1; // over the sand it covers, so before it
  object.add(sand, sea);
  return { object, dispose: () => depths.dispose() };
}
