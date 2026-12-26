// B. The table of light: the same places as small worlds floating over a tilted table, the front a curtain of light.
import { BLOOM, CYAN, field, GO, H, INK, LINE, PENDING, PLACES, TRAIL, W, WAS, at, bloomEdge, canvas, cloud, drift, front, glow, growth, mix, noise, openEdge, path, put, wreckage } from './kit.js';
import { wash } from './chart.js';

export function table(parent, w, h, { tab = false } = {}) {
  const q = canvas(parent, w, h);
  // The eye: over the table's near edge, looking down at its middle.
  const eye = [50, 122, 96], look = [50, 0, 27];
  const dz = Math.hypot(look[1] - eye[1], look[2] - eye[2]), fy = (look[1] - eye[1]) / dz, fz = (look[2] - eye[2]) / dz;
  const depth = (x, y, z = 0) => (z - eye[1]) * fy + (y - eye[2]) * fz;
  const f = ((w - 24) / 103) * depth(50, H + 1.5);
  const P = (x, y, z = 0) => { const d = depth(x, y, z), up = (z - eye[1]) * -fz + (y - eye[2]) * fy; return [w / 2 + ((x - eye[0]) / d) * f, h * 0.54 - (up / d) * f]; };
  const size = (x, y, z) => f / depth(x, y, z);

  // Its slab: a dark sheet in the tunnel's light, edged.
  const slab = [P(-1.5, -1.5), P(W + 1.5, -1.5), P(W + 1.5, H + 1.5), P(-1.5, H + 1.5)];
  q.save(); q.shadowColor = 'rgba(0,0,0,0.95)'; q.shadowBlur = 60;
  q.fillStyle = 'rgba(4,8,16,0.96)'; path(q, slab); q.closePath(); q.fill(); q.fill(); q.restore();
  const lip = [slab[3], slab[2], [slab[2][0] - 5, slab[2][1] + 13], [slab[3][0] + 5, slab[3][1] + 13]];
  q.fillStyle = '#0c1a2c'; path(q, lip); q.closePath(); q.fill();
  q.strokeStyle = 'rgba(111,243,255,0.75)'; q.lineWidth = 1.6; path(q, slab); q.closePath(); q.stroke();
  q.strokeStyle = 'rgba(111,243,255,0.3)'; path(q, [lip[3], lip[2]]); q.stroke();
  // The grounds on it.
  const flat = document.createElement('canvas'), n = 0.125;
  flat.width = 960; flat.height = 538;
  field(flat.getContext('2d'), 0, 0, 960, 538, (u, v) => wash(u * W, v * H, 1.2), 480);
  for (let y = 0; y < H; y += n) { const a = P(0, y), b = P(W, y + n); q.drawImage(flat, 0, (y / H) * 538, 960, (n / H) * 538, a[0], a[1], b[0] - a[0], b[1] - a[1]); } // row by row: the eye looks straight along it
  q.lineWidth = 1;
  for (let x = 0; x <= W; x += 5) { q.strokeStyle = `rgba(159,226,255,${x % 10 ? 0.07 : 0.17})`; path(q, [P(x, 0), P(x, H)]); q.stroke(); }
  for (let y = 0; y <= H; y += 5) { q.strokeStyle = `rgba(159,226,255,${y % 10 ? 0.07 : 0.17})`; path(q, [P(0, y), P(W, y)]); q.stroke(); }
  /** Words lying on the table. */
  const lay = (x, y, t, s, color) => {
    const o = P(x, y), a = P(x + 1, y), b = P(x, y + 1);
    q.save(); q.transform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]);
    q.font = `600 ${s}px "Chakra Petch"`; q.textAlign = 'center'; q.fillStyle = color; q.fillText(t, 0, 0); q.restore();
  };
  lay(18, 45.6, 'COMPACT', 3.6, 'rgba(124,178,255,0.7)');
  lay(86.5, 9.5, 'HEGEMONY', 3.6, 'rgba(230,170,146,0.8)');
  lay(62, 54.6, 'THE BLOOM', 2.8, 'rgba(120,255,226,0.85)');
  const along = (line) => { const out = []; for (let y = openEdge(front(4, line)) - 2; y < bloomEdge(front(47, line)) + 0.6; y += 0.4) out.push([front(y, line), y]); return out; };
  q.setLineDash([2, 5]); q.strokeStyle = `rgba(${INK},0.5)`; q.lineWidth = 1.5; path(q, along(WAS).map((p) => P(...p))); q.stroke();
  if (!tab) { q.setLineDash([7, 5]); q.strokeStyle = `rgba(${CYAN},0.85)`; path(q, along(LINE + PENDING * 1.6).map((p) => P(...p))); q.stroke(); }
  q.setLineDash([]);

  // What stands on it, far to near.
  const items = [], R = (p) => (p.art === 'star' ? 0.32 : p.art === 'ringed' ? 0.42 : 0.5) * p.s, UP = (p) => (p.bloom ? 2.2 : 2 + R(p));
  const line = along(LINE), top = 8.5;
  for (let i = 1; i < line.length; i++) items.push([line[i][1], () => {
    const [x0, y0] = line[i - 1], [x1, y1] = line[i], tall = top * (0.55 + 0.6 * noise(i * 0.16, 2)), a = P(x0, y0), b = P(x1, y1), c = P(x1, y1, tall), d = P(x0, y0, tall);
    q.save(); q.globalCompositeOperation = 'lighter';
    const s = q.createLinearGradient(0, a[1], 0, d[1]), k = 0.35 + 0.65 * noise(i * 0.75, 7);
    s.addColorStop(0, `rgba(190,222,255,${0.72 * k + 0.12})`); s.addColorStop(0.3, `rgba(130,180,255,${0.36 * k})`); s.addColorStop(1, 'rgba(120,150,255,0)');
    q.fillStyle = s; path(q, [a, b, c, d]); q.fill();
    q.restore();
    q.strokeStyle = `rgb(${INK})`; q.lineWidth = 3; q.lineCap = 'round'; path(q, [a, b]); q.stroke();
  }]);
  const hop = (a, b, style) => { const A = at(a), B = at(b), out = []; for (let t = 0.1; t <= 0.9; t += 0.02) out.push(P(mix(A.x, B.x, t), mix(A.y, B.y, t), mix(UP(A), UP(B), t) + 14 * t * (1 - t))); Object.assign(q, style); path(q, out); q.stroke(); return out; };
  if (!tab) {
    for (let i = 1; i < TRAIL.length; i++) items.push([Math.max(at(TRAIL[i - 1]).y, at(TRAIL[i]).y) - 0.5, () => hop(TRAIL[i - 1], TRAIL[i], { strokeStyle: `rgba(${INK},0.85)`, lineWidth: 2.4 })]);
    for (const g of GO) items.push([99, () => { q.setLineDash([2, 8]); hop('varga', g, { strokeStyle: `rgba(${CYAN},1)`, lineWidth: 2.8, lineCap: 'round' }); q.setLineDash([]); }]);
  }
  const names = [];
  const say = (x, y, t, { s = 12.5, color = 'rgba(230,237,247,0.8)', align = 'center', weight = 500 } = {}) => { q.font = `${weight} ${s}px "IBM Plex Mono"`; q.textAlign = align; q.lineWidth = 4; q.lineJoin = 'round'; q.strokeStyle = 'rgba(4,8,16,0.85)'; q.strokeText(t, x, y); q.fillStyle = color; q.fillText(t, x, y); };
  for (const p of PLACES) items.push([p.y, () => {
    const on = p.go && !tab, z = UP(p) + (on ? 1.6 : 0), [x, y] = P(p.x, p.y, z), k = size(p.x, p.y, z), g = P(p.x, p.y), s = p.s * k * (on ? 1.05 : 1), tint = p.bloom ? BLOOM : on ? CYAN : INK;
    for (const [r, a] of on ? [[0.62, 0.95], [0.34, 0.95]] : [[0.3, 0.35]]) { q.strokeStyle = `rgba(${tint},${a})`; q.lineWidth = on ? 1.8 : 1.1; path(q, Array.from({ length: 41 }, (_, i) => P(p.x + Math.cos(i / 6.366) * r * Math.min(5, p.s * 0.8), p.y + Math.sin(i / 6.366) * r * Math.min(5, p.s * 0.8)))); q.stroke(); }
    glow(q, ...g, 2.4 * k, tint, 0.35, 0.5);
    if (!p.bloom) { q.strokeStyle = `rgba(${tint},${on ? 0.8 : 0.35})`; q.lineWidth = 1.1; path(q, [g, [x, y]]); q.stroke(); }
    if (on) glow(q, x, y, s * 0.8, CYAN, 0.32);
    q.globalAlpha = on || p.home || tab ? 1 : 0.75;
    if (p.art === 'belt') drift(q, x, y, s * 0.55, 26, p.x * 7, undefined, 1.1);
    else if (p.art === 'wrecks') { wreckage(q, x, y, s * 0.55, 4); if (on) put(q, 'dreadnought', x, y - 2, s * 1.15); }
    else if (p.art === 'nebula') {
      cloud(q, x, y - 4, s * 0.66, [60, 34, 130], [206, 150, 255], 7, 0.8);
      if (on) {
        put(q, 'vigil', x - s * 0.42, y + 2, s * 0.68); put(q, 'bastion', x + s * 0.42, y - 5, s * 0.72);
        for (const [a, b, c, d, col] of [[-0.14, -0.02, 0.18, -0.06, '140,225,255'], [-0.12, 0.05, 0.2, 0.03, '140,225,255'], [0.2, -0.13, -0.16, -0.1, '255,170,90']]) { q.strokeStyle = `rgba(${col},0.95)`; q.lineWidth = 1.8; path(q, [[x + a * s, y + b * s], [x + c * s, y + d * s]]); q.stroke(); }
        glow(q, x + 0.24 * s, y - 0.02 * s, 0.16 * s, '255,190,110', 0.95);
      }
    } else put(q, p.art, x, y, s, { filter: p.art === 'city' ? 'brightness(1.5)' : 'none' });
    q.globalAlpha = 1;
    if (p.name && !on) names.push(() => say(g[0], g[1] + 16, p.name, p.home ? { s: 14.5, weight: 600, color: p.home === 'yours' ? '#7cb2ff' : '#e6aa92' } : {}));
    if (p.trail && !tab) names.push(() => {
      const r = R(p) * k * (p.art === 'star' ? 0.8 : p.art === 'ringed' ? 0.6 : 0.85), X = x + r + 2, Y = y - r;
      q.fillStyle = 'rgba(4,8,16,0.9)'; q.beginPath(); q.arc(X, Y, 8.5, 0, 7); q.fill(); q.lineWidth = 2.4; q.strokeStyle = p.lost ? '#ff8074' : '#8dffb0';
      for (const l of p.lost ? [[[-4, -4], [4, 4]], [[4, -4], [-4, 4]]] : [[[-4.5, 0], [-1, 4], [5, -4]]]) { path(q, l.map(([a, b]) => [X + a, Y + b])); q.stroke(); }
    });
  }]);
  // The Bloom climbs the near edge.
  for (const [x, y, l, s] of [[4, 53, 6, 3], [12, 54, 4.6, 8], [30, 53, 5.4, 12], [37, 55, 4, 5], [55, 53.5, 4.6, 17], [70, 53, 5, 6], [89, 51.5, 7, 23], [96, 53, 5.6, 9]]) items.push([y, () => growth(q, x, 0, l, 1.57 + (s % 3 - 1) * 0.35, 3.4, s, (a, b) => P(a, y, Math.max(0, b)), BLOOM, 0.8)]);
  const cap = [9, 8.5], cruiser = [91, 32.5];
  items.push([cap[1], () => { const [x, y] = P(...cap, 5), k = size(...cap, 5); put(q, 'meridian', x, y, 11 * k); glow(q, x + 2.2 * k, y, 1.5 * k, '255,140,60', 0.95); names.push(() => say(x + 4.8 * k, y - 1.6 * k, 'Meridian · hurt', { s: 14, weight: 600, color: '#ffb24a', align: 'left' })); }]);
  items.push([cruiser[1], () => { const [x, y] = P(...cruiser, 3), k = size(...cruiser, 3); put(q, 'bombard', x, y, 7 * k); }]);
  if (!tab) items.push([15, () => { const [x, y] = P(50, 15, 4); q.save(); q.setLineDash([4, 3]); q.strokeStyle = '#ff5547'; q.lineWidth = 1.8; path(q, [[x, y - 8], [x + 8, y], [x, y + 8], [x - 8, y]]); q.closePath(); q.stroke(); q.restore(); names.push(() => say(x + 13, y + 4, 'Girder', { s: 14, weight: 600, color: '#ff8074', align: 'left' })); }]);
  items.sort((a, b) => a[0] - b[0]).forEach(([, d]) => d());
  names.forEach((d) => d());
  const [lx, ly] = P(...line[0]); say(lx, ly - 34, 'LINE +18', { s: 14, weight: 600, color: '#e6edf7' });
  const [px, py] = P(2.5, 29.8); say(px, py, 'Pilgrim back in 2', { color: '#7cb2ff', align: 'left' });
  if (tab) return null;
  const v = at('varga'), [vx, vy] = P(v.x, v.y, UP(v)); glow(q, vx + 6, vy, 40, INK, 0.4); put(q, 'you', vx + 14, vy + 8, 62);
  return GO.map((g) => { const p = at(g), [x, y] = P(p.x, p.y); return [x, y + 8]; });
}
