// The code that bakes the heavy sounds (src/audio/baked/worker.js) bundled by itself, as the text esbuild puts where the game's code says BAKER
// (src/audio/baked/shelf.js): `build({ ..., define: await baker() })`. Used by build.mjs and by every tool that bundles the game.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

export async function baker() {
  const entry = fileURLToPath(new URL('../src/audio/baked/worker.js', import.meta.url));
  const { outputFiles: [{ text }] } = await build({ entryPoints: [entry], bundle: true, format: 'iife', minify: true, write: false, target: 'es2022', logLevel: 'error' });
  return { BAKER: JSON.stringify(text) };
}
