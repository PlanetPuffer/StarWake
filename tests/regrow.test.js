// Regrow, the one thing the Hive-ark's maw sells (the brood shop design): the first of your brood to fall in this sector
// back at once, the same creature, a hatchling; its price, its refusals, its refund, and what becomes of it after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BROOD_KINDS, broodShy } from '../src/sim/brood.js';
import { LIFT_AFTER, SOLD } from '../src/sim/bayorders.js';
import { bayModel, docksOf, inBay, orderAboard, orderPrice } from '../src/sim/landing.js';
import { mergeProgress, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { messageFor } from '../src/ui/messages.js';
import { bank, calm, send, shipAt, status, typed } from './baykit.js';
import { broodAt } from './handskit.js';
import { flyIn, headIn } from './landingkit.js';
import { DT, controls, run } from './simkit.js';

const NAMES = ['Thresh', 'Sisk', 'Vael', 'Mott'];
/** A run in a Bloom pilot's home sector with the Hive-ark (`ark`: its `broken` parts and `levels`), `n` grown creatures flying (no brood at 0). */
function homeRun({ n = 2, kinds = ['veilwing', 'skimmer', 'needlefin', 'mimic'], sector = 8, seed = 3, xp = 6, attacker = 'compact', regrowth, ark = {} } = {}) {
  const { members, slots } = broodAt('regular', n, 8, kinds);
  const brood = n > 0 ? { slots, members: members.map((m, i) => ({ ...m, name: NAMES[i], xp, hide: 3, ...(regrowth ? { regrowth } : {}) })) } : null;
  return {
    ...createRun(seed, [], 'wayfarer', 'bloom', {}, null, [], [], '', null, brood, [], { broken: [], levels: {}, ...ark }),
    sector, planet: false, twist: null, territory: { kind: 'yours', sides: [attacker] }, mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' },
  };
}
/** Its sim, you invincible at `rank`; its waves held off while `quiet`. */
function homeSim(r, { rank = 0, quiet = true } = {}) {
  const sim = createSim({ ...sectorOptions(r), ship: shipAt('bloom', rank) });
  sim.invincible = true;
  if (quiet) sim.phaseTimer = Infinity;
  run(sim, 3, () => controls(sim));
  sim.drainEvents();
  return sim;
}
/** You aboard in the maw. */
function land(sim) {
  headIn(sim, 25, 20);
  flyIn(sim, 6);
  assert.equal(sim.player.landing?.phase, 'aboard');
  sim.drainEvents();
}
const flying = (sim) => sim.wing.filter((w) => w.brood && w.alive);
const named = (sim, name) => flying(sim).find((w) => w.brood.name === name);
/** `w` shot down. */
function fell(sim, w) {
  const count = sim.brood.fell.length;
  sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: w.flight.velocity.clone(), damage: 1e6, owner: 'enemy', side: 'rogue', life: 1, radius: 5 });
  for (let i = 0; i < 5 && w.alive; i++) calm(sim, DT);
  assert.equal(sim.brood.fell.length, count + 1, `${w.brood.name} fell`);
}
/** You aboard with `names` fallen, in turn. */
function aboard(options, names = ['Thresh'], more) {
  const sim = homeSim(homeRun(options), more);
  land(sim);
  for (const name of names) fell(sim, named(sim, name));
  return sim;
}

test('the maw sells one order; a navy bay sells what it did', () => {
  assert.deepEqual(Object.keys(SOLD.maw), ['regrow']);
  assert.deepEqual(Object.keys(SOLD.bay), ['fighters', 'elite', 'pilot', 'bombers']);
});

test('the fallen one comes out of the maw 2 s after the press: the same creature, a hatchling, whole, out between the teeth unhurt', () => {
  const sim = aboard(), was = sim.roll.find((w) => w.brood.name === 'Thresh');
  assert.ok(send(sim, 'regrow'));
  calm(sim, LIFT_AFTER - 0.1);
  assert.equal(named(sim, 'Thresh'), undefined, 'still inside');
  const events = calm(sim, 0.2), w = named(sim, 'Thresh');
  assert.ok(w, 'on its way');
  const cap = sim.home.cap, [maw] = docksOf(cap.plan);
  assert.ok(inBay(cap, maw, w.flight.position, 0), 'from inside the maw');
  assert.notEqual(w, was);
  for (const k of ['id', 'name', 'kind', 'temperament', 'look', 'hide']) assert.equal(w.brood[k], was.brood[k], k);
  assert.equal(was.brood.stage, 'grown');
  assert.equal(w.brood.stage, 'hatchling');
  assert.deepEqual(w.temper, was.temper);
  assert.ok(w.dmg.hullMax < was.dmg.hullMax && w.radius < was.radius, 'a hatchling');
  assert.deepEqual(typed(events, 'orderAway').map((ev) => messageFor(ev, sim).news.text), ['THRESH REGROWN']);
  assert.equal(typed(events, 'warpIn').length, 0, 'it jumps in from nowhere');
  calm(sim, 4);
  assert.equal(w.lift, null, 'clear of the maw');
  assert.equal(w.dmg.hull, w.dmg.hullMax, 'nothing scraped on the way out');
  assert.equal(flying(sim).length, 2);
});

test('every kind gets out unhurt, at a sector that is under way', () => {
  for (const [i, kind] of BROOD_KINDS.entries()) {
    const [name] = NAMES, sim = aboard({ n: 4, seed: 5 + i, kinds: [kind] }, [name]);
    assert.ok(send(sim, 'regrow'));
    calm(sim, LIFT_AFTER + 5);
    const w = named(sim, name);
    assert.ok(w && !w.lift, `${kind} is out`);
    assert.equal(w.brood.kind, kind);
    assert.equal(w.dmg.hull, w.dmg.hullMax, kind);
  }
});

test('nobody fallen, nothing to buy; the first to fall is the one offered; once a sector, over all your landings', () => {
  const sim = aboard({ n: 3 }, []);
  assert.equal(status(sim, 'regrow').reason, 'fallen');
  assert.equal(send(sim, 'regrow'), false);
  fell(sim, named(sim, 'Sisk'));
  fell(sim, named(sim, 'Thresh'));
  assert.equal(status(sim, 'regrow').reason, null);
  assert.ok(send(sim, 'regrow'));
  assert.equal(status(sim, 'regrow').reason, 'sent');
  calm(sim, 4);
  assert.ok(named(sim, 'Sisk') && !named(sim, 'Thresh'));
  sim.launch();
  calm(sim, 20);
  land(sim);
  assert.equal(status(sim, 'regrow').reason, 'sent');
  assert.equal(send(sim, 'regrow'), false);
});

test('one still regrowing from an earlier sector cannot be bought back', () => {
  const r = homeRun({ n: 3 });
  r.brood.members[0].regrow = 2;
  const sim = homeSim(r);
  land(sim);
  assert.equal(flying(sim).length, 2);
  assert.equal(status(sim, 'regrow').reason, 'fallen');
});

test('never past the brood that arrived, at most four, those mending in the maw counted', () => {
  const sim = aboard({ n: 4 });
  const hurt = named(sim, 'Sisk');
  hurt.dmg.hull = 0.6 * hurt.dmg.hullMax;
  assert.ok(sim.callHome(hurt.id));
  send(sim, 'regrow');
  let mending = 0;
  for (let i = 0; i < 60 / DT && !(mending && sim.home.stowed.length === 0); i++) {
    calm(sim, DT);
    mending = Math.max(mending, sim.home.stowed.length);
    const held = [...flying(sim), ...sim.home.stowed.map((s) => s.ship)].map((w) => w.brood.id);
    assert.ok(held.length <= 4 && new Set(held).size === held.length, `${held}`);
  }
  assert.equal(mending, 1);
  assert.equal(flying(sim).length, 4);
});

test('the enemy does not answer: no ship more to come, no room more on the field', () => {
  const sim = aboard(), ships = () => sim.waves.reduce((n, w) => n + w.reduce((m, g) => m + g.count, 0), 0);
  const before = [ships(), sim.fieldMax];
  send(sim, 'regrow');
  const events = calm(sim, 4);
  assert.deepEqual([ships(), sim.fieldMax], before);
  assert.equal(typed(events, 'enemyAnswers').length, 0);
});

test('a refill spits and draws fire as one of the brood that arrived', () => {
  const sim = aboard({ n: 4 }), shyOf = (w) => w.brood.shy;
  send(sim, 'regrow');
  calm(sim, 4);
  assert.deepEqual(flying(sim).map(shyOf), Array(4).fill(broodShy(4)));
  const fresh = homeSim(homeRun({ n: 4, xp: 0 }));
  assert.equal(named(sim, 'Thresh').gun.damage, named(fresh, 'Thresh').gun.damage, 'a hatchling of four');
});

test("the price: 300 on the bay's curve less your rank's share, at any rank, no dearer for a second landing", () => {
  for (const [sector, price] of [[4, 370], [8, 470], [12, 560]]) assert.equal(orderPrice(aboard({ sector }), 'regrow'), price);
  const sim = aboard({}, ['Thresh'], { rank: 2 }), off = 1 - sim.ship.perks.aboard;
  assert.ok(off < 1);
  assert.equal(orderPrice(sim, 'regrow'), Math.round((300 * 1.56 * off) / 10) * 10);
  sim.launch();
  calm(sim, 1);
  land(sim);
  assert.equal(orderPrice(sim, 'regrow'), Math.round((300 * 1.56 * off) / 10) * 10);
});

test('the run pays; short of it, nothing is sent', () => {
  const sim = aboard(), [r, p] = bank(sim), [r0, poor] = bank(sim, 0);
  assert.equal(orderAboard(r0, sim, poor, 'regrow', 'with').reason, 'credits');
  assert.equal(status(sim, 'regrow').reason, null);
  const bought = orderAboard(r, sim, p, 'regrow', 'with');
  assert.equal(bought.run.spent - r.spent, 470);
  assert.equal(orderAboard(bought.run, sim, p, 'regrow', 'with').reason, 'sent');
});

test('the fight over before it is out: refunded, and too late for another', () => {
  const sim = aboard();
  send(sim, 'regrow');
  sim.cleared = true;
  const events = calm(sim, LIFT_AFTER + 1);
  assert.deepEqual(typed(events, 'orderRefunded').map((e) => [e.amount, messageFor(e, sim).news.text]), [[470, 'NOT SENT · 470 CREDITS BACK']]);
  assert.equal(named(sim, 'Thresh'), undefined);
  assert.deepEqual(sim.brood.regrown, [], 'it is regrowing as any fallen one');
  assert.equal(status(sim, 'regrow').reason, 'late');
});

test("the panel's words", () => {
  const words = (sim, credits) => {
    const [r, p] = bank(sim, credits), { ways, pilots, orders } = bayModel(r, sim, p).send;
    assert.deepEqual([ways, pilots], [false, []]);
    return orders.map((o) => [o.id, o.name, o.price, o.disabled]);
  };
  const sim = aboard({}, []);
  assert.deepEqual(words(sim), [['regrow', 'Regrow', 'None fallen', true]]);
  fell(sim, named(sim, 'Thresh'));
  assert.deepEqual(words(sim), [['regrow', 'Regrow Thresh', '470', false]]);
  assert.deepEqual(words(sim, 100), [['regrow', 'Regrow Thresh', '470, short', true]]);
  send(sim, 'regrow');
  assert.deepEqual(words(sim), [['regrow', 'Regrow Thresh', 'Already sent', true]]);
  const row = () => sim.homeStatus().rows.filter((x) => x.callsign === 'Thresh').map((x) => x.state);
  assert.deepEqual(row(), ['down']);
  calm(sim, 6);
  assert.deepEqual(row(), ['fighting'], 'in its old place in the list');
});

test('with none of your brood flying the maw sends nothing out', () => {
  const sim = homeSim(homeRun({ n: 0 }));
  land(sim);
  assert.equal(sim.orderStatus(), null);
  const [r, p] = bank(sim);
  assert.equal(bayModel(r, sim, p).send, null);
});

test('regrown, it flies the next sector: a hatchling, its fall counted, its kills and hide kept', () => {
  const r = homeRun(), sim = homeSim(r);
  land(sim);
  sim.brood.kills.brood1 = 2;
  fell(sim, named(sim, 'Thresh'));
  send(sim, 'regrow');
  calm(sim, 4);
  sim.brood.kills.brood1 += 1;
  const next = advanceRun(r, sim, routeCards(r)[0]), m = next.brood.members[0];
  assert.deepEqual([m.name, m.xp, m.regrow, m.fallen, m.kills, m.hide], ['Thresh', 0, 0, 1, 3, 3]);
  assert.ok(sectorOptions(next).sector.brood.some((b) => b.id === m.id));
});

test('fallen again, it sits out its sectors, and both falls are counted', () => {
  const r = homeRun({ regrowth: 2 }), sim = homeSim(r);
  land(sim);
  fell(sim, named(sim, 'Thresh'));
  send(sim, 'regrow');
  calm(sim, 6);
  fell(sim, named(sim, 'Thresh'));
  assert.equal(status(sim, 'regrow').reason, 'sent');
  const m = advanceRun(r, sim, routeCards(r)[0]).brood.members[0];
  assert.deepEqual([m.regrow, m.fallen, m.xp], [2, 2, 0]);
});

test('dying or leaving after buying keeps it, through the bank and a save', () => {
  const r = homeRun(), sim = homeSim(r);
  land(sim);
  fell(sim, named(sim, 'Thresh'));
  fell(sim, named(sim, 'Sisk'));
  send(sim, 'regrow');
  calm(sim, 4);
  const banked = endRun(r, sim, { ...startingProgress(3), side: 'bloom' }).progress;
  const read = mergeProgress(JSON.parse(JSON.stringify(banked)), 3).brood;
  assert.deepEqual(read.map((m) => [m.name, m.regrow, m.xp]), [['Thresh', 0, 0], ['Sisk', 3, 0]]);
});

test('ending the run with it still in the maw pays the price back, and it regrows as always', () => {
  const r = homeRun(), sim = homeSim(r), progress = { ...startingProgress(3), side: 'bloom', credits: 5000 };
  land(sim);
  fell(sim, named(sim, 'Thresh'));
  const unsold = endRun(r, sim, progress).progress.credits;
  const sold = orderAboard(r, sim, progress, 'regrow', 'with');
  assert.ok(sold.ok && sold.run.spent > 0);
  calm(sim, 1);
  const banked = endRun(sold.run, sim, progress);
  assert.equal(banked.progress.credits, unsold);
  assert.equal(banked.summary.spent, 0);
  assert.equal(banked.progress.brood.find((m) => m.name === 'Thresh').regrow, 3);
});

test('with its sacs broken it sells none, and says why; with them grown twice it is free, to one with no credits too', () => {
  const card = (sim, credits) => { const [r, p] = bank(sim, credits); return bayModel(r, sim, p).send.orders[0]; };
  const broken = aboard({ ark: { broken: ['sacs'] } }), free = aboard({ ark: { levels: { sacs: 2 } } }), asleep = aboard({ ark: { broken: ['sacs'], levels: { sacs: 2 } } });
  for (const sim of [broken, asleep]) {
    assert.equal(status(sim, 'regrow').reason, 'sacs');
    assert.deepEqual([card(sim, 1e5).price, card(sim, 1e5).disabled, send(sim, 'regrow')], ['Sacs broken', true, false]);
  }
  assert.equal(orderPrice(free, 'regrow'), 0);
  assert.deepEqual([card(free, 0).price, card(free, 0).disabled], ['Free', false]);
  const [r, progress] = bank(free, 0), sent = orderAboard(r, free, progress, 'regrow', 'with');
  assert.deepEqual([sent.ok, sent.run.spent], [true, r.spent]);
  calm(free, LIFT_AFTER + 0.1);
  assert.ok(named(free, 'Thresh'), 'on its way');
});

test('creatures taken in are ready in 4 seconds with its sacs grown, not 9', () => {
  const seconds = (ark) => {
    const sim = homeSim(homeRun({ ark })), w = named(sim, 'Thresh');
    w.dmg.hull = 0.6 * w.dmg.hullMax;
    assert.ok(sim.callHome(w.id));
    for (let t = 0; t < 90 && w.alive; t += DT) calm(sim, DT);
    return sim.homeStatus().rows.find((r) => r.callsign === 'Thresh').seconds;
  };
  assert.deepEqual([seconds({}), seconds({ levels: { sacs: 1 } }), seconds({ broken: ['sacs'], levels: { sacs: 1 } })], [9, 4, 9]);
});

test('a free one too late to leave says it was not sent, and gives nothing back', () => {
  const sim = aboard({ ark: { levels: { sacs: 2 } } });
  send(sim, 'regrow');
  sim.cleared = true;
  const events = calm(sim, LIFT_AFTER + 1);
  assert.deepEqual(typed(events, 'orderRefunded').map((e) => [e.amount, messageFor(e, sim).news.text]), [[0, 'NOT SENT']]);
});
