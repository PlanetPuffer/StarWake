// Your satellite in an attack on Cairn fought in space (src/sim/satellite.js; docs/superpowers/specs/2026-12-28-satellite-design.md §2 and §3). How often a base with one wins: tests/basebandssat.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { onDuty } from '../src/sim/base.js';
import { SAT_BREAKS, SECOND_LAST, attackCard, forceAt, knownOf, lastOfAll, podsFor, settleAlone } from '../src/sim/baseattack.js';
import { CRUISER, SAT_STANDS } from '../src/sim/basespace.js';
import { beginBoth } from '../src/sim/baseboth.js';
import { podsOf } from '../src/sim/podsboth.js';
import { createRng } from '../src/core/rng.js';
import { DOCK, GREAT_SHOT, SAT_LEVELS, STRIKE, shieldBack } from '../src/sim/satellite.js';
import { hullGap, shipHit } from '../src/sim/boss.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { GREAT_GUN } from '../src/sim/cruiser.js';
import { errandGun } from '../src/sim/cruiserwave.js';
import { FLIGHT_DEFAULTS, throttleFor } from '../src/sim/flight.js';
import { GREAT } from '../src/gen/satplan.js';
import { inOneGo } from '../src/core/steps.js';
import { createSatelliteOver } from '../src/render/base/satellite.js';
import { objectiveName, objectiveShips, rosterRows } from '../src/ui/hud.js';
import { attackText } from '../src/ui/routemodel.js';
import { messageFor } from '../src/ui/messages.js';
import { BARE, BASES, baseSim } from './basefightkit.js';
import { DT, controls } from './simkit.js';

const at = SAT_STANDS.place, withSat = (level, base = BASES.full, broken = false) => ({ ...base, sat: { level, ...(broken && { broken: true }) } });
const fly = (o) => { const sim = baseSim({ kind: 'space', sector: 8, seed: 1, ...o }); return { sim, fight: sim.baseFight, sat: sim.baseFight.sat, events: [] }; };
/** `f` on for `s` seconds, or till `until()`, what the sim sends kept in its `events`; `each()` after every step. */
function on(f, s, { until = () => false, each = () => {} } = {}) {
  for (let t = 0; t < s && !until(); t += DT) { f.sim.step(DT, controls(f.sim)); f.events.push(...f.sim.drainEvents()); each(); }
}
const its = (events, what) => events.filter((e) => e.type === 'yourSat' && e.what === what);
const near = (f) => f.fight.ships.own.filter((o) => o.at === 'up' && o.w.flight.position.distanceTo(f.sim.player.flight.position) < 160).length;

test('your ships are with you 8 s after you arrive at I and II, 4 s at III, and there as you come out at IV; 14 s without one', () => {
  for (const [level, by] of [[0, 14], [1, 8], [2, 8], [3, 4], [4, 0]]) {
    const f = fly({ base: level ? withSat(level) : BASES.full, quiet: true });
    on(f, by - 0.5);
    if (level < 4) assert.equal(near(f), 0, `none yet at ${level}`);
    on(f, 0.6);
    assert.ok(near(f) >= 7, `${near(f)} with you at ${level}`);
    const [rise] = f.events.filter((e) => e.type === 'baseRise');
    assert.deepEqual([rise.count, Boolean(rise.seen), Boolean(rise.there)], [8, level > 0, level === 4]);
  }
});

test('their cruiser fires on it before it fires on Cairn: it stands 2, 3, 3 and 4 shots, at any sector', () => {
  for (const [level, stands] of [[1, 2], [2, 3], [3, 3], [4, 4]]) for (const sector of [5, 12]) {
    const f = fly({ base: withSat(level, BARE), sector, quiet: true }), { sat, fight } = f;
    for (let n = 1; n <= stands; n++) {
      assert.ok(sat.whole);
      assert.equal(sat.left, stands - n + 1);
      sat.strike('bombard');
    }
    assert.ok(!sat.whole, `${level} at ${sector}`);
    assert.equal(fight.towerShare(), 1);
  }
});

test('broken by the shots it fires, it is out for the fight, then they go for Cairn; its top level is to mend after, and the next fight has the level under it', () => {
  const f = fly({ base: withSat(2, BARE), sector: 8 }), { sat, fight } = f;
  on(f, 300, { until: () => !sat.whole });
  assert.equal(its(f.events, 'struck').length, 2);
  assert.deepEqual(its(f.events, 'struck').map((e) => e.left), [2, 1]);
  assert.equal(its(f.events, 'broken').length, 1);
  assert.equal(f.events.filter((e) => e.type === 'baseStruck').length, 0);
  assert.equal(fight.towerShare(), 1);
  assert.deepEqual([...new Set(f.events.filter((e) => e.type === 'cruiserCharge').map((e) => e.at))], ['sat']);
  on(f, 60, { until: () => f.events.some((e) => e.type === 'baseStruck') });
  assert.equal(fight.towerShare(), 1 - 1 / CRUISER.shots);
  assert.deepEqual(fight.settle().base.sat, { level: 2, broken: true });
  assert.equal(fight.broken.filter((k) => k === 'sat').length, 1);
  assert.equal(fly({ base: withSat(2, BARE, true) }).sat.level, 1);
  assert.equal(fly({ base: withSat(1, BARE, true) }).sat, null);
});

test('at III and IV its shield is back when no shot of the cruiser\'s has hit it for 33 s; at II it is not', () => {
  for (const [level, back] of [[2, false], [3, true], [4, true]]) {
    const f = fly({ base: withSat(level, BARE), quiet: true }), { sat } = f;
    sat.strike('bombard');
    assert.equal(sat.dmg.shield, 0);
    on(f, shieldBack() - 1);
    assert.equal(sat.dmg.shield, 0);
    on(f, 2);
    assert.equal(sat.dmg.shield > 0, back);
  }
});

test('its shield back, raiders wear it down again: it is not made whole by their next hit', () => {
  const f = fly({ base: withSat(3, BARE), quiet: true }), { sat } = f, full = sat.dmg.shieldMax;
  sat.strike('bombard');
  on(f, shieldBack() + 1);
  assert.equal(its(f.events, 'shield').length, 1);
  sat.dmg.shield = 0.5 * full;
  on(f, shieldBack() - 2);
  assert.equal(sat.dmg.shield, 0.5 * full);
  assert.equal(its(f.events, 'shield').length, 1);
});

test('what is told of the shots it still stands is so, worn down by raiders or not', () => {
  for (const [level, hull, shield, stands] of [[3, 1, 300, 1], [3, 301, 0, 1], [3, 302, 0, 2], [4, 900, 300, 4], [2, 450, 300, 3], [1, 1, 0, 0]]) {
    const { sat } = fly({ base: withSat(level, BARE), quiet: true }), k = sat.dmg.shieldMax ? sat.dmg.shieldMax / 300 : sat.dmg.hullMax / 600;
    sat.dmg.hull = hull === 1 ? 1 : 1 + (hull - 1) * k;
    sat.dmg.shield = shield * k;
    assert.equal(sat.left, stands, `${level}: ${hull} and ${shield}`);
    for (let n = 0; n < Math.max(1, stands); n++) { assert.ok(sat.whole); sat.strike('bombard'); }
    assert.ok(!sat.whole);
  }
});

test('raiders: two at a time at most, none of them on you, and they wear it down but never break it', () => {
  let most = 0, took = 0;
  for (const seed of [1, 2, 3]) {
    const f = fly({ base: withSat(1, BARE), size: 'raid', seed, destroyers: false }), { sat, fight } = f, was = sat.dmg.hull; // (a destroyer fills a raid's places while it is up, and nobody has the time for the satellite)
    on(f, 150, { each: () => {
      const going = fight.fliers.filter((e) => e.raids);
      most = Math.max(most, going.length);
      assert.ok(going.every((e) => e.raids === sat.body && e.raider.leavesYou && !e.raider.beside));
    } });
    took += was - sat.dmg.hull;
    sat.dmg.hull = 2;
    on(f, 60);
    assert.ok(sat.whole && sat.dmg.hull >= 1 - 1e-6);
  }
  assert.equal(most, 2);
  assert.ok(took > 0);
  const big = fly({ base: withSat(1), size: 'assault' }); // (their destroyer comes in it, and fights ships)
  let free = 0;
  on(big, 150, { until: () => free >= 8, each: () => {
    const e = big.fight.fliers.find(({ role }) => isDestroyer(role));
    if (e?.raider.leavesYou) free += DT;
    assert.ok(!e?.raids, 'not their destroyer');
  } });
  assert.ok(free >= 8, 'it had the time for it');
});

/** Ship `o` of `f`'s is hurt to under what it goes home at. */
const hurt = (o) => { o.w.dmg.hull = 0.3 * o.w.dmg.hullMax; };

test('a hurt ship goes to a free berth, lies in its jaws and leaves whole, one to a berth and the rest home; back in the fight 8 s sooner on average than by the planet', () => {
  /** How long each of `n` ships of a base of four, hurt at once, is out of the fight, the first `taken` berths being full. */
  const out = (level, n, taken) => {
    const f = fly({ base: withSat(level, BASES.third), quiet: true }), { sat, fight } = f, back = new Map(), others = {};
    on(f, 25);
    sat.berths.slice(0, taken).forEach((b) => { b.ship = others; });
    const sick = fight.ships.own.filter((o) => o.at === 'up').slice(0, n), since = f.sim.time;
    assert.equal(sick.length, n);
    sick.forEach(hurt);
    on(f, 60, { until: () => back.size === n, each: () => {
      const holders = sat.berths.map((b) => b.ship).filter((w) => w && w !== others);
      assert.equal(new Set(holders).size, holders.length, 'no ship in two');
      for (const o of sick) if (!back.has(o) && o.at === 'up' && o.w.dmg.hull > 0.9 * o.w.dmg.hullMax) back.set(o, f.sim.time - since);
    } });
    assert.equal(back.size, n, `all of them are back at ${level}`);
    assert.equal(its(f.events, 'mends').length, Math.min(n, sat.berths.length - taken));
    assert.ok(sat.berths.every((b) => b.ship === null || b.ship === others) && sick.every((o) => o.berth === null));
    return [...back.values()].reduce((a, b) => a + b, 0) / n;
  };
  for (const [level, n] of [[1, 1], [2, 2], [3, 4], [4, 4]]) {
    const there = out(level, n, 0), home = out(level, n, n);
    assert.ok(home - there >= 8, `level ${level}: ${there.toFixed(1)} s, by the planet ${home.toFixed(1)}`);
  }
  out(2, 4, 0); // two of them have no berth: they mend at home
});

test('the satellite broken, those at its berths go on as they are, none lost: they mend at home', () => {
  const f = fly({ base: withSat(4), quiet: true }), { sat, fight } = f;
  on(f, 25);
  const sick = fight.ships.own.filter((o) => o.at === 'up').slice(0, 3);
  sick.forEach(hurt);
  on(f, 30, { until: () => sat.berths.some((b) => b.held) });
  for (let i = 0; i < 4; i++) sat.strike('vigil');
  assert.ok(!sat.whole);
  on(f, 1);
  assert.ok(sick.every((o) => o.w?.alive && o.berth === null && ['up', 'home', 'dives'].includes(o.at)), sick.map((o) => o.at).join());
  on(f, 40);
  assert.ok(sick.every((o) => o.at !== 'gone' && o.at !== 'berths'));
});

test('one shot down in a berth or on its way to it leaves that free', () => {
  const f = fly({ base: withSat(1), quiet: true }), { sat, fight } = f;
  on(f, 25);
  const [o] = fight.ships.own.filter((x) => x.at === 'up');
  hurt(o);
  on(f, 0.2);
  assert.equal(sat.berths[0].ship, o.w);
  o.w.alive = false;
  on(f, 0.2);
  assert.equal(sat.berths[0].ship, null);
});

test('its guns fire on raiders in reach, none of it in the way, and hardly hurt what is no raider', () => {
  const f = fly({ base: withSat(4, BARE), sector: 8 }), { sat, fight } = f, { hull } = f.sim.difficulty;
  let shots = 0;
  on(f, 90, { each: () => {
    for (const g of sat.guns) if (g.foe) {
      const to = g.foe.flight.position;
      assert.ok(fight.fliers.includes(g.foe) || fight.landings.some((k) => k.ship === g.foe) || g.foe === fight.cruiser);
      if (g.kick > 0.99) { shots++; assert.ok(g.at.distanceTo(to) < 680 && shipHit(sat.body, g.at.clone().lerp(to, g.long / g.at.distanceTo(to)), to, 0, 1) === null); }
    }
  } });
  assert.ok(shots > 40, `${shots}`);
  assert.ok(Math.abs(fight.takes(fight.landings[0].ship, sat.body.id) - hull / 20) < 1e-12);
  assert.equal(fight.takes({ mount: null }, sat.body.id), hull);
});

test('the great gun waits for you: with nothing hit by you or the base it never fires; it goes for what you hit, no raider, spoils the shot that gathers, and leaves a quarter of a hull at the least', () => {
  const f = fly({ base: withSat(4, BARE), sector: 8 }), { sat, fight } = f;
  on(f, GREAT_SHOT.at[0] - 0.5);
  assert.equal(its(f.events, 'ready').length, 0);
  on(f, 25);
  assert.deepEqual([its(f.events, 'ready').length, its(f.events, 'fires').length], [1, 0]);
  fight.mark(fight.fliers[0]);
  on(f, 3);
  assert.equal(its(f.events, 'fires').length, 0);
  const { cruiser } = fight;
  on(f, 30, { until: () => cruiser.volley?.shells[0].state === 'laid' });
  const [part] = cruiser.vital, spoilt = cruiser.spoilt, all = cruiser.vital.reduce((n, p) => n + p.dmg.hullMax, 0), was = cruiser.vital.reduce((n, p) => n + p.dmg.hull, 0);
  fight.mark(part);
  on(f, 6, { until: () => its(f.events, 'fires').length > 0 });
  const [shot] = its(f.events, 'fires');
  assert.deepEqual([shot.on, shot.spoilt, shot.left], ['cruiser', true, 2]);
  assert.equal(cruiser.spoilt, spoilt + 1);
  assert.equal(cruiser.volley, null);
  assert.ok(Math.abs(was - cruiser.vital.reduce((n, p) => n + p.dmg.hull, 0) - all * GREAT_SHOT.cruiser) < 1e-6 * all);
  for (const p of cruiser.vital) p.dmg.hull = p.dmg.hullMax * 0.27;
  on(f, 60, { until: () => its(f.events, 'fires').length > 1, each: () => fight.mark(part) });
  assert.ok(cruiser.alive && cruiser.vital.every((p) => p.alive && Math.abs(p.dmg.hull / p.dmg.hullMax - GREAT_SHOT.least) < 1e-6));
});

test('…and a dropship\'s: a quarter of its hull a shot, never the last of it, and nothing is given back', () => {
  const f = fly({ base: withSat(4, BARE), sector: 8 }), { fight } = f;
  on(f, GREAT_SHOT.at[0] + 1);
  let ship = null;
  on(f, 60, { until: () => (ship = fight.landings.find((k) => k.ship.alive && k.phase === 'crosses' && k.gone < 0.4 * k.long)?.ship) });
  const { hullMax } = ship.dmg;
  ship.dmg.hull = 0.9 * hullMax;
  on(f, 6, { until: () => its(f.events, 'fires').length > 0, each: () => fight.mark(ship) });
  assert.equal(its(f.events, 'fires')[0].on, 'dropship');
  assert.ok(Math.abs(ship.dmg.hull - 0.65 * hullMax) < 0.02 * hullMax);
});

test('left alone it picks for itself: the cruiser before a dropship, of what the base\'s own ships hit, and nothing of what only its own guns do', () => {
  const f = fly({ base: withSat(4, BARE), sector: 8 }), { fight, sat, sim } = f;
  let ship = null;
  sat.dmg.hull = sat.dmg.hullMax *= 9; // (or their cruiser breaks it first)
  on(f, GREAT_SHOT.at[0] + GREAT_SHOT.waits + 1);
  const { cruiser } = fight;
  on(f, 60, { until: () => (ship = fight.landings.find((k) => k.ship.alive && k.phase === 'crosses' && k.gone < 0.4 * k.long)?.ship) });
  on(f, 3, { each: () => { fight.takes(ship, sat.body.id); fight.takes(cruiser.vital[0], sat.body.id); } });
  assert.equal(its(f.events, 'fires').length, 0);
  on(f, 6, { until: () => its(f.events, 'fires').length > 0, each: () => { fight.takes(ship, -9); fight.takes(cruiser.vital[0], -9); } });
  const [shot] = its(f.events, 'fires');
  assert.deepEqual([shot.on, shot.own, shot.spoilt], ['cruiser', true, false]);
  assert.match(messageFor(shot, sim).news.text, /^CAIRN'S MARK · GREAT GUN HIT THE /);
});

test('…and that spoils no shot of a cruiser with its gun alone left to take it all, as the same blow at your mark does', () => {
  for (const yours of [false, true]) {
    const f = fly({ base: withSat(4, BARE), sector: 8, by: 'compact' }), { fight, sat } = f;
    sat.dmg.hull = sat.dmg.hullMax *= 9;
    on(f, GREAT_SHOT.at[0] + GREAT_SHOT.waits + 1);
    const { cruiser } = fight, gun = errandGun(cruiser), laid = () => cruiser.volley?.shells[0].state === 'laid', at = () => (yours ? fight.mark(gun) : fight.takes(gun, -9));
    for (const p of cruiser.vital) if (p !== gun) p.alive = false;
    on(f, 60, { until: laid });
    const { struck } = sat.kept, was = gun.dmg.hull;
    on(f, 6, { until: () => its(f.events, 'fires').length > 0, each: at });
    const [shot] = its(f.events, 'fires');
    assert.ok(laid() !== yours && was - gun.dmg.hull > GREAT_GUN.spoil * gun.dmg.hullMax, `${was - gun.dmg.hull}`);
    assert.deepEqual([shot.own, shot.spoilt], [!yours, yours]);
    on(f, 12, { until: () => sat.kept.struck > struck });
    assert.equal(sat.kept.struck > struck, !yours);
  }
});

test('your own dock, from III, once a fight: slow by a free berth for 3 s, all your shield and half your hull', () => {
  for (const level of [2, 3]) {
    const f = fly({ base: withSat(level, BARE), quiet: true }), { sim, sat } = f, { dmg, flight } = sim.player, b = sat.berths[0];
    const hold = (s) => on(f, s, { each: () => { flight.position.copy(b.pos).addScaledVector(b.out, 25); flight.velocity.set(0, 0, 0); } });
    dmg.hull = 0.2 * dmg.hullMax;
    dmg.shield = 0;
    hold(0.1);
    assert.equal(objectiveShips(sim, []) - 1, level >= 3 ? 1 : 0);
    if (level >= 3) assert.equal(objectiveName(sim, sat.offers), 'BERTH');
    hold(DOCK.held - 0.3);
    assert.equal(its(f.events, 'docked').length, 0);
    hold(0.6);
    assert.equal(its(f.events, 'docked').length, level >= 3 ? 1 : 0);
    if (level < 3) continue;
    assert.ok(Math.abs(dmg.hull / dmg.hullMax - 0.7) < 0.02 && dmg.shield === dmg.shieldMax);
    dmg.hull = 0.2 * dmg.hullMax;
    hold(5);
    assert.equal(its(f.events, 'docked').length, 1);
    assert.equal(sat.offers, null);
  }
});

test('your own dock, flown: a pilot with an ordinary hand comes in to any berth at III and IV, its neighbours full, and docks there with no knock from the satellite or a ship in its claws', () => {
  for (const level of [3, 4]) for (const n of [0, 1, 2, 3]) {
    const f = fly({ base: withSat(level, BASES.third), quiet: true }), { sim, sat, fight } = f, { dmg, flight, radius } = sim.player, to = new THREE.Vector3(), mine = {};
    on(f, 20);
    for (const b of sat.berths) b.ship = b.slot === n ? mine : null; // (kept free of them, and then for you)
    const sick = fight.ships.own.filter((o) => o.at === 'up').slice(0, 3);
    sick.forEach(hurt);
    on(f, 30, { until: () => sat.berths.filter((b) => b.held).length === 3 });
    const b = sat.berths[n], lying = sat.berths.filter((o) => o !== b).map((o) => o.ship);
    b.ship = null;
    assert.ok(lying.every((w) => w?.radius > 0), `${lying.length} lie there`);
    for (const w of lying) for (const o of lying) assert.ok(w === o || w.flight.position.distanceTo(o.flight.position) > w.radius + o.radius, 'clear of each other');
    flight.position.copy(b.pos).addScaledVector(b.out, 320).add(new THREE.Vector3(50, 30, -20));
    flight.velocity.set(0, 0, 0);
    Object.assign(dmg, { hull: 0.4 * dmg.hullMax, shield: 0 });
    let least = dmg.hull, apart = Infinity;
    const docked = () => its(f.events, 'docked').length > 0;
    for (let t = 0; t < 25 && !docked(); t += DT) {
      const d = to.copy(b.off).lerp(b.pos, 0.5).sub(flight.position).length();
      sim.step(DT, controls(sim, { aimDir: to.clone().normalize(), throttle: throttleFor(flight, FLIGHT_DEFAULTS, d > 100 ? 60 : 13) }));
      f.events.push(...sim.drainEvents());
      if (!docked()) least = Math.min(least, dmg.hull);
      for (const w of lying) if (w.alive) apart = Math.min(apart, w.flight.position.distanceTo(flight.position) - w.radius - radius);
    }
    assert.ok(docked(), `berth ${n} at ${level}: ${flight.position.distanceTo(b.pos).toFixed(0)} off at ${flight.velocity.length().toFixed(0)} u/s`);
    assert.ok(least >= 0.4 * dmg.hullMax - 1e-6 && apart > 0, `knocked at ${n}, ${level}; ${apart.toFixed(1)} clear`);
  }
});

test('the attack over, no berth is offered and no light stays in its gun', () => {
  const f = fly({ base: withSat(4, BARE), quiet: true }), { sat, sim } = f, b = sat.berths[0], { dmg, flight } = sim.player;
  for (let t = 0; t < GREAT_SHOT.at[0] - 5; t += DT) sat.step(DT);
  dmg.hull = 0.2 * dmg.hullMax;
  flight.position.copy(b.pos).addScaledVector(b.out, 25);
  flight.velocity.set(0, 0, 0);
  for (let t = 0; t < 1; t += DT) sat.step(DT);
  assert.ok(sat.offers && sat.great.light > 0);
  sat.step(DT, true, true);
  assert.deepEqual([sat.offers, sat.great.light], [null, 0]);
});

test('its great gun bears on their cruiser wherever that holds: fired at it in every fight, along its barrel', () => {
  let top = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const f = fly({ base: withSat(4, BARE), sector: 8, seed }), { sat, fight, sim } = f;
    on(f, 60, { until: () => fight.cruiser });
    on(f, GREAT_SHOT.at[0] + 12 - sim.time, { until: () => its(f.events, 'fires').some((e) => e.on === 'cruiser'), each: () => { Object.assign(sat.dmg, { hull: sat.dmg.hullMax, shield: sat.dmg.shieldMax }); if (sim.time > GREAT_SHOT.at[0] - 8) fight.mark(fight.cruiser.vital[0]); } });
    const shot = its(f.events, 'fires').find((e) => e.on === 'cruiser');
    assert.ok(shot, `never at ${seed}`);
    const { great } = sat, way = shot.pos.clone().sub(great.at).normalize(), barrel = new THREE.Vector3(-Math.sin(great.turn) * Math.cos(great.aim), -Math.sin(great.aim), -Math.cos(great.turn) * Math.cos(great.aim)).applyQuaternion(sat.body.flight.quaternion);
    assert.ok(way.angleTo(barrel) < 0.05, `${seed}: ${way.angleTo(barrel).toFixed(2)} off its barrel`);
    top = Math.max(top, -great.aim);
  }
  assert.ok(top > 0.5 && top < GREAT.up, `${top.toFixed(2)}`);
});

test('nothing of yours runs through it: the rise, the round of those on guard, the dive home and the Beacon\'s way in, wherever you are', () => {
  for (const seed of [1, 5, 9]) for (const beside of [false, true]) {
    const f = fly({ base: withSat(4), quiet: true, seed }), { sim, fight, sat } = f, gaps = { rises: Infinity, up: Infinity, dives: Infinity, home: Infinity, beacon: Infinity };
    const behind = at.clone().addScaledVector(SAT_STANDS.faces, 330); // the satellite between you and the way up
    const each = () => {
      if (beside) { sim.player.flight.position.copy(behind); sim.player.flight.velocity.set(0, 0, 0); }
      for (const o of fight.ships.own) if (o.w && o.at in gaps) gaps[o.at] = Math.min(gaps[o.at], hullGap(sat.body, o.w.flight.position));
      for (const w of fight.ships.ships) if (w.beat >= 16) gaps.beacon = Math.min(gaps.beacon, hullGap(sat.body, w.flight.position));
    };
    on(f, 20, { each });
    sat.berths.forEach((b) => { b.ship = {}; }); // (all taken: they go home)
    for (const o of fight.ships.own) if (o.at === 'up') hurt(o);
    on(f, 40, { each });
    fight.ships.call(4);
    on(f, 40, { each });
    for (const [what, gap] of Object.entries(gaps)) assert.ok(gap > 0, `${what} at ${seed}${beside ? ', you behind it' : ''}: ${gap.toFixed(1)}`);
    assert.ok(fight.ships.own.every((o) => o.at !== 'gone'), 'none flew into it');
  }
});

test('those on guard go round it: no place on the round of one that leads is within 220 of it', () => {
  for (const seed of [3, 5, 7]) {
    const f = fly({ base: withSat(4), quiet: true, seed }), posts = new Map();
    on(f, 120, { each: () => { for (const w of f.fight.ships.ships) if (w.post && !w.withYou && w.beat % 2 === 0) posts.set(w.post.toArray().join(), w.post.distanceTo(at)); } });
    assert.ok(posts.size > 6);
    assert.ok(Math.min(...posts.values()) >= 220 - 1e-6, `${seed}: ${Math.min(...posts.values()).toFixed(0)}`);
  }
});

test('skipped, its top level breaks now and then in an attack with a cruiser, in space or above and below, in the place of another thing, and in no other', () => {
  for (const [i, chance] of SAT_BREAKS.entries()) {
    const base = withSat(i + 1), n = 1200;
    let broke = 0, could = 0;
    for (let seed = 1; seed <= n; seed++) {
      const fight = { by: 'hegemony', kind: seed % 2 ? 'space' : 'both', size: 'assault', force: forceAt(12, 'siege') * 3, seed, posts: null }, a = settleAlone(base, fight), b = settleAlone({ ...base, sat: null }, fight);
      assert.equal(a.broken, b.broken, 'no more is broken');
      if (a.broken > 0) could++;
      if (a.base.sat.broken) broke++;
      for (const more of [{ size: 'raid' }, { kind: 'ground' }]) if (seed < 60) assert.deepEqual(settleAlone(base, { ...fight, ...more }).base.sat, { level: i + 1 });
    }
    assert.ok(Math.abs(broke / could - chance) < 0.05, `${i + 1}: ${(broke / could).toFixed(2)}`);
  }
  for (let seed = 1; seed < 400; seed++) { // a gun still goes down with its section
    const { base } = settleAlone(withSat(1), { by: 'hegemony', kind: 'space', size: 'assault', force: 60, seed, posts: null });
    for (let k = 1; k <= 8; k++) if (base.walls[k].broken) assert.ok(base.spots[`w${k}`].broken, `section ${k} at ${seed}`);
  }
});

test('the town\'s Radar at II tells of it, for an attack with a cruiser', () => {
  const known = (kind, size, base) => knownOf(base, { ...attackCard({ seed: 1, k: 9, curve: 9, by: 'hegemony', last: 'raid' }).fight, kind, size }).sat;
  for (const kind of ['space', 'both']) assert.equal(known(kind, 'assault', withSat(1)), true);
  for (const [kind, size, base] of [['space', 'raid', withSat(1)], ['ground', 'assault', withSat(1)], ['space', 'assault', BASES.full], ['space', 'assault', withSat(1, BASES.start)]]) assert.equal(known(kind, size, base), undefined);
});

test('…and the card says so', () => assert.equal(attackText({ drops: 6, sat: true }), '6 dropships, their cruiser for the satellite first'));

test('what is told: in the comms, in few words, and a line for it under the tower\'s', () => {
  const f = fly({ base: withSat(4), quiet: true }), says = (ev) => messageFor(ev, f.sim)?.news?.text;
  on(f, 1);
  const [line] = rosterRows(f.sim);
  assert.deepEqual([line.callsign, line.hull, line.shield], ['SATELLITE', 1, 1]);
  f.sat.strike('bombard');
  assert.equal(says(f.sim.drainEvents().at(-1)), 'THE SATELLITE IS HIT · 3 MORE AND IT BREAKS');
  assert.equal(says({ type: 'baseRise', count: 8, seen: true, there: true }), "THE SATELLITE SAW THEM · CAIRN'S SHIPS ARE WITH YOU");
  assert.equal(says({ type: 'cruiserCharge', errand: true, at: 'sat', design: 'vigil' }), 'THE VIGIL TAKES AIM AT THE SATELLITE · HIT ITS LENS');
  for (const what of ['broken', 'shield', 'free', 'docked', 'ready', 'fires', 'held']) assert.ok(says({ type: 'yourSat', what, on: 'cruiser', design: 'bombard', first: true }).length < 48);
});

test('in the picture: its guns, jaws and great gun go as the fight has them; broken, the wreck is there at once, made before the fight', () => {
  const f = fly({ base: withSat(4), quiet: true }), root = new THREE.Group(), booms = [], over = inOneGo(createSatelliteOver({ level: 4 }, root, f.sat, { explosion: (p) => booms.push(p.clone()), sparks() {} }));
  const drawn = () => { let n = 0; root.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };
  over.sync(0);
  assert.equal(drawn(), 1);
  Object.assign(f.sat.guns[2], { yaw: 0.7 });
  f.sat.berths[1].jaw = 1;
  over.sync(0.1);
  assert.deepEqual([over.state.guns[2].yaw, over.state.jaw1, over.state.jaw0], [0.7, 1, 0]);
  const before = over.object.children.length;
  over.handle({ type: 'yourSat', what: 'broken', pos: at.clone() });
  over.sync(0.2);
  assert.equal(over.object.children.length, before, 'nothing is made then');
  assert.equal(over.object.children.filter((o) => o.visible).length, 1);
  for (let t = 0.2; t < 8; t += 0.1) over.sync(t);
  assert.ok(booms.length >= 4 && drawn() === 1);
  over.dispose();
  assert.equal(root.children.length, 0);
});

test('its figures: what a shot takes is a third of the hull and shield of II, III; the levels never do less than the one under them', () => {
  assert.deepEqual(SAT_LEVELS.map((l) => Math.ceil((l.hull + l.shield) / STRIKE)), [2, 3, 3, 4]);
  assert.ok(SAT_LEVELS.every((l, i) => i === 0 || (l.repair <= SAT_LEVELS[i - 1].repair && l.bay <= SAT_LEVELS[i - 1].bay && l.alert.takes <= SAT_LEVELS[i - 1].alert.takes)));
  assert.equal(onDuty(withSat(4)).length, onDuty(BASES.full).length);
});

test('over a base with a satellite the Bloom holds one of its first pods back, and a second the likelier the higher its level: never at I, in a third of its attacks at IV', () => {
  const N = 6000, of = (level) => Array.from({ length: N }, (_, seed) => lastOfAll(seed, level)), by = [0, 1, 2, 3, 4].map(of);
  assert.ok(by[0].every((n) => n === 0) && by[1].every((n) => n === 1) && by.slice(2).flat().every((n) => n === 1 || n === 2));
  for (const level of [1, 2, 3, 4]) {
    const share = by[level].filter((n) => n === 2).length / N;
    assert.equal(SECOND_LAST[level - 1], (level - 1) / 9);
    assert.ok(Math.abs(share - (level - 1) / 9) < 0.02, `level ${level}: ${share}`);
    assert.ok(by[level].every((n, seed) => n >= by[level - 1][seed]), `level ${level}: no attack holds fewer back than over the level below`);
  }
  assert.deepEqual(of(4), by[4], 'the same attack, the same draw');
});

test('those held back come last of all, a wave of their own after its great ship\'s two, one or two of them, and none is lost', () => {
  const comes = (level, seed) => {
    const f = fly({ by: 'bloom', size: 'assault', seed, base: level ? withSat(level) : BASES.full }), whole = f.fight.dropsLeft(), sent = new Map(), last = lastOfAll(f.sim.seed, level);
    let t = 0;
    on(f, 420, { until: () => sent.size === 4 || f.fight.over, each: () => { t += DT; for (const k of f.fight.landings) if (k.seat === undefined && !sent.has(k)) sent.set(k, Math.round(t)); } });
    const at = [...sent.values()], first = at.filter((s) => s < 10);
    assert.equal(whole, 12, `level ${level}: as many pods in all, and all of them counted from the start`);
    assert.equal(first.length, 4 - last, `level ${level}: ${at}`);
    assert.ok(at.slice(first.length).every((s) => s > 150), `level ${level}, after both of the ship's waves: ${at}`);
    if (!f.fight.over) assert.equal(at.length, 4, `level ${level}: none is lost`);
    return first.length;
  };
  assert.deepEqual([[0, 1], [1, 1], [4, 1], [4, 3]].map(([level, seed]) => comes(level, seed)), [4, 3, 3, 2]);
});

test('fought above and below at once it is the same, the Radar tells of as many sides as pods sent ahead, and a navy\'s attack goes by no satellite', () => {
  for (const size of ['assault', 'siege']) for (let k = 1; k <= 40; k++) for (let level = 0; level <= 4; level++) {
    const base = level ? withSat(level) : BASES.full, card = attackCard({ seed: k, k: 9, curve: 9, by: 'bloom', last: 'raid' }), both = { seed: card.sectorSeed, sector: 9, size, base };
    const waves = podsOf(both).waves.map((w) => w.length), last = lastOfAll(card.sectorSeed, level), more = 2 * Number(size === 'siege' && level === 4), usual = podsOf({ ...both, base: BASES.full }).waves.map((w) => w.length);
    assert.deepEqual(waves, [usual[0] - last, ...usual.slice(1, -1), usual.at(-1) + more, ...(last ? [last] : [])], `${size}, level ${level}: a siege over one at IV sends two pods more`);
    assert.equal(beginBoth({ by: 'bloom', size, base }, both).pods.fromDark, beginBoth({ by: 'bloom', size, base: BASES.full }, both).pods.fromDark + more);
    for (const kind of ['space', 'both', 'ground']) assert.equal(knownOf({ ...base, lots: { ...base.lots } }, { ...card.fight, by: 'bloom', size, kind, drops: 18 }).drops, 18 + (kind === 'ground' ? 0 : more), `${kind}: the Radar counts it where it comes`);
    const from = ['a', 'b', 'c', 'd'], told = (by) => knownOf(base, { ...card.fight, by, size, kind: 'both', from }).from;
    assert.deepEqual(told('bloom'), from.slice(0, waves[0]), 'the Radar names a side for each pod sent ahead, and none for one held back');
    assert.deepEqual(told('hegemony'), from);
  }
  assert.deepEqual(podsFor(8, 'raid', createRng(1), false, false, 4), podsFor(8, 'raid', createRng(1)), 'nor a raid of the Bloom\'s, to which no great ship comes');
});
