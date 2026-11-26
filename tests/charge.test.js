// The capacitor-charged weapon (the Ironmaw's design, Reusable parts): its banks light one by one as its tell,
// destroyed banks slow the charge, and with none standing it never fires. Tested on its own, with no host.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharge, litCount, stepCharge } from '../src/sim/charge.js';

const SPEC = Object.freeze({ time: 6, lock: 0.8 });
const DT = 0.05;

/** Step a charge for `seconds` with `standing` of 6 banks; the time of each act it returns, and the lit count each second. */
function runCharge(state, seconds, standing = () => 6, cooldown = 5) {
  const acts = [], lit = [];
  for (let i = 1; i <= Math.round(seconds / DT); i++) {
    const t = i * DT;
    const act = stepCharge(state, standing(t), 6, SPEC, cooldown, DT);
    if (act) acts.push([act, Math.round(t * 100) / 100]);
    if (Math.abs(t - Math.floor(t) - 0.5) < 1e-9) lit.push(litCount(state, standing(t))); // at each half second, clear of a bank's moment
  }
  return { acts, lit };
}

test('with every bank standing it waits its first, charges a bank a second, locks, then fires and rests its cooldown', () => {
  const { acts, lit } = runCharge(createCharge(2), 20);
  const near = ([act, t], want, at) => act === want && Math.abs(t - at) <= DT + 1e-9;
  assert.ok(near(acts[0], 'charge', 2) && near(acts[1], 'lock', 8) && near(acts[2], 'fire', 8.8), JSON.stringify(acts.slice(0, 3)));
  assert.deepEqual(lit.slice(1, 10), [0, 0, 1, 2, 3, 4, 5, 6, 0], 'unlit idle, one bank lit a second from 2 s, all six through the lock, none after');
  assert.ok(near(acts[3], 'charge', acts[2][1] + 5), `its cooldown after the shot: ${acts[3]}`);
});

test('with half the banks standing the charge takes twice as long', () => {
  const { acts } = runCharge(createCharge(0), 20, () => 3);
  const charge = acts.find(([a]) => a === 'charge')[1], lock = acts.find(([a]) => a === 'lock')[1];
  assert.ok(Math.abs(lock - charge - 12) < 0.11, `${lock - charge} s`);
});

test('with no bank standing it never starts a charge, and a charge under way stops filling', () => {
  assert.deepEqual(runCharge(createCharge(0), 30, () => 0).acts, [], 'never from idle');
  const state = createCharge(0);
  const { acts } = runCharge(state, 30, (t) => (t < 3 ? 6 : 0));
  assert.deepEqual(acts.map(([a]) => a), ['charge'], 'it started, then never locked');
  assert.ok(state.charge > 0.4 && state.charge < 0.6, `held where it was: ${state.charge}`);
});

test('a bank lost mid-charge takes its light: the rest light as far as the charge reaches, and it still fires', () => {
  const state = createCharge(0);
  runCharge(state, 3.5);
  assert.equal(litCount(state, 6), 3);
  assert.equal(litCount(state, 5), 2, 'the charge already filled stays, over the banks that stand');
  const { acts } = runCharge(state, 10, () => 5);
  assert.ok(acts.some(([a]) => a === 'fire'), 'it still fires');
});

test('every bank lost during the lock: it never fires, falling back to a full charge held unlit', () => {
  const state = createCharge(0);
  const { acts } = runCharge(state, 6.4); // past the lock at 6 s, inside its 0.8 s
  assert.equal(state.mode, 'lock', JSON.stringify(acts));
  const after = runCharge(state, 20, () => 0).acts;
  assert.deepEqual(after, [], 'no shot');
  assert.equal(state.mode, 'charge');
  assert.equal(state.charge, 1);
  assert.equal(litCount(state, 0), 0);
});
