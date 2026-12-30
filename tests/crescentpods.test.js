// The Bloom's assault and siege on your base fought in space (src/sim/basespace.js, spacepods.js): the Crescent with eight pods in its seats, how it lets them go, what
// shooting one there does, what a pod that gets down costs you, its charge at your satellite, and whom it hauls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SEATS } from '../src/gen/warships/crescent.js';
import { CRESCENT_PLAN } from '../src/gen/crescentplan.js';
import { drops, podsFor } from '../src/sim/baseattack.js';
import { CRUISER } from '../src/sim/basespace.js';
import { hullPoint } from '../src/sim/boss.js';
import { LADEN } from '../src/sim/crescent.js';
import { LET_GO } from '../src/sim/spacepods.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, usualAt } from './basefightkit.js';

const attack = (o = {}) => baseSim({ by: 'bloom', size: 'assault', kind: 'space', sector: 8, base: usualAt(o.sector ?? 8), ...o });
/** The base's ships and the raiders keep out of it. */
const alone = (f) => { for (const s of f.ships.ships) s.stun = 1e9; for (const e of f.fliers) e.alive = false; };
/** `sim` flown with you far off, `each` step, till `done(fight)`, `most` s at the longest; what was told. */
function go(sim, done, { most = 200, each = alone, away = true } = {}) {
  const told = [];
  for (let i = 0; i < most / DT && !done(sim.baseFight); i++) {
    if (away) sim.player.flight.position.set(0, 6000, 0);
    each(sim.baseFight, i * DT);
    sim.step(DT, controls(sim));
    told.push(...sim.drainEvents());
  }
  return told;
}
/** …nor do the pods that come from the dark. */
const offShip = (sim) => (f) => { alone(f); for (const k of f.landings) if (k.seat === undefined && k.ship.alive) shot(sim, k.ship, 1e6); };
const things = (f) => f.broken.filter((at) => !String(at).startsWith('ship')).length;
const seated = (f) => f.landings.filter((k) => (k.phase === 'seated' || k.phase === 'lights') && k.ship.alive);
/** `damage` by you on `ship`. */
const shot = (sim, ship, damage, at = ship.flight.position) => sim.projectiles.spawn({ pos: at.clone(), vel: new Vector3(0, 0, 1), damage, owner: 'player', life: 0.1, radius: 1, source: sim.player.id });
const here = (f) => f.cruiser && !(f.cruiser.arrival > 0);

test('what comes, by its size: twelve pods or eighteen, eight of them on the ship in its two waves', () => {
  const of = (s, size) => { const { each, waves, ship } = podsFor(s, size, createRng(1)); return [each, waves.map((w) => w.length), ship]; };
  assert.deepEqual([5, 6, 7, 8, 12].map((s) => of(s, 'assault')), [3, 4, 4, 6, 6].map((n) => [n, [4, 4, 4], [1, 2]]));
  assert.deepEqual(of(8, 'siege'), [6, [4, 4, 4, 3, 3], [1, 2]]);
  assert.deepEqual(of(5, 'raid'), [4, [3, 3], []]);
});

test('the first four are on their way as you arrive; it comes in a minute with a pod in each seat, half as tough again, and lets them go one by one from alternate horns, each at a time of its own', () => {
  const sim = attack({ seed: 4 }), went = [], fell = new Map();
  go(sim, () => false, { most: 12 });
  const { baseFight: f } = sim;
  assert.equal(f.landings.length, 4);
  assert.ok(f.landings.every((k) => k.gone > 0.2 * k.long) && f.dropsLeft() === 12);
  go(sim, here, { most: 70, each: offShip(sim) });
  assert.ok(sim.time > CRUISER.at && sim.time < CRUISER.at + 6, `${sim.time}`);
  const c = f.cruiser, hard = sim.difficulty.hull;
  assert.equal(c, sim.crescent);
  assert.ok(Math.abs(c.dmg.hullMax - CRESCENT_PLAN.hull * LADEN.tough * hard) < 1e-6 && c.vital.every((p) => Math.abs(p.dmg.hullMax - 190 * LADEN.tough * hard) < 1e-6));
  assert.equal(seated(f).length, 8);
  assert.equal(c.wrecks.length, 0);
  const told = go(sim, (g) => g.dropsLeft() === 0, { most: 160, each(g) {
    alone(g);
    c.charge.next = 1e9;
    for (const k of seated(g)) { const off = k.ship.flight.position.distanceTo(hullPoint(c, new Vector3(...SEATS[k.seat].at), new Vector3())); assert.ok(Math.abs(off - 13) < 0.5, `${off}`); }
    for (const k of g.landings) if (k.seat !== undefined) { if (k.phase === 'crosses' && !fell.has(k)) { went.push([sim.time, k]); fell.set(k, sim.time); } else if (k.phase === 'past' && !k.took) k.took = sim.time - fell.get(k); }
  } });
  assert.equal(went.length, 8);
  went.slice(1).forEach(([, k], i) => assert.notEqual(SEATS[k.seat].horn, SEATS[went[i][1].seat].horn));
  const gaps = went.slice(1).map(([t], i) => t - went[i][0]);
  assert.ok(Math.min(...gaps) >= LET_GO.lit && new Set(gaps.map((g) => g.toFixed(2))).size === 7, `${gaps}`);
  assert.ok(Math.max(...gaps) > 12, `two shares with a breath between: ${gaps}`);
  for (const [t, k] of went) k.took ??= sim.time - t;
  for (const [, k] of went) assert.ok(k.took > 9 && k.took < 19, `${k.took}`);
  assert.equal(new Set(went.map(([, k]) => k.seat)).size, 8);
  assert.equal(told.filter((e) => e.type === 'dropshipPast' && e.pod).length, 8);
});

test('each that gets down takes an eighth of the tower and every second one breaks a thing; the eighth fells it', () => {
  const sim = attack({ seed: 2 });
  go(sim, (f) => f.landings.filter((k) => k.phase === 'past').length === 3, { most: 60 });
  const { baseFight: f } = sim;
  assert.ok(Math.abs(f.towerShare() - 5 / 8) < 1e-9);
  assert.equal(things(f), 1);
  go(sim, () => f.over, { most: 160 });
  assert.equal(f.over, 'fell');
  assert.equal(f.landings.filter((k) => k.phase === 'past').length, 8);
  const siege = attack({ seed: 2, size: 'siege' });
  go(siege, (g) => g.landings.some((k) => k.phase === 'past'), { most: 60 });
  assert.ok(Math.abs(siege.baseFight.towerShare() - 11 / 12) < 1e-9);
});

test('a pod shot in its seat is lost with all in it, its seat stays empty, and the ship takes the same harm', () => {
  const sim = attack({ seed: 4 });
  go(sim, here, { most: 70, each: offShip(sim) });
  const { baseFight: f } = sim, c = f.cruiser, [k] = seated(f), was = c.dmg.hull;
  shot(sim, k.ship, 30);
  go(sim, () => k.ship.dmg.hull < k.ship.dmg.hullMax, { most: 0.3 });
  assert.ok(Math.abs(was - c.dmg.hull - 30) < 1e-6, `${was - c.dmg.hull}`);
  shot(sim, k.ship, 1e3 * sim.difficulty.hull);
  go(sim, () => k.phase === 'broken', { most: 0.3 });
  assert.deepEqual([k.phase, k.broke, f.dropsLeft()], ['broken', 'seat', f.landings.filter((o) => o.phase === 'crosses').length + 7]);
  go(sim, (g) => g.dropsLeft() === 0, { most: 160 });
  assert.equal(f.landings.filter((o) => o.seat === k.seat).length, 1);
  assert.equal(f.landings.filter((o) => o.seat !== undefined && o.phase === 'past').length, 7);
});

test('under half its hull it lets the rest go one every 4 s, breath or not, and charges at nobody till they are gone', () => {
  const sim = attack({ seed: 4 }), went = [];
  go(sim, (f) => here(f) && f.cruiser.flight.position.length() < LET_GO.within, { most: 100 });
  const { baseFight: f } = sim, c = f.cruiser;
  go(sim, () => c.charge.phase === null, { most: 30 });
  c.dmg.hull = 0.49 * c.dmg.hullMax;
  c.charge.next = 0;
  const n = seated(f).length;
  assert.ok(n > 3);
  go(sim, () => seated(f).length === 0, { most: 40, each(g) { alone(g); assert.equal(c.charge.phase, null); for (const k of g.landings) if (k.seat !== undefined && k.phase === 'crosses' && !went.includes(k)) { went.push(k); k.at0 = sim.time; } } });
  const gaps = went.slice(-n).slice(1).map((k, i) => k.at0 - went.slice(-n)[i].at0);
  assert.ok(gaps.every((g) => g < LET_GO.rush + LET_GO.lit + 0.1), `${gaps}`);
});

test('broken, what lies in its seats burns with it; what falls falls on, and a siege goes on without it', () => {
  const sim = attack({ seed: 4, size: 'siege' });
  go(sim, (f) => f.landings.some((k) => k.seat !== undefined && k.phase === 'crosses'), { most: 110 });
  const { baseFight: f } = sim, c = f.cruiser, off = f.landings.filter((k) => k.seat !== undefined && k.phase === 'crosses');
  shot(sim, c.gate, 1e6);
  c.dmg.hull = 1;
  shot(sim, c.vital[0], 1e6);
  go(sim, () => !c.alive, { most: 1 });
  assert.equal(c.alive, false);
  go(sim, () => false, { most: 4 });
  assert.equal(seated(f).length, 0);
  assert.ok(off.every((k) => k.phase === 'crosses' || k.phase === 'past'));
  assert.equal(f.over, null);
  assert.equal(f.dropsLeft(), f.landings.filter((k) => k.phase === 'crosses').length + 6);
  go(sim, () => f.over, { most: 200 });
  assert.deepEqual([f.over, f.dropsLeft(), f.landings.filter((k) => k.seat === undefined).length], ['won', 0, 10]);
});

test('no more is won or lost than there is: the pods and the ship together are a navy\'s dropships and its cruiser', () => {
  const sim = attack({ seed: 4 });
  go(sim, here, { most: 70 });
  const { baseFight: f } = sim, one = f.worth(f.landings[0].ship), ship = f.cruiser.vital.reduce((n, p) => n + f.worth(p), 0);
  assert.ok(Math.abs(12 * one + ship - 1) < 1e-9 && Math.abs(ship - 2 / (drops(8, 'assault') + 2)) < 1e-9);
});

test('left in the middle the base meets what is not settled, and the tower goes with half its hull', () => {
  const sim = attack({ seed: 2 }), first = sim.baseFight.settle();
  assert.ok(first.broken > 0 && !first.fell);
  go(sim, (f) => f.landings.filter((k) => k.phase === 'past').length === 4, { most: 150 });
  assert.equal(sim.baseFight.settle().fell, false);
  go(sim, (f) => f.landings.filter((k) => k.phase === 'past').length === 5, { most: 150 });
  assert.equal(sim.baseFight.settle().fell, true);
});

test('it charges your satellite, one time in two: a charge that reaches it is one shot of a cruiser\'s, and none with both its peaks off', () => {
  const base = { ...usualAt(8), sat: { level: 4 } };
  const flown = (peaks) => {
    const sim = attack({ seed: 4, base }), at = [];
    let left = null;
    go(sim, (f) => f.over || (at.length === 1 && f.cruiser.charge.phase === null), { most: 260, each(f) {
      alone(f);
      if (!here(f)) return;
      const c = f.cruiser;
      f.landings.forEach((k) => { if (k.seat === undefined || k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long); }); // nothing falls: the tower stands
      if (!peaks) for (const p of c.peaks) if (p.alive) { p.dmg.hull = 0.01; sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1, owner: 'player', life: 1, radius: 0.6, source: sim.player.id }); }
      c.dmg.hull = c.dmg.hullMax;
      left ??= f.sat.left;
      if (c.charge.phase === 'run' && c.charge.sat && !at.includes(c)) at.push(c);
    } });
    const { sat, cruiser } = sim.baseFight;
    assert.equal(at.length, 1);
    assert.ok(cruiser.flight.position.distanceTo(sat.body.flight.position) > 200, 'it does not fly into it');
    return left - sat.left;
  };
  assert.equal(flown(true), 1);
  assert.equal(flown(false), 0);
});

test('it hauls the ships you lose and nothing else, and nothing else wakes over Cairn', () => {
  const sim = attack({ seed: 4, base: BASES.tenth });
  go(sim, (f) => here(f) && f.cruiser.flight.position.length() < 800, { most: 110, each: (f) => { for (const s of f.ships.ships) s.stun = 1e9; } });
  const { baseFight: f } = sim, c = f.cruiser, near = c.flight.position.clone().addScaledVector(c.flight.position.clone().normalize(), -250);
  go(sim, (g) => g.fliers.some((o) => o.alive && o.fusion), { most: 60, each: (g) => { for (const s of g.ships.ships) s.stun = 1e9; for (const o of g.fliers) if (!o.fusion) o.alive = false; } });
  const e = f.fliers.find((o) => o.alive && o.fusion);
  assert.ok(e);
  e.flight.position.copy(near);
  shot(sim, e, 1e6);
  go(sim, () => !e.alive, { most: 0.5, each() {} });
  assert.deepEqual([e.alive, c.wrecks.some((w) => w.of === e.id), sim.wakes], [false, false, 0]);
  const mine = sim.wing.find((w) => w.alive);
  mine.arrival = 0;
  mine.flight.position.copy(near);
  { mine.dmg.hull = 0.01; mine.dmg.shield = 0; sim.projectiles.spawn({ pos: near.clone(), vel: new Vector3(0, 0, 1), damage: 1e6, owner: 'enemy', side: 'bloom', life: 0.2, radius: 4, source: c.id }); }
  go(sim, () => !mine.alive, { most: 0.6, each() {} });
  assert.equal(mine.alive, false);
  assert.ok(c.wrecks.some((w) => w.of === mine.id));
  go(sim, () => c.raiders.length > 0, { most: 60, each: (g) => { alone(g); c.charge.next = 1e9; } });
  assert.ok(c.raiders.length > 0);
});

test('the fight is flown the same again from its seed', () => {
  const flown = () => { const sim = attack({ seed: 5, base: BASES.tenth }), out = []; go(sim, () => false, { most: 85, each() {}, away: false }); for (const e of sim.enemies) out.push(...e.flight.position.toArray(), e.dmg.hull); return out; };
  const a = flown();
  assert.ok(a.length > 40);
  assert.deepEqual(a, flown());
});
