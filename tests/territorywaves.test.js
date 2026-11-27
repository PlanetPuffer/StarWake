// Who is in a sector's waves, by who holds it (the sides design, §3): every group flies for a side, a front line's
// waves are larger, a border's groups come from both its sides, and a rogue raid joins some sectors mid-way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { BORDER_SHARE, FRONT_BASE, FRONT_STEP, OPEN_RAID_ODDS, RAID_FROM, RAID_ODDS, RAID_SIZE, WAVE_WEIGHT, planWaves, roleMix, waveSize } from '../src/sim/run.js';

const T = {
  rival: { kind: 'rival', sides: ['hegemony'], wing: 0 },
  front: { kind: 'yours', sides: ['hegemony'], wing: 3 },
  border: { kind: 'border', sides: ['hegemony', 'rogue'], wing: 0 },
  open: { kind: 'open', sides: ['rogue'], wing: 0 },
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

test("a front line's waves are 1 + FRONT_BASE + FRONT_STEP a wingman times a solo sector's", () => {
  assert.ok(FRONT_BASE > 0 && FRONT_STEP > 0);
  for (let seed = 0; seed < 30; seed++) {
    for (const wing of [2, 3, 4]) {
      plain(plan(seed, 4, 'belt', { ...T.front, wing })).forEach((w, i) => assert.equal(weight(w), Math.round((1 + FRONT_BASE + FRONT_STEP * wing) * waveSize(4, i)), `seed ${seed} wave ${i}`));
    }
    plain(plan(seed, 4, 'belt', T.rival)).forEach((w, i) => assert.equal(weight(w), waveSize(4, i)));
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
