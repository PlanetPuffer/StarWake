// What `npm run bands` runs, how it shares it out, and what it makes of what comes back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bandFiles, bandSets, readBands } from '../scripts/bands-lib.mjs';

test('the band files are found by name, so a new one is run without being listed', () => {
  const names = ['curve.test.js', 'curvenew-bloom.test.js', 'curvekit.js', 'bloomspace.test.js', 'territorywaves.test.js', 'basebands.test.js', 'matchups.test.js'];
  assert.deepEqual(bandFiles(names), ['tests/bloomspace.test.js', 'tests/curve.test.js', 'tests/curvenew-bloom.test.js', 'tests/territorywaves.test.js']);
});

test('the sets share the time evenly, every file in one', () => {
  const times = { a: 100, b: { flown: 90 }, c: [['', 40], ['x', 30]], d: 60, e: 40, f: 30, g: 10 };
  const sets = bandSets(Object.keys(times), times);
  assert.equal(sets.length, 4);
  assert.deepEqual(sets.flat().sort(), Object.keys(times));
  assert.deepEqual(sets, [['a'], ['b', 'g'], ['c', 'f'], ['d', 'e']]);
  assert.equal(bandSets(['a'], times).length, 1); // none left empty, which would run nothing
});

const SAID = `=== testfiles tests/curve.test.js (exit 1, 61 s) ===
✖ sector 5 is (too) hard (0.4ms)
ℹ tests 3
ℹ pass 1
ℹ fail 2
ℹ cancelled 0

✖ failing tests:

test at tests/curve.test.js:4:1
✖ sector 5 is (too) hard (0.4ms)
  AssertionError [ERR_ASSERTION]: weak: 41% wins, band 50 to 70
      at band (file:///home/runner/work/x/target/tests/curvekit.js:90:3)
      at TestContext.<anonymous> (file:///home/runner/work/x/target/tests/curve.test.js:14:5)
    operator: '=='
  }

test at tests/curve.test.js:20:1
✖ inner (0.08ms)
  'test failed'

=== testfiles tests/bloomspace.test.js (exit 0, 7 s) ===
✔ fine (1ms)
ℹ tests 8
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
=== testfiles tests/territorywaves.test.js (no result) ===
`;

test('each set gives its counts, and each failure its name and its assertion\'s line', () => {
  assert.deepEqual(readBands(SAID), [
    { pass: 1, fail: 2, failed: [
      { name: 'sector 5 is (too) hard', at: 'tests/curvekit.js:90', says: 'AssertionError [ERR_ASSERTION]: weak: 41% wins, band 50 to 70' },
      { name: 'inner', at: 'tests/curve.test.js:20', says: "'test failed'" },
    ] },
    { pass: 8, fail: 0, failed: [] },
    { pass: null, fail: null, failed: [] },
  ]);
});
