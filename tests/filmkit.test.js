// The film kit (scripts/film) and the design round's layout (scripts/studio/round.mjs), without a browser: every scene
// file loads and calls only what it imports or has of its own, and a round's sheet keeps to its shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load, parse } from '../scripts/film/film.mjs';
import { laidOut, layout, sceneAt } from '../scripts/studio/round.mjs';

const scenes = fileURLToPath(new URL('../scripts/film/scenes', import.meta.url)), OPTS = { guns: 'popup,flakbattery', near: true };
const BUILTIN = new Set(['if', 'for', 'while', 'switch', 'return', 'function', 'catch', 'Math', 'Array', 'Object', 'Boolean', 'Number', 'Error', 'KeyboardEvent', 'Map', 'Set', 'set', 'fly', 'eye', 'at', 'seat']);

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

test('a finished model\'s sheet: its own rows of pictures, side by side and one under another; its scene moves from key to key', () => {
  const shot = { label: 'x', model: 'm', state: { boost: 1 }, eye: [0, 5, 9] };
  const { cells, height } = laidOut({ rows: [{ height: 300, shots: [shot] }, { title: 'Two', height: 200, shots: [shot, { ...shot, things: [{ model: 'a', at: [1, 0, 0] }, { model: 'b', at: [2, 0, 0], state: { boost: 0 } }] }] }] });
  assert.equal(cells.length, 3);
  assert.ok(cells[1].y >= 300 && cells[2].x >= cells[1].x + cells[1].w && cells[2].x + cells[2].w <= 1400 && height >= cells[2].y + 200);
  assert.deepEqual(cells[2].shot.things.map((t) => [t.name, t.state.boost]), [['a', 1], ['b', 0]]);
  const scene = { model: 'm', seconds: 4, eye: [[0, 0, 10], [4, 0, 10]], keys: [[1, { boost: 0 }], [3, { boost: 1, brake: 1 }]] };
  assert.equal(sceneAt(scene, 0).things[0].state.boost, 0);
  const mid = sceneAt(scene, 2);
  assert.deepEqual([mid.things[0].state.boost, mid.things[0].state.brake, mid.eye[0]], [0.5, 0.5, 2]);
  assert.equal(sceneAt(scene, 3.9).things[0].state.boost, 1);
  // A list among its state stays as the last key has it; its look may move too; what a model carries rides in it; a blast goes off in one frame only.
  const models = [{ name: 'm', load: ({ boost }) => [{ model: 'rider', at: [boost, 0, 0] }] }];
  const lost = { model: 'm', seconds: 4, eye: [[0, 0, 10], [4, 0, 10]], look: [[0, 0, 0], [0, 2, 0]], blasts: [[1.3, [0, 1, 0], 3]], keys: [[0, { boost: 0 }], [2, { boost: 1, gone: ['arm'] }], [4, { boost: 1, gone: ['arm', 'leg'] }]] };
  const [host, rider] = sceneAt(lost, 1, models).things;
  assert.deepEqual([host.state.gone, rider.name, rider.on, rider.at[0]], [undefined, 'rider', 0, 0.5]);
  assert.deepEqual([sceneAt(lost, 3, models).things[0].state.gone, sceneAt(lost, 2, models).look], [['arm'], [0, 1, 0]]);
  const going = Array.from({ length: 120 }, (_, i) => sceneAt(lost, i / 30, models)).filter((f) => f.blasts.length);
  assert.deepEqual(going.map((f) => f.blasts), [[{ at: [0, 1, 0], size: 3 }]]);
});

test('a thing in a scene flies its path, turning as it goes, and is there from its first second to its last', () => {
  const scene = { things: [{ model: 'ship', at: [9, 0, 0] }, { model: 'shot', path: [[1, [0, 0, 0], { yaw: 1 }], [2, [4, 0, 0], { yaw: 3 }]] }], seconds: 3, eye: [[0, 0, 9], [0, 0, 9]], keys: [[0, {}], [3, {}]] };
  assert.deepEqual([0.9, 1, 2, 2.1].map((t) => sceneAt(scene, t).things.length), [1, 2, 2, 1]);
  const [still, shot] = sceneAt(scene, 1.5).things;
  assert.deepEqual([still.at, shot.at, shot.yaw], [[9, 0, 0], [2, 0, 0], 2]);
});
