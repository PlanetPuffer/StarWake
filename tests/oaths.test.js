// A score to settle as it is flown (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4.1): the rival sworn to
// you or to a squadmate, the mate who swears back, and what neither may do. Who swears is decided in story.js
// (tests/story.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { TITLES } from '../src/sim/story.js';
import { forwardOf } from '../src/sim/flight.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { flightOf } from './flightkit.js';
import { matesAt, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

/** `seconds` flown straight at half throttle, `each` told after each step; the events. */
function step(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, controls(sim, { throttle: 0.5 }));
    events.push(...sim.drainEvents());
    each();
  }
  return events;
}
const rivals = (sim) => sim.enemies.filter((e) => e.alive && e.role === 'rival');
const deed = (what, who, more = {}) => ({ what, who, name: 'KITE', at: 1, ...more });

/**
 * A squadron sector with `wing` mates and no waves, and a flight of `size` arrived 700 ahead; `set(pilots, mates)`
 * writes what they remember before it comes.
 */
function meet({ size = 1, wing = 0, seed = 1, set = () => {}, seconds = 2, side = 'compact' } = {}) {
  const sim = squadronSim({ side, wing, seed });
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  step(sim, 2);
  const pilots = flightOf(side, size, seed).map((p) => ({ ...p })), mates = sim.wing.filter((w) => w.mate);
  set(pilots, mates);
  const f = sim.player.flight;
  const ships = sim.spawnFlight(pilots, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 700));
  const events = [...sim.drainEvents(), ...step(sim, seconds)];
  return { sim, pilots, ships, mates, events };
}
/** Ship `ship` shot down by `source`'s bolts. */
function down(sim, ship, source, owner) {
  const events = [];
  for (let i = 0; i < 20 && ship.alive; i++) {
    ship.dmg.shield = 0;
    sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner, life: 1, radius: 0.6, source });
    events.push(...step(sim, DT));
  }
  assert.ok(!ship.alive, 'the shots missed');
  return events;
}

test('one sworn to you comes for you above their habit, and says so', () => {
  const { sim, ships: [e], events } = meet({ wing: 3, set: ([p]) => Object.assign(p, { owes: 'you', habit: 'grudge' }) });
  assert.deepEqual(e.pilot.sworn, { to: 'you', name: 'YOU' });
  e.flying.hurtBy = sim.wing[0].id; // a grudge-holder's habit would have them turn on whoever hurt them
  let off = 0;
  step(sim, 8, () => { if (e.mind.foe !== sim.player) off++; });
  assert.equal(off, 0);
  const came = events.find((ev) => ev.type === 'pilotArrive'), oath = events.find((ev) => ev.type === 'oath');
  assert.equal(came.sworn, 'YOU');
  assert.deepEqual([oath.id, oath.callsign, oath.to, oath.foe], [e.id, e.pilot.callsign, 'YOU', true]);
});

test('one sworn to a squadmate goes for them, however near you are; with them down it is over, and they fly by their habit', () => {
  let wanted = null;
  const { sim, ships: [e] } = meet({ wing: 3, set: ([p], mates) => { wanted = mates[2]; Object.assign(p, { owes: mates[2].mate.id, habit: 'hunter' }); } });
  assert.deepEqual(e.pilot.sworn, { to: wanted.mate.id, name: wanted.callsign });
  let off = 0;
  step(sim, 6, () => { if (e.mind.foe !== wanted) off++; });
  assert.equal(off, 0, 'a hunter would have come for you');
  down(sim, wanted, e.id, 'enemy');
  assert.equal(e.pilot.sworn, null);
  step(sim, 3);
  assert.equal(e.mind.foe, sim.player);
});

test('one sworn never breaks off, however hurt; the same pilot unsworn does', () => {
  for (const owes of [undefined, 'you']) {
    const { sim, ships: [e] } = meet({ set: ([p]) => Object.assign(p, { habit: 'grudge', traits: { accuracy: 0.4, aggression: 0.4, nerve: 0, reflexes: 0.4 }, ...(owes ? { owes } : {}) }) });
    e.dmg.shield = 0;
    e.dmg.hull = 0.3 * e.dmg.hullMax;
    let broke = false;
    step(sim, 4, () => { broke ||= e.mind.doing === 'break'; });
    assert.equal(broke, !owes, owes ?? 'unsworn');
  }
});

test('no oath with the mate they want away, and none with nothing remembered', () => {
  const away = meet({ wing: 2, set: ([p]) => Object.assign(p, { owes: 'pnobody' }) });
  const none = meet({ wing: 2 });
  for (const { ships, sim, events } of [away, none]) {
    assert.equal(ships[0].pilot.sworn, null);
    assert.ok(sim.wing.every((w) => !w.pilot?.sworn));
    assert.ok(!events.some((ev) => ev.type === 'oath'));
    assert.ok(!('sworn' in events.find((ev) => ev.type === 'pilotArrive')));
  }
});

test('in a flight: the sworn one holds a place on you, and never more than two are on you or on your mates', () => {
  for (const to of ['you', 'mate']) for (const seed of [2, 5, 9]) {
    let last = null;
    const { sim, ships } = meet({ size: 5, wing: 4, seed, set: (pilots, mates) => { last = to === 'you' ? 'you' : mates[3].mate.id; pilots[0].owes = last; } });
    let onYou = 0, onMates = 0, off = 0, seen = 0;
    step(sim, 20, () => {
      const flying = rivals(sim).filter((e) => e.mind.doing === 'hunt' && !e.pilot.broke);
      onYou = Math.max(onYou, flying.filter((e) => e.mind.foe === sim.player).length);
      onMates = Math.max(onMates, flying.filter((e) => e.order?.quarry && e.order.quarry !== sim.player).length);
      if (!ships[0].alive || !ships[0].pilot.sworn || ships[0].pilot.broke) return;
      seen++;
      const foe = to === 'you' ? sim.player : sim.wing.find((w) => w.mate?.id === last);
      if (ships[0].mind.foe !== foe) off++;
    });
    assert.ok(onYou <= 2, `${to} ${seed}: ${onYou} on you`);
    assert.ok(onMates <= 2, `${to} ${seed}: ${onMates} on your mates`);
    assert.ok(seen > 100 && off === 0, `${to} ${seed}: off them ${off} of ${seen}`);
  }
});

test('one sworn leaves with their side when it breaks', () => {
  const { sim, ships } = meet({ size: 3, set: (pilots) => { pilots[0].owes = 'you'; } });
  down(sim, ships[1], sim.player.id, 'player');
  const events = [...down(sim, ships[2], sim.player.id, 'player'), ...step(sim, 6)];
  assert.ok(events.some((ev) => ev.type === 'flightBreaks'));
  assert.ok(events.some((ev) => ev.type === 'pilotOut' && ev.id === ships[0].id));
});

test('a squadmate swears back, and hunts that rival before one who shot them or one nearer; they still break off', () => {
  const { sim, ships, mates, events } = meet({ size: 2, wing: 2, set: (pilots, [w]) => { w.mate.deeds = [deed('fell', pilots[1].id)]; } });
  const [w] = mates, foe = ships[1];
  assert.deepEqual(w.pilot.sworn, { to: foe.pilot.id, name: foe.pilot.callsign });
  const oath = events.find((ev) => ev.type === 'oath');
  assert.deepEqual([oath.id, oath.callsign, oath.to, oath.foe], [w.id, w.callsign, foe.pilot.callsign, false]);
  w.temper.roam = 5000;
  w.flying.habit = 'grudge';
  sim.lead.shotAt = 1e9; // you lead, so both hunt
  let hunted = 0, other = 0;
  step(sim, 8, () => {
    w.attacker = ships[0].id;
    w.attackedAt = sim.time;
    if (!foe.alive || w.mind.doing === 'escort') return;
    if (w.mind.foe === foe) hunted++;
    else other++;
  });
  assert.ok(hunted > 100, `hunted ${hunted}, other ${other}`);
  assert.ok(other <= 3 * Math.ceil(1 / DT), `other ${other}`);
  w.flying.fly.breakAt = 0.5;
  w.pilot.broke = false;
  w.dmg.shield = 0;
  w.dmg.hull = 0.2 * w.dmg.hullMax;
  step(sim, 0.2);
  assert.ok(w.pilot.broke, 'their nerve is theirs');
  if (foe.alive) down(sim, foe, sim.player.id, 'player');
  assert.equal(w.pilot.sworn, null, 'it is settled');
});

test("a mate in your capital's bay when their rival falls comes back out sworn to nobody", () => {
  const mates = matesAt('compact', 'regular', 3), mix = Object.freeze({ kind: 'squadron', role: 'defence', wing: 3, capital: 'meridian' });
  const run = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: 6, planet: false, twist: null, territory: { kind: 'yours', sides: ['hegemony'] }, mix };
  const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(7), side: 'compact' }) });
  sim.invincible = true;
  sim.phaseTimer = Infinity;
  const until = (done, seconds = 90) => {
    for (let t = 0; t < seconds && !done(); t += DT) {
      for (const e of sim.enemies) if (e.role !== 'rival') e.alive = false;
      step(sim, DT);
    }
    assert.ok(done(), 'the set-up');
  };
  step(sim, 4);
  const w = sim.wing.find((x) => x.mate), [p] = flightOf('compact', 1, 3), back = () => sim.wing.find((x) => x.alive && x !== w && x.mate?.id === w.mate.id);
  w.mate.deeds = [deed('fell', p.id)];
  const [e] = sim.spawnFlight([p], sim.player.flight.position.clone().add(new Vector3(0, 0, -1500)));
  e.stun = 1e3;
  assert.equal(w.pilot.sworn.to, p.id);
  w.dmg.hull = 0.1 * w.dmg.hullMax;
  until(() => sim.home.stowed.length > 0);
  e.arrival = 0;
  down(sim, e, sim.player.id, 'player');
  until(back);
  assert.equal(back().pilot.sworn, null);
});

test('one oath a side in a sector', () => {
  const { sim, pilots } = meet({ size: 3, wing: 3, set: (ps, mates) => {
    for (const p of ps) p.owes = 'you';
    for (const w of mates) w.mate.deeds = [deed('fell', ps[0].id)];
  } });
  assert.equal(rivals(sim).filter((e) => e.pilot.sworn).length, 1);
  assert.equal(sim.wing.filter((w) => w.pilot?.sworn).length, 1);
  const f = sim.player.flight.position;
  sim.spawnFlight(pilots.map((p) => ({ ...p, id: `${p.id}x`, owes: 'you' })), f.clone().add(new Vector3(0, 900, 0)));
  assert.equal(rivals(sim).filter((e) => e.pilot.sworn).length, 1);
});

test('a nemesis arrives by their title, and goes down by it: the last time says so', () => {
  for (const falls of [0, 2]) {
    const { sim, ships: [e], events } = meet({ set: ([p]) => Object.assign(p, { nemesis: { title: TITLES.closer, falls } }) });
    assert.equal(events.find((ev) => ev.type === 'pilotArrive').title, TITLES.closer);
    const fall = down(sim, e, sim.player.id, 'player').find((ev) => ev.type === 'pilotDown');
    assert.deepEqual([fall.title, fall.falls], [TITLES.closer, falls + 1]);
  }
  const { sim, ships: [e] } = meet({ wing: 1, set: ([p]) => Object.assign(p, { nemesis: { title: TITLES.closer, falls: 2 } }) });
  const fall = down(sim, e, sim.wing[0].id, 'wing').find((ev) => ev.type === 'pilotDown');
  assert.ok(!('falls' in fall), 'a squadmate\'s kill is no victory of yours');
});

test('nothing in the fight reads the radio: silenced, a sworn flight against a sworn wing ends the same', () => {
  const end = (silent) => {
    const { sim } = meet({ size: 4, wing: 3, seed: 7, seconds: 0, set: (ps, mates) => {
      ps[0].owes = 'you';
      ps[0].nemesis = { title: TITLES.closer, falls: 1 };
      mates[0].mate.deeds = [deed('fell', ps[0].id)];
    } });
    if (silent) sim.radio.say = () => null;
    step(sim, 25);
    return [...sim.enemies, ...sim.wing].map((s) => [s.id, s.dmg.hull, s.dmg.shield, ...s.flight.position.toArray()].join(' ')).join('\n');
  };
  assert.equal(end(false), end(true));
});

test('what the war remembers changes nothing where no rival comes and no squadmate flies', () => {
  const fly = (told) => {
    const { campaign } = newWar(4), [foe] = campaign.rosters.hegemony;
    if (told) Object.assign(foe, { nemesis: { title: TITLES.closer, falls: 1 }, deeds: [deed('fell', 'you', { name: '' })] });
    const war = { history: [], ...newWar(4), campaign, ...(told ? { beaten: [{ name: 'A B', callsign: 'PYRE', side: 'hegemony', title: TITLES.patient, front: 'x', at: 1 }] } : {}) };
    const progress = { ...startingProgress(4), side: 'compact', war };
    const run = { ...createRun(4, [], 'wayfarer', 'compact', {}, 0, castFor(campaign, 'compact')), sector: 4, planet: false, boss: null, twist: null };
    const sim = createSim({ ...sectorOptions(run), ship: shipStats(progress) });
    for (let i = 0; i < 40 / DT; i++) sim.step(DT, controls(sim, { throttle: 0.6, fire: i % 40 < 20 }));
    assert.ok(!sim.enemies.some((e) => e.role === 'rival') && sim.enemies.length > 0, 'the set-up: a plain fight');
    const events = sim.drainEvents().map((e) => e.type);
    return { bars: sim.player.plan.parts.filter((p) => p.material === 'bar').length, events, rng: sim.rng.next(), ships: [sim.player, ...sim.enemies].map((s) => [s.id, s.dmg.hull, ...s.flight.position.toArray()]) };
  };
  const plain = fly(false), told = fly(true);
  assert.deepEqual([plain.bars, told.bars], [0, 1]);
  assert.deepEqual({ ...told, bars: 0 }, plain);
});
