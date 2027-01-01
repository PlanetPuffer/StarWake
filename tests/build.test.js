import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'starwake.html');

test('build produces the page, and beside it the music and nothing old', () => {
  const music = join(root, 'dist', 'music'), old = join(music, 'gone.00000000.pack');
  if (existsSync(music)) writeFileSync(old, '');
  execFileSync(process.execPath, [join(root, 'build.mjs')], { cwd: root, stdio: 'pipe' });
  assert.ok(existsSync(out), 'dist/starwake.html missing');
  assert.deepEqual(readdirSync(music).sort(), readdirSync(join(root, 'music')).sort());
  const html = readFileSync(out, 'utf8');
  assert.ok(html.includes('"three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"'));
  assert.ok(html.includes('"three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"'));
  assert.equal(html.match(/<script type="module">/g)?.length, 1);
  assert.ok(!html.includes('<script src='), 'no external script tags allowed');
  assert.ok(!/from\s*["']\.\//.test(html), 'relative imports must be bundled');
  assert.ok(!html.includes('/*BUNDLE*/'), 'bundle placeholder not replaced');
  assert.ok(!/<!doctype|<html|<head>|<body/i.test(html), 'artifact pages carry no skeleton tags');
  assert.ok(html.includes('<title>Starwake</title>'));
});
