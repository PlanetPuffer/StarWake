// benchHeld's rounds (see benchkit.js), over sims that are no game: how often it times them, what it throws, and that
// a chunk keeps its least. It holds no timing limit, so it runs with the other tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCH_ROUNDS, benchHeld } from './benchkit.js';

/** A sim whose step spins for `ms` milliseconds. */
const spinning = (ms = 0) => ({
  benchPilot: () => ({}),
  step() { for (const until = performance.now() + ms; performance.now() < until;); },
  drainEvents() {},
});

/** benchHeld over one such fight with `holds`: the rounds it judged. */
function judged(holds, make = () => spinning()) {
  let rounds = 0;
  benchHeld([make], (timed) => holds(timed, ++rounds));
  return rounds;
}

test('benchHeld times one round when it holds, and another only while an assertion fails', () => {
  assert.equal(judged(() => {}), 1);
  assert.equal(judged((timed, round) => assert.ok(round === 3)), 3);
});

test('benchHeld throws the assertion that still fails after its last round, and any other error at once', () => {
  let rounds = 0;
  assert.throws(() => judged(() => { rounds++; assert.fail('over'); }), /over/);
  assert.equal(rounds, BENCH_ROUNDS);
  rounds = 0;
  assert.throws(() => judged(() => { rounds++; throw new TypeError('broken'); }), TypeError);
  assert.equal(rounds, 1);
});

test('benchHeld judges each chunk on the least any run of it took, the warm-up spare\'s among them', () => {
  const first = (slow) => {
    let built = 0;
    const seen = [];
    judged(({ ms: [ms] }) => { seen.push(ms); assert.ok(seen.length === 2); }, () => spinning(slow.includes(++built) ? 0.1 : 0));
    return seen;
  };
  // the builds: the warm-up's spare, then a fight a round
  assert.ok(first([2])[0] < 0.1, "a slow first round, as on a loaded machine: the spare's chunks stand");
  const [one, two] = first([1, 2]);
  assert.ok(one >= 0.1 && two < 0.1, `slow until the second round: ${one} then ${two}`);
});
