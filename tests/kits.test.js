import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACE_SHIELDS, KITS, KIT_MODULES, planKit } from '../src/sim/kits.js';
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

test("a kit is one primary (a gun role's), one secondary and one module: an elite's at level 1, an ace's from a wider row at level 3", () => {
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
      assert.equal(ace.secondaries.length, 1, 'one secondary at any time');
      assert.ok(wide(role).has(ace.secondaries[0]), `${role} ace: ${ace.secondaries}`);
      for (const kit of [elite, ace]) {
        assert.ok(KIT_MODULES.includes(kit.module), `${role}: ${kit.module}`);
        if (!kit.primary) assert.notEqual(kit.module, 'overdrive', `${role} has no primary to drive`);
      }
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

test("an ace also carries a shield, a bulwark or a nova; an elite carries none; every module and shield is drawn", () => {
  assert.deepEqual(KIT_MODULES, ['flares', 'repair', 'overdrive']);
  assert.deepEqual(ACE_SHIELDS, ['bulwark', 'nova']);
  const rng = createRng(11), modules = new Set(), shields = new Set();
  for (let i = 0; i < 300; i++) {
    for (const role of Object.keys(KITS)) {
      const elite = planKit(rng, role), ace = planKit(rng, role, true);
      assert.equal(elite.shield, null, `${role}: an elite's shield`);
      assert.ok(ACE_SHIELDS.includes(ace.shield), `${role}: ${ace.shield}`);
      modules.add(elite.module).add(ace.module);
      shields.add(ace.shield);
    }
  }
  assert.equal(modules.size, KIT_MODULES.length);
  assert.equal(shields.size, ACE_SHIELDS.length);
});

test('a kit is drawn primary, secondary, module, then an ace\'s shield', () => {
  const a = createRng(5), b = createRng(5);
  const ace = planKit(a, 'gunboat', true);
  const primary = b.pick(KITS.gunboat.primary);
  const secondary = b.pick([...new Set([...KITS.gunboat.secondaries, ...KITS.strafer.secondaries, ...KITS.gunboat.secondaries])]);
  const module = b.pick(KIT_MODULES);
  const shield = b.pick(ACE_SHIELDS);
  assert.deepEqual(ace, { primary, secondaries: [secondary], module, shield, level: 3 });
  const c = createRng(6), d = createRng(6);
  const elite = planKit(c, 'frigate');
  const s = d.pick(KITS.frigate.secondaries);
  assert.deepEqual(elite, { primary: null, secondaries: [s], module: d.pick(KIT_MODULES.filter((id) => id !== 'overdrive')), shield: null, level: 1 });
});
