// Parts that harden by their size (sim/parthold.js), and the world giving each its hold where it is given its hull. The rule itself is staying.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/world.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { createPrimary, primaryShot } from '../src/sim/guns.js';
import { multiplier } from '../src/sim/matchups.js';
import { HULL } from '../src/sim/roguecruiser.js';
import { difficulty } from '../src/sim/run.js';
import { FADES, PART_HOLDS, SIZES, partHold } from '../src/sim/parthold.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { harden, hardness, stepStaying } from '../src/sim/staying.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { controls, DT } from './simkit.js';
import { GEARS, geared } from './gearkit.js';
import { madeBy } from './madekit.js';
import { far, ground, hold, strike } from './walkerkit.js';

test('the hold fades in by sector, none up to one and whole from another, and only for a role of the table', () => {
  for (const [role, size] of Object.entries(SIZES)) {
    const [knee, free, keeps = 1] = PART_HOLDS[size], at = (sector) => partHold(role, 100, sector);
    for (const s of [1, 2, FADES.none]) assert.equal(at(s), null, `${role} ${s}`);
    for (const s of [4, 5, FADES.whole, 8, 20]) {
      const its = at(s);
      assert.deepEqual([its.knee, its.free, its.keeps, its.full, its.marks], [knee, free, keeps, 100, []], `${role} ${s}`);
      assert.ok(Math.abs(its.weight - Math.min(1, (s - FADES.none) / (FADES.whole - FADES.none))) < 1e-9, `${role} ${s}`);
    }
  }
  assert.equal(partHold('deckgun', 100, 10), null);
});

/** The rogues' cruiser come in sector `sector`. */
function met(sector) {
  const sim = createSim({ seed: 3, sector: { number: sector, curve: sector, boss: null, stage: 'space', planet: false, hull: null, score: 0, slot: 0 }, environment: 'belt', tuning: { ...TUNING_DEFAULTS }, ...geared('full'), raiders: 'rogue' });
  sim.callRogueCruiser(sector);
  return { sim, parts: sim.waveCruiser.parts };
}

test('a part whose host sets its hull keeps a hold of that hull', () => {
  const { parts } = met(8);
  assert.ok(parts.length > 5);
  for (const p of parts) {
    assert.ok(p.dmg.staying, p.role);
    assert.equal(p.dmg.staying.full, p.dmg.hullMax, p.role);
    assert.equal(p.dmg.hull, p.dmg.hullMax, p.role);
  }
  for (const p of met(3).parts) assert.equal(p.dmg.staying, null, p.role);
});

test('a part cools with the world\'s steps, in the record it has', () => {
  const { sim, parts } = met(8), [p] = parts, s = p.dmg.staying;
  s.heat = 1000; s.spare = 0;
  sim.step(DT, controls(sim));
  assert.equal(p.dmg.staying, s);
  assert.ok(s.heat < 1000 && s.spare > 0);
});

const SHIPS = ['full', 'half', 'stock'], SECTORS = [1, 3, 4, 5, 6, 8, 10], PARTS = { small: (w) => w.guns.find(Boolean), big: (w) => w.knees[0], core: (w) => w.core };

/** What a shot of `name`'s own gun does (a ship of GEARS, or the one a run starts with), and the seconds between two. */
function gunOf(name) {
  const { gun, level } = GEARS[name] ?? { gun: 'pulse', level: 1 }, ship = GEARS[name] ? geared(name).ship : shipStats(startingProgress(1), 'wayfarer');
  const { damage, period } = primaryShot(createPrimary(gun, level), TUNING_DEFAULTS, null, ship);
  return { damage, period, kind: ITEMS[gun].damageKind };
}

/** A great walker in sector `number`, its core open: `fire(part, shot, most)` has shots land on a part of it, whole and cool, until it would be gone: how many, and what share of it the first took. */
function range(number) {
  const sim = ground({ number, walker: 'keep' }), w = sim.walker, at = far(sim), parts = Object.fromEntries(Object.entries(PARTS).map(([size, of]) => [size, of(w)]));
  for (const k of w.knees.filter((k) => k !== parts.big).slice(0, 3)) {
    strike(sim, k, 1e9);
    hold(sim, 0.2, at);
  }
  return {
    parts,
    fire(part, { damage, period, kind }) {
      const { dmg } = part, s = dmg.staying, end = dmg.hullMax * 1e-6;
      Object.assign(dmg, { hull: dmg.hullMax, floor: 1e-6 }); // (it stands at its last, for the next ship's turn at it)
      if (s) Object.assign(s, { heat: 0, spare: s.keeps * s.free * s.full, hard: false });
      let n = 0, first = 0;
      for (let t = 0; dmg.hull > end * 1.01; t += DT) {
        assert.ok(n < 400, `${part.role} ${number}`);
        if (t >= n * period) { strike(sim, part, damage, kind); n++; }
        hold(sim, DT / 2, at);
        if (!first) first = 1 - dmg.hull / dmg.hullMax;
      }
      return { n, first };
    },
  };
}

/** By sector, size and ship: the shots a part of that size stands. */
const RANGES = new Map(SECTORS.map((s) => [s, range(s)]));
const STOOD = Object.fromEntries(Object.keys(PARTS).map((size) => [size, Object.fromEntries(SHIPS.map((ship) => [ship, SECTORS.map((s) => RANGES.get(s).fire(RANGES.get(s).parts[size], gunOf(ship)).n)]))]));
const told = JSON.stringify(STOOD);

test('a fully upgraded ship\'s slugs: from sector 6 a small part stands 5 or 6, a big one 7 to 10, a core 22 or more', () => {
  for (const [size, least, most] of [['small', 5, 6], ['big', 7, 10], ['core', 22, Infinity]]) assert.ok(STOOD[size].full.slice(4).every((n) => n >= least && n <= most), told);
});

test('up to sector 3 a part stands what its hull is worth, as it did before parts hardened; 4 and 5 lie between that and the whole of it', () => {
  for (const size of Object.keys(PARTS)) for (const ship of SHIPS) {
    const gun = gunOf(ship), its = STOOD[size][ship], name = `${size} ${ship} ${its}`;
    for (const i of [0, 1]) assert.equal(its[i], Math.ceil(RANGES.get(SECTORS[i]).parts[size].dmg.hullMax / (gun.damage * multiplier(gun.kind, 'structure')) - 1e-9), name);
    for (let i = 1; i < 5; i++) assert.ok(its[i] >= its[i - 1], name);
    const [, from, four, five, whole] = its;
    if (whole - from > 5) assert.ok(four > from && five > four && whole > five, name); // (of a handful of shots two sectors may count the same)
  }
});

test('the shots a part stands rise evenly from sector 3 to 6, for every ship', () => {
  for (const size of Object.keys(PARTS)) for (const ship of SHIPS) {
    const [, from, four, five, whole] = STOOD[size][ship], step = (whole - from) / 3, near = Math.max(1, step / 2);
    assert.ok(Math.abs(four - from - step) <= near && Math.abs(five - from - 2 * step) <= near, `${size} ${ship}: ${[from, four, five, whole]}`);
  }
});

test('a stronger gun is never slower through a part', () => {
  for (const size of Object.keys(PARTS)) for (const [i, s] of SECTORS.entries()) {
    const took = SHIPS.map((ship) => (STOOD[size][ship][i] - 1) * gunOf(ship).period);
    assert.ok(took[0] <= took[1] + DT && took[1] <= took[2] + DT, `${size} ${s}: ${took}`);
  }
});

test('weaker gear: a half-upgraded ship breaks a small part within 2.5 s of steady fire, a big one within 5 and a core within 12, in any sector', () => {
  for (const [size, most] of [['small', 2.5], ['big', 5], ['core', 12]]) {
    const took = STOOD[size].half.map((n) => (n - 1) * gunOf('half').period);
    assert.ok(took.every((t) => t <= most), `${size}: ${took}`);
  }
});

/** The seconds `gun` needs through the rogues' cruiser's own hull of sector 8, hardening or `bare`, when it is on it for `on` seconds of every `of`. */
function through(gun, bare, on = 1, of = 1) {
  const full = HULL * difficulty(8).hull, s = partHold('sheath', full, 8);
  let hull = full, t = 0, n = 0;
  for (; hull > 0; t += DT) {
    assert.ok(t < 900);
    if (t >= n * gun.period) {
      if (t % of < on) hull -= bare ? gun.damage : harden(s, gun.damage);
      n++;
    }
    stepStaying(s, DT);
  }
  return t;
}

test('the rogues\' cruiser\'s hull holds against strong blows and leaves weaker gear as it was: on it for 1 s in 4 the half-upgraded ship is hardly slower, the full one half as slow again', () => {
  const [full, half] = ['full', 'half'].map((ship) => [1, 4, 2].map((of) => ['', 'bare'].map((bare) => through(gunOf(ship), bare, 1, of)))), said = JSON.stringify({ full, half });
  assert.ok(half[1][0] <= half[1][1] * 1.05, said);
  assert.ok(half[2][0] <= half[2][1] * 1.4, said); // on it for 1 s in 2
  assert.ok(half[0][0] <= half[0][1] * 3, said); // (and never off it at all, which no fight allows)
  for (const i of [0, 1]) {
    assert.ok(full[i][0] >= 1.4 * full[i][1], said);
    assert.ok(full[i][0] <= half[i][0] + DT, said);
  }
  assert.ok(full[0][0] >= 3 * full[0][1], said);
});

test('a missile of 90 takes a third of a small part or more', () => {
  for (const s of SECTORS) {
    const { first } = RANGES.get(s).fire(RANGES.get(s).parts.small, { damage: 90, period: 1, kind: 'explosive' });
    assert.ok(first >= 1 / 3, `${s}: ${first}`);
  }
});

test('parts that harden make nothing anew, hit or cooling', () => {
  const holds = Object.keys(SIZES).map((role) => partHold(role, 300, 5));
  assert.ok(madeBy((i) => { for (const s of holds) { if (i % 20 === 0) harden(s, 40); stepStaying(s, DT); } }) < 0.1);
});

test('what shows is what is so: a part reads as hard as the share of the next point of damage it refuses, in a sector where it hardens in part too', () => {
  for (const sector of [4, 5, FADES.whole]) {
    const s = partHold('walkerknee', 1000, sector);
    for (let i = 0; i < 50; i++) harden(s, 100);
    const reads = hardness(s), point = 1e-4, passed = harden({ ...s }, point) / point;
    assert.ok(Math.abs(1 - passed - reads) < 1e-4, `sector ${sector}: reads ${reads}, refuses ${1 - passed}`);
    assert.ok(reads > 0.5, `sector ${sector}: ${reads}`);
  }
});
