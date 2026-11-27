// A front line (the sides design, §3): a sector of your side's territory. Your side's wing, two to four wingmen, flies
// the whole sector with you against one rival's larger waves, down to a planet's surface and back; its kills pay you in
// full (no combo), and clearing it earns a point of standing on top. It replaces the Allied patrol twist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRun, endRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { POINTS, createSim } from '../src/sim/world.js';
import { MAX_WING, eliteCount } from '../src/sim/wing.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { arrivalText, rosterRows } from '../src/ui/hud.js';
import { DT, controls, landed, run } from './simkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const FRONT = Object.freeze({ kind: 'yours', sides: ['hegemony'], wing: 3 });
const RIVAL = Object.freeze({ kind: 'rival', sides: ['hegemony'], wing: 0 });
const compact = (seed) => shipStats({ ...startingProgress(seed), side: 'compact' });

/** Sector `number` of a Compact run held by `territory`: its first leg (a planet sector's space leg with `planet`), invincible. */
function sector(territory, { number = 3, planet = false, seed = 7, wing } = {}) {
  const t = wing === undefined ? territory : { ...territory, wing };
  const run0 = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: number, planet, twist: null, territory: t };
  const sim = createSim({ ...sectorOptions(run0), ship: compact(seed) });
  sim.invincible = true;
  return { run0, sim };
}

/** The wing a front line of `count` brings: `count`, or eliteCount of it for an elite arrival (see planWing). */
const wingOf = (sim, count) => (sim.wing.some((w) => w.kit) ? eliteCount(count) : count);

test('a front line arrives with its wing beside you, on your side, staying the sector; a solo sector has none', () => {
  for (const count of [2, 3, 4]) {
    const { sim } = sector(FRONT, { wing: count });
    assert.equal(sim.wing.length, wingOf(sim, count), `a wing of ${count}`);
    for (const w of sim.wing) {
      assert.equal(w.beacon, false, 'not a beacon wing: no timer runs on it');
      assert.equal(w.side, 'compact');
      assert.ok(w.flight.position.distanceTo(sim.player.flight.position) < 150);
    }
    assert.equal(sim.beacon, null);
    assert.equal(typed(sim.drainEvents(), 'warpIn').length, sim.wing.length, 'they jump in from hyperspace');
    assert.ok(rosterRows(sim).every((r) => r.left === null), 'the roster shows no seconds for them');
  }
  const { sim } = sector(FRONT);
  const n = sim.wing.length;
  run(sim, 60, () => controls(sim));
  assert.equal(sim.wing.length, n, 'still with you a minute in');
  assert.equal(sector(RIVAL).sim.wing.length, 0);
});

test("a front line says itself as you arrive: whose space, the attacker, and the wing", () => {
  let plain = null;
  for (let seed = 1; seed < 40 && !plain; seed++) {
    const { sim } = sector(FRONT, { seed });
    if (!sim.wing[0].kit) plain = sim;
  }
  assert.equal(arrivalText(plain).split(/\r?\n/)[1], 'FRONT LINE · THE HEGEMONY ATTACKS · 3 WINGMEN FLY WITH YOU');
  const { sim: one } = sector(FRONT, { wing: 2 });
  one.wing.length = 1;
  one.wing[0].kit = one.wing[0].kit ?? { plan: {} };
  assert.equal(arrivalText(one).split(/\r?\n/)[1], 'FRONT LINE · THE HEGEMONY ATTACKS · AN ELITE WINGMAN FLIES WITH YOU');
  one.wing[0].kit = null; // one plain wingman left (on a surface leg, say, once the other is lost)
  assert.equal(arrivalText(one).split(/\r?\n/)[1], 'FRONT LINE · THE HEGEMONY ATTACKS · A WINGMAN FLIES WITH YOU');
});

test("a front line's wing arrives from the wing's own stream: the sim's other draws go on as without it", () => {
  const front = sector(FRONT).sim, solo = sector({ ...FRONT, kind: 'rival', wing: 0 }).sim;
  assert.equal(front.rng.next(), solo.rng.next());
});

test("the biggest field, a front line's with four wingmen, fits the sim's MAX_FIELD and the HUD's edge arrows", async () => {
  const { ARROWS } = await import('../src/ui/hud.js');
  const { MAX_HOSTILES } = await import('../src/sim/hostiles.js');
  const { MAX_FIELD } = await import('../src/sim/world.js');
  const { sim } = sector(FRONT, { wing: 4 });
  const start = sim.enemies.filter((e) => e.alive).length;
  let n = 0;
  while (sim.spawnEnemy('strafer', new Vector3(n * 40 - 200, 200, -300))) n++;
  const fliers = sim.enemies.filter((e) => e.alive && !e.mount && !e.grounded).length;
  assert.equal(start + n, sim.fieldMax, 'the field fills to its own cap');
  assert.ok(sim.fieldMax <= MAX_FIELD);
  assert.ok(ARROWS >= fliers + MAX_HOSTILES, `${ARROWS} arrows for ${fliers} fliers`);
});

test('a beacon in a front line adds its own wing, up to MAX_WING', () => {
  const { sim } = sector(FRONT, { wing: 2 });
  sim.player.consumables = [{ id: 'beacon', count: 1 }];
  sim.player.pick = 0;
  const before = sim.wing.length;
  const ev = run(sim, DT, () => controls(sim, { useConsumable: true }));
  assert.equal(typed(ev, 'consumableRefused').length, 0);
  assert.ok(sim.wing.length > before && sim.wing.length <= MAX_WING);
  assert.equal(new Set(sim.wing.map((w) => w.callsign)).size, sim.wing.length);
});

test("a beacon's wing warps out when its time is up, and leaves the front line's in place", () => {
  const { sim } = sector(FRONT, { wing: 2 });
  sim.player.consumables = [{ id: 'beacon', count: 1 }];
  sim.player.pick = 0;
  const front = sim.wing.map((w) => w.id);
  run(sim, DT, () => controls(sim, { useConsumable: true }));
  const added = sim.wing.filter((w) => w.beacon).length;
  assert.ok(added > 0);
  const out = run(sim, 41, () => controls(sim));
  assert.equal(typed(out, 'wingOut').length, added);
  for (const w of sim.wing) assert.ok(front.includes(w.id) && !w.beacon, 'only the front line\'s wing is left');
  assert.equal(sim.beacon, null);
});

test("a front line's wingman shot down is gone for the sector: none comes in his place", () => {
  const { sim } = sector(FRONT, { wing: 2 });
  landed(sim.wing);
  const [lost, ...kept] = sim.wing;
  lost.dmg.hull = 1;
  lost.dmg.shield = 0;
  sim.projectiles.spawn({ pos: lost.flight.position.clone().setY(lost.flight.position.y + lost.radius + 3), vel: new Vector3(0, -420, 0), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, 0.2, () => controls(sim));
  assert.equal(typed(ev, 'wingDown').length, 1);
  assert.deepEqual(sim.wing, kept);
  run(sim, 20, () => controls(sim));
  assert.deepEqual(sim.wing.map((w) => w.id), kept.map((w) => w.id));
});

test("a front line's wingman lost in space stays lost on the surface", () => {
  const { run0, sim: space } = sector(FRONT, { planet: true, wing: 2 });
  while (space.wing.length < 2) space.wing.push(...space.callWing({ elite: false }));
  const kept = space.wing.slice(1).map((w) => w.callsign);
  space.wing[0].alive = false;
  const surface = createSim({ ...sectorOptions(foldLeg(run0, space, 'surface')), ship: compact(7) });
  assert.deepEqual(surface.wing.map((w) => w.callsign), kept);
});

test('in a planet sector the front line\'s wing comes down with you and climbs out with you, with the hull it had; none joins later', () => {
  const { run0, sim: space } = sector(FRONT, { planet: true, wing: 2 });
  while (space.wing.length < 2) space.wing.push(...space.callWing({ elite: false })); // an elite arrival brings one
  run(space, 2, () => controls(space));
  space.wing[0].dmg.hull = 33;
  const pilots = (sim) => sim.wing.map((w) => [w.callsign, w.shipId, w.look]);
  const down = foldLeg(run0, space, 'surface');
  const surface = createSim({ ...sectorOptions(down), ship: compact(7) });
  assert.deepEqual(pilots(surface), pilots(space).filter((_, i) => space.wing[i].alive), 'the same pilots, and no new wing on the surface');
  assert.equal(surface.wing[0].dmg.hull, 33);
  const orbit = createSim({ ...sectorOptions(foldLeg(down, surface, 'orbit')), ship: compact(7) });
  assert.deepEqual(pilots(orbit), pilots(surface), 'and none in orbit');
  const cold = { ...run0, leg: 'orbit' };
  assert.equal(createSim({ ...sectorOptions(cold), ship: compact(7) }).wing.length, 0, 'an orbit leg built with no carry brings none');
});

/** Kill `e` with one overwhelming shot of `owner`'s from straight above; returns the step's events. */
function killBy(sim, e, owner) {
  landed(e);
  e.stun = 100;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner, life: 1, radius: 0.6 });
  const ev = [];
  for (let i = 0; i < 6 && e.alive; i++) {
    sim.step(DT, controls(sim));
    ev.push(...sim.drainEvents());
  }
  return ev;
}

test("in a front line the wing's kills pay you their full points, with no combo; in a solo sector a quarter", () => {
  for (const [territory, share] of [[FRONT, 1], [RIVAL, 0.25]]) {
    const { sim } = sector(territory);
    const e = sim.spawnEnemy('strafer', sim.player.flight.position.clone().add(new Vector3(0, 0, -300)));
    const score = sim.score, combo = sim.combo, window = sim.comboTimer;
    const kill = typed(killBy(sim, e, 'wing'), 'kill')[0];
    assert.equal(kill.by, 'wing');
    assert.equal(kill.combo, 1);
    assert.equal(sim.score - score, Math.round(POINTS.strafer * share), territory.kind);
    assert.equal(sim.combo, combo, 'the combo neither rises nor restarts');
    assert.ok(sim.comboTimer <= window);
  }
});

test('a cleared front line earns a point of standing on top of the usual; one not cleared earns none more', () => {
  const ended = (territory, cleared, frontsCleared = 0) => {
    const r = { ...createRun(3, [], 'wayfarer', 'compact'), territory, frontsCleared };
    const sim = { score: 0, kills: 0, defeated: {}, elites: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared, player: { consumables: [] } };
    return endRun(r, sim, { ...startingProgress(1), side: 'compact' }).progress.standing.compact?.points ?? 0;
  };
  assert.equal(ended(FRONT, true) - ended(RIVAL, true), 1);
  assert.equal(ended(FRONT, false), ended(RIVAL, false));
  assert.equal(ended(RIVAL, true, 2) - ended(RIVAL, true), 2, 'the fronts cleared before count too');
  const assisted = endRun({ ...createRun(3, [], 'wayfarer', 'compact'), territory: FRONT, frontsCleared: 2, assisted: true },
    { score: 0, kills: 0, defeated: {}, elites: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared: true, player: { consumables: [] } },
    { ...startingProgress(1), side: 'compact' });
  assert.equal(assisted.progress.standing.compact?.points ?? 0, 0, 'an assisted run earns no standing, its front lines none either');
});
