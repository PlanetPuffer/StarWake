// Three insects in flat black, to judge an outline beside: a cockroach from above, a stag beetle from above, a scorpion.
const line = (pts, w) => { // a jointed limb as a ribbon
  const up = [], down = [];
  pts.forEach(([x, y], i) => { const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = w * (1 - (0.6 * i) / pts.length), n = [(-(b[1] - a[1]) / d) * t, ((b[0] - a[0]) / d) * t]; up.push([x + n[0], y + n[1]]); down.unshift([x - n[0], y - n[1]]); });
  return [...up, ...down];
};
const oval = (x, y, a, b, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI) * a, y + Math.sin((i / n) * 2 * Math.PI) * b]);
const both = (list) => list.flatMap((l) => [l, l.map(([x, y]) => [-x, y])]);
export const INSECTS = {
  roach: [oval(0, -0.15, 0.27, 0.6), oval(0, 0.42, 0.2, 0.13), ...both([line([[0.05, 0.5], [0.2, 0.8], [0.6, 1]], 0.02), line([[0.15, 0.3], [0.45, 0.42], [0.6, 0.75]], 0.04), line([[0.2, 0.05], [0.55, 0.05], [0.8, -0.2]], 0.04), line([[0.2, -0.15], [0.6, -0.4], [0.75, -0.95]], 0.045)])],
  stag: [oval(0, -0.4, 0.34, 0.5), oval(0, 0.18, 0.32, 0.16), oval(0, 0.4, 0.26, 0.13), ...both([line([[0.12, 0.45], [0.38, 0.65], [0.3, 0.9], [0.08, 1]], 0.07), line([[0.28, 0.2], [0.55, 0.35], [0.7, 0.6]], 0.04), line([[0.3, 0], [0.65, -0.05], [0.85, -0.3]], 0.04), line([[0.3, -0.3], [0.6, -0.5], [0.7, -0.9]], 0.04)])],
  scorpion: [oval(0, 0.2, 0.2, 0.35), line([[0, -0.1], [0, -0.5], [0.12, -0.8], [0.32, -0.9], [0.42, -0.7]], 0.09), ...both([line([[0.12, 0.45], [0.45, 0.5], [0.5, 0.75]], 0.06), oval(0.46, 0.85, 0.1, 0.16), line([[0.18, 0.3], [0.5, 0.3], [0.75, 0.1]], 0.035), line([[0.18, 0.15], [0.5, 0.05], [0.72, -0.2]], 0.035), line([[0.18, 0], [0.42, -0.2], [0.6, -0.5]], 0.035)])],
};
