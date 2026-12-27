// The story's third chapter's sector, the standoff (sim/standoff.js): two warships nose to nose, kept from firing while
// rogues strike at both, for a pilot of any side or none; won, lost, its card on the route and what it says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { createRng } from '../src/core/rng.js';
import { ENVIRONMENTS, STAR_HEAT_RANGE, planSector } from '../src/gen/scene.js';
import { CAPITAL_KEEP, bodyClearance } from '../src/sim/bodyclear.js';
import { LANE_TIME } from '../src/sim/broadside.js';
import { CAPITAL_TURN, capitalHull } from '../src/sim/capital.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { takesIn } from '../src/sim/landing.js';
import { OBJECTIVES } from '../src/sim/objectives.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, fitMates, routeCards, sectorOptions } from '../src/sim/run.js';
import { SPECIAL_KINDS } from '../src/sim/sectormix.js';
import { ANGER, ANSWERS, GAP, HALF, HOLD_TIME, ROOM, SHIPS, START_OFF, STRIKES, layStandoff, offLine, planStrikes } from '../src/sim/standoff.js';
import { STANDOFF_MIX, offerStory } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { CHAPTERS_OUT, voyageAfter } from '../src/sim/voyage.js';
import { createSim } from '../src/sim/world.js';
import { raidersAhead } from '../src/render/raidersahead.js';
import { phaseLabel } from '../src/ui/hud.js';
import { arrivalGoal, messageFor } from '../src/ui/messages.js';
import { cardLines } from '../src/ui/routemodel.js';
import { matesAt } from './handskit.js';
import { DT, controls } from './simkit.js';

const SIDES = [null, 'compact', 'hegemony', 'bloom'];
const typed = (events, type) => events.filter((e) => e.type === type);
function standoffSim({ number = 6, seed = 7, side = 'compact', mates = 0 } = {}) {
  const run = { ...createRun(seed, [], 'wayfarer', side, {}, 0, [], mates ? matesAt(side, 'regular', mates, seed) : []), sector: number, planet: false, twist: null, boss: null, capital: null, battle: null, territory: fillTerritory('open', side), mix: { ...STANDOFF_MIX, wing: mates } };
  const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }), loadout: mergeLoadout({}) });
  sim.invincible = true;
  return sim;
}
/** Step until `until(sim)`, every rogue there but `spare(e)` gone the step it is met; every event of it. */
function fly(sim, until, { seconds = 200, spare = () => true } = {}) {
  const events = [];
  for (let t = 0; t < seconds && !until(sim); t += DT) {
    for (const e of sim.enemies) if (e.attacker && !spare(e)) e.alive = false;
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('wherever its worlds and its star are, both ships lie clear of them, nose to nose, and so do you, a world behind the gap', () => {
  for (const environment of ENVIRONMENTS) for (let seed = 1; seed <= 25; seed++) {
    const plan = planSector(seed, environment, { sector: 6 }), lay = layStandoff(plan), name = `${environment} ${seed}`;
    const bodies = [...plan.planets.map((p) => ({ pos: new Vector3(...p.pos), harm: p.radius })), { pos: new Vector3(...plan.star.pos), harm: plan.star.radius * STAR_HEAT_RANGE }];
    for (const s of lay.ships) assert.ok(bodyClearance(capitalHull(CAPITAL_PLANS[s.design]), s.position, s.quaternion, bodies, 200) >= CAPITAL_KEEP, `${name}: the ${s.design}`);
    for (const b of bodies) assert.ok(b.pos.distanceTo(lay.start) - b.harm >= CAPITAL_KEEP, `${name}: you`);
    const [a, b] = lay.ships, nose = (s) => s.position.clone().add(new Vector3(0, 0, -HALF).applyQuaternion(s.quaternion));
    assert.ok(Math.abs(nose(a).distanceTo(nose(b)) - GAP) < 5, name);
  }
});

for (const side of SIDES) test(`flying for ${side ?? 'no one'}: held, both lower their guns and turn away, those left run unpaid, and the gate opens`, () => {
  const sim = standoffSim({ side }), [a, b] = sim.capitals, at = sim.capitals.map((c) => c.flight.position.clone()), faced = a.flight.quaternion.clone();
  const lay = layStandoff(sim.plan);
  assert.deepEqual(sim.capitals.map((c) => [c.design, c.side]), SHIPS.map((s) => [s.design, s.side]));
  assert.ok([...sim.asteroids, ...sim.hulks].every((r) => offLine(lay, r.pos.toArray()) - r.radius >= ROOM - 1e-6), 'no rock among them');
  assert.ok(Math.abs(sim.player.flight.position.distanceTo(lay.mid) - START_OFF) < 10);
  assert.equal(phaseLabel(sim), arrivalGoal(sim));
  assert.equal(arrivalGoal(sim), 'KEEP THE ROGUES OFF BOTH SHIPS');
  let events = fly(sim, (s) => s.mission.elapsed >= HOLD_TIME - 1, { spare: () => false });
  assert.equal(phaseLabel(sim), 'STANDOFF · 0:01 · KEEP THE ROGUES OFF');
  assert.equal(typed(events, 'standoffStrike').length, STRIKES.length);
  assert.ok(typed(events, 'spawn').filter((e) => e.ship.attacker).every((e) => e.ship.side === 'rogue'));
  assert.equal(typed(events, 'broadside').length, 0);
  sim.capitals.forEach((c, i) => assert.ok(c.flight.position.distanceTo(at[i]) < 1e-9, 'they lie still'));
  assert.equal(typed(events, 'callout').some((e) => /^A Bloom pilot/.test(e.text)), side === 'bloom');
  const left = sim.spawnEnemy('dart', new Vector3(0, 500, 0), undefined, 7, { side: 'rogue' });
  left.attacker = true;
  events = fly(sim, (s) => s.phase === 'gate');
  assert.equal(sim.mission.won, true);
  assert.equal(left.alive, false);
  assert.ok(a.peace && b.peace && a.hullBar === null && sim.score > 0);
  const { objective } = typed(events, 'sectorClear')[0];
  assert.deepEqual([objective.kind, objective.won, objective.deduction], ['standoff', true, 0]);
  const before = a.flight.quaternion.clone(), paid = sim.score;
  sim.step(DT, controls(sim));
  assert.ok(a.flight.quaternion.angleTo(before) <= CAPITAL_TURN * DT + 1e-6, 'no faster than such a ship turns');
  fly(sim, () => false, { seconds: 60 });
  assert.equal(sim.score, paid, 'paid once');
  assert.ok(a.flight.quaternion.angleTo(faced) > 1.2 && a.flight.position.distanceTo(b.flight.position) > 1000, 'and they part');
});

test('sitting out loses it: nobody else stops the strikes', () => {
  for (const seed of [2, 3]) {
    const sim = standoffSim({ seed, side: null });
    fly(sim, (s) => s.mission.done);
    assert.equal(sim.mission.won, false, `seed ${seed}`);
    assert.ok(sim.mission.elapsed < HOLD_TIME - 15);
  }
});

test('only a rogue\'s hit angers a ship, by its damage, and it cools once left alone; yours, a mate\'s and a turret\'s never do', () => {
  const sim = standoffSim(), [a, b] = sim.capitals;
  for (const owner of ['player', 'wing', 'cover']) a.struck({ owner, side: 'compact', damage: 1e4 });
  a.struck({ owner: 'enemy', side: 'hegemony', damage: 1e4 });
  assert.equal(a.anger, 0);
  const shoot = (owner, side) => {
    const from = a.marks[0].flight.position.clone().add(new Vector3(0, 60, 0));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0), damage: 30, owner, side, ttl: 1, life: 1, radius: 1 });
    for (let i = 0; i < 20; i++) sim.step(DT, controls(sim));
  };
  shoot('player');
  assert.equal(a.anger, 0);
  shoot('enemy', 'rogue');
  assert.ok(Math.abs(a.anger - 30 / (ANGER.temper * sim.difficulty.damage)) < 1e-9);
  assert.equal(b.anger, 0);
  const was = a.anger;
  for (let i = 0; i < ANGER.after / DT; i++) sim.step(DT, controls(sim));
  assert.ok(a.anger < was);
});

test('lost: the lanes light two seconds before a shell leaves, the other answers, the run goes on and the chapter waits', () => {
  const sim = standoffSim(), [a, b] = sim.capitals;
  fly(sim, (s) => s.mission.elapsed > 5);
  const heard = [];
  b.struck({ owner: 'enemy', side: 'rogue', damage: 1e6 });
  assert.equal(sim.mission.won, false);
  assert.ok(b.volley && !a.volley);
  const t0 = sim.time;
  for (let i = 0; i < 14 / DT && sim.phase !== 'gate'; i++) { sim.step(DT, controls(sim)); for (const e of sim.drainEvents()) heard.push({ ...e, t: sim.time - t0 }); }
  const fired = typed(heard, 'broadside');
  assert.deepEqual(fired.slice(0, 2).map((e) => e.id), [b.id, a.id]);
  const cried = typed(heard, 'callout').filter((e) => /^They fired/.test(e.text));
  assert.deepEqual(cried.map((e) => e.side), [a.side, b.side], 'the ship fired at first');
  assert.ok(cried[0].t >= LANE_TIME - 2 * DT, 'and not before');
  assert.ok(fired[0].t >= LANE_TIME - 2 * DT && fired[1].t >= ANSWERS + LANE_TIME - 2 * DT);
  assert.equal(sim.phase, 'gate');
  assert.ok(sim.player.alive);
  assert.equal(typed(heard, 'sectorClear')[0].objective.deduction, 0);
  assert.equal(messageFor(typed(heard, 'standoffLost')[0], sim).centre.head, 'BASTION ABOUT TO FIRE');
  const run = { voyage: { heard: 12, done: 2, rank: 6 }, sector: 6 };
  assert.equal(voyageAfter(run, sim).done, 2);
});

test('most of a strike goes for the ships, some for you; one you hit turns on you', () => {
  const sim = standoffSim({ side: null });
  fly(sim, (s) => s.mission.elapsed > 85);
  const rogues = sim.enemies.filter((e) => e.attacker), raiders = rogues.filter((e) => e.raids);
  assert.ok(raiders.length > rogues.length / 2 && raiders.length < rogues.length, `${raiders.length} of ${rogues.length}`);
  const [one] = raiders;
  assert.equal(one.ai.quarry, one.raids);
  one.spottedAt = sim.time;
  sim.player.flight.position.copy(one.flight.position).add(new Vector3(0, 80, 0));
  for (let i = 0; i < 1.6 / DT; i++) sim.step(DT, controls(sim));
  assert.equal(one.ai.quarry, sim.player);
});

test('the same seed flies the same fight', () => {
  const [a, b] = [1, 2].map(() => { const sim = standoffSim({ seed: 11 }); fly(sim, (s) => s.mission.elapsed > 70); return [sim.capitals.map((c) => c.anger), sim.enemies.map((e) => e.flight.position.toArray())]; });
  assert.deepEqual(a, b);
});

test('its card: dealt once the third chapter is out, on every second sector from 5, with up to three of your squadron; never by the mix', () => {
  assert.ok(!SPECIAL_KINDS.some(([id]) => id === 'standoff'));
  assert.equal(OBJECTIVES.standoff.share, 0);
  const voyage = { heard: 12, done: 2, rank: 6 };
  const at = (sector, mates = []) => ({ ...createRun(12, [], 'wayfarer', 'compact', {}, 0, [], mates), sector, route: Array(sector - 1).fill(0) });
  const offered = (sector, out, mates) => { const run = at(sector, mates); return offerStory(routeCards(run), { run, k: sector + 1, voyage, out, mates: mates?.length }).filter((c) => c.mix.kind === 'standoff'); };
  if (CHAPTERS_OUT < 3) for (const s of [4, 5, 6]) assert.equal(offered(s, CHAPTERS_OUT).length, 0, 'the chapter is not in the game yet');
  assert.deepEqual([3, 4, 5, 6, 7].map((s) => offered(s, 3).length), [0, 1, 0, 1, 0]);
  const [card] = offered(4, 3);
  assert.deepEqual([card.mix.wing, card.territory.kind, card.boss, card.twist], [0, 'open', null, null]);
  assert.equal(offered(4, 3, matesAt('compact', 'regular', 4))[0].mix.wing, 3);
  assert.ok(cardLines(card, 5).some((l) => /STANDOFF/.test(l.text)));
});

test('a frigate\'s missiles follow the ship it was sent at, and let through they alone take a third of its temper by the end', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = standoffSim({ seed, side: null }), hits = [], roles = new Map();
    fly(sim, (s) => {
      for (const e of s.enemies) roles.set(e.id, e.role);
      if (!hits.on) s.capitals.forEach((c) => { const { struck } = c, was = () => c.anger; hits.on = true; c.struck = (shot) => { const before = was(); struck(shot); if (roles.get(shot.source) === 'frigate') hits.push(was() - before); }; });
      return s.mission.done;
    }, { spare: (e) => e.role === 'frigate' });
    assert.ok(hits.length >= 4, `seed ${seed}: ${hits.length} hits`);
    assert.ok(hits.reduce((a, b) => a + b, 0) > 0.3, `seed ${seed}: ${hits}`);
  }
});

test('with the field full, the frigate is the next one in', () => {
  const sim = standoffSim({ number: 20, side: null }), calm = (s) => { for (const c of s.capitals) c.anger = 0; }, frigate = () => sim.enemies.some((e) => e.role === 'frigate');
  fly(sim, (s) => (calm(s), s.mission.elapsed > 118));
  assert.equal(frigate(), false, 'full');
  for (const e of sim.enemies.filter((x) => x.attacker).slice(0, 1)) e.alive = false;
  fly(sim, (s) => (calm(s), frigate()), { seconds: 5 });
  assert.ok(frigate());
});

test('a hit angers by who fired it as well as by its damage: a gunboat less than a dart, a frigate three times as much', () => {
  const sim = standoffSim({ seed: 3 }), [a] = sim.capitals;
  fly(sim, (s) => { for (const c of s.capitals) c.anger = 0; return ['dart', 'gunboat', 'frigate'].every((role) => s.enemies.some((e) => e.attacker && e.role === role)); }, { spare: () => sim.mission.elapsed > 110 });
  const by = (role) => { a.anger = 0; a.struck({ owner: 'enemy', side: 'rogue', damage: 1, source: sim.enemies.find((e) => e.attacker && e.role === role).id }); return a.anger; };
  const [dart, gunboat, frigate] = ['dart', 'gunboat', 'frigate'].map(by);
  assert.ok(Math.abs(gunboat - 0.6 * dart) < 1e-9 && Math.abs(frigate - 3 * dart) < 1e-9, `${dart} ${gunboat} ${frigate}`);
});

test('your own navy\'s officer speaks first as you arrive; to a pilot of neither both speak at once', () => {
  for (const side of SIDES) {
    const said = [], sim = standoffSim({ side });
    for (let t = 0; t < 4; t += DT) { sim.step(DT, controls(sim)); for (const e of typed(sim.drainEvents(), 'callout')) if (/^We came/.test(e.text)) said.push([e.side, sim.time]); }
    assert.equal(said.length, 2);
    const apart = said[1][1] - said[0][1];
    if (side === 'compact' || side === 'hegemony') assert.ok(said[0][0] === side && apart > 3, `${side}: ${said}`);
    else assert.ok(apart < 0.1, `${side}: ${said}`);
  }
});

test('no pilot can land in either ship, their own navy\'s or not, and its rogues are built in the jump', () => {
  for (const side of SIDES) for (const cap of standoffSim({ side }).capitals) assert.equal(takesIn(cap, side), false);
  const ahead = raidersAhead(standoffSim(), []).filter((g) => g.side === 'rogue');
  assert.deepEqual([...new Set(ahead.map((g) => g.role))].sort(), ['dart', 'frigate', 'gunboat']);
});

test('one you hit is turned for four seconds and then back at its ship, however many more land, till eight have gone', () => {
  const sim = standoffSim({ side: null });
  fly(sim, (s) => s.mission.elapsed > 85);
  const one = sim.enemies.find((e) => e.attacker && e.raids), on = [];
  one.dmg.hull = one.dmg.hullMax = 1e6;
  sim.player.flight.position.copy(one.flight.position).add(new Vector3(0, 80, 0));
  for (let t = 0; t < 16; t += DT) {
    sim.projectiles.spawn({ pos: one.flight.position.clone().add(new Vector3(0, 8, 0)), vel: new Vector3(0, -400, 0).add(one.flight.velocity), damage: 0.1, owner: 'player', side: null, ttl: 1, life: 1, radius: 1 });
    sim.player.flight.position.copy(one.flight.position).add(new Vector3(0, 80, 0));
    sim.step(DT, controls(sim));
    on.push(one.ai.quarry === sim.player);
  }
  const share = on.filter(Boolean).length / on.length;
  assert.ok(on.slice(0, 60 * 5).some(Boolean) && share > 0.3 && share < 0.7, `${share}, hit ${one.spottedAt}`);
});

test('the strikes grow a little with every sector and with each of your squadron, in darts and gunboats, about a third of the darts for you', () => {
  const mix = (wing) => ({ ...STANDOFF_MIX, wing }), total = (number, wing, of = () => true, what = 'count') => {
    let n = 0;
    for (let seed = 1; seed <= 5; seed++) for (const s of planStrikes(createRng(seed), number, { territory: fillTerritory('open', 'compact'), mix: mix(wing) })) for (const g of s.groups) if (of(g)) n += g[what];
    return n / 5;
  };
  const alone = [5, 7, 9, 12, 15, 20, 30].map((s) => total(s, 0)), squad = [0, 1, 2, 3].map((w) => total(9, w));
  assert.equal(alone[0], STRIKES.flatMap((s) => s.groups).reduce((n, g) => n + g.count, 0));
  alone.reduce((a, b) => (assert.ok(b > a || b === alone.at(-1), alone.join()), b));
  squad.reduce((a, b) => (assert.ok(b > a + 1, squad.join()), b));
  for (const w of [0, 3]) for (const s of [5, 12, 20]) {
    assert.equal(total(s, w, (g) => g.role === 'frigate'), 1);
    const hunting = total(s, w, undefined, 'hunt') / total(s, w);
    assert.ok(hunting > 0.25 && hunting < 0.45, `sector ${s}, ${w} mates: ${hunting}`);
  }
});

test('its card brings only the mates still fit: one shot down in the sector just flown stays behind', () => {
  const mates = matesAt('compact', 'regular', 3), run = { ...createRun(12, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: 4, route: Array(3).fill(0) };
  const wing = (log) => offerStory(routeCards(run), { run, k: 5, voyage: { heard: 12, done: 2, rank: 6 }, out: 3, mates: fitMates(run, log).length }).find((c) => c.mix.kind === 'standoff').mix.wing;
  assert.deepEqual([wing({}), wing({ [mates[0].id]: { downed: true } })], [3, 2]);
  // The route's own cards say so too, once the chapter is in the game.
  if (CHAPTERS_OUT >= 3) assert.equal(routeCards(run, undefined, { [mates[0].id]: { downed: true } }, run.home, { heard: 12, done: 2, rank: 6 }).find((c) => c.mix.kind === 'standoff').mix.wing, 2);
});

test('your squadron flies it with you, all of them named, and brings bigger strikes', () => {
  const count = (sim) => sim.mission.strikes.flatMap((s) => s.groups).reduce((n, g) => n + g.count, 0);
  const alone = standoffSim({ seed: 5 }), three = standoffSim({ seed: 5, mates: 3 });
  assert.equal(three.wing.length, 3);
  assert.ok(three.wing.every((w) => w.mate));
  assert.ok(count(three) > count(alone));
});
