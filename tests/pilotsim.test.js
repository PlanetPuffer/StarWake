// Named rivals in the sim (the rival flights design, §3 and §4): a sector's flight of one warps in at the head of the
// group it joins, an enemy of the role `rival` in their player ship, kit and toughness, says so by name, and the sim
// logs what became of them and whom they downed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BREAKUP_SHARE, EVENT_TYPES, FLIGHT_AHEAD, FLIGHT_BESIDE, MAX_ENEMIES, createSim } from '../src/sim/world.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { rivalFlying } from '../src/sim/pilots.js';
import { mateShip, rivalToughness } from '../src/sim/squadron.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { fieldRoom } from '../src/sim/sectormix.js';
import { DT, controls } from './simkit.js';

const RIVAL = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const cast = castFor(newWar(4).campaign, 'compact').map((p) => ({ ...p, rival: true }));
/** Sector 5 against the Hegemony, the cast all due: its forced flight comes, of one or two (see seating.js). */
const sector = (pilots) => ({ number: 5, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: null, territory: RIVAL, pilots });
const due = (c = cast) => ({ cast: c, due: c.map((p) => p.id), forced: false });

/** The first seed whose sector 5 forced flight is one strong, and the first whose is three or more. */
const seedOf = (want) => Array.from({ length: 200 }, (_, i) => i + 1).find((seed) => want(createSim({ seed, environment: 'belt', sector: sector(due()) }).flight?.pilots.length ?? 0));
const SOLO_SEED = seedOf((n) => n === 1), SQUAD_SEED = seedOf((n) => n === 2);

/** A sim with its flight, invincible, stepped (the waves before the flight's skipped) until its rival has landed; the events on the way. */
function landed(seed = SOLO_SEED, pilots = due()) {
  const sim = createSim({ seed, environment: 'belt', sector: sector(pilots) });
  sim.invincible = true;
  const at = sim.waves.findIndex((w) => w.some((g) => g.flight));
  const events = [];
  let e = null;
  for (let i = 0; i < 90 / DT && !(e && e.arrival <= 0); i++) {
    if (sim.phase === 'wave' && sim.waveIndex < at) sim.skipWave();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
    e ??= sim.enemies.find((x) => x.role === 'rival') ?? null;
  }
  assert.ok(e, 'no rival flew');
  return { sim, e, events, pilot: sim.flight.pilots[0] };
}

/** A bolt of `damage` from `owner` (fired by ship `source`) landing on `ship` in a step or two. */
function shoot(sim, ship, damage, owner, source = -1) {
  const from = ship.flight.position.clone().add(new Vector3(0, ship.radius + 4, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage, owner, life: 1, radius: 0.6, source });
}
const settle = (sim, events, until) => {
  for (let i = 0; i < 20 && !until(); i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
};

test('a rival warps in at the head of their group, in their player ship, kit and toughness, flying their own map, and says so by name', () => {
  assert.ok(EVENT_TYPES.includes('pilotArrive') && EVENT_TYPES.includes('pilotDown'));
  const { sim, e, events, pilot } = landed();
  assert.equal(e.side, 'hegemony');
  assert.equal(e.shipId, mateShip(pilot));
  assert.deepEqual(e.kit.plan, pilot.kit);
  const t = rivalToughness(e.shipId, pilot.kit, pilot.tier, TUNING_DEFAULTS);
  assert.ok(Math.abs(e.dmg.hullMax - t.hull) < 1e-9 && Math.abs(e.dmg.shieldMax - t.shield) < 1e-9, 'never the enemy hull curve');
  assert.deepEqual(e.flying.fly, rivalFlying(pilot.traits));
  const arrive = events.filter((ev) => ev.type === 'pilotArrive');
  assert.equal(arrive.length, 1);
  assert.deepEqual(arrive[0], { type: 'pilotArrive', id: e.id, ship: e.shipId, tier: pilot.tier, name: `${pilot.given} ${pilot.family}`, callsign: pilot.callsign, rival: true, side: 'hegemony', flight: 1, lead: true });
  assert.deepEqual(sim.pilotLog[pilot.id], { downed: null, killedYou: false, kills: 0 });
  const group = sim.enemies.filter((x) => x.wave === e.wave && x !== e && x.side === 'hegemony');
  assert.ok(group.length > 0, 'it came with its group');
});

/** The first ship of the group the flight of sector 5 seed `seed` joins and the flight's first ship, as they spawn. */
function arriving(seed) {
  const sim = createSim({ seed, environment: 'belt', sector: sector(due()) });
  sim.invincible = true;
  const at = sim.waves.findIndex((w) => w.some((g) => g.flight));
  let e = null, head = null;
  for (let i = 0; i < 90 / DT && !e; i++) {
    if (sim.phase === 'wave' && sim.waveIndex < at) sim.skipWave();
    const before = new Set(sim.enemies.map((x) => x.id));
    sim.step(DT, controls(sim));
    sim.drainEvents();
    e = sim.enemies.find((x) => x.role === 'rival') ?? null;
    if (e) head = sim.enemies.find((x) => !before.has(x.id) && x.role !== 'rival');
  }
  assert.ok(e && head, 'no rival flew');
  return e.flight.position.distanceTo(head.flight.position);
}

test('a rival alone arrives FLIGHT_AHEAD ahead of the first ship of their group, two or more FLIGHT_BESIDE it', () => {
  assert.ok(Math.abs(arriving(SOLO_SEED) - FLIGHT_AHEAD) < 5, 'at its head');
  assert.ok(Math.abs(arriving(SQUAD_SEED) - FLIGHT_BESIDE) < 5, 'beside it');
});

test('the wave around a rival keeps every ship, and the field has a place for them', () => {
  const { pilots, ...plain } = sector(null);
  for (const seed of [3, 4, 5]) {
    const sim = createSim({ seed, environment: 'belt', sector: sector(due()) });
    const old = createSim({ seed, environment: 'belt', sector: plain });
    const strip = (waves) => waves.map((w) => w.map(({ flight, ...g }) => g));
    assert.deepEqual(strip(sim.waves), old.waves, 'no group gives up a ship');
    assert.equal(sim.waves.flat().filter((g) => g.flight).length, 1);
    assert.equal(sim.fieldMax, MAX_ENEMIES + fieldRoom(RIVAL, null, 0) + sim.flight.pilots.length);
    assert.equal(old.fieldMax, MAX_ENEMIES + fieldRoom(RIVAL, null, 0));
  }
});

test('two or more arrive together with their group, in formation, beside it, each logged with the others', () => {
  const { sim, events, pilot } = landed(SQUAD_SEED);
  const rivals = sim.enemies.filter((x) => x.role === 'rival');
  assert.equal(rivals.length, sim.flight.pilots.length);
  const arrive = events.filter((ev) => ev.type === 'pilotArrive');
  assert.deepEqual(arrive.map((ev) => [ev.lead, ev.flight]), rivals.map((_, i) => [i === 0, rivals.length]));
  assert.equal(arrive[0].callsign, pilot.callsign, 'the leader first');
  assert.equal(new Set(rivals.map((x) => x.wave)).size, 1);
  for (const r of rivals.slice(1)) assert.ok(r.flight.position.distanceTo(rivals[0].flight.position) > 15, 'no two in one place');
  for (const r of rivals) assert.deepEqual(sim.pilotLog[r.pilot.id].flight, rivals.filter((o) => o !== r).map((o) => o.pilot.id));
});

test('without a cast the sim is as it was: no flight, no log', () => {
  const { pilots, ...before } = sector(null);
  const old = createSim({ seed: 3, environment: 'belt', sector: before });
  const none = createSim({ seed: 3, environment: 'belt', sector: sector({ cast: [], due: [], forced: false }) });
  assert.deepEqual(none.waves, old.waves);
  assert.equal(none.flight, null);
  assert.deepEqual(none.pilotLog, {});
});

test('a rival you down is logged as downed by you, how by the blow: one big hit breaks them up', () => {
  const { sim, e, pilot } = landed();
  const events = [];
  shoot(sim, e, 1e6, 'player');
  settle(sim, events, () => !e.alive);
  assert.equal(e.alive, false, 'the shot missed');
  assert.deepEqual(sim.pilotLog[pilot.id].downed, { how: 'brokeUp', by: 'you', who: 'you', sector: 5 });
  assert.deepEqual(events.find((ev) => ev.type === 'pilotDown'), { type: 'pilotDown', id: e.id, name: `${pilot.given} ${pilot.family}`, callsign: pilot.callsign, how: 'brokeUp', by: 'you' });
  assert.ok(BREAKUP_SHARE > 0 && BREAKUP_SHARE < 1);
});

test('worn down by small hits from anyone else, a rival burns', () => {
  const { sim, e, pilot } = landed();
  e.dmg.shield = 0;
  e.dmg.hull = e.dmg.hullMax * 0.05;
  shoot(sim, e, e.dmg.hullMax * 0.1, 'wing');
  settle(sim, [], () => !e.alive);
  assert.equal(e.alive, false, 'the shot missed');
  assert.deepEqual(sim.pilotLog[pilot.id].downed, { how: 'burned', by: 'other' });
});

test("a rival's kill of you is logged and named in your downing", () => {
  const { sim, e, pilot } = landed();
  sim.invincible = false;
  const events = [];
  shoot(sim, sim.player, 1e6, 'enemy', e.id);
  settle(sim, events, () => !sim.player.alive);
  assert.equal(sim.player.alive, false, 'the shot missed');
  assert.equal(sim.pilotLog[pilot.id].killedYou, true);
  assert.equal(events.find((ev) => ev.type === 'playerDestroyed').by, pilot.callsign);
});

test('a rival remembers who hurt them last, and when; the sim who last hurt a ship of their side', () => {
  const { sim, e } = landed();
  assert.equal(e.flying.hurtBy, -1);
  shoot(sim, e, 1, 'player', sim.player.id);
  settle(sim, [], () => e.flying.hurtBy >= 0);
  assert.equal(e.flying.hurtBy, sim.player.id);
  assert.ok(sim.time - e.flying.hitAt < 0.1);
  assert.deepEqual({ ...sim.hurtSide[e.side], at: 0 }, { by: sim.player.id, of: e.id, at: 0 });
});

test('breaking off hurt, a rival holds their kit and their fire', () => {
  const { sim, e } = landed();
  e.pilot.breakT = 1e9;
  for (let i = 0; i < 60; i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) assert.ok(!(ev.type === 'shot' && ev.id === e.id), 'it fired');
  }
  assert.ok(e.kit.secondaries.every((s) => s.phase === 'idle'));
  assert.equal(e.mind.doing, 'break');
});

test('the same seed flies the same rival the same way', () => {
  const a = landed(4), b = landed(4);
  for (let i = 0; i < 120; i++) {
    a.sim.step(DT, controls(a.sim));
    b.sim.step(DT, controls(b.sim));
  }
  assert.deepEqual(a.e.flight.position.toArray(), b.e.flight.position.toArray());
});
