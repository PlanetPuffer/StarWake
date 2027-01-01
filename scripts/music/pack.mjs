// A pack of music: the length of its list (four bytes, the smallest first), the list as JSON, the sounds one after the other. Each layer's
// `pieces` say where theirs begin, counted from the list's end, and how long they are: `[from, bytes]`. src/audio/ reads it.
/** `list` with `pieces` as places in `sounds`, and the sounds, as one pack. */
export function pack(list, sounds) {
  const starts = sounds.map((_, n) => sounds.slice(0, n).reduce((s, x) => s + x.length, 0));
  const layers = Object.fromEntries(Object.entries(list.layers).map(([name, l]) => [name, { ...l, pieces: l.pieces.map((n) => [starts[n], sounds[n].length]) }]));
  const head = Buffer.from(JSON.stringify({ ...list, layers })), size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return Buffer.concat([size, head, ...sounds]);
}

const SEAM = 2880; // 60 ms
/** `n` samples of `x` from `a` as a round that has no end: its last moment is crossed into what came before its first, so what rang on rings into it.
 *  Those two may be the same notes a round apart or strangers: as alike as they are, so much softer are they crossed, and the loudness stays. */
export function looped(x, a, n) {
  const y = x.slice(a, a + n), out = y.subarray(n - SEAM), to = x.subarray(a - SEAM, a), by = (p, q) => p.reduce((s, v, i) => s + v * q[i], 0);
  const alike = Math.max(-0.5, by(out, to) / (Math.sqrt(by(out, out) * by(to, to)) || 1));
  for (let i = 0; i < SEAM; i++) { const u = Math.PI / 2 * (i + 1) / SEAM, c = Math.cos(u), s = Math.sin(u); out[i] = (out[i] * c + to[i] * s) / Math.sqrt(1 + 2 * alike * c * s); }
  return y;
}
/** Two ears as one, as loud in each as the two were. */
export function folded([l, r]) {
  const one = l.map((x, i) => (x + r[i]) / 2), power = (x) => x.reduce((s, v) => s + v * v, 0), g = Math.sqrt((power(l) + power(r)) / 2 / power(one)), ear = one.map((x) => x * g);
  return [ear, ear];
}
