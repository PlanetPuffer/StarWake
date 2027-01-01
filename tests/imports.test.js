import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// A cycle among the source modules works only while nothing in it reads a binding at load time; the first module-
// level use of one throws, and which one depends on where the import graph is entered. So there are none.
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.js') ? [join(dir, e.name)] : []));
}

function importsOf(file) {
  const text = readFileSync(file, 'utf8');
  return [...text.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+'(\.[^']+)'/gm)].map((m) => resolve(dirname(file), m[1]));
}

test('the source modules import one another without a cycle', () => {
  const graph = new Map(sources(SRC).map((f) => [f, importsOf(f)]));
  const state = new Map();
  const cycles = [];
  const visit = (file, path) => {
    state.set(file, 'open');
    for (const next of graph.get(file) ?? []) {
      if (state.get(next) === 'open') cycles.push([...path.slice(path.indexOf(next)), next].map((f) => f.slice(SRC.length + 1)).join(' → '));
      else if (!state.has(next)) visit(next, [...path, next]);
    }
    state.set(file, 'done');
  };
  for (const file of graph.keys()) if (!state.has(file)) visit(file, [file]);
  assert.deepEqual(cycles, []);
});

// A name taken out of a module breaks whatever still asks for it, at load. A slow test's file is only loaded in the full suite, so it is asked here of
// every test, tool and script at once, by bundling them and keeping nothing.
test('every test, tool and script finds the files and names it imports', async () => {
  const root = dirname(SRC), scripts = (dir) => readdirSync(join(root, dir), { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && /\.m?js$/.test(e.name)).map((e) => join(e.parentPath, e.name));
  const { errors } = await build({
    stdin: { contents: [...scripts('tests'), ...scripts('scripts'), join(SRC, 'main.js')].map((f) => `import ${JSON.stringify(f)};`).join('\n'), resolveDir: root },
    write: false, bundle: true,
    format: 'esm', platform: 'node', target: 'esnext', packages: 'external', loader: { '.html': 'text' }, logLevel: 'silent',
  }).catch((e) => e);
  assert.deepEqual(errors.map((e) => `${e.location?.file}:${e.location?.line} ${e.text}`), []);
});

test('no source module reads Node’s `process`: the game runs in a browser, which has none, and a test in Node would not see it', () => {
  const found = sources(SRC).filter((f) => /(?<![.\w])process\.\w/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(found.map((f) => f.slice(SRC.length + 1)), []);
});
