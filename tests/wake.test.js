// Wrecks wake (the creature expansion, §1): where the Bloom is, a ship that dies leaves a wreck the Bloom claims; its
// growth (a husk) creeps over it for WAKE_TIME and it rises as a fusion at WAKE_HULL of its toughness, unless the
// growth is shot away first. Capped a sector; a woken ship never wakes again and pays WAKE_SCORE of its points.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim, POINTS } from '../src/sim/world.js';
import { ROLE_STATS, strippable } from '../src/sim/ai.js';
import { fusionStats } from '../src/sim/fusion.js';
import { growthPlan } from '../src/gen/fusion.js';
import { createRng } from '../src/core/rng.js';
import { HUSK_SHARE, WAKE_CAP, WAKE_HULL, WAKE_SCORE, WAKE_TIME, wakeAs, wakesIn } from '../src/sim/wake.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { DT, controls, landed, placeAhead, run } from './simkit.js';
import { sideCopy } from '../src/sim/sides.js';
import { HULK_FADE, MAX_WRECK_HULKS } from '../src/sim/wreck.js';
import { dangerous, wakeText, wakingWrecks } from '../src/ui/hud.js';

const BORDER = Object.freeze({ kind: 'border', sides: ['hegemony', 'bloom'] });
const ofType = (events, type) => events.filter((e) => e.type === type);

/** A quiet belt sim flying for the Compact in a border with the Bloom (or `territory`), invincible, the rocks far off. */
function border({ territory = BORDER, seed = 5 } = {}) {
  const ship = shipStats({ ...startingProgress(1), side: 'compact' });
  const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), ship, raiders: 'hegemony' });
  sim.territory = territory;
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  for (const h of sim.hulks) h.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

/** A stunned ship of `role` `dist` ahead (`side` to the right), held there; landed. */
function target(sim, role, dist = 200, side = 0, opts = {}) {
  const e = landed(placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -dist), undefined, undefined, opts), dist, side));
  e.stun = 1000;
  return e;
}

/** One overwhelming bolt of `owner`'s into `ship` from above; the step's events. */
function kill(sim, ship, owner = 'player', side = null) {
  const from = ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 1e7, owner, side, life: 0.1, radius: 0.6 });
  return run(sim, DT * 2, () => controls(sim));
}
const husks = (sim) => sim.enemies.filter((e) => e.alive && e.role === 'husk');

test('the rules: only where the Bloom is, and only while a wave is fought', () => {
  assert.equal(wakesIn(BORDER, 'wave'), true);
  assert.equal(wakesIn({ kind: 'rival', sides: ['bloom'] }, 'wave'), true, "the Bloom's own space");
  assert.equal(wakesIn({ kind: 'rival', sides: ['hegemony'] }, 'wave'), false, "a rival's space, whatever creatures its field has");
  assert.equal(wakesIn({ kind: 'open', sides: ['rogue'] }, 'wave'), false);
  assert.equal(wakesIn(null, 'wave'), false);
  for (const phase of ['arrive', 'breather', 'boss', 'descend', 'surface', 'gate', 'raid', 'battle', 'escort']) assert.equal(wakesIn(BORDER, phase), false, phase);
});

test('who wakes, as what: no creature, boss, part, capital, fenced ship, freighter or woken ship', () => {
  assert.deepEqual(wakeAs({ role: 'dart', side: 'hegemony', fusion: null, taken: null }), { role: 'dart', host: 'hegemony' });
  assert.deepEqual(wakeAs({ role: 'gunboat', side: 'bloom', fusion: 'rogue', taken: null }), { role: 'gunboat', host: 'rogue' }, 'a fusion, as its host');
  assert.deepEqual(wakeAs({ role: 'dart', side: 'bloom', fusion: null, taken: { from: 'compact' } }), { role: 'dart', host: 'compact' }, 'a turned ship, as built');
  assert.deepEqual(wakeAs({ role: 'wingman', side: 'compact', wing: true, built: null }), { role: 'strafer', host: 'compact' });
  assert.deepEqual(wakeAs({ role: 'wingman', side: 'hegemony', wing: true, built: { role: 'dart', side: 'hegemony' } }), { role: 'dart', host: 'hegemony' });
  assert.equal(wakeAs({ role: 'dart', side: 'bloom', fusion: 'rogue', woken: true }), null, 'woken once');
  assert.equal(wakeAs({ role: 'skimmer', side: 'bloom' }), null);
  assert.equal(wakeAs({ role: 'leech', side: 'bloom' }), null);
  assert.equal(wakeAs({ role: 'carrier', side: 'rogue' }), null, 'a boss');
  assert.equal(wakeAs({ role: 'turret', side: 'rogue', mount: {} }), null, 'a part');
  assert.equal(wakeAs({ role: 'carrier', side: 'compact', capital: true }), null, 'a capital');
  assert.equal(wakeAs({ role: 'dart', side: 'rogue', fenced: true }), null, "a boss's fighter");
  assert.equal(wakeAs({ role: 'freighter', side: 'compact', freighter: true }), null);
  assert.equal(wakeAs({ role: 'flak', side: 'rogue', grounded: true }), null);
  assert.equal(wakeAs({ role: 'relay', side: 'rogue' }), null, 'a hostile satellite is no raider');
});

test('a small ship that dies in a border leaves growth where it died, which rises as a fusion of it after WAKE_TIME', () => {
  const sim = border();
  const e = target(sim, 'dart');
  const events = kill(sim, e);
  const at = ofType(events, 'explode')[0].pos;
  const [h] = husks(sim);
  assert.ok(h, 'a husk');
  assert.equal(h.side, 'bloom');
  assert.ok(h.flight.position.distanceTo(at) < 1e-6, 'where it died');
  assert.equal(ofType(events, 'wakeClaim').length, 1);
  assert.equal(sim.wakes, 1);
  run(sim, WAKE_TIME - 0.2, () => controls(sim));
  assert.ok(h.alive, 'still creeping');
  assert.ok(h.ai.creep > 0.9 && h.ai.creep < 1, `creep ${h.ai.creep}`);
  const rising = run(sim, 0.4, () => controls(sim));
  assert.equal(h.alive, false);
  const [rise] = ofType(rising, 'wakeRise');
  const risen = sim.enemies.find((x) => x.id === rise.id);
  assert.equal(risen.role, 'dart');
  assert.equal(risen.fusion, 'hegemony', 'a fusion of the side that built it');
  assert.equal(risen.side, 'bloom');
  assert.equal(risen.woken, true);
  assert.ok(risen.erratic, 'flying erratically');
  const full = fusionStats('dart', 'hegemony'), tough = sim.difficulty.hull;
  const d = risen.dmg;
  assert.ok(Math.abs(d.hullMax + d.fleshMax - WAKE_HULL * (full.hull + full.flesh) * tough) < 1e-6, 'at WAKE_HULL of its fused toughness');
  assert.ok(ofType(rising, 'despawn').some((x) => x.id === h.id));
});

test("where the Bloom isn't, nothing wakes", () => {
  for (const territory of [{ kind: 'rival', sides: ['hegemony'] }, { kind: 'open', sides: ['rogue'] }, null]) {
    const sim = border({ territory });
    kill(sim, target(sim, 'dart'));
    run(sim, DT * 3, () => controls(sim));
    assert.equal(husks(sim).length, 0, JSON.stringify(territory));
  }
});

test('shooting the growth during the creep destroys it: nothing rises, and it pays nothing', () => {
  const sim = border();
  kill(sim, target(sim, 'dart'));
  const [h] = husks(sim);
  assert.equal(h.dmg.hullMax, HUSK_SHARE * WAKE_HULL * (fusionStats('dart', 'hegemony').hull + fusionStats('dart', 'hegemony').flesh) * sim.difficulty.hull);
  run(sim, 2, () => controls(sim));
  const score = sim.score, kills = sim.kills;
  const events = kill(sim, h);
  assert.equal(h.alive, false);
  assert.equal(sim.score, score, 'no pay');
  assert.equal(sim.kills, kills, 'no kill counted');
  assert.equal(ofType(events, 'wakeStop').length, 1);
  const after = run(sim, WAKE_TIME, () => controls(sim));
  assert.equal(ofType(after, 'wakeRise').length, 0);
  assert.equal(husks(sim).length, 0, 'it never wakes again');
});

test('a big ship wakes from its wreck: the growth rides its largest hulk, which no Reaver may strip; shot, the wreck goes', () => {
  const sim = border();
  const e = target(sim, 'gunboat', 300);
  kill(sim, e);
  const [h] = husks(sim);
  const hulk = h.claim.hulk;
  assert.ok(hulk && sim.wreckHulks.includes(hulk), 'on a hulk of its wreck');
  assert.ok(hulk.radius === Math.max(...sim.wreckHulks.map((w) => w.radius)), 'its largest');
  assert.ok(h.radius > hulk.radius, 'a shot meets the growth before the hulk');
  assert.equal(strippable(hulk), false, "the Bloom's: no Reaver strips it");
  run(sim, 1, () => controls(sim));
  assert.ok(h.flight.position.distanceTo(hulk.pos) < 1e-6, 'riding the hulk as it drifts');
  kill(sim, h);
  assert.equal(hulk.alive, false, 'the wreck is destroyed with its growth');
  assert.ok(!sim.wreckHulks.includes(hulk));
});

test('a big wreck that rises takes its hulk with it', () => {
  const sim = border();
  kill(sim, target(sim, 'gunboat', 300));
  const [h] = husks(sim);
  const hulk = h.claim.hulk;
  const events = run(sim, WAKE_TIME + 0.2, () => controls(sim));
  const risen = sim.enemies.find((x) => x.id === ofType(events, 'wakeRise')[0]?.id);
  assert.equal(risen?.role, 'gunboat');
  assert.equal(hulk.alive, false);
});

test('a wreck a Reaver has stripped cannot wake', () => {
  // A hulk stripped before its claim begins: strip every hulk of the wreck the moment it breaks.
  const sim2 = border();
  const e2 = target(sim2, 'gunboat', 300);
  const from = e2.flight.position.clone().add(new Vector3(0, e2.radius + 3, 0));
  sim2.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 1e7, owner: 'player', life: 0.1, radius: 0.6 });
  for (let i = 0; i < 4 && e2.alive; i++) sim2.step(DT, controls(sim2));
  assert.equal(e2.alive, false);
  for (const w of sim2.wreckHulks) w.stripped = true;
  run(sim2, DT * 3, () => controls(sim2));
  assert.equal(husks(sim2).length, 0);
});

test('at most WAKE_CAP claims a sector', () => {
  const sim = border();
  for (let i = 0; i < WAKE_CAP + 2; i++) {
    kill(sim, target(sim, 'dart', 200 + 40 * i, 60 * i));
    run(sim, DT * 2, () => controls(sim));
  }
  assert.equal(husks(sim).length, WAKE_CAP);
  assert.equal(sim.wakes, WAKE_CAP);
});

test('creatures do not wake', () => {
  const sim = border();
  kill(sim, target(sim, 'skimmer'));
  run(sim, DT * 3, () => controls(sim));
  assert.equal(husks(sim).length, 0);
});

/** Rise a dart from its wreck in `sim`, returned. */
function risen(sim, role = 'dart', opts = {}) {
  kill(sim, target(sim, role, 200, 0, opts));
  const events = run(sim, WAKE_TIME + 0.2, () => controls(sim));
  const r = sim.enemies.find((x) => x.id === ofType(events, 'wakeRise')[0]?.id);
  assert.ok(r, 'it rose');
  r.stun = 1000;
  return r;
}

test('a woken ship never wakes again; a fusion that dies wakes once', () => {
  const sim = border();
  const r = risen(sim);
  kill(sim, r);
  run(sim, DT * 3, () => controls(sim));
  assert.equal(husks(sim).length, 0, 'woken once');
  const f = target(sim, 'dart', 200, 0, { host: 'rogue' });
  kill(sim, f);
  assert.equal(husks(sim).length, 1, 'a fusion wakes');
});

test('a woken ship pays WAKE_SCORE of its points and drops nothing, a rogue no bounty', () => {
  const sim = border();
  sim.territory = { kind: 'border', sides: ['rogue', 'bloom'] };
  let paid = 0;
  for (let i = 0; i < 6; i++) {
    sim.wakes = 0; // each a sector's first
    const rogue = target(sim, 'dart', 200, 0, { side: 'rogue' });
    assert.ok(rogue.plan.parts.some((p) => p.bounty), 'a rogue wears bounty rings');
    kill(sim, rogue);
    const rose = run(sim, WAKE_TIME + 0.2, () => controls(sim));
    const r = sim.enemies.find((x) => x.id === ofType(rose, 'wakeRise')[0]?.id);
    r.stun = 1000;
    assert.equal(r.fusion, 'rogue');
    assert.ok(!r.plan.parts.some((p) => p.bounty), 'its bounty rings do not come back');
    const pickups = sim.pickups.length, bounty = sim.bounty;
    const events = kill(sim, r);
    const [k] = ofType(events, 'kill');
    assert.equal(k.points, Math.round(POINTS.dart * WAKE_SCORE) * k.combo);
    assert.equal(sim.pickups.length, pickups, 'no drop');
    assert.equal(sim.bounty, bounty, 'no bounty');
    paid += k.points;
  }
  assert.ok(paid > 0);
});

test("your wingman's wreck wakes against you: a fusion of a strafer of your side, an enemy of the Bloom's, in its own hull", () => {
  const sim = border();
  const [w] = landed(sim.callWing({}));
  placeAhead(sim, w, 200);
  for (const x of sim.wing) x.stun = 1000; // its mate would shoot the growth away
  w.dmg.shield = 0;
  const plan = w.plan;
  const claimed = kill(sim, w, 'enemy', 'hegemony');
  assert.equal(w.alive, false);
  assert.equal(ofType(claimed, 'wakeClaim')[0]?.callsign, w.callsign, 'named on the HUD');
  const [h] = husks(sim);
  assert.ok(h, 'its wreck is claimed');
  const events = run(sim, WAKE_TIME + 0.2, () => controls(sim));
  const r = sim.enemies.find((x) => x.id === ofType(events, 'wakeRise')[0]?.id);
  assert.equal(r.role, 'strafer');
  assert.equal(r.fusion, 'compact');
  assert.equal(r.side, 'bloom');
  assert.ok(!sim.wing.includes(r), 'not in your wing');
  for (const p of plan.parts) assert.ok(r.plan.parts.some((q) => q.name === p.name && q.pos.every((v, i) => v === p.pos[i])), 'its own hull, overgrown');
  assert.ok(r.plan.parts.some((p) => p.material === 'flesh'));
});

test("a named pilot's wreck wakes as the ship, not the pilot: the woken ship carries no pilot", () => {
  const cast = castFor(newWar(4).campaign, 'compact');
  const sector = { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: null, territory: BORDER, pilots: { cast, due: [] } };
  for (let seed = 1; seed < 800; seed++) {
    const sim = createSim({ seed, environment: 'belt', sector, ship: shipStats({ ...startingProgress(1), side: 'compact' }) });
    if (!sim.waves[0][0]?.pilot) continue;
    sim.invincible = true;
    for (let i = 0; i < 40 / DT && !sim.enemies.some((x) => x.alive && x.pilot && !(x.arrival > 0)); i++) run(sim, DT, () => controls(sim));
    const e = sim.enemies.find((x) => x.alive && x.pilot);
    for (const o of sim.enemies) if (o !== e) o.stun = 1000;
    const record = e.pilot;
    const died = kill(sim, e);
    assert.equal(e.alive, false);
    assert.ok(ofType(died, 'pilotDown').some((x) => x.id === e.id), 'the pilot was downed as the ship fell');
    assert.ok(sim.pilotLog[record.id].downed, "the war's log has their fate");
    const h = husks(sim).find((x) => x.claim.of === e.id);
    assert.ok(h, 'its wreck is claimed');
    const events = run(sim, WAKE_TIME + 0.2, () => controls(sim));
    const r = sim.enemies.find((x) => x.id === ofType(events, 'wakeRise').find((ev) => ev.of === e.id)?.id);
    assert.ok(r, 'it rose');
    assert.equal(r.pilot ?? null, null, 'no pilot');
    assert.equal(r.callsign ?? null, null);
    assert.equal(r.kit ?? null, null);
    assert.equal(ofType(events, 'pilotArrive').length, 0, 'no pilot comes back with it');
    return;
  }
  assert.fail('no seed');
});

test('a wreck claimed in a wave belongs to that wave, and so does what rises', () => {
  const sector = { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: null, territory: BORDER };
  const sim = createSim({ seed: 3, environment: 'belt', sector, ship: shipStats({ ...startingProgress(1), side: 'compact' }) });
  sim.invincible = true;
  for (let i = 0; i < 40 / DT && !sim.enemies.some((x) => x.alive && x.wave === 0 && wakeAs(x) && !(x.arrival > 0)); i++) run(sim, DT, () => controls(sim));
  assert.equal(sim.phase, 'wave');
  for (const o of sim.enemies) o.stun = 1000;
  const e = sim.enemies.find((x) => x.alive && x.wave === 0 && wakeAs(x));
  kill(sim, e);
  const h = husks(sim).find((x) => x.claim.of === e.id);
  assert.equal(h.wave, 0, 'it holds its wave open');
  const events = run(sim, WAKE_TIME + 0.2, () => controls(sim));
  const r = sim.enemies.find((x) => x.id === ofType(events, 'wakeRise').find((ev) => ev.of === e.id)?.id);
  assert.equal(r.wave, 0);
});

test("a claim on a wave's last kill holds that wave open: its growth begins and its ship rises in it", () => {
  const sector = { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: null, territory: BORDER };
  const sim = createSim({ seed: 3, environment: 'belt', sector, ship: shipStats({ ...startingProgress(1), side: 'compact' }) });
  sim.invincible = true;
  for (const w of sim.waves) {
    w.splice(1); // each wave one ship that can wake
    Object.assign(w[0], { role: 'dart', count: 1 });
  }
  for (let i = 0; i < 40 / DT && !sim.enemies.some((x) => x.alive && x.wave === 0 && !(x.arrival > 0)); i++) run(sim, DT, () => controls(sim));
  const e = sim.enemies.find((x) => x.alive && x.wave === 0);
  e.stun = 1000;
  kill(sim, e);
  assert.equal(sim.phase, 'wave', 'not cleared under a claim');
  assert.equal(sim.waveIndex, 0);
  const h = husks(sim).find((x) => x.claim.of === e.id);
  assert.equal(h?.wave, 0, 'begun in its wave');
  const events = run(sim, WAKE_TIME + 0.2, () => controls(sim));
  const r = sim.enemies.find((x) => x.id === ofType(events, 'wakeRise').find((ev) => ev.of === e.id)?.id);
  assert.ok(r, 'it rose');
  assert.equal(sim.phase, 'wave', 'risen in its wave, which it holds open');
  assert.equal(sim.waveIndex, 0);
  assert.equal(r.wave, 0);
});

test('a claimed hulk outlasts the oldest-first fade of a crowd of wrecks', () => {
  const sim = border();
  kill(sim, target(sim, 'gunboat', 300));
  const [h] = husks(sim);
  const hulk = h.claim.hulk;
  sim.wakes = WAKE_CAP; // no more claims
  for (let i = 0; sim.wreckHulks.length <= MAX_WRECK_HULKS; i++) kill(sim, target(sim, 'gunboat', 300 + 60 * i, 90 * (i + 1)));
  run(sim, HULK_FADE + 0.5, () => controls(sim));
  assert.equal(hulk.alive, true, 'not faded under its growth');
  assert.equal(h.alive, true);
});

test('a claim whose wreck goes from under it ends quietly and gives its slot back', () => {
  const sim = border();
  kill(sim, target(sim, 'gunboat', 300));
  const [h] = husks(sim);
  const wakes = sim.wakes;
  h.claim.hulk.life = DT; // faded (or crushed, or eaten)
  const events = run(sim, DT * 3, () => controls(sim));
  assert.equal(h.alive, false);
  assert.ok(ofType(events, 'despawn').some((x) => x.id === h.id));
  assert.equal(ofType(events, 'explode').filter((x) => x.id === h.id).length, 0, 'no blast');
  assert.equal(ofType(events, 'wakeStop').length, 0, 'nothing stopped it');
  assert.equal(ofType(events, 'wakeRise').length, 0);
  assert.equal(sim.wakes, wakes - 1, 'its slot back');
});

test('a debug clearance leaves nothing to claim, a claim noted the step before included', () => {
  const sim = border();
  const e = target(sim, 'dart');
  const from = e.flight.position.clone().add(new Vector3(0, e.radius + 3, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 1e7, owner: 'player', life: 0.1, radius: 0.6 });
  for (let i = 0; i < 4 && e.alive; i++) sim.step(DT, controls(sim));
  assert.equal(e.alive, false);
  assert.equal(husks(sim).length, 0, 'noted, not yet begun');
  sim.killAllEnemies();
  run(sim, DT * 3, () => controls(sim));
  assert.equal(husks(sim).length, 0);
  assert.equal(sim.wakes, 0);
});

test('nothing wakes in the arrival', () => {
  const sector = { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: null, territory: BORDER };
  const sim = createSim({ seed: 3, environment: 'belt', sector, ship: shipStats({ ...startingProgress(1), side: 'compact' }) });
  assert.equal(sim.phase, 'arrive');
  kill(sim, target(sim, 'dart'));
  run(sim, DT * 3, () => controls(sim));
  assert.equal(husks(sim).length, 0);
});

test('a woken ship is in the shots\' foe lists from the step it rises (the broad phase)', () => {
  const sim = border();
  kill(sim, target(sim, 'dart'));
  const [h] = husks(sim);
  h.flight.position.set(0, 0, -200).add(sim.player.flight.position); // ahead
  while (h.ai.creep + DT / WAKE_TIME < 1 - 1e-9) run(sim, DT, () => controls(sim)); // the step before it rises
  assert.ok(h.alive);
  // A bolt crossing where it stands during the step it rises.
  const at = h.flight.position.clone();
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -600, 0), damage: 1, owner: 'player', life: 0.1, radius: 0.6 });
  sim.step(DT, controls(sim));
  const events = sim.drainEvents();
  const [rise] = ofType(events, 'wakeRise');
  assert.ok(rise, 'it rose this step');
  assert.ok(ofType(events, 'hit').some((x) => x.targetId === rise.id), 'the bolt met it');
});

test('deterministic: two sims break and wake alike', () => {
  const go = () => {
    const sim = border({ seed: 11 });
    kill(sim, target(sim, 'gunboat', 300));
    kill(sim, target(sim, 'dart', 200, 80));
    const events = run(sim, WAKE_TIME + 0.5, () => controls(sim));
    return JSON.stringify(sim.enemies.filter((e) => e.alive).map((e) => [e.role, e.fusion, e.flight.position.toArray().map((v) => v.toFixed(4))]).concat(ofType(events, 'wakeRise')));
  };
  assert.equal(go(), go());
});

test('the husk is a creature of the Bloom with a role of its own, moored (outside the field\'s room), gunless', () => {
  const r = ROLE_STATS.husk;
  assert.equal(r.class, 'creature');
  assert.equal(r.creature, true);
  assert.equal(r.moored, true);
  assert.equal(r.fireInterval, Infinity);
});

test("the growth's look: a knot of flesh and veins inside its radius, deterministic", () => {
  for (let seed = 0; seed < 20; seed++) {
    const radius = 1 + seed * 0.7, p = growthPlan(createRng(seed), radius);
    assert.equal(p.role, 'husk');
    assert.equal(p.radius, radius);
    assert.ok(p.parts.some((q) => q.material === 'flesh') && p.parts.some((q) => q.material === 'vein'));
    for (const q of p.parts) assert.ok(Math.hypot(...q.pos) + Math.max(...q.size) / 2 <= radius + 1e-9, `${q.name} inside`);
    assert.deepEqual(growthPlan(createRng(seed), radius), p);
  }
});

test('the HUD: a claim, a rise and a stop say so; each waking wreck is marked with its seconds left, nearest first, and its arrow warns', () => {
  assert.equal(wakeText({ type: 'wakeClaim', callsign: null }), 'WRECK WAKING · SHOOT THE GROWTH');
  assert.equal(wakeText({ type: 'wakeClaim', callsign: 'VIPER' }), "VIPER'S WRECK WAKING · SHOOT THE GROWTH");
  assert.equal(wakeText({ type: 'wakeRise' }), 'WRECK WOKEN');
  assert.equal(wakeText({ type: 'wakeStop', by: 'player' }), 'WAKE STOPPED');
  assert.equal(wakeText({ type: 'wakeStop', by: 'wing' }), 'WAKE STOPPED');
  assert.equal(wakeText({ type: 'wakeStop', by: null }), null, "a rival's fire, or its wreck gone: no word");
  const sim = border();
  kill(sim, target(sim, 'dart', 400));
  kill(sim, target(sim, 'dart', 200, 30));
  run(sim, 1, () => controls(sim));
  const marks = wakingWrecks(sim);
  assert.equal(marks.length, 2);
  assert.ok(marks[0].ship.flight.position.distanceTo(sim.player.flight.position) < marks[1].ship.flight.position.distanceTo(sim.player.flight.position), 'nearest first');
  assert.equal(marks[1].left, Math.ceil(WAKE_TIME * (1 - marks[1].ship.ai.creep)));
  assert.ok(marks.every((m) => m.left > 0 && m.left <= WAKE_TIME));
  assert.ok(dangerous(marks[0].ship), 'its edge arrow warns');
});

test('debug: a ship wrecked for the Bloom is claimed anywhere in space, past the cap', () => {
  const sim = border({ territory: { kind: 'rival', sides: ['hegemony'] } });
  sim.wakes = WAKE_CAP;
  const e = target(sim, 'gunboat', 300);
  sim.wakeWreck(e);
  assert.equal(e.alive, false);
  run(sim, DT * 2, () => controls(sim));
  assert.equal(husks(sim).length, 1);
  assert.equal(sim.score, 0, 'unscored');
});

test("the Bloom's page says how wrecks wake, and how to stop one", () => {
  const { fights } = sideCopy('bloom');
  assert.match(fights, /wreck/);
  assert.match(fights, /fusion/);
  assert.match(fights, /shoot the glowing growth/i);
});
