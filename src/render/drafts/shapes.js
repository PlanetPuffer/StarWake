// Drafts only (see index.js): the shaping of ground that the rough places share.
import * as THREE from 'three';

export const V = (...a) => new THREE.Vector3(...a);
export const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** As GLSL. */
export const glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`;
export const hash = (i, j = 0, k = 0) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = ease(0, 1, x - i), v = ease(0, 1, z - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const folds = (x, z) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1) * 0.27 + noise(x * 4.3, z * 4.3 + 5) * 0.13 + noise(x * 9.1, z * 9.1) * 0.05;
/** Smooth noise of a place in space, 0 to 1. */
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => ease(0, 1, t), u = s(x - i), v = s(y - j), w = s(z - k), row = (b, c) => hash(i, b, c) * (1 - u) + hash(i + 1, b, c) * u;
  return (row(j, k) * (1 - v) + row(j + 1, k) * v) * (1 - w) + (row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v) * w;
}
export const folds3 = (x, y, z) => noise3(x, y, z) * 0.55 + noise3(x * 2.1 + 7, y * 2.1, z * 2.1 + 3) * 0.27 + noise3(x * 4.3, z * 4.3 + 5, y * 4.3) * 0.13 + noise3(x * 9.1, y * 9.1, z * 9.1) * 0.05;
/** How far (x, z) lies from the line a to b, each [x, z]. */
export const offLine = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };

/** A ground of `heightAt(x, z)`, fine about the middle (`near` units out to it) and coarse toward the edge, the later the higher `power`. */
export function groundOf(heightAt, n, near, far, power = 4) {
  const land = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = land.attributes.position, wide = (u) => u * near + Math.sign(u) * Math.abs(u) ** power * far;
  for (let i = 0; i < p.count; i++) { const x = wide(p.getX(i)), z = wide(p.getZ(i)); p.setXYZ(i, x, heightAt(x, z), z); }
  land.computeVertexNormals();
  return land;
}

const held = (data, side, type) => Object.assign(new THREE.DataTexture(data, side, side, THREE.RGBAFormat, type), { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });

/** The ground's own slopes `half` to each side of the middle, finer than its triangles: red and green the normal's x and z. */
export function reliefOf(heightAt, side, half) {
  const high = new Float32Array(side * side), data = new Uint16Array(side * side * 4), step = (half * 2) / side, to = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) high[j * side + i] = heightAt((i + 0.5) * step - half, (j + 0.5) * step - half);
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const at = (a, b) => high[Math.min(side - 1, Math.max(0, b)) * side + Math.min(side - 1, Math.max(0, a))], x = (at(i - 1, j) - at(i + 1, j)) / (2 * step), z = (at(i, j - 1) - at(i, j + 1)) / (2 * step), l = Math.hypot(x, 1, z), k = (j * side + i) * 4;
    data[k] = to(x / l); data[k + 1] = to(z / l); data[k + 3] = to(1);
  }
  return held(data, side, THREE.HalfFloatType);
}

/** A tile of pitted dust: red and green its slopes, blue how bright, alpha its height; the same dust at any size. */
export function pitted(r, side = 1024) {
  const high = new Float32Array(side * side), pale = new Float32Array(side * side), data = new Uint8Array(side * side * 4);
  for (let k = 0; k < 2600; k++) {
    const size = 2.2 + 64 * r.next() ** 7 + 7 * r.next() ** 3, cx = r.next() * side, cy = r.next() * side, fresh = r.next() ** 2, deep = size * (0.1 + 0.22 * fresh), out = size * 2.2;
    for (let j = Math.floor(-out); j <= out; j++) for (let i = Math.floor(-out); i <= out; i++) {
      const t = Math.hypot(i, j) / size; if (t > 2.2) continue;
      const q = ((Math.floor(cy) + j + side * 2) % side) * side + ((Math.floor(cx) + i + side * 2) % side);
      high[q] += deep * (t < 1 ? -1 + 1.28 * t ** 2.2 : 0.28 * Math.max(0, 1 - (t - 1) / 1.2) ** 3);
      pale[q] += fresh * 0.5 * Math.max(0, 1 - Math.abs(t - 0.9) / 1.3) * (0.6 + 0.4 * Math.sin(Math.atan2(j, i) * 9 + k));
    }
  }
  const tile = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j), h = (a, b) => hash((a % m) + m * 3, (b % m) + 17); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const x = i / side, y = j / side, q = j * side + i, grain = tile(x * 256, y * 256, 256), lump = tile(x * 48, y * 48, 48); high[q] += 0.7 * grain + 0.9 * lump + 2.2 * tile(x * 12, y * 12, 12); pale[q] += 0.35 * (grain - 0.5) + 0.3 * (lump - 0.5); }
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const q = j * side + i, at = (a, b) => high[((b + side) % side) * side + ((a + side) % side)], x = at(i - 1, j) - at(i + 1, j), z = at(i, j - 1) - at(i, j + 1), l = Math.hypot(x, 2, z), k = q * 4;
    data[k] = 127.5 + 127.5 * (x / l); data[k + 1] = 127.5 + 127.5 * (z / l); data[k + 2] = Math.min(255, Math.max(0, 110 + 110 * pale[q])); data[k + 3] = Math.min(255, Math.max(0, 128 + 4 * high[q]));
  }
  const map = held(data, side, THREE.UnsignedByteType); map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/** A picture drawn by `draw(ctx, at)` of the ground `half` to each side of the middle, `at(x, z)` its place there. */
export function groundPicture(side, half, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: side, height: side }), ctx = canvas.getContext('2d'), k = side / (half * 2);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, side, side);
  ctx.scale(k, k); ctx.translate(half, half);
  draw(ctx);
  return Object.assign(new THREE.CanvasTexture(canvas), { flipY: false, anisotropy: 8, needsUpdate: true });
}

/** A round pool of light of `[r, g, b]` (0 to 255) on a ground picture, `r` wide. */
export function pool(ctx, x, z, r, [a, b, c], by = 1) {
  const g = ctx.createRadialGradient(x, z, 0, x, z, r); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(${a},${b},${c},${by * (1 - i / 8) ** 2.2})`);
  ctx.fillStyle = g; ctx.fillRect(x - r, z - r, r * 2, r * 2);
}
/** A broken stone of about one across its half, by `seed`. */
export function boulder(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let k = 0.62 + 0.62 * folds(v.x * 1.1 + 5 + seed, v.z * 1.1 + v.y * 0.9 + 5); for (let j = 0; j < 7; j++) { const n = V(hash(j, seed) - 0.5, hash(seed, j) - 0.5, hash(j + 9, seed) - 0.5).normalize(), q = v.dot(n); if (q > 0.55) k = Math.min(k, 0.66 / q); } p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals();
  return g;
}
