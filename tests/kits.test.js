import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACE_SHIELDS, ALLY_KIT, KIT_ALLY_LANDS, KIT_ALLY_PACK, KITS, KIT_DPS, KIT_GUN_FROM, KIT_LANDS, KIT_HOMING_ALLY, KIT_MODULES, KIT_NEW_GUNS, KIT_RATE, RANKED_GUNS, aceKitAt, gunsAtRank, gunsAtSector, gunsAtTier, kitShot, planKit } from '../src/sim/kits.js';
import { planWaves } from '../src/sim/run.js';
import { createRng } from '../src/core/rng.js';
import { ITEMS, statsFor } from '../src/sim/arsenal.js';
import { createPrimary, followOn } from '../src/sim/guns.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { rivalKit } from '../src/sim/pilots.js';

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

test("a kit is one primary (a gun role's), one secondary and one module: an elite's at level 1, an ace's from a wider row at its sector's (aces.test.js), one secondary to sector 9", () => {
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
      const ace = planKit(rng, role, aceKitAt(3));
      assert.equal(ace.level, 3);
      assert.equal(ace.secondaries.length, 1, 'one secondary in an early sector');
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
        if (g.kit) assert.equal(g.kit.level, g.ace ? aceKitAt(s).level : 1);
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
      const elite = planKit(rng, role), ace = planKit(rng, role, aceKitAt(3));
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
  const ace = planKit(a, 'gunboat', aceKitAt(3));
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

// The new primaries carried by the AI (docs/superpowers/specs/2026-12-07-new-primaries-design.md §6): each kit row that
// draws a primary may draw a new gun that suits its ship once the gun is open to it, the swap drawn last.

test('the new guns each kit row may draw (§6): the Needle gun for darts, strafers and wingmen, the Arc caster for strafers and wingmen, the Ricochet gun for gunboats and wingmen', () => {
  assert.deepEqual(RANKED_GUNS, ['needlegun', 'arccaster', 'ricochet']);
  assert.deepEqual(JSON.parse(JSON.stringify(KIT_NEW_GUNS)), { dart: ['needlegun'], strafer: ['needlegun', 'arccaster'], gunboat: ['ricochet'], wingman: ['needlegun', 'arccaster', 'ricochet'], rival: ['needlegun', 'arccaster', 'ricochet'] });
  for (const role of ['sniper', 'frigate', 'minelayer', 'rammer', 'shielder']) assert.equal(KIT_NEW_GUNS[role], undefined, `${role} has no primary`);
  for (const ids of Object.values(KIT_NEW_GUNS)) for (const id of ids) assert.ok(RANKED_GUNS.includes(id));
});

test('the gates: enemies from sector 6 + the gun\'s rank, allies at your rank, named pilots by tier', () => {
  assert.deepEqual({ ...KIT_GUN_FROM }, { needlegun: 7, arccaster: 9, ricochet: 11 });
  for (const id of RANKED_GUNS) assert.equal(KIT_GUN_FROM[id], 6 + ITEMS[id].rank);
  for (let s = 1; s <= 6; s++) assert.deepEqual(gunsAtSector(s), [], `sector ${s}`);
  assert.deepEqual(gunsAtSector(7), ['needlegun']);
  assert.deepEqual(gunsAtSector(8), ['needlegun']);
  assert.deepEqual(gunsAtSector(9), ['needlegun', 'arccaster']);
  assert.deepEqual(gunsAtSector(10), ['needlegun', 'arccaster']);
  assert.deepEqual(gunsAtSector(11), RANKED_GUNS);
  assert.deepEqual(gunsAtSector(15), RANKED_GUNS);
  assert.deepEqual(gunsAtRank(0), []);
  assert.deepEqual(gunsAtRank(1), ['needlegun']);
  assert.deepEqual(gunsAtRank(3), ['needlegun', 'arccaster']);
  assert.deepEqual(gunsAtRank(4), ['needlegun', 'arccaster']);
  assert.deepEqual(gunsAtRank(5), RANKED_GUNS);
  assert.deepEqual(gunsAtTier('rookie'), []);
  assert.deepEqual(gunsAtTier('regular'), RANKED_GUNS.filter((id) => ITEMS[id].rank <= 3), 'the Needle gun and the Arc caster');
  assert.deepEqual(gunsAtTier('veteran'), RANKED_GUNS);
});

test('with nothing open a kit is drawn byte for byte as before; with a gun open its first draws are the same and the swap comes last', () => {
  for (const role of [...Object.keys(KITS), 'wingman']) {
    for (let seed = 0; seed < 50; seed++) {
      for (const ace of role === 'wingman' ? [null] : [null, aceKitAt(3)]) {
        assert.deepEqual(planKit(createRng(seed), role, ace, []), planKit(createRng(seed), role, ace), `${role} ${seed}: nothing open`);
        const a = createRng(seed), b = createRng(seed);
        const plain = planKit(a, role, ace), open = planKit(b, role, ace, ['needlegun']);
        const row = role === 'wingman' ? ALLY_KIT.primary : KITS[role].primary;
        const extra = (KIT_NEW_GUNS[role] ?? []).filter((id) => id === 'needlegun');
        assert.deepEqual({ ...open, primary: plain.primary }, plain, `${role} ${seed}: only the primary may change`);
        if (row.length === 0 || extra.length === 0) { assert.deepEqual(open, plain); assert.equal(a.next(), b.next(), 'no draw'); continue; }
        assert.ok(open.primary === plain.primary || extra.includes(open.primary), `${role}: ${open.primary}`);
        const c = createRng(seed);
        planKit(c, role, ace);
        const swap = c.chance(extra.length / (row.length + extra.length)), gun = c.pick(extra);
        assert.equal(open.primary, swap ? gun : plain.primary, `${role} ${seed}: the swap`);
        assert.equal(b.next(), c.next(), 'two draws after the kit\'s own');
      }
    }
  }
});

test('over many kits every gun of a row and its open new guns is about equally likely', () => {
  for (const role of ['dart', 'strafer', 'wingman']) {
    const row = role === 'wingman' ? ALLY_KIT.primary : KITS[role].primary, guns = [...row, ...KIT_NEW_GUNS[role]];
    const rng = createRng(21), seen = Object.fromEntries(guns.map((id) => [id, 0])), N = 6000;
    for (let i = 0; i < N; i++) seen[planKit(rng, role, null, RANKED_GUNS).primary]++;
    for (const id of guns) assert.ok(Math.abs(seen[id] / N - 1 / guns.length) < 0.025, `${role} ${id}: ${(seen[id] / N).toFixed(3)}`);
  }
});

test('a gun opens only for a kit whose row lists it: a gunboat draws the Ricochet gun and never the Needle gun', () => {
  const rng = createRng(3);
  for (let i = 0; i < 300; i++) assert.ok(['rail', 'pulse', 'ricochet'].includes(planKit(rng, 'gunboat', null, RANKED_GUNS).primary), 'a gunboat took the Needle gun');
});

test("a kit fires the Ricochet gun at its damage budget over all it reaches (followOn) and its cut: an enemy's KIT_LANDS, an ally's KIT_ALLY_LANDS", () => {
  const gun = createPrimary('ricochet', 1), shot = { ...kitShot(gun, TUNING_DEFAULTS, 20) }, ally = kitShot(gun, TUNING_DEFAULTS, 20, 1, 0.5); // the gun's one shot, refilled
  assert.equal(shot.bounces, 1);
  assert.equal(shot.bounce.reach, 260);
  assert.equal(KIT_RATE.ricochet, undefined, 'at its own rate');
  assert.ok(Math.abs((shot.damage / shot.period) * followOn(gun.stats) * KIT_LANDS.ricochet - KIT_DPS * 20) < 1e-9);
  assert.ok(Math.abs((ally.damage / ally.period) * followOn(gun.stats) * KIT_ALLY_LANDS.ricochet * KIT_ALLY_PACK.ricochet - KIT_DPS * 20) < 1e-9);
  assert.equal(KIT_LANDS.ricochet, 1.25, 'measured: tests/elitewaves.test.js');
  assert.equal(KIT_ALLY_PACK.ricochet, 1.75, 'measured: tests/allyelites.test.js');
  assert.equal(KIT_ALLY_LANDS.ricochet, 1.37, 'measured: tests/tools/wingfire.mjs');
});

test('enemy kits draw the new gun from sector 7 only: sectors 1–6 plan as before', () => {
  const kits = (s) => planWaves(createRng(7), s, 'belt', { twist: 'elite', kitRng: createRng(70) }).flat().filter((g) => g.kit).map((g) => g.kit.primary);
  for (let s = 1; s <= 6; s++) assert.ok(!kits(s).includes('needlegun'), `sector ${s}`);
  let seen = false;
  for (let seed = 0; seed < 40 && !seen; seed++) {
    seen = planWaves(createRng(seed), 9, 'belt', { twist: 'elite', kitRng: createRng(seed + 100) }).flat().some((g) => g.kit?.primary === 'needlegun');
  }
  assert.ok(seen, 'no elite in sector 9 ever carried a Needle gun');
});

test("a rival's kit opens new guns by tier: a rookie's none, a regular's and a veteran's may", () => {
  const rookie = new Set(), regular = new Set(), veteran = new Set();
  for (let seed = 0; seed < 400; seed++) {
    rookie.add(rivalKit(seed, 'rookie').primary);
    regular.add(rivalKit(seed, 'regular').primary);
    veteran.add(rivalKit(seed, 'veteran').primary);
  }
  assert.ok(!rookie.has('needlegun'));
  assert.ok(regular.has('needlegun') && veteran.has('needlegun'));
});

test('a kit fires the Needle gun at half its rate (KIT_RATE), at its damage budget over KIT_LANDS', () => {
  assert.deepEqual({ ...KIT_RATE }, { needlegun: 0.5 });
  assert.ok(KIT_LANDS.needlegun >= 1, 'its homing lands more, never less');
  assert.equal(KIT_RATE.arccaster, undefined, 'the Arc caster at its own rate');
  const own = kitShot(createPrimary('needlegun', 1), TUNING_DEFAULTS, 20), pulse = kitShot(createPrimary('pulse', 1), TUNING_DEFAULTS, 20);
  const rate = 1 / own.period, gun = ITEMS.needlegun.l1.rate;
  assert.ok(Math.abs(rate - gun * KIT_RATE.needlegun) < 1e-9, `${rate} a second`);
  assert.ok(Math.abs(own.damage * rate * KIT_LANDS.needlegun - KIT_DPS * 20) < 1e-9);
  assert.ok(Math.abs(pulse.damage / pulse.period - KIT_DPS * 20) < 1e-9, 'every other gun as before');
});

test("a kit fires the Arc caster at its damage budget over all it reaches (followOn, the harness's number)", () => {
  const arc = createPrimary('arccaster', 1), shot = kitShot(arc, TUNING_DEFAULTS, 20);
  assert.ok(Math.abs(followOn(arc.stats) - (1 + 0.45 + 0.45 ** 2)) < 1e-12);
  assert.ok(Math.abs(followOn(statsFor('arccaster', 5)) - (1 + 0.45 + 0.45 ** 2 + 0.45 ** 3 + 0.45 ** 4)) < 1e-12);
  assert.equal(followOn(statsFor('pulse', 5)), 1);
  assert.equal(shot.leaps, 2);
  assert.ok(Math.abs((shot.damage / shot.period) * followOn(arc.stats) * KIT_LANDS.arccaster - KIT_DPS * 20) < 1e-9);
  assert.equal(KIT_LANDS.arccaster, 0.67, 'measured: tests/elitewaves.test.js');
  assert.equal(KIT_ALLY_LANDS.arccaster, 1.5, 'measured: tests/tools/wingfire.mjs');
  const mate = kitShot(arc, TUNING_DEFAULTS, 20, 1, 0.5);
  assert.ok(Math.abs((mate.damage / mate.period) * followOn(arc.stats) * KIT_ALLY_LANDS.arccaster - KIT_DPS * 20) < 1e-9, 'an ally: followOn and its cut, whatever its aim');
});

test("the Needle gun's cut: an enemy's KIT_LANDS; an ally's by its stray, none for an elite wingman, a mate's growing with it", () => {
  assert.equal(KIT_LANDS.needlegun, 4.2, 'measured: tests/elitewaves.test.js');
  assert.equal(KIT_HOMING_ALLY.needlegun, 6.8, 'measured: tests/allyelites.test.js');
  const dps = (stray) => { const s = kitShot(createPrimary('needlegun', 1), TUNING_DEFAULTS, 20, 1, stray); return s.damage / s.period; };
  assert.ok(Math.abs(dps(null) * KIT_LANDS.needlegun - KIT_DPS * 20) < 1e-9, "an enemy's: KIT_LANDS");
  assert.ok(Math.abs(dps(0) - KIT_DPS * 20) < 1e-9, 'an elite wingman: no cut');
  assert.ok(Math.abs(dps(0.5) * (1 + KIT_HOMING_ALLY.needlegun * 0.25) - KIT_DPS * 20) < 1e-9, "a mate's: 1 + KIT_HOMING_ALLY x its stray squared");
  assert.ok(Math.abs(dps(3) - dps(1)) < 1e-9 && Math.abs(dps(-1) - dps(0)) < 1e-9, 'kept to 0-1');
  let last = Infinity;
  for (const stray of [0.1, 0.24, 0.48, 0.64, 0.8]) {
    assert.ok(dps(stray) < last, `${stray}`);
    last = dps(stray);
  }
  for (const stray of [null, 0, 0.5]) {
    const pulse = kitShot(createPrimary('pulse', 1), TUNING_DEFAULTS, 20, 1, stray);
    assert.ok(Math.abs(pulse.damage / pulse.period - KIT_DPS * 20) < 1e-9, `a gun with no homing has no cut (${stray})`);
  }
});
