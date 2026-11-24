// Hostile satellites: the relay, which calls reinforcements (one rule with the radar dish), and the mine tender.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BREATHER, MAX_ENEMIES, RELAY_BREATHER, RELAY_GAP, RELAY_PACK_EVERY, createSim } from '../src/sim/world.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { DART_PACK } from '../src/sim/run.js';
import { callsText } from '../src/ui/hud.js';
import { DT, controls } from './simkit.js';

/** A space sector of a run: sector `number` in a belt, against the carrier, with no twist. */
function sectorSim(number = 3, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null } });
  sim.invincible = true;
  return sim;
}

/** Every enemy of `sim` but its hostile satellites, gone (no score). */
const clearFliers = (sim) => { for (const e of sim.enemies) if (!ROLE_STATS[e.role].moored) e.alive = false; };

/** A relay standing 600 ahead of the start. */
const addRelay = (sim) => sim.spawnEnemy('relay', new Vector3(0, 0, -600));

/** Step `sim` for `seconds`, the player still. */
function hold(sim, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    each();
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
  }
}

test('a relay and a radar dish share one calls rule: sim.calls names the caller standing, or null', () => {
  const sim = sectorSim();
  sim.step(DT, controls(sim));
  assert.equal(sim.calls, null);
  const relay = addRelay(sim);
  sim.step(DT, controls(sim));
  assert.equal(sim.calls, 'relay');
  relay.alive = false;
  sim.step(DT, controls(sim));
  assert.equal(sim.calls, null);
  assert.equal(ROLE_STATS.relay.calls, true);
  assert.equal(ROLE_STATS.radar.calls, true);
  assert.equal(callsText({ calls: 'relay' }), 'RELAY ACTIVE · REINFORCEMENTS');
  assert.equal(callsText({ calls: 'radar' }), 'RADAR ACTIVE');
  assert.equal(callsText({ calls: null }), '');
});

test('a relay is a structure, anchored where it stands, and counts for nothing toward MAX_ENEMIES', () => {
  const s = ROLE_STATS.relay;
  assert.deepEqual([s.class, s.hull, s.shield], ['structure', 200, 60]);
  const sim = sectorSim();
  const relay = addRelay(sim);
  const at = relay.flight.position.clone();
  hold(sim, 5);
  assert.ok(relay.flight.position.distanceTo(at) < 1e-9, 'it moved');
  clearFliers(sim);
  sim.step(DT, controls(sim)); // the dead are cleared away
  clearFliers(sim);
  let n = 0;
  while (sim.spawnEnemy('strafer', new Vector3(n * 40 - 200, 200, -300))) n++;
  assert.equal(n, MAX_ENEMIES);
});

test('while a relay stands the breather runs at RELAY_BREATHER; it falls back to BREATHER once the relay falls', () => {
  const breather = (killAt) => {
    const sim = sectorSim();
    const relay = killAt === null ? null : addRelay(sim);
    sim.phase = 'breather';
    sim.phaseTimer = BREATHER;
    let t = 0;
    while (sim.phase === 'breather') {
      if (relay && t >= killAt) relay.alive = false;
      sim.step(DT, controls(sim));
      t += DT;
    }
    return t;
  };
  assert.ok(Math.abs(breather(null) - BREATHER) < 2 * DT);
  assert.ok(Math.abs(breather(Infinity) - RELAY_BREATHER) < 2 * DT);
  // Half the relay's breather gone, the rest at the plain rate: BREATHER less what the relay's half covered.
  const half = RELAY_BREATHER / 2;
  assert.ok(Math.abs(breather(half) - (half + BREATHER / 2)) < 3 * DT);
});

test('while a relay stands, groups come RELAY_GAP apart and each wave brings one more group from the mix', () => {
  const wave = (withRelay) => {
    const sim = sectorSim();
    if (withRelay) addRelay(sim);
    sim.phaseTimer = 0; // the arrival is over
    const gaps = [];
    let came = 0;
    for (let i = 0; i < 60 * 30 && sim.phase !== 'breather'; i++) {
      clearFliers(sim);
      const was = sim.spawnTimer;
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'spawn' && ev.ship.wave === 0) came++;
      if (sim.spawnTimer > was) gaps.push(sim.spawnTimer);
    }
    return { gaps, came, phase: sim.phase };
  };
  const plain = wave(false), relayed = wave(true);
  assert.equal(plain.phase, 'breather');
  assert.equal(relayed.phase, 'breather', 'the relay held the wave open');
  assert.ok(plain.gaps.every((g) => g >= 1 && g <= 2), plain.gaps.join(' '));
  assert.ok(relayed.gaps.length > 0 && relayed.gaps.every((g) => g >= RELAY_GAP[0] && g <= RELAY_GAP[1]), relayed.gaps.join(' '));
  assert.ok([1, DART_PACK].includes(relayed.came - plain.came), `${plain.came} then ${relayed.came}`);
});

test('in the boss stage a relay calls a dart pack every RELAY_PACK_EVERY while there is room; none once the gate is open', () => {
  const sim = sectorSim();
  addRelay(sim);
  sim.phase = 'boss';
  sim.phaseTimer = 1e9; // the boss never comes
  let called = 0;
  const count = () => { for (const ev of sim.drainEvents()) if (ev.type === 'spawn' && ev.ship.role === 'dart') called++; };
  hold(sim, RELAY_PACK_EVERY * 2 + 0.5, count);
  count();
  assert.equal(called, 2 * DART_PACK);
  // Full up (room for less than a pack): the call waits, then comes once there is room.
  const fill = [];
  for (let i = 0; sim.spawnEnemy('strafer', new Vector3(i * 40 - 200, 200, -300)); i++) fill.push(i);
  sim.enemies.filter((e) => e.role === 'strafer').slice(0, 2).forEach((e) => { e.alive = false; });
  called = 0;
  hold(sim, RELAY_PACK_EVERY + 0.5, count);
  count();
  assert.equal(called, 0, 'a pack came with no room for it');
  clearFliers(sim);
  hold(sim, 0.5, count);
  count();
  assert.equal(called, DART_PACK);
  sim.phase = 'gate';
  sim.gate = { pos: new Vector3(0, 0, 5000), normal: new Vector3(0, 0, 1), radius: 30 }; // far off, never flown through
  called = 0;
  hold(sim, RELAY_PACK_EVERY + 0.5, count);
  count();
  assert.equal(called, 0);
});
