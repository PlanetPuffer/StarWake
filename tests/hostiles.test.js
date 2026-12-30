// Hostile satellites: the relay, which calls reinforcements (one rule with the radar dish), and the mine tender.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BREATHER, MAX_ENEMIES, RELAY_BREATHER, RELAY_GAP, RELAY_PACK_EVERY, createSim } from '../src/sim/world.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { DART_PACK } from '../src/sim/run.js';
import { callsText } from '../src/ui/hud.js';
import { DT, controls } from './simkit.js';
import { newsSaid } from './messagekit.js';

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

test('a relay shot down calls nothing more from that moment: sim.calls is null at once, mid-step', () => {
  const sim = sectorSim();
  const relay = addRelay(sim);
  sim.step(DT, controls(sim));
  assert.equal(sim.calls, 'relay');
  relay.dmg.shield = 0;
  relay.dmg.hull = 1;
  const from = relay.flight.position.clone().add(new Vector3(0, relay.radius + 4, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0), damage: 50, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 10 && relay.alive; i++) sim.step(DT, controls(sim));
  assert.equal(relay.alive, false, 'the shot missed');
  assert.equal(sim.calls, null, 'the dead relay still calls for the rest of the step it died in');
});

test('RELAY ACTIVE comes down once the gate opens: a relay standing then calls nothing', () => {
  assert.equal(callsText({ calls: 'relay', phase: 'boss' }), 'RELAY ACTIVE · REINFORCEMENTS');
  assert.equal(callsText({ calls: 'relay', phase: 'gate' }), '');
  assert.equal(callsText({ calls: 'radar', phase: 'wave' }), 'RADAR ACTIVE');
});

test('a relay is a structure, anchored where it stands, and counts for nothing toward MAX_ENEMIES', () => {
  const s = ROLE_STATS.relay;
  assert.deepEqual([s.class, s.hull, s.shield], ['structure', 75, 15]);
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

test('a mine tender is a moored structure: hull 60, shield 10, and it never fires', async () => {
  const { POINTS } = await import('../src/sim/world.js');
  const s = ROLE_STATS.tender;
  assert.deepEqual([s.class, s.hull, s.shield, s.moored, POINTS.tender], ['structure', 60, 10, true, 250]);
  const sim = sectorSim(5);
  const tender = sim.spawnEnemy('tender', new Vector3(0, 0, -400));
  let shots = 0;
  hold(sim, 20, () => { for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.id === tender.id) shots++; });
  assert.equal(shots, 0);
});

test('a tender keeps a shell of its mines round itself: one every TENDER_EVERY, each at rest TENDER_SHELL out, at most TENDER_MINES', async () => {
  const { TENDER_EVERY, TENDER_MINES } = await import('../src/sim/ai.js');
  const { TENDER_SHELL } = await import('../src/sim/world.js');
  const { ROLE_RADIUS } = await import('../src/gen/shipplan.js');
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
    if (o.vel.length() < 0.5) {
      assert.ok(d >= TENDER_SHELL[0] - 1 && d <= TENDER_SHELL[1] + 1, `a mine at rest ${d.toFixed(1)} out`);
      assert.ok(d - o.blast > ROLE_RADIUS.tender[1], `a mine at rest ${d.toFixed(1)} out: its blast reaches the largest tender's hull`);
    }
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

test('a sector holds at most one hostile satellite: a relay from sector 3 in a third of sectors, a tender from 5 in a quarter of belts and wreck fields', async () => {
  const { createRng } = await import('../src/core/rng.js');
  const { planHostile, RELAY_FROM, TENDER_FROM } = await import('../src/sim/hostiles.js');
  const odds = (s, env, planet = false) => {
    const n = { relay: 0, tender: 0, none: 0 };
    for (let seed = 1; seed <= 3000; seed++) n[planHostile(createRng(seed).fork('hostile satellites'), s, env, planet) ?? 'none']++;
    return { relay: n.relay / 3000, tender: n.tender / 3000 };
  };
  assert.deepEqual([RELAY_FROM, TENDER_FROM], [3, 5]);
  assert.deepEqual(odds(2, 'belt'), { relay: 0, tender: 0 });
  const s3 = odds(3, 'wrecks');
  assert.ok(Math.abs(s3.relay - 1 / 3) < 0.03 && s3.tender === 0, JSON.stringify(s3));
  const s5 = odds(5, 'belt');
  assert.ok(Math.abs(s5.relay - 1 / 3) < 0.03 && Math.abs(s5.tender - (2 / 3) / 4) < 0.03, JSON.stringify(s5));
  assert.equal(odds(6, 'nebula').tender, 0, 'a tender only in a belt or a wreck field');
  assert.deepEqual(odds(6, 'belt', true), { relay: 0, tender: 0 }, 'none in a planet sector');
});

test("the sim places its sector's hostile satellite clear, a set range from the start, the same for the same seed", async () => {
  const { HOSTILE_RANGE } = await import('../src/sim/hostiles.js');
  const placed = (seed, number, env) => {
    const sim = createSim({ seed, environment: env, sector: { number, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null } });
    return sim.enemies.filter((e) => ROLE_STATS[e.role].moored);
  };
  const seen = { relay: 0, tender: 0 };
  for (let seed = 1; seed <= 40; seed++) {
    const here = placed(seed, 6, 'belt');
    assert.ok(here.length <= 1);
    for (const e of here) {
      seen[e.role]++;
      const [lo, hi] = HOSTILE_RANGE[e.role];
      const d = e.flight.position.length();
      assert.ok(d >= lo && d <= hi, `${e.role} ${d.toFixed(0)} from the start`);
      assert.ok(d < 800, 'out of the edge arrows\' and the lock\'s reach (800) from the start');
      assert.ok(sim2pos(seed) .distanceTo(e.flight.position) < 1e-9, 'not deterministic');
    }
  }
  function sim2pos(seed) { return placed(seed, 6, 'belt')[0].flight.position; }
  assert.ok(seen.relay > 5 && seen.tender > 0, JSON.stringify(seen));
  assert.equal(placed(3, 2, 'belt').length, 0, 'none before sector 3');
  const planet = createSim({ seed: 3, environment: 'belt', sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null, planet: true, stage: 'space' } });
  assert.equal(planet.enemies.filter((e) => ROLE_STATS[e.role].moored).length, 0, 'none in a planet sector');
});

test('the relay and the tender: green and orange, entries in the Satellites section, and a line as each falls', async () => {
  const { typeColor } = await import('../src/gen/palettes.js');
  const { ENCOUNTER_SECTIONS } = await import('../src/sim/encounters.js');
  const { encounterFacts } = await import('../src/sim/encounterfacts.js');
    assert.equal(typeColor('relay').name, 'Green');
  assert.equal(typeColor('tender').name, 'Orange');
  assert.deepEqual(ENCOUNTER_SECTIONS.find((s) => s.title === 'Satellites').ids, ['derelict', 'relay', 'tender', 'ironstar', 'lensstation', 'seedcrown']);
  const relay = encounterFacts('relay'), tender = encounterFacts('tender');
  assert.deepEqual([relay.hull, relay.shield, relay.points, relay.found.from], [75, 15, 300, 3]);
  assert.deepEqual([tender.hull, tender.shield, tender.points, tender.found.from], [60, 10, 250, 5]);
  assert.match(relay.tip, /RELAY ACTIVE/);
  assert.match(tender.found.places[0], /asteroid belt and wreck field/);
  assert.deepEqual(['relay', 'tender'].map((role) => newsSaid({ type: 'explode', role })), ['RELAY DOWN · REINFORCEMENTS CUT', 'MINE TENDER DOWN']);
  const sim = sectorSim(5);
  const e = sim.spawnEnemy('relay', new Vector3(0, 0, -300));
  sim.drainEvents();
  e.dmg.hull = 0.01;
  e.dmg.shield = 0;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0)), vel: new Vector3(0, -400, 0), damage: 5, owner: 'player', life: 1, radius: 0.6 });
  hold(sim, 0.2);
  assert.equal(e.alive, false);
  assert.equal(sim.defeated.relay, 1);
});

test('every enemy a new sim starts with comes with exactly one spawn event, which is how the view draws it', async () => {
  const { inRun } = await import('./simkit.js');
  const sector = (seed) => createSim({ seed, environment: 'belt', sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null } });
  const started = [sector(5), sector(1), inRun('rocky', 6, 1)]; // a relay, a tender, a surface's ground targets
  for (const sim of started) {
    assert.ok(sim.enemies.length > 0, 'nothing to draw');
    const spawned = sim.drainEvents().filter((ev) => ev.type === 'spawn').map((ev) => ev.ship.id);
    assert.deepEqual([...spawned].sort((a, b) => a - b), sim.enemies.map((e) => e.id).sort((a, b) => a - b));
  }
  assert.deepEqual(started.slice(0, 2).map((sim) => sim.enemies[0].role), ['relay', 'tender']);
  assert.ok(started[2].enemies.some((e) => e.grounded));
});

test("a placed hostile satellite's hull stands clear of every rock's drawn reach and every hulk", async () => {
  const { ROCK_EXTENT } = await import('../src/gen/field.js');
  const { hulkSpheres } = await import('../src/gen/hulks.js');
  let seen = 0;
  const cases = [['belt', 1324], ['ringed', 387], ['ringed', 802], ['nebula', 667]]; // seeds that once put a relay in a rock
  for (const env of ['belt', 'wrecks']) for (let seed = 1; seed <= 60; seed++) cases.push([env, seed]);
  for (const [env, seed] of cases) {
    const sim = createSim({ seed, environment: env, sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null } });
    const hulks = hulkSpheres(sim.plan.wrecks);
    for (const e of sim.enemies.filter((x) => ROLE_STATS[x.role].moored)) {
      seen++;
      const at = e.flight.position.toArray();
      const gap = (o, reach) => Math.hypot(o[0] - at[0], o[1] - at[1], o[2] - at[2]) - reach - e.radius;
      for (const a of sim.asteroids) assert.ok(gap(a.pos.toArray(), a.radius * ROCK_EXTENT) > 0, `${env} ${seed}: a ${e.role} in a rock`);
      for (const h of hulks) assert.ok(gap(h.pos, h.radius) > 0, `${env} ${seed}: a ${e.role} in a hulk`);
    }
  }
  assert.ok(seen > 30, `${seen} placed`);
});
