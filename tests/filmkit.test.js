// The film kit (scripts/film) and the design round's layout (scripts/studio/round.mjs), without a browser: every scene
// file loads and calls only what it imports or has of its own, and a round's sheet keeps to its shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load, parse } from '../scripts/film/film.mjs';
import { layout } from '../scripts/studio/round.mjs';

const scenes = fileURLToPath(new URL('../scripts/film/scenes', import.meta.url)), OPTS = { guns: 'popup,flakbattery', near: true };
const BUILTIN = new Set(['if', 'for', 'while', 'switch', 'return', 'function', 'catch', 'Math', 'Array', 'Object', 'Boolean', 'Number', 'Error', 'set', 'fly', 'eye', 'at']);

for (const file of readdirSync(scenes).filter((f) => f.endsWith('.mjs'))) {
  test(`${file} loads, its scenes are whole, and it names only what it has`, async () => {
    const { scenes: all } = await load(file.slice(0, -4), OPTS); // (a helper the kit has not fails the import)
    for (const [id, s] of Object.entries(all)) {
      assert.ok(s.seconds > 0 && typeof s.set === 'function', `${id} needs seconds and set`);
      assert.ok(s.seat || (typeof s.eye === 'function' && typeof s.at === 'function'), `${id} needs eye and at, or seat`);
    }
    // What is called bare in it is imported, declared here, a parameter or the language's own.
    const source = readFileSync(`${scenes}/${file}`, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'|`[^`]*`/g, "''");
    const known = new Set([...BUILTIN, ...[...source.matchAll(/import\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((n) => n.trim())),
      ...[...source.matchAll(/(?:function|const|let)\s+(\w+)|\b(\w+)\s*=\s*(?:\([^()]*\)|\w+)\s*=>/g)].map((m) => m[1] ?? m[2])]);
    for (const [, list] of source.matchAll(/\(([^()]*)\)\s*=>/g)) for (const [name] of list.matchAll(/[A-Za-z_]\w*/g)) known.add(name);
    for (const [, name] of source.matchAll(/(?<![.\w])([A-Za-z_]\w*)\s*\(/g)) assert.ok(known.has(name), `${file} calls ${name}, which it does not have`);
  });
}

test('the options after the names', () => {
  assert.deepEqual(parse(['basefight', 'out', '--stills', '--only', 'a,b', '--near']), { names: ['basefight', 'out'], opts: { stills: true, only: 'a,b', near: true } });
});

test("a round's sheet is no taller than twice its width, with a picture for each pose, row and seat", () => {
  const MODELS = [], sizes = {}, choices = [1, 2, 3].map((n) => ({ title: `${n}`, models: ['Hegemony', 'Compact'].map((label) => {
    const model = `${n} ${label}`;
    MODELS.push({ name: model });
    sizes[model] = { x: 30, y: 20, z: 80, grounded: true };
    return { model, label };
  }) }));
  const ROUND = { choices, poses: [{ label: 'Flying', up: 50 }, { label: 'Landed' }] };
  const { cells, height } = layout({ ROUND, MODELS }, sizes, 0);
  assert.ok(height <= 2800, `${height}`);
  assert.equal(cells.length, 6 * 2 + 2 + 6);
  assert.ok(cells.every((c) => c.y + c.h <= height && c.x + c.w <= 1400 && c.shot.things.length));
});
