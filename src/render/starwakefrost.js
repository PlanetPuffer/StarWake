// Stay warm, drawn (sim/starwakewarm.js): a glittering white frost that closes in from everywhere, in points alone, never a
// sheet; no line round the warmth, only embers of gold that drift about the ship in it; and, as you stand in the cold, frost
// on your glass from its rim in. One draw of points, moved on the graphics card, and only while it lasts.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

const FROST = 3400, EMBERS = 320, GLASS = 300, DEEP = 340; // how many of each; how deep the frost lies beyond its edge

const material = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
  uniforms: { uAt: { value: new THREE.Vector3() }, uEdge: { value: 0 }, uShows: { value: 0 }, uCold: { value: 0 }, uTime: { value: 0 }, uHigh: { value: 900 } },
  vertexShader: `attribute vec4 aOf; uniform vec3 uAt; uniform float uEdge, uShows, uCold, uTime, uHigh; varying vec4 vC;
void main() {
  float h = max(aOf.x, 0.0); float kind = aOf.w, twinkles = 0.35 + 0.65 * max(0.0, sin(uTime * (2.0 + 5.0 * aOf.y) + aOf.z * 6.2832));
  if (kind > 1.5) { // on the glass, from the rim in
    float r = 1.32 - 0.42 * uCold * pow(h, 1.7), k = clamp(uCold * 3.0 - 2.0 * aOf.y, 0.0, 1.0);
    gl_Position = vec4(position.x * r, position.y * r, 0.0, 1.0); gl_PointSize = k * uHigh * (0.004 + 0.012 * aOf.z) + 0.01; vC = vec4(vec3(0.86, 0.93, 1.0) * 0.5 * k, 1.0); return;
  }
  float a = uTime * (kind > 0.5 ? 0.35 : 0.1) * (0.6 + aOf.y), c = cos(a), s = sin(a);
  vec3 way = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);
  float far = kind > 0.5 ? uEdge * 0.92 * pow(h, 0.5) : uEdge + ${DEEP.toFixed(1)} * pow(h, 2.2);
  vec4 p = viewMatrix * vec4(uAt + way * far, 1.0); float off = -p.z, near = smoothstep(4.0, 30.0, off);
  gl_Position = projectionMatrix * p;
  gl_PointSize = clamp(uHigh * (kind > 0.5 ? 0.55 : 0.75 + 0.8 * aOf.z) / max(off, 1.0), 1.2, uHigh * 0.014);
  vC = vec4((kind > 0.5 ? vec3(1.0, 0.62, 0.2) * 1.3 : mix(vec3(0.75, 0.86, 1.0), vec3(1.0), aOf.y) * 1.5) * twinkles * near * uShows, 0.0);
}`,
  fragmentShader: `varying vec4 vC;
void main() { vec2 p = abs(gl_PointCoord * 2.0 - 1.0); float r = length(p), k = exp(-r * r * 5.0) + 0.5 * (1.0 - smoothstep(0.0, 0.5, p.x * p.y * 14.0 + r * 0.35)) * (1.0 - vC.w); if (r > 1.0) discard; gl_FragColor = vec4(vC.rgb * k, 1.0); }`, // (each a small cross of light)
});

/** The frost of `warm` in `group`: `update(at, dt, high)` each frame, `at` where the ship is drawn, `high` the picture's height in pixels. */
export function createFrost(warm, group) {
  const rng = createRng(31).fork('frost'), n = FROST + EMBERS + GLASS, way = new Float32Array(n * 3), of = new Float32Array(n * 4), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const kind = i < FROST ? 0 : i < FROST + EMBERS ? 1 : 2, z = rng.range(-1, 1), a = rng.range(0, 2 * Math.PI), r = Math.sqrt(1 - z * z);
    if (kind === 2) v.set(Math.cos(a), Math.sin(a), 0);
    else v.set(Math.cos(a) * r, z, Math.sin(a) * r);
    v.toArray(way, i * 3);
    of.set([rng.range(0, 1), rng.range(0, 1), rng.range(0, 1), kind], i * 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(way, 3));
  geometry.setAttribute('aOf', new THREE.BufferAttribute(of, 4));
  const points = new THREE.Points(geometry, material()), { uniforms } = points.material;
  points.frustumCulled = points.visible = false;
  group.add(points);
  return {
    points,
    update(at, dt, high) {
      points.visible = warm.on || warm.cold > 0;
      if (!points.visible) return;
      uniforms.uAt.value.copy(at);
      uniforms.uEdge.value = warm.edge;
      uniforms.uShows.value = warm.shows;
      uniforms.uCold.value = warm.cold;
      uniforms.uTime.value += dt;
      uniforms.uHigh.value = high;
    },
    dispose() { group.remove(points); geometry.dispose(); points.material.dispose(); },
  };
}
