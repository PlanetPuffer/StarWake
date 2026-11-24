import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACE_SUPPORT, KITS, planKit } from '../src/sim/kits.js';
import { planWaves } from '../src/sim/run.js';
import { createRng } from '../src/core/rng.js';

test("the kits: each kit role's roster primary and secondaries", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(KITS)), {
    dart: { primary: ['pulse'], secondaries: ['mines', 'flak'] },
    strafer: { primary: ['pulse', 'scatter'], secondaries: ['seeker', 'emp', 'flak'] },
    gunboat: { primary: ['rail', 'pulse'], secondaries: ['swarm', 'seeker', 'flak'] },
    sniper: { primary: [], secondaries: ['lance', 'mines'] },
    frigate: { primary: [], secondaries: ['seeker', 'swarm'] },
    minelayer: { primary: [], secondaries: ['flak', 'emp'] },
    rammer: { primary: [], secondaries: ['mines', 'emp'] },
    shielder: { primary: [], secondaries: ['emp'] },
  });
  assert.ok(Object.isFrozen(KITS) && Object.values(KITS).every(Object.isFrozen));
});

test("an elite's kit is one secondary from its row at level 1; an ace's two from a wider row at level 3", () => {
  assert.deepEqual(planKit(createRng(9), 'strafer'), planKit(createRng(9), 'strafer'), 'not seeded');
  const rng = createRng(4);
  const wide = (role) => new Set([...KITS[role].secondaries, ...KITS.strafer.secondaries, ...KITS.gunboat.secondaries]);
  for (let i = 0; i < 200; i++) {
    for (const role of Object.keys(KITS)) {
      const elite = planKit(rng, role);
      assert.equal(elite.level, 1);
      assert.equal(elite.secondaries.length, 1);
      assert.ok(KITS[role].secondaries.includes(elite.secondaries[0]), `${role}: ${elite.secondaries}`);
      assert.equal(elite.primary, KITS[role].primary.length ? elite.primary : null);
      if (elite.primary) assert.ok(KITS[role].primary.includes(elite.primary));
      const ace = planKit(rng, role, true);
      assert.equal(ace.level, 3);
      assert.equal(ace.secondaries.length, 2);
      assert.notEqual(ace.secondaries[0], ace.secondaries[1]);
      for (const s of ace.secondaries) assert.ok(wide(role).has(s), `${role} ace: ${s}`);
    }
  }
  assert.equal(planKit(rng, 'jelly'), null, 'a creature carries no kit');
  assert.equal(planKit(rng, 'carrier'), null, 'nor a boss');
});

test('kits ride on the elite and ace groups, from their own fork: the waves themselves do not change', () => {
  for (const twist of ['elite', 'bounty']) {
    for (const s of [3, 5, 8]) {
      const plain = planWaves(createRng(7), s, 'belt', { twist });
      const kitted = planWaves(createRng(7), s, 'belt', { twist, kitRng: createRng(70) });
      const strip = (waves) => waves.map((w) => w.map(({ kit, ...g }) => g));
      assert.deepEqual(strip(kitted), plain, `${twist} ${s}`);
      for (const g of kitted.flat()) {
        const kin = Boolean(g.elite || g.ace) && Object.hasOwn(KITS, g.role);
        assert.equal(Boolean(g.kit), kin, `${twist} ${s}: ${g.role}`);
        if (g.kit) assert.equal(g.kit.level, g.ace ? 3 : 1);
      }
      assert.ok(kitted.flat().some((g) => g.kit), `${twist} ${s}: no kit at all`);
    }
  }
});

test("an ace also draws a support item, after its secondaries; an elite carries none", () => {
  assert.deepEqual(ACE_SUPPORT, ['repair', 'overdrive', 'bulwark', 'nova']);
  const rng = createRng(11), seen = new Set();
  for (let i = 0; i < 300; i++) {
    for (const role of Object.keys(KITS)) {
      assert.equal(planKit(rng, role).support, null, `${role}: an elite's support`);
      const ace = planKit(rng, role, true);
      assert.ok(ACE_SUPPORT.includes(ace.support), `${role}: ${ace.support}`);
      if (!KITS[role].primary.length) assert.notEqual(ace.support, 'overdrive', `${role} has no primary to drive`);
      seen.add(ace.support);
    }
  }
  assert.equal(seen.size, ACE_SUPPORT.length, 'every item is drawn');
  // drawn last: the primary and secondaries are the draws they were without it
  const a = createRng(5), b = createRng(5);
  const ace = planKit(a, 'gunboat', true);
  const primary = b.pick(KITS.gunboat.primary);
  const pool = [...new Set([...KITS.gunboat.secondaries, ...KITS.strafer.secondaries, ...KITS.gunboat.secondaries])];
  const first = b.pick(pool);
  const second = b.pick(pool.filter((id) => id !== first));
  assert.deepEqual([ace.primary, ...ace.secondaries], [primary, first, second]);
});
