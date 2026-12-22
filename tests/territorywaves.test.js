// Who is in a sector's waves, by who holds it (the sides design, §3): every group flies for a side, a squadron's
// waves are larger (the sector mix), a border's groups come from both its sides, and a rogue raid joins some sectors mid-way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { PAIR_BASE, SQUADRON_BASE, SQUADRON_STEP, VETERAN_WAVE } from '../src/sim/sectormix.js';
import {
  ACE_ROLES, BLOOM_BODIES, FUSION_HOSTS, BORDER_SHARE, OPEN_RAID_ODDS, RAID_FROM, RAID_ODDS, RAID_SIZE, SKIMMER_SHOAL, WAVE_WEIGHT, bloomMix, planWaves, roleMix, waveCount, waveSize,
} from '../src/sim/run.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { PREY_ROLES } from '../src/sim/ai.js';

const T = {
  rival: { kind: 'rival', sides: ['hegemony'] },
  yours: { kind: 'yours', sides: ['hegemony'] },
  border: { kind: 'border', sides: ['hegemony', 'rogue'] },
  open: { kind: 'open', sides: ['rogue'] },
  bloom: { kind: 'rival', sides: ['bloom'] },
  bloomBorder: { kind: 'border', sides: ['hegemony', 'bloom'] },
};
const forks = (seed) => ({ eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'), sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid') });
const plan = (seed, s, env, territory, extra = {}) => planWaves(createRng(seed).fork('waves'), s, env, { ...forks(seed), territory, ...extra });
const weight = (groups) => groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);
const creature = (g) => ROLE_STATS[g.role].creature === true;
const plain = (waves) => waves.map((w) => w.filter((g) => !g.raid));

test('every group flies for a side: a creature the Bloom\'s, a raider the holder\'s', () => {
  for (let seed = 0; seed < 30; seed++) {
    for (const g of plan(seed, 5, 'nebula', T.rival).flat()) {
      if (g.raid || g.ace) continue;
      assert.equal(g.side, creature(g) ? 'bloom' : 'hegemony', `${g.role}`);
    }
  }
});

test("the sides change no one's role: a rival's space, a border's and open space plan the same roster as none, but for the raid", () => {
  for (let seed = 0; seed < 30; seed++) {
    const strip = (waves) => plain(waves).map((w) => w.map(({ side, ...g }) => g));
    const none = planWaves(createRng(seed).fork('waves'), 6, 'wrecks', { eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits') });
    for (const t of [T.rival, T.border, T.open]) assert.deepEqual(strip(plan(seed, 6, 'wrecks', t)), none, `${t.kind}`);
  }
});

test("each veteran of your squadron flying makes a squadron's waves VETERAN_WAVE larger, no more veterans than its places; a solo sector's never", () => {
  assert.ok(VETERAN_WAVE > 0);
  for (let seed = 0; seed < 30; seed++) {
    const mix = { kind: 'squadron', role: 'attack', wing: 2 };
    for (const veterans of [1, 2, 3]) {
      plain(plan(seed, 10, 'belt', T.rival, { mix, veterans })).forEach((w, i) => assert.equal(weight(w), Math.round((1 + PAIR_BASE + SQUADRON_STEP * 2 + VETERAN_WAVE * Math.min(veterans, 2)) * waveSize(10, i)), `seed ${seed} wave ${i}`));
    }
    assert.deepEqual(plan(seed, 10, 'belt', T.rival, { mix: { kind: 'solo' }, veterans: 2 }), plan(seed, 10, 'belt', T.rival, { mix: { kind: 'solo' } }));
  }
});

test("a squadron's waves, defence or attack, are 1 + SQUADRON_BASE (PAIR_BASE for a wing of two) + SQUADRON_STEP a wingman times a solo sector's", () => {
  assert.ok(SQUADRON_BASE > 0 && SQUADRON_STEP > 0);
  for (let seed = 0; seed < 30; seed++) {
    for (const wing of [2, 3, 4]) {
      for (const [territory, role] of [[T.yours, 'defence'], [T.rival, 'attack']]) {
        const mix = { kind: 'squadron', role, wing };
        plain(plan(seed, 4, 'belt', territory, { mix })).forEach((w, i) => assert.equal(weight(w), Math.round((1 + (wing === 2 ? PAIR_BASE : SQUADRON_BASE) + SQUADRON_STEP * wing) * waveSize(4, i)), `seed ${seed} wave ${i}`));
      }
    }
    plain(plan(seed, 4, 'belt', T.rival)).forEach((w, i) => assert.equal(weight(w), waveSize(4, i)));
    plain(plan(seed, 4, 'belt', T.yours, { mix: { kind: 'solo' } })).forEach((w, i) => assert.equal(weight(w), waveSize(4, i), 'who holds it sizes nothing'));
  }
});

test("a border's raider groups come from both its sides, BORDER_SHARE of them from its second", () => {
  const seen = { hegemony: 0, rogue: 0 };
  for (let seed = 0; seed < 60; seed++) {
    for (const g of plain(plan(seed, 4, null, T.border)).flat()) if (!g.ace) seen[g.side]++;
  }
  const all = seen.hegemony + seen.rogue;
  assert.ok(Math.abs(seen.rogue / all - BORDER_SHARE) < 0.04, JSON.stringify(seen));
});

test("a bounty's ace is a rogue in any territory", () => {
  for (const t of Object.values(T)) {
    for (let seed = 0; seed < 10; seed++) {
      const ace = plan(seed, 5, 'belt', t, { twist: 'bounty' }).flat().find((g) => g.ace);
      assert.equal(ace.side, 'rogue', t.kind);
    }
  }
});

test('a rogue raid: from RAID_FROM, in about RAID_ODDS of sectors, RAID_SIZE of raiders (no creatures) joining the middle wave last', () => {
  let raided = 0;
  const n = 1000;
  for (let seed = 0; seed < n; seed++) {
    assert.ok(!plan(seed, RAID_FROM - 1, 'nebula', T.rival).flat().some((g) => g.raid), 'none before RAID_FROM');
    const waves = plan(seed, 5, 'nebula', T.rival);
    const mid = Math.floor(waves.length / 2);
    waves.forEach((w, i) => { if (i !== mid) assert.ok(!w.some((g) => g.raid)); });
    const raid = waves[mid].filter((g) => g.raid);
    if (raid.length === 0) continue;
    raided++;
    assert.deepEqual(waves[mid].slice(-raid.length), raid, 'the raid comes last in its wave');
    assert.equal(weight(raid), RAID_SIZE);
    for (const g of raid) {
      assert.equal(g.side, 'rogue');
      assert.ok(!creature(g) && roleMix(5).some(([r]) => r === g.role), g.role);
      assert.ok(!g.elite && !g.lead && !g.kit, 'a raid is plain rogues');
    }
  }
  assert.ok(Math.abs(raided / n - RAID_ODDS) < 0.04, `${raided} of ${n}`);
});

test("open space, the rogues' own haunt, is raided more often: with OPEN_RAID_ODDS", () => {
  assert.ok(OPEN_RAID_ODDS > RAID_ODDS);
  const n = 1000;
  const raided = Array.from({ length: n }, (_, seed) => plan(seed, 5, 'nebula', T.open).flat().some((g) => g.raid)).filter(Boolean).length;
  assert.ok(Math.abs(raided / n - OPEN_RAID_ODDS) < 0.04, `${raided} of ${n}`);
});

test('a raid needs its stream: without one no sector is raided', () => {
  for (let seed = 0; seed < 50; seed++) assert.ok(!plan(seed, 6, null, T.rival, { raidRng: null }).flat().some((g) => g.raid));
});

// ---- Bloom space (the creature expansion, §4): an infestation, not a navy ----

test("Bloom space is the Bloom's alone: skimmers, creatures and fusions (its raider roles, each with a host), but for a rogue raid and a bounty's ace", () => {
  for (let seed = 0; seed < 60; seed++) {
    for (const g of plan(seed, 8, 'belt', T.bloom, { twist: seed % 2 ? 'bounty' : null }).flat()) {
      if (g.raid || g.ace) {
        assert.equal(g.side, 'rogue');
        assert.ok(!creature(g), g.role);
        continue;
      }
      assert.ok(creature(g) || FUSION_HOSTS.includes(g.host), `${g.role} in Bloom space, unfused`);
      assert.equal(g.host === undefined, creature(g), `${g.role}: a fusion's host is a raider role's alone`);
      assert.equal(g.side, 'bloom');
    }
  }
});

test('in Bloom space every creature may come, whatever the field: the skimmers and the seven, each from its sector', () => {
  const seen = (env) => new Set(Array.from({ length: 80 }, (_, seed) => plan(seed, 9, env, T.bloom)).flat(2).filter((g) => !g.raid && !g.ace).map((g) => g.role));
  const hunters = PREY_ROLES.filter((r) => r !== 'spore'); // a spore comes from a jelly's brood, as everywhere
  for (const env of ENVIRONMENTS) {
    const roles = seen(env);
    for (const role of hunters) assert.ok(roles.has(role), `${role} in Bloom space in a ${env}`);
  }
  assert.ok(!bloomMix(3).some(([r]) => r === 'veilwing'), 'a veilwing still only from its sector');
  assert.ok(Math.abs(bloomMix(9).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
});

test("more bodies than a human side's sector: its waves weigh BLOOM_BODIES as much, over the sector, and hold more ships", () => {
  assert.ok(BLOOM_BODIES > 1);
  const ships = (waves) => plain(waves).flat().reduce((n, g) => n + g.count, 0);
  let bloom = 0, rival = 0;
  for (let seed = 0; seed < 40; seed++) {
    for (const s of [4, 9]) {
      const waves = plain(plan(seed, s, 'nebula', T.bloom));
      const want = Math.round(BLOOM_BODIES * Array.from({ length: waveCount(s) }, (_, w) => waveSize(s, w)).reduce((a, b) => a + b, 0));
      assert.ok(Math.abs(waves.reduce((n, w) => n + weight(w), 0) - want) <= waveCount(s), `seed ${seed} sector ${s}`);
      bloom += ships(waves);
      rival += ships(plan(seed, s, 'nebula', T.rival));
    }
  }
  assert.ok(bloom > rival * 1.15, `${bloom} ships against ${rival}`);
});

test('uneven clumps, not even waves: its wave sizes swing seed to seed, its shoals are of uneven size, and groups come in clumps', () => {
  const firsts = new Set(), shoals = new Set();
  let clumps = 0, groups = 0;
  for (let seed = 0; seed < 60; seed++) {
    const waves = plain(plan(seed, 6, 'ringed', T.bloom));
    firsts.add(weight(waves[0]));
    for (const w of waves) {
      assert.ok(!w[0].clump, 'a wave opens on its own');
      for (const g of w) {
        groups++;
        if (g.clump) clumps++;
        if (g.role === 'skimmer') shoals.add(g.count);
      }
    }
  }
  assert.ok(firsts.size >= 4, `first waves weigh ${[...firsts]}`);
  for (let n = SKIMMER_SHOAL[0]; n <= SKIMMER_SHOAL[1]; n++) assert.ok(shoals.has(n), `a shoal of ${n}: ${[...shoals]}`);
  assert.ok(clumps > groups * 0.25 && clumps < groups * 0.75, `${clumps} of ${groups} groups clumped`);
  // A human side's waves are as even as ever: no clumps.
  assert.ok(!plan(3, 6, 'ringed', T.rival).flat().some((g) => g.clump));
});

test("a bounty's ace in Bloom space is a rogue, unfused, of a raider role its fusions fly", () => {
  for (let seed = 0; seed < 10; seed++) {
    const ace = plan(seed, 5, 'belt', T.bloom, { twist: 'bounty' }).flat().find((g) => g.ace);
    assert.equal(ace.side, 'rogue');
    assert.ok(ACE_ROLES.includes(ace.role), ace.role);
  }
});

test("a border with the Bloom: its Bloom raider groups are skimmer shoals or fusions, never a plain raider, about BORDER_SHARE of the raider groups", () => {
  let bloom = 0, all = 0;
  for (let seed = 0; seed < 80; seed++) {
    for (const g of plain(plan(seed, 8, null, T.bloomBorder)).flat()) {
      if (g.ace) continue;
      assert.ok(creature(g) ? g.side === 'bloom' : g.side === 'hegemony' ? g.host === undefined : g.side === 'bloom' && FUSION_HOSTS.includes(g.host), `${g.role} for ${g.side}`);
      const raider = g.role === 'skimmer' || g.host !== undefined || g.side === 'hegemony'; // a skimmer here is a raider group the Bloom took
      if (!raider) continue;
      all++;
      if (g.side === 'bloom') bloom++;
    }
  }
  assert.ok(Math.abs(bloom / all - BORDER_SHARE) < 0.05, `${(bloom / all).toFixed(3)} of the raider groups the Bloom's`);
});
