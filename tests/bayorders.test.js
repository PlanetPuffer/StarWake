// Sending ships out from your capital's bay (the hangar command design, §3 and §4): fighters, the elite and the bomber
// flight, the three ways to fly, lift-off, limits and prices, the squadron sector's answer, refunds and every refusal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { bayModel, orderAboard, orderPrice } from '../src/sim/landing.js';
import { LIFT_AFTER, LIFT_EVERY, extraShips } from '../src/sim/bayorders.js';
import { REPAIR_TIME } from '../src/sim/capitalraid.js';
import { MAX_WING } from '../src/sim/wing.js';
import { FLEET_OUT } from '../src/sim/fleetjobs.js';
import { inSquad } from '../src/sim/pairs.js';
import { RANKS } from '../src/sim/ranks.js';
import { createBoard, messageFor } from '../src/ui/messages.js';
import { DT, controls, run } from './simkit.js';
import { approach, flyIn } from './landingkit.js';
import { matesAt } from './handskit.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';

const HELD = Object.freeze({ compact: 'hegemony', hegemony: 'compact' });
const DESIGN = Object.freeze({ compact: 'meridian', hegemony: 'bastion' });

/** Your ship flying for `side` at rank `rank`. */
function shipAt(side, rank, seed = 7) {
  const start = startingProgress(seed), points = rank > 0 ? RANKS[rank - 1].at : 0;
  return shipStats({ ...start, side, standing: points ? { ...start.standing, [side]: { points } } : start.standing });
}

/** A squadron defence with your capital, `wing` places and `mates` of your squadron, invincible; its waves held off while `calm`. */
function squadron({ side = 'compact', wing = 2, mates = 0, rank = 3, seed = 2, sector = 8, calm = true } = {}) {
  const mix = { kind: 'squadron', role: 'defence', wing, capital: DESIGN[side] };
  const run0 = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], matesAt(side, 'regular', mates, seed)),
    sector, planet: false, twist: null, territory: { kind: 'yours', sides: [HELD[side]] }, mix,
  };
  const sim = createSim({ ...sectorOptions(run0), ship: shipAt(side, rank, seed) }); // seed 2's card brings its wing plain
  sim.invincible = true;
  if (calm) sim.phaseTimer = Infinity;
  run(sim, 3, () => controls(sim));
  sim.drainEvents();
  return sim;
}

/** A fleet battle flown past its opening, `mates` of your squadron with you, you invincible. */
function battle({ side = 'compact', mates = 0, rank = 3, number = 8, seed = 3 } = {}) {
  const sim = launched(battleSector({ side, rival: HELD[side], rank, number, seed, squadron: matesAt(side, 'regular', mates, 8) }));
  sim.drainEvents();
  return sim;
}

/** You aboard your capital. */
function land(sim) {
  approach(sim, sim.home.cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  sim.drainEvents();
}

/** Fly on for `seconds`, enemy ships stunned (a capital's guns fire on); every event. */
function calm(sim, seconds, events = []) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const e of sim.enemies) if (!e.mount && !e.bought) e.stun = 1;
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Your capital's shields bombed down: its bays stand open to a bomb. */
const unshield = (sim, cap) => cap.parts.filter((p) => p.role === 'emitter').forEach((p) => bombed(sim, p));
/** An enemy bomber's overwhelming shot inside `part` of your capital, and the step it lands in: its events. */
function bombed(sim, part) {
  const source = sim.enemies.find((e) => e.alive && e.bomber && e.side !== sim.ship.side);
  sim.projectiles.spawn({ pos: part.flight.position.clone(), vel: sim.home.cap.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  return calm(sim, DT);
}
const bought = (sim) => sim.wing.filter((w) => w.bought);
const boughtShips = (sim) => sim.enemies.filter((e) => e.bought && e.alive);
const typed = (events, type) => events.filter((e) => e.type === type);
const status = (sim, id) => sim.orderStatus().orders[id];
/** Run state and saved progress with `credits` in the bank. */
const bank = (sim, credits = 100000) => [createRun(1, [], 'wayfarer', sim.ship.side), { ...startingProgress(1), side: sim.ship.side, credits }];
/** Place an order the free way (the sim's part). */
const send = (sim, id, way = 'with') => sim.send(id, way, orderPrice(sim, id));

test('two fighters lift off from the bay you stand in: 2 s after the press, then 5 s later, out of its mouth, unhurt', () => {
  const sim = squadron({ wing: 1 });
  land(sim);
  const out = sim.wing.length;
  assert.equal(status(sim, 'fighters').count, 2);
  assert.ok(send(sim, 'fighters'));
  calm(sim, LIFT_AFTER - 0.1);
  assert.equal(bought(sim).length, 0, 'still inside');
  assert.equal(sim.wing.length, out);
  calm(sim, 0.2);
  assert.equal(bought(sim).length, 1);
  calm(sim, LIFT_EVERY - 0.2);
  assert.equal(bought(sim).length, 1);
  calm(sim, 0.4);
  assert.equal(bought(sim).length, 2);
  calm(sim, 3);
  for (const w of bought(sim)) {
    assert.equal(w.lift, null, 'out of the mouth');
    assert.equal(w.dmg.hull, w.dmg.hullMax, 'nothing scraped on the way out');
    assert.ok(!w.kit, 'a plain wingman');
  }
});

test('the elite is one wingman with a full kit, from Corporal', () => {
  const low = squadron({ rank: 0, wing: 2 });
  land(low);
  assert.equal(status(low, 'elite').reason, 'rank');
  assert.equal(send(low, 'elite'), false);
  const sim = squadron({ rank: 1, wing: 2 });
  land(sim);
  assert.ok(send(sim, 'elite'));
  calm(sim, 5);
  assert.equal(bought(sim).length, 1);
  assert.ok(bought(sim)[0].kit, 'kitted');
});

test('never past the four places; with one left, Fighters sells one at half price', () => {
  const sim = squadron({ wing: 3 });
  land(sim);
  assert.equal(status(sim, 'fighters').count, 1);
  const one = orderPrice(sim, 'fighters');
  const free = squadron({ wing: 2 });
  land(free);
  assert.equal(one, Math.round(orderPrice(free, 'fighters') / 20) * 10);
  assert.ok(send(sim, 'fighters'));
  assert.equal(status(sim, 'elite').reason, 'full', 'the place is taken while the ship is still inside');
  calm(sim, 4);
  assert.equal(sim.wing.filter((w) => w.alive).length + sim.home.stowed.length, MAX_WING);
});

test('each order once a sector, over all your landings', () => {
  const sim = squadron({ wing: 1 });
  land(sim);
  assert.ok(send(sim, 'elite'));
  assert.equal(status(sim, 'elite').reason, 'sent');
  assert.equal(send(sim, 'elite'), false);
  sim.launch();
  calm(sim, 20);
  land(sim);
  assert.equal(status(sim, 'elite').reason, 'sent');
});

test('prices: the sector\'s factor, your rank\'s discount, half as much again each further order, no extra for a second landing', () => {
  const at = (sector, rank = 0) => {
    const sim = squadron({ sector, rank, wing: 1 });
    land(sim);
    return sim;
  };
  for (const [sector, factor] of [[4, 1.24], [8, 1.56], [12, 1.88]]) {
    const sim = at(sector);
    assert.equal(orderPrice(sim, 'fighters'), Math.round((250 * factor) / 10) * 10);
    assert.equal(orderPrice(sim, 'elite'), Math.round((250 * factor) / 10) * 10);
  }
  const sim = at(8, 2), off = 1 - sim.ship.perks.aboard;
  assert.ok(off < 1);
  assert.equal(orderPrice(sim, 'fighters'), Math.round((250 * 1.56 * off) / 10) * 10);
  send(sim, 'fighters');
  assert.equal(orderPrice(sim, 'elite'), Math.round((250 * 1.56 * off * 1.5) / 10) * 10);
  sim.launch();
  calm(sim, 1);
  land(sim);
  assert.equal(orderPrice(sim, 'elite'), Math.round((250 * 1.56 * off * 1.5) / 10) * 10);
});

test('the run pays; a refusal pays and sends nothing', () => {
  const sim = squadron({ wing: 1, rank: 0 });
  land(sim);
  const [r, p] = bank(sim);
  const ok = orderAboard(r, sim, p, 'fighters', 'with');
  assert.ok(ok.ok);
  assert.equal(ok.run.spent - r.spent, orderPrice(squadronPriced(sim), 'fighters'));
  assert.equal(orderAboard(ok.run, sim, p, 'fighters', 'with').reason, 'sent');
  assert.equal(orderAboard(ok.run, sim, p, 'elite', 'with').reason, 'rank');
  const [r2, poor] = bank(sim, 0);
  const other = squadron({ wing: 1 });
  land(other);
  assert.equal(orderAboard(r2, other, poor, 'elite', 'with').reason, 'credits');
  assert.equal(other.orderStatus().orders.elite.reason, null, 'nothing was sent');
});
/** The price as it stood before the order: the same sector's, with nothing placed. */
function squadronPriced(sim) {
  const fresh = squadron({ wing: 1, rank: sim.ship.perks.rank });
  land(fresh);
  return fresh;
}

test('not aboard, nothing is sent', () => {
  const sim = squadron({ wing: 1 });
  assert.equal(send(sim, 'fighters'), false);
  calm(sim, 8);
  assert.equal(bought(sim).length, 0);
});

test('bombers: battles only, from Lieutenant', () => {
  const sim = squadron();
  land(sim);
  assert.equal(status(sim, 'bombers').reason, 'battle');
  const low = battle({ rank: 2 });
  land(low);
  assert.equal(status(low, 'bombers').reason, 'rank');
});

test('a bomber flight is a gunboat and a frigate that fly over the fleet\'s cap, and break parts', () => {
  const sim = battle({ mates: 2 });
  land(sim);
  const { ours } = capitalsOf(sim);
  assert.ok(send(sim, 'bombers'));
  calm(sim, LIFT_AFTER + LIFT_EVERY + 3);
  assert.deepEqual(boughtShips(sim).map((e) => e.role).sort(), ['frigate', 'gunboat']);
  for (const e of boughtShips(sim)) {
    assert.equal(e.carrier, ours.id);
    assert.equal(e.side, sim.ship.side);
    assert.ok(e.bomber, 'it breaks parts');
    assert.equal(e.lift, null);
    assert.equal(e.dmg.hull, e.dmg.hullMax);
  }
});

test('the bought bombers are not of the fleet\'s cap: more of your side fly than the fleet may put out', () => {
  const sim = battle({ seed: 5 });
  land(sim);
  send(sim, 'bombers');
  let n = 0;
  for (let i = 0; i < 90 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    n = Math.max(n, sim.enemies.filter((e) => e.alive && !e.mount && e.carrier === sim.home?.cap.id).length);
  }
  assert.ok(n > FLEET_OUT, `${n} out`);
});

test('a Bastion\'s bought bomber, repaired, waits for its bay\'s door and leaves unhurt', () => {
  const sim = battle({ side: 'hegemony', seed: 3 });
  land(sim);
  send(sim, 'bombers');
  calm(sim, 15);
  const [e] = boughtShips(sim);
  e.dmg.hull = 0.2 * e.dmg.hullMax;
  let docked = false, back = null;
  for (let i = 0; i < 90 / DT && !(back && !back.lift); i++) {
    const events = calm(sim, DT);
    docked ||= typed(events, 'fighterDocked').some((ev) => ev.id === e.id);
    if (docked) back ??= boughtShips(sim).find((s) => s.id !== e.id && s.role === e.role && s.lift) ?? null;
  }
  assert.ok(docked, 'it got home');
  assert.ok(back, 'out again');
  assert.equal(back.lift, null, 'clear of the mouth');
  assert.equal(back.dmg.hull, back.dmg.hullMax);
});

test('a bought bomber hurt goes home, is repaired and flies again, still over the cap', () => {
  const sim = battle({});
  land(sim);
  send(sim, 'bombers');
  calm(sim, 12);
  const e = boughtShips(sim)[0];
  e.dmg.hull = 0.2 * e.dmg.hullMax;
  const events = calm(sim, 60);
  assert.ok(typed(events, 'fighterDocked').some((ev) => ev.id === e.id));
  calm(sim, REPAIR_TIME + 2);
  assert.equal(boughtShips(sim).length, 2);
});

test('the bay you stand in destroyed with ships still inside: refunded, and the order is there to buy again', () => {
  const sim = battle({ rank: 3 });
  fly(sim, 120, () => sim.enemies.some((e) => e.alive && e.bomber && e.side !== sim.ship.side));
  land(sim);
  const { ours } = capitalsOf(sim), slot = sim.player.landing.bay, index = ours.plan.bays.indexOf(slot);
  const price = orderPrice(sim, 'bombers');
  send(sim, 'bombers');
  unshield(sim, ours);
  const part = ours.parts.find((p) => p.role === 'bay' && p.mount.bay === index);
  let events = calm(sim, 0);
  for (let i = 0; i < 5 && part.alive; i++) events.push(...bombed(sim, part));
  assert.equal(part.alive, false, 'the bay is down');
  events = calm(sim, 1, events);
  assert.deepEqual(typed(events, 'orderRefunded').map((e) => e.amount), [price]);
  assert.equal(status(sim, 'bombers').reason, null);
  calm(sim, 10);
  assert.equal(boughtShips(sim).length, 0);
});

test('the battle over with ships still inside: refunded', () => {
  const sim = battle({ rank: 3 });
  land(sim);
  const price = orderPrice(sim, 'bombers');
  send(sim, 'bombers');
  capitalsOf(sim).ours.hullBar.hp = 0;
  const events = calm(sim, 1);
  assert.equal(typed(events, 'orderRefunded').reduce((n, e) => n + e.amount, 0), price);
});

test("bombers are not sold once the rival's capital is beaten: nothing is left for them to bomb", () => {
  const sim = battle({ rank: 3 });
  land(sim);
  assert.equal(status(sim, 'bombers').reason, null);
  capitalsOf(sim).theirs.hullBar.hp = 1e-6;
  for (let i = 0; i < 120 && !sim.finisher; i++) calm(sim, 0.5);
  assert.ok(sim.finisher.flown && !sim.battleOver);
  assert.equal(status(sim, 'bombers').reason, 'late');
  assert.equal(status(sim, 'fighters').reason, null);
});

test('a refill of a place someone died in is sold to the end; a new place only while a wave is still to come', () => {
  const sim = squadron({ wing: 3 });
  land(sim);
  const last = () => { sim.waveIndex = sim.waveTotal - 1; sim.phase = 'wave'; };
  last();
  assert.equal(status(sim, 'fighters').reason, 'late');
  assert.equal(status(sim, 'elite').reason, 'late');
  sim.wing.find((w) => w.alive).alive = false; // one of the card's wing lost
  assert.equal(status(sim, 'fighters').count, 1, 'the refill, and no new place');
  assert.equal(status(sim, 'elite').reason, null);
});

test('a place filled past the card\'s wing is answered: the field grows as a card that size has it, and waves to come gain ships', () => {
  const sim = squadron({ wing: 2 });
  const ships = () => sim.waves.reduce((n, w) => n + w.reduce((m, g) => m + g.count, 0), 0);
  const before = sim.fieldMax, planned = ships();
  land(sim);
  send(sim, 'fighters');
  const card = squadron({ wing: 4 });
  assert.equal(sim.fieldMax, card.fieldMax);
  assert.ok(sim.fieldMax > before);
  assert.ok(typed(sim.drainEvents(), 'enemyAnswers').length === 1);
  assert.ok(ships() > planned, `${ships()} ships to come against ${planned}`);
});

test('a refill is not answered', () => {
  const sim = squadron({ wing: 3 });
  land(sim);
  sim.wing.find((w) => w.alive).alive = false;
  const before = sim.fieldMax;
  send(sim, 'elite');
  assert.equal(sim.fieldMax, before);
  assert.equal(typed(sim.drainEvents(), 'enemyAnswers').length, 0);
});

test('extraShips: each wave gains the ships it has over the first plan, never fewer, never an ace or a lead', () => {
  const g = (role, count, more = {}) => ({ role, count, side: 'hegemony', ...more });
  const base = [[g('dart', 4), g('strafer', 2)], [g('dart', 5), g('dart', 1, { lead: true })]];
  const grown = [[g('dart', 6), g('strafer', 2)], [g('dart', 3), g('gunboat', 1), g('dart', 1, { lead: true })]];
  const extra = extraShips(base, grown);
  assert.deepEqual(extra[0], [g('dart', 2)]);
  assert.deepEqual(extra[1], [], 'a smaller plan takes nothing away and adds nothing');
});

test('Attack goes and fights before your first shot, and takes turns as the wing does once you fire', () => {
  const sim = squadron({ wing: 2, calm: false, seed: 13 });
  land(sim);
  send(sim, 'fighters', 'attack');
  run(sim, 8, () => controls(sim));
  sim.launch();
  run(sim, 4, () => controls(sim));
  assert.equal(bought(sim).length, 2);
  for (const w of bought(sim)) {
    assert.equal(w.job, 'strike');
    assert.equal(inSquad(w, sim), true, 'of the turns');
  }
  let fired = 0;
  for (let i = 0; i < 40 / DT && !fired; i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.owner === 'wing' && bought(sim).some((w) => w.id === ev.id)) fired++;
  }
  assert.ok(fired > 0, 'they fight without your shot');
  let covering = 0;
  for (let i = 0; i < 40 / DT; i++) {
    sim.lead.shotAt = sim.time; // you fight
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const w of bought(sim)) if (w.alive && !w.turn.hunting && w.mind.duty === 'cover') covering++;
  }
  assert.ok(covering > 0, 'beside you while another has the turn');
});

test('Attack goes at once with you still aboard', () => {
  const sim = squadron({ wing: 2, calm: false, seed: 13 });
  land(sim);
  send(sim, 'fighters', 'attack');
  run(sim, 12, () => controls(sim));
  assert.equal(sim.player.landing?.phase, 'aboard');
  for (const w of bought(sim)) assert.notEqual(w.mind.duty, 'cover');
  assert.ok(bought(sim).every((w) => w.mind.foe), 'both on an enemy');
});

test('Attack in a battle leaves a capital\'s parts alone, even your target, and fights ships', () => {
  const sim = battle({ seed: 4 });
  land(sim);
  send(sim, 'fighters', 'attack');
  sim.launch();
  const { theirs } = capitalsOf(sim);
  let onShips = 0;
  for (let i = 0; i < 60 / DT; i++) {
    sim.player.target = theirs.parts.find((p) => p.alive);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const w of bought(sim)) {
      assert.ok(!w.mind.foe?.mount?.host.capital, 'never a capital part');
      if (w.mind.foe) onShips++;
    }
  }
  assert.ok(onShips > 0);
});

test('Cover the capital: they keep by your capital and take what comes near it, its bombers first', () => {
  const sim = battle({ seed: 4 });
  land(sim);
  send(sim, 'fighters', 'cover');
  const { ours } = capitalsOf(sim);
  let far = 0, samples = 0, foes = 0;
  for (let i = 0; i < 90 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (sim.time % 1 > DT) continue;
    for (const w of bought(sim)) {
      if (!w.alive || w.lift) continue;
      samples++;
      if (w.flight.position.distanceTo(ours.flight.position) > 1100) far++;
      if (w.mind.foe) {
        foes++;
        assert.ok(w.mind.foe.flight.position.distanceTo(ours.flight.position) <= 700 + 120);
      }
    }
  }
  assert.ok(samples > 0 && foes > 0);
  assert.ok(far <= samples * 0.15, `${far} of ${samples} far off`);
});

test('Cover is a battle\'s: in a squadron sector it flies With me', () => {
  const sim = squadron({ wing: 1 });
  land(sim);
  send(sim, 'fighters', 'cover');
  calm(sim, 8);
  for (const w of bought(sim)) assert.equal(w.job, null);
});

test('your commander plans round your orders: cover ships are among its guards, your bombers among its bombing run', () => {
  const sim = battle({});
  land(sim);
  send(sim, 'fighters', 'cover');
  send(sim, 'bombers');
  calm(sim, 20);
  const id = capitalsOf(sim).ours.id, its = sim.enemies.filter((e) => e.alive && e.carrier === id), out = sim.commanderOut();
  const own = (job) => its.filter((e) => e.berth.job === job && !e.bought).length;
  assert.equal(out.guards ?? 0, own('guards') + 2);
  assert.equal(out.bombing ?? 0, own('bombing') + 2);
});

test('a bought ship docks, is called home and comes out again as it was', () => {
  const sim = squadron({ wing: 1 });
  land(sim);
  send(sim, 'elite', 'attack');
  sim.launch();
  calm(sim, 12);
  const w = bought(sim)[0];
  assert.ok(sim.callHome(w.id));
  calm(sim, 120);
  calm(sim, REPAIR_TIME + 2);
  const back = bought(sim).find((x) => x.alive);
  assert.equal(back.spec, w.spec);
  assert.equal(back.job, 'strike');
});

test('the bay\'s picture: the orders with their keys\' prices and refusals, and the news of a send', () => {
  const sim = squadron({ wing: 1, rank: 0 });
  land(sim);
  const [r, p] = bank(sim);
  const send0 = bayModel(r, sim, p).send;
  assert.equal(send0.cover, false);
  assert.deepEqual(send0.orders.map((o) => [o.id, o.disabled]), [['fighters', false], ['elite', true], ['bombers', true]]);
  assert.equal(send0.orders[1].price, 'At Corporal');
  assert.equal(send0.orders[2].price, 'Battles only');
  send(sim, 'fighters');
  assert.equal(bayModel(r, sim, p).send.orders[0].price, 'Already sent');
  const board = createBoard(), events = calm(sim, 4);
  for (const ev of events) {
    const m = messageFor(ev, sim);
    if (m?.news) board.show(m);
  }
  assert.ok(JSON.stringify(events.map((e) => messageFor(e, sim))).includes('FIGHTERS AWAY'));
});

test('a squadron sector where nothing is bought has no order in it', () => {
  const sim = squadron({ calm: false });
  run(sim, 20, () => controls(sim));
  assert.equal(sim.commanderOut(), null);
  assert.equal(sim.wing.filter((w) => w.bought).length, 0);
});

test('a dead bought wingman is not replaced by a General\'s squad in its place', () => {
  const sim = squadron({ wing: 2, rank: 8 });
  const reserve = sim.home.reserve;
  assert.ok(reserve > 0);
  land(sim);
  send(sim, 'fighters');
  calm(sim, 10);
  sim.wing.find((w) => !w.bought && w.alive).alive = false;
  calm(sim, 2);
  assert.ok(sim.home.reserve < reserve, 'the card\'s lost wingman is replaced though the bought ones make the count');
});
