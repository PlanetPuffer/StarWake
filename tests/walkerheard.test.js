// What the ears are told of a planet's great walker (src/audio/walkerear.js): every moment of its fight has its sound, its
// warnings as long as they are, and its feet are heard near it and not from far off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createHearing } from '../src/audio/hearing.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { createWalkerEar } from '../src/audio/walkerear.js';
import { ATTACKS } from '../src/sim/walkerattacks.js';
import { DT, controls } from './simkit.js';
import { walkerGround } from './walkerkit.js';

/** `seconds` of `sim`, you held `out` from its front and `up` over the ground, `each(t)` before a step; what is heard, `[name, ...arguments]` each, and the events. */
function heard(sim, seconds, { out = 420, up = 90, each = null } = {}) {
  const list = [], events = [], camera = new PerspectiveCamera(), { walker: { gait }, player } = sim;
  const audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], name); list.push([name, ...args]); } }), ear = createWalkerEar(audio, createHearing(camera));
  const x = gait.pos[0] - Math.sin(gait.yaw) * out, z = gait.pos[2] - Math.cos(gait.yaw) * out, at = new Vector3(x, sim.terrain.surfaceAt(x, z) + up, z);
  for (let t = 0; t < seconds; t += DT) {
    each?.(t);
    player.flight.position.copy(at);
    player.flight.velocity.set(0, 0, 0);
    player.dmg.hull = player.dmg.hullMax;
    sim.step(DT, controls(sim));
    camera.position.copy(at);
    for (const e of sim.drainEvents()) if (e.type === 'walker') { events.push(e); ear.told(e); }
    ear.listen(sim);
  }
  return { list, events, named: (name) => list.filter(([n]) => n === name) };
}

test('at its work its feet are heard near it, and not from across the map', () => {
  const near = heard(walkerGround({ seed: 1, sector: 8 }), 14), far = heard(walkerGround({ seed: 1, sector: 8 }), 14, { out: 1500 });
  assert.ok(near.named('walkerStep').length > 4, `${near.named('walkerStep').length} steps`);
  assert.equal(far.named('walkerStep').length, 0);
});

test('its fight is heard: each warning as long as it is, each shot, its line stopping, a knee, its core and its fall', () => {
  const sim = walkerGround({ seed: 1, sector: 8 }), { walker: w } = sim;
  w.takes(w.core, 'player');
  const fight = heard(sim, 20), count = (what, gun) => fight.events.filter((e) => e.what === what && (!gun || e.gun === gun)).length;
  for (const [name, n] of [['walkerLays', count('shell')], ['walkerShot', count('fired', 'shell')], ['walkerShutters', count('cone')], ['walkerCone', count('fired', 'cone')], ['walkerGuns', count('fired', 'guns')]]) assert.equal(fight.named(name).length, n, name);
  assert.ok(count('shell') > 0 && count('fired', 'guns') > 0);
  assert.equal(fight.named('walkerLays')[0][1], ATTACKS.siege.shell.warn);
  assert.ok(fight.named('walkerStops').length >= count('shell') - 1, 'the time to turn away is heard');
});

test('the Keep is heard as itself: its bell, its flak finding you, its crown, its guns winding up and swinging, one of them out', () => {
  const sim = walkerGround({ seed: 2, sector: 8, walker: 'keep' }), { walker: w } = sim, K = ATTACKS.keep;
  w.takes(w.core, 'player');
  for (const part of [w.knees[1], w.guns.find(Boolean)]) w.down(Object.assign(part, { alive: false }), 'player');
  const fight = heard(sim, 30), count = (what, gun) => fight.events.filter((e) => e.what === what && (!gun || e.gun === gun)).length;
  for (const [name, n] of [['walkerTolls', count('woken')], ['walkerWakes', 0], ['walkerFinds', count('flak')], ['walkerFlak', count('fired', 'flak')], ['walkerCrown', count('salvo')], ['walkerSends', count('fired', 'salvo')], ['walkerWinds', count('wheel')], ['walkerWheel', count('fired', 'wheel')], ['walkerGunOut', 1]]) assert.equal(fight.named(name).length, n, name);
  assert.ok(count('woken') === 1 && count('fired', 'salvo') > 3 && count('fired', 'wheel') >= 30, 'all of it came');
  for (const [name, k] of [['walkerFinds', 'flak'], ['walkerCrown', 'salvo'], ['walkerWinds', 'wheel']]) assert.equal(fight.named(name)[0][1], K[k].warn, name);
});

test('the gantry is heard as itself: its beam gun thrown along its rail, its beam charging and crossing, its rack, its belly and what pours from it', () => {
  const sim = walkerGround({ seed: 8, sector: 8, biome: 'rocky', walker: 'gantry' }), { walker: w } = sim, G = ATTACKS.gantry;
  w.takes(w.core, 'player');
  const before = heard(sim, 14, { out: 300, up: 100 }), under = heard(sim, 12, { out: 10, up: 60 }), events = [...before.events, ...under.events];
  const named = (name) => [...before.named(name), ...under.named(name)], count = (what, gun) => events.filter((e) => e.what === what && (!gun || e.gun === gun)).length;
  for (const [name, n] of [['walkerRails', count('woken')], ['walkerWakes', 0], ['walkerCharges', count('sweep')], ['walkerSweeps', count('fired', 'sweep')], ['walkerRacks', count('rockets')], ['walkerRocket', count('fired', 'rockets')], ['walkerBelly', count('curtain')], ['walkerPours', count('poured')]]) assert.equal(named(name).length, n, name);
  assert.ok(count('woken') === 1 && count('fired', 'sweep') > 1 && count('fired', 'rockets') >= 10 && count('poured') > 0, JSON.stringify(events.map((e) => e.what + (e.gun ?? ''))));
  for (const [name, k] of [['walkerCharges', 'sweep'], ['walkerRacks', 'rockets'], ['walkerBelly', 'curtain']]) assert.equal(named(name)[0][1], G[k].warn, name);
});
