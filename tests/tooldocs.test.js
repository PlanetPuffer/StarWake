// docs/tools.md is the one index of the tools: every one in tests/tools is in it (or, an everyday one, in CLAUDE.md), and
// each word CLAUDE.md offers to look up there finds something.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..'), read = (path) => readFileSync(join(root, path), 'utf8');
const tools = read('docs/tools.md'), claude = read('CLAUDE.md');
/** Parts of tools, not run by themselves. */
const PARTS = ['checkout', 'gamepage', 'hear', 'snarepage', 'soundbalance', 'soundpage', 'tuned'];

test('every tool in tests/tools is described', () => {
  const names = readdirSync(join(root, 'tests/tools')).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));
  const missing = names.filter((n) => !PARTS.includes(n) && !new RegExp(`tests/tools/${n}\\.mjs|npm run (remote -- |film -- )?${n}\\b`).test(tools + claude));
  assert.deepEqual(missing, [], 'add these to docs/tools.md, beside the tools of their subject');
});

test('every subject CLAUDE.md offers finds a tool', () => {
  const words = /with a word like \*([^*]+)\*/.exec(claude)[1].split(/,\s*/);
  assert.ok(words.length > 15);
  assert.deepEqual(words.filter((w) => !tools.toLowerCase().includes(w)), []);
});
