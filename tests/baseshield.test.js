// The shield vehicle in the attacks on your base (the ground war's design, rows 7b and 8): when it comes, its place in a dropship of each navy, how the siege gun or flak tank it covers keeps behind it, and what your guns
// and you do about its wall of light. The wall itself: walloflight.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { LANDINGS, WAYS } from '../src/gen/baseplan.js';
import { DROPSHIPS, placesIn } from '../src/gen/shipkit/dropships.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DRIVEN, createMoves, restState } from '../src/gen/shipkit/motion.js';
import { drops, shieldsAmong, wavesOf } from '../src/sim/baseattack.js';
import { BASE_FIRE, SPOTTED_FIRE, foeOf } from '../src/sim/baseguns.js';
import { SMALLER, landingOf } from '../src/sim/smallforce.js';
import { stalkersAmong } from '../src/sim/stalkers.js';
import { meets } from '../src/sim/stops.js';
import { VEHICLES, squadOf } from '../src/sim/vehicles.js';
import { PILOTS, baseSim, baseWith } from './basefightkit.js';
import { DT, controls } from './simkit.js';
import { overlap, plotOf } from './vehiclekit.js';

const run = (sim, seconds, each = () => {}) => { const events = []; for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); if (each() === true) break; } return events; };
const COVERED = ['siegegun', 'flaktank'];
/** A quiet fight and its load that comes behind a wall of light with a `kind`: `{ sim, pair, others }`, the rest of what is loaded with it. */
function brings(kind, more) {
  for (let seed = 1; seed < 40; seed++) {
    const sim = baseSim({ quiet: true, base: baseWith({}, { free: false }), sector: 8, size: 'siege', ...more, seed }), loads = Array.from({ length: 9 }, () => sim.baseFight.driven.load()), pair = loads.find((l) => l.all[0].kind === 'shield');
    if (pair?.all[1].kind === kind) return { sim, pair, others: loads.filter((l) => l !== pair) };
  }
  throw new Error(`no shield vehicle with a ${kind} among its loads`);
}
/** A fight where nothing comes but what is set down by hand at `from`: the shield vehicle and the two of `kind` it covers, `{ sim, all, shield, gun, mate }`, `all` with the two that land beside them. */
function field({ from = 'east', kind = 'siegegun', w, ...more } = {}) {
  const { sim, pair } = brings(kind, more), all = sim.baseFight.driven.setDown(from, LANDINGS.find(({ id }) => id === from), pair, null, w), [shield, gun, mate] = all;
  sim.player.flight.position.set(0, 800, 0);
  return { sim, all, shield, gun, mate };
}
/** Whether `v` of those three has come as near as it comes. */
const placed = (v) => (v.lead ? placed(v.lead) && v.ship.flight.position.distanceTo(v.lead.ship.flight.position) < 40 * SMALLER : v.next > v.lane.hold || v.queues);
const whole = (sim) => { for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; };

test('two of a siege\'s loads come behind a wall of light, none of a raid\'s or an assault\'s, never in the first wave nor where a stalker comes', () => {
  const many = (size, s, seed) => { const stalkers = stalkersAmong(createRng(seed).fork('stalkers'), s, drops(s, size)), out = shieldsAmong(createRng(seed), size, stalkers, wavesOf(s, size)); for (const n of out) assert.ok(!stalkers.has(n) && n >= wavesOf(s, size)[0].length && n < drops(s, size)); return out.size; };
  for (let seed = 1; seed < 60; seed++) {
    for (const s of [5, 8, 10, 12, 20]) assert.deepEqual([many('raid', s, seed), many('assault', s, seed), many('siege', s, seed)], [0, 0, 2], `sector ${s}, seed ${seed}`);
  }
});

test('it takes the room of its squad\'s tanks, and comes with four of that squad\'s siege gun or flak tank, in all worth what one is', () => {
  const seen = new Set();
  for (let seed = 1; seed < 12; seed++) {
    const { driven } = baseSim({ quiet: true, seed, sector: 12, size: 'siege' }).baseFight, pairs = Array.from({ length: drops(12, 'siege') }, () => driven.load()).filter((l) => l.all[0].kind === 'shield');
    assert.equal(pairs.length, 2);
    for (const { n, all } of pairs) { assert.deepEqual(all.map((o) => o.kind), landingOf(['shield', squadOf(n)[2]])); seen.add(all[1].kind); }
  }
  assert.deepEqual([...seen].sort(), [...COVERED].sort());
  const { all, shield, gun, mate } = field();
  assert.deepEqual(all.map((v) => v.counts), [2, 0.25, 0.25, 0.25, 0.25]);
  assert.deepEqual([shield.covers, all.slice(1).map((v) => v.lead)], [[gun, mate], [shield, shield, null, null]], 'two of them behind it');
});

/** How far what is drawn of vehicle `id` reaches, folded for the ride. */
function bounds(id) {
  const k = createKit(), p = new Vector3(), low = new Vector3(Infinity, Infinity, Infinity), high = low.clone().negate();
  ATTACKERS[id].draw(k);
  const moves = createMoves(k.parts), { position, part } = k.finish({ shade: false }).attributes;
  moves.set({ ...restState(), ...DRIVEN(), tuck: 1 });
  for (let i = 0; i < position.count; i++) { moves.carry(p.fromBufferAttribute(position, i), part.getX(i)); low.min(p); high.max(p); }
  return { low, high };
}
for (const side of ['hegemony', 'compact']) for (const kind of COVERED) test(`${side}: it rides in a hold with a ${kind}, neither through the other, the hold's sides or its roof`, () => {
  const { hold } = DROPSHIPS[side], [a, b] = placesIn(side, 2).map(([x, , z], i) => { const { low, high } = bounds(`${side} ${i ? kind : 'shield'}`); return { x: [x + low.x, x + high.x], z: [z + low.z, z + high.z], high: high.y }; });
  for (const { x, high } of [a, b]) assert.ok(x[0] > -hold.wide / 2 + 0.8 && x[1] < hold.wide / 2 - 0.8 && high < hold.high, `${x}, ${high} high in ${hold.wide} by ${hold.high}`);
  assert.ok(b.x[0] - a.x[1] > 1.5 || b.z[0] - a.z[1] > 1.5, `${JSON.stringify([a, b])}`);
});

test('what it covers keeps behind it all the way up, on every way in, and fires from there: its wall stands before that as it does, and it waits meanwhile; with your wall down both stay', () => {
  for (const [w, way] of WAYS.entries()) for (const kind of COVERED) {
    const { sim, all, shield, gun, mate } = field({ from: way.from, kind, w, base: baseWith({ o1: 'fieldgun', o2: 'fieldgun', o3: 'fieldgun', o4: 'fieldgun', o5: 'fieldgun', o6: 'fieldgun' }) }), name = `${way.from} ${way.section}, ${kind}`, { sheet } = shield.wall, q = shield.ship.flight.position, began = q.clone(), ahead = new Vector3();
    const seen = [gun, mate].map((v) => ({ v, p: v.ship.flight.position, near: Infinity, far: 0, stood: 0, stands: 0, was: false }));
    let t = 0, moved = 0;
    run(sim, 170, () => {
      whole(sim);
      for (const v of all) v.ship.dmg.hull = v.ship.dmg.hullMax;
      if ([gun, mate].every((v) => !v.stands)) began.copy(q);
      moved = Math.max(moved, q.distanceTo(began));
      t += DT;
      for (const o of seen) {
        if (o.v.stands && !o.was) o.stands++;
        o.was = o.v.stands;
        if (t > 30) { o.near = Math.min(o.near, o.p.distanceTo(q)); o.far = Math.max(o.far, o.p.distanceTo(q)); }
        if (t > 25 && o.v.stands && shield.wall.up) { // a shot from far ahead of the wall, as it faces
          o.stood++;
          ahead.set(sheet.x + 200 * sheet.nx, sheet.y + 8, sheet.z + 200 * sheet.nz);
          assert.ok(meets(shield.wall, ahead, o.p) !== null, `${name}: bare as it fires, ${t.toFixed(0)} s`);
        }
      }
    });
    assert.ok(placed(shield), `${name}: at its place`);
    for (const { v, p, near, far, stood, stands } of seen) {
      const { shots } = v.ship.ai;
      assert.ok(near > 24 * SMALLER && far < 60 * SMALLER, `${name}: ${near.toFixed(0)} to ${far.toFixed(0)} behind it`);
      assert.ok(placed(v), `${name}: at its place`);
      assert.ok(shield.lane.left[shield.lane.hold] - shield.lane.left[shield.lane.breach] + p.distanceTo(q) < VEHICLES[kind].reach);
      if (kind === 'siegegun') assert.ok(stood > 0 && shots > 12 && stands <= shots + 1 && moved < 0.2, `${name}: ${shots} shots, it stood to fire ${stands} times, and ${moved.toFixed(1)} on meanwhile`);
    }
    sim.standing.find((s) => s.stand.at === `wall${way.section}`).alive = false;
    const were = [shield, gun, mate].map((v) => v.ship.flight.position.clone());
    run(sim, 10, () => whole(sim));
    assert.ok([shield, gun, mate].every((v, i) => v.ship.flight.position.distanceTo(were[i]) < 1), `${name}: stayed`);
  }
});

test('with its shield vehicle lost, on the way or at its place, it goes on by itself to where the lane ends for it', () => {
  for (const kind of COVERED) for (const after of [20, 120]) {
    const { sim, shield, gun, mate } = field({ kind });
    run(sim, after, () => whole(sim));
    assert.equal(placed(shield), after === 120);
    shield.ship.alive = false;
    run(sim, 200, () => whole(sim));
    for (const v of [gun, mate]) {
      assert.equal(v.lead, null);
      assert.ok(v.next > v.lane.hold || v.queues, `${kind}, lost after ${after} s: ${v.next} of ${v.lane.hold}`);
    }
  }
});

test('behind one who has the place it stops as near as it comes, and goes on once that is gone, its gun after it', () => {
  const { sim, pair, others } = brings('siegegun'), { driven } = sim.baseFight, w = 7, way = WAYS[w], on = LANDINGS.find(({ id }) => id === way.from), one = others.flatMap((l) => l.all).find((v) => v.kind === 'flaktank');
  const go = (seconds) => run(sim, seconds, () => { sim.player.flight.position.set(0, 800, 0); whole(sim); }), first = [];
  for (let k = 0; k < 3; k++) { first.push(...driven.setDown(way.from, on, { n: 20 + k, all: [one] }, null, w)); go(48); }
  const three = driven.setDown(way.from, on, pair, null, w).slice(0, 3);
  go(110);
  for (const v of three) assert.ok(placed(v) && v.next <= v.lane.hold, `the ${v.kind} waits behind them: ${v.next} of ${v.lane.hold}`);
  for (const v of first) v.ship.alive = false;
  go(110);
  assert.ok(three[0].next > three[0].lane.hold && placed(three[1]) && placed(three[2]), `${three[0].next} of ${three[0].lane.hold}`);
});

test('behind others of theirs who wait for a place, and with a squad after it: nobody waits for ever for the pair, on every way: it stops and fires, and what tanks go in without it go by it', () => {
  for (const [w, way] of WAYS.entries()) for (const kind of COVERED) {
    const name = `${way.from} ${way.section} behind two of ${kind}`;
    const goIn = (paired) => {
      const { sim, pair, others } = brings(kind), { driven } = sim.baseFight, on = LANDINGS.find(({ id }) => id === way.from), one = others.flatMap((l) => l.all).find((v) => v.kind === kind);
      const go = (seconds) => run(sim, seconds, () => { sim.player.flight.position.set(0, 800, 0); whole(sim); });
      for (let k = 0; k < 2; k++) { driven.setDown(way.from, on, { n: 20 + k, all: [one] }, null, w); go(48); }
      const three = paired ? driven.setDown(way.from, on, pair, null, w).slice(0, 3) : [];
      go(60);
      const tanks = driven.setDown(way.from, on, { n: 30, all: others[0].all.slice(0, 2) }, null, w);
      go(90);
      for (const v of three) assert.ok(placed(v), `${name}: the ${v.kind} still under way, ${v.next} of ${v.lane.hold}`);
      if (paired && kind === 'siegegun') assert.ok(three[1].ship.ai.shots > 0 && three[2].ship.ai.shots > 0, `${name}: it never fired`);
      sim.standing.find((s) => s.stand.at === `wall${way.section}`).alive = false;
      go(45);
      return tanks.filter(({ ship: { flight: { position: p } } }) => Math.hypot(p.x, p.z) < 200).length;
    };
    const without = goIn(false); // (one may be held up by who queues on a bend, pair or none: docs/backlog.md)
    assert.ok(goIn(true) >= without, `${name}: fewer than ${without} of the tanks after it went in`);
  }
});

test('it drives out of a dropship of either navy with what it covers after it, neither into the other, its wall up at once, and that shuts and leaves', () => {
  for (const [by, side] of [['hegemony', 'compact'], ['compact', 'hegemony']]) for (const seed of [1, 2, 3, 4]) {
    const sim = baseSim({ sector: 8, size: 'siege', by, side, seed, base: baseWith({}, { free: false, wall: 0 }) }), { landings, vehicles } = sim.baseFight;
    let k = null, out = 0, off = 0, up = null;
    run(sim, 420, () => {
      sim.player.flight.position.set(0, 900, 0);
      whole(sim);
      k ??= landings.find((l) => l.ship.lander?.cargo?.all[0].kind === 'shield');
      for (const l of landings) if (l !== k && l.out) l.ship.alive = false;
      for (const v of vehicles) if (!k?.squad?.includes(v)) v.ship.alive = false;
      if (!k?.squad) return false;
      const [shield] = k.squad;
      if (shield.next <= 2) assert.equal(shield.ship.ai.out, 0, `${by}: folded till it is off its ramp`);
      else { off += DT; if (shield.wall.up) up ??= off; }
      k.squad.map(plotOf).forEach((a, i, plots) => { for (const b of plots.slice(0, i)) assert.equal(overlap(a, b), 0, `${by}: one into the other, ${out.toFixed(1)} s out`); });
      return (out += DT) > 40;
    });
    assert.ok(k?.squad, `${by}: it came`);
    assert.ok(up < 2, `${by}: its wall up ${up} s after its ramp`);
    assert.notEqual(k.phase, 'unload', `${by}: shut again`);
    assert.ok(k.squad.every((v) => v.next >= v.exits), `${by}: all out`); // (the last may queue where it came off the ramp, behind those who have their places)
  }
});

test('where it stands its wall is turned to where most of your guns are, and to you once you hit it', () => {
  const { sim, shield } = field({ base: baseWith({ o1: 'fieldgun', o2: 'fieldgun', o3: 'fieldgun' }, { free: false }), w: 1 }), p = shield.ship.flight.position;
  const off = (e) => { const x = e.flight.position.x - p.x, z = e.flight.position.z - p.z, a = Math.atan2(-x, -z) - shield.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
  const keep = () => { whole(sim); shield.wall.strain = 0; shield.ship.dmg.hull = shield.ship.dmg.hullMax; for (const v of sim.baseFight.vehicles) v.ship.dmg.hull = v.ship.dmg.hullMax; };
  run(sim, 150, keep);
  assert.ok(shield.next > shield.lane.hold);
  const guns = sim.baseFight.guns.guns.map((g) => g.ship).filter((e) => e.flight.position.distanceTo(p) < shield.st.turnsTo), faced = guns.filter((e) => off(e) < 0.65).length;
  for (const to of guns) { const x = (e) => Math.atan2(p.x - e.flight.position.x, p.z - e.flight.position.z), n = guns.filter((e) => Math.abs(Math.atan2(Math.sin(x(e) - x(to)), Math.cos(x(e) - x(to)))) < 0.6).length; assert.ok(faced >= n, `${faced} of its guns faced, ${n} toward another`); }
  sim.player.flight.position.set(p.x + 150, p.y + 40, p.z + 150);
  shield.ship.ai.hitBy = sim.player.id;
  run(sim, 5, keep);
  assert.ok(off(sim.player) < 0.2, `turned to you, ${off(sim.player).toFixed(2)} off`);
});

test('a hit of a gun of your base\'s is worth to the wall what it is to the vehicle, more once you have hit either; yours is worth the whole of itself, and marks it', () => {
  for (const [side, by] of PILOTS) {
    const { sim, shield } = field({ side, by, base: baseWith({ o3: 'fieldgun' }) });
    run(sim, 3);
    const { baseFight } = sim, gun = baseFight.guns.guns[0].ship.id, { id } = shield.ship;
    assert.equal(baseFight.strains(id, 'enemy', gun), BASE_FIRE * sim.difficulty.hull);
    assert.equal(baseFight.strains(id, 'wing', 999999), 1);
    assert.equal(baseFight.strains(id, 'player', sim.player.id), 1);
    assert.equal(baseFight.strains(id, 'enemy', gun), SPOTTED_FIRE, 'you have hit its wall: your guns lay on it');
  }
});

test('your base\'s guns shoot whoever is not behind a wall of light before one who is, and one who is when there is nobody else: that opens it', () => {
  for (const [side, by] of PILOTS) {
    const { sim, shield, gun: covered } = field({ side, by, base: baseWith({ o3: 'fieldgun' }) }), guns = sim.baseFight.guns.guns, gun = guns.find((g) => g.ship.role === 'fieldgun').ship, tower = null;
    const put = (v, d, aside = 0) => { v.ship.flight.position.copy(gun.flight.position).add(new Vector3(d, 0, aside)); };
    const { sheet } = shield.wall, p = gun.flight.position;
    put(shield, 150); put(covered, 200);
    Object.assign(sheet, { x: p.x + 130, y: p.y - 5, z: p.z, nx: -1, nz: 0, wasX: p.x + 130, wasZ: p.z, wasNx: -1, wasNz: 0 });
    shield.wall.up = true;
    assert.ok(meets(shield.wall, p, covered.ship.flight.position) !== null);
    assert.equal(foeOf(gun, sim, { guns, tower }), shield.ship, 'both behind it: the nearer');
    put(covered, 200, 160); // out from behind it
    assert.equal(foeOf(gun, sim, { guns, tower }), covered.ship);
    shield.wall.up = false;
    assert.equal(foeOf(gun, sim, { guns, tower }), shield.ship);
  }
});

test('its wall bursts under your base\'s guns alone, and then it is hurt', () => {
  const { sim, shield } = field({ base: baseWith({ o1: 'fieldgun', o3: 'fieldgun', o5: 'fieldgun', w3: 'fieldgun', w2: 'fieldgun', w4: 'fieldgun' }) }), events = [];
  for (let i = 0; i < 120 && !events.some((e) => e.type === 'wallBreak'); i++) events.push(...run(sim, 1));
  assert.ok(events.some((e) => e.type === 'wallBreak'));
  run(sim, 8);
  assert.ok(shield.ship.dmg.hull < 0.9 * shield.ship.dmg.hullMax);
});
