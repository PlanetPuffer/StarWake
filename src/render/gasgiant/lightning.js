// The bolt that harms, over a gas giant (sim/hazards.js, kind `lightning`): while the cloud glows, a pale shaft over the glow, as wide as
// the bolt will be, with sparks climbing in it; then the bolt itself, from the cloud to the top of the sky. One flat strip turned
// to the eye about its upright, drawn only while there is something to see. The glow in the cloud is world.js's.
import * as THREE from 'three';
import { BOLT, BOLT_TELL, BOLT_TIME } from '../../sim/hazards.js';

const FROM = -160, TO = 1300; // under and over the cloud's level
const WIDE = 2.2;             // the strip's half-width in the bolt's radii: its light goes past what it hurts
const VERTEX = /* glsl */ `
uniform vec2 uFoot;
varying vec2 vAt;
void main() {
  vAt = vec2(position.x * ${(BOLT.radius * WIDE).toFixed(2)}, position.y);
  vec2 off = normalize(cameraPosition.xz - uFoot + vec2(1e-3, 0.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(uFoot.x - off.y * vAt.x, position.y, uFoot.y + off.x * vAt.x, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform float uTell, uStrike, uSeed, uTime;
varying vec2 vAt;
const float R = ${BOLT.radius.toFixed(2)};
float rnd(float n) { return fract(sin(n * 91.345 + uSeed) * 43758.5453); }
// A way that turns sharply every so often up the bolt, -1 to 1.
float jag(float y, float n) { float i = floor(y), f = y - i; return mix(rnd(i + n), rnd(i + 1.0 + n), f) * 2.0 - 1.0; }
float line(float x, float w) { return exp(-abs(x) / w); }
void main() {
  float x = vAt.x, y = vAt.y, in1 = 1.0 - smoothstep(R * 0.86, R, abs(x)), foot = smoothstep(${FROM.toFixed(1)}, -20.0, y);
  vec3 c = vec3(0.0);
  if (uTell > 0.0) { // where it will stand: its edges clearest, sparks going up it faster and faster
    float off = (abs(x) - R * 0.93) / 1.5, edge = exp(-off * off), up = exp(-max(y, 0.0) / 420.0);
    float lane = floor((x / R + 1.0) * 5.0), run = fract(y / 90.0 - uTime * (1.2 + rnd(lane)) - rnd(lane + 9.0));
    float spark = in1 * smoothstep(0.86, 1.0, run) * line(fract((x / R + 1.0) * 5.0) - 0.5, 0.12);
    c += vec3(1.0, 0.86, 0.66) * uTell * foot * (in1 * (0.1 + 0.16 * up) + edge * (0.16 + 0.3 * up) + spark * (0.5 + 0.9 * up));
  }
  if (uStrike > 0.0) {
    float s = y / 62.0, main1 = jag(s, 0.0) * 0.55 + jag(s * 3.1, 40.0) * 0.18, two = main1 + jag(s * 1.3, 80.0) * 0.42, three = main1 - jag(s * 1.7, 120.0) * 0.5;
    float core = line(x - main1 * R, 1.5) * 5.0 + line(x - two * R, 0.8) * 1.6 + line(x - three * R, 0.8) * 1.3;
    c += (vec3(1.0, 0.95, 0.9) * core + vec3(1.0, 0.84, 0.66) * (in1 * 0.5 + exp(-abs(x) / (R * 0.7)) * 0.35)) * uStrike * foot;
  }
  c *= 1.0 - smoothstep(${(TO * 0.6).toFixed(1)}, ${TO.toFixed(1)}, y);
  gl_FragColor = vec4(c * (1.0 - smoothstep(R * ${(WIDE * 0.7).toFixed(2)}, R * ${WIDE.toFixed(2)}, abs(x))), 1.0);
}`;

/** The bolt of `hazards` (the sim's) over the cloud's `level`: `{ object, update(time), glow }`, `glow` how brightly the cloud shines under it now, 0 for not at all. */
export function createLightning(hazards, level) {
  const { bolt } = hazards, geometry = new THREE.PlaneGeometry(2, TO - FROM).translate(0, (TO + FROM) / 2 + level, 0);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending,
    uniforms: { uFoot: { value: new THREE.Vector2() }, uTell: { value: 0 }, uStrike: { value: 0 }, uSeed: { value: 0 }, uTime: { value: 0 } },
  });
  const object = new THREE.Mesh(geometry, material), { uniforms: u } = material;
  object.name = 'lightning';
  object.frustumCulled = false;
  object.visible = false; // compiled with the view all the same
  const out = {
    object, glow: 0,
    update(time) {
      const { phase, timer, x, z } = bolt, told = phase === 'tell' ? 1 - timer / BOLT_TELL : 0, left = phase === 'strike' ? timer / BOLT_TIME : 0;
      object.visible = phase !== 'idle';
      const flicker = 0.85 + 0.15 * Math.sin(time * 41) * Math.sin(time * 27);
      out.glow = phase === 'tell' ? (0.2 + 0.5 * told) * flicker : phase === 'strike' ? 0.4 + 1.1 * left : 0;
      if (!object.visible) return;
      u.uFoot.value.set(x, z);
      u.uTell.value = Math.min(1, told * 3) * (0.55 + 0.45 * told) * flicker;
      u.uStrike.value = left > 0 ? 0.35 + 0.65 * left : 0;
      u.uSeed.value = (x * 0.37 + z * 0.11) % 50;
      u.uTime.value = time;
    },
  };
  return out;
}
