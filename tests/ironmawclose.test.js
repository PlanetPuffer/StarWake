// "Close in is deadly" in the Ironmaw's middle phase, where the owner set it at 1.7 times (25 December; phases 1 and 3
// keep 2: ironmawfight.test.js). Measured over thirty seeds, as six swing with which rail shot lands. A file of its own,
// so that it runs beside the others.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averaged } from './fightkit.js';

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);

test('phase 2: the strafer circling at 250 loses at least 1.7 times the hull of the one at 450, over seeds 1 to 30', () => {
  const [close, far] = ['close', 'strafer'].map((pilot) => averaged('ironmaw', 2, pilot, undefined, undefined, SEEDS).hull);
  assert.ok(close >= 1.7 * far, `${close.toFixed(0)} against ${far.toFixed(0)}, ${(close / far).toFixed(2)} times`);
});
