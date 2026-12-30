// The Bloom's attack on your base fought on its ground and over it at once (src/sim/podsboth.js, with baseboth.js): one record, that crosses with you.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAYS, POD_WAY, podsOf, seatsLeft, sideOf, soldiersOf } from '../src/sim/podsboth.js';
import { BELLS_MOST, POD_TIME } from '../src/sim/podtime.js';
import { settleBoth, beginBoth } from '../src/sim/baseboth.js';
import { offWall } from '../src/gen/baseplan.js';
import { SEATS } from '../src/gen/warships/crescent.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, crossed, usualAt } from './basefightkit.js';

const O = { by: 'bloom', kind: 'both', base: BASES.start };
const begun = (o = {}) => baseSim({ ...O, ...o });
const record = (sim) => sim.baseFight.handBack();
/** Flies `sim` on, its pilot out of reach. */
function fly(sim, seconds, { each = () => {}, until = () => false } = {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.position.set(0, sim.baseFight.inSpace ? 700 : 840, 0);
    sim.step(DT, controls(sim));
    each(sim, sim.drainEvents());
    if (until(sim)) return true;
  }
  return false;
}
const over = (sim, o = {}) => crossed(sim, { ...O, ...o });
const states = (rec) => rec.drops.map((d) => d.at);
/** What is undecided of it, in soldiers. */
const undecided = ({ pods, drops }) => (pods.fromDark - pods.dark) * pods.each + seatsLeft({ pods }) * pods.each + drops.reduce((n, d) => n + (d.at === 'gone' || d.at === 'seated' ? 0 : d.at === 'down' ? d.squad?.length ?? pods.each : pods.each), 0);
/** One soldier's or pod's hulls, the places, all that crossing alone must leave be. */
const plain = ({ legs, raiders, ships, roster, owed, beacons, posted, stood, escorted, ...rest }) => JSON.parse(JSON.stringify(rest, (k, v) => (typeof v === 'number' ? Math.round(v * 50) / 50 : v)));

test('an assault is twelve pods in three waves, a siege eighteen in four, eight of them the ship\'s, the same whether you begin above or below', () => {
  assert.deepEqual(podsOf({ seed: 1, sector: 8, size: 'assault' }).waves.map((w) => w.length), [4, 4, 4]);
  assert.deepEqual(podsOf({ seed: 1, sector: 8, size: 'siege' }).waves.map((w) => w.length), [5, 4, 4, 5]);
  for (const above of [false, true]) assert.equal(undecided(record(begun({ above }))), 72);
});

test('any four pods in a row come down on four sides, and the first five and the last of a siege on all five', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sides = Array.from({ length: 18 }, (_, n) => sideOf({ seed }, n));
    for (let i = 0; i + 4 <= 18; i++) assert.equal(new Set(sides.slice(i, i + 4)).size, 4);
    for (const i of [0, 13]) assert.equal(new Set(sides.slice(i, i + 5)).size, 5);
  }
});

test('the record is plain, and crossing twenty times with nothing done between changes nothing of the attack in it, whenever that is', () => {
  for (const after of [1, 8, 17, 21, 24, 32, 70, 106, 111, 118, 126]) {
    let sim = begun({ above: after > 90 && after < 110, quiet: false });
    fly(sim, after);
    const was = record(sim);
    assert.deepEqual(structuredClone(was), was);
    // (the shell that was opening is open, for its soldiers are in the record; the rest is as it was)
    for (let i = 0; i < 20; i++) { sim = over(sim); fly(sim, 2.5 * DT); }
    const now = record(sim);
    assert.equal(now.drops.length, was.drops.length, `after ${after}`);
    assert.equal(undecided(now), undecided(was), `after ${after}: ${states(was)} | ${states(now)}`);
    assert.deepEqual(now.broken, was.broken);
    now.drops.forEach((d, i) => { if (!d.dark && was.drops[i].at !== 'seated') assert.equal(d.seat, was.drops[i].seat); });
    assert.equal(new Set(now.drops.map((d) => d.n)).size, now.drops.length, 'no pod twice');
  }
});

test('each comes back as it was: on its way, falling, dug in, its soldiers with the hull they had and the way behind them', () => {
  let sim = begun();
  fly(sim, 20, { until: (s) => s.baseFight.landings.some((k) => k.phase === 'falls') });
  const k = sim.baseFight.landings.find((l) => l.phase === 'falls'), spot = { ...k.spot };
  k.ship.dmg.hull *= 0.5;
  let up = over(sim);
  assert.equal(record(up).drops.find((d) => d.n === k.n).at, 'lands');
  fly(up, 1);
  let down = over(up);
  fly(down, DT);
  const again = down.baseFight.landings.find((l) => l.n === k.n);
  assert.deepEqual({ ...again.spot }, spot, 'the same place');
  assert.ok(Math.abs(again.ship.dmg.hull / again.ship.dmg.hullMax - 0.5) < 0.01);
  assert.ok(again.t > k.t + 0.9 || again.phase !== 'falls', 'it fell on meanwhile');
  fly(down, 14);
  const pack = down.baseFight.packs.find((p) => p.n === k.n), bell = pack.bells[1].ship, far = pack.far, n = pack.bells.filter((b) => b.ship.alive).length;
  bell.dmg.hull *= 0.4;
  up = over(down);
  fly(up, 5);
  down = over(up);
  fly(down, DT);
  const now = down.baseFight.packs.find((p) => p.n === k.n);
  assert.equal(now.bells.length, n);
  assert.ok(Math.abs(now.bells[1].ship.dmg.hull / now.bells[1].ship.dmg.hullMax - 0.4) < 0.01);
  assert.ok(now.far > far + 20, 'it has marched on');
  for (const b of now.bells) assert.ok(offWall(b.ship.flight.position.x, b.ship.flight.position.z) > 4, 'none in the wall');
});

test('a pod on its way above is on its long fall below, and the other way: neither place is quicker', () => {
  const at = [];
  for (const cross of [false, true]) {
    let sim = begun({ quiet: false }), t = 0;
    const landed = (s) => s.baseFight.landings.some((k) => k.phase === 'drills' || k.pack);
    if (cross) { fly(sim, 4); t += 4; sim = over(sim); fly(sim, 6); t += 6; sim = over(sim); }
    while (t < 40 && !landed(sim)) { fly(sim, DT); t += DT; }
    at.push(t);
  }
  assert.ok(Math.abs(at[0] - at[1]) < 0.5, `${at}`);
});

test('the ship wounded above is so when you come up again: its hull, a winch, a seat shot empty, and none of it comes back', () => {
  let sim = begun({ above: true });
  fly(sim, 75);
  const c = sim.crescent, winch = c.vital[0], seat = c.laden.pods[2];
  c.dmg.hull *= 0.7;
  winch.dmg.hull = 0; winch.alive = false;
  seat.ship.dmg.hull = 0; seat.ship.alive = false; sim.baseFight.fell(seat.ship);
  const hull = c.dmg.hull / c.dmg.hullMax;
  const down = over(sim);
  fly(down, 3);
  assert.equal(down.baseFight.overhead.full.filter(Boolean).length, SEATS.length - 1);
  assert.equal(down.baseFight.overhead.full[2], false);
  const up = over(down);
  fly(up, DT);
  const d = up.crescent;
  assert.ok(Math.abs(d.dmg.hull / d.dmg.hullMax - hull) < 0.02);
  assert.ok(!d.parts.find((p) => p.of === winch.of).alive);
  assert.equal(up.baseFight.landings.filter((k) => k.phase === 'seated').length, 7);
  assert.equal(d.arrival, 0, 'it does not jump in again');
  const on = d.flight.position.distanceTo(c.flight.position);
  assert.ok(on > 10 && on < 200, `on its way in, as far on as it would be: ${on}`);
});

test('broken above it is gone from the sky below, seen as what is left of it, and those that fall still land', () => {
  let sim = begun({ above: true });
  fly(sim, 120, { until: (s) => s.baseFight.landings.filter((k) => k.seat !== undefined && k.phase === 'crosses').length >= 2 });
  const falling = sim.baseFight.landings.filter((k) => k.phase === 'crosses').length;
  assert.ok(falling >= 2);
  sim.crescent.alive = false; sim.crescent.dying = 0;
  const rec = record(sim);
  assert.equal(rec.pods.ship.at, 'broken');
  assert.equal(seatsLeft(rec), 0);
  const down = over(sim);
  fly(down, 1);
  assert.ok(down.baseFight.overhead.broken < 5 && !down.baseFight.overhead.gone);
  assert.ok(down.baseFight.landings.filter((k) => k.phase === 'far').length + down.baseFight.landings.filter((k) => k.phase === 'falls').length >= falling);
  fly(down, 25);
  assert.ok(down.baseFight.packs.length >= falling, 'their soldiers are out');
  assert.equal(down.baseFight.landings.filter((k) => k.phase === 'seated').length, 0);
  fly(down, 30);
  assert.ok(down.baseFight.overhead.gone, 'and then the sky is clear');
});

test('its last pod gone it stays a minute, above as below, and goes; left with nothing it is no win to wait for', () => {
  const sim = begun({ above: true, base: BASES.full });
  fly(sim, 400, { until: (s) => !s.crescent && s.time > 80 });
  assert.equal(sim.crescent, null);
  const rec = record(sim);
  assert.equal(rec.pods.ship.at, 'gone');
  assert.ok(rec.pods.ship.idle >= STAYS && rec.pods.ship.idle < STAYS + 30);
  const down = over(sim);
  fly(down, DT);
  assert.ok(!down.baseFight.overhead.here || down.baseFight.overhead.leaving);
});

test('left alone in either place the attack goes on in the other, and neither wins by itself for a base of two guns', () => {
  for (const above of [true, false]) {
    const sim = begun({ above, base: usualAt(8) });
    fly(sim, 600, { until: (s) => s.baseFight.over !== null });
    assert.equal(sim.baseFight.over, 'fell', above ? 'above' : 'below');
  }
});

test('no more soldiers are on the ground, or on their way there, than there is room for, however you cross', () => {
  let sim = begun({ size: 'siege', above: true, base: BASES.full }), most = 0;
  for (let i = 0; i < 12 && sim.baseFight.over === null; i++) {
    fly(sim, 25, { until: (s) => s.baseFight.over !== null });
    if (sim.baseFight.over) break;
    most = Math.max(most, soldiersOf(record(sim)));
    sim = over(sim);
  }
  assert.ok(most <= BELLS_MOST && most > 6, `${most}`);
});

test('below, its beams come on to your satellite every other charge', () => {
  const sim = begun({ base: { ...BASES.full, sat: { level: 2 } } }), hits = [];
  fly(sim, 200, { each: (s, events) => { for (const e of events) if (e.type === 'yourSat' && (e.what === 'struck' || e.what === 'broken')) hits.push(s.time); } });
  assert.ok(hits.length >= 2, `${hits}`);
  assert.ok(Math.abs(hits[0] - 105) < 2 && Math.abs(hits[1] - hits[0] - 76) < 2, `${hits}`);
});

test('gone from in the middle, what is left of it in both places counts, never more than all of it', () => {
  const at = { by: 'bloom', size: 'assault', base: usualAt(8) }, fresh = beginBoth(at, { seed: 3, sector: 8 }), all = settleBoth(structuredClone(fresh), null).broken;
  assert.ok(all > 0);
  const half = structuredClone(fresh);
  half.pods.ship.at = 'broken';
  assert.ok(settleBoth(half, null).broken < all);
  assert.equal(POD_WAY.seat + POD_TIME.falls, 17);
});
