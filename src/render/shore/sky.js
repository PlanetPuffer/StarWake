// The sky of the Breaking Shore: its colours and its clouds painted once into a cube, which the wet sand and the sea read
// too; over it what is too fine for one, the sun's disc and the moon. The same every time, as the hour is.
import * as THREE from 'three';
import { createCubeBake } from '../cubebake.js';
import { HELD_GLSL, VOLUME_GLSL, uNoise } from '../roguenoise.js';
import { SUN_WAY } from './light.js';

const FACE = 1024;
const MOON = Object.freeze({ way: new THREE.Vector3(-0.75, 0.42, 0.3).normalize(), size: 0.07 });
const PAINT = /* glsl */ `
varying vec3 vDir;
uniform vec3 uSunWay;
${VOLUME_GLSL}
const vec3 HIGH = vec3(0.06, 0.13, 0.53), MID = vec3(0.32, 0.35, 0.9), EDGE = vec3(1.05, 0.57, 0.6), GLOW = vec3(1.25, 0.66, 0.3), LIT = vec3(1.5, 0.92, 0.82), DARK = vec3(0.44, 0.4, 0.72);
const float COVER = 0.41, FOOT = 2300.0, TALL = 700.0, WIDE = 2300.0; // the clouds: how much of the sky, how high, how tall and how wide
const int STEPS = 110;
float cloudAt(vec3 p) {
  float h = (p.y - FOOT) / TALL;
  if (h < 0.0 || h > 1.0) return 0.0;
  float big = fbmAt(vec3(p.xz / WIDE, 1.7), 0.0), tall = smoothstep(1.0 - COVER, 1.25 - COVER, big * 1.14), d = tall - h * h * 0.9 - 0.5 * smoothstep(0.12, 0.0, h);
  if (d <= 0.0) return 0.0;
  return clamp((d - 0.75 * (1.0 - (fbmAt(p / (WIDE * 0.27), 0.0) * 0.8 + 0.2 * fbmAt(p / (WIDE * 0.11) + 3.0, 0.0)) * 1.35)) * 3.2, 0.0, 1.0);
}
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  float toSun = max(dot(d, uSunWay), 0.0);
  vec3 edge = mix(EDGE * vec3(0.68, 0.76, 1.3), EDGE, smoothstep(-0.7, 0.8, dot(normalize(d.xz + 1e-5), normalize(uSunWay.xz))));
  vec3 c = mix(mix(edge, MID, 1.0 - exp(-up * 4.8)), HIGH, 1.0 - exp(-up * 1.9)) + GLOW * (0.3 * pow(toSun, 5.0) + 0.45 * pow(toSun, 50.0));
  if (d.y > 0.012) {
    float bend = d.y + 0.03, a = FOOT / bend, b = min((FOOT + TALL) / bend, a + 14000.0), s = (b - a) / float(STEPS), left = 1.0, jog = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 got = vec3(0.0);
    for (int i = 0; i < STEPS && left > 0.02; i++) {
      float t = a + (float(i) + jog) * s;
      vec3 p = d * t;
      p.y = t * bend;
      float n = cloudAt(p);
      if (n <= 0.0) continue;
      float thick = 0.0;
      for (int j = 1; j < 5; j++) thick += cloudAt(p + uSunWay * TALL * 0.042 * float(j * j));
      float k = 1.0 - exp(-n * s * 0.012);
      vec3 tone = mix(mix(DARK * (0.75 + 0.45 * (p.y - FOOT) / TALL), LIT, exp(-thick * 0.75)), edge, 1.0 - exp(-t / 26000.0));
      got += left * k * tone;
      left *= 1.0 - k;
    }
    c = c * left + got;
  }
  gl_FragColor = vec4(c, 1.0);
}`;
const SKY = /* glsl */ `
varying vec3 vDir;
uniform samplerCube uSky;
uniform vec3 uSunWay, uMoon;
${VOLUME_GLSL}
${HELD_GLSL}
void main() {
  vec3 d = normalize(vDir), c = textureLod(uSky, d, 0.0).rgb, e = (d - uMoon) / ${MOON.size.toFixed(3)};
  float r = length(e), moon = 0.0;
  if (r < 1.0) {
    vec3 n = normalize(e - uMoon * sqrt(1.0 - r * r));
    moon = 1.25 * (0.62 + 0.5 * fbmAt(n * 3.0 + 4.0, 0.0) - 0.25 * smoothstep(0.42, 0.6, fbmAt(n * 1.6 + 9.0, 0.0))) * smoothstep(-0.1, 0.7, dot(n, normalize(uSunWay + vec3(0.0, 0.25, 0.5)))) * smoothstep(1.0, 0.985, r);
  }
  float facing = max(dot(d, uSunWay), 0.0);
  c = mix(held(c), vec3(0.68, 0.67, 0.7), min(moon, 1.0)) + vec3(1.0, 0.72, 0.46) * (12.0 * smoothstep(0.99972, 0.99982, facing) + 0.5 * pow(facing, 420.0));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** `object` for the scene, drawn round the eye after all that is solid; `texture`, by direction; `bake(renderer)`; `dispose()`. Needs `makeNoise` done. */
export function createShoreSky() {
  const geometry = new THREE.SphereGeometry(1000, 48, 24), sun = { value: SUN_WAY };
  const map = createCubeBake(geometry, { vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT, uniforms: { uNoise, uSunWay: sun } }, null, { face: FACE, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const object = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uSky: { value: map.texture }, uNoise, uSunWay: sun, uMoon: { value: MOON.way } }, fragmentShader: SKY,
    vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
  }));
  object.frustumCulled = false;
  object.renderOrder = 50;
  return { object, texture: map.texture, bake: map.bake, dispose: map.dispose };
}
