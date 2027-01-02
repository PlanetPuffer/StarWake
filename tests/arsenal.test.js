import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, LEVELLED_IDS, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, statsFor } from '../src/sim/arsenal.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { STRUCTURES } from '../src/gen/sites.js';

// The spec's tables (docs/superpowers/specs/2026-11-19-arsenal-design.md), level 1 then level 5.
const SPEC = {
  seeker: [{ lockTime: 0.8, damage: 45, charges: 2, recharge: 5 }, { lockTime: 0.4, damage: 90, charges: 4, recharge: 3 }],
  swarm: [{ targets: 3, damage: 12, charges: 1, recharge: 9, cone: 30, paintInterval: 0.25, perTarget: 2 }, { targets: 6, damage: 20, charges: 2, recharge: 6 }],
  // docs/superpowers/specs/2026-11-25-lance-rework-design.md
  lance: [
    { chargeTime: 1.2, overchargeTime: 1.5, overcharge: 2, damage: 360, charges: 1, recharge: 8 },
    { chargeTime: 0.7, overchargeTime: 1, overcharge: 2, damage: 660, charges: 1, recharge: 5 },
  ],
  // the new primaries design, §4: fewer, bigger shells, a wider blast, slower back, the same damage a second on a ship caught
  flak: [{ damage: 48, blast: 42, fuse: 15, charges: 2, recharge: 4, range: 400, speed: 260 }, { damage: 110, charges: 3, recharge: 3 }],
  mines: [{ damage: 50, blast: 25, fuse: 18, armTime: 0.5, mineLife: 30, maxLive: 6, reach: 160, speed: 110, accel: 120, chase: 6, charges: 3, recharge: 4 }, { damage: 70, charges: 5, recharge: 2.5 }],
  emp: [{ radius: 150, stun: 2, charges: 1, recharge: 18 }, { radius: 250, stun: 4, charges: 1, recharge: 11 }],
  // docs/superpowers/specs/2026-11-20-flares-and-penetration-design.md
  penetrator: [
    { lockTime: 0.9, damage: 20, charges: 1, recharge: 8, breachFactor: 1.4, breachTime: 8, chain: 3, chainReach: 150, linkFactor: 1.2 },
    { lockTime: 0.5, damage: 35, charges: 2, recharge: 5, breachFactor: 1.6, breachTime: 14, chain: 6, chainReach: 250, linkFactor: 1.2 },
  ],
};

test("every secondary's level 1 and level 5 stats match the spec", () => {
  assert.deepEqual([...SECONDARY_IDS].filter((id) => !ITEMS[id].side).sort(), Object.keys(SPEC).sort()); // side gear: tests/sidegear.test.js
  for (const [id, [l1, l5]] of Object.entries(SPEC)) {
    const a = statsFor(id, 1), b = statsFor(id, 5);
    for (const [k, v] of Object.entries(l1)) assert.equal(a[k], v, `${id} level 1 ${k}`);
    for (const [k, v] of Object.entries(l5)) assert.equal(b[k], v, `${id} level 5 ${k}`);
  }
});

test('the lance at level 3 sits halfway: 510 damage, 0.95 s to charge, 1.25 s more to overcharge, 6.5 s to recharge', () => {
  const st = statsFor('lance', 3);
  for (const [k, v] of Object.entries({ damage: 510, chargeTime: 0.95, overchargeTime: 1.25, recharge: 6.5 })) assert.ok(Math.abs(st[k] - v) < 1e-9, `${k}: ${st[k]}`);
});

// Arsenal II: primaries, shields and modules (plan docs/superpowers/plans/2026-11-19-arsenal-2.md, Task 1).
const SPEC_II = {
  pulse: [{ rate: 8, damage: 10 }, { rate: 12, damage: 16 }],
  // docs/superpowers/specs/2026-12-10-weapons-nightjar-design.md §2
  scatter: [{ pellets: 8, cone: 5, rate: 2.2, damage: 6, range: 300, close: 6.8, closeTo: 150, longRange: 400, longShare: 0.5, refill: 1 }, { rate: 3, damage: 9, close: 12 }],
  rail: [{ rate: 1.4, damage: 55, pierce: 2 }, { rate: 2, damage: 90, pierce: 4 }],
  // docs/superpowers/specs/2026-12-07-new-primaries-design.md §2
  arccaster: [{ rate: 6, damage: 8, leaps: 2, leap: 120, speed: 4000, range: 350, falloff: 0.75 }, { rate: 8, damage: 13.5, leaps: 4, leap: 160 }],
  ricochet: [{ rate: 2.4, damage: 29.5, bounces: 1, speed: 900, range: 820, bounceReach: 260, bounceCone: 120, bounceShare: 0.7, bounceLife: 0.4 }, { rate: 3, damage: 55, bounces: 2 }],
  needlegun: [{ rate: 12, damage: 6.9, turn: 0.6, speed: 480, range: 420, seekCone: 25 }, { rate: 16, damage: 12.4, turn: 0.9 }],
  standard: [{ capacity: 50, regenDelay: 3, regenRate: 15 }, { capacity: 80, regenRate: 22 }],
  rapid: [{ capacity: 35, regenDelay: 1.2, regenRate: 25 }, { capacity: 55, regenRate: 35 }],
  bulwark: [{ capacity: 90, regenDelay: 5, regenRate: 10 }, { capacity: 140, regenRate: 15 }],
  nova: [{ capacity: 45, novaRadius: 40, novaDamage: 40 }, { capacity: 70, novaDamage: 80 }],
  cloak: [{ duration: 4, cooldown: 20 }, { duration: 7, cooldown: 12 }],
  repair: [{ amount: 25, duration: 3, cooldown: 30 }, { amount: 50, cooldown: 20 }],
  overdrive: [{ duration: 5, cooldown: 25, rateMul: 1.6, damageMul: 1.25 }, { duration: 8, cooldown: 15 }],
  drone: [{ duration: 15, cooldown: 30 }, { duration: 25, cooldown: 20 }],
  flares: [{ count: 6, cooldown: 18, burn: 4, seek: 250, touch: 4, duration: 0, damage: 12 }, { count: 12, cooldown: 10, burn: 6, seek: 350 }],
};

test("every primary, shield and module's level 1 and level 5 stats match the spec", () => {
  for (const [id, [l1, l5]] of Object.entries(SPEC_II)) {
    const a = statsFor(id, 1), b = statsFor(id, 5);
    for (const [k, v] of Object.entries(l1)) assert.equal(a[k], v, `${id} level 1 ${k}`);
    for (const [k, v] of Object.entries(l5)) assert.equal(b[k], v, `${id} level 5 ${k}`);
  }
});

test('the id lists hold every item of their kind once, in catalogue order', () => {
  assert.deepEqual(PRIMARY_IDS, ['pulse', 'scatter', 'rail', 'needlegun', 'arccaster', 'ricochet', 'beamcarbine', 'massdriver', 'acidsprayer']);
  assert.deepEqual(SHIELD_IDS, ['standard', 'rapid', 'bulwark', 'nova', 'refractor']);
  assert.deepEqual(MODULE_IDS, ['cloak', 'repair', 'overdrive', 'drone', 'flares']);
  assert.deepEqual(SECONDARY_IDS, ['seeker', 'penetrator', 'swarm', 'lance', 'flak', 'mines', 'emp', 'siegemortar', 'sporepod']);
  for (const id of Object.keys(ITEMS)) assert.ok(typeof ITEMS[id].name === 'string' && typeof ITEMS[id].blurb === 'string', id);
});

test('levels in between move monotonically from level 1 to level 5', () => {
  for (const id of LEVELLED_IDS) {
    for (const k of Object.keys(ITEMS[id].l1)) {
      const vals = [1, 2, 3, 4, 5].map((lv) => statsFor(id, lv)[k]);
      const up = vals[4] >= vals[0];
      for (let i = 1; i < 5; i++) assert.ok(up ? vals[i] >= vals[i - 1] : vals[i] <= vals[i - 1], `${id} ${k}: ${vals}`);
    }
  }
});

test('counts are whole numbers at every level', () => {
  for (const id of Object.keys(ITEMS)) {
    for (let lv = 1; lv <= 5; lv++) {
      const s = statsFor(id, lv);
      for (const k of ['charges', 'targets', 'perTarget', 'maxLive', 'pierce', 'pellets']) if (k in s) assert.ok(Number.isInteger(s[k]), `${id} ${k} at ${lv}`);
    }
  }
});

test('statsFor clamps the level and rejects an unknown id', () => {
  assert.deepEqual(statsFor('seeker', 9), statsFor('seeker', 5));
  assert.deepEqual(statsFor('seeker', 0), statsFor('seeker', 1));
  assert.deepEqual(statsFor('seeker', 'x'), statsFor('seeker', 1));
  assert.throws(() => statsFor('railgun', 1), /unknown item/);
});

test('the penetration missile is a kinetic lock-on, and a flare count rounds to whole flares', () => {
  assert.equal(ITEMS.penetrator.damageKind, 'kinetic');
  assert.equal(ITEMS.penetrator.use, 'lock');
  assert.equal(statsFor('flares', 2).count, 8);
});

test('the bosses, their parts (not an Ironmaw\'s flying shock machines), a capital ship\'s and a cruiser\'s parts, a destroyer, the ground targets and defenses, a great walker\'s parts, the hostile satellites and the silo are big; nothing else is', () => {
  const big = ['sheath', 'sheathfin', 'sheathgun', 'sheathpoint', 'sheathpeak', 'sheathengine', 'reactor', 'flagdrone', 'rivalsat', 'satdish', 'satheart', 'vehicle', 'crawlerrack', 'crawlergun', 'walkerknee', 'walkergun', 'walkercore', 'divergun', 'divercore', 'fortfan', 'fortgun', 'fortcore', 'carrier', 'dreadnought', 'ghost', 'falseghost', 'nose', 'drive', 'veilmast', 'tailgun', 'devilfish', 'rayhorn', 'raywing', 'raytail', 'greatgate', 'gatebow', 'gategun', 'gatehood', 'gatehorn', 'gatepetal', 'gateeye', 'gateheart', 'ovarch', 'prism', 'ironmaw', 'capacitor', 'launcher', 'gear', 'scrap', 'turret', 'deckgun', 'hangar', 'vent', 'broadside', 'slab', 'rack', 'core', 'bridge', 'arsenal', 'frame', 'hatch', 'rockets', 'stormfort', 'stormcoil', 'speargun', 'barge', 'rocketdrum', 'catchbeam', 'scrapbank', 'organ', 'organgun', 'organsat', 'organbay', 'plate', 'gland', 'maelstrom', 'clamp', 'reflector', 'lancer', 'guard', 'splinter', 'generator', 'airfield', 'flak', 'hive', 'spitter', 'eggsac', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'popup', 'flakbattery', 'fieldgun', 'rocketcarrier', 'repairrig', 'smokegun', 'burner', 'truck', 'railcar', 'crawler', 'relay', 'tender', 'pdturret', 'terracegun', 'bay', 'engine', 'emitter', 'firenode', 'coolant', 'lampgun', 'breech', 'recoilram', 'keellens', 'linewinch', 'crescent', 'sterngate', 'hornpeak', 'sterndrive', 'coupling', 'forge', 'root', 'droneswarm', 'commanddrone', 'vigil', 'bombard', 'destroyerhegemony', 'destroyercompact'];
  for (const role of Object.keys(ROLE_STATS)) assert.equal(ROLE_STATS[role].big === true, big.includes(role), role);
  for (const kind of Object.keys(STRUCTURES)) assert.equal(STRUCTURES[kind].big === true, kind === 'silo', kind);
});

test("the flak cannon's retune keeps its damage a second on a ship caught: a shell a recharge, as before (the new primaries design, §4)", () => {
  const before = { 1: 30 / 2.5, 5: 55 / 1.5 };
  for (const level of [1, 5]) {
    const st = statsFor('flak', level);
    assert.ok(Math.abs(st.damage / st.recharge - before[level]) / before[level] < 1e-3, `level ${level}: ${st.damage / st.recharge}`);
  }
  for (const level of [2, 3, 4]) { // damage and recharge interpolate apart: within about 6% (6.2% at level 3)
    const st = statsFor('flak', level), was = (30 + (55 - 30) * (level - 1) / 4) / (2.5 - (level - 1) / 4);
    assert.ok(Math.abs(st.damage / st.recharge / was - 1) <= 0.065, `level ${level}: ${(st.damage / st.recharge).toFixed(2)} against ${was.toFixed(2)}`);
  }
});

test("the Needle gun: kinetic, any side's from rank 1, the pulse blasters' damage a second in lighter darts (the new primaries design, §2)", () => {
  const n = ITEMS.needlegun;
  assert.equal(n.kind, 'primary');
  assert.equal(n.damageKind, 'kinetic');
  assert.equal(n.side, undefined);
  assert.equal(n.rank, 1);
  const dps = (id, l) => statsFor(id, l).rate * statsFor(id, l).damage;
  assert.ok(Math.abs(dps('needlegun', 1) - 82.8) < 1e-9 && Math.abs(dps('needlegun', 5) - 198.4) < 1e-9);
  assert.ok(statsFor('needlegun', 5).damage < statsFor('pulse', 5).damage, 'each dart lighter than a pulse bolt');
});
