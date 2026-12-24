// Paying for repairs to your capital in a fleet battle (the fleet war design §9.1): what may be bought and when, prices,
// the time it takes, what comes back and at what strength, how the enemy stops it, and every state that ends it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bayModel, bayOpen, mendAboard, mendPrice } from '../src/sim/landing.js';
import { LOST_BACK, MENDING, PATCH, REPAIRS, REPAIRS_MOST, repairJobs, repairName, worthOf } from '../src/sim/battlerepairs.js';
import { open, stepsOf, works } from '../src/sim/capitalraid.js';
import { defencesDown, gunScale } from '../src/sim/battle.js';
import { GUN_FLOOR } from '../src/sim/capitalfight.js';
import { endRun, sectorOptions, createRun } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { createBoard, messageFor } from '../src/ui/messages.js';
import { battleBars } from '../src/ui/hud.js';
import { DT, controls, run } from './simkit.js';
import { capitalsOf } from './battlekit.js';
import { raidSector } from './capitalkit.js';
import { bank, battle, bombed, calm, land, send, shipAt, squadron, typed } from './baykit.js';

/** Blow up what `match`es of your capital, a part and a step at a time, whatever shelters it. */
function wreck(sim, match) {
  const { cap } = sim.home, events = [];
  for (const p of cap.parts.filter(match)) {
    if (!p.alive) continue;
    cap.shields.clear();
    for (const d of cap.doors) Object.assign(d, { swing: 1, hold: 1, inHull: false });
    events.push(...bombed(sim, p));
    assert.equal(p.alive, false, `${p.role} is down`);
  }
  return events;
}
const of = (role, section) => (p) => p.role === role && (section === undefined || (p.mount.shields ?? p.mount.section) === section);
const FORE_SHIELD = of('emitter', 0);
const jobs = (sim) => sim.repairStatus()?.jobs.map((j) => j.id) ?? null;
const priceOf = (sim, id) => { const s = sim.repairStatus(); return mendPrice(sim, s, s.jobs.find((j) => j.id === id)); };
const mend = (sim, id) => sim.mend(id, priceOf(sim, id));
/** A battle with the fore ring of your capital down, you aboard. */
function broken(options, match = FORE_SHIELD) {
  const sim = battle(options);
  wreck(sim, match);
  land(sim);
  return sim;
}

test('nothing broken, nothing to repair, though its bar is down a little; then the ring that fell and the bar', () => {
  const sim = battle();
  sim.home.cap.hullBar.hp *= 0.8;
  land(sim);
  assert.equal(sim.repairStatus(), null);
  wreck(sim, FORE_SHIELD);
  assert.deepEqual(jobs(sim), ['shield 0', 'hull']);
  assert.equal(sim.repairStatus().jobs[0].parts.length, 2, 'all of what opens the section, one job');
  assert.equal(repairName(sim.repairStatus().jobs[0]), 'fore shield');
});

test('a ring repaired: 30 s of work, its emitters targetable and doing nothing till then, then the section shut, each at half its hull; a battery, a node, a bay and an engine of their own', () => {
  const sim = broken(), { cap } = sim.home, ring = cap.parts.filter(FORE_SHIELD), standing = cap.parts.filter(works).length;
  assert.ok(!cap.shields.has(0));
  assert.ok(mend(sim, 'shield 0'));
  for (const p of ring) {
    assert.ok(p.alive && !works(p) && sim.enemies.includes(p));
    assert.equal(p.dmg.hull, MENDING * p.dmg.hullMax);
    assert.ok(open(p), 'there to be broken again');
  }
  assert.ok(!cap.shields.has(0) && stepsOf(cap, 0)[0].down === 2, 'it does nothing yet');
  sim.player.landing.aboardT = 0;
  calm(sim, REPAIRS.shield.time - 0.1);
  assert.ok(!cap.shields.has(0));
  assert.equal(ring[0].dmg.shield, 0, 'no shield while they work');
  const events = calm(sim, 0.2);
  assert.equal(typed(events, 'repairDone').length, 1);
  assert.ok(cap.shields.has(0));
  assert.equal(cap.parts.filter(works).length, standing + 2);
  for (const p of ring) assert.ok(Math.abs(p.dmg.hull - 0.5 * p.dmg.hullMax) < 1e-9 && !p.mending);
  assert.equal(sim.repairStatus()?.jobs.some((j) => j.kind === 'shield') ?? false, false);
});

test('fire control repaired lights the section\'s guns; the tug of war swings back; a crippled ship\'s guns off their floor', () => {
  const sim = broken({}, of('firenode', 1)), { ours, theirs } = capitalsOf(sim), hurt = gunScale(theirs, ours);
  assert.ok(ours.silent.has(1));
  assert.ok(mend(sim, 'control 1'));
  assert.equal(gunScale(theirs, ours), hurt, 'nothing yet');
  calm(sim, REPAIRS.control.time + 0.1);
  assert.ok(!ours.silent.has(1));
  assert.ok(gunScale(theirs, ours) < hurt);
  const dead = broken(), { cap } = dead.home;
  mend(dead, 'shield 0');
  dead.launch();
  wreck(dead, (p) => !p.mending && ['emitter', 'firenode', 'bay'].includes(p.role));
  assert.ok(cap.crippled && gunScale(cap, capitalsOf(dead).theirs) === GUN_FLOOR);
  calm(dead, REPAIRS.shield.time);
  assert.ok(!cap.crippled && gunScale(cap, capitalsOf(dead).theirs) > GUN_FLOOR, 'a section stands again');
});

test('a pair of bays repaired launches again and takes ships in; the fighters lost with it stay lost', () => {
  const sim = battle(), { cap, fleet } = sim.home, all = cap.parts.filter(of('bay')), pair = all.filter((p) => p.mount.twin === all[0].mount.twin);
  assert.equal(pair.length, 2);
  land(sim);
  wreck(sim, (p) => pair.includes(p) && p === pair[0]);
  if (!sim.player.landing) land(sim);
  assert.ok(pair.every((p) => !p.alive), 'its twin burnt with it');
  const lost = fleet.hangar, id = jobs(sim).find((j) => j.startsWith('bay'));
  assert.ok(mend(sim, id));
  assert.ok(!bayOpen(cap, pair[0].mount.bay));
  calm(sim, REPAIRS.bay.time + 0.1);
  assert.ok(pair.every((p) => works(p) && !p.burnt) && bayOpen(cap, pair[0].mount.bay));
  assert.ok(fleet.hangar <= lost, 'nobody came back');
});

test('an engine repaired gives a third of its drive back; a Hegemony battery, its doors with it', () => {
  const sim = broken({}, (p) => p.role === 'engine' && p.mount.offset.x > 1), { cap } = sim.home;
  assert.ok(cap.drive < 1);
  const was = cap.drive;
  assert.ok(mend(sim, 'engine'));
  calm(sim, REPAIRS.engine.time + 0.1);
  assert.ok(cap.drive > was);
  const heg = broken({ side: 'hegemony' }, of('terracegun', 0)), c = heg.home.cap;
  assert.ok(c.doors.some((d) => d.jammed));
  assert.ok(mend(heg, 'batteries 0'));
  calm(heg, REPAIRS.batteries.time + 0.1);
  assert.ok(c.doors.every((d) => !d.jammed));
});

test('a battery under repair fires nothing, an enemy ship held in front of it; done, it fires', () => {
  const sim = broken({ side: 'hegemony' }, of('terracegun', 0)), { cap } = sim.home, guns = cap.parts.filter(of('terracegun', 0)), ids = guns.map((p) => p.id);
  const foe = sim.enemies.find((e) => e.alive && !e.mount && !e.friendly && e.side !== sim.ship.side);
  const shots = (seconds) => {
    let n = 0;
    for (let i = 0; i < seconds / DT; i++) {
      foe.stun = 1;
      foe.dmg.hull = foe.dmg.hullMax;
      foe.flight.position.copy(guns[0].flight.position).addScaledVector(guns[0].mount.up, 120);
      foe.flight.velocity.copy(cap.flight.velocity);
      sim.step(DT, controls(sim));
      for (const g of guns) if (g.mending) g.dmg.hull = MENDING * g.dmg.hullMax;
      n += sim.drainEvents().filter((e) => e.type === 'shot' && ids.includes(e.id)).length;
    }
    return n;
  };
  assert.ok(mend(sim, 'batteries 0'));
  sim.player.landing.aboardT = 0;
  assert.equal(shots(REPAIRS.batteries.time - 1), 0);
  shots(1.1);
  assert.ok(works(guns[0]));
  assert.ok(shots(10) > 0);
});

test('a patch gives 2% of the bar at once, never past full; the bar full, there is none to buy', () => {
  const sim = broken(), bar = sim.home.cap.hullBar;
  bar.hp = 0.5 * bar.max;
  assert.ok(mend(sim, 'hull'));
  assert.ok(Math.abs(bar.hp / bar.max - 0.5 - PATCH) < 1e-9);
  assert.equal(sim.repairStatus().work, null, 'and nothing is under way');
  assert.equal(sim.repairStatus().placed, 1);
  bar.hp = 0.99 * bar.max;
  mend(sim, 'hull');
  assert.equal(bar.hp, bar.max);
  assert.ok(!jobs(sim).includes('hull'));
});

test('three a battle, one at a time, counted apart from the orders; at its price, half as much again, twice', () => {
  const sim = broken({ rank: 0 }, (p) => FORE_SHIELD(p) || p.role === 'firenode' || p.role === 'engine');
  sim.home.cap.hullBar.hp *= 0.5;
  const first = priceOf(sim, 'shield 0');
  assert.equal(first, 1090, 'sector 8');
  assert.deepEqual(['control 0', 'engine', 'hull'].map((id) => priceOf(sim, id)), [940, 780, 1090]);
  assert.ok(send(sim, 'fighters'));
  assert.equal(priceOf(sim, 'shield 0'), first, 'an order placed changes nothing');
  assert.ok(mend(sim, 'shield 0'));
  assert.equal(sim.repairStatus().reason, 'busy');
  assert.equal(sim.mend('engine', 1), false);
  assert.equal(sim.mend('hull', 1), false, 'the patch waits its turn too');
  calm(sim, 30.1);
  if (!sim.player.landing) land(sim);
  assert.equal(priceOf(sim, 'engine'), 1170);
  assert.ok(mend(sim, 'engine'));
  calm(sim, 25.1);
  if (!sim.player.landing) land(sim);
  assert.equal(priceOf(sim, 'control 0'), 1870);
  assert.ok(mend(sim, 'control 0'));
  calm(sim, 30.1);
  if (!sim.player.landing) land(sim);
  assert.equal(sim.repairStatus().placed, REPAIRS_MOST);
  assert.equal(sim.repairStatus().reason, 'limit');
  assert.equal(sim.mend('control 1', 1), false);
});

test('paid from the run, refused short of it, less your rank\'s discount; what is not done as the run ends comes back', () => {
  const sim = broken({ rank: 9 }), [r, progress] = bank(sim), s = sim.repairStatus();
  assert.equal(mendPrice(sim, s, s.jobs[0]), Math.round((700 * 1.56 * (1 - sim.ship.perks.aboard)) / 10) * 10);
  assert.equal(mendAboard(r, sim, { ...progress, credits: 10 }, 'shield 0').reason, 'credits');
  assert.equal(mendAboard(r, sim, progress, 'control 0').reason, 'late', 'nothing wrong with it');
  const unsold = endRun(r, sim, progress).progress.credits, got = mendAboard(r, sim, progress, 'shield 0');
  assert.ok(got.ok && got.run.spent > r.spent);
  assert.equal(endRun(got.run, sim, progress).progress.credits, unsold, 'the work never done');
  assert.equal(mendAboard(got.run, sim, progress, 'hull').reason, 'busy');
  sim.player.landing.aboardT = 0;
  calm(sim, 30.1);
  assert.equal(endRun(got.run, sim, progress).progress.credits, endRun(r, sim, progress).progress.credits - got.run.spent);
});

test('the enemy breaks it before they are done: the repair is lost, half its price back, and it has had its turn; the news is that, not the ship\'s', () => {
  const sim = broken(), price = priceOf(sim, 'shield 0'), ring = sim.home.cap.parts.filter(FORE_SHIELD), said = createBoard();
  mend(sim, 'shield 0');
  calm(sim, 5);
  const events = [...bombed(sim, ring[0]), ...calm(sim, 2 * DT)];
  const lost = typed(events, 'repairLost');
  assert.equal(lost.length, 1);
  assert.equal(lost[0].amount, Math.round(LOST_BACK * price));
  assert.ok(ring.every((p) => !p.alive && !sim.enemies.includes(p)), 'the other emitter is gone with it');
  assert.equal(sim.ordersOwed(), 0);
  assert.equal(sim.repairStatus().placed, 1);
  const again = sim.repairStatus().jobs.find((j) => j.id === 'shield 0'), { ours, theirs } = capitalsOf(sim);
  assert.ok(worthOf(again, ours, theirs) > 0, 'worth as much again');
  const shown = events.filter((e) => e.type === 'explode' && ring.some((p) => p.id === e.id)).map((e) => messageFor(e, sim, said));
  assert.ok(shown.length > 0 && shown.every((m) => m === null));
  assert.equal(messageFor(lost[0], sim, said).news.text, `REPAIR LOST · OUR FORE SHIELD · ${lost[0].amount} CREDITS BACK`);
});

test('a bay under repair broken again takes nobody with it', () => {
  const sim = battle(), { cap, fleet } = sim.home, bay = cap.parts.find(of('bay'));
  land(sim);
  wreck(sim, (p) => p === bay);
  if (!sim.player.landing) land(sim);
  mend(sim, jobs(sim).find((j) => j.startsWith('bay')));
  assert.equal(typed([...bombed(sim, bay), ...calm(sim, DT)], 'fightersLost').length, 0);
});

test('it goes on after you launch', () => {
  const sim = broken();
  mend(sim, 'shield 0');
  sim.launch();
  const events = calm(sim, 31);
  assert.equal(sim.player.landing, null);
  assert.equal(typed(events, 'repairDone').length, 1);
  assert.ok(sim.home.cap.shields.has(0));
});

for (const [what, end] of [
  ['your capital\'s bar down', (sim) => { sim.home.cap.hullBar.hp = 0; }],
  ['theirs down and its finisher open', (sim) => { capitalsOf(sim).theirs.hullBar.hp = 0; }],
]) {
  test(`${what}: the work stops, all of its price back, and nothing more is sold`, () => {
    const sim = broken(), price = priceOf(sim, 'shield 0');
    mend(sim, 'shield 0');
    end(sim);
    const events = calm(sim, 3 * DT);
    assert.deepEqual(typed(events, 'repairStopped').map((e) => e.amount), [price]);
    assert.ok(sim.home.cap.parts.filter(FORE_SHIELD).every((p) => !p.alive));
    assert.equal(sim.repairStatus(), null);
    assert.equal(sim.mend('hull', 1), false);
    assert.equal(sim.ordersOwed(), 0);
    calm(sim, 20); // on through the end of it: said once
    assert.equal(typed(calm(sim, 1), 'repairStopped').length, 0);
  });
}

test('you dying with the work under way: all of it back with the run', () => {
  const sim = broken(), [r, progress] = bank(sim);
  const sold = mendAboard(r, sim, progress, 'shield 0');
  sim.launch();
  calm(sim, 3);
  sim.invincible = false;
  sim.player.dmg.hull = 0.01;
  sim.player.dmg.shield = 0;
  const foe = sim.enemies.find((e) => e.alive && e.side !== sim.ship.side && !e.mount);
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone(), vel: sim.player.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 2, source: foe.id, side: foe.side });
  calm(sim, 0.2);
  assert.equal(sim.player.alive, false);
  assert.equal(sim.ordersOwed(), sold.run.spent, 'which endRun gives back');
});

test('your capital lost with you aboard and its crews at work: all of the price back, once, by the time you are out of it or dead', () => {
  const sim = broken(), price = priceOf(sim, 'shield 0');
  mend(sim, 'shield 0');
  assert.equal(sim.player.landing.phase, 'aboard');
  sim.invincible = false;
  sim.home.cap.hullBar.hp = 0;
  const events = [];
  for (let i = 0; i < 90 / DT && sim.player.alive; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(!sim.player.landing || !sim.player.alive);
  assert.deepEqual(typed(events, 'repairStopped').map((e) => e.amount), [price]);
  assert.equal(typed(events, 'repairDone').length + typed(events, 'repairLost').length, 0);
  assert.equal(sim.ordersOwed(), 0, 'so the run gives back nothing twice');
});

test('nothing is bought in flight, nor in a squadron sector, a raid or from the Hive-ark', () => {
  const sim = battle();
  wreck(sim, FORE_SHIELD);
  assert.equal(sim.mend('shield 0', 1), false);
  const other = squadron();
  land(other);
  assert.equal(other.repairStatus(), null);
  assert.equal(other.mend('hull', 1), false);
  assert.equal(other.ordersOwed(), 0);
  const raid = raidSector();
  run(raid, 5, () => controls(raid));
  assert.ok(raid.capitals[0].parts.length > 0);
  assert.equal(raid.repairStatus(), null);
  assert.equal(raid.mend('hull', 1), false);
  const flown = createRun(3, [], 'wayfarer', 'bloom', {}, null, []);
  const ark = createSim({ ...sectorOptions({ ...flown, sector: 8, planet: false, twist: null, territory: { kind: 'yours', sides: ['compact'] }, mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' } }), ship: shipAt('bloom', 3) });
  assert.ok(ark.home.cap.plan.maw);
  run(ark, 1, () => controls(ark));
  assert.equal(ark.repairStatus(), null);
  assert.equal(ark.mend('hull', 1), false);
});

test('with its defences improved twice what is repaired comes back whole, whatever it is; once, at half; the price is the same', () => {
  const prices = new Set();
  for (const [levels, share] of [[{ defences: 1 }, 0.5], [{ defences: 2 }, 1], [{ defences: 2, engines: 1 }, 1]]) {
    const sim = battle({ levels });
    wreck(sim, (p) => FORE_SHIELD(p) || p.role === 'engine');
    land(sim);
    prices.add(priceOf(sim, 'shield 0'));
    assert.ok(mend(sim, 'shield 0'));
    calm(sim, 30.1);
    for (const p of sim.home.cap.parts.filter(FORE_SHIELD)) assert.ok(p.alive && p.dmg.hull === share * p.dmg.hullMax);
    if (!sim.player.landing) land(sim);
    assert.ok(mend(sim, 'engine'));
    calm(sim, 25.1);
    const back = sim.home.cap.parts.filter((p) => p.role === 'engine' && p.alive);
    assert.ok(back.length === 1 && back[0].dmg.hull === share * back[0].dmg.hullMax);
  }
  assert.equal(prices.size, 1);
});
const bankOf = (sim) => { const [r, progress] = bank(sim); return [r, sim, progress]; };

test('the job put forward is the one worth most now: fire control over an engine early, a patch once little is left; it holds, no flicker', () => {
  const sim = broken({}, (p) => p.role === 'engine' || of('firenode', 1)(p)), { ours, theirs } = capitalsOf(sim);
  ours.hullBar.hp = 0.8 * ours.hullBar.max;
  const at = (id) => { const s = sim.repairStatus(); return worthOf(s.jobs.find((j) => j.id === id), ours, theirs); };
  const before = JSON.stringify([ours.parts.map((p) => p.alive), ours.drive, ours.crippled, [...ours.silent], [...ours.fallen]]);
  const { best } = sim.repairStatus();
  assert.equal(best, sim.repairStatus().jobs.map((j) => j.id).sort((a, b) => at(b) - at(a))[0]);
  assert.notEqual(best, 'hull');
  assert.equal(JSON.stringify([ours.parts.map((p) => p.alive), ours.drive, ours.crippled, [...ours.silent], [...ours.fallen]]), before, 'asking changes nothing');
  ours.hullBar.hp = 0.04 * ours.hullBar.max;
  assert.equal(sim.repairStatus().best, 'hull');
});

test('the panel: one job with its time and price; under way, its seconds; three done, it says so', () => {
  const sim = broken(), model = () => bayModel(...bankOf(sim)).mend;
  const first = model().jobs.find((j) => j.id === 'shield 0');
  assert.deepEqual([first.name, first.tier, first.price, first.disabled], ['Repair fore shield', '30 s', priceOf(sim, 'shield 0').toLocaleString('en-US'), false]);
  mend(sim, 'shield 0');
  calm(sim, 0.5);
  assert.deepEqual([model().jobs.length, model().jobs[0].name, model().jobs[0].price, model().jobs[0].disabled], [1, 'Repairing fore shield', '30 s', true]);
  assert.equal(battleBars(sim).ours.repair, 'REPAIR · FORE SHIELD 30 S');
  assert.equal(battleBars(sim).theirs.repair, '');
  assert.equal(bayModel(...bankOf(squadron())).mend, null);
});

test('the tug of war counts what is under repair as down', () => {
  const sim = broken(), down = defencesDown(sim.home.cap);
  mend(sim, 'shield 0');
  assert.equal(defencesDown(sim.home.cap), down);
  assert.ok(repairJobs(sim.home.cap).every((j) => j.kind !== 'shield'), 'no job of its own while they are at it');
});
