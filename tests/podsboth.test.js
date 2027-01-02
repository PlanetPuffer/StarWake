// The Bloom's attack on your base fought on its ground and over it at once (src/sim/podsboth.js, with baseboth.js): one record, that crosses with you.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRESCENT_PLAN } from '../src/gen/crescentplan.js';
import { PODS_ALONE, STAYS, POD_WAY, bearerDraw, podOut, podsAlone, podsOf, seatsLeft, shipAlone, sideOf, soldiersOf, tellsOf } from '../src/sim/podsboth.js';
import { BELLS_MOST, POD_TIME } from '../src/sim/podtime.js';
import { settleBoth, beginBoth, createGroundAlone } from '../src/sim/baseboth.js';
import { BLOOM_EVERY, BOTH_EVERY, fliersOf } from '../src/sim/baseroster.js';
import { LOTS, WAYS, offWall } from '../src/gen/baseplan.js';
import { SEATS } from '../src/gen/warships/crescent.js';
import { POD_SIDES, SQUAD } from '../src/sim/baseattack.js';
import { bearerOf } from '../src/sim/bulwark.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, baseWith, crossed, usualAt } from './basefightkit.js';

const O = { by: 'bloom', kind: 'both', base: BASES.start, seed: 3 }; // (packs left alone take less of the tower by this seed than by most: it stands long enough for what is looked at)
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
const undecided = ({ pods, drops }) => (pods.fromDark - pods.dark) * pods.each + seatsLeft({ pods }) * pods.each + drops.reduce((n, d) => n + (d.at === 'gone' || d.at === 'seated' ? 0 : d.at === 'down' && d.squad ? Math.round((d.squad.reduce((m, v) => m + v.counts, 0) * pods.each) / SQUAD) : pods.each), 0);
/** What crossing alone must leave be, plain: every pod, where it is, on what clock and with what hulls, and the ship, but for its brood, which it begins as it has settled. */
const plain = ({ t, tower, broken, sent, waves, drops, pods: { dark, ship: { place, normal, seen, at, bears, packs, parts, horn, ...ship } } }) => ({ t, tower, broken, sent, waves, dark, ship, at, hurt: Object.fromEntries(Object.entries(parts).filter(([, hull]) => hull !== 1)), drops: drops.map(({ at: is, n, gone, lit, t: since, hull, spot, squad, pack, alone, went }) => ({
  is, n, gone, lit, since, hull, spot, soldiers: squad?.length ?? null, hulls: squad?.map((b) => b.hull) ?? null, far: pack && pack.far, places: pack && pack.places, halt: pack && pack.halt })) });
/** `a` is `b`, its numbers to within `off`. */
function near(a, b, off, where) {
  if (typeof a === 'number' && typeof b === 'number') return void assert.ok(Math.abs(a - b) <= off, `${where}: ${a}, not ${b}`);
  if (a === null || b === null || typeof a !== 'object') return void assert.equal(a, b, where);
  assert.deepEqual(Object.keys(a), Object.keys(b), where);
  for (const k of Object.keys(a)) near(a[k], b[k], off, `${where}.${k}`);
}

test('an assault is twelve pods in three waves, a siege eighteen in five, eight of them the ship\'s, the same whether you begin above or below', () => {
  assert.deepEqual(podsOf({ seed: 1, sector: 8, size: 'assault', base: {} }).waves.map((w) => w.length), [4, 4, 4]);
  assert.deepEqual(podsOf({ seed: 1, sector: 8, size: 'siege', base: {} }).waves.map((w) => w.length), [4, 4, 4, 3, 3]);
  for (const above of [false, true]) assert.equal(undecided(record(begun({ above }))), 72);
});

test('any four pods in a row come down on four sides, and the first five and the last of a siege on all five', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sides = Array.from({ length: 18 }, (_, n) => sideOf({ seed }, n));
    for (let i = 0; i + 4 <= 18; i++) assert.equal(new Set(sides.slice(i, i + 4)).size, 4);
    for (const i of [0, 13]) assert.equal(new Set(sides.slice(i, i + 5)).size, 5);
  }
});

test('over a satellite at IV a siege has a wave of five, on all five sides however many of the Crescent\'s pods were shot in their seats before', () => {
  let fives = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (let shot = 0; shot <= SEATS.length; shot++) {
      const both = beginBoth({ by: 'bloom', size: 'siege', base: { ...BASES.start, sat: { level: 4 } } }, { seed, sector: 8 }), { waves } = podsOf(both);
      let off = shot;
      for (let w = 1; w < waves.length; w++) {
        const gone = w === 1 || w === 2 ? Math.min(off, waves[w].length) : 0, sides = tellsOf(both, w, waves[w].length - gone, false);
        off -= gone;
        assert.equal(new Set(sides).size, sides.length, `seed ${seed}, ${shot} shot, wave ${w}: ${sides}`);
        fives += Number(sides.length === 5);
      }
    }
  }
  assert.equal(fives, 300 * (SEATS.length + 1));
});

test('in every other attack the sides come in the order they did', () => {
  const was = [[1, 'assault', 4, 'EXNYWXENYWXENYWEXNYWEX'], [2, 'siege', 0, 'ENXYWENXYWNEXYWENXYWNE'], [3, 'siege', 3, 'YNWEXNYWEXYNWEXNYWEXYN'], [7, 'assault', 0, 'WYXNEYWXNEYWXNEWYXNEWY']];
  const letter = (side) => 'ENWXY'[POD_SIDES.indexOf(side)];
  for (const [seed, size, level, sides] of was) {
    const o = { seed, size, base: level ? { sat: { level } } : {} };
    assert.equal(Array.from({ length: sides.length }, (_, n) => letter(sideOf(o, n))).join(''), sides, `${size} ${seed} over ${level}`);
  }
});

test('the record is plain, and crossing twenty times, whenever that is, leaves every pod and the ship as they would have been without', () => {
  const bare = { ...BASES.start, spots: {} };
  for (const [after, above] of [[1, false], [8, true], [15, false], [22, true], [25, false], [32, false], [70, true], [99, false], [101, true], [104, true], [107, false], [130, true]]) {
    let sim = begun({ above, base: bare });
    const alone = begun({ above, base: bare });
    fly(sim, after);
    fly(alone, after);
    const was = record(sim);
    assert.deepEqual(structuredClone(was), was);
    for (let i = 0; i < 20; i++) { sim = over(sim); fly(sim, 3 * DT); }
    fly(alone, 60 * DT);
    assert.equal(sim.baseFight.over ?? alone.baseFight.over, null, `still on after ${after}`);
    const now = record(sim), then = record(alone);
    assert.equal(undecided(now), undecided(then), `after ${after}: ${states(now)} | ${states(then)}`);
    for (const rec of [now, then]) for (const d of rec.drops) if (d.at === 'down' || (d.at === 'lands' && d.t >= POD_TIME.falls + POD_TIME.drills)) { d.at = 'down'; d.hull = 0; d.t = 0; if (d.pack) d.pack.far /= 120; } // (one that is opening is open, once you have crossed: its soldiers are named; and a pack waits for its last one as he climbs out)
    now.drops.forEach((d, i) => { const o = then.drops[i]; if (!d.spot || !o.spot) d.spot = o.spot = null; if (!d.squad || !o.squad) d.squad = o.squad = null; if (!d.pack || !o.pack || !d.squad) d.pack = o.pack = null; }); // (its place is drawn, and its soldiers named, as you are first there, or as the first of them is shot)
    near(plain(now), plain(then), 0.35, `after ${after}`);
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
  fly(down, POD_WAY.seat + POD_TIME.falls + POD_TIME.drills + POD_TIME.stands + 4);
  assert.ok(down.baseFight.packs.length >= falling, 'their soldiers are out');
  assert.equal(down.baseFight.landings.filter((k) => k.phase === 'seated').length, 0);
  fly(down, 30);
  assert.ok(down.baseFight.overhead.gone, 'and then the sky is clear');
});

test('its last pod gone it stays a minute, above as below, and goes; left with nothing it is no win to wait for', () => {
  const first = begun({ base: BASES.full, seed: 1 }); // (its first wave met by the base: a tower left to all three falls before; and by this seed the base holds till the ship is gone)
  fly(first, 80);
  const sim = over(first, { seed: 1 });
  fly(sim, 400, { until: (s) => !s.crescent });
  assert.equal(sim.crescent, null);
  const rec = record(sim);
  assert.equal(rec.pods.ship.at, 'gone');
  assert.ok(rec.pods.ship.idle >= STAYS && rec.pods.ship.idle < STAYS + 30);
  const down = over(sim, { seed: 1 });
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

/** The ground left alone with `n` whole packs just down on it, their record `both`; `on(s)`: so many seconds more, `told` what is said meanwhile. */
function packsAlone(n) {
  const both = beginBoth({ by: 'bloom', size: 'assault', base: BASES.full }, { seed: 1, sector: 8 }), told = [];
  Object.assign(both, { rigs: {}, tower: 2 }); // (nobody mends the tower, and there is enough of it)
  for (let i = 0; i < n; i++) Object.assign(podOut(both, 0, 'waits'), { at: 'down', n: 0, hull: 0 }); // (all of one number: the same luck for each)
  const ground = createGroundAlone(both, { emit: (e) => told.push(e), broken: [], withYou: () => [], lost() {} }, podsAlone(both));
  return { both, told, on(s) { for (let t = 0; t < s; t += DT) ground.step(DT); return 2 - both.tower; } };
}

test('packs left to the base take the more of the tower the more of them are down together', () => {
  const taken = (n) => {
    const { both, on } = packsAlone(n), took = on(PODS_ALONE.takes + 1);
    assert.ok(both.drops.every((d) => d.at === 'gone'));
    return took;
  };
  const one = taken(1), two = taken(2) / one;
  assert.ok(one > 0);
  assert.ok(Math.abs(two - 4) < 0.05, `two together, each twice what one takes: ${two}`);
});

test('over a satellite too each wave but one of a single pod with a bulwark brings one digger, the pods held back as well, and never out of the pod with the bulwark', () => {
  const sat = { level: 4 };
  for (const sector of [5, 6, 8, 12]) for (const size of ['assault', 'siege']) for (let seed = 1; seed <= 20; seed++) {
    const both = beginBoth({ by: 'bloom', size, base: { ...BASES.full, sat } }, { seed, sector }), { waves, bulwarks, diggers } = podsOf(both), { opened } = podsAlone(both);
    assert.equal(diggers > 0, sector >= 6);
    waves.forEach((lots, w) => {
      const pods = lots.map(() => podOut(both, w, 'waits'));
      for (const d of pods) { opened(d); d.at = 'down'; }
      const words = `wave ${w} of ${lots.length} in the ${size} at ${sector} from ${seed}`;
      assert.equal(pods.filter((d) => d.digs).length, Number(diggers > 0 && lots.length > (bulwarks ? 1 : 0)), words);
      assert.equal(pods.filter((d) => d.bears).length, Number(bulwarks > 0), words);
      assert.ok(pods.every((d) => !(d.digs && d.bears)), words);
      for (const d of pods) d.at = 'gone';
    });
    assert.ok(waves.length > { assault: 3, siege: 5 }[size], 'some are held back');
  }
});

test('a pack left to the base marches first, then takes its share bit by bit: whoever comes back in time finds the rest of the tower', () => {
  const { both, told, on } = packsAlone(4), { marches, takes } = PODS_ALONE;
  assert.equal(on(marches - 1), 0);
  assert.deepEqual(told, []);
  const half = on((takes - marches) / 2 + 1);
  assert.deepEqual(told.map(({ stopped }) => stopped), [false, false, false, false]);
  assert.ok(both.drops.every((d) => d.at === 'down' && d.squad.length === both.pods.each / 2), 'half of each pack is shot by then');
  const all = on(takes);
  assert.ok(half > 0.6 * all && half < 0.95 * all, `the more of it while there are more of them: ${half} of ${all}`);
  assert.ok(both.drops.every((d) => d.at === 'gone'));
});

test('packs count by how many are down now, not by how many were', () => {
  const alone = packsAlone(1), looked = packsAlone(4);
  looked.on(PODS_ALONE.marches - 1);
  for (const d of looked.both.drops.slice(1)) d.at = 'gone';
  const now = looked.on(PODS_ALONE.takes);
  assert.ok(Math.abs(now / alone.on(PODS_ALONE.takes + 1) - 1) < 0.05, `${now}`);
});

test('packs that get in break things of the base', () => {
  let broke = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const both = beginBoth({ by: 'bloom', size: 'assault', base: BASES.tenth }, { seed, sector: 8 }), broken = [];
    for (let i = 0; i < 4; i++) Object.assign(podOut(both, 0, 'waits'), { at: 'down', hull: 0 });
    const ground = createGroundAlone(both, { emit() {}, broken, withYou: () => [], lost() {} }, podsAlone(both));
    for (let t = 0; t < PODS_ALONE.takes + 1; t += DT) ground.step(DT);
    broke += broken.length;
  }
  assert.ok(broke >= 10, `${broke} by ten waves`);
});

test('a pack that is at the tower as you leave has no way to go, and takes no more in all than one that marched; a hurt one is shot sooner', () => {
  const taken = (change) => { const { both, on } = packsAlone(1); change(both.drops[0], both.pods.each); return { both, on, all: on(PODS_ALONE.takes + 1) }; };
  const soldiers = (n, stands) => Array.from({ length: n }, (_, i) => ({ i, hull: 1, at: null, stands, counts: 0.5 }));
  const marched = taken(() => {}).all, stood = taken((d, each) => { d.squad = soldiers(each, 5); d.stands = 5; }).all;
  assert.ok(Math.abs(stood / marched - 1) < 0.05, `${stood} beside ${marched}`);
  const there = packsAlone(1);
  Object.assign(there.both.drops[0], { squad: soldiers(there.both.pods.each, 5), stands: 5 });
  assert.ok(there.on(3) > 0, 'it goes on at once');
  there.on(PODS_ALONE.takes - PODS_ALONE.marches);
  assert.equal(there.both.drops[0].at, 'gone');
  const { both, on } = packsAlone(1);
  both.drops[0].squad = soldiers(2, null);
  on(PODS_ALONE.marches + ((PODS_ALONE.takes - PODS_ALONE.marches) * 2) / both.pods.each + 1);
  assert.equal(both.drops[0].at, 'gone');
});

test('a pack that got in while you were above is met below by the soldiers it has left, each whole and at a place of his own', () => {
  let sim = begun({ above: true, base: { ...BASES.full, spots: {} } });
  const got = (s) => record(s).drops.find((d) => d.at === 'down' && d.there && d.squad.length < 5);
  fly(sim, 200, { until: (s) => got(s) !== undefined });
  const d = got(sim);
  assert.ok(d);
  sim = over(sim);
  fly(sim, DT);
  const left = sim.baseFight.packs.find((p) => p.n === d.n).bells.filter((b) => b.ship.alive);
  assert.equal(left.length, d.squad.length);
  assert.ok(left.every((b) => b.ship.dmg.hull === b.ship.dmg.hullMax));
  assert.ok(left.every((b, i) => left.every((o, j) => i === j || b.ship.flight.position.distanceTo(o.ship.flight.position) > 3)));
});

test('below, its flyers come no oftener a wave than on the ground alone: the pilot has time for the soldiers', () => {
  assert.equal(fliersOf('bloom', 8).every, BLOOM_EVERY);
  assert.equal(fliersOf('bloom', 8, true).every, BOTH_EVERY);
  assert.equal(fliersOf('compact', 8, true).every, null);
  const came = (kind) => {
    const sim = begun({ kind, size: 'siege', base: BASES.full }), seen = new Set();
    fly(sim, 180, { each: (s) => { for (const e of s.baseFight.fliers) seen.add(e.id); } });
    return seen.size;
  };
  assert.ok(came('both') <= came('ground'), `${came('both')} beside ${came('ground')}`);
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

test('below, its beam comes on to your satellite, one in two at the most', () => {
  const sim = begun({ base: { ...BASES.full, sat: { level: 2 } } }), hits = [];
  fly(sim, 320, { each: (s, events) => { for (const e of events) if (e.type === 'yourSat' && (e.what === 'struck' || e.what === 'broken')) hits.push(s.time); } });
  assert.ok(hits.length >= 2, `${hits}`);
  assert.ok(Math.abs(hits[0] - 105) < 2 && hits.slice(1).every((t, n) => t - hits[n] > 74), `${hits}`);
});

test('below too, one horn takes half of what two take off your satellite', () => {
  const horn = CRESCENT_PLAN.parts.find(({ kind }) => kind === 'peak').name, takes = (parts) => {
    const sim = crossed(begun({ above: true, base: { ...BASES.full, sat: { level: 2 } } }), O, (rec) => { rec.pods.ship.parts = parts; });
    const stands = () => sim.baseFight.sat.kept.hull + sim.baseFight.sat.kept.shield;
    let was = stands(), took = null;
    fly(sim, 320, { each: (s, events) => { if (took === null && events.some((e) => e.type === 'yourSat' && e.sears)) took = was - stands(); was = stands(); }, until: () => took !== null });
    return took;
  };
  const two = takes({}), one = takes({ [horn]: 0 });
  assert.ok(two > 0 && Math.abs(one - two / 2) < 1e-6, `${one} beside ${two}`);
});

test('left to its clock it goes for your satellite by the rule it has above: only as it owes pods or has none left, and never twice running', () => {
  const both = beginBoth({ by: 'bloom', size: 'assault', base: BASES.full }, { seed: 3, sector: 8 }), { ship } = both.pods;
  ship.at = 'here';
  const next = (owes, left) => { ship.beam.next = 0; return shipAlone(both, DT, false, owes, left); };
  assert.equal(next(true, SEATS.length), false, 'the first of its pods is not away yet');
  assert.equal(next(false, 4), false, 'the breath between two waves would cost it nothing');
  assert.equal(next(true, 4), true, 'and it has not lost its turn at it');
  assert.equal(next(true, 4), false, 'the next is at a ship');
  assert.equal(next(false, 0), true, 'with none left it has nothing to lose');
});

test('gone from in the middle, what is left of it in both places counts, never more than all of it', () => {
  const at = { by: 'bloom', size: 'assault', base: usualAt(8) }, fresh = beginBoth(at, { seed: 3, sector: 8 }), all = settleBoth(structuredClone(fresh), null).broken;
  assert.ok(all > 0);
  const half = structuredClone(fresh);
  half.pods.ship.at = 'broken';
  assert.ok(settleBoth(half, null).broken < all);
});

test('a pod off the ship comes back below on the line it came down, not from the ground', () => {
  let sim = begun();
  fly(sim, 140, { until: (s) => s.baseFight.landings.some((k) => k.seat !== undefined && k.phase === 'far' && k.t > 4) });
  const k = sim.baseFight.landings.find((l) => l.seat !== undefined && l.phase === 'far' && l.t > 4), at = k.ship.flight.position.clone();
  sim = over(over(sim));
  fly(sim, DT);
  const now = sim.baseFight.landings.find((l) => l.n === k.n);
  assert.ok(now.start.length() > 3000, `${now.start.toArray()}`);
  assert.ok(now.ship.flight.position.distanceTo(at) < 60, `${now.ship.flight.position.distanceTo(at)}`);
  assert.equal(now.ship.nears, true, 'marked at the edge of the screen as before');
});

test('and above on the line it left its seat by, wherever it was let go', () => {
  for (const above of [true, false]) {
    let sim = begun({ above });
    const seat = (s) => s.baseFight.landings.find((k) => k.drop && !k.drop.dark && k.drop.at === 'here' && k.phase === (above ? 'crosses' : 'far'));
    fly(sim, 140, { until: (s) => seat(s)?.t > (above ? 4 : 0.2) });
    const k = seat(sim), { n } = k.drop, was = above && k.ship.flight.position.clone();
    sim = above ? over(over(sim)) : over(sim);
    fly(sim, DT);
    const now = sim.baseFight.landings.find((l) => l.drop?.n === n), hub = sim.crescent.flight.position;
    assert.equal(now.seat, k.seat, 'still one off a seat, and drawn as it turns over from there');
    if (above) assert.ok(now.ship.flight.position.distanceTo(was) < 25, `${now.ship.flight.position.distanceTo(was)}`);
    else assert.ok(now.start.distanceTo(hub) > 50 && now.push.length() > 0.9, `${now.start.distanceTo(hub)}`);
  }
});

test('a pod lit as the ship breaks burns with it, wherever you are then', () => {
  let sim = begun({ above: true });
  fly(sim, 140, { until: (s) => s.baseFight.landings.some((k) => k.phase === 'lights') });
  sim.crescent.alive = false;
  sim.crescent.dying = 0;
  sim = over(sim);
  fly(sim, DT);
  assert.equal(sim.baseFight.landings.filter((k) => k.seat !== undefined && k.phase !== 'far').length, 0);
  assert.ok(record(sim).drops.every((d) => d.hull > 0 || d.at === 'gone' || d.at === 'down'));
});

test('it is won in the same case above and below: no pod, no soldier, and the ship broken or gone', () => {
  for (const above of [true, false]) {
    const first = record(begun({ above: true }));
    first.t = 130;
    first.legs = 1;
    first.pods.dark = first.pods.fromDark;
    first.sent = 4;
    first.waves = { wave: 2, lot: 4, began: -12, clock: 20, out: 12 };
    Object.assign(first.pods.ship, { at: 'here', seats: SEATS.map(() => 0), idle: 20 });
    const won = (ship) => {
      const sim = crossed(begun({ above: !above }), O, (rec) => Object.assign(rec, structuredClone(first), { pods: { ...structuredClone(first.pods), ship: { ...structuredClone(first.pods.ship), ...ship } } }));
      let t = 0;
      while (sim.baseFight.over === null && t < 100) { fly(sim, 1); for (const e of sim.enemies) if (e !== sim.crescent && !e.mount) e.alive = false; t++; }
      return t;
    };
    assert.ok(won({ at: 'broken', went: 100, hull: 0 }) < 5, 'the ship broken');
    const stays = won({});
    assert.ok(stays > 30 && stays < 60, `it is there to be fought till it goes: ${stays}`);
  }
});

test('what it has woken and what it has borne fight on once it is broken, and come after you', () => {
  const sim = begun({ above: true });
  fly(sim, 80);
  const [e] = sim.spawnGroup('skimmer', sim.crescent.flight.position.clone(), 1, undefined, undefined, { side: 'bloom' });
  assert.ok(e);
  sim.crescent.raiders.push(e);
  sim.crescent.alive = false;
  sim.crescent.dying = 0;
  const { raiders } = record(sim), { fliers } = sim.baseFight, borne = sim.crescent.pack.born.filter(({ ship }) => ship.alive).length;
  assert.ok(borne > 0);
  assert.equal(raiders.length, fliers.filter((o) => o.alive).length + 1 + borne);
});

test('broken long ago, it has fallen long ago', () => {
  const sim = begun({ above: true, base: BASES.full });
  fly(sim, 80);
  sim.crescent.alive = false;
  sim.crescent.dying = 0;
  fly(sim, 50);
  assert.ok(Math.abs(record(sim).pods.ship.went - 80) < 0.1);
  const down = over(sim);
  fly(down, DT);
  assert.ok(down.baseFight.overhead.gone);
});

test('its beam does not strike your satellite as you cross: not in a moment, nor while it is too hurt to fire', () => {
  let sim = begun({ above: true, base: { ...BASES.full, sat: { level: 2 } } });
  fly(sim, 80);
  sim.crescent.beam.next = -7;
  sim.crescent.laden.yours = 0.6 * sim.crescent.dmg.hullMax;
  sim = over(sim);
  let hit = null;
  fly(sim, 6, { each: (s, events) => { if (hit === null && events.some((e) => e.type === 'yourSat' && e.what === 'struck')) hit = s.time; } });
  assert.equal(hit, null);
});

test('no pods are told of for a wave of a ship that has let the last of its pods go while you are above', () => {
  const sim = begun({ size: 'siege', above: true, base: BASES.full, seed: 2 }), said = [];
  fly(sim, 200, { each: (s, events) => { // (hurt before its second share is due, so that they all go at once)
    const f = s.baseFight, c = f.cruiser;
    for (const k of f.landings) if (k.phase === 'crosses' && k.t > 3) { k.ship.alive = false; f.fell(k.ship); } // (none lands: it goes on, and there is room for the next)
    for (const e of f.fliers) e.alive = false;
    if (c?.alive && s.time > 95) c.laden.yours = 0.6 * c.dmg.hullMax;
    for (const e of events) if (e.type === 'waveNext') said.push([e.n, f.landings.filter((k) => ['seated', 'lights'].includes(k.phase) && k.ship.alive).length, Boolean(c)]);
  } });
  assert.ok(sim.time > 199 && said.length > 0, JSON.stringify(said));
  assert.ok(said.every(([n, seats, here]) => !here || ![2, 3].includes(n) || seats > 0), JSON.stringify(said));
});

test('more pods are told of only where some are to come: none for the waves of a ship that is broken, below or above, and below no more sides than it has pods left', () => {
  const heard = (above, ship) => {
    const sim = crossed(begun({ size: 'siege', above: !above, base: BASES.full }), { ...O, size: 'siege', base: BASES.full }, ship), said = [];
    fly(sim, 260, { each: (s, events) => { const { tower } = s.baseFight.stands ?? {}; if (tower) tower.dmg.hull = tower.dmg.hullMax; for (const e of events) if (e.type === 'waveNext') said.push([e.n, e.from?.length ?? null]); } });
    return said;
  };
  const broken = (both) => Object.assign(both.pods.ship, { at: 'broken', went: 0, hull: 0 }), three = (both) => { both.pods.ship.seats = SEATS.map((_, i) => Number(i < 3)); };
  assert.deepEqual(heard(false, broken), [[4, 3]]);
  assert.deepEqual(heard(true, broken), [[4, null]]);
  assert.deepEqual(heard(false, three)[0], [2, 3]);
});

test('a pod off the ship takes as long to the planet\'s air below as above', () => {
  const above = [], below = [];
  for (let seed = 1; seed <= 10; seed++) {
    for (const up of [true, false]) {
      const sim = begun({ above: up, seed, base: usualAt(8) }), from = new Map(), took = up ? above : below;
      const out = up ? 'crosses' : 'far', there = up ? 'past' : 'falls';
      fly(sim, 260, { each: (s) => {
        for (const e of s.baseFight.fliers ?? []) e.alive = false;
        for (const o of s.baseFight.ships?.ships ?? []) o.stun = 1e9;
        for (const k of s.baseFight.landings) {
          if (k.seat === undefined) continue;
          if (k.phase === out && !from.has(k)) from.set(k, s.time);
          if (k.phase === there && from.get(k) !== null && from.has(k)) { took.push(s.time - from.get(k)); from.set(k, null); }
        }
      }, until: (s) => Boolean(s.baseFight.over) });
    }
  }
  const mean = (list) => list.reduce((n, t) => n + t, 0) / list.length;
  assert.ok(above.length > 20 && below.length > 20, `${above.length} above, ${below.length} below`);
  assert.ok(Math.abs(mean(below) / mean(above) - 1) < 0.15, `${mean(above).toFixed(1)} s above, ${mean(below).toFixed(1)} s below`);
});

test('its pods gone before you crossed, it still fires on your satellite when you come up again', () => {
  for (const left of [5, 0]) {
    const o = { ...O, base: { ...usualAt(8), sat: { level: 4 } } };
    let sim = baseSim({ ...o, above: true });
    fly(sim, 120, { until: (s) => Boolean(s.crescent) });
    fly(sim, 4);
    sim = crossed(sim, o);
    fly(sim, 1);
    sim = crossed(sim, o, (both) => { both.pods.ship.seats = SEATS.map((_, n) => (n < left ? 1 : 0)); both.pods.ship.beam = { next: 0, onSat: true }; });
    let its = null;
    fly(sim, 320, { each: (s) => {
      const f = s.baseFight, c = f.cruiser;
      for (const e of f.fliers ?? []) e.alive = false;
      for (const o of f.ships?.ships ?? []) o.stun = 1e9;
      if (c?.beam.sat) its = c.laden.left;
    }, until: () => its !== null });
    assert.ok(its !== null && its <= left, `${left} left: ${its}`);
  }
});

/** An attack of `size` from `seed` flown till all its waves are out, crossed at each of `at` s, its ship so hurt as you cross from `hurt` s on that it hurries; none of its pods lives to fight. What the Radar said below, `[wave, sides]`, and its record. */
function rushedThrough({ seed, size, sat, above, at, hurt }) {
  const o = { seed, size, above, base: { ...BASES.start, lots: { [LOTS[0].id]: { id: 'radar', level: 3 } }, ...(sat && { sat: { level: sat } }) } }, ends = 20 + (podsOf({ ...o, sector: 8 }).waves.length - 1) * (size === 'siege' ? 80 : 96), told = [];
  let sim = begun(o), t = 0;
  const each = (s, events) => {
    const f = s.baseFight;
    if (!f.inSpace) for (const k of f.landings) if (['falls', 'drills', 'stands'].includes(k.phase) && k.ship.alive) { k.ship.alive = false; f.fell(k.ship); }
    for (const e of f.fliers) e.alive = false;
    for (const e of events) if (e.type === 'waveNext' && e.from) told.push([e.n - 1, e.from]);
  };
  for (const next of [...at.filter((s) => s < ends), ends]) {
    fly(sim, next - t, { each, until: (s) => Boolean(s.baseFight.over) });
    if (sim.baseFight.over) break;
    if ((t = next) < ends) sim = crossed(sim, { ...O, ...o }, (rec) => {
      rec.tower = sim.baseFight.inSpace ? 1 : 1e6; // (what stands below unseen is not to end it)
      for (const d of rec.drops) if (d.at === 'down') d.at = 'gone';
      if (t >= hurt && rec.pods.ship.at === 'here') rec.pods.ship.yours = 0.95;
    });
  }
  const rec = record(sim), { waves } = podsOf(rec);
  assert.ok(sim.baseFight.over !== 'fell' && rec.sent === waves.flat().length, `seed ${seed}: ${sim.baseFight.over} with ${rec.sent} sent`); // (all out, and won if none is left)
  return { told, rec, waves };
}
test('where the Radar says a wave comes down is where it does, however its ship is hurried and you cross, with one or two pods held back for last', () => {
  let heard = 0, hurried = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const size = seed % 4 ? 'assault' : 'siege', sat = [4, 0, 1][seed % 3], first = 62 + 2 * seed, at = [first, first + 26 + (seed % 5) * 6, first + 90, first + 125];
    const { told, rec, waves } = rushedThrough({ seed, size, sat, above: seed % 2 === 1, at, hurt: first }), all = waves.flat().length, why = `seed ${seed} ${size} ${sat}: told ${JSON.stringify(told)}, ${rec.drops.map((d) => `${d.w}:${d.n}${sideOf(rec, d.n)}`).join(' ')}`;
    for (const [w, sides] of told) {
      const its = rec.drops.filter((d) => d.w === w).map((d) => (d.spot ? WAYS[d.spot.w].from : sideOf(rec, d.n)));
      assert.deepEqual(its.toSorted(), sides.toSorted(), `wave ${w}, ${why}`);
      heard++;
    }
    assert.equal(new Set(rec.drops.map((d) => d.n)).size, rec.drops.length, why);
    assert.ok(rec.sent === rec.drops.length && rec.sent <= all, why);
    const last = waves.length - 1;
    if (sat) assert.deepEqual(rec.drops.slice(-waves[last].length).map((d) => d.w), waves[last].map(() => last), why);
    hurried += Number(rec.drops.some((d) => !waves[d.w]));
  }
  assert.ok(heard >= 20 && hurried >= 10, `${heard} waves told of, ${hurried} fights with a pod before its time`);
});

// ---------- its bulwarks ----------

test('a bulwark crosses with its pack: its hull, its racks and where it was; it counts as the four soldiers it came for, wherever you are', () => {
  const sim = begun({ seed: 5 }), shieldsIn = (s) => s.baseFight.packs.flatMap((p) => p.bells).filter((b) => b.bulwark && b.ship.alive);
  assert.ok(fly(sim, 60, { until: () => shieldsIn(sim).some((b) => b.climbs === 0 && b.pack.all) }));
  const b = shieldsIn(sim)[0], { pack } = b, at = b.ship.flight.position.clone();
  b.ship.dmg.hull = 0.6 * b.ship.dmg.hullMax;
  b.full = 0.25;
  b.wait = 6;
  const d = record(sim).drops.find((o) => o.squad?.some((v) => v.bulwark)), v = d.squad.find((o) => o.bulwark);
  const units = (squad) => squad.reduce((n, o) => n + o.counts, 0);
  assert.ok(Math.abs(units(d.squad) / v.counts - (4 + pack.bells.filter((o) => !o.bulwark && o.ship.alive).length) / 4) < 1e-9);
  const again = over(over(sim, { seed: 5 }), { seed: 5 });
  fly(again, 2 * DT);
  const [c] = shieldsIn(again);
  assert.ok(Math.abs(c.ship.dmg.hull / c.ship.dmg.hullMax - 0.6) < 0.02 && Math.abs(c.full - 0.25) < 0.01, `${c.ship.dmg.hull / c.ship.dmg.hullMax}, ${c.full}`);
  assert.ok(Math.abs(c.wait - 6) < 0.1, `its next volley in ${c.wait}, not 6`);
  assert.ok(Math.hypot(c.ship.flight.position.x - at.x, c.ship.flight.position.z - at.z) < 2, `${Math.hypot(c.ship.flight.position.x - at.x, c.ship.flight.position.z - at.z)} from where it was`);
});

test('a pack left to the base has its bulwark by the same draw as below, two at most', () => {
  let others = 0;
  for (const seed of [5, 8, 11]) {
    const sim = begun({ seed });
    fly(sim, 60, { until: () => record(sim).drops.filter((d) => d.w === 0 && d.bears !== undefined).length === 4 });
    const below = record(sim), alone = { ...below, drops: [] }, ways = podsAlone(alone), { waves } = podsOf(alone);
    const open = (w, i) => { const d = { w, i, at: 'down' }; ways.opened(d); d.squad = ways.squad(d); alone.drops.push(d); return d; };
    const first = below.drops.filter((d) => d.w === 0 && d.bears !== undefined), next = (w) => open(w, bearerOf(bearerDraw(alone, w), waves[w].length));
    assert.equal(first.length, 4);
    for (const d of first) assert.equal(open(d.w, d.i).bears, d.bears, `seed ${seed}, pod ${d.i}`);
    others += first.filter((d) => d.bears && d.i !== 0).length;
    assert.equal(next(1).bears, 4, 'one of each wave');
    assert.equal(next(2).bears, 0, 'two are out');
    const gone = alone.drops.find((d) => d.bears);
    gone.squad = gone.squad.filter((v) => !v.bulwark);
    assert.equal(next(2).bears, 4, 'one of the two is shot');
  }
  assert.ok(others > 0, 'a bearer that is not the first of its wave');
});

test('a pack left to the base shot down to its bulwark leaves that with less hull, and never more than it had', () => {
  const ways = podsAlone(beginBoth({ by: 'bloom', size: 'assault', base: BASES.small }, { seed: 3, sector: 8 }));
  const d = { bears: 4, squad: null };
  d.squad = ways.squad(d);
  const soldiers = d.squad.length - 1, bulwark = () => d.squad[0];
  ways.shot(d, soldiers);
  assert.deepEqual([d.squad.length, bulwark().hull], [1, 1]);
  ways.shot(d, 2);
  assert.equal(bulwark().hull, 0.5);
  bulwark().hull = 0.2;
  ways.shot(d, 1);
  assert.equal(bulwark().hull, 0.2);
});

test('a pack with a bulwark left to the base wears the tower as one without does, soldier for soldier', () => {
  const ways = podsAlone({ ...beginBoth({ by: 'bloom', size: 'assault', base: BASES.small }, { seed: 3, sector: 8 }) });
  const left = (bears) => { const d = { bears, squad: null }; d.squad = ways.squad(d); return [0, 1, 2, 3, 4, 5].map(() => { const n = d.squad.reduce((m, v) => m + v.counts, 0); ways.shot(d, 1); return n; }).concat(d.squad.length); };
  left(4).forEach((n, i) => assert.ok(Math.abs(n - left(0)[i]) < 1e-9, `${left(4)} with one, ${left(0)} without`));
});

test('worn down by the base while you were above, a bulwark comes back worth no more, however often you cross', () => {
  const sim = begun({ seed: 5 }), of = (s) => s.baseFight.packs.flatMap((p) => p.bells).find((b) => b.bulwark && b.ship.alive);
  assert.ok(fly(sim, 60, { until: () => of(sim)?.climbs === 0 }));
  const b = of(sim);
  b.counts = 1;
  b.ship.dmg.hull = b.ship.dmg.hullMax / 3;
  const down = over(over(sim, { seed: 5 }), { seed: 5 });
  fly(down, DT);
  assert.equal(of(down).counts, 1);
});

test('a gun its bulwark has given up is still given up when you have crossed and back', () => {
  const o = { seed: 5, sector: 8, base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }, { free: false }) };
  const sim = begun(o), of = (s) => s.baseFight.packs.flatMap((p) => p.bells).find((b) => b.bulwark && b.ship.alive);
  const named = (s, ship) => s.baseFight.guns.guns.find((g) => g.ship === ship)?.at;
  assert.ok(fly(sim, 90, { until: () => Boolean(of(sim)?.gun && of(sim).pack.all) }), 'it goes for a gun');
  const b = of(sim), at = named(sim, b.gun);
  b.passed.add(b.gun);
  b.gun = null;
  const again = over(over(sim, o), o), went = new Set();
  fly(again, 5, { each: () => { if (of(again)?.gun) went.add(named(again, of(again).gun)); } });
  assert.ok(of(again) && !went.has(at), `it goes for ${[...went]}, and had given up ${at}`);
});
