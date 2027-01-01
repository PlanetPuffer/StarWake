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
