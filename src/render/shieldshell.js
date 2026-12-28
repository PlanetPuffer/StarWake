// A big shield's shell as it is drawn (a Storm Fort's bubble: stormbubble.js; a dropship's over your base: landershield.js): a thin
// skin on a sphere, bright only at its rim, that ripples where fire strikes it (`uRipple`: where, on the sphere, and how far on, 0 to 1), thins
// (`uThin`), gutters in a ragged hole (`uPatch`: where and how wide) and tears away (`uBurst`). One layer of it is drawn at a time: the near side
// from outside, the far side from inside (`uInside`).
import * as THREE from 'three';

/** Ripples seen at once. */
export const RIPPLES = 6;
/** Its pattern is made for a sphere this big (a Storm Fort's BUBBLE), however far its mesh is then stretched or shrunk. */
export const SHELL_RADIUS = 262;

const vertexShader = /* glsl */`
uniform float uInside; varying vec3 vAt, vN, vSee;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vAt = position; vN = normalize(normalMatrix * normal); vSee = -p.xyz;
  gl_Position = uInside < 0.5 && dot(vN, normalize(vSee)) < -0.1 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p; // from outside its far side is left out
}`;
const fragmentShader = /* glsl */`
varying vec3 vAt, vN, vSee;
uniform float uTime, uBurst, uShare, uThin, uHit; uniform vec4 uPatch; uniform vec3 uTone; uniform vec4 uRipple[${RIPPLES}];
float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  float edge = 1.0 - clamp(abs(dot(normalize(vN), normalize(vSee))), 0.0, 1.0), slow = n(vAt * 0.022 + uTime * 0.12) * 0.65 + n(vAt * 0.06 - uTime * 0.2) * 0.35;
  float vein = 1.0 - smoothstep(0.0, 0.03, abs(slow - 0.5)), l = 0.006 + 0.26 * pow(max(edge, 0.0), 3.6) + 0.03 * vein * (0.25 + edge), ring = 0.0;
  for (int i = 0; i < ${RIPPLES}; i++) if (uRipple[i].w >= 0.0) {
    float d = distance(vAt, uRipple[i].xyz), a = uRipple[i].w;
    ring = max(ring, (1.0 - a) * (0.4 * (1.0 - smoothstep(0.0, 6.0, abs(d - a * 46.0))) + 0.22 * (1.0 - smoothstep(0.0, 26.0, d))));
  }
  l = (l + uHit * ring) * (1.0 - 0.45 * uThin * (0.6 + 0.8 * slow));
  if (uPatch.w > 0.0) { // a ragged hole that opens and half closes
    float near = 1.0 - smoothstep(0.0, uPatch.w, distance(vAt, uPatch.xyz) + (slow - 0.5) * 60.0);
    float gap = n(vAt * 0.09 + uTime * 0.5) + 0.35 * (0.5 + 0.5 * sin(uTime * 2.4 + 9.0 * slow));
    l *= 1.0 - near * smoothstep(0.35, 0.6, gap);
    l += near * (0.34 * (1.0 - smoothstep(0.0, 0.04, abs(gap - 0.45))) + 0.05 * step(gap, 0.45));
  }
  if (uBurst > 0.0) {
    float t = n(vAt * 0.016) * 0.8 + n(vAt * 0.07) * 0.2 - uBurst * 1.15 + 0.12;
    if (t < 0.0) discard;
    l = (l + 0.8 * (1.0 - smoothstep(0.0, 0.025, t))) * (1.0 - uBurst);
  }
  gl_FragColor = vec4(uTone * l * uShare, 1.0);
}`;

/** One on `geometry`, a sphere of SHELL_RADIUS, of colour `tone`, `share` as strong, its ripples `hits` times that; its uniforms are its material's. */
export function shieldShell(geometry, tone, share, hits = 1) {
  const uniforms = {
    uTime: { value: 0 }, uBurst: { value: 0 }, uShare: { value: share }, uHit: { value: hits }, uThin: { value: 0 }, uInside: { value: 0 }, uTone: { value: new THREE.Color(tone) },
    uPatch: { value: new THREE.Vector4() }, uRipple: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 0, -1)) },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  mesh.renderOrder = 4;
  return mesh;
}
