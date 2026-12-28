// The shield vehicle in the attacks on your base (the ground war's design, rows 7b and 8): when it comes, its place in a dropship of each navy, how its tank keeps behind it, and what your guns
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
import { SHIELDS_FROM, drops, shieldsAmong, wavesOf } from '../src/sim/baseattack.js';
import { BASE_FIRE, SPOTTED_FIRE, foeOf } from '../src/sim/baseguns.js';
import { stalkersAmong } from '../src/sim/stalkers.js';
import { meets } from '../src/sim/stops.js';
import { PILOTS, baseSim, baseWith } from './basefightkit.js';
import { DT, controls } from './simkit.js';
import { overlap, plotOf } from './vehiclekit.js';

const run = (sim, seconds, each = () => {}) => { const events = []; for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); if (each() === true) break; } return events; };
/** A fight where nothing comes but what is set down by hand at `from`: the shield vehicle and its tank, `{ sim, shield, tank }`. */
function field({ from = 'east', by = 'hegemony', side = 'compact', base = baseWith({}, { free: false }), seed = 1, sector = 6 } = {}) {
  const sim = baseSim({ quiet: true, base, seed, sector, by, side }), { driven } = sim.baseFight;
  sim.player.flight.position.set(0, 800, 0);
  const own = LANDINGS.find(({ id }) => id === from);
  for (let n = 0; n < 9; n++) {
    const cargo = driven.load();
    if (cargo.all[0].kind !== 'shield') continue;
    const [shield, tank] = driven.setDown(from, own, cargo);
    return { sim, shield, tank };
  }
  throw new Error('no shield vehicle among its loads');
}

test('from sector 6 one of an assault\'s loads and two of a siege\'s come behind a wall of light, none of a raid\'s, never in the first wave nor where a stalker comes', () => {
  const many = (size, s, seed) => { const stalkers = stalkersAmong(createRng(seed).fork('stalkers'), s, drops(s, size)), out = shieldsAmong(createRng(seed), s, size, stalkers); for (const n of out) assert.ok(!stalkers.has(n) && n >= wavesOf(s, size)[0].length && n < drops(s, size)); return out.size; };
  for (let seed = 1; seed < 60; seed++) {
    for (const s of [6, 7, 8, 10, 12, 20]) assert.deepEqual([many('raid', s, seed), many('assault', s, seed), many('siege', s, seed)], [0, 1, 2], `sector ${s}, seed ${seed}`);
    for (const size of ['raid', 'assault', 'siege']) assert.equal(many(size, SHIELDS_FROM - 1, seed), 0);
  }
});

test('it takes the room of two of the three a dropship brings', () => {
  const { shield, tank } = field();
  assert.deepEqual([shield.kind, shield.counts, tank.kind, tank.counts], ['shield', 2, 'tank', 1]);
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
for (const side of ['hegemony', 'compact']) test(`${side}: it rides in a hold with its tank, neither through the other, the hold's sides or its roof`, () => {
  const { hold } = DROPSHIPS[side], [a, b] = placesIn(side, 2).map(([x, , z], i) => { const { low, high } = bounds(`${side} ${i ? 'tank' : 'shield'}`); return { x: [x + low.x, x + high.x], z: [z + low.z, z + high.z], high: high.y }; });
  for (const { x, high } of [a, b]) assert.ok(x[0] > -hold.wide / 2 + 0.8 && x[1] < hold.wide / 2 - 0.8 && high < hold.high, `${x}, ${high} high in ${hold.wide} by ${hold.high}`);
  assert.ok(b.x[0] - a.x[1] > 1.5 || b.z[0] - a.z[1] > 1.5, `${JSON.stringify([a, b])}`);
});

test('its tank keeps behind it on the way up, and there shells the wall through the sheet; with the wall down it goes by and in, and the shield vehicle stays', () => {
  for (const [by, side] of [['hegemony', 'compact'], ['compact', 'hegemony']]) for (const from of ['east', 'north', 'west']) {
    const { sim, shield, tank } = field({ by, side, from }), whole = () => { for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; }, gap = () => tank.ship.flight.position.distanceTo(shield.ship.flight.position);
    let near = Infinity, at = 0;
    run(sim, 110, () => { whole(); if ((at += DT) > 25) near = Math.min(near, gap()); });
    assert.ok(near > 24, `${from}: ${near.toFixed(0)} behind it`);
    if (from === 'west' && shield.lane.way.section === 8) continue; // (this way in is so pressed that it stops too far off for a tank's shells)
    assert.equal(tank.lane.way, shield.lane.way);
    assert.ok(shield.next > shield.lane.hold && shield.wall.up && tank.lead === shield, `${by} ${from}: stopped, its wall up`);
    assert.equal(tank.aim?.kind, 'wall');
    assert.ok(tank.ship.ai.shots > 0);
    const section = sim.standing.find((s) => s.stand.at === `wall${shield.lane.way.section}`), was = shield.ship.flight.position.clone();
    section.alive = false;
    run(sim, 60, () => { for (const s of sim.standing) if (s !== section) s.dmg.hull = s.dmg.hullMax; });
    assert.equal(tank.lead, null);
    assert.ok(Math.hypot(tank.ship.flight.position.x, tank.ship.flight.position.z) < 200, `${by} ${from}: in`);
    assert.ok(shield.ship.flight.position.distanceTo(was) < 1);
  }
});

test('behind others of theirs who wait for a place it takes the one it can get, and its tank goes on by itself once the wall is down, on every way', () => {
  const walls = baseWith({}, { free: false });
  for (const [w, way] of WAYS.entries()) for (const kind of ['flaktank', 'siegegun']) {
    const sim = baseSim({ quiet: true, base: walls, sector: 6 }), { driven } = sim.baseFight, on = LANDINGS.find(({ id }) => id === way.from), loads = Array.from({ length: 9 }, () => driven.load());
    const all = loads.flatMap((l) => l.all), pair = loads.find((l) => l.all[0].kind === 'shield'), one = all.find((v) => v.kind === kind);
    const go = (seconds, until = () => false) => run(sim, seconds, () => { sim.player.flight.position.set(0, 800, 0); for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; return until(); });
    for (let k = 0; k < 2; k++) { driven.setDown(way.from, on, { n: 20 + k, all: [one] }, null, w); go(48); }
    const [shield, tank] = driven.setDown(way.from, on, pair, null, w);
    go(120);
    sim.standing.find((s) => s.stand.at === `wall${way.section}`).alive = false;
    go(1);
    assert.equal(tank.lead, null, `${way.from} ${way.section} behind two of ${kind}: still waiting, ${shield.next} of ${shield.lane.hold}`);
  }
});

test('it drives out of a dropship of either navy with its tank after it, neither into the other, and that shuts and leaves', () => {
  for (const [by, side] of [['hegemony', 'compact'], ['compact', 'hegemony']]) {
    const sim = baseSim({ sector: 8, by, side, base: baseWith({}, { free: false, wall: 0 }) }), { landings, vehicles } = sim.baseFight;
    let k = null, out = 0;
    run(sim, 420, () => {
      sim.player.flight.position.set(0, 900, 0);
      for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax;
      k ??= landings.find((l) => l.ship.lander?.cargo?.all[0].kind === 'shield');
      for (const l of landings) if (l !== k && l.out) l.ship.alive = false;
      for (const v of vehicles) if (!k?.squad?.includes(v)) v.ship.alive = false;
      if (!k?.squad) return false;
      const [a, b] = k.squad.map(plotOf);
      assert.equal(overlap(a, b), 0, `${by}: its tank into it, ${out.toFixed(1)} s out`);
      return (out += DT) > 40;
    });
    assert.ok(k?.squad, `${by}: it came`);
    assert.notEqual(k.phase, 'unload', `${by}: shut again`);
    assert.ok(k.squad.every((v) => v.next > v.exits), `${by}: both out`);
  }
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
    const { sim, shield, tank } = field({ side, by, base: baseWith({ o3: 'fieldgun' }) }), guns = sim.baseFight.guns.guns, gun = guns.find((g) => g.ship.role === 'fieldgun').ship, tower = null;
    const put = (v, d, aside = 0) => { v.ship.flight.position.copy(gun.flight.position).add(new Vector3(d, 0, aside)); };
    const { sheet } = shield.wall, p = gun.flight.position;
    put(shield, 150); put(tank, 200);
    Object.assign(sheet, { x: p.x + 130, y: p.y - 5, z: p.z, nx: -1, nz: 0, wasX: p.x + 130, wasZ: p.z, wasNx: -1, wasNz: 0 });
    shield.wall.up = true;
    assert.ok(meets(shield.wall, p, tank.ship.flight.position) !== null);
    assert.equal(foeOf(gun, sim, { guns, tower }), shield.ship, 'both behind it: the nearer');
    put(tank, 200, 160); // out from behind it
    assert.equal(foeOf(gun, sim, { guns, tower }), tank.ship);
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
