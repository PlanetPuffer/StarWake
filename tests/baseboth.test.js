// One attack on your base fought in two places (the home-planet design's §14.3): what crosses with you, what goes on where you are not, and that nobody gains by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LAST } from '../src/sim/lastfliers.js';
import { SIZES, bothDrops, breaks, drops, forceAt, guardOf } from '../src/sim/baseattack.js';
import { ALONE, FOLLOWS, MENDS, PACE, SHOTS_STOPPED, beginBoth, bothWaves, createGroundAlone, setOut, settleBoth, shotsLeft } from '../src/sim/baseboth.js';
import { ABOVE } from '../src/sim/cruiserabove.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { CRUISER_PLANS } from '../src/gen/cruiserplan.js';
import { DOWN_TO, OVER } from '../src/sim/basespace.js';
import { RAIDER_PAY } from '../src/sim/baseraiders.js';
import { lies } from '../src/sim/stalkers.js';
import { DISARMED, errandGun } from '../src/sim/cruiserwave.js';
import { advanceRun, createRun, restartSector, routeCards, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { phaseLabel } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, crossed, usualAt, withPosts } from './basefightkit.js';

const begun = (o = {}) => baseSim({ kind: 'both', ...o });
/** `sim` flown for `seconds`, the pilot held out of it all; `each` after every step. What was told. */
function fly(sim, seconds, { each = () => {}, until = () => false } = {}) {
  const out = [], space = sim.baseFight.inSpace;
  for (let i = 0; i < Math.round(seconds / DT) && !until(); i++) {
    if (space) sim.player.flight.position.set(0, 700, 0);
    else sim.player.flight.position.set(0, 840, 0);
    sim.step(DT, controls(sim));
    out.push(...sim.drainEvents());
    each();
  }
  return out;
}
const record = (sim) => sim.baseFight.handBack();
const down = (e) => { e.dmg.hull = 0; e.alive = false; };

test('who comes: three dropships beside the cruiser at sector 7, four from 8 on, seven in a siege, in three waves and four; an attack in one place has its own', () => {
  assert.deepEqual([7, 8, 12].map((s) => bothDrops(s, 'assault')), [3, 4, 4]);
  assert.equal(bothDrops(12, 'siege'), 7);
  assert.deepEqual(['assault', 'siege'].map((size) => bothWaves(12, size).map((lots) => lots.length)), [[1, 1, 2], [2, 2, 2, 1]]);
  assert.equal(drops(7, 'assault'), 4);
  assert.equal(SIZES.siege.waves(9), 5);
});

test('only the very first dropship of an attack has set out before you come, a siege\'s second as little as any', () => {
  for (const size of ['assault', 'siege']) {
    const both = beginBoth({ by: 'hegemony', size, base: BASES.start }, { seed: 1, sector: 12 });
    assert.deepEqual([setOut(both, 0), setOut(both, 0), setOut(both, 1)].map((d) => d.gone), [PACE.begun, 0, 0], size);
  }
});

test('no shield vehicle comes in the first wave of a siege in both places, whose first is its largest', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { driven } = begun({ size: 'siege', sector: 12, seed, quiet: true }).baseFight, waves = bothWaves(12, 'siege'), loads = Array.from({ length: bothDrops(12, 'siege') }, () => driven.load());
    const at = loads.flatMap(({ all }, n) => (all[0].kind === 'shield' ? [n] : []));
    assert.equal(at.length, SIZES.siege.shields);
    assert.ok(at.every((n) => n >= waves[0].length), `seed ${seed}: ${at}`);
  }
});

test('in space the attacker holds, too, its cruiser comes over Cairn, and no satellite of theirs is there', () => {
  for (const [by, side] of [['hegemony', 'compact'], ['compact', 'hegemony']]) {
    const o = { base: BASES.full, seed: 3, by, side, land: 'rival' };
    let sim = begun(o);
    fly(sim, 1);
    sim = crossed(sim, o);
    fly(sim, ABOVE.at + 5);
    assert.equal(sim.rivalSat, null);
    assert.ok(sim.baseFight.cruiser?.alive);
    assert.ok(record(sim).cruiser.here);
  }
});

test('a cruiser kept away past its time has its first shot as long after it comes as ever, below and above', () => {
  const o = { base: BASES.full, seed: 3 }, late = 60;
  const kept = () => {
    const sim = begun({ ...o, above: true });
    sim.waveCruiser = { alive: false }; // (a wreck's place is not free)
    fly(sim, ABOVE.at + late);
    assert.equal(sim.baseFight.cruiser, null);
    return sim;
  };
  const below = crossed(kept(), o), struck = (events) => events.filter((e) => e.type === 'cruiserAbove' && ['lands', 'lost'].includes(e.what)).length;
  assert.equal(struck(fly(below, ABOVE.first - ABOVE.at - 5)), 0);
  assert.ok(shotsLeft(record(below)) === ABOVE.shots.assault);
  fly(below, 10);
  assert.equal(shotsLeft(record(below)), ABOVE.shots.assault - 1);
  const above = kept();
  above.waveCruiser = null;
  const came = () => above.baseFight.cruiser.shots + above.baseFight.cruiser.spoilt;
  fly(above, ABOVE.first - ABOVE.at - 5);
  assert.equal(came(), 0);
  fly(above, 10);
  assert.equal(came(), 1);
});

test('a tower that is down as the fight is asked how it stands falls there all the same', () => {
  const sim = begun({ base: BASES.full, seed: 4 });
  fly(sim, 1);
  down(sim.baseFight.stands.tower);
  assert.ok(sim.baseFight.settle().fell);
  const told = fly(sim, 5);
  assert.equal(sim.baseFight.over, 'fell');
  assert.deepEqual(['towerDown', 'baseFell'].map((type) => told.filter((e) => e.type === type).length), [1, 1]);
});

test('the record is plain, and crossing with nothing done between changes nothing in it but the count of legs', () => {
  let sim = begun({ base: BASES.full, seed: 3 });
  fly(sim, 100);
  const before = record(sim);
  assert.deepEqual(JSON.parse(JSON.stringify(before)), before);
  sim = crossed(sim, { base: BASES.full, seed: 3 });
  assert.ok(sim.baseFight.inSpace);
  const after = record(sim), same = ({ legs, ...rest }) => rest;
  assert.equal(after.legs, before.legs + 1);
  assert.deepEqual(same(after), same(before));
});

test('back and forth in both directions: hulls, shots, broken things, ships and the clock come back as they were', () => {
  const o = { base: BASES.full, seed: 5, by: 'compact', side: 'hegemony' };
  let sim = begun(o);
  fly(sim, 75);
  const a = record(sim);
  sim = crossed(sim, o);
  fly(sim, 1);
  const b = record(sim);
  assert.ok(Math.abs(b.t - a.t - 1) < 0.05);
  assert.ok(Math.abs(a.cruiser.due - b.cruiser.due - 1) < 0.1, `${a.cruiser.due} ${b.cruiser.due}`);
  sim = crossed(sim, o);
  fly(sim, 1);
  const c = record(sim);
  assert.ok(Math.abs(c.t - b.t - 1) < 0.05);
  assert.ok(Math.abs(b.cruiser.due - c.cruiser.due - 1) < 0.1);
  assert.equal(c.drops.length, a.drops.length);
  assert.ok(c.broken.length >= a.broken.length && c.tower <= a.tower + 1e-9);
  assert.equal(c.ships.filter((s) => s.at === 'up').length, a.ships.filter((s) => s.at === 'up').length);
});

test('two of the base\'s ships come up with you and no more; the others hold the ground', () => {
  const o = { base: BASES.full, seed: 1 };
  let sim = begun(o);
  fly(sim, 40);
  const two = record(sim).ships.filter((s) => s.withYou).map((s) => s.i);
  assert.equal(two.length, 2);
  sim = crossed(sim, o);
  fly(sim, 8);
  assert.equal(sim.baseFight.ships.ships.length, 2);
  assert.deepEqual(record(sim).ships.filter((s) => s.withYou).map((s) => s.i), two);
});

test('a squad left to the base is over after 40 s, and pays nothing', () => {
  const o = { base: BASES.start, seed: 2 };
  let sim = begun({ ...o, above: true });
  const events = fly(sim, PACE.first + PACE.crosses * (1 - PACE.begun) + ALONE.lands + ALONE.takes + 8);
  assert.ok(events.some((e) => e.type === 'dropshipPast'));
  assert.ok(events.some((e) => e.type === 'squadAlone'));
  assert.equal(sim.score, 0);
  assert.equal(record(sim).drops[0].at, 'gone');
});

test('what the cruiser lost above it has lost for good, and a gun of its shot off never comes back', () => {
  const o = { base: BASES.full, seed: 1 };
  let sim = begun({ ...o, above: true });
  fly(sim, 66);
  const c = sim.baseFight.cruiser, part = c.vital[0];
  part.dmg.hull *= 0.4;
  c.vital[1].alive = false;
  sim = crossed(crossed(sim, o), o);
  fly(sim, 0.1);
  const again = sim.baseFight.cruiser, by = (name) => again.parts.find((p) => p.of === name);
  assert.ok(Math.abs(by(part.of).dmg.hull / by(part.of).dmg.hullMax - 0.4) < 0.01);
  assert.equal(by(c.vital[1].of).alive, false);
});

test('raiders come after you some seconds on, with the hull they had', () => {
  const o = { base: BASES.start, seed: 1 };
  let sim = begun({ ...o, above: true });
  fly(sim, 12);
  const e = sim.baseFight.fliers[0];
  e.dmg.hull = e.dmg.hullMax * 0.5;
  const n = sim.baseFight.fliers.length;
  sim = crossed(sim, o);
  fly(sim, FOLLOWS - 1);
  assert.equal(sim.baseFight.fliers.length, 0);
  fly(sim, 1.2);
  assert.ok(sim.baseFight.fliers.length >= n);
});

test('its shots are eight wherever they are fired, and it leaves once they are gone', () => {
  const o = { base: BASES.full, seed: 4 };
  let sim = begun({ ...o, above: true }), landed = 0, leaves = 0;
  for (let i = 0; i < 9 && shotsLeft(record(sim)) > 0; i++) {
    const events = fly(sim, 45, { each: () => { for (const e of sim.enemies) if (e.role === 'dropship' || sim.baseFight.fliers.includes(e)) e.alive = false; if (sim.baseFight.stands) sim.baseFight.stands.tower.dmg.hull = sim.baseFight.stands.tower.dmg.hullMax; } });
    landed += events.filter((e) => e.type === 'baseStruck' || e.type === 'baseSpared' || (e.type === 'cruiserAbove' && (e.what === 'lands' || e.what === 'lost'))).length;
    leaves += events.filter((e) => e.type === 'cruiserAbove' && e.what === 'leaves').length;
    if (sim.baseFight.over) break;
    if (shotsLeft(record(sim)) > 0) sim = crossed(sim, o, (r) => { r.tower = 1; });
  }
  assert.equal(landed, ABOVE.shots.assault);
  assert.ok(leaves <= 1);
  assert.equal(shotsLeft(record(sim)), 0);
});

test('its great gun broken, it has no more shots, above or below, and is gone DISARMED s later; in space alone it stays', () => {
  const o = { base: BASES.full, seed: 3 }, gunless = (sim) => { fly(sim, ABOVE.at + 12); down(errandGun(sim.baseFight.cruiser)); return sim; };
  let sim = gunless(begun({ ...o, above: true }));
  assert.equal(shotsLeft(record(sim)), 0);
  const events = fly(sim, DISARMED - 1), said = (e) => messageFor(e, sim)?.news?.text;
  const errandOf = sim.baseFight.cruiser.design;
  assert.ok(sim.baseFight.cruiser.alive, 'you have that long to break it up');
  events.push(...fly(sim, 1.2));
  assert.ok(!sim.baseFight.cruiser.alive);
  assert.deepEqual(events.filter((e) => e.type === 'cruiserAbove').map((e) => [e.what, said(e)]), [['disarmed', `THE ${CRUISER_PLANS[errandOf].name.toUpperCase()}'S ${errandOf === 'vigil' ? 'LENS' : 'BREECH'} IS BROKEN · IT TURNS AWAY`], ['leaves', undefined]]);
  assert.equal(sim.baseFight.whereabouts().above.cruiser, false);
  sim = crossed(gunless(begun({ ...o, above: true })), o);
  assert.equal(events.concat(fly(sim, 60)).filter((e) => e.what === 'marks').length, 0);
  const alone = gunless(baseSim({ ...o, kind: 'space' }));
  fly(alone, DISARMED + 2);
  assert.ok(alone.baseFight.cruiser.alive);
});

test('nobody new of theirs comes up above with none of their dropships crossing and no cruiser there', () => {
  const sim = begun({ base: BASES.full, seed: 3, above: true });
  let quiet = 0, came = 0, had = 0;
  fly(sim, 60, { each: () => {
    for (const e of sim.enemies) if (e.alive && e.role === 'dropship') down(e);
    const { fliers, landings, cruiser } = sim.baseFight, n = fliers.filter((e) => e.alive).length;
    if (!landings.some((k) => k.ship.alive) && !cruiser) { quiet++; came += Math.max(0, n - had); }
    had = n;
  } });
  assert.ok(quiet > 600);
  assert.equal(came, 0);
});

test('left undecided in an attack drawn to go for outposts it is settled, above as below, at a base with outposts and with none', () => {
  for (const base of [withPosts(BASES.full), BASES.full]) for (const above of [true, false]) {
    const sim = begun({ base, seed: 2, posts: ['north', 'west', 'south', 'east'], above });
    fly(sim, 2);
    assert.equal(sim.baseFight.settle().fell, false);
  }
});

test('a ship of the base\'s that the ground lost while you were above flies no more, there or below', () => {
  const o = { base: BASES.full, seed: 1, sector: 12 };
  let sim = begun({ ...o, above: true });
  fly(sim, 5);
  const { ships } = sim.baseFight, held = ships.own.find((s) => !s.w);
  ships.lost([`ship${held.i}`]);
  sim.baseFight.broken.push(`ship${held.i}`);
  fly(sim, 5);
  assert.equal(record(sim).ships.find((s) => s.i === held.i).at, 'gone');
  sim = crossed(sim, o);
  fly(sim, 30);
  assert.equal(sim.baseFight.ships.own.find((s) => s.i === held.i).w, null);
  assert.equal(record(sim).broken.filter((at) => at === `ship${held.i}`).length, 1);
});

test('a ship that a squad left alone breaks is let go of', () => {
  let broke = 0;
  for (let seed = 1; seed <= 12 && broke === 0; seed++) {
    const o = { base: BASES.full, seed, sector: 12 };
    let sim = begun(o);
    fly(sim, 1);
    sim = crossed(sim, o, (both) => { both.drops = Array.from({ length: 7 }, (_, n) => ({ n, w: 0, i: n, at: 'down', gone: 1, t: 0, alone: ALONE.takes, went: 0, hull: 1, shield: 0, pace: 1, on: null, squad: null, stands: null })); });
    fly(sim, 2 * DT);
    const lost = sim.baseFight.broken.filter((at) => at.startsWith('ship'));
    broke += lost.length;
    for (const at of lost) assert.equal(record(sim).ships.find((s) => `ship${s.i}` === at).at, 'gone');
  }
  assert.ok(broke > 0);
});

test('the Beacon\'s ships cross with the hull they have, and are not told of again; one of the base\'s shot down in the last step is not whole again', () => {
  const o = { base: BASES.full, seed: 1 };
  for (const above of [true, false]) {
    let sim = begun({ ...o, above });
    fly(sim, 12);
    sim.baseFight.ships.call(3);
    const theirs = (s) => s.baseFight.ships.ships.filter((w) => w.beat >= 16);
    for (const w of theirs(sim)) w.dmg.hull = 0.6 * w.dmg.hullMax;
    const own = sim.baseFight.ships.own.find((s) => s.w);
    down(own.w);
    assert.ok(['bay', 'gone'].includes(record(sim).ships.find((s) => s.i === own.i).at));
    sim = crossed(sim, o);
    const events = fly(sim, 2 * DT);
    assert.deepEqual(theirs(sim).map((w) => Math.round(100 * w.dmg.hull / w.dmg.hullMax)), [60, 60, 60]);
    assert.equal(events.filter((e) => e.type === 'baseShips').length, 0);
  }
});

test('what breaks in the very step you cross is broken there too: a gun, a wall with the gun on it, a building', () => {
  const o = { base: BASES.full, seed: 3 }, sim = begun(o);
  fly(sim, 5);
  const { guns, standing } = { guns: sim.baseFight.guns.guns, standing: sim.standing }, onWall = guns.find((g) => /^w\d/.test(g.at) && standing.some((s) => s.stand.at === `wall${g.at.slice(1)}`)), wall = standing.find((s) => s.stand.at === `wall${onWall.at.slice(1)}`);
  const gun = guns.find((g) => !g.at.startsWith('w')), house = standing.find((s) => s.stand.kind === 'building');
  for (const e of [gun.ship, wall, house]) down(e);
  const { broken } = record(sim);
  assert.deepEqual([...broken].sort(), [gun.at, onWall.at, wall.stand.at, house.stand.at].sort());
  assert.deepEqual(record(sim).broken, broken);
});

test('a tower past half its hull is told of once, and a dropship on its way as you came is not told of again', () => {
  const o = { base: BASES.full, seed: 1 }, warns = (events) => events.filter((e) => e.type === 'towerWarn').length;
  let sim = begun(o);
  fly(sim, PACE.first + 1);
  const { dmg } = sim.baseFight.stands.tower;
  dmg.hull = 0.4 * dmg.hullMax;
  assert.equal(warns(fly(sim, 0.2)), 1);
  for (let i = 0; i < 4; i++) {
    const coming = record(sim).drops.length;
    sim = crossed(sim, o);
    const told = fly(sim, 0.2), sent = told.filter((e) => e.type === 'dropship');
    assert.equal(warns(told), 0);
    assert.ok(coming > 0 && (!sim.baseFight.inSpace || sent.length > 0));
    assert.ok(sent.every((e) => e.again && messageFor(e, sim) === null));
  }
});

test('a shot that takes the last of the tower has taken it, with a rig about to mend it', () => {
  const o = { base: BASES.full, seed: 1 };
  let sim = begun(o);
  fly(sim, 1);
  sim = crossed(sim, o, (both) => Object.assign(both, { tower: 0, mends: 0 }));
  fly(sim, 2 * DT);
  assert.equal(sim.baseFight.over, 'fell');
});

test('…and the last squad of an attack that takes the last of the tower while you are above has taken it: that is no win', () => {
  const o = { base: BASES.full, seed: 4, size: 'siege' };
  let sim = begun(o);
  fly(sim, 1);
  const last = { n: 6, w: 3, i: 0, at: 'down', gone: 1, t: 0, alone: ALONE.takes - 2, went: 0, hull: 1, shield: 0, pace: 1, on: null, squad: null, stands: null };
  sim = crossed(sim, o, (both) => Object.assign(both, { tower: 1e-3, drops: [last], waves: { wave: 3, lot: 1, began: 0, clock: 60, out: 7 }, raiders: [], cruiser: { ...both.cruiser, gone: ABOVE.shots.siege } }));
  const told = fly(sim, 60, { until: () => sim.baseFight.over !== null });
  assert.equal(sim.baseFight.over, 'fell');
  assert.ok(told.some((e) => e.type === 'towerDown'));
});

test('a squad that came down without you has driven as long as it has been down', () => {
  const o = { base: BASES.full, seed: 2 }, togo = (s) => {
    let sim = begun({ ...o, above: true });
    fly(sim, PACE.first + PACE.crosses * (1 - PACE.begun) + ALONE.lands + s);
    sim = crossed(sim, o);
    fly(sim, 2 * DT);
    const [v] = sim.baseFight.vehicles;
    return v.lane.left[0];
  };
  assert.ok(togo(4) - togo(24) > 60);
});

test('above, a dome that took a shot is down a while; and a squad that took much of the tower is not said to be stopped', () => {
  const both = beginBoth({ by: 'hegemony', size: 'assault', base: BASES.full }, { seed: 1, sector: 8 }), events = [];
  const ground = createGroundAlone(both, { emit: (e) => events.push(e), broken: [], withYou: () => [], lost() {} });
  const tried = Array.from({ length: 60 }, (_, n) => ground.strike(n)), domes = Object.values(BASES.full.spots).filter((s) => s.id === 'generator').length;
  assert.ok(domes > 0 && tried.filter((x) => x === 'dome').length <= domes);
  assert.equal(Object.values(both.stood.domes).filter((d) => !d.up).length, tried.filter((x) => x === 'dome').length);
  for (let n = 0; n < 12; n++) both.drops.push({ n, at: 'down', alone: ALONE.takes, went: 0, squad: null, hull: 0, stands: null });
  both.tower = 9;
  for (const d of both.drops) { const had = both.tower; d.alone = ALONE.takes; const only = both.drops.filter((x) => x !== d).map((x) => [x, x.at]); for (const [x] of only) x.at = 'gone'; ground.step(DT); for (const [x, at] of only) x.at = at; const e = events.at(-1); if (e.stopped) assert.ok(had - both.tower < 0.1); }
  assert.equal(events.length, 12);
});

test('a raid that has lost a ship is a raid no more: whoever is left comes after you, and no new one is owed for it', () => {
  const o = { base: usualAt(8), seed: 1 }, sim = begun(o);
  let mine = null;
  fly(sim, 120, { until: () => (mine = sim.baseFight.fliers.filter((e) => e.alive && e.raid && !e.raid.far)).length > 1 && mine.length === mine[0].raid.of });
  assert.ok(mine.length > 1);
  const before = record(sim);
  down(mine[0]);
  const after = record(sim);
  assert.equal(after.owed.due, before.owed.due - 1);
  assert.equal(after.raiders.length, before.raiders.length + mine.length - 1);
});

test('the same crossings at the same steps give the same end', () => {
  const o = { base: usualAt(8), seed: 6 }, go = () => {
    let sim = begun(o);
    for (const s of [30, 40, 25, 40]) { fly(sim, s); if (sim.baseFight.over) break; sim = crossed(sim, o); }
    return record(sim);
  };
  assert.deepEqual(go(), go());
});

test('left with it undecided, all that is left in both places counts, never more than the whole attack; under half the tower\'s hull it falls', () => {
  const both = beginBoth({ by: 'hegemony', size: 'assault', base: usualAt(8) }, { seed: 1, sector: 8 });
  assert.equal(settleBoth(both, null).fell, false);
  const past = (gone, loads) => { // how much more breaks on average with `loads` squads of the four not settled, the cruiser `gone` so many shots
    const n = 200, one = (seed) => settleBoth({ ...both, seed, sent: 4, drops: Array.from({ length: 4 }, (_, i) => ({ at: i < loads ? 'crosses' : 'gone', squad: null })), cruiser: { ...both.cruiser, gone } }, null).broken;
    return Array.from({ length: n }, (_, seed) => one(seed)).reduce((a, b) => a + b, 0) / n;
  };
  const share = (units) => breaks((forceAt(8) * units) / 6, guardOf(both.base)), near = (got, units) => assert.ok(Math.abs(got - share(units)) < 0.12, `${got} of ${share(units)}`);
  assert.equal(past(ABOVE.shots.assault, 0), 0, 'nothing left, nothing more');
  near(past(0, 0), 2); // the cruiser as two dropships
  near(past(ABOVE.shots.assault, 2), 2);
  near(past(0, 2), 4);
  assert.equal(settleBoth({ ...both, tower: 0.49 }, null).fell, true);
  assert.equal(shotsLeft({ ...both, cruiser: { ...both.cruiser, gone: ABOVE.shots.assault } }), 0);
  assert.ok(SHOTS_STOPPED.most <= 0.5);
});

test('what stands is as you left it when you come back: a hurt gun and wall, a rig\'s charges, a broken dome, a shield fetched from an outpost', () => {
  const o = { base: withPosts(BASES.full, ['west'], 1), seed: 1 };
  let sim = begun(o);
  fly(sim, 2);
  const its = (s) => ({ gun: s.baseFight.guns.guns.find((g) => g.at === 'o1').ship, rig: s.baseFight.guns.guns.find((g) => g.at === 'i6').ship, wall: s.standing.find((e) => e.stand.at === 'wall3'), home: s.standing.find((e) => e.stand.at === 'l1') });
  const share = (e) => e.dmg.hull / e.dmg.hullMax, a = its(sim);
  a.gun.dmg.hull *= 0.95;
  a.wall.dmg.hull *= 0.93;
  a.home.dmg.hull *= 0.92;
  a.rig.ai.left = 2;
  const was = { gun: share(a.gun), wall: share(a.wall), home: share(a.home) };
  Object.assign(sim.domes[0], { up: false, down: 9 });
  sim = crossed(crossed(sim, o, (r) => { r.taken = ['west']; }), o);
  fly(sim, DT);
  const b = its(sim);
  for (const at of ['gun', 'wall', 'home']) assert.ok(Math.abs(share(b[at]) - was[at]) < 0.01, `${at}: ${share(b[at])}, not ${was[at]}`);
  assert.equal(b.rig.ai.left, 2);
  assert.equal(sim.domes[0].up, false);
  assert.ok(sim.domes[1].up);
  assert.equal(sim.baseFight.posts.lit('west'), false);
});

test('a rig whose last charge is gone is spent for good: it mends nothing more each time you come down', () => {
  const o = { base: BASES.full, seed: 1 }, rigs = (s) => s.baseFight.guns.guns.filter(({ ship }) => ship.role === 'repairrig').map(({ ship }) => ship.ai);
  let sim = begun(o);
  fly(sim, 1);
  sim = crossed(crossed(sim, o, (both) => { for (const at of Object.keys(both.rigs)) both.rigs[at] = 0; both.tower = 0.45; }), o);
  const was = sim.baseFight.towerShare();
  fly(sim, 25);
  assert.equal(rigs(sim).length, 2);
  assert.ok(rigs(sim).every(({ left, mode }) => left === 0 && mode === 'spent'), JSON.stringify(rigs(sim).map(({ left, mode }) => [left, mode])));
  assert.ok(sim.baseFight.towerShare() <= was + 1e-9, `${sim.baseFight.towerShare()}, not ${was}`);
});

test('the rigs mend the tower while you are above as they do below, a charge at a time, and never more than they have', () => {
  const o = { base: BASES.full, seed: 1 };
  const sim = begun({ ...o, above: true, quiet: true });
  fly(sim, 1);
  const both = record(sim), alone = createGroundAlone(both, { emit: () => {}, broken: [], withYou: () => [] });
  both.tower = 0.3;
  for (let t = 0; t < MENDS.every * 1.5; t += DT) alone.step(DT);
  assert.ok(both.tower > 0.3 && both.tower < 0.3 + 2.01 * MENDS.tower, `${both.tower}`);
  for (let i = 0; i < 4000; i++) { alone.step(DT * 4); both.tower = 0.3; }
  assert.deepEqual(Object.values(both.rigs), [0, 0]);
});

test('the outposts\' ships are as you left them: one shot down is gone for good, one that flew is up over its hill as hurt as it was, the rest stand', () => {
  const o = { base: withPosts(BASES.full, undefined, 4), seed: 1 }, theirs = (s) => s.baseFight.ships.ships.filter((w) => w.beat >= 40);
  let sim = begun(o);
  fly(sim, 60, { until: () => theirs(sim).length === 4 && theirs(sim).every((w) => !w.taxi) });
  assert.equal(theirs(sim).length, 4);
  const [lost, hurt] = theirs(sim), is = hurt.beat;
  down(lost);
  hurt.dmg.hull = hurt.dmg.hullMax * 0.4;
  sim = crossed(crossed(sim, o), o);
  fly(sim, DT);
  const back = theirs(sim), one = back.find((w) => w.beat === is);
  assert.ok(!back.some((w) => w.beat === lost.beat), 'the one shot down');
  assert.ok(Math.abs(one.dmg.hull / one.dmg.hullMax - 0.4) < 0.05 && !one.taxi, `${one.dmg.hull / one.dmg.hullMax}`);
  assert.ok(Math.hypot(one.flight.position.x - one.keeps.about.x, one.flight.position.z - one.keeps.about.z) < one.keeps.within);
  const seen = new Set([lost.beat]);
  for (let i = 0; i < 12; i++) { // every one of them shot down as it is up, crossing between: eight in all, however often
    for (const w of theirs(sim)) { seen.add(w.beat); down(w); }
    fly(sim, 1);
    if (i % 3 === 2) { sim = crossed(crossed(sim, o), o); fly(sim, 1); }
  }
  assert.equal(seen.size, 8);
  assert.equal(theirs(sim).length, 0);
  const up = [{ i: 0, n: 0, ship: 'interceptor', level: 2, at: 'up', hull: 0.4, shield: 1 }];
  assert.deepEqual(record(crossed(crossed(begun(o), o), o, (both) => { both.posted = up; })).posted, up, 'before the first step too');
});

test('raiders who fought you above come down with the hull they had there and pay what they did', () => {
  const o = { base: usualAt(8), seed: 1 };
  let sim = begun({ ...o, above: true });
  fly(sim, 20, { until: () => sim.baseFight.fliers.length > 1 });
  const was = sim.baseFight.fliers.filter((e) => e.alive).map(({ role, dmg }) => [role, Math.round(dmg.hull), Math.round(dmg.hullMax)]).sort();
  assert.ok(was.length > 1);
  sim = crossed(sim, o);
  fly(sim, FOLLOWS + 0.1);
  const now = sim.baseFight.fliers.filter((e) => e.alive);
  assert.deepEqual(now.map(({ role, dmg }) => [role, Math.round(dmg.hull), Math.round(dmg.hullMax)]).sort(), was);
  assert.ok(now.every((e) => e.raider.paysShare === RAIDER_PAY));
});

test('a stalker with two legs shot off lies there still when you come back, and what its other legs took is kept', () => {
  const o = { base: BASES.usual, seed: 1, size: 'siege', sector: 14 }, stalker = () => sim.baseFight.vehicles.find((v) => v.walker && v.ship.alive);
  const rode = { n: 3, w: 1, i: 1, at: 'down', gone: 1, t: 0, alone: 0, went: 0, hull: 0, shield: 0, pace: 1, on: null, squad: null, stands: null }; // (the fourth load of this attack is two of them: `stalker`, the first)
  let sim = begun(o);
  sim = crossed(crossed(sim, o), o, (both) => both.drops.push(rode));
  fly(sim, DT);
  const { walker, ship } = stalker();
  walker.off.add(0).add(2);
  walker.took[1] = 7;
  walker.by = 'player';
  assert.ok(lies(ship));
  sim = crossed(crossed(sim, o), o);
  fly(sim, DT);
  assert.ok(lies(stalker().ship));
  assert.deepEqual([[...stalker().walker.off], stalker().walker.took, stalker().walker.by], [[0, 2], [0, 7, 0, 0], 'player']);
  const place = () => stalker().ship.flight.position.clone(), share = () => stalker().ship.dmg.hull / stalker().ship.dmg.hullMax, at = place(), had = share();
  stalker().counts = 0.75; // (as one that bailed out)
  sim = crossed(sim, o);
  fly(sim, 10);
  sim = crossed(sim, o);
  fly(sim, DT);
  assert.ok(place().distanceTo(at) < 7, `${place().distanceTo(at)} units on`); // (its lane goes by steps)
  assert.ok(Math.abs(had - share() - 1 / 3) < 0.03, `it burns on: ${had} to ${share()}`);
  assert.equal(stalker().counts, 0.75);
  sim = crossed(sim, o);
  fly(sim, 25);
  assert.deepEqual(record(sim).drops.find((d) => d.n === 3).squad.map(({ i, legs }) => [i, legs.off]), [[1, []]], 'burnt out, and the other walks on');
});

test('one of theirs that came up after you from the ground goes down again as it was there', () => {
  let sim = null, o = null, was = [], n = 0; // (the first attack in which those that come first are no raid on the base; an escort that comes as you are back is new)
  const hulls = () => sim.baseFight.fliers.filter((e) => e.alive && !e.raid && !e.escorting).map(({ role, dmg }) => `${role} ${Math.round(dmg.hullMax)}`).sort();
  for (let seed = 1; seed <= 10 && !(was.length > 0 && n === was.length); seed++) {
    sim = begun((o = { base: usualAt(8), seed }));
    fly(sim, 60, { until: () => hulls().length > 0 });
    [was, n] = [hulls(), record(sim).raiders.length];
  }
  assert.ok(was.length > 0 && n === was.length);
  sim = crossed(sim, o);
  fly(sim, FOLLOWS + 0.1);
  sim = crossed(sim, o, (both) => { both.raiders = both.raiders.filter((r) => !r.above); });
  fly(sim, FOLLOWS + 0.1);
  assert.deepEqual(hulls(), was);
});

test('the raids at the base go on where they were: the next goes for what it would have, and one that was here has the shells it had left', () => {
  const raid = () => sim.baseFight.fliers.filter((e) => e.alive && e.raid && !e.raid.far), whole = () => raid().length > 1 && raid()[0].raid.job > 0 && raid().length === raid()[0].raid.of;
  let sim = null, o = null; // (the first attack with a pack among its later raids)
  for (let seed = 1; seed <= 10 && !(sim && whole()); seed++) {
    sim = begun((o = { base: usualAt(8), seed }));
    fly(sim, 120, { until: whole });
  }
  assert.ok(whole());
  const { job } = raid()[0].raid, n = raid().length;
  for (const e of raid()) e.raid.left = 1;
  assert.ok(job > 0, 'not the first there is');
  sim = crossed(crossed(sim, o), o);
  fly(sim, 60, { until: () => raid().length > 0 });
  assert.equal(raid().reduce((sum, e) => sum + e.raid.left, 0), n);
  assert.ok(raid().every((e) => e.raid.job === job));
});

test('a tower that falls as you cross goes on falling in the other place, and is told of once', () => {
  for (const above of [false, true]) {
    let sim = begun({ base: BASES.full, seed: 4 });
    fly(sim, 1);
    const last = { n: 0, w: 0, i: 0, at: 'down', gone: 1, t: 0, alone: ALONE.takes, went: 0, hull: 1, shield: 0, pace: 1, on: null, squad: null, stands: null }; // (a squad that has stood its time)
    if (above) sim = crossed(sim, { base: BASES.full, seed: 4 }, (both) => Object.assign(both, { tower: 1e-3, drops: [last] }));
    else down(sim.baseFight.stands.tower);
    const told = fly(sim, 0.5);
    assert.equal(sim.baseFight.over, 'fell');
    assert.equal(Boolean(sim.baseFight.inSpace), above);
    const far = sim.baseFight.down;
    sim = crossed(sim, { base: BASES.full, seed: 4 });
    assert.equal(sim.baseFight.over, 'fell');
    assert.ok(Math.abs(sim.baseFight.down - far) < 1e-9);
    const then = fly(sim, 4);
    told.push(...then);
    assert.deepEqual(['towerDown', 'baseFell'].map((type) => told.filter((e) => e.type === type).length), [1, 1]);
    assert.ok(!then.some((e) => e.type === 'bothCrossed'));
  }
});

test('a squad at the tower has stood there as long when you come back', () => {
  const o = { base: BASES.start, seed: 1 };
  let sim = begun(o);
  const at = () => sim.baseFight.vehicles.find((v) => v.ship.atTower !== undefined);
  fly(sim, 200, { until: () => at() });
  assert.ok(at());
  fly(sim, 12);
  const before = sim.time - at().ship.atTower;
  sim = crossed(sim, o);
  fly(sim, 3);
  sim = crossed(sim, o);
  fly(sim, DT);
  assert.ok(Math.abs(sim.time - at().ship.atTower - before - 3) < 0.2, `${sim.time - at()?.ship.atTower} after ${before}`);
});

test('a tank is found again where it would have stopped before a wall that stands, or where it stood if nearer, and stops where it would have', () => {
  const o = { base: BASES.full, seed: 2 };
  let sim = begun({ ...o, above: true });
  fly(sim, 12);
  const at = (left) => { // (a squad of three, so far from the end of their lanes, a while on)
    const s = crossed(sim, o, (both) => { both.drops = [{ n: 0, w: 0, i: 0, at: 'down', gone: 1, t: 0, alone: 0, went: 60, hull: 0, shield: 0, pace: 1, on: null, stands: null, squad: [0, 1].map((i) => ({ kind: 'tank', i, way: 0, left, hull: 1, counts: 1, stands: null })) }]; });
    fly(s, DT);
    return s.baseFight.vehicles.filter((v) => v.kind === 'tank').map(({ lane, next, halt }) => ({ togo: lane.left[Math.max(0, next - 1)] - lane.left[lane.breach], halt }));
  };
  const far = at(480), near = at(206);
  for (const [n, v] of far.entries()) assert.ok(v.togo > v.halt - 12 && v.togo < v.halt + 12, `tank ${n} at ${v.togo}, stops at ${v.halt}`);
  for (const v of near) assert.ok(v.togo > 48 && v.togo < 72, `found at ${v.togo}`);
  assert.deepEqual(near.map((v) => v.halt), far.map((v) => v.halt));
});

const said = (ev) => messageFor(ev, null)?.news?.text;

test('the comms say what goes on in the place you left, and nothing twice of a cruiser that was there', () => {
  const crossedTo = (rest) => said({ type: 'bothCrossed', design: 'bombard', vehicles: 0, drops: 0, shots: 3, here: true, ...rest });
  assert.equal(crossedTo({ to: 'space', vehicles: 5 }), 'THE GROUND HOLDS ITSELF · 5 VEHICLES THERE');
  assert.equal(crossedTo({ to: 'space', drops: 1 }), 'THE GROUND HOLDS ITSELF · 1 DROPSHIP LANDING');
  assert.equal(crossedTo({ to: 'ground' }), 'THE BOMBARD IS STILL UP THERE · 3 SHOTS LEFT');
  assert.equal(crossedTo({ to: 'ground', here: false }), 'A BOMBARD IS ON ITS WAY');
  assert.equal(crossedTo({ to: 'ground', shots: 0 }), 'THE SKY IS CLEAR OF THEIR CRUISER');
  assert.equal(said({ type: 'squadAlone', stopped: true }), 'GROUND: A SQUAD IS STOPPED AT THE WALL');
  assert.equal(said({ type: 'squadAlone', stopped: false, tower: 62 }), 'GROUND: A SQUAD GOT IN · TOWER AT 62%');
  assert.equal(said({ type: 'squadAlone', pack: true, stopped: false }), 'GROUND: A PACK IS HITTING THE TOWER');
  assert.equal(said({ type: 'squadAlone', pack: true, stopped: true, tower: 62 }), 'GROUND: A PACK IS BEATEN · TOWER AT 62%');
  assert.equal(said({ type: 'baseSpared', how: 'dome', design: 'vigil' }), 'GROUND: THE DOME TOOK THE SHOT');
  assert.equal(said({ type: 'baseSpared', how: 'stopped', design: 'vigil' }), "GROUND: CAIRN'S GUNS STOPPED THE SHOT");
  assert.equal(messageFor({ type: 'cruiserIn', design: 'vigil', errand: true, again: true }, null), null);
});

test('the goal line counts what is left in both places', () => {
  const o = { base: BASES.full, seed: 1 };
  let sim = begun(o);
  fly(sim, 62);
  assert.match(phaseLabel(sim), /^DEFEND CAIRN · ABOVE: 3 DROPSHIPS, 1 CRUISER · GROUND: 1 DROPSHIP(, \d VEHICLES?)?$/);
  sim = crossed(sim, o);
  fly(sim, 1);
  assert.match(phaseLabel(sim), /^DEFEND CAIRN · ABOVE: 3 DROPSHIPS, 1 CRUISER · GROUND: (1 DROPSHIP|7 VEHICLES)$/);
});

test('you go down by flying low over the planet and at it, not by passing it low, nor from high up; up by the ceiling; and an attack in space alone lets nobody down', () => {
  const goes = (o, { over, at }) => {
    const sim = baseSim({ base: BASES.start, seed: 1, quiet: true, ...o }), mid = new Vector3(...OVER.middle), f = sim.player.flight, out = f.position.clone().sub(mid).normalize(), side = new Vector3().crossVectors(out, new Vector3(0, 1, 0)).normalize();
    fly(sim, 0.1);
    const way = out.clone().multiplyScalar(-at).addScaledVector(side, Math.sqrt(1 - at * at));
    f.position.copy(mid).addScaledVector(out, OVER.radius + over);
    f.velocity.copy(way).multiplyScalar(60);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), way);
    sim.step(DT, controls(sim));
    return sim.phase === 'leaving';
  };
  const above = { kind: 'both', above: true };
  assert.equal(goes(above, { over: DOWN_TO.under - 20, at: 1 }), true);
  assert.equal(goes(above, { over: DOWN_TO.under - 20, at: DOWN_TO.steep - 0.2 }), false);
  assert.equal(goes(above, { over: DOWN_TO.under + 60, at: 1 }), false);
  assert.equal(goes({ kind: 'space' }, { over: DOWN_TO.under - 20, at: 1 }), false);
  const sim = begun({ base: BASES.start, seed: 1, quiet: true });
  sim.player.flight.position.set(0, sim.terrain.ceiling + 5, 0);
  sim.step(DT, controls(sim));
  assert.equal(sim.phase, 'leaving');
});

test('with nothing left of the attack in either place its last raiders fight on a while, turn away, and it is won once they are gone', () => {
  const o = { base: BASES.full, seed: 1 }, was = begun({ ...o, above: true });
  fly(was, 12);
  const sim = crossed(crossed(was, o), o, (r) => {
    r.cruiser.gone = ABOVE.shots.assault;
    r.waves = { wave: bothWaves(8, 'assault').length - 1, lot: 9, wait: 0, since: 0, out: bothDrops(8, 'assault') };
    r.sent = 4;
    for (const d of r.drops) d.at = 'gone';
  });
  assert.ok(sim.baseFight.inSpace);
  fly(sim, FOLLOWS + 1);
  assert.ok(sim.baseFight.fliers.length > 0 && sim.baseFight.over === null);
  const before = sim.time;
  let flew = 0;
  fly(sim, 120, { until: () => sim.baseFight.over, each() {
    for (const e of sim.baseFight.fliers) e.dmg.hull = e.dmg.hullMax;
    if (sim.time - before < LAST.leaves) flew = sim.baseFight.fliers.filter((e) => e.alive).length;
  } });
  assert.equal(sim.baseFight.over, 'won');
  assert.ok(flew > 0, 'they left before their time');
  assert.equal(sim.baseFight.fliers.filter((e) => e.alive).length, 0);
});

test('the run lets go of the attack\'s record as you warp on, or begin the sector again', () => {
  const run = { ...createRun(3), both: record(begun({ quiet: true })) }, sim = { ...createSim(sectorOptions({ ...run, both: null })) };
  assert.equal(advanceRun(run, sim, routeCards(run)[0]).both, null);
  assert.equal(restartSector({ ...run, entry: {} }, {}).both, null);
});
