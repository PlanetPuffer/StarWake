// Hiring a named pilot from your capital's bay (the hangar command design, §3): who may be asked for, at what price and
// limits, how they fly, how the sector answers them, and that the bank settles them once and none is hired twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, sectorOptions } from '../src/sim/run.js';
import { bankWar } from '../src/sim/campaign.js';
import { hiresFor, squadronFor } from '../src/sim/squadron.js';
import { rankPerks } from '../src/sim/ranks.js';
import { startingProgress } from '../src/sim/progress.js';
import { PILOT_PRICES, bayModel, orderAboard, orderPrice } from '../src/sim/landing.js';
import { createBoard, messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';
import { bank, battle, bombed, bought, calm, land, send, squadron, status, toHire, typed, unshield } from './baykit.js';

test('who may be hired: your side\'s roster, fit to fly and not launching with you', () => {
  const progress = startingProgress(5), { campaign } = progress.war, side = campaign.sides[0], roster = campaign.rosters[side];
  roster[2].out = 2;
  const c = { ...campaign, squadron: { ...campaign.squadron, [side]: [roster[0].id, roster[2].id, roster[4].id] } }, perks = rankPerks(2);
  const flying = squadronFor(c, side, perks).map((m) => m.id), hires = hiresFor(c, side, perks);
  assert.deepEqual(hires.map((m) => m.id), roster.filter((p) => p.out === 0 && !flying.includes(p.id)).map((p) => p.id));
  assert.ok(!hires.some((m) => m.id === roster[2].id), 'one recovering is not asked');
  assert.ok(hires[0].kit && hires[0].ship && hires[0].temper, 'each as they fly with you');
  assert.deepEqual(hiresFor(c, 'bloom', perks), [], 'the Bloom has no roster');
});

test('a named pilot lifts off in their own ship, by name, for this sector', () => {
  const hires = toHire('compact', ['regular', 'regular']), sim = squadron({ rank: 2, hires });
  land(sim);
  const [first, second] = hires;
  assert.deepEqual(sim.orderStatus().hires.map((m) => m.id), hires.map((m) => m.id));
  assert.ok(send(sim, 'pilot', 'attack', second.id));
  assert.equal(sim.pilotLog[second.id], undefined, 'not hired until they leave');
  const events = calm(sim, 6), [w] = bought(sim);
  assert.equal(w.mate.id, second.id);
  assert.equal(w.callsign, second.callsign);
  assert.equal(w.shipId, second.ship);
  assert.equal(w.mate, second);
  assert.equal(w.job, 'strike');
  assert.equal(sim.pilotLog[second.id].hired, true);
  assert.deepEqual(sim.orderStatus().hires.map((m) => m.id), [first.id], 'and not on the card again');
  const [away] = typed(events, 'orderAway');
  assert.equal(messageFor(away, sim, createBoard()).news.text, `${second.callsign} AWAY`);
});

test('each refusal: the rank, no one free, the wing full, too late, already sent, and an elite sent in a squadron sector', () => {
  const hires = toHire('compact', ['rookie', 'rookie']);
  const low = squadron({ rank: 1, hires });
  land(low);
  assert.equal(status(low, 'pilot').reason, 'rank');
  assert.equal(low.send('pilot', 'with', 500, hires[0].id), false);
  const none = squadron({ rank: 2 });
  land(none);
  assert.equal(status(none, 'pilot').reason, 'none');
  const full = squadron({ rank: 2, wing: 4, hires });
  land(full);
  assert.equal(status(full, 'pilot').reason, 'full');
  const late = squadron({ rank: 2, hires });
  land(late);
  late.phase = 'wave';
  late.waveIndex = late.waveTotal - 1;
  assert.equal(status(late, 'pilot').reason, 'late');
  const elite = squadron({ rank: 2, wing: 1, hires });
  land(elite);
  assert.ok(send(elite, 'elite'));
  assert.equal(status(elite, 'pilot').reason, 'other');
  const pilot = squadron({ rank: 2, wing: 1, hires });
  land(pilot);
  assert.equal(pilot.send('pilot', 'with', 500, 'nobody'), false, 'only one on the card');
  assert.ok(send(pilot, 'pilot', 'with', hires[0].id));
  assert.equal(status(pilot, 'pilot').reason, 'sent');
  assert.equal(status(pilot, 'elite').reason, 'other');
});

test('two orders a battle: the third is refused, and the panel says two went', () => {
  const hires = toHire('compact', ['rookie']), sim = battle({ hires });
  land(sim);
  for (const [id, who] of [['elite'], ['pilot', hires[0].id]]) assert.ok(send(sim, id, 'with', who), id);
  const [r, progress] = bank(sim);
  for (const id of ['fighters', 'bombers']) {
    assert.equal(status(sim, id).reason, 'limit');
    assert.equal(send(sim, id), false);
    const card = bayModel(r, sim, progress).send.orders.find((o) => o.id === id);
    assert.deepEqual([card.price, card.disabled], ['Two sent', true]);
  }
});

test('a pilot costs by the tier they fly at, as the owner approved them, and climbs as any order does', () => {
  assert.deepEqual(PILOT_PRICES, { rookie: 350, regular: 500, veteran: 800 });
  const hires = toHire('compact', ['rookie', 'regular', 'veteran']), sim = battle({ hires });
  land(sim);
  const factor = (1 + 0.08 * 7) * (1 - sim.ship.perks.aboard), ten = (n) => Math.round(n / 10) * 10;
  for (const m of hires) assert.equal(orderPrice(sim, 'pilot', m.id), ten(PILOT_PRICES[m.tier] * factor));
  const [run, progress] = bank(sim), r = orderAboard(run, sim, progress, 'bombers', 'with');
  assert.ok(r.ok);
  const p = orderAboard(r.run, sim, progress, 'pilot', 'with', hires[0].id);
  assert.equal(p.run.spent - r.run.spent, ten(PILOT_PRICES.rookie * factor * 1.5));
  assert.deepEqual(orderAboard(run, sim, progress, 'pilot', 'with', hires[0].id), { ok: false, reason: 'sent' });
});

test('the panel: a card per pilot with their tier and price, the credits short said, a refusal in the price\'s place', () => {
  const hires = toHire('compact', ['regular', 'regular']), sim = squadron({ rank: 2, hires });
  land(sim);
  const [run, progress] = bank(sim), price = orderPrice(sim, 'pilot', hires[0].id).toLocaleString('en-US');
  assert.deepEqual(bayModel(run, sim, progress).send.pilots, hires.map((m) => ({ who: m.id, name: m.callsign, tier: 'regular', price, disabled: false })));
  assert.equal(bayModel(run, sim, { ...progress, credits: 0 }).send.pilots[0].price, `${price}, short`);
  assert.ok(bayModel(run, sim, { ...progress, credits: 0 }).send.pilots[0].disabled);
  send(sim, 'pilot', 'with', hires[0].id);
  assert.deepEqual(bayModel(run, sim, progress).send.pilots, [{ who: null, name: 'Named pilot', tier: '', price: 'Already sent', disabled: true }]);
});

test('still inside as their bay goes, a pilot is refunded, not hired, and may be asked again', () => {
  const hires = toHire('compact', ['regular']), sim = battle({ hires });
  unshield(sim, sim.home.cap);
  land(sim);
  assert.ok(send(sim, 'pilot', 'with', hires[0].id));
  const cap = sim.home.cap, bay = cap.plan.bays.indexOf(sim.player.landing.bay), part = cap.parts.find((p) => p.role === 'bay' && p.mount.bay === bay), events = [];
  for (let i = 0; i < 5 && part.alive; i++) events.push(...bombed(sim, part));
  calm(sim, 1, events);
  assert.equal(typed(events, 'orderRefunded').length, 1);
  assert.equal(sim.pilotLog[hires[0].id], undefined);
  assert.equal(sim.wing.length, 0);
});

test('a squadron sector answers a pilot as a card of that many with that mate in it is sized: its waves, and one of room', () => {
  for (const side of ['compact', 'hegemony']) {
    for (const tier of ['rookie', 'veteran']) {
      const [mate] = toHire(side, [tier]), sizes = (sim) => sim.waves.map((w) => w.reduce((n, g) => n + g.count, 0));
      const sim = squadron({ side, rank: 2, wing: 2, hires: [mate] }), card = squadron({ side, rank: 2, wing: 3, squad: [mate] });
      land(sim);
      const was = sizes(sim), room = sim.fieldMax;
      assert.ok(send(sim, 'pilot', 'with', mate.id));
      assert.equal(sim.fieldMax, room + 1, `${side} ${tier}`);
      assert.ok(sim.fieldMax < card.fieldMax, 'the rest of its room is owed until the wing is full');
      // A card's third place can round to a ship fewer than its second: none planned is taken away.
      assert.deepEqual(sizes(sim).slice(1), sizes(card).map((n, i) => Math.max(n, was[i])).slice(1), `${side} ${tier}`);
    }
  }
});

test('a hired pilot lost is one of yours lost, to the radio, for the rest of the run', () => {
  const { war: { campaign } } = startingProgress(5), side = campaign.sides[0], hires = hiresFor(campaign, side, rankPerks(2)), [who] = hires;
  const r = { ...createRun(3, [], 'wayfarer', side, {}, 0, [], [], '', null, null, hires), sector: 8 };
  const met = (downed) => ({ ...r, war: { ...r.war, met: { [who.id]: { downed, killedYou: false, kills: 0, hired: true } } } });
  assert.equal(sectorOptions(met({ how: 'burned', by: 'other' })).sector.radio.lost, 1);
  assert.equal(sectorOptions(met(null)).sector.radio.lost, 0);
});

test('the bank settles a hired pilot once, as a mate, and the run never offers them again', () => {
  const progress = { ...startingProgress(5) }, { campaign } = progress.war, side = campaign.sides[0], perks = rankPerks(2);
  const hires = hiresFor(campaign, side, perks), [who] = hires;
  const base = { ...createRun(3, [], 'wayfarer', side, {}, 0, [], [], '', null, null, hires), sector: 8 };
  assert.equal(sectorOptions(base).sector.hires.length, hires.length);
  const flown = { ...base, war: { ...base.war, met: { [who.id]: { downed: null, killedYou: false, kills: 2, hired: true } } } };
  assert.ok(!sectorOptions(flown).sector.hires.some((m) => m.id === who.id), 'not hired twice in a run');
  assert.ok(!sectorOptions(flown).sector.squadron.some((m) => m.id === who.id), 'and they fly that sector only');
  const { war, line } = bankWar(progress.war, flown, {}, flown.war.met, perks);
  const was = campaign.rosters[side].find((p) => p.id === who.id), now = war.campaign.rosters[side].find((p) => p.id === who.id);
  assert.equal(now.record.you.wing, was.record.you.wing + 1, 'a run on your wing');
  assert.equal(now.record.runs, was.record.runs + 1, 'once');
  assert.equal(now.record.kills, was.record.kills + 2);
  assert.equal(now.last.fate, 'home');
  assert.deepEqual(line.squadron.map((m) => m.id), [who.id], 'and the summary names them');
  assert.equal(bankWar(progress.war, base, {}, {}, perks).line.squadron.length, 0, 'nobody hired: nobody named');
});

test('shot down, a hired pilot rolls to live as a mate does', () => {
  const { war: { campaign } } = startingProgress(5), side = campaign.sides[0], perks = rankPerks(2), hires = hiresFor(campaign, side, perks), [who] = hires;
  const met = { [who.id]: { downed: { how: 'burned', by: 'other' }, killedYou: false, kills: 0, hired: true } };
  let lived = 0;
  for (let seed = 0; seed < 60; seed++) {
    const r = { ...createRun(seed, [], 'wayfarer', side, {}, 0, [], [], '', null, null, hires), sector: 8 };
    const { war, line } = bankWar({ campaign, history: [] }, r, {}, met, perks), p = war.campaign.rosters[side].find((x) => x.id === who.id);
    if (p) {
      lived++;
      assert.ok(p.out >= 1 && p.out <= 3);
    }
    assert.equal(line.squadron[0].fate, p ? 'downed' : 'killed');
  }
  assert.ok(lived > 20 && lived < 60, `some live and some die: ${lived} of 60`);
});

test('what a sector\'s log says of the hired is carried by the run to the next', () => {
  const hires = toHire('compact', ['regular']), sim = squadron({ rank: 2, wing: 1, hires });
  land(sim);
  send(sim, 'pilot', 'with', hires[0].id);
  calm(sim, 4);
  for (let i = 0; i < 5; i++) sim.step(DT, controls(sim));
  const run0 = { ...createRun(2, [], 'wayfarer', 'compact', {}, 0, [], [], '', null, null, hires), sector: 8 };
  sim.cleared = true;
  const next = advanceRun(run0, sim, 0);
  assert.equal(next.war.met[hires[0].id].hired, true);
  assert.equal(sectorOptions(next).sector.hires.length, 0);
});
