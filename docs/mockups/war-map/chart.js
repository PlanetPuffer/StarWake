// A. The war chart: the front seen from above. Territory in each side's wash, the front with its teeth toward the enemy,
// places as small worlds on lanes, your trail through them. Also C's corner chart (`small`).
import { BLOOM, CYAN, GO, H, INK, LANES, LINE, PENDING, PLACES, THEIRS, TRAIL, W, WAS, YOURS, at, bloomEdge, canvas, cloud, drift, fbm, field, front, glow, growth, mix, noise, openEdge, path, put, rng, smooth, stars, wreckage } from './kit.js';

const rgb = (s) => s.split(',').map(Number), Y = rgb(YOURS), T = rgb(THEIRS), B = rgb(BLOOM);

/** Who holds each point, as a colour: each ground deepest at its edges, open space none, the Bloom's over it. */
export function wash(x, y, strong = 1) {
  const d = x - front(y), mine = d < 0, near = Math.exp(-Math.abs(d) / 3.2), home = mine ? smooth(26, 0, x) : smooth(78, 100, x);
  const open = smooth(-2.5, 3.5, y - openEdge(x)), bloom = smooth(-1.4, 1.6, y - bloomEdge(x) + 1.5 * (noise(x * 0.9, y * 0.9) - 0.5));
  const rim = Math.exp(-Math.abs(y - bloomEdge(x)) / 1.4);
  const deep = smooth(0, 9, y - bloomEdge(x));
  const c = mine ? Y : T, a = strong * open * (0.12 + 0.34 * near + 0.16 * home) * (0.8 + 0.4 * fbm(x * 0.12, y * 0.12, 4)), b = strong * bloom * (0.07 + 0.3 * rim + 0.2 * smooth(0.5, 0.72, fbm(x * 0.3, y * 0.42, 5)) * (0.4 + deep));
  const all = Math.min(1, a * (1 - bloom) + b);
  const t = all ? b / (a * (1 - bloom) + b) : 0;
  return [mix(c[0], B[0], t), mix(c[1], B[1], t), mix(c[2], B[2], t), all];
}

const frontPoints = (line, y0 = null) => { const out = []; for (let y = 0; y <= H; y += 0.4) { const x = front(y, line); if (y > (y0 ?? openEdge(x) - 1.5) && y < bloomEdge(x) + 0.6) out.push([x, y]); } return out; };

export function chart(parent, w, h, { tab = false, small = false } = {}) {
  const q = canvas(parent, w, h), k = w / W, P = ([x, y]) => [x * k, y * k], big = small ? 0 : 1;
  q.fillStyle = small ? 'rgba(4,8,16,0.94)' : '#050a14';
  q.fillRect(0, 0, w, h);
  if (big) {
    stars(q, w, h, 420, 3, 0.55);
    // The front's own two kinds of space lie along it: nebula and wreck field.
    cloud(q, 53 * k, 33 * k, 23 * k, [34, 26, 84], [126, 96, 214], 11, 0.5, 0.8);
    cloud(q, 83 * k, 6 * k, 20 * k, [22, 30, 60], [90, 110, 160], 21, 0.3, 0.6);
  }
  field(q, 0, 0, w, h, (u, v) => wash(u * W, v * H, small ? 1.3 : 1), small ? 160 : 480);
  if (big) {
    // Chart paper: a faint grid, crossed where its lines meet.
    q.strokeStyle = 'rgba(159,226,255,0.055)'; q.lineWidth = 1;
    for (let x = 10; x < W; x += 10) { path(q, [[x * k, 0], [x * k, h]]); q.stroke(); }
    for (let y = 8; y < H; y += 10) { path(q, [[0, y * k], [w, y * k]]); q.stroke(); }
    q.strokeStyle = 'rgba(159,226,255,0.22)';
    for (let x = 10; x < W; x += 10) for (let y = 8; y < H; y += 10) { path(q, [[x * k - 3, y * k], [x * k + 3, y * k]]); q.stroke(); path(q, [[x * k, y * k - 3], [x * k, y * k + 3]]); q.stroke(); }
    for (const [x, l, s] of [[3, 9, 3], [11, 7, 8], [28, 10, 12], [38, 8, 5], [53, 9, 17], [68, 8, 6], [86, 12, 23], [95, 10, 9]]) growth(q, x, H + 1.5, l, -1.57 + (s % 2 ? 0.75 : -0.75), 0.42 * k, s, (x2, y2) => [x2 * k, y2 * k], BLOOM, 0.34);
  }
  // Lanes, then the way you came, and the ways on.
  const reach = (p) => ({ star: 0.26, ringed: 0.3, belt: 0.36, wrecks: 0.42, nebula: 0.42 }[p.art] ?? 0.5) * p.s + 0.7;
  const ends = (a, b) => { const A = at(a), C = at(b), d = Math.hypot(C.x - A.x, C.y - A.y), ra = reach(A) / d, rb = reach(C) / d; return [P([mix(A.x, C.x, ra), mix(A.y, C.y, ra)]), P([mix(C.x, A.x, rb), mix(C.y, A.y, rb)])]; };
  if (big) { q.strokeStyle = 'rgba(159,226,255,0.24)'; q.lineWidth = 1.2; for (const [a, b] of LANES) { path(q, ends(a, b)); q.stroke(); } }
  if (!tab) {
    q.lineCap = 'round';
    q.strokeStyle = `rgba(${INK},0.9)`; q.lineWidth = small ? 1.5 : 2.6;
    for (let i = 1; i < TRAIL.length; i++) { path(q, small ? [P([at(TRAIL[i - 1]).x, at(TRAIL[i - 1]).y]), P([at(TRAIL[i]).x, at(TRAIL[i]).y])] : ends(TRAIL[i - 1], TRAIL[i])); q.stroke(); }
    q.strokeStyle = `rgba(${CYAN},0.95)`; q.lineWidth = small ? 1.2 : 2.4; q.setLineDash(small ? [3, 3] : [2, 8]);
    for (const g of GO) { path(q, ends('varga', g)); q.stroke(); }
    q.setLineDash([]);
  }
  // The front: where it stood, where this run would put it, and where it stands, its teeth toward the enemy.
  if (big) {
    q.setLineDash([2, 5]); q.strokeStyle = `rgba(${INK},0.38)`; q.lineWidth = 1.4; path(q, frontPoints(WAS).map(P)); q.stroke();
    if (!tab) { q.setLineDash([7, 5]); q.strokeStyle = `rgba(${CYAN},0.8)`; q.lineWidth = 1.6; path(q, frontPoints(LINE + PENDING * 1.6).map(P)); q.stroke(); }
    q.setLineDash([]);
  }
  const line = frontPoints(LINE).map(P);
  q.save();
  q.shadowColor = `rgba(${INK},0.8)`; q.shadowBlur = small ? 4 : 10;
  q.strokeStyle = `rgb(${INK})`; q.lineWidth = small ? 1.8 : 3; q.lineJoin = 'round'; path(q, line); q.stroke();
  q.restore();
  if (big) {
    q.fillStyle = `rgb(${INK})`;
    for (let i = 5; i < line.length - 4; i += 9) {
      const [x, y] = line[i], [x0, y0] = line[i - 1], [x1, y1] = line[i + 1], d = Math.hypot(x1 - x0, y1 - y0), tx = (x1 - x0) / d, ty = (y1 - y0) / d;
      path(q, [[x - tx * 5, y - ty * 5], [x + ty * 8, y - tx * 8], [x + tx * 5, y + ty * 5]]); q.fill();
    }
  }
  if (small) {
    for (const p of PLACES) { if (p.go || p.bloom) continue; q.fillStyle = `rgba(${INK},${p.home ? 0.9 : 0.45})`; q.beginPath(); q.arc(p.x * k, p.y * k, p.home ? 3 : 1.6, 0, 7); q.fill(); }
    GO.forEach((g, i) => { const p = at(g); q.fillStyle = '#9fe2ff'; q.fillRect(p.x * k - 8, p.y * k - 9, 16, 18); q.fillStyle = '#04060c'; q.font = '600 14px "IBM Plex Mono"'; q.textAlign = 'center'; q.fillText(i + 1, p.x * k, p.y * k + 5); });
    const v = at('varga'); put(q, 'you', v.x * k, v.y * k, 26);
    return null;
  }
  // The places themselves.
  const say = (x, y, t, { size = 12.5, color = 'rgba(230,237,247,0.72)', align = 'center', weight = 500, face = '"IBM Plex Mono"' } = {}) => {
    q.font = `${weight} ${size}px ${face}`; q.textAlign = align; q.lineWidth = 4; q.lineJoin = 'round'; q.strokeStyle = 'rgba(4,8,16,0.85)'; q.strokeText(t, x, y); q.fillStyle = color; q.fillText(t, x, y);
  };
  for (const p of PLACES) {
    const [x, y] = P([p.x, p.y]), s = p.s * k, on = p.go && !tab, size = on ? s * (p.art === 'ice' ? 1.05 : 1) : s;
    q.globalAlpha = on || p.home || tab ? 1 : 0.72;
    if (on) glow(q, x, y, size * 0.8, CYAN, 0.32);
    if (p.art === 'belt') drift(q, x, y, s * 0.55, 26, p.x * 7, undefined, 1.1);
    else if (p.art === 'wrecks') { wreckage(q, x, y, size * 0.5, 4, 1); if (on) put(q, 'dreadnought', x + 2, y - 2, size * 1.02); }
    else if (p.art === 'nebula') {
      cloud(q, x, y, size * 0.85, [60, 34, 130], [206, 150, 255], 7, 0.95);
      if (on) {
        put(q, 'vigil', x - size * 0.36, y + 2, size * 0.62); put(q, 'bastion', x + size * 0.36, y - 3, size * 0.62);
        for (const [a, b, c, d, col] of [[-0.14, -0.02, 0.18, -0.06, '140,225,255'], [-0.12, 0.05, 0.2, 0.03, '140,225,255'], [0.2, -0.13, -0.16, -0.1, '255,170,90']]) { q.strokeStyle = `rgba(${col},0.95)`; q.lineWidth = 1.6; path(q, [[x + a * size, y + b * size], [x + c * size, y + d * size]]); q.stroke(); }
        glow(q, x + 0.24 * size, y - 0.02 * size, 0.16 * size, '255,190,110', 0.95);
      }
    } else put(q, p.art, x, y, p.art === 'hiveark' ? s * 1.1 : p.art === 'star' ? s : size, { filter: p.art === 'city' ? 'brightness(1.5)' : 'none' });
    if (p.name && !on) say(x, y + Math.max(13, (p.art === 'star' ? 0.32 : p.art === 'ringed' ? 0.34 : 0.5) * size) + 13, p.name, p.home ? { size: 15, weight: 600, color: p.home === 'yours' ? '#7cb2ff' : '#d89880' } : {});
  }
  q.globalAlpha = 1;
  // Your capital at home, hurt; the rival's cruiser out; pilots; sectors flown.
  const word = (x, y, a, b, c1, c2, align = 'left') => { say(x, y, a, { size: 14, weight: 600, color: c1, align }); if (b) say(x, y + 15, b, { size: 12.5, color: c2, align }); };
  put(q, 'meridian', 9.5 * k, 9.6 * k, 9.6 * k);
  glow(q, 11.4 * k, 9.4 * k, 1.4 * k, '255,140,60', 0.95);
  word(9.5 * k, 14.1 * k, 'Meridian · hurt', '', '#ffb24a', '', 'center');
  put(q, 'bombard', 91 * k, 31.3 * k, 6.5 * k, {});
  const mark = (x, y, name, note) => { q.save(); q.setLineDash([4, 3]); q.strokeStyle = '#ff5547'; q.lineWidth = 1.8; path(q, [[x, y - 8], [x + 8, y], [x, y + 8], [x - 8, y]]); q.closePath(); q.stroke(); q.restore(); word(x + 13, y + 4, name, note, '#ff8074', 'rgba(255,128,116,0.8)'); };
  if (!tab) mark(49.2 * k, 13.2 * k, 'Girder', '');
  const out = (x, y, t) => { q.strokeStyle = '#7cb2ff'; q.lineWidth = 2; path(q, [[x - 6, y + 3], [x, y - 4], [x + 6, y + 3]]); q.stroke(); say(x + 11, y + 4, t, { color: '#7cb2ff', align: 'left', size: 12.5 }); };
  out(3 * k, 29.4 * k, 'Pilgrim back in 2');
  if (!tab) TRAIL.forEach((id) => {
    const p = at(id), [x, y] = P([p.x, p.y]), r = 0.36 * (p.art === 'star' || p.art === 'ringed' ? p.s * 0.7 : p.s) * k, X = x + r + 3, Y = y - r - 2;
    q.fillStyle = 'rgba(4,8,16,0.9)'; q.beginPath(); q.arc(X, Y, 8.5, 0, 7); q.fill();
    q.lineWidth = 2.4; q.strokeStyle = p.lost ? '#ff8074' : '#8dffb0';
    if (p.lost) { path(q, [[X - 4, Y - 4], [X + 4, Y + 4]]); q.stroke(); path(q, [[X + 4, Y - 4], [X - 4, Y + 4]]); q.stroke(); } else { path(q, [[X - 4.5, Y], [X - 1, Y + 4], [X + 5, Y - 4]]); q.stroke(); }
  });
  say(17 * k, 25.6 * k, 'COMPACT', { size: 19, weight: 600, color: 'rgba(124,178,255,0.6)', face: '"Chakra Petch"' });
  say(92 * k, 9.4 * k, 'HEGEMONY', { size: 19, weight: 600, color: 'rgba(216,152,128,0.75)', face: '"Chakra Petch"' });
  say(62 * k, 54 * k, 'THE BLOOM', { size: 16, weight: 600, color: 'rgba(0,208,176,0.85)', face: '"Chakra Petch"' });
  say(24 * k, 4.4 * k, 'OPEN SPACE', { size: 14, weight: 600, color: 'rgba(230,237,247,0.4)', face: '"Chakra Petch"' });
  const top = line[0]; say(top[0] + 2, top[1] - 8, 'LINE +18', { size: 14, weight: 600, color: '#e6edf7' });
  if (tab) return null;
  const v = at('varga'); glow(q, (v.x + 1.6) * k, (v.y + 0.8) * k, 44, INK, 0.4); put(q, 'you', (v.x + 1.8) * k, (v.y + 0.9) * k, 66);
  return GO.map((g) => { const p = at(g); return [p.x * k, (p.y + { corrow: 4.6, dremmon: 4.4, ilith: 5.3 }[g]) * k]; });
}
