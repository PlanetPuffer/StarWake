// A dome powered by several sources (a shield network's relays, a city district's generator and its rooftop relays):
// it stands while any of them does, dims a step per lost one, and falls with the last (the ground sites design, §2/§4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DOME_DOWN, LINE_DRAIN, createDome, liveSources, powerLost, stepDome, strainDome } from '../src/sim/domes.js';

const sources = (...ids) => ids.map((id, k) => ({ id, from: new Vector3(300 + k, 0, 0) }));
const run = (dome, seconds, occupied = false) => {
  const changes = [];
  for (let t = 0; t < seconds; t += 0.05) {
    const c = stepDome(dome, 0.05, occupied);
    if (c) changes.push(c);
  }
  return changes;
};

test('a dome carries a list of sources, each with where its line starts, all standing at first', () => {
  const d = createDome(new Vector3(), 150, sources(4, 5, 6));
  assert.deepEqual(d.sources.map((s) => [s.id, s.lost]), [[4, false], [5, false], [6, false]]);
  assert.deepEqual(liveSources(d), [4, 5, 6]);
});

test('a dome stands while any source does: each lost one drains its own line, and it falls only with the last', () => {
  const d = createDome(new Vector3(), 150, sources(4, 5, 6));
  assert.equal(powerLost(d, 5), false);
  assert.deepEqual(liveSources(d), [4, 6]);
  assert.equal(d.sources[1].fall, LINE_DRAIN);
  assert.deepEqual(run(d, 2), []);
  assert.ok(d.up && !d.lost, 'it fell with one of three sources');
  assert.equal(d.sources[1].fall, 0, "the lost source's line did not drain");
  powerLost(d, 4);
  assert.equal(powerLost(d, 6), true, 'the last one lost is not said to be');
  assert.ok(d.lost && d.up, 'the last one lost dropped it before its line drained');
  assert.deepEqual(run(d, LINE_DRAIN + 0.1), ['down']);
  assert.equal(d.up, false);
});

test('a source lost twice, or one the dome never had, changes nothing', () => {
  const d = createDome(new Vector3(), 150, sources(4, 5));
  powerLost(d, 4);
  run(d, 1);
  powerLost(d, 4);
  assert.equal(d.sources[0].fall, 0);
  assert.equal(powerLost(d, 99), false);
  assert.deepEqual(liveSources(d), [5]);
});

test('a broken dome comes back while any source stands, and never once the last has gone', () => {
  const d = createDome(new Vector3(), 150, sources(4, 5));
  assert.ok(strainDome(d, 1e6));
  powerLost(d, 4);
  assert.deepEqual(run(d, DOME_DOWN + 0.2), ['back'], 'one source left did not bring it back');
  assert.ok(strainDome(d, 1e6));
  powerLost(d, 5);
  assert.deepEqual(run(d, DOME_DOWN + 1), ['down']);
  assert.ok(!d.up && d.lost);
});

// ---- the HUD over several sources (found by review) ----

test('a running scan leaves a relay to its own marker, as it does an objective', async () => {
  const { scanMark } = await import('../src/ui/hud.js');
  assert.equal(scanMark({ alive: true, grounded: true, relay: true }), null);
});

test('the first-hit hint names the generator and the relays apart: a city network\'s generator is no relay', async () => {
  const { SHIELDED_TEXT, shieldedText } = await import('../src/ui/hud.js');
  assert.equal(shieldedText({ generator: true, relays: 0 }), SHIELDED_TEXT);
  assert.equal(shieldedText({ generator: false, relays: 3 }), 'SHIELDED · DESTROY ITS 3 RELAYS\nOR BREAK IT WITH HEAVY FIRE');
  assert.equal(shieldedText({ generator: false, relays: 1 }), 'SHIELDED · DESTROY ITS RELAY\nOR BREAK IT WITH HEAVY FIRE');
  assert.equal(shieldedText({ generator: true, relays: 2 }), 'SHIELDED · DESTROY ITS GENERATOR AND 2 RELAYS\nOR BREAK IT WITH HEAVY FIRE');
});

test('a relay is marked only while its dome stands over a target still standing', async () => {
  const { relayGuarding } = await import('../src/ui/hud.js');
  const d = createDome(new Vector3(), 150, sources(4, 5));
  d.targets = [9];
  const target = { id: 9, alive: true }, relay = { id: 4, alive: true, relay: true };
  const sim = { domes: [d], enemies: [target, relay] };
  assert.equal(relayGuarding(sim, relay), true);
  target.alive = false;
  assert.equal(relayGuarding(sim, relay), false, 'its target is down');
  target.alive = true;
  powerLost(d, 5);
  powerLost(d, 4);
  assert.equal(relayGuarding(sim, relay), false, 'its dome is lost');
  assert.equal(relayGuarding(sim, { id: 77, alive: true, relay: true }), false, 'a relay of no dome');
});

test('the HUD holds a marker for every required target a city can have, and its relays', async () => {
  const { TARGET_MARKERS } = await import('../src/ui/hud.js');
  const { MAX_DISTRICTS } = await import('../src/gen/districts.js');
  const { MAX_RELAYS } = await import('../src/gen/sites.js');
  assert.ok(TARGET_MARKERS >= 2 * MAX_DISTRICTS + MAX_RELAYS, `${TARGET_MARKERS} markers`);
});
