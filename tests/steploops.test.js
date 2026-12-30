// No code of an attack on your base is compiled and thrown out over and over (tools/stepcost.mjs --loops says how that comes about, and what cures it). On 29 December 2026 one such
// place, thrown out 2,700 times a fight, and a second in space took a sixth of these fights, which are over a quarter of the whole suite; nothing else tells of it, for the fight comes out the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const MOST = 100; // times one place is thrown out in two whole fights: a fight as it should be has some ten, a loop many hundreds
const tool = join(import.meta.dirname, 'tools/stepcost.mjs');

for (const [what, args] of [['a siege of it', ['--size', 'siege']], ['one in space, with a satellite', ['--kind', 'space', '--sat', '4']]]) {
  test(`${what}: no code is compiled and thrown out over and over`, () => {
    const told = execFileSync(process.execPath, [tool, '--loops', '--whole', '1', '--top', '30', ...args], { encoding: 'utf8' });
    const places = [...told.matchAll(/^ *(\d+) {2}(.*)$/gm)].map(([, n, where]) => ({ n: Number(n), where }));
    assert.ok(places.length > 5, told); // (V8 always throws out some)
    // Leaving a loop's own code as the loop ends is none: the code is kept.
    assert.deepEqual(places.filter(({ n, where }) => n > MOST && !where.includes("exit from OSR'd")), []);
  });
}
