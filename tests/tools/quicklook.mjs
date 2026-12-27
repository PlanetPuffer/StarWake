// A model drawn small and plain in a second, with no browser: to try its shape while it is being drawn, and to judge its
// outline in black before any finish is put on it. Not the game's picture: that is scripts/studio (draw.mjs, round.mjs).
//
//   node tests/tools/quicklook.mjs <looks file> <out.png> [cell width]
//
// The looks file exports `LOOKS = { cols, cells: [cell], tall }` (`tall`: a cell's height by its width). A cell is `{ model, state, from: [x, y, z], up, black }`, the
// model seen from that side, filling the cell; or, with `off` (world units), as it is seen from that far off, the cell the
// whole height of the game's screen (56 degrees), so that two of them compare. `yaw`, `pitch`, `roll` turn it. Or
// `{ outline: [[[x, y], ...], ...] }`: flat shapes (-1 to 1) in black, to set beside it. What a piece moves inside itself
// (kit.js `move`) is drawn at rest.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';
import { createKit, SLOTS } from '../../src/gen/shipkit/kit.js';

const PLAIN = { body: 0xb4aa95, accent: 0x7d3b38, patch: 0x8c8473, dark: 0x2c292b, metal: 0x74746f, flesh: 0x5a3036, heat: 0xffa040, fire: 0xffb050, lamp: 0xffb050, glass: 0x140d08, soot: 0x08080a };
const drawn = new Map();
/** Every triangle of `model` in `state`: [nine numbers in the world's units, colour]. */
function triangles(model, state) {
  if (!drawn.has(model)) drawn.set(model, Object.fromEntries(Object.entries(model.pieces).filter(([, p]) => p.draw).map(([key, p]) => { const k = createKit(); p.draw(k); return [key, k.sketch()]; })));
  const root = new THREE.Group(), parts = {}, paints = { ...PLAIN, ...model.paints }, out = [], v = new THREE.Vector3();
  root.scale.setScalar(model.unit ?? 1);
  for (const [key, p] of Object.entries(model.pieces)) {
    const stood = new THREE.Group(); parts[key] = new THREE.Group(); stood.add(parts[key]);
    if (p.at) stood.position.fromArray(p.at);
    if (p.stood) stood.rotation.set(...p.stood, 'YXZ');
    if (p.flip) stood.scale.x = -1;
  }
  for (const [key, p] of Object.entries(model.pieces)) (p.on ? parts[p.on] : root).add(parts[key].parent);
  model.pose({ ...model.base, ...state }, parts);
  root.updateMatrixWorld(true);
  const seen = (o) => !o || (o.visible && seen(o.parent));
  for (const [key, g] of Object.entries(drawn.get(model))) {
    if (!seen(parts[key])) continue;
    const at = g.attributes.position.array, slot = g.attributes.slot.array, m = parts[key].matrixWorld;
    for (let i = 0; i < at.length; i += 9) {
      const p = [];
      for (let j = 0; j < 9; j += 3) p.push(...v.set(at[i + j], at[i + j + 1], at[i + j + 2]).applyMatrix4(m).toArray());
      out.push([p, paints[SLOTS[slot[i / 3]]] ?? 0x888888]);
    }
  }
  return out;
}
/** One cell, `w` by `h`, as RGB bytes. */
function cell({ model, state = {}, from = [0, 0, 1], up = [0, 1, 0], black = false, off = 0, yaw = 0, pitch = 0, roll = 0, outline = null }, w, h) {
  const rgb = new Uint8Array(w * h * 3).fill(black || outline ? 255 : 26), deep = new Float32Array(w * h).fill(-Infinity);
  const fill = (a, b, c, tone) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (!area) return;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
      const p = x + 0.5, q = y + 0.5, u = ((b[0] - p) * (c[1] - q) - (c[0] - p) * (b[1] - q)) / area, v = ((c[0] - p) * (a[1] - q) - (a[0] - p) * (c[1] - q)) / area, t = 1 - u - v;
      if (u < 0 || v < 0 || t < 0) continue;
      const z = u * a[2] + v * b[2] + t * c[2], i = y * w + x;
      if (z > deep[i]) { deep[i] = z; rgb.set(tone, i * 3); }
    }
  };
  if (outline) {
    for (const line of outline) { const q = THREE.ShapeUtils.triangulateShape(line.map(([x, y]) => new THREE.Vector2(x, y)), []); for (const f of q) fill(...f.map((i) => [w / 2 + line[i][0] * h * 0.46, h / 2 - line[i][1] * h * 0.46, 0]), [0, 0, 0]); }
    return rgb;
  }
  const own = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), tris = triangles(model, state), v = new THREE.Vector3();
  const way = new THREE.Vector3(...from).normalize(), eye = new THREE.Matrix4().lookAt(way, new THREE.Vector3(), new THREE.Vector3(...up)).transpose().multiply(own);
  const pts = tris.map(([p]) => [0, 3, 6].map((i) => v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(eye).toArray()));
  let mid = [0, 0], k = h / (2 * off * Math.tan((56 * Math.PI) / 360));
  if (!off) {
    const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
    for (const t of pts) for (const p of t) for (const i of [0, 1]) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
    mid = [0, 1].map((i) => (lo[i] + hi[i]) / 2); k = 0.94 * Math.min(w / (hi[0] - lo[0]), h / (hi[1] - lo[1]));
  }
  const sun = new THREE.Vector3(-0.45, 0.7, 0.55).normalize(), a = new THREE.Vector3(), b = new THREE.Vector3();
  pts.forEach((t, i) => {
    a.set(...t[1]).sub(v.set(...t[0])); b.set(...t[2]).sub(v); a.cross(b).normalize(); // (the mirrored side's face the other way)
    if (a.z < 0) a.negate();
    const lit = 0.32 + 0.85 * Math.max(0, a.dot(sun)), c = tris[i][1], tone = black ? [0, 0, 0] : [16, 8, 0].map((s) => Math.min(255, ((c >> s) & 255) * lit));
    const q = t.map(([x, y, z]) => { const s = off ? off / Math.max(1, off - z) : 1; return [w / 2 + (x - mid[0]) * k * s, h / 2 - (y - mid[1]) * k * s, z]; });
    fill(...q, tone);
  });
  return rgb;
}
/** RGB bytes as a PNG. */
function png(rgb, w, h) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const chunk = (name, data) => {
    const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); data.copy(b, 8);
    let c = 0xffffffff; for (const v of b.subarray(4, 8 + data.length)) c = table[(c ^ v) & 255] ^ (c >>> 8);
    b.writeUInt32BE((c ^ 0xffffffff) >>> 0, 8 + data.length); return b;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) rows.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
const [file, out, width = 420] = process.argv.slice(2);
if (!out) throw new Error('usage: node tests/tools/quicklook.mjs <looks file> <out.png> [cell width]');
const { LOOKS: { cols, cells, tall = 0.62 } } = await import(pathToFileURL(resolve(file)).href), w = +width, h = Math.round(w * tall), rows = Math.ceil(cells.length / cols);
const all = new Uint8Array(w * cols * h * rows * 3).fill(60);
cells.forEach((c, n) => { const one = cell(c, w - 3, h - 3), x0 = (n % cols) * w, y0 = Math.floor(n / cols) * h; for (let y = 0; y < h - 3; y++) all.set(one.subarray(y * (w - 3) * 3, (y + 1) * (w - 3) * 3), ((y0 + y) * w * cols + x0) * 3); });
writeFileSync(out, png(all, w * cols, h * rows));
console.log(`${out}  (${cells.length} looks, ${w * cols} by ${h * rows})`);
