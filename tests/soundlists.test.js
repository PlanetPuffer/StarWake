// sounds.js keeps its imports and the lists it spreads in alphabetical order, so that two branches adding one each
// seldom change the same line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = readFileSync(new URL('../src/audio/sounds.js', import.meta.url), 'utf8');
for (const [what, pattern] of [['imports, by file', /^import .* from '(.+)';/gm], ['spread lists, by name', /^ {2}\.\.\.(\w+),/gm]]) {
  test(`sounds.js keeps its ${what} in alphabetical order`, () => {
    const found = [...text.matchAll(pattern)].map((m) => m[1]);
    assert.ok(found.length > 20, 'found them');
    assert.deepEqual(found, [...found].sort());
  });
}
