// Named pilots in the sim (the war design, §2): a seated pilot warps in as an elite at their tier's toughness with
// their own kit, says so by name, flies by their traits, and the sim logs what became of them and whom they downed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ACE_HULL, BREAKUP_SHARE, ELITE_HULL, EVENT_TYPES, createSim } from '../src/sim/world.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { PILOT_HULL, kitFor, pilotFlying } from '../src/sim/pilots.js';
import { DT, controls } from './simkit.js';

const RIVAL = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const cast = castFor(newWar(4).campaign, 'compact');
const sector = (pilots) => ({ number: 7, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: null, territory: RIVAL, pilots });

/** A sim whose first wave holds a named pilot, the same seed's sim without the cast, and the pilot's group. */
function pilotSim() {
  for (let seed = 1; seed < 800; seed++) {
    const sim = createSim({ seed, environment: 'belt', sector: sector({ cast, due: [] }) });
    const g = sim.waves[0][0];
    if (!g?.pilot) continue; // first to spawn, so it never waits on room
    sim.invincible = true;
    const plain = createSim({ seed, environment: 'belt', sector: sector(null) });
    plain.invincible = true;
    return { sim, plain, g };
  }
  throw new Error('no seed');
}

/** Step `sim` until its first wave's pilot has spawned (`steps` steps, if given); the events on the way. */
function toLead(sim, steps = Infinity) {
  const events = [];
  for (let i = 0; i < 40 / DT && i < steps && !sim.enemies.some((e) => e.alive && e.pilot); i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** The pilot of `sim`'s first wave, spawned and through their warp-in, so a shot can land. */
function landed(sim) {
  toLead(sim);
  const e = sim.enemies.find((x) => x.alive && x.pilot);
  for (let i = 0; i < 10 / DT && e.arrival > 0; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  return e;
}

/** A bolt of `damage` from `owner` (fired by ship `source`) landing on `ship` in a step or two. */
function shoot(sim, ship, damage, owner, source = -1) {
  const at = ship.flight.position;
  const from = at.clone().add(new Vector3(0, ship.radius + 4, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -420, 0), damage, owner, life: 1, radius: 0.6, source });
}
const settle = (sim, events, until) => {
  for (let i = 0; i < 20 && !until(); i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
};

test('a named pilot warps in as an elite at their tier, with their kit and flying, and says so by name', () => {
  assert.ok(EVENT_TYPES.includes('pilotArrive') && EVENT_TYPES.includes('pilotDown'));
  const { sim, plain, g } = pilotSim();
  const events = toLead(sim);
  toLead(plain, Math.round(sim.time / DT));
  const e = sim.enemies.find((x) => x.alive && x.pilot);
  assert.ok(e, 'no pilot flew');
  const elite = plain.enemies.find((x) => x.alive && x.elite && x.role === e.role);
  assert.ok(Math.abs(e.dmg.hullMax / elite.dmg.hullMax - PILOT_HULL[g.pilot.tier] / ELITE_HULL) < 1e-9, 'the tier\'s hull');
  assert.deepEqual(e.kit.plan, g.pilot.kit);
  assert.deepEqual(e.pilot.fly, pilotFlying(g.pilot.traits));
  const arrive = events.filter((ev) => ev.type === 'pilotArrive');
  assert.equal(arrive.length, 1);
  assert.deepEqual(arrive[0], { type: 'pilotArrive', id: e.id, role: g.pilot.role, tier: g.pilot.tier, name: `${g.pilot.given} ${g.pilot.family}`, callsign: g.pilot.callsign, rival: g.pilot.rival });
  assert.equal(events.filter((ev) => ev.type === 'eliteArrive').length, 0, 'announced as a plain elite too');
  assert.deepEqual(sim.pilotLog[g.pilot.id], { downed: null, killedYou: false, kills: 0 });
});

test('the tiers in budget: a rookie below an elite, a regular an elite, a veteran an ace', () => {
  assert.ok(PILOT_HULL.rookie > 1 && PILOT_HULL.rookie < ELITE_HULL);
  assert.equal(PILOT_HULL.regular, ELITE_HULL);
  assert.equal(PILOT_HULL.veteran, ACE_HULL);
  assert.ok(BREAKUP_SHARE > 0 && BREAKUP_SHARE < 1);
});

test('a pilot you down is logged as downed by you, how by the blow: one big hit breaks them up', () => {
  const { sim, g } = pilotSim();
  const e = landed(sim);
  const events = [];
  shoot(sim, e, 1e6, 'player');
  settle(sim, events, () => !e.alive);
  assert.equal(e.alive, false, 'the shot missed');
  assert.deepEqual(sim.pilotLog[g.pilot.id].downed, { how: 'brokeUp', by: 'you' });
  const down = events.find((ev) => ev.type === 'pilotDown');
  assert.deepEqual(down, { type: 'pilotDown', id: e.id, name: `${g.pilot.given} ${g.pilot.family}`, callsign: g.pilot.callsign, how: 'brokeUp', by: 'you' });
});

test('worn down by small hits from anyone else, a pilot burns', () => {
  const { sim, g } = pilotSim();
  const e = landed(sim);
  const events = [];
  e.dmg.shield = 0;
  e.dmg.hull = e.dmg.hullMax * 0.05; // most of the way down already
  shoot(sim, e, e.dmg.hullMax * 0.1, 'wing');
  settle(sim, events, () => !e.alive);
  assert.equal(e.alive, false, 'the shot missed');
  assert.deepEqual(sim.pilotLog[g.pilot.id].downed, { how: 'burned', by: 'other' });
});

test("a pilot's kill of you is logged and named in your downing", () => {
  const { sim, g } = pilotSim();
  const e = landed(sim);
  sim.invincible = false;
  const events = [];
  shoot(sim, sim.player, 1e6, 'enemy', e.id);
  settle(sim, events, () => !sim.player.alive);
  assert.equal(sim.player.alive, false, 'the shot missed');
  assert.equal(sim.pilotLog[g.pilot.id].killedYou, true);
  assert.equal(sim.pilotLog[g.pilot.id].kills, 0, 'a kill of you counts once, as killedYou');
  assert.equal(events.find((ev) => ev.type === 'playerDestroyed').by, g.pilot.callsign);
});

test('without a cast, the sim is as it was: no pilot, no log', () => {
  const { sim, plain } = pilotSim();
  toLead(sim);
  toLead(plain, Math.round(sim.time / DT));
  assert.ok(plain.enemies.every((e) => !e.pilot));
  assert.deepEqual(plain.pilotLog, {});
  const { seed } = sim;
  const { pilots, ...before } = sector(null); // a sector from before the pilots, and one with nobody to meet
  const old = createSim({ seed, environment: 'belt', sector: before }), none = createSim({ seed, environment: 'belt', sector: sector({ cast: [], due: [] }) });
  assert.deepEqual(none.waves, old.waves, 'an empty cast seats nobody and takes nothing');
  assert.deepEqual(createSim({ seed, environment: 'belt', sector: sector(null) }).waves, old.waves);
});

// ---- Their traits and habit in the world's hands: their kit, their grudge ----

const SHARP = Object.freeze({ accuracy: 1, aggression: 1, nerve: 1, reflexes: 1 });
/** The cast's gunboat (seeker and flares) with `traits` and `habit`: the only pilot, so they take the first lone gunboat. */
const gunboat = (traits, habit) => [{ ...cast.find((p) => p.role === 'gunboat'), traits, habit }];

/** A sim whose first wave opens with the one pilot of `pilots`, landed (through their warp-in), and the pilot's ship. */
function seated(pilots) {
  for (let seed = 1; seed < 3000; seed++) {
    const sim = createSim({ seed, environment: 'belt', sector: sector({ cast: pilots, due: [] }) });
    if (!sim.waves[0][0]?.pilot) continue;
    sim.invincible = true;
    return { sim, e: landed(sim) };
  }
  throw new Error('no seed');
}

test('a named rammer that detonates on you is downed by it, broken up: it did not meet you and live', () => {
  const p = cast[0];
  const { sim, e } = seated([{ ...p, role: 'rammer', habit: 'stubborn', kit: kitFor(1, 'rammer', p.tier) }]);
  for (let i = 0; i < 5 / DT && e.alive; i++) {
    sim.player.flight.position.copy(e.flight.position).add(new Vector3(0, 3, 0));
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.equal(e.alive, false, 'it never went off');
  assert.deepEqual(sim.pilotLog[p.id].downed, { how: 'brokeUp', by: 'other' });
});

/** Hold the player `ahead` in front of `e`'s nose for `seconds`, so its kit has them in sight. */
function inSight(sim, e, seconds, ahead = 200) {
  const fwd = new Vector3();
  for (let i = 0; i < seconds / DT; i++) {
    fwd.set(0, 0, -1).applyQuaternion(e.flight.quaternion);
    sim.player.flight.position.copy(e.flight.position).addScaledVector(fwd, ahead);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
}

test('reflexes: a slow pilot locks their seeker 1.4 times slower than a sharp one', () => {
  const sharp = seated(gunboat(SHARP, 'stubborn')).e, slow = seated(gunboat({ ...SHARP, reflexes: 0 }, 'stubborn')).e;
  const lock = (e) => e.kit.secondaries.find((s) => s.id === 'seeker').stats.lockTime;
  assert.ok(Math.abs(lock(slow) / lock(sharp) - 1.4) < 1e-9);
});

test('a pilot remembers who hurt them last', () => {
  const { sim, e } = seated(gunboat(SHARP, 'grudge'));
  assert.equal(e.pilot.hurtBy, -1);
  shoot(sim, e, 1, 'player', sim.player.id);
  settle(sim, [], () => e.pilot.hurtBy >= 0);
  assert.equal(e.pilot.hurtBy, sim.player.id);
});

test("the sim remembers who last shot you, and who last hurt a ship of each side (a guardian's charge)", () => {
  const { sim } = pilotSim();
  const e = landed(sim);
  assert.deepEqual(sim.hurtYou, { by: -1, at: -Infinity });
  sim.invincible = false;
  shoot(sim, sim.player, 1, 'enemy', e.id);
  settle(sim, [], () => sim.hurtYou.by >= 0);
  assert.equal(sim.hurtYou.by, e.id, 'even through a shield');
  assert.ok(sim.time - sim.hurtYou.at < 0.1);
  shoot(sim, e, 1, 'player', sim.player.id);
  settle(sim, [], () => sim.hurtSide[e.side]);
  assert.deepEqual({ ...sim.hurtSide[e.side], at: 0 }, { by: sim.player.id, of: e.id, at: 0 });
});

test("a guardian waits on the elites' shared gap as any pilot does: the opener's free first secondary is gone", () => {
  const { sim, e } = seated(gunboat(SHARP, 'guardian'));
  sim.kitGap = 1e9; // another elite has just fired
  inSight(sim, e, 1);
  assert.equal(e.kit.secondaries.find((s) => s.id === 'seeker').phase, 'idle');
});

test('breaking off hurt, a pilot holds their kit too', () => {
  const { sim, e } = seated(gunboat(SHARP, 'guardian'));
  e.pilot.breakT = 1e9;
  inSight(sim, e, 1);
  assert.equal(e.kit.secondaries.find((s) => s.id === 'seeker').phase, 'idle');
});
