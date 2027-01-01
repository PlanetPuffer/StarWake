// The baked sounds for a tool's page that renders the game's own (soundgame.js): such a page has no baker, and would play the plain ones.

/** A shelf with every recipe of a checkout on it, baked in the page itself: `createShelf`, `bake` and `RECIPES` of its src/audio/baked. */
export function fullShelf({ createShelf, bake, RECIPES }) {
  const start = () => {
    const worker = { terminate() {}, postMessage(name) { worker.onmessage({ data: { name, ...bake(name), rapid: Boolean(RECIPES[name].rapid) } }); } };
    return worker;
  };
  const shelf = createShelf({ start, hands: 1, limit: Infinity });
  shelf.want(Object.keys(RECIPES), (ears, sampleRate) => {
    const buffer = new AudioBuffer({ length: ears[0].length, numberOfChannels: ears.length, sampleRate });
    ears.forEach((x, i) => buffer.copyToChannel(x, i));
    return buffer;
  });
  return shelf;
}
