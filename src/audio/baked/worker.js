// Bakes each recipe it is sent the name of and sends its samples back, handed over and not copied. Bundled by itself and carried
// in the page as text (scripts/baker.mjs), since the game is one file; started by shelf.js.
import { bake } from './bake.js';
import { RECIPES } from './recipes.js';

globalThis.onmessage = ({ data: name }) => {
  try {
    const { takes, tail } = bake(name);
    globalThis.postMessage({ name, takes, tail, rapid: Boolean(RECIPES[name].rapid) }, [...takes, ...tail].map((x) => x.buffer));
  } catch (e) {
    globalThis.postMessage({ name, fault: String(e) });
  }
};
