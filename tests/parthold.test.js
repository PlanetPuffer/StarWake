// Parts that harden by their size (sim/parthold.js), and the world giving each its hold where it is given its hull. The rule itself is staying.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { createPrimary, primaryShot } from '../src/sim/guns.js';
import { multiplier } from '../src/sim/matchups.js';
import { HULL } from '../src/sim/roguecruiser.js';
import { difficulty } from '../src/sim/run.js';
import { FADES, PART_HOLDS, SIZES, partHold, toughenPart } from '../src/sim/parthold.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { applyDamage, createDamageable } from '../src/sim/damage.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { CRUISER_PLANS, PART_ROLES } from '../src/gen/cruiserplan.js';
import { CRESCENT_PLAN, PART_ROLES as CRESCENT_ROLES } from '../src/gen/crescentplan.js';
import { TOUGH } from '../src/sim/cruiserwave.js';
import { harden, hardness, stepStaying } from '../src/sim/staying.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { controls, DT } from './simkit.js';
import { GEARS, geared } from './gearkit.js';
import { raidSector, watch } from './capitalkit.js';
import { madeBy } from './madekit.js';
import { far, ground, hold, strike } from './walkerkit.js';
import { beside, sea, until } from './diverkit.js';
import { openSky } from './fortkit.js';
import { meet } from './bargelinekit.js';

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
  const holds = Object.entries(SIZES).filter(([, size], i, all) => all.findIndex((r) => r[1] === size) === i).map(([role]) => partHold(role, 300, 5)); // (one of each size)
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

/** The hull each part of the two navies' cruisers of an ordinary sector, the Crescent, a capital, a diving warship and a sky fortress has, before the sector's scale: `[name, role, hull]`. */
const AFLOAT = [
  ...Object.entries(CRUISER_PLANS).flatMap(([id, plan]) => plan.parts.map((p) => [`${id} ${p.kind}`, PART_ROLES[p.kind], p.hull * (p.vital ? TOUGH[id] : 1)])),
  ...CRESCENT_PLAN.parts.map((p) => [`crescent ${p.kind}`, CRESCENT_ROLES[p.kind], p.hull]),
  ...['pdturret', 'terracegun', 'bay', 'engine', 'emitter', 'firenode', 'coolant', 'root', 'divergun', 'divercore', 'fortfan', 'fortgun', 'fortcore'].map((role) => [role, role, ROLE_STATS[role].hull]),
];
/** The shots `ship`'s own gun needs for a part of `role` and `hull` in sector `s`, whole and cool, and the seconds they take. */
function shotsAt(role, hull, s, ship) {
  const gun = gunOf(ship), cls = ROLE_STATS[role].class, k = difficulty(s).hull, dmg = createDamageable({ hull: hull * k, shield: ROLE_STATS[role].shield * k });
  dmg.staying = partHold(role, dmg.hullMax, s);
  let n = 0, t = 0;
  for (; !dmg.dead; t += DT) {
    if (t >= n * gun.period) { applyDamage(dmg, gun.damage, { shield: multiplier(gun.kind, 'shield'), hull: multiplier(gun.kind, cls) }); n++; }
    if (dmg.staying) stepStaying(dmg.staying, DT);
  }
  return { n, t };
}

test('a fully upgraded ship\'s slugs, for every part of a cruiser, the Crescent, a capital, a diving warship and a sky fortress: from sector 6 none falls to fewer than 4, a core stands 20 or more and nothing else over 8; up to sector 3 as few as ever', () => {
  for (const [name, role, hull] of AFLOAT) {
    assert.ok(SIZES[role], name);
    const its = SECTORS.map((s) => shotsAt(role, hull, s, 'full').n), [least, most] = SIZES[role] === 'heart' ? [20, 25] : [role === 'root' ? 4 : 5, 8];
    assert.ok(its.slice(4).every((n) => n >= least && n <= most), `${name}: ${its}`);
    for (let i = 1; i < its.length; i++) assert.ok(its[i] >= its[i - 1], `${name}: ${its}`);
  }
});

// Why 4 and 9: the slowest part and the slowest core took the half-upgraded ship 3.6 s (a capital's fire node) and 8.7 (a diver's) in sector 10 before any of them hardened, and still do. So nothing may come to take it
// longer than what was slowest already; and 9 s is how long a diving warship's lids stay open (diverfight.js ROUND), so one opening of steady fire is still enough for its core.
test('weaker gear on the same parts: half upgraded, under 4 s of steady fire and 9 for a core, and never quicker than the full ship', () => {
  for (const [name, role, hull] of AFLOAT) for (const s of SECTORS) {
    const [full, half, stock] = SHIPS.map((ship) => shotsAt(role, hull, s, ship).t);
    assert.ok(half <= (SIZES[role] === 'heart' ? 9 : 4), `${name} ${s}: ${half}`);
    assert.ok(full <= half + DT && half <= stock + DT, `${name} ${s}: ${[full, half, stock]}`);
  }
});

test('a part tougher than its plan keeps a hold of its new hull, and of what was left of it', () => {
  const dmg = createDamageable({ hull: 100 });
  dmg.staying = partHold('engine', 100, 8);
  dmg.hull = 50;
  toughenPart(dmg, 1.5);
  assert.deepEqual([dmg.hull, dmg.hullMax], [75, 150]);
  assert.deepEqual(dmg.staying, partHold('engine', 150, 8));
  const bare = createDamageable({ hull: 100 });
  toughenPart(bare, 2);
  assert.deepEqual([bare.hull, bare.hullMax, bare.staying], [200, 200, null]);
});

/** In sector 8, one ship of every kind whose parts harden, come in: the sim and what of it is shot at, by role. */
const AWAY = new Vector3(0, 0, -1), EIGHT = { number: 8, curve: 8, boss: null, stage: 'space', planet: false, hull: null, score: 0, slot: 0 };
const WAYS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]].map((v) => new Vector3(...v)); // from any side till one is clear
const space = () => createSim({ seed: 3, sector: EIGHT, environment: 'belt', tuning: { ...TUNING_DEFAULTS }, ...geared('full') });
const KINDS = {
  'a cruiser': ['breech', () => { const sim = space(); return [sim, sim.callCruiser('bombard', AWAY).parts]; }],
  'the Crescent': ['linewinch', () => { const sim = space(); return [sim, sim.callCrescent(AWAY).parts]; }],
  'a capital': ['engine', () => { const sim = raidSector(3, 8); watch(sim, 20, () => sim.capitals[0]?.arrival <= 0); return [sim, sim.capitals[0].parts]; }],
  'a destroyer': ['destroyerhegemony', () => { const sim = space(); return [sim, [sim.spawnEnemy('destroyerhegemony', sim.player.flight.position.clone().addScaledVector(AWAY, 900), undefined, 3, { side: 'hegemony' })]]; }],
  'a diving warship': ['divergun', () => { const sim = sea(); until(sim, (s) => !s.diver.under, beside(sim, 900)); return [sim, sim.enemies.filter((e) => sim.diver.has(e))]; }],
  'a sky fortress': ['fortfan', () => { const sim = openSky(); return [sim, sim.enemies.filter((e) => sim.fort.has(e))]; }],
  'a great walker': ['walkerknee', () => { const sim = ground({ number: 8 }); return [sim, sim.walker.knees]; }],
  'the prison barge': ['catchbeam', () => { const { sim, boss } = meet(new Vector3(0, 400, 900), { before: (s) => { s.sector = 8; } }); return [sim, boss.parts]; }],
  'the rogues\' cruiser': ['sheathpoint', () => { const sim = space(); sim.callRogueCruiser(8); return [sim, sim.waveCruiser.parts]; }],
  'its hull': ['sheath', () => { const sim = space(); sim.callRogueCruiser(8); return [sim, [sim.waveCruiser]]; }],
};

for (const [kind, [role, come]] of Object.entries(KINDS)) {
  test(`${kind} hardens under your fire alone: what a wingman lands passes whole and heats nothing, on a part you have hardened as on a cool one`, () => {
    const [sim, parts] = come(), part = parts.find((p) => p.role === role), { dmg } = part, s = dmg.staying, shot = dmg.hullMax * 0.6; // (over what it lets through at once)
    assert.ok(s && s.full === dmg.hullMax, kind);
    part.arrival = 0;
    part.forWing = true; // (what stands on the ground is a wingman's once you have hit it: groundwar.js)
    const hit = (owner) => {
      Object.assign(dmg, { hull: dmg.hullMax, shield: 0 });
      for (const way of [part.mount?.up ?? WAYS[0], ...WAYS]) {
        sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(way, part.radius + 4), vel: way.clone().multiplyScalar(-400), damage: shot, owner, life: 1, radius: 0.6 });
        for (let t = 0; t < 1 && dmg.hull === dmg.hullMax; t += DT) sim.step(DT, controls(sim));
        sim.projectiles.forEachActive((b) => sim.projectiles.kill(b)); // (one that missed)
        if (dmg.hull < dmg.hullMax) break;
      }
      assert.ok(dmg.hull < dmg.hullMax, `${kind}: no shot of ${owner} met it`);
      return dmg.hullMax - dmg.hull;
    };
    hit('player'); // (what stands at its work turns to fight, and only then does a wingman hurt it)
    dmg.staying = null;
    const bare = hit('wing'), near = (did) => Math.abs(did / bare - 1) < 0.01;
    dmg.staying = Object.assign(s, { heat: 0, spare: 0 }); // cool, with nothing of its free share left to hide it
    const cool = hit('wing');
    assert.ok(near(cool) && s.heat === 0, `${kind}, cool: ${cool / bare} ${s.heat}`);
    const yours = hit('player'), warm = s.heat;
    assert.ok(yours < 0.8 * bare && warm > 0, `${kind}: ${yours / bare}`);
    const his = hit('wing');
    assert.ok(near(his) && s.heat < warm, `${kind}, warm: ${his / bare}`);
  });
}
