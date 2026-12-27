// What flies and burns in the pictures and the film: bolts, glows, smoke, flames, threads of light and curtains, all in the
// world's units and all told by the state (`fx`), so that a picture is the same whenever it is drawn. One model, `FX`.
import * as THREE from 'three';
import { cloudTexture, glowTexture } from '../../../src/render/textures.js';
import { clamp, hash, mix } from './blocks.js';

const UP = new THREE.Vector3(0, 1, 0), FORE = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color(0xffffff), _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Things made by `make` as they are wanted, the rest of them hidden. */
function pool(group, make) {
  const all = [];
  let n = 0;
  return { next() { if (n === all.length) { all.push(make()); group.add(all[n]); } const o = all[n++]; o.visible = true; return o; }, done() { for (let i = n; i < all.length; i++) all[i].visible = false; n = 0; } };
}
function faded(g, share) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(share(p.getZ(i)), i * 3, i * 3 + 3); return g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
function build() {
  const g = new THREE.Group(), tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), smooth = (u) => u * u * (3 - 2 * u);
  const drop = faded(new THREE.SphereGeometry(0.5, 12, 10).scale(2, 2, 1), (z) => smooth(clamp((z + 0.5) / 0.85))), plume = faded(new THREE.CylinderGeometry(0.25, 1, 1, 16, 8, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), (z) => (1 - z) ** 1.6);
  const add = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...o });
  const mesh = (geometry, o) => () => { const m = new THREE.Mesh(geometry, add(o)); m.frustumCulled = false; return m; };
  const pools = {
    glow: pool(g, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))),
    smoke: pool(g, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), transparent: true, depthWrite: false }))),
    line: pool(g, mesh(tube, { side: THREE.DoubleSide })), bolt: pool(g, mesh(drop, { vertexColors: true })), flame: pool(g, mesh(plume, { vertexColors: true, side: THREE.DoubleSide })),
    curtain: pool(g, () => { const m = mesh(new THREE.BufferGeometry(), { side: THREE.DoubleSide, vertexColors: true })(); return m; }),
  };
  g.userData.set = ({ glow = [], smoke = [], line = [], bolt = [], flame = [], curtain = [] }) => {
    for (const [p, dir, wide, long, hex, k = 1] of bolt) for (const [w, c] of [[1, hex], [0.45, 0xffffff]]) { const o = pools.bolt.next(); o.position.fromArray(p); o.quaternion.setFromUnitVectors(FORE, _a.fromArray(dir).normalize()); o.scale.set(wide * w, wide * w, long); o.material.color.set(c).multiplyScalar(k); }
    for (const [p, dir, wide, long, hex, k = 1] of flame) for (const [w, l, c] of [[1, 1, hex], [0.55, 0.6, null]]) { const o = pools.flame.next(); o.position.fromArray(p); o.quaternion.setFromUnitVectors(FORE, _a.fromArray(dir).normalize()); o.scale.set(wide * w, wide * w, long * l); o.material.color.set(c ?? hex).lerp(WHITE, c ? 0 : 0.6).multiplyScalar(k); }
    for (const [p, r, hex, k = 1] of glow) { const o = pools.glow.next(); o.position.fromArray(p); o.scale.setScalar(2 * r); o.material.color.set(hex).multiplyScalar(k); }
    for (const [p, r, hex, k = 1, turn = 0] of smoke) { const o = pools.smoke.next(); o.position.fromArray(p); o.scale.setScalar(2 * r); o.material.color.set(hex); o.material.opacity = k; o.material.rotation = turn; }
    for (const [a, b, r, hex, k = 1] of line) { const o = pools.line.next(); _a.fromArray(a); _b.fromArray(b); o.position.copy(_a).add(_b).multiplyScalar(0.5); _b.sub(_a); const l = _b.length() || 1; o.scale.set(r, l, r); o.quaternion.setFromUnitVectors(UP, _b.divideScalar(l)); o.material.color.set(hex).multiplyScalar(k); }
    for (const { rows, hex, k = 1 } of curtain) { // rows of points; each point's own light its fourth number
      const o = pools.curtain.next(), at = [], color = [], index = [], c = new THREE.Color(hex), n = rows[0].length;
      rows.forEach((r, i) => r.forEach(([x, y, z, lit = 1], j) => { at.push(x, y, z); color.push(c.r * lit * k, c.g * lit * k, c.b * lit * k); if (i && j) { const q = i * n + j; index.push(q, q - 1, q - n, q - 1, q - n - 1, q - n); } }));
      o.geometry.dispose(); o.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(color, 3)).setIndex(index);
    }
    for (const p of Object.values(pools)) p.done();
  };
  return g;
}
/** What `fx` says, at `at` of what it rides on. */
export const FX = { name: 'fx', origin: true, unit: 1, pieces: { all: { object: build } }, pose({ fx = {} }, { all }) { all?.children[0].userData.set(fx); } };

export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const TEAL = 0x4fe0c8, WARM = 0xffc070, COLD = 0x7fc4ff, RUST = 0xff8a3a;
export const put = (fx, kind, ...what) => { (fx[kind] ??= []).push(...what); };
/** A burst at `p`, `age` seconds old, `size` across. */
export function burst(fx, p, age, size, salt = 0, hex = RUST, long = 0.9) {
  const t = age / long;
  if (t < 0 || t > 1) return;
  const grow = 1 - (1 - t) ** 3;
  put(fx, 'glow', [p, size * (0.4 + 0.8 * grow), hex, 2 * (1 - t) ** 1.4]);
  if (t < 0.3) put(fx, 'glow', [p, size * 0.6, 0xffffff, 2 * (1 - t / 0.3)]);
  for (let i = 0; i < 4; i++) { const a = hash(i, salt) * 6.28, u = hash(i, salt + 3) * 2 - 1, d = [Math.cos(a), u, Math.sin(a)]; put(fx, 'smoke', [add(p, d, size * 0.4 * grow), size * (0.25 + 0.35 * grow), t < 0.25 ? 0xa06030 : 0x2c2826, 0.65 * (1 - t), a]); }
}
/** Bolts from `from` toward `to`, one every `gap` seconds from `t0`, `n` of them, `speed` a second, as they are at `t`. */
export function shots(fx, from, to, t, { t0 = 0, n = 6, gap = 0.12, speed = 500, wide = 4, long = 40, hex = COLD, reach = 1600, flash = 26 }) {
  const d = unit(sub(to, from));
  for (let i = 0; i < n; i++) { const age = t - t0 - i * gap; if (age < 0 || age * speed > reach) continue; put(fx, 'bolt', [add(from, d, age * speed), d, wide, long, hex, 1.5]); if (age < 0.1) put(fx, 'glow', [from, flash, hex, 2 * (1 - age / 0.1)]); }
}
