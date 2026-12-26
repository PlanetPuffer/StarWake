// What the three maps share: the made-up moment (a Compact pilot at sector 7, the line at +18), the pictures (art/, drawn
// from the game's own models by bake.mjs) and the brushes.
export const ART = ['rocky', 'ice', 'desert', 'lava', 'ocean', 'city', 'alien', 'gas', 'ringed', 'star', 'hulk0', 'hulk1', 'hulk2', 'hulk3', 'hulk4',
  'rock0', 'rock1', 'rock2', 'rock3', 'meridian', 'bastion', 'hiveark', 'dreadnought', 'vigil', 'bombard', 'you'];
export const art = {};
export const loadArt = () => Promise.all(ART.map((n) => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => { art[n] = i; ok(); };
  i.onerror = no;
  i.src = `art/${n}.webp`;
})));

export const YOURS = '61,139,255', THEIRS = '216,152,128', BLOOM = '0,208,176', INK = '230,237,247', CYAN = '111,243,255';
export const W = 100, H = 56, LINE = 18, WAS = 9, PENDING = 3;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const grid = (() => { const r = rng(9); return Float32Array.from({ length: 65536 }, r); })();
const g = (x, y) => grid[((y & 255) << 8) | (x & 255)];
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
}
export function fbm(x, y, n = 5) { let s = 0, k = 0.5, t = 0; for (let i = 0; i < n; i++) { s += k * noise(x, y); t += k; x = x * 2.03 + 17; y = y * 2.03 + 5; k *= 0.5; } return s / t; }
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

/** The front at height `y` with the line at `line`: where the line stands, bent round the places it runs between. */
export function front(y, line = LINE) {
  const x = 8 + ((line + 100) / 200) * 84;
  return x + 5.2 * Math.sin(y * 0.135 + 0.55) + 2.6 * Math.sin(y * 0.31 + 2.2 + line * 0.02) + 1.1 * Math.sin(y * 0.67 + line * 0.05);
}
/** Where open space ends (top) and the Bloom's begins (foot). */
export const openEdge = (x) => 7.5 + 4 * fbm(x * 0.08, 3.3, 3) - 2;
export const bloomEdge = (x) => 48.5 - 9 * (fbm(x * 0.055 + 4, 8.1, 4) - 0.42) - 3.5 * Math.exp(-(((x - 80) / 12) ** 2));

// Every place: what it is, how big, who holds it. `go` a destination, `trail` the sector of this run flown there.
export const PLACES = [
  { id: 'home', x: 7, y: 20, art: 'ocean', s: 7.4, name: 'Aurel', home: 'yours' },
  { id: 'sennet', x: 13, y: 38, art: 'city', s: 4, name: 'Sennet', trail: 1 },
  { id: 'cassen', x: 25, y: 31, art: 'belt', s: 7, name: 'Cassen', trail: 2 },
  { id: 'halvard', x: 21, y: 14, art: 'desert', s: 4.4, name: 'Halvard' },
  { id: 'myrrin', x: 32, y: 43, art: 'ice', s: 3.6, name: 'Myrrin' },
  { id: 'ostrel', x: 34, y: 20, art: 'star', s: 9, name: 'Ostrel', trail: 3 },
  { id: 'tolvane', x: 43, y: 10, art: 'ringed', s: 9, name: 'Tolvane', trail: 4 },
  { id: 'quillon', x: 38, y: 34, art: 'rocky', s: 3.6, name: 'Quillon', trail: 5, lost: true },
  { id: 'varga', x: 46, y: 23.5, art: 'lava', s: 4.4, name: 'Varga', trail: 6 },
  { id: 'corrow', x: 58.5, y: 34.5, art: 'nebula', s: 16, name: 'Corrow', go: 1 },
  { id: 'dremmon', x: 70, y: 9.6, art: 'wrecks', s: 14, name: 'Dremmon', go: 2 },
  { id: 'ilith', x: 80, y: 30, art: 'ice', s: 9, name: 'Ilith', go: 3 },
  { id: 'teshen', x: 70, y: 25, art: 'belt', s: 6, name: 'Teshen' },
  { id: 'voskar', x: 87, y: 17, art: 'gas', s: 5.6, name: 'Voskar' },
  { id: 'lorrick', x: 71, y: 44, art: 'desert', s: 3.2, name: 'Lorrick' },
  { id: 'corvane', x: 94, y: 24, art: 'city', s: 7, name: 'Corvane', home: 'theirs' },
  { id: 'ferran', x: 90, y: 40, art: 'lava', s: 3.6, name: 'Ferran' },
  { id: 'nest1', x: 47, y: 51, art: 'alien', s: 4.6, name: '', bloom: true },
  { id: 'nest2', x: 21, y: 52.5, art: 'alien', s: 3.2, name: '', bloom: true },
  { id: 'ark', x: 78, y: 50.5, art: 'hiveark', s: 9, name: '', bloom: true },
];
export const at = (id) => PLACES.find((p) => p.id === id);
export const LANES = [['home', 'sennet'], ['home', 'halvard'], ['sennet', 'cassen'], ['halvard', 'cassen'], ['halvard', 'ostrel'], ['cassen', 'ostrel'], ['cassen', 'myrrin'], ['ostrel', 'tolvane'],
  ['ostrel', 'varga'], ['tolvane', 'varga'], ['myrrin', 'quillon'], ['quillon', 'varga'], ['tolvane', 'quillon'], ['varga', 'corrow'], ['varga', 'dremmon'], ['varga', 'ilith'], ['quillon', 'corrow'], ['varga', 'teshen'], ['teshen', 'dremmon'],
  ['teshen', 'ilith'], ['corrow', 'lorrick'], ['lorrick', 'ilith'], ['dremmon', 'voskar'], ['voskar', 'corvane'], ['ilith', 'corvane'], ['ilith', 'ferran'], ['ferran', 'corvane'], ['lorrick', 'ferran'], ['voskar', 'ilith']];
export const TRAIL = ['sennet', 'cassen', 'ostrel', 'tolvane', 'quillon', 'varga'];
export const GO = ['corrow', 'dremmon', 'ilith'];
export const CHOICES = [
  { name: 'Fleet battle', what: 'The Bastion', place: 'Nebula' },
  { name: 'Boss', what: 'Dreadnought', place: 'Wreck field' },
  { name: 'Landing', what: 'Ice world', place: 'Hegemony space' },
];

/** A canvas `w` by `h` CSS pixels in `parent`, sharp at 2x: its 2D brush. */
export function canvas(parent, w, h) {
  const c = document.createElement('canvas');
  c.width = w * 2; c.height = h * 2;
  Object.assign(c.style, { position: 'absolute', inset: 0, width: '100%', height: '100%' });
  parent.appendChild(c);
  const q = c.getContext('2d');
  q.scale(2, 2);
  return q;
}
/** A picture painted pixel by pixel (`fn(x, y)` gives r, g, b, a 0 to 1 at 0..1), small, stretched soft over the box. */
export function field(q, x, y, w, h, fn, res = 260) {
  const c = document.createElement('canvas'), n = res, m = Math.round((res * h) / w);
  c.width = n; c.height = m;
  const k = c.getContext('2d'), im = k.createImageData(n, m);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const o = fn((i + 0.5) / n, (j + 0.5) / m), p = 4 * (j * n + i);
    im.data[p] = o[0]; im.data[p + 1] = o[1]; im.data[p + 2] = o[2]; im.data[p + 3] = 255 * o[3];
  }
  k.putImageData(im, 0, 0);
  q.imageSmoothingQuality = 'high';
  q.drawImage(c, x, y, w, h);
}
/** Picture `name`, `w` wide, about (x, y). */
export function put(q, name, x, y, w, { alpha = 1, flip = false, turn = 0, filter = 'none', tint = null } = {}) {
  const i = art[name], h = (w * i.height) / i.width;
  q.save();
  q.globalAlpha *= alpha;
  q.translate(x, y);
  q.rotate(turn);
  if (flip) q.scale(-1, 1);
  if (filter !== 'none') q.filter = filter;
  q.drawImage(i, -w / 2, -h / 2, w, h);
  q.restore();
}
export function glow(q, x, y, r, color, a, squash = 1) {
  q.save();
  q.translate(x, y);
  q.scale(1, squash);
  const f = q.createRadialGradient(0, 0, 0, 0, 0, r);
  f.addColorStop(0, `rgba(${color},${a})`); f.addColorStop(0.35, `rgba(${color},${a * 0.42})`); f.addColorStop(1, `rgba(${color},0)`);
  q.fillStyle = f;
  q.fillRect(-r, -r, 2 * r, 2 * r);
  q.restore();
}
export function stars(q, w, h, n, seed = 3, a = 0.8) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const m = r() ** 6;
    q.fillStyle = `rgba(${r() < 0.2 ? '255,226,196' : '210,226,255'},${a * (0.18 + 0.8 * m)})`;
    q.beginPath(); q.arc(r() * w, r() * h, 0.4 + 1.1 * m, 0, 7); q.fill();
  }
}
/** A cloud: soft lumps lit from the upper left, `r` across, in two colours. */
export function cloud(q, x, y, r, dark, light, seed, a = 1, squash = 0.7) {
  field(q, x - r, y - r * squash, 2 * r, 2 * r * squash, (u, v) => {
    const X = u * 2 - 1, Y = v * 2 - 1, wx = fbm(u * 3 + seed, v * 3, 3) - 0.5, wy = fbm(u * 3, v * 3 + seed, 3) - 0.5;
    const d = fbm(u * 4 + seed + wx * 2.4, v * 4 * squash + wy * 2.4, 5), e = fbm(u * 4 + seed + wx * 2.4 - 0.16, v * 4 * squash + wy * 2.4 - 0.2, 5);
    const body = smooth(0.36, 0.66, d + 0.26 * (1 - Math.hypot(X, Y)) - 0.1) * smooth(1, 0.35, Math.hypot(X, Y) + 0.5 * wx), lit = Math.min(1, Math.max(0, 0.42 + (d - e) * 5));
    return [mix(dark[0], light[0], lit), mix(dark[1], light[1], lit), mix(dark[2], light[2], lit), a * body];
  }, 200);
}
/** A drift of rocks about (x, y), `r` across, thicker in a band that leans; `kinds` which pictures. */
export function drift(q, x, y, r, n, seed, kinds = ['rock0', 'rock1', 'rock2', 'rock3'], size = 1, alpha = 1, flat = 0.28) {
  const k = rng(seed), all = [];
  for (let i = 0; i < n; i++) { const a = k() * 6.283, d = Math.sqrt(k()); all.push([Math.cos(a) * d * r, Math.sin(a) * d * r * flat, k(), k(), k()]); }
  all.sort((a, b) => a[1] - b[1]);
  for (const [dx, dy, a, b, c] of all) {
    const w = size * r * (0.05 + 0.2 * a ** 3), tx = dx * 0.95 - dy * 0.3, ty = dy + dx * -0.22;
    put(q, kinds[Math.floor(b * kinds.length)], x + tx, y + ty, w, { turn: c * 6.28, alpha: alpha * (0.6 + 0.4 * a) });
  }
}
/** A wreck field: broken hulls in their own haze and dust. */
export function wreckage(q, x, y, r, seed = 4, alpha = 1) {
  glow(q, x, y, r * 1.1, '120,150,190', 0.16 * alpha, 0.6);
  drift(q, x, y, r, 26, seed, ['rock1', 'rock2'], 0.34, 0.8 * alpha, 0.36);
  for (const [n, dx, dy, w, t] of [['hulk1', -0.5, 0.12, 0.8, 0.3], ['hulk4', 0.52, -0.22, 0.72, -0.5], ['hulk2', 0.12, 0.3, 0.74, 0.1], ['hulk3', -0.28, -0.3, 0.55, 1.1], ['hulk0', 0.66, 0.28, 0.5, -0.2]]) {
    put(q, n, x + dx * r, y + dy * r, w * r, { turn: t, alpha, filter: 'brightness(1.5)' });
  }
}
export const path = (q, pts) => { q.beginPath(); pts.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); };

/** A creature's growth from (x, y): branching strands that thin as they climb; `to(p)` puts a point on the picture. */
export function growth(q, x, y, len, turn, wide, seed, to, color = BLOOM, a = 0.6) {
  const r = rng(seed);
  (function grow(px, py, l, t, w, depth) {
    const pts = [[px, py]], bend = (r() - 0.5) * 0.36;
    let cx = px, cy = py, ct = t;
    for (let i = 0; i < 9; i++) { ct += bend + (r() - 0.5) * 0.3; cx += (Math.cos(ct) * l) / 9; cy += (Math.sin(ct) * l) / 9; pts.push([cx, cy]); }
    for (let i = 1; i < pts.length; i++) {
      q.strokeStyle = `rgba(${color},${a * (1 - (0.55 * i) / 9) * (depth ? 0.75 : 1)})`;
      q.lineWidth = Math.max(0.5, w * (1 - (0.6 * i) / 9));
      q.lineCap = 'round';
      path(q, [to(...pts[i - 1]), to(...pts[i])]); q.stroke();
    }
    const tip = to(cx, cy);
    q.fillStyle = `rgba(${color},${a * 0.9})`; q.beginPath(); q.arc(tip[0], tip[1], Math.max(0.8, w * 0.55), 0, 7); q.fill();
    if (depth < 2) for (const i of [3, 5, 7]) if (r() < 0.8) grow(...pts[i], l * (0.35 + 0.25 * r()), t + (r() < 0.5 ? -1 : 1) * (0.5 + 0.5 * r()), w * 0.55, depth + 1);
  })(x, y, len, turn, wide, 0);
}
