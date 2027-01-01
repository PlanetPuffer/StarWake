// A pack of recorded music (made by scripts/music/make.mjs, its shape in scripts/music/pack.mjs): fetched whole, unpacked piece by piece.

/** The pack in `bytes` (an ArrayBuffer): `{ bar, spare, piece, layers }`, each layer's `pieces` the packed bytes of its own. Throws where it is no whole pack. */
export function readPack(bytes) {
  const size = new DataView(bytes).getUint32(0, true), from = 4 + size, list = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size)));
  const layers = Object.fromEntries(Object.entries(list.layers).map(([name, layer]) => [name, { ...layer, pieces: layer.pieces.map(([at, long]) => {
    if (!(long > 0) || from + at + long > bytes.byteLength) throw new RangeError(`the pack ends in its layer ${name}`);
    return bytes.slice(from + at, from + at + long);
  }) }]));
  return { ...list, layers };
}

/** Packed `bytes` as an AudioBuffer at `rate`, unpacked off the frame; a context made for `rate` keeps it at that, where the game's own would double it. */
export const unpackSound = (bytes, rate) => new OfflineAudioContext(2, 1, rate).decodeAudioData(bytes.slice(0));
