// How the rogues' cruiser comes into a run (the design's §7): who gets one, with the raid or dark on the edge, what wakes it, what it holds, and what it pays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { castFor, newWar } from '../src/sim/campaign.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { ROGUE_SPACE } from '../src/gen/scene.js';
import { SHEATH_FROM, SHEATH_ODDS, SHEATH_OPEN_ODDS, WAVE_WEIGHT, SHEATH_RAID, planWaves } from '../src/sim/run.js';
import { arriving } from '../src/sim/hyperspace.js';
import { DT, controls } from './simkit.js';
import { ROGUE_HELD } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';

const HOME = { kind: 'rival', sides: ['hegemony'] }, OPEN = { kind: 'open', sides: ['rogue'] };
const fork = (seed, name) => createRng(seed).fork(name);
const plan = (seed, s, { territory = HOME, sheath = true, environment = 'nebula' } = {}) => planWaves(fork(seed, 'waves'), s, environment, {
  territory, sideRng: fork(seed, 'wave sides'), raidRng: fork(seed, 'rogue raid'), reaverRng: fork(seed, 'reaver'), eliteRng: fork(seed, 'elites'), kitRng: fork(seed, 'kits'),
  cruiserRng: sheath ? fork(seed, 'rogue cruiser raid') : null,
});
const raidOf = (waves) => waves.flat().filter((g) => g.raid);
const weight = (groups) => groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);

test('a raid from its first sector on has it three times in five, in open space one in two, half of them on the edge; never with a Reaver', () => {
  for (const [s, territory, odds] of [[SHEATH_FROM, HOME, SHEATH_ODDS], [10, HOME, SHEATH_ODDS], [SHEATH_FROM, OPEN, SHEATH_OPEN_ODDS], [10, OPEN, SHEATH_OPEN_ODDS]]) {
    let raids = 0, met = 0, edge = 0;
    for (let seed = 0; seed < 4000; seed++) {
      const raid = raidOf(plan(seed, s, { territory })), its = raid.filter((g) => g.sheath);
      if (!raid.length) continue;
      raids++;
      if (!its.length) continue;
      met++;
      assert.equal(its.length, 1);
      assert.ok(!raid.some((g) => g.role === 'reaver'));
      assert.equal(weight(raid), SHEATH_RAID);
      if (its[0].sheath === 'edge') edge++;
    }
    assert.ok(Math.abs(met / raids - odds) < 0.045, `${s} ${territory.kind}: ${met} of ${raids}`);
    assert.ok(Math.abs(edge / met - 0.5) < 0.09, `${edge} of ${met}`);
  }
});

test('none before its first sector, and no other wave, raid or Reaver of the seed is moved by it', () => {
  for (let seed = 0; seed < 600; seed++) {
    assert.deepEqual(plan(seed, SHEATH_FROM - 1), plan(seed, SHEATH_FROM - 1, { sheath: false }));
    const its = plan(seed, 9), bare = plan(seed, 9, { sheath: false });
    if (raidOf(its).some((g) => g.sheath)) assert.deepEqual(its.map((w) => w.filter((g) => !g.raid)), bare.map((w) => w.filter((g) => !g.raid)));
    else assert.deepEqual(its, bare);
  }
});

/** A sector of `seed`, as a run hands it over. */
const sectorAt = (seed, more = {}, opts = {}) => createSim({ seed, sector: { number: 9, boss: null, territory: OPEN, ...more }, ...opts });
/** The first seed from `from` whose sector has it due, `how` ('raid', 'edge', or either). */
function due(how = null, more = {}, from = 1) {
  for (let seed = from; seed < from + 200; seed++) {
    const raid = raidOf(plan(seed, more.number ?? 9, { territory: more.territory ?? OPEN })).find((g) => g.sheath);
    if (raid && (!how || raid.sheath === how) && sectorAt(seed, more).rogueCruiserDue) return seed;
  }
  throw new Error('none due');
}

test('the sector says how it comes, the same at every asking; none on a planet, in the rogues\' space, or in a run that has met it', () => {
  for (const how of ['raid', 'edge']) {
    const seed = due(how);
    assert.equal(sectorAt(seed).rogueCruiserDue, how);
    assert.equal(sectorAt(seed).rogueCruiserDue, how);
    assert.equal(sectorAt(seed, { cruiserMet: true }).rogueCruiserDue, null);
    assert.equal(sectorAt(seed, { planet: true, stage: 'space' }).rogueCruiserDue, null);
    assert.equal(sectorAt(seed, { territory: ROGUE_HELD }).rogueCruiserDue, null);
    assert.equal(sectorAt(seed, {}, { environment: ROGUE_SPACE }).rogueCruiserDue, null);
  }
});

test('with the raid it jumps in where they do, shut, far off, nothing touching it till it is here, and is then at a run', () => {
  const sim = sectorAt(due('raid'));
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  let c = null, from = null;
  for (let i = 0; i < 60 * 240 && !c; i++) {
    sim.step(DT, controls(sim));
    if (sim.drainEvents().some((e) => e.type === 'rogueRaid')) from = sim.enemies.find((e) => e.raid);
    if (!sim.waveCruiser) sim.killAllEnemies();
    c = sim.waveCruiser;
  }
  assert.ok(c?.rogue && from, 'it comes with them');
  assert.ok(arriving(c) && c.parts.every(arriving));
  assert.equal(c.fly.act, 0);
  const way = (p) => p.clone().sub(sim.player.flight.position);
  assert.ok(way(c.flight.position).length() > 2000);
  assert.ok(way(c.flight.position).angleTo(way(from.flight.position)) < 1.2, 'from the way of the raid');
  for (let i = 0; i < 60 * 3; i++) sim.step(DT, controls(sim));
  assert.ok(!arriving(c) && !c.parts.some(arriving) && c.flight.velocity.length() > 100);
});

/** A sector with it dark on the edge, by seed `seed`, you unhurt by anything. */
function edge(seed = due('edge'), more = {}) {
  const sim = sectorAt(seed, more);
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  return sim;
}
const steps = (sim, n, each = () => {}) => { const evs = []; for (let i = 0; i < n; i++) { sim.step(DT, controls(sim)); evs.push(...sim.drainEvents()); if (each(evs) === true) break; } return evs; };
const its = (evs, what) => evs.filter((e) => e.type === 'sheath' && e.what === what);
/** One of yours at `pos`: a bolt that stops on what is there. */
const away = (c, d) => c.flight.position.clone().add(new Vector3(0, 0, 1).applyQuaternion(c.flight.quaternion).multiplyScalar(d));

test('on the edge it is there from the start: shut, cold, no parts, far out, in a clear place, and nothing points at it', () => {
  let hidden = 0, n = 0;
  for (let seed = 1; n < 12; seed = due('edge', {}, seed) + 1) {
    const s = due('edge', {}, seed), sim = sectorAt(s), c = sim.darkCruiser;
    n++;
    assert.ok(c?.rogue && c.alive, `seed ${s}`);
    assert.deepEqual(sim.cruisers, [c]);
    assert.equal(sim.waveCruiser, null);
    assert.equal(c.parts.length, 0);
    assert.equal(c.fly.act, 0);
    assert.equal(c.fly.engine, 0);
    assert.equal(c.flight.velocity.length(), 0);
    const far = c.flight.position.distanceTo(sim.player.flight.position);
    assert.ok(far >= 800 && c.flight.position.length() < 1600, `seed ${s}: ${far}`);
    for (const a of sim.asteroids) if (a.alive) assert.ok(a.pos.distanceTo(c.flight.position) > a.radius + 10);
    const at = c.flight.position.clone(), evs = steps(sim, 60);
    assert.equal(its(evs, 'comes').length, 0);
    assert.ok(at.equals(c.flight.position));
    const p = sim.player.flight.position, way = at.clone().sub(p), hides = (o) => { const k = o.pos.clone().sub(p).dot(way) / way.lengthSq(); return k > 0 && k < 1 && o.radius >= 25 && p.clone().addScaledVector(way, k).distanceTo(o.pos) < o.radius; };
    if (sim.bodies.some(hides) || sim.asteroids.some(hides)) hidden++;
  }
  assert.ok(hidden >= 8, `${hidden} of 12 behind something`);
});

test('it wakes early, slower, if you come within 500 of it or a shot of your side strikes it; the harm stays', () => {
  const near = edge(), c = near.darkCruiser;
  near.player.flight.position.copy(away(c, 480));
  const evs = steps(near, 2);
  assert.equal(near.waveCruiser, c);
  assert.equal(near.darkCruiser, null);
  assert.ok(c.parts.length > 5);
  assert.equal(its(evs, 'comes').length, 1);
  assert.equal(its(evs, 'comes')[0].found, true);
  let top = 0;
  steps(near, 60 * 5, () => { if (c.fly.state === 'run') top = Math.max(top, c.flight.velocity.length()); });
  assert.ok(top > 60 && top <= 101, `its first run at ${top}`);

  for (const how of ['bolt', 'mate']) {
    const sim = edge(), d = sim.darkCruiser, whole = d.dmg.hull;
    const from = away(d, 700);
    sim.projectiles.spawn({ pos: from, vel: d.flight.position.clone().sub(from).setLength(500), damage: 20, owner: how === 'mate' ? 'wing' : 'player', life: 3, radius: 0.6 });
    steps(sim, 60 * 3, () => !!sim.waveCruiser);
    assert.equal(sim.waveCruiser, d, how);
    assert.ok(d.dmg.hull < whole, how);
  }
});

test('it wakes by itself once half the planned ships are down and your side is worn, and at the latest with half the last wave down; then at its full speed', () => {
  /** When it wakes, in steps, with a wave blown up every second, you at `hull` of your hull. */
  const wakes = (seed, hull) => {
    const sim = edge(seed);
    for (let i = 0; i < 60 * 400; i++) {
      sim.player.dmg.hull = hull * sim.player.dmg.hullMax;
      sim.step(DT, controls(sim));
      if (sim.waveCruiser) return { i, wave: sim.waveIndex, waves: sim.waveTotal };
      if (i % 60 === 0) sim.killAllEnemies();
    }
    throw new Error(`seed ${seed}: it never wakes`);
  };
  let sooner = 0;
  for (let k = 0, seed = 1; k < 6; k++, seed++) {
    seed = due('edge', {}, seed);
    const worn = wakes(seed, 0.5), whole = wakes(seed, 0.8);
    assert.ok(worn.i <= whole.i && worn.wave > 0, `seed ${seed}`);
    assert.equal(whole.wave, whole.waves - 1);
    if (worn.i < whole.i) sooner++;
  }
  assert.ok(sooner >= 3, `worn, it wakes sooner in ${sooner} of 6`);

  const whole = edge();
  let at = -1;
  const said = [];
  for (let i = 0; i < 60 * 400 && at < 0; i++) {
    whole.step(DT, controls(whole));
    said.push(...whole.drainEvents());
    if (i % 60 === 0) whole.killAllEnemies();
    if (whole.waveCruiser) at = whole.waveIndex;
    assert.ok(whole.waveCruiser || whole.phase !== 'gate', 'a sector does not end with it asleep');
  }
  assert.equal(at, whole.waveTotal - 1);
  assert.equal(its(said, 'comes')[0].found, false);
  assert.equal(whole.waveCruiser.fly.pace, 1);
});

test('its first run is at the weakest big ship of either side', () => {
  const sim = edge();
  steps(sim, 60 * 30, () => sim.enemies.some((e) => e.alive && e.class === 'armoured' && !e.mount && !e.arrival && e.side !== 'rogue'));
  const big = sim.enemies.find((e) => e.alive && e.class === 'armoured' && !e.mount && !e.arrival && e.side !== 'rogue');
  if (big) big.dmg.hull = 0.2 * big.dmg.hullMax;
  else sim.player.dmg.hull = 0.2 * sim.player.dmg.hullMax;
  const c = sim.darkCruiser;
  c.dmg.hull -= 1;
  steps(sim, 1);
  assert.equal(sim.waveCruiser.mark, big ?? sim.player);
});

test('the sector is not clear while it lives, and is once it is down, or off and far away: 40 of them end', () => {
  for (let k = 0, seed = 1; k < 40; k++, seed++) {
    const how = k % 2 ? 'edge' : 'raid';
    seed = due(how, {}, seed);
    const sim = edge(seed), goes = k % 4 > 1;
    let c = null, i = 0, held = 0;
    for (; i < 60 * 600 && sim.phase !== 'gate'; i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      c ??= sim.waveCruiser;
      if (i % 30 === 0 && !c?.alive) sim.killAllEnemies();
      if (c?.alive) for (const e of sim.enemies) if (e.alive && !e.mount && !e.arrival) e.dmg.hull = Math.min(e.dmg.hull, 1), sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new Vector3(), damage: 50, owner: 'player', life: 0.1, radius: 0.6 });
      if (!c?.alive || c.arrival > 0) continue;
      held++;
      if (held >= 600 && held % 60 === 0) { if (goes) c.dmg.hull = 0.1 * c.dmg.hullMax; else { c.dmg.hull = 1; sim.projectiles.spawn({ pos: away(c, -300), vel: c.flight.position.clone().sub(away(c, -300)).setLength(600), damage: 500, owner: 'player', life: 2, radius: 0.6 }); } }
    }
    assert.ok(c && held >= 600, `seed ${seed}, ${how}: it held its wave for ${held}`);
    assert.ok(i < 60 * 600, `seed ${seed}, ${how}, ${goes ? 'gone' : 'down'}: stays at ${sim.phase}, wave ${sim.waveIndex + 1} of ${sim.waveTotal}`);
  }
});

/** A sector with it dark, you far off and unhurt. */
function lying() {
  const sim = sectorAt(due('edge'));
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  return sim;
}

test('an enemy\'s bolt that stops on it wakes it, though it harms nothing, and not as found by you', () => {
  const sim = lying(), c = sim.darkCruiser, up = new Vector3(0, 1, 0).applyQuaternion(c.flight.quaternion);
  sim.projectiles.spawn({ pos: c.flight.position.clone().addScaledVector(up, 60), vel: up.clone().multiplyScalar(-400), damage: 1, owner: 'enemy', life: 1, radius: 0.6 });
  const said = [];
  for (let i = 0; i < 30 && sim.darkCruiser; i++) { sim.step(DT, controls(sim)); said.push(...sim.drainEvents().filter((e) => e.type === 'sheath' && e.what === 'comes')); }
  assert.equal(sim.darkCruiser, null);
  assert.equal(c.dmg.hull, c.dmg.hullMax);
  assert.equal(said[0].found, false);
});

test('with no clear place on the edge it comes with the raid, and the run has met it only once it is there, and once', () => {
  const seed = due('edge'), sim = sectorAt(seed, { arena: 700 }); // too small for any place far enough out
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  assert.equal(sim.darkCruiser, null);
  assert.equal(sim.rogueCruiserDue, 'raid');
  assert.equal(sim.rogueCruiserMet, false);
  let came = 0;
  for (let i = 0; i < 60 * 240 && !sim.waveCruiser; i++) {
    sim.step(DT, controls(sim));
    came += its(sim.drainEvents(), 'comes').length;
    if (!sim.waveCruiser) { assert.equal(sim.rogueCruiserMet, false); sim.killAllEnemies(); }
  }
  assert.ok(sim.waveCruiser?.rogue, 'it comes with them');
  assert.equal(sim.rogueCruiserMet, true);
  came += its(steps(sim, 60 * 5), 'comes').length;
  assert.equal(came, 1);
});

test('one that has got away comes back with a raid, never lying dark, and as the run remembers it', () => {
  const seed = due('edge'), back = { escapes: 2, plated: 'energy' }, sim = sectorAt(seed, { sheath: back });
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  assert.ok(sectorAt(seed).darkCruiser);
  assert.equal(sim.darkCruiser, null);
  assert.equal(sim.rogueCruiserDue, 'raid');
  for (let i = 0; i < 60 * 240 && !sim.waveCruiser; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); if (!sim.waveCruiser) sim.killAllEnemies(); }
  assert.deepEqual(sim.waveCruiser.back, back);
});

test('with no clear place on the edge and a rival flight drawn, it still comes with the raid', () => {
  const cast = castFor(newWar(4).campaign, 'compact'), flown = { territory: { kind: 'border', sides: ['hegemony', 'bloom'] }, pilots: { cast, due: [cast[0].id], forced: false } };
  let seed = due('edge', flown);
  while (!sectorAt(seed, flown).flight) seed = due('edge', flown, seed + 1);
  const sim = sectorAt(seed, { ...flown, arena: 700 }); // too small for any place far enough out
  assert.ok(sim.flight, 'a flight is drawn');
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  assert.equal(sim.rogueCruiserDue, 'raid');
  for (let i = 0; i < 60 * 240 && !sim.waveCruiser && sim.phase !== 'gate'; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (i % 60 === 0 && !sim.waveCruiser) sim.killAllEnemies();
  }
  assert.ok(sim.waveCruiser?.rogue, `seed ${seed}: it comes with them`);
});

test('those of a wave planned on your side are not of the half that is to be down: it sleeps on beside four of yours and three of theirs', () => {
  const mine = { ship: shipStats({ ...startingProgress(1), side: 'compact' }, 'wayfarer') };
  let seed = due('edge');
  while (!sectorAt(seed, {}, mine).darkCruiser) seed = due('edge', {}, seed + 1);
  const sim = sectorAt(seed, {}, mine), last = sim.waveTotal - 1, of = (friendly) => sim.enemies.filter((e) => e.wave === last && !e.mount && e.friendly === friendly);
  sim.waves[last].splice(0, Infinity, { role: 'dart', side: 'compact', count: 4 }, { role: 'dart', side: 'hegemony', count: 3 });
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  for (let i = 0; i < 60 * 400 && of(true).length + of(false).length < 7; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (i % 60 === 0 && sim.waveIndex < last) sim.skipWave();
  }
  assert.deepEqual([of(true).length, of(false).length], [4, 3], `seed ${seed}: they came`);
  for (const e of [...of(true), ...of(false)]) Object.assign(e.dmg, { hull: 1e9, hullMax: 1e9 });
  steps(sim, 60 * 4);
  assert.ok(!sim.waveCruiser, `seed ${seed}: it sleeps on`);
  sim.killAllEnemies();
  steps(sim, 60 * 4);
  assert.ok(sim.waveCruiser, `seed ${seed}: theirs down, it wakes`);
});

test('ships on your side in the last wave do not count against half of it being down: it wakes before the sector is clear', () => {
  const mine = { ship: shipStats({ ...startingProgress(1), side: 'compact' }, 'wayfarer') };
  let seed = due('edge');
  while (!sectorAt(seed, {}, mine).darkCruiser) seed = due('edge', {}, seed + 1);
  const sim = sectorAt(seed, {}, mine);
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  const last = sim.waves.at(-1).reduce((n, g) => n + g.count, 0), allies = [];
  for (let i = 0; i < 60 * 400 && !sim.waveCruiser && sim.phase !== 'gate'; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (!allies.length && sim.waveIndex === sim.waveTotal - 1) {
      while (allies.length <= last) {
        const more = sim.spawnGroup('dart', sim.player.flight.position, 1, undefined, undefined, { side: 'compact' });
        assert.ok(more.length, `${allies.length} of yours came`);
        for (const e of more) Object.assign(e, { wave: sim.waveIndex, bought: true }), Object.assign(e.dmg, { hull: 1e9, hullMax: 1e9 }); // (`bought`: they take none of the wave's room)
        allies.push(...more);
      }
      assert.ok(allies.every((e) => e.friendly));
    }
    if (i % 60 === 0) sim.killAllEnemies();
  }
  assert.ok(allies.length > last, 'the last wave came');
  assert.ok(sim.waveCruiser, `seed ${seed}: it wakes`);
});
