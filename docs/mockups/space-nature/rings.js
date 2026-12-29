// A planet's rings as LOOK.rings has them, in place of src/render/bodies.js in the mockup's build: A, ringlets of grain
// that turn to rocks round you as you come to them; B, blocks of ice, seen as blocks from any way off; C, sheets of fine
// ice dust with waves in them, that the star shines through. In all three the planet's shadow lies across them.
import * as THREE from 'three';
import * as today from '../../../src/render/bodies.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { createChips } from './chips.js';

export const { createStar, starLight, ATMOSPHERE, PLANET_TYPES } = today;

const VERTEX = 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const HEAD = /* glsl */ `
uniform float uInner, uOuter, uBall, uTime; uniform vec3 uC0, uC1, uStar, uSun;
varying vec3 vAt, vEye;
${NOISE_GLSL}
float h1(float n) { return fract(sin(n) * 43758.5453); }
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract(p.x * p.y * 17.0 + p.x); }
float band(float t, float n) { float i = floor(t * n), f = fract(t * n); return mix(h1(i + n), h1(i + 1.0 + n), smoothstep(0.0, 1.0, f)); }
/** How much is there at \`t\` of the way out: broad bands with ringlets in them, the great gaps clear. */
float body(float t) {
  float broad = 0.35 + 0.65 * smoothstep(0.2, 0.75, band(t, 9.0)), fine = 0.55 * band(t, 90.0) + 0.45 * band(t, 370.0);
  float gaps = smoothstep(0.012, 0.03, abs(t - 0.62)) * smoothstep(0.008, 0.02, abs(t - 0.31)) * smoothstep(0.002, 0.005, abs(t - 0.83));
  return broad * (0.25 + 0.75 * fine) * gaps * smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.93, t);
}`;
const TAIL = /* glsl */ `
  // the planet's shadow
  vec3 s = normalize(uStar); float along = dot(vAt, s); float off = length(vAt - s * along);
  float lit = along > 0.0 ? 1.0 : smoothstep(uBall * 0.94, uBall * 1.05, off);
  gl_FragColor = vec4(col * uSun * (0.10 + 0.90 * lit), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const OPEN = 'void main() { float r = length(vAt.xy), t = (r - uInner) / (uOuter - uInner), a = atan(vAt.y, vAt.x), eye = distance(vEye, vAt), wide = max(fwidth(vAt.x), fwidth(vAt.y)), b = body(t);';
const RINGS = {
  A: `${HEAD} ${OPEN}
    vec2 q = vec2(a * r, r); float grit = 0.0;
    for (int i = 0; i < 4; i++) { float cell = i == 0 ? 1.3 : i == 1 ? 3.7 : i == 2 ? 11.0 : 34.0; grit += smoothstep(cell * 0.9, cell * 0.25, wide) * snoise(vec3(q / cell * vec2(0.42, 1.0), float(i) * 9.0)) * 0.42; }
    float near = smoothstep(240.0, 40.0, eye), k = 1.0 + grit * mix(0.6, 1.15, near);
    float alpha = clamp(b * k * 1.15, 0.0, 0.94) * mix(1.0, 0.62, near);
    vec3 col = mix(uC0, uC1, band(t, 34.0)) * (0.42 + 0.75 * b) * (0.85 + 0.4 * grit);
    alpha *= smoothstep(8.0, 90.0, eye);`,
  B: `${HEAD} ${OPEN}
    // blocks at three sizes, each a lit lump on a dark ground; the great ones far off, the small ones close by
    vec2 q = vec2(a * r, r); vec3 col = vec3(0.0); float alpha = 0.0; vec2 L = normalize(vec2(dot(uStar.xy, vec2(-sin(a), cos(a))), dot(uStar.xy, vec2(cos(a), sin(a)))));
    for (int i = 0; i < 3; i++) {
      float cell = i == 0 ? 30.0 : i == 1 ? 11.0 : 4.0, on = smoothstep(cell * 0.5, cell * 0.16, wide); if (on <= 0.0) continue;
      vec2 g = q / cell, c0 = floor(g);
      for (int j = 0; j < 9; j++) { vec2 c = c0 + vec2(mod(float(j), 3.0) - 1.0, floor(float(j) / 3.0) - 1.0); float z = h2(c + float(i) * 31.0); if (z > b * 0.95) continue;
        vec2 o = g - c - 0.5 - 0.35 * (vec2(h2(c + 3.1), h2(c + 7.7)) - 0.5); float an = z * 40.0; o = mat2(cos(an), -sin(an), sin(an), cos(an)) * o; vec2 m = abs(o) * vec2(1.0, 1.0 + 0.8 * h2(c + 1.3)); float d = max(max(m.x, m.y), (m.x + m.y) * 0.72) / (0.2 + 0.32 * h2(c + 11.0));
        if (d < 1.0) { vec2 n = (g - c - 0.5) * 2.0; float shade = 0.4 + 0.75 * clamp(0.45 + dot(n, L) * 1.4, 0.0, 1.0); col = mix(uC0, vec3(0.62, 0.64, 0.66), 0.35 + 0.5 * h2(c + 5.5)) * shade * 0.62; alpha = max(alpha, on * smoothstep(1.0, 0.88, d)); } }
    }
    float dust = b * 0.5; vec3 bed = mix(uC0, uC1, band(t, 34.0)) * 0.30; col = mix(bed, col, alpha); alpha = max(alpha * 0.97, dust * 0.8);
    alpha *= smoothstep(8.0, 90.0, eye);`,
  C: `${HEAD} ${OPEN}
    float bend = 0.5 * snoise(vec3(cos(a) * 1.5, sin(a) * 1.5, t * 3.0)), wave = 0.5 + 0.5 * sin(t * 120.0 + a * 5.0 + 60.0 * t * t + bend * 3.0), wave2 = band(t + 0.004 * bend, 140.0); wave = mix(0.6, wave, smoothstep(0.35, 0.8, snoise(vec3(t * 5.0, 2.0, 0.0)) * 0.5 + 0.5));
    float sheet = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.7, t) * (0.35 + 0.65 * smoothstep(0.1, 0.8, band(t, 7.0)));
    float gaps = smoothstep(0.012, 0.03, abs(t - 0.62)) * smoothstep(0.008, 0.02, abs(t - 0.31));
    float spokes = smoothstep(0.1, 0.8, snoise(vec3(cos(a) * 5.0, sin(a) * 5.0, t * 0.8))) * smoothstep(0.35, 0.5, t) * smoothstep(0.8, 0.65, t);
    float alpha = sheet * gaps * (0.35 + 0.4 * wave * smoothstep(0.2, 0.6, t) + 0.25 * wave2) * (1.0 - 0.5 * spokes);
    vec3 view = normalize(vAt - vEye); float thru = pow(max(dot(view, normalize(uStar)), 0.0), 3.0);
    vec3 col = mix(mix(uC0, uC1, t), vec3(0.75, 0.88, 1.0), 0.45) * (0.65 + 0.5 * wave + 2.2 * thru);
    float spark = step(0.9965, h2(floor(vec2(a * r, r) / 2.4))) * smoothstep(2.4, 0.6, wide); col += spark * 0.8; alpha = clamp(max(alpha * 0.85, spark * 0.6 * sheet), 0.0, 0.9);
    alpha *= smoothstep(8.0, 90.0, eye);`,
};

export function createPlanet(planet, starPos) {
  const made = today.createPlanet(planet, starPos), look = window.LOOK?.rings;
  if (!planet.rings || !RINGS[look] || !window.starwake) return made;
  const ring = made.object.children.find((c) => c.geometry.type === 'RingGeometry'), was = ring.material.uniforms, sun = new THREE.Color(window.starwake.sim.plan?.star?.color ?? 0xffffff).lerp(new THREE.Color(1, 1, 1), 0.65);
  const star = new THREE.Vector3(...starPos).sub(new THREE.Vector3(...planet.pos)).applyQuaternion(ring.quaternion.clone().invert());
  ring.material.dispose();
  ring.material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: RINGS[look] + TAIL, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { uInner: was.uInner, uOuter: was.uOuter, uC0: was.uC0, uC1: was.uC1, uBall: { value: planet.radius }, uStar: { value: star }, uSun: { value: sun }, uTime: { value: 0 } },
  });
  // Round you, as you come to them, the rings are what they are made of.
  const { gfx } = window.starwake, n = new THREE.Vector3(0, 0, 1).applyQuaternion(ring.quaternion), size = { A: '0.35 + 1.6 * pow(aOwn.x, 5.0)', B: '1.0 + 5.5 * pow(aOwn.x, 4.0)', C: '0.14 + 0.3 * aOwn.x' }[look], thick = { A: 7, B: 14, C: 5 }[look], wide = { A: 420, B: 620, C: 260 }[look];
  const chips = createChips({ A: 3600, B: 2200, C: 3000 }[look], 'ice', () => [Math.random() * wide, Math.random() * wide, Math.random() * wide, 1], {
    gfx, ship: () => window.starwake.sim.player.flight.position, wrap: wide, detail: look === 'B' ? 1 : 0, far: wide * 0.5,
    where: `vec3 away = p - uHub; float up = dot(away, uUp), over = dot(cameraPosition - uHub, uUp); p += uUp * (-up + (fract(up / uWrap) - 0.5) * 2.0 * ${thick.toFixed(1)}); float out_ = length(p - uHub);
      size = (${size}) * smoothstep(uSpan.x, uSpan.x + 30.0, out_) * smoothstep(uSpan.y, uSpan.y - 30.0, out_);`,
    more: { uHub: { value: new THREE.Vector3(...planet.pos) }, uUp: { value: n }, uSpan: { value: new THREE.Vector3(was.uInner.value, was.uOuter.value, 0) } },
  });
  chips.object.position.set(0, 0, 0);
  const holder = new THREE.Group(); // (the chips are placed in the world, not off the planet)
  holder.position.copy(made.object.position).negate(); holder.add(chips.object); made.object.add(holder);
  return { ...made, dispose() { made.dispose(); chips.dispose(); } };
}
