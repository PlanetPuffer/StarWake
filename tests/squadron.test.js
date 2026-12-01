// A squadron sector (the sector mix, which replaced the sides design's front line, §3): your side's wing, two to four
// wingmen, flies the whole sector with you against one rival's larger waves, down to a planet's surface and back,
// defending your space or attacking into the rival's; its kills pay you in full (no combo), and clearing it earns a
// point of standing on top.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRun, endRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { POINTS, createSim } from '../src/sim/world.js';
import { MAX_WING, eliteCount } from '../src/sim/wing.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { arrivalText, rosterRows } from '../src/ui/hud.js';
import { SOLO } from '../src/sim/sectormix.js';
import { DT, controls, landed, run } from './simkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const HEGEMONY_SPACE = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
/** A squadron's defence of your space against the Hegemony, its attack into the Hegemony's space, and a solo sector there. */
const DEFENCE = Object.freeze({ territory: Object.freeze({ kind: 'yours', sides: ['hegemony'] }), mix: Object.freeze({ kind: 'squadron', role: 'defence', wing: 3 }) });
const ATTACK = Object.freeze({ territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'squadron', role: 'attack', wing: 3 }) });
const RIVAL = Object.freeze({ territory: HEGEMONY_SPACE, mix: SOLO });
const compact = (seed) => shipStats({ ...startingProgress(seed), side: 'compact' });

/**
 * Sector `number` of a Compact run, held by `territory` and of `mix` (a squadron's wing `wing` in place of its own): its
 * first leg (a planet sector's space leg with `planet`), invincible.
 */
function sector({ territory, mix }, { number = 3, planet = false, seed = 7, wing } = {}) {
  const m = wing === undefined ? mix : { ...mix, wing };
  const run0 = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: number, planet, twist: null, territory, mix: m };
  const sim = createSim({ ...sectorOptions(run0), ship: compact(seed) });
  sim.invincible = true;
  return { run0, sim };
}

/** The wing a squadron of `count` brings: `count`, or eliteCount of it for an elite arrival (see planWing). */
const wingOf = (sim, count) => (sim.wing.some((w) => w.kit) ? eliteCount(count) : count);

test("a squadron arrives with its wing beside you, on your side, staying the sector, in your space or the rival's; a solo sector has none", () => {
  for (const [held, count] of [[DEFENCE, 2], [DEFENCE, 3], [DEFENCE, 4], [ATTACK, 2], [ATTACK, 4]]) {
    const { sim } = sector(held, { wing: count });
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
  const { sim } = sector(DEFENCE);
  const n = sim.wing.length;
  run(sim, 60, () => controls(sim));
  assert.equal(sim.wing.length, n, 'still with you a minute in');
  assert.equal(sector(RIVAL).sim.wing.length, 0);
});

test("a squadron says itself as you arrive: a defence and who attacks, or an attack and whose space, and the wing", () => {
  const plain = (held) => {
    for (let seed = 1; seed < 40; seed++) {
      const { sim } = sector(held, { seed });
      if (!sim.wing[0].kit) return sim;
    }
    return null;
  };
  assert.equal(arrivalText(plain(DEFENCE)).split(/\r?\n/)[1], 'SQUADRON · DEFENCE · THE HEGEMONY ATTACKS · 3 WINGMEN FLY WITH YOU');
  assert.equal(arrivalText(plain(ATTACK)).split(/\r?\n/)[1], 'SQUADRON · ATTACK · INTO HEGEMONY SPACE · 3 WINGMEN FLY WITH YOU');
  assert.equal(arrivalText(sector(RIVAL).sim).split(/\r?\n/).length, 1, 'a solo sector says nothing more');
  const { sim: one } = sector(DEFENCE, { wing: 2 });
  one.wing.length = 1;
  one.wing[0].kit = one.wing[0].kit ?? { plan: {} };
  assert.equal(arrivalText(one).split(/\r?\n/)[1], 'SQUADRON · DEFENCE · THE HEGEMONY ATTACKS · AN ELITE WINGMAN FLIES WITH YOU');
  one.wing[0].kit = null; // one plain wingman left (on a surface leg, say, once the other is lost)
  assert.equal(arrivalText(one).split(/\r?\n/)[1], 'SQUADRON · DEFENCE · THE HEGEMONY ATTACKS · A WINGMAN FLIES WITH YOU');
});

test("a squadron's wing arrives from the wing's own stream: the sim's other draws go on as without it", () => {
  const flown = sector(ATTACK).sim, solo = sector(RIVAL).sim;
  assert.equal(flown.rng.next(), solo.rng.next());
});

test("the biggest field, a squadron's with four wingmen, fits the sim's MAX_FIELD and the HUD's edge arrows", async () => {
  const { ARROWS } = await import('../src/ui/hud.js');
  const { MAX_HOSTILES } = await import('../src/sim/hostiles.js');
  const { MAX_FIELD } = await import('../src/sim/world.js');
  const { sim } = sector(DEFENCE, { wing: 4 });
  const start = sim.enemies.filter((e) => e.alive).length;
  let n = 0;
  while (sim.spawnEnemy('strafer', new Vector3(n * 40 - 200, 200, -300))) n++;
  const fliers = sim.enemies.filter((e) => e.alive && !e.mount && !e.grounded).length;
  assert.equal(start + n, sim.fieldMax, 'the field fills to its own cap');
  assert.ok(sim.fieldMax <= MAX_FIELD);
  assert.ok(ARROWS >= fliers + MAX_HOSTILES, `${ARROWS} arrows for ${fliers} fliers`);
});

test('a beacon in a squadron sector adds its own wing, up to MAX_WING', () => {
  const { sim } = sector(DEFENCE, { wing: 2 });
  sim.player.consumables = [{ id: 'beacon', count: 1 }];
  sim.player.pick = 0;
  const before = sim.wing.length;
  const ev = run(sim, DT, () => controls(sim, { useConsumable: true }));
  assert.equal(typed(ev, 'consumableRefused').length, 0);
  assert.ok(sim.wing.length > before && sim.wing.length <= MAX_WING);
  assert.equal(new Set(sim.wing.map((w) => w.callsign)).size, sim.wing.length);
});

test("a beacon's wing warps out when its time is up, and leaves the squadron's in place", () => {
  const { sim } = sector(DEFENCE, { wing: 2 });
  sim.player.consumables = [{ id: 'beacon', count: 1 }];
  sim.player.pick = 0;
  const own = sim.wing.map((w) => w.id);
  run(sim, DT, () => controls(sim, { useConsumable: true }));
  const added = sim.wing.filter((w) => w.beacon).length;
  assert.ok(added > 0);
  const out = run(sim, 41, () => controls(sim));
  assert.equal(typed(out, 'wingOut').length, added);
  for (const w of sim.wing) assert.ok(own.includes(w.id) && !w.beacon, 'only the squadron\'s wing is left');
  assert.equal(sim.beacon, null);
});

test("a squadron's wingman shot down is gone for the sector: none comes in his place", () => {
  const { sim } = sector(DEFENCE, { wing: 2 });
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

test("a squadron's wingman lost in space stays lost on the surface", () => {
  const { run0, sim: space } = sector(DEFENCE, { planet: true, wing: 2 });
  while (space.wing.length < 2) space.wing.push(...space.callWing({ elite: false }));
  const kept = space.wing.slice(1).map((w) => w.callsign);
  space.wing[0].alive = false;
  const surface = createSim({ ...sectorOptions(foldLeg(run0, space, 'surface')), ship: compact(7) });
  assert.deepEqual(surface.wing.map((w) => w.callsign), kept);
});

test('in a planet sector the squadron\'s wing comes down with you and climbs out with you, with the hull it had; none joins later', () => {
  const { run0, sim: space } = sector(DEFENCE, { planet: true, wing: 2 });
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

test("in a squadron sector, defence or attack, the wing's kills pay you their full points, with no combo; in a solo sector a quarter", () => {
  for (const [held, share] of [[DEFENCE, 1], [ATTACK, 1], [RIVAL, 0.25]]) {
    const { sim } = sector(held);
    const e = sim.spawnEnemy('strafer', sim.player.flight.position.clone().add(new Vector3(0, 0, -300)));
    const score = sim.score, combo = sim.combo, window = sim.comboTimer;
    const kill = typed(killBy(sim, e, 'wing'), 'kill')[0];
    assert.equal(kill.by, 'wing');
    assert.equal(kill.combo, 1);
    assert.equal(sim.score - score, Math.round(POINTS.strafer * share), held.mix.role ?? 'solo');
    assert.equal(sim.combo, combo, 'the combo neither rises nor restarts');
    assert.ok(sim.comboTimer <= window);
  }
});

test('a cleared squadron sector, defence or attack, earns a point of standing on top of the usual; one not cleared earns none more', () => {
  const ended = ({ territory, mix }, cleared, squadronsCleared = 0) => {
    const r = { ...createRun(3, [], 'wayfarer', 'compact'), territory, mix, squadronsCleared };
    const sim = { score: 0, kills: 0, defeated: {}, elites: {}, sideDefeats: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared, player: { consumables: [] } };
    return endRun(r, sim, { ...startingProgress(1), side: 'compact' }).progress.standing.compact?.points ?? 0;
  };
  for (const held of [DEFENCE, ATTACK]) {
    assert.equal(ended(held, true) - ended(RIVAL, true), 1, held.mix.role);
    assert.equal(ended(held, false), ended(RIVAL, false), held.mix.role);
  }
  assert.equal(ended(RIVAL, true, 2) - ended(RIVAL, true), 2, 'the squadrons cleared before count too');
  const assisted = endRun({ ...createRun(3, [], 'wayfarer', 'compact'), ...DEFENCE, squadronsCleared: 2, assisted: true },
    { score: 0, kills: 0, defeated: {}, elites: {}, sideDefeats: {}, chips: 0, stowed: {}, bounty: 0, rescue: 0, cleared: true, player: { consumables: [] } },
    { ...startingProgress(1), side: 'compact' });
  assert.equal(assisted.progress.standing.compact?.points ?? 0, 0, 'an assisted run earns no standing, its squadrons none either');
});
