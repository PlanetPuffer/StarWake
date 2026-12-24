// Fire, light and smoke for the pictures: bolts, beams, muzzle flashes, plumes. Light is over 1, so the game's bloom takes it.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';

const add = (color, k, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...o });
const _y = new THREE.Vector3(0, 1, 0);
function between(mesh, a, b) {
  const d = b.clone().sub(a), l = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(_y, d.divideScalar(l));
  mesh.scale.y = l;
  return mesh;
}
/** A streak of light from a to b, `r` thick. */
export function streak(a, b, r, color, k = 2.2) {
  const g = new THREE.Group();
  g.add(between(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), add(0xffffff, k)), a, b));
  g.add(between(new THREE.Mesh(new THREE.CylinderGeometry(r * 2.6, r * 2.6, 1, 10, 1, true), add(color, k * 0.55)), a, b));
  return g;
}
let glowMap = null;
function glow() {
  if (glowMap) return glowMap;
  const c = document.createElement('canvas'), n = 128;
  c.width = c.height = n;
  const x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [t, a] of [[0, 1], [0.12, 0.7], [0.35, 0.22], [0.7, 0.04], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  return (glowMap = new THREE.CanvasTexture(c));
}
/** A soft light of `size` at p. */
export function flare(p, size, color, k = 1.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  s.position.copy(p); s.scale.setScalar(size);
  return s;
}
/** A round laid along `dir` from p: what an enemy gun throws. */
export const bolt = (p, dir, { long = 9, r = 0.5, color = 0xff5a30 } = {}) => streak(p, p.clone().addScaledVector(dir, long), r, color, 2.4);

let puffMap = null;
/** Four billows of smoke on one sheet: knots of soft balls, lit from above. */
export function puffs() {
  if (puffMap) return puffMap;
  const n = 256, c = document.createElement('canvas');
  c.width = n; c.height = n;
  const x = c.getContext('2d'), im = x.createImageData(n, n), r = createRng(5), balls = Array.from({ length: 26 }, () => { const a = r.range(0, 6.28), d = Math.sqrt(r.next()) * 0.6; return [Math.cos(a) * d, Math.sin(a) * d, r.range(0.14, 0.36)]; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i / n) * 2 - 1, v = 1 - (j / n) * 2;
    let sum = 1e-6, ny = 0, a = 0;
    for (const [bx, by, br] of balls) { const d2 = ((u - bx) ** 2 + (v - by) ** 2) / (br * br); if (d2 < 1) { const w = (1 - d2) ** 2; sum += w; ny += (w * (v - by)) / br; a += w * 0.75; } }
    ny = (ny / sum) * 0.8 + v * 0.35;
    const k = (j * n + i) * 4, lit = Math.max(0, Math.min(1, 0.62 + ny * 0.38));
    im.data[k] = im.data[k + 1] = im.data[k + 2] = 255 * lit; im.data[k + 3] = 255 * Math.min(1, a);
  }
  x.putImageData(im, 0, 0);
  puffMap = new THREE.CanvasTexture(c);
  puffMap.colorSpace = THREE.SRGBColorSpace;
  return puffMap;
}
/** A plume of smoke from p, `high` tall, blown along `wind` ([x, z]); `fire` its foot's light. `userData.at(share)` moves it on: 0 to 1 is one puff's whole climb. */
export function plume(p, { high = 260, wide = 26, wind = [0.5, 0.2], color = 0x2a2622, seed = 1, n = 26, fire = null, opacity = 0.62, spread = 2.4 } = {}) {
  const g = new THREE.Group(), r = createRng(seed), dark = new THREE.Color(color), pale = new THREE.Color(0x9a9690);
  const bits = Array.from({ length: n }, (_, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, rotation: r.range(0, 6.28) }));
    g.add(m);
    return { m, t0: i / n, size: r.range(0.8, 1.25), x: r.range(-0.25, 0.25), z: r.range(-0.25, 0.25) };
  });
  g.userData.at = (share, k = 1) => {
    for (const { m, t0, size, x, z } of bits) {
      const t = (t0 + share) % 1, s = wide * (0.7 + spread * t) * size, bend = t * t * high;
      m.material.color.copy(dark).lerp(pale, t * 0.35);
      m.material.opacity = k * opacity * (1 - t) ** 0.7 * Math.min(1, 0.45 + t * 6);
      m.position.set(p.x + wind[0] * bend + x * s, p.y + t * high, p.z + wind[1] * bend + z * s);
      m.scale.setScalar(s);
    }
  };
  g.userData.at(0);
  if (fire) g.add(flare(p.clone().add(new THREE.Vector3(0, wide * 0.25, 0)), wide * 2.4, fire, 1.1));
  return g;
}

/** The soft shade a big thing presses on the ground of `terrain` round `at`, `r` wide, `dark` at its middle; laid on the real slope. */
export function shade(terrain, [x, z], r, dark = 0.6) {
  const ringed = new THREE.RingGeometry(0.01, r, 64, 24).rotateX(-Math.PI / 2), p = ringed.attributes.position, c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const k = Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / r); c[i * 4 + 3] = dark * (1 - k * k); p.setY(i, terrain.surfaceAt(x + p.getX(i), z + p.getZ(i)) + 6); }
  ringed.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(ringed, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false }));
  m.position.set(x, 0, z);
  return m;
}
