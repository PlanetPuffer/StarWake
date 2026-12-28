// A shield dome's state (sim/domes.js): the strain heavy fire puts on it, its break, its return, and its fall for
// good once its generator (its one source) dies; several sources: domesources.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DOME_BREAK, DOME_CHARGE, DOME_LEAK, LINE_DRAIN, chargeOf, createDome, powerLost, stepDome } from '../src/sim/domes.js';
import { STOP_DOWN, strainStop } from '../src/sim/stops.js';

const DT = 1 / 60;
const dome = (hull = 1) => createDome(new Vector3(), 200, [{ id: 7, from: new Vector3(300, 0, 0) }], hull);
/** Step `d` for `seconds`, `occupied` throughout; the events it gave. */
function hold(d, seconds, occupied = false) {
  const out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const ev = stepDome(d, DT, occupied);
    if (ev) out.push(ev);
  }
  return out;
}

test('a dome stands with no strain, breaking at DOME_BREAK times the sector\'s hull scaling', () => {
  const d = dome();
  assert.deepEqual({ up: d.up, strain: d.strain, lost: d.lost, down: d.down, sources: d.sources.map((x) => x.id) }, { up: true, strain: 0, lost: false, down: 0, sources: [7] });
  assert.equal(d.breakAt, DOME_BREAK);
  assert.equal(dome(1.6).breakAt, DOME_BREAK * 1.6);
});

test('a burst of DOME_BREAK breaks it at once; the same damage spread thin never does', () => {
  const burst = dome();
  assert.equal(strainStop(burst, DOME_BREAK * 0.6), false);
  assert.equal(strainStop(burst, DOME_BREAK * 0.4), true, 'the burst did not break it');
  assert.equal(burst.up, false);
  assert.equal(burst.down, STOP_DOWN);
  assert.equal(strainStop(burst, 1e6), false, 'a broken dome took strain');

  // Twice the total, a steady stream just under what the strain leaks: it holds.
  const steady = dome(), rate = DOME_LEAK * 0.95;
  let broke = false;
  for (let i = 0; i < Math.round((2 * DOME_BREAK) / rate / DT); i++) {
    broke ||= strainStop(steady, rate * DT);
    stepDome(steady, DT, false);
  }
  assert.equal(broke, false, 'a stream under the leak broke it');
  assert.ok(steady.up);
  assert.ok(steady.strain < DOME_BREAK * 0.25, `strain piled up to ${steady.strain}`);

  // Fire half again over the leak breaks it in a few seconds.
  const hard = dome();
  let t = 0;
  while (hard.up && t < 30) {
    strainStop(hard, DOME_LEAK * 2.5 * DT);
    stepDome(hard, DT, false);
    t += DT;
  }
  assert.ok(Math.abs(t - DOME_BREAK / (DOME_LEAK * 1.5)) < 0.1, `broke in ${t.toFixed(2)} s`);
});

test('strain leaks away at DOME_LEAK a second, whatever the sector, to nothing', () => {
  const d = dome(2);
  strainStop(d, d.breakAt / 2);
  hold(d, 1);
  assert.ok(Math.abs(d.strain - (d.breakAt / 2 - DOME_LEAK)) < 1e-6);
  hold(d, d.breakAt / DOME_LEAK);
  assert.equal(d.strain, 0);
});

test('a broken dome charges over its last DOME_CHARGE seconds and comes back after STOP_DOWN, unstrained', () => {
  const d = dome();
  strainStop(d, DOME_BREAK);
  assert.equal(chargeOf(d), 0);
  assert.deepEqual(hold(d, STOP_DOWN - DOME_CHARGE - 0.05), []);
  assert.equal(chargeOf(d), 0, 'charging early');
  hold(d, DOME_CHARGE / 2);
  assert.ok(chargeOf(d) > 0.4 && chargeOf(d) < 0.6, `charge ${chargeOf(d)} halfway`);
  assert.deepEqual(hold(d, DOME_CHARGE / 2 + 0.1), ['back']);
  assert.equal(d.up, true);
  assert.equal(d.strain, 0);
  assert.equal(chargeOf(d), 0, 'a standing dome is not charging');
});

test('a broken dome waits, charged, while one of your side is under it, and comes back once they leave', () => {
  const d = dome();
  strainStop(d, DOME_BREAK);
  assert.deepEqual(hold(d, STOP_DOWN + 5, true), []);
  assert.equal(d.up, false);
  assert.equal(chargeOf(d), 1);
  assert.deepEqual(hold(d, DT, false), ['back']);
});

test("its generator dying drains the line for LINE_DRAIN, then drops it for good, standing or broken", () => {
  for (const broken of [false, true]) {
    const d = dome();
    if (broken) strainStop(d, DOME_BREAK);
    assert.equal(powerLost(d, 7), true);
    assert.equal(d.lost, true);
    assert.equal(d.up, !broken, 'a standing dome stands while its line drains');
    assert.equal(strainStop(d, 1e6), false, 'a draining dome broke');
    assert.deepEqual(hold(d, LINE_DRAIN - 0.05), []);
    assert.equal(d.up, !broken);
    assert.deepEqual(hold(d, 0.1), ['down']);
    assert.equal(d.up, false);
    assert.deepEqual(hold(d, STOP_DOWN + 1), [], 'a lost dome came back');
    assert.equal(chargeOf(d), 0, 'a lost dome charges');
    assert.equal(powerLost(d, 7), false);
    assert.deepEqual(hold(d, 1), [], 'lost twice fell twice');
  }
});
