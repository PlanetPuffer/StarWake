// What the tools that render the game's sounds in headless Chrome share (soundcheck.mjs, soundlibrary.mjs).
import { build } from 'esbuild';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** `contents`, a module written beside the tools, as one script for a page. */
export async function pageScript(contents) {
  const { outputFiles } = await build({ stdin: { contents, resolveDir: join(root, 'tests', 'tools') }, bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error', nodePaths: [join(root, 'node_modules')] });
  return outputFiles[0].text;
}

/** A page of `browser` whose errors and requests are added to `problems`. */
export async function watched(browser, problems) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) problems.push(`request: ${r.url()}`); });
  return page;
}
