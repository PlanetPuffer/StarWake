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

/** The live mines `source` laid. */
function minesOf(sim, source) {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === source) out.push(o); });
  return out;
}

test('a mine tender is a moored structure: hull 160, shield 30, and it never fires', async () => {
  const { POINTS } = await import('../src/sim/world.js');
  const s = ROLE_STATS.tender;
  assert.deepEqual([s.class, s.hull, s.shield, s.moored, POINTS.tender], ['structure', 160, 30, true, 250]);
  const sim = sectorSim(5);
  const tender = sim.spawnEnemy('tender', new Vector3(0, 0, -400));
  let shots = 0;
  hold(sim, 20, () => { for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.id === tender.id) shots++; });
  assert.equal(shots, 0);
});

test('a tender keeps a shell of its mines round itself: one every TENDER_EVERY, each at rest TENDER_SHELL out, at most TENDER_MINES', async () => {
  const { TENDER_EVERY, TENDER_MINES } = await import('../src/sim/ai.js');
  const { TENDER_SHELL } = await import('../src/sim/world.js');
  const sim = sectorSim(5);
  sim.player.flight.position.set(0, 0, 900); // far from the shell, so nothing sets a mine off
  const tender = sim.spawnEnemy('tender', new Vector3(0, 0, -400));
  const keep = () => { clearFliers(sim); sim.player.flight.position.set(0, 0, 900); };
  hold(sim, TENDER_EVERY * 3 + 2.5, keep);
  assert.ok([3, 4].includes(minesOf(sim, tender.id).length), `${minesOf(sim, tender.id).length} after ${TENDER_EVERY * 3 + 2.5}s`);
  hold(sim, 60, keep);
  const mines = minesOf(sim, tender.id);
  assert.equal(mines.length, TENDER_MINES);
  for (const o of mines) {
    const d = o.pos.distanceTo(tender.flight.position);
    if (o.vel.length() < 0.5) assert.ok(d >= TENDER_SHELL[0] - 1 && d <= TENDER_SHELL[1] + 1, `a mine at rest ${d.toFixed(1)} out`);
  }
  assert.ok(mines.filter((o) => o.vel.length() < 0.5).length >= TENDER_MINES - 2, 'its shell never came to rest');
});

test("a tender's mines leave the minelayers' alone, and stay laid when it dies", () => {
  const sim = sectorSim(5);
  sim.player.flight.position.set(0, 0, 900);
  const theirs = sim.ordnance.spawn({ kind: 'mine', pos: new Vector3(300, 0, 300), vel: new Vector3(), damage: 1, blast: 1, fuse: 1, arm: 0, life: 1e3, owner: 'enemy' });
  const tender = sim.spawnEnemy('tender', new Vector3(0, 0, -400));
  const keep = () => { clearFliers(sim); sim.player.flight.position.set(0, 0, 900); };
  hold(sim, 55, keep);
  assert.ok(theirs.active, "the tender's mines evicted a minelayer's");
  const laid = minesOf(sim, tender.id).length;
  assert.ok(laid >= 6);
  tender.alive = false;
  hold(sim, 1, keep);
  assert.equal(minesOf(sim, tender.id).length, laid);
});
