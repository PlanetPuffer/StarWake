// The upgrades only one navy's capital has: the Compact's Shelter and Pull-back (src/sim/capitalown.js; the capital tab's
// design, "Upgrades of its own"): when each works, when not, and what comes of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { hullGap } from '../src/sim/boss.js';
import { PULL_HULL, SHELTER_RATE, SHELTER_REACH, nearestBay } from '../src/sim/capitalown.js';
import { bayOpen, docksOf } from '../src/sim/landing.js';
import { endRun, sectorOptions } from '../src/sim/run.js';
import { TRUST } from '../src/sim/story.js';
import { messageFor } from '../src/ui/messages.js';
import { battleSector, capitalsOf, launched } from './battlekit.js';
import { squadron } from './baykit.js';
import { DT, controls, run } from './simkit.js';

const BOTH = ['shelter', 'pullback'];
/** A squadron sector beside the Meridian with `own` upgrades, its waves held off, you no longer invincible. */
function beside(own = BOTH, over = {}) {
  const sim = squadron({ own, ...over });
  sim.invincible = false;
  return sim;
}
/** A fleet battle past its opening, the same; the enemy's shells and ships leave you be until a hit is dealt by hand. */
function inBattle(own = BOTH) {
  const sim = launched(battleSector({ own }));
  sim.player.guard = 0;
  sim.drainEvents();
  return sim;
}
/** You put `off` from your capital's flank, still, toward its bow. */
function putAt(sim, off) {
  const { cap } = sim.home, f = sim.player.flight;
  f.position.copy(cap.flight.position).add(new Vector3(off, 0, -40).applyQuaternion(cap.flight.quaternion));
  f.velocity.set(0, 0, 0);
}
/** A bolt of `damage` into you, bare; every event of the few steps after. */
function hit(sim, damage) {
  sim.invincible = false;
  sim.player.guard = 0;
  sim.player.dmg.shield = 0;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage, owner: 'enemy', life: 1, radius: 0.6 });
  return run(sim, DT * 3, () => controls(sim));
}
const HUGE = 1e6;
const count = (events, type) => events.filter((e) => e.type === type).length;

test('Pull-back: a hit that would destroy you leaves you alive, in the glide into the nearest bay, once a sector', () => {
  const sim = beside(), { player } = sim;
  putAt(sim, 1500);
  const near = nearestBay(sim.capitals, 'compact', player.flight.position), events = hit(sim, HUGE);
  assert.ok(player.alive);
  assert.equal(count(events, 'pulledBack'), 1);
  assert.equal(count(events, 'landing'), 1);
  assert.equal(count(events, 'playerDestroyed'), 0);
  assert.equal(count(events, 'blink'), 1, 'its flash, where you were and where you are');
  assert.equal(player.dmg.hull, PULL_HULL * player.dmg.hullMax);
  assert.deepEqual([player.landing.phase, player.landing.bay], ['glide', near.bay]);
  assert.equal(sim.landings, 1, 'a landing as any');
  assert.ok(hullGap(sim.home.cap, player.flight.position) < 60, 'at the bay');
  assert.ok(run(sim, 3, () => controls(sim)).some((e) => e.type === 'landed'));
  assert.equal(player.landing.phase, 'aboard');
  assert.ok(sim.launch());
  run(sim, 3, () => controls(sim));
  putAt(sim, 1500);
  const again = hit(sim, HUGE);
  assert.ok(!player.alive, 'once');
  assert.equal(count(again, 'playerDestroyed'), 1);
});

test('Pull-back: without it, or as another hit you live through, nothing of it', () => {
  const bare = beside([]);
  putAt(bare, 600);
  hit(bare, HUGE);
  assert.ok(!bare.player.alive);
  const sim = beside();
  putAt(sim, 600);
  const events = hit(sim, sim.player.dmg.hullMax * 0.5);
  assert.equal(count(events, 'pulledBack'), 0);
  assert.equal(sim.player.landing, null);
});

test('Pull-back answers a crash and a drain as it does a shot, a second hit in the same step with it', () => {
  const thin = (sim) => Object.assign(sim.player.dmg, { shield: 0, hull: 0.01 });
  const crash = inBattle(['pullback']), { theirs } = capitalsOf(crash), f = crash.player.flight;
  crash.invincible = false;
  thin(crash);
  f.position.copy(theirs.flight.position).add(new Vector3(0, 400, 0));
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(0, -1, 0));
  let events = [];
  for (let i = 0; i < 600 && count(events, 'pulledBack') === 0 && crash.player.alive; i++) {
    crash.player.guard = hullGap(theirs, f.position) > 15 ? 1 : 0; // nothing but the hull meets you
    f.velocity.set(0, -140, 0);
    events = run(crash, DT, () => controls(crash, { boost: true }));
    thin(crash);
  }
  assert.equal(count(events, 'pulledBack'), 1, 'a crash into the other capital');
  assert.ok(crash.player.alive);

  const leeched = beside(['pullback']);
  putAt(leeched, 900);
  thin(leeched);
  const leech = leeched.spawnEnemy('leech', leeched.player.flight.position.clone().add(new Vector3(0, 2, 3)));
  leech.arrival = 0;
  leech.latch = { host: leeched.player, offset: new Vector3(0, 2, 3) };
  events = run(leeched, 0.5, () => controls(leeched));
  assert.equal(count(events, 'pulledBack'), 1, 'a leech');
  assert.ok(leeched.player.alive);
  assert.ok(leech.latch?.host !== leeched.player, 'and it lets go');

  const two = beside(['pullback']);
  putAt(two, 900);
  two.player.dmg.shield = 0;
  for (const x of [-0.2, 0.2]) two.projectiles.spawn({ pos: two.player.flight.position.clone().add(new Vector3(x, 0, -3)), vel: new Vector3(0, 0, 300), damage: HUGE, owner: 'enemy', life: 1, radius: 0.6 });
  two.player.guard = 0;
  run(two, 0.2, () => controls(two));
  assert.ok(two.player.alive, 'two at once are one');
});

test('Pull-back in a battle: from anywhere, to a bay that works; with none, or the ship falling or still jumping in, you are shot down and it is not spent', () => {
  const far = inBattle();
  putAt(far, 1700);
  hit(far, HUGE);
  assert.ok(far.player.alive && far.player.landing, 'from the other capital');

  const bays = (sim) => sim.home.cap.parts.filter((p) => p.role === 'bay');
  const some = inBattle();
  putAt(some, 700);
  const first = nearestBay(some.capitals, 'compact', some.player.flight.position).bay, at = docksOf(some.home.cap.plan).indexOf(first);
  for (const p of bays(some)) if (p.mount.bay === at) p.alive = false;
  assert.ok(!bayOpen(some.home.cap, at));
  hit(some, HUGE);
  assert.ok(some.player.alive);
  assert.notEqual(some.player.landing.bay, first, 'the next one');

  for (const [why, spoil] of [
    ['its bays broken', (sim) => bays(sim).forEach((p) => { p.alive = false; })],
    ['its core bare', (sim) => { sim.home.cap.core = { alive: true }; }],
    ['closed', (sim) => { sim.home.cap.closed = true; }],
    ['jumping in', (sim) => { sim.home.cap.arrival = 1; }],
  ]) {
    const sim = inBattle();
    putAt(sim, 700);
    spoil(sim);
    assert.equal(nearestBay(sim.capitals, 'compact', sim.player.flight.position), null, why);
  }
  const none = inBattle();
  putAt(none, 700);
  bays(none).forEach((p) => { p.alive = false; });
  hit(none, HUGE);
  assert.ok(!none.player.alive);
  assert.ok(!none.player.perkUses.pullback, 'not spent');
});

test('Pull-back: a ship that falls between the hit and the bay leaves you where you were, alive', () => {
  const sim = beside(['pullback']);
  putAt(sim, 700);
  sim.player.guard = 0;
  sim.player.dmg.shield = 0;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: HUGE, owner: 'enemy', life: 1, radius: 0.6 });
  for (let i = 0; i < 5 && !sim.player.perkUses.pullback; i++) sim.step(DT, controls(sim));
  sim.home.cap.closed = true;
  const was = sim.player.flight.position.clone(), events = run(sim, 0.1, () => controls(sim));
  assert.ok(sim.player.alive);
  assert.equal(sim.player.landing, null);
  assert.ok(sim.player.flight.position.distanceTo(was) < 30, 'not at the ship');
  assert.equal(count(events, 'pulledBack'), 0, 'and nothing says you are');
});

test('a hit past the edge of the arena: in the bay you are told to turn back no more', () => {
  const sim = beside(['pullback']);
  putAt(sim, 700);
  sim.player.outside = true;
  hit(sim, HUGE);
  run(sim, 3, () => controls(sim));
  assert.equal(sim.player.landing.phase, 'aboard');
  assert.equal(sim.player.outside, false);
});

test('never two for one hit: Second wind and a mate who would come for you wait for a hit you live through', () => {
  const sim = beside(['pullback'], { mates: 1 }), d = sim.player.dmg;
  const mate = sim.wing.find((w) => w.mate);
  mate.mate.trust = TRUST.most;
  const comes = beside([], { mates: 1 }); // the same mate, a hit you live through: they do come
  comes.wing.find((w) => w.mate).mate.trust = TRUST.most;
  putAt(comes, 700);
  hit(comes, comes.player.dmg.hullMax * 0.8);
  assert.ok(comes.player.perkUses.rescue);
  sim.ship.secondWind = 0.2;
  putAt(sim, 700);
  hit(sim, HUGE);
  assert.equal(d.shield, 0, 'no shield with it');
  assert.ok(!sim.player.perkUses.secondWind && !sim.player.perkUses.rescue, 'both kept');
  run(sim, 3, () => controls(sim));
  sim.launch();
  run(sim, 2.5, () => controls(sim));
  hit(sim, 0.5);
  assert.ok(sim.player.perkUses.secondWind, 'the next hit has it');
});

test('a squadron mate is not pulled back, and no death of yours is counted', () => {
  const sim = beside(['pullback'], { mates: 1 }), mate = sim.wing.find((w) => w.mate);
  putAt(sim, 700);
  sim.projectiles.spawn({ pos: mate.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: HUGE, owner: 'enemy', life: 1, radius: 0.6 });
  const events = run(sim, 0.2, () => controls(sim));
  assert.ok(!mate.alive);
  assert.equal(count(events, 'pulledBack'), 0);
  hit(sim, HUGE);
  assert.ok(Object.values(sim.pilotLog).every((l) => !l.killedYou));
  assert.equal(sim.flawless, false, 'the hurt is real');
});

/** Seconds for your bare shield to be whole, after a hit, held `off` the capital. */
function refill(sim, off) {
  const d = sim.player.dmg;
  d.shield = 0;
  d.regenTimer = d.regenDelay;
  for (let t = 0; t < 60; t += DT) {
    if (d.shield >= d.shieldMax) return t;
    putAt(sim, off);
    sim.player.guard = 1;
    sim.step(DT, controls(sim));
  }
  return Infinity;
}

test('Shelter: near the ship the wait and the recharge run twice as fast, no further off, and not without it', () => {
  const plain = refill(beside([]), 300), near = refill(beside(), 300), far = refill(beside(), SHELTER_REACH + 400);
  assert.ok(Math.abs(plain / near - SHELTER_RATE) < 0.05, `${plain} s to ${near} s`);
  assert.ok(Math.abs(far - plain) < 2 * DT, `far off ${far} s`);
});

test('Shelter goes with the ship, works with its bays broken, and does not add to Steady supply', () => {
  const gone = beside();
  gone.home.cap.closed = true;
  assert.ok(Math.abs(refill(gone, 300) - refill(beside([]), 300)) < 2 * DT, 'closed to you');
  const sim = beside();
  sim.ship.modules.steady = 1.2;
  sim.player.modules = [{ id: 'repair', slot: 0, active: 100, cooldown: 0, stats: { amount: 0, duration: 1, cooldown: 1 } }];
  sim.player.dmg.shield = 0;
  putAt(sim, 300);
  run(sim, 2 * DT, () => controls(sim));
  assert.equal(sim.player.dmg.regenRate, sim.player.regenRate * SHELTER_RATE, 'the better of the two');
  const battle = inBattle();
  battle.home.cap.parts.filter((p) => p.role === 'bay').forEach((p) => { p.alive = false; });
  battle.player.dmg.shield = 0;
  putAt(battle, 300);
  battle.player.guard = 1;
  run(battle, 2 * DT, () => controls(battle));
  assert.equal(battle.player.dmg.regenRate, battle.player.regenRate * SHELTER_RATE, 'no bay');
});

test('Shelter with no shield does nothing; a hull that mends does so at its own pace', () => {
  const mended = (own) => {
    const sim = beside(own), d = sim.player.dmg;
    d.mend = { rate: 1, wait: 0 };
    d.shieldMax = d.shield = 0;
    d.hull = d.hullMax / 2;
    putAt(sim, 300);
    return [run(sim, 1, () => controls(sim)), d.hull];
  };
  const [events, hull] = mended(BOTH);
  assert.equal(count(events, 'sheltered'), 0);
  assert.equal(hull, mended([])[1]);
});

test('Shelter is said once a sector, as it first has a shield to bring back', () => {
  const sim = beside();
  const said = [];
  for (let i = 0; i < 2; i++) {
    sim.player.dmg.shield = 0;
    sim.player.dmg.regenTimer = 0;
    putAt(sim, 300);
    said.push(...run(sim, 1, () => controls(sim)).filter((e) => e.type === 'sheltered'));
  }
  assert.equal(said.length, 1);
});

test('both are said in the comms, never in the middle of the screen', () => {
  const sim = beside();
  for (const [type, says] of [['pulledBack', 'SHOT DOWN · OUR CAPITAL PULLED YOU INTO ITS BAY'], ['sheltered', 'NEAR OUR CAPITAL · YOUR SHIELD COMES BACK FASTER']]) {
    const m = messageFor({ type, capital: sim.home.cap.id }, sim);
    assert.deepEqual(Object.keys(m), ['news'], type);
    assert.equal(m.news.text, says);
  }
});
