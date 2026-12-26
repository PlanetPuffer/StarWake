// The ground on top of the mountain, painted once into one picture: wild grass in drifts, heather, bare stone, worn ways and
// the shade under everything that stands there. And how much sky any point of the base sees.
import * as THREE from 'three';
import { smooth } from '../../../src/gen/terrain.js';
import { GATES, LANDINGS, STRIP, WALL, brink, f } from './places.js';
import { TAU } from './shapes.js';

const HALF = 576, SIZE = 2048, K = SIZE / (2 * HALF), GRID = 1024, CELL = (2 * HALF) / GRID;

/** `sky(x, y, z)`: the share of the sky a point sees past all in `list` (arrays of triangles), 1 in the open; `sky.top(x, z)` the highest thing there. */
export function openSky(list) {
  const top = new Float32Array(GRID * GRID).fill(-1e6);
  for (const p of list) for (let i = 0; i < p.length; i += 9) {
    const X = [0, 3, 6].map((k) => (p[i + k] + HALF) / CELL), Z = [0, 3, 6].map((k) => (p[i + 2 + k] + HALF) / CELL), Y = [0, 3, 6].map((k) => p[i + 1 + k]);
    const d = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]);
    if (Math.abs(d) < 1e-6) continue;
    for (let b = Math.max(0, Math.floor(Math.min(...Z) - 0.5)); b <= Math.min(GRID - 1, Math.max(...Z)); b++) for (let a = Math.max(0, Math.floor(Math.min(...X) - 0.5)); a <= Math.min(GRID - 1, Math.max(...X)); a++) {
      const u = ((Z[1] - Z[2]) * (a + 0.5 - X[2]) + (X[2] - X[1]) * (b + 0.5 - Z[2])) / d, v = ((Z[2] - Z[0]) * (a + 0.5 - X[2]) + (X[0] - X[2]) * (b + 0.5 - Z[2])) / d;
      if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
      const y = u * Y[0] + v * Y[1] + (1 - u - v) * Y[2], k = b * GRID + a;
      if (y > top[k]) top[k] = y;
    }
  }
  const at = (x, z) => { const a = Math.floor((x + HALF) / CELL), b = Math.floor((z + HALF) / CELL); return a < 0 || b < 0 || a >= GRID || b >= GRID ? -1e6 : top[b * GRID + a]; };
  const DIRS = Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU), Math.sin((i / 10) * TAU)]), FAR = [2.2, 4.5, 8, 13, 21];
  const sky = (x, y, z) => { let sum = 0; for (const [u, v] of DIRS) { let rise = 0; for (const d of FAR) rise = Math.max(rise, (at(x + u * d, z + v * d) - y) / d); sum += 1 - rise / Math.hypot(1, rise); } return sum / DIRS.length; };
  sky.top = at;
  return sky;
}

export function groundMesh(c, sky, skin) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), S = SIZE / 2;
  canvas.width = canvas.height = SIZE;
  // The wild cover, at half the size.
  const small = Object.assign(document.createElement('canvas'), { width: S, height: S }), h = small.getContext('2d'), image = h.createImageData(S, S), hex = (v) => new THREE.Color(v).toArray().map((q) => q ** (1 / 2.2) * 255);
  const [deep, sage, straw, heath, stone, soil] = [0x566b30, 0x7f8f4c, 0xb9ac68, 0xa06a7c, 0xe0d3c2, 0xc9b9a6].map(hex); // soil: a landing ground, worn bare
  for (let b = 0, k = 0; b < S; b++) for (let a = 0; a < S; a++, k += 4) {
    const x = (a + 0.5) / K * 2 - HALF, z = (b + 0.5) / K * 2 - HALF, d = Math.hypot(x, z);
    const drift = f(x * 0.8 + z * 0.6, (z * 0.8 - x * 0.6) * 0.35, 60, 4), broad = f(x + 900, z, 130, 3), fleck = f(x, z + 700, 26, 3), edge = smooth(brink(Math.atan2(z, x)) - 34, brink(Math.atan2(z, x)) - 4, d);
    const wear = Math.min(1, edge * smooth(-0.1, 0.35, fleck) + 0.9 * smooth(0.3, 0.42, fleck + 0.25 * broad)), bare = Math.max(...LANDINGS.map(([p, q, R]) => smooth(R + 12, R - 14, Math.hypot(x - p, z - q) + 30 * fleck)));
    for (let q = 0; q < 3; q++) { let v = deep[q] + (sage[q] - deep[q]) * smooth(-0.35, 0.3, drift); v += (straw[q] - v) * 0.8 * smooth(0.12, 0.5, broad + 0.4 * drift); v += (heath[q] - v) * 0.8 * smooth(0.2, 0.36, f(x - 400, z, 55, 4)); v += (stone[q] - v) * wear; v += (soil[q] * (0.96 + 0.16 * drift) - v) * 0.86 * bare; image.data[k + q] = v; }
    image.data[k + 3] = 255;
  }
  h.putImageData(image, 0, 0);
  g.drawImage(small, 0, 0, SIZE, SIZE);
  const at = (v) => (v + HALF) * K, line = (pts, w, stroke, dash = []) => { g.setLineDash(dash.map((v) => v * K)); g.strokeStyle = stroke; g.lineWidth = w * K; g.lineCap = dash.length ? 'butt' : 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](at(x), at(z))); g.stroke(); g.setLineDash([]); };
  // The yard's ways: laid slabs between the wall and the town, a road from each gate, one round to the strip.
  const mids = GATES.map((i) => { const a = WALL[i], b = WALL[(i + 1) % WALL.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
  const round = (k) => [...WALL, WALL[0]].map(([x, z]) => [x * k, z * k]);
  g.filter = 'blur(3px)';
  for (const [x, z, R] of c.taken) if (R > 6 && Math.hypot(x, z) < 330 && R < 60 && Math.abs(z - STRIP.z) > 6) { g.fillStyle = 'rgba(214,199,180,0.6)'; g.beginPath(); g.arc(at(x), at(z), (R + 1) * K, 0, 7); g.fill(); }
  g.filter = 'none';
  for (const [w, paint, dash] of [[11, '#a89a8b', []], [9, '#cdbfad', []], [9, '#bfb09f', [0.8, 6]]]) {
    line(round(0.905), w, paint, dash);
    for (const [x, z] of mids) line([[x * 1.36, z * 1.36], [x, z], [x * 0.9, z * 0.9]], w, paint, dash);
    line([[mids[0][0] * 1.0, mids[0][1]], [mids[0][0], STRIP.z - 20], [-150, STRIP.z - 22]], w, paint, dash);
  }
  // Shade: how little sky the ground sees.
  const shade = Object.assign(document.createElement('canvas'), { width: S / 2, height: S / 2 }), q = shade.getContext('2d'), dark = q.createImageData(S / 2, S / 2);
  for (let b = 0, k = 3; b < S / 2; b++) for (let a = 0; a < S / 2; a++, k += 4) { const x = ((a + 0.5) * 2) / K * 2 - HALF, z = ((b + 0.5) * 2) / K * 2 - HALF; if (Math.hypot(x, z) < 560) dark.data[k] = 175 * (1 - sky(x, c.ground(x, z) + 0.5, z)); }
  q.putImageData(dark, 0, 0);
  g.filter = 'blur(2px)'; g.drawImage(shade, 0, 0, SIZE, SIZE); g.filter = 'none';
  // Finer only where the strip is cut into it.
  const N = 200, M = 34, pos = [], uv = [], index = [];
  const near = (a) => a > 0.55 && a < 2.62, turns = [0]; while (turns.at(-1) < TAU - 1e-6) { const a = turns.at(-1); turns.push(Math.min(TAU, a + (near(a) ? 0.5 : 1) * (TAU / N))); }
  const steps = Array.from({ length: M + 1 }, (_, j) => (j < 4 ? j * 0.11 : 0.44 + (0.56 * (j - 4)) / (M - 4)));
  for (const a of turns) for (const k of steps) { const r = k * brink(a), x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, c.ground(x, z), z); uv.push((x + HALF) / (2 * HALF), 1 - (z + HALF) / (2 * HALF)); }
  for (let i = 0; i < turns.length - 1; i++) for (let j = 0; j < M; j++) { const v = i * (M + 1) + j, n = M + 1; index.push(v, v + 1, v + n, v + 1, v + n + 1, v + n); }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)), n = pos.length / 3;
  geo.setIndex(index); geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length).fill(1), 3)); geo.setAttribute('metre', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); geo.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(n).fill(8), 1)); geo.setAttribute('open', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.Mesh(geo, skin(map));
}
