// What the sea does: how deep it is, read a few rows a frame into the picture its surf and shallows are drawn from (water.js), and your own
// wake, the water your ship tears up when you fly low over it: a ribbon laid along where you were, opening a little before your bow so that you see it.
import * as THREE from 'three';
import { BED } from '../water.js';
import { letGo, slowNoise } from './living.js';

const ROWS = 3, COME = 1.5;      // rows of the sea's bed read a frame (300 heights each, 0.14 ms), and how long the surf takes to come up once it is read
const POINTS = 26, AHEAD = 4;    // the wake's points, and how many of them lie before you…
const LEAD = 10, BEAT = 0.12;    // …this far apart; the others are where you were this many seconds apart
export const LOW = 46;           // no wake from higher than this
const JUMPED = 60;               // you were put elsewhere: no wake leads there
const FULL = 24, FAST = 70;      // all of it from this low, at this speed
const VERTEX = /* glsl */ `
uniform vec4 uWake[${POINTS}]; uniform float uPart; varying vec4 vAt;
void main() {
  int i = int(position.y + 0.5), a = max(0, i - 1), b = min(${POINTS - 1}, i + 1);
  vec4 w = uWake[i]; vec2 d = uWake[a].xz - uWake[b].xz; d /= max(length(d), 0.01);
  float age = (position.y - (i > ${AHEAD} ? 1.0 - uPart : 0.0)) / ${POINTS - 1}.0, /* by the time, not by the beat */ up = step(1.5, abs(position.x)) * smoothstep(0.02, 0.2, age) * (1.0 - smoothstep(0.2, 0.55, age)), x = clamp(position.x, -1.0, 1.0); // (its outermost edges stand up: sheets of spray)
  vec3 p = w.xyz + vec3(-d.y, 0.0, d.x) * (x * (4.0 + 26.0 * pow(max(age, 0.0), 0.7)) + sign(x) * up * 5.0) + vec3(0.0, up * 6.5 * w.w, 0.0);
  vAt = vec4(position.x, age, w.w, dot(p.xz, vec2(0.7, 0.3)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uSlow; uniform vec3 uLit; varying vec4 vAt;
void main() {
  float x = abs(vAt.x), f = texture2D(uSlow, vec2(vAt.x * 0.6, vAt.w / 17.0)).g, e = x + 0.5 * (f - 0.5), old = clamp(1.0 - vAt.y, 0.0, 1.0);
  float arm = smoothstep(0.35, 0.8, e) * (1.0 - smoothstep(0.85, 1.1, e)) * step(x, 1.0), mid = (1.0 - smoothstep(0.05, 0.45, x)) * old;
  float sheet = step(1.0, x) * (2.0 - x) * smoothstep(0.3, 0.75, texture2D(uSlow, vec2(vAt.w / 15.0, x * 0.3)).g + 0.3 * (2.0 - x));
  gl_FragColor = vec4(uLit, 0.42 * vAt.z * min(1.0, arm + sheet * 0.6 + mid * 0.5) * smoothstep(0.0, 0.06, vAt.y) * pow(max(old, 0.0), 0.75) * smoothstep(0.25, 0.6, f + 0.25 * old));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createShore({ terrain, shared, water }) {
  const { level } = terrain.plan.liquid, n = BED.side, depths = new Uint8Array(n * n), bed = new THREE.DataTexture(depths, n, n, THREE.RedFormat);
  bed.magFilter = bed.minFilter = THREE.LinearFilter;
  bed.unpackAlignment = 1;
  let row = 0, share = 0;
  const place = (i) => ((i + 0.5) / n - 0.5) * BED.wide;
  /** The next rows of it; once it is whole the surf comes up. */
  function sound(dt) {
    for (let k = 0; k < ROWS && row < n; k++, row++) for (let i = 0; i < n; i++) depths[row * n + i] = 255 * Math.min(1, Math.max(0, (level - terrain.heightAt(place(i), place(row)) + BED.over) / BED.span));
    if (row < n || share === 1) return;
    if (share === 0) bed.needsUpdate = true;
    share = Math.min(1, share + Math.max(dt, 0.001) / COME);
    water.setBed(bed, share);
  }

  const pos = [], index = [];
  for (let i = 0; i < POINTS; i++) for (const s of [-2, -1, 0, 1, 2]) pos.push(s, i, 0);
  for (let i = 0; i < POINTS - 1; i++) for (const s of [0, 1, 2, 3]) { const a = i * 5 + s; index.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
  const geometry = new THREE.BufferGeometry(), points = Array.from({ length: POINTS }, () => new THREE.Vector4());
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    uniforms: { uSlow: { value: slowNoise() }, uWake: { value: points }, uPart: { value: 0 }, uLit: shared.uLit },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'your wake';
  mesh.frustumCulled = false;
  mesh.renderOrder = -3.3; // on the sea (-4) and over the boats' (seafolk.js)
  /** How hard the water is torn at (x, z): not at all where it is land. */
  const torn = (x, z, hard) => (hard > 0 && terrain.liquidAt(x, z) ? hard : 0);
  let since = 0;
  const last = points[AHEAD];
  return {
    object: mesh, points,
    update(dt, ship) {
      sound(dt);
      const speed = Math.hypot(ship.vx, ship.vz) || 1, over = ship.y - level, hard = over > 0 ? Math.min(1, Math.max(0, (LOW - over) / (LOW - FULL))) * Math.min(1, speed / FAST) : 0;
      if (Math.hypot(ship.x - last.x, ship.z - last.z) > JUMPED) for (const p of points) p.set(ship.x, level, ship.z, 0);
      if ((since += dt) > BEAT) { since = 0; for (let i = POINTS - 1; i > AHEAD; i--) points[i].copy(points[i - 1]); }
      material.uniforms.uPart.value = since / BEAT;
      for (let i = 0; i <= AHEAD; i++) { const d = (AHEAD - i) * LEAD, x = ship.x + (ship.vx / speed) * d, z = ship.z + (ship.vz / speed) * d; points[i].set(x, level + 0.4, z, torn(x, z, hard)); }
      mesh.visible = points.some((p) => p.w > 0);
    },
    dispose() { geometry.dispose(); letGo(material); bed.dispose(); },
  };
}
