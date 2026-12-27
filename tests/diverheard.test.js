// What the ears are told of an ocean's diving warship (src/audio/diverear.js): every moment of its fight has its sound, its warnings as long as they are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { createDiverEar } from '../src/audio/diverear.js';
import { createHearing } from '../src/audio/hearing.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { ATTACKS } from '../src/sim/diverattacks.js';
import { ROUND } from '../src/sim/diverfight.js';
import { beside, emptySea, strike } from './diverkit.js';
import { DT, controls } from './simkit.js';

/** `seconds` of `sim`, you held at `at()`; what is heard, `[time, name, ...arguments]` each, and the events. */
function heard(sim, seconds, at, each = null) {
  const list = [], events = [], camera = new PerspectiveCamera(), { player } = sim;
  const audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], name); list.push([sim.time, name, ...args]); } }), ear = createDiverEar(audio, createHearing(camera));
  for (let t = 0; t < seconds; t += DT) {
    each?.(t);
    player.flight.position.copy(at());
    player.flight.velocity.set(0, 0, 0);
    player.dmg.hull = player.dmg.hullMax;
    sim.step(DT, controls(sim));
    camera.position.copy(player.flight.position);
    for (const e of sim.drainEvents()) if (e.type === 'diver') { events.push(e); ear.told(e); }
    ear.listen(sim);
  }
  return { list, events, named: (name) => list.filter(([, n]) => n === name), count: (what, gun) => events.filter((e) => e.what === what && (!gun || e.gun === gun)).length };
}

test('left alone only its round and its shots over the horizon are heard, and it does not ping', () => {
  const sim = emptySea(), h = heard(sim, 46, beside(sim, 700, 1, 60));
  assert.equal(h.named('diverPings').length + h.named('diverWakes').length, 0);
  for (const [name, what] of [['diverDives', 'dives'], ['diverBoils', 'boil'], ['diverRises', 'up'], ['diverOpens', 'opens'], ['diverShot', 'horizon']]) assert.ok(h.count(what) > 0 && h.named(name).length === h.count(what), name);
});

test('its fight is heard: each warning as long as it is, each shot, its ping while it is under, a gun house and its end', () => {
  const sim = emptySea(), at = beside(sim, 330, Math.PI / 2, 90), { diver: w } = sim;
  const h = heard(sim, 60, at, () => { if (w.mode === 'work' && w.stage === 'guns' && !w.under) strike(sim, w.houses[0], 1); });
  for (const [name, n] of [['diverWakes', h.count('woken')], ['diverDoors', h.count('missiles')], ['diverSends', h.count('fired', 'missiles')], ['diverSwells', h.count('spout')], ['diverSpouts', h.count('spouted')], ['diverLays', h.count('shells')],
    ['diverTurns', h.count('guns')], ['diverGuns', h.count('fired', 'guns')], ['diverShuts', h.count('steam')], ['diverSteams', h.count('steamed')]]) assert.ok(n > 0 && h.named(name).length === n, `${name}: ${h.named(name).length} of ${n}`);
  assert.equal(h.named('diverShot').length, h.count('fired', 'shells') + h.count('horizon'));
  for (const [name, seconds] of [['diverDoors', ATTACKS.missiles.warn], ['diverSwells', ATTACKS.spout.warn], ['diverLays', ATTACKS.shells.warn], ['diverBoils', ROUND.rises]]) assert.equal(h.named(name)[0][2], seconds, name);
  assert.ok(Math.abs(h.named('diverShuts')[0][2] - ATTACKS.steam.warn) < 0.1);
  const pings = h.named('diverPings').map(([t]) => t);
  assert.ok(pings.length >= 2);
  for (const [t] of h.named('diverBoils')) assert.ok(!pings.some((p) => p > t - 1 && p < t + ROUND.rises), 'no ping over the boil');
  const end = heard(sim, 34, at, () => {
    if (w.stage === 'guns' && !w.under && w.houses[0].alive) strike(sim, w.houses[0], 1e5);
    if (w.open && w.core.alive && !w.houses[0].alive) strike(sim, w.core, 1e5);
  });
  assert.deepEqual([end.named('diverHouse').length, end.named('diverSinks').length], [1, 1]);
});
