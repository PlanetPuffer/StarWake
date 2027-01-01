// Fusions (the creature expansion, §1): a ship of a shared raider role with the Bloom layer. It flies for the Bloom in
// its host side's hull with flesh grown over part of it, its guns its host's, part of its toughness is creature-class
// flesh (its total kept, no shield) that heals while it is not hit, and it flies its role's way, erratically.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { applyDamage, createDamageable, stepDamageable } from '../src/sim/damage.js';
import { FLESH_SHARE, FLESH_HEAL, fusionStats } from '../src/sim/fusion.js';
import { erraticControls, createErratic } from '../src/sim/erratic.js';
import { overgrow } from '../src/gen/fusion.js';
import { RAIDER_SIDES, SIDE_ROLES, planSideShip } from '../src/gen/sidekits.js';
import { fireKind, leanRole } from '../src/sim/sides.js';
import { multiplier } from '../src/sim/matchups.js';
import { POINTS } from '../src/sim/world.js';
import { FUSION_MAX, FUSION_SHARE, FUSION_STEP, SKIMMER_SHOAL, fusionShare, planWaves } from '../src/sim/run.js';
import { BORDER_FROM } from '../src/sim/territory.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { DT, arena, controls, run } from './simkit.js';

const BLOOM = Object.freeze({ kind: 'rival', sides: ['bloom'] });
const BORDER = Object.freeze({ kind: 'border', sides: ['hegemony', 'bloom'] });

test('flesh is a layer of its own over the hull: it takes a hit at its own multiplier, then the hull at its class', () => {
  const d = createDamageable({ hull: 60, flesh: 40, fleshRate: 4 });
  assert.equal(d.shield, 0);
  applyDamage(d, 20, { shield: 1, flesh: 1.5, hull: 1 }); // kinetic on flesh
  assert.equal(d.flesh, 10);
  applyDamage(d, 20, { shield: 1, flesh: 1.5, hull: 0.5 }); // 10 flesh takes 6.67 raw; the rest reaches the hull at half
  assert.equal(d.flesh, 0);
  assert.ok(Math.abs(d.hull - (60 - (20 - 10 / 1.5) * 0.5)) < 1e-9, `${d.hull}`);
  // Untyped, as before: no flesh multiplier given is 1.
  const u = createDamageable({ hull: 10, flesh: 5 });
  applyDamage(u, 7);
  assert.equal(u.flesh, 0);
  assert.equal(u.hull, 8);
});

test('flesh heals slowly once its ship has not been hit for its regen delay; a hit stops it', () => {
  const d = createDamageable({ hull: 60, flesh: 40, fleshRate: 4 });
  applyDamage(d, 30);
  for (let t = 0; t < 2.9; t += 0.1) stepDamageable(d, 0.1);
  assert.equal(d.flesh, 10, 'nothing heals while it is still under fire');
  for (let t = 0; t < 1.05; t += 0.1) stepDamageable(d, 0.1);
  assert.ok(Math.abs(d.flesh - 14) < 0.5, `about a second's healing at its rate: ${d.flesh}`);
  for (let t = 0; t < 30; t += 0.1) stepDamageable(d, 0.1);
  assert.equal(d.flesh, 40, 'never past its own');
  assert.equal(d.hull, 60);
});

test("a fusion's toughness is its host's build of its role, its total kept: FLESH_SHARE of it creature flesh, the rest hull of the host's class, no shield", () => {
  assert.ok(FLESH_SHARE > 0 && FLESH_SHARE < 1);
  for (const role of SIDE_ROLES) {
    for (const host of RAIDER_SIDES) {
      const built = leanRole(host, ROLE_STATS[role]), f = fusionStats(role, host);
      assert.equal(f.shield, 0, `${host} ${role}`);
      assert.equal(f.class, built.class);
      assert.ok(Math.abs(f.flesh + f.hull - (built.hull + built.shield)) < 1e-9, `${host} ${role}: its total kept`);
      assert.ok(Math.abs(f.flesh - FLESH_SHARE * (built.hull + built.shield)) < 1e-9);
      assert.ok(Math.abs(f.fleshRate - FLESH_HEAL * f.flesh) < 1e-9);
    }
  }
});

test("its look is its host's build with flesh grown over part of it and glowing veins: the host's parts all kept, the design the host's", () => {
  for (const host of RAIDER_SIDES) {
    for (const role of ['dart', 'frigate', 'gunboat']) {
      const plain = planSideShip(createRng(3), role, host);
      const fused = overgrow(planSideShip(createRng(3), role, host), createRng(9));
      assert.equal(fused.design, plain.design, 'the host still recognisable');
      assert.deepEqual(fused.parts.slice(0, plain.parts.length), plain.parts, 'every part of the host kept');
      assert.deepEqual(fused.guns, plain.guns);
      assert.equal(fused.radius, plain.radius);
      const grown = fused.parts.slice(plain.parts.length);
      assert.ok(grown.some((p) => p.material === 'flesh'), `${host} ${role}: flesh`);
      assert.ok(grown.some((p) => p.material === 'vein'), `${host} ${role}: veins`);
      assert.ok(grown.filter((p) => p.material === 'flesh').length < plain.parts.length, 'over part of it, not all');
      for (const p of grown) assert.ok(Math.hypot(...p.pos) <= plain.radius, 'grown on the hull, not off it');
    }
  }
});

test('a fusion spawns for the Bloom in its host build, flesh over its hull, and pays its role', () => {
  const sim = arena();
  const tough = sim.difficulty.hull;
  for (const host of RAIDER_SIDES) {
    const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -300 - 100 * RAIDER_SIDES.indexOf(host)), undefined, 7, { side: 'bloom', host });
    const f = fusionStats('gunboat', host);
    assert.equal(e.side, 'bloom');
    assert.equal(e.fusion, host);
    assert.equal(e.class, f.class);
    assert.equal(e.plan.design, `${host}-gunboat`);
    assert.ok(e.plan.captured, 'its hull captured');
    assert.ok(!e.plan.parts.some((p) => p.material === 'flesh'), 'and no lump on it that is not drawn');
    assert.equal(e.dmg.shieldMax, 0);
    assert.ok(Math.abs(e.dmg.fleshMax - f.flesh * tough) < 1e-9);
    assert.ok(Math.abs(e.dmg.hullMax - f.hull * tough) < 1e-9);
  }
  assert.equal(POINTS.gunboat > 0, true);
});

// The owner's call: the Bloom wakes a wreck's old guns, so a fusion fires its host's kind; only the Bloom's own bodies
// (the creatures and the skimmers) spit acid.
test("its guns are its host's: a fused Compact ship fires energy, a Hegemony or rogue one by role; a hit lands on the flesh at a creature's multiplier", () => {
  const kinds = (role, host) => {
    const sim = arena();
    const e = sim.spawnEnemy(role, new Vector3(0, 0, -300), undefined, 7, { side: 'bloom', host });
    const seen = [];
    const spawn = sim.projectiles.spawn;
    sim.projectiles.spawn = (p) => { if (p.source === e.id) seen.push(p.damageKind); return spawn.call(sim.projectiles, p); };
    run(sim, 6, () => {
      sim.player.flight.position.set(0, 0, 0);
      sim.player.flight.velocity.set(0, 0, 0);
      return controls(sim);
    });
    assert.ok(seen.length > 0, `${host} ${role} fired`);
    return new Set(seen);
  };
  for (const host of RAIDER_SIDES) assert.deepEqual([...kinds('dart', host)], [fireKind(host, 'dart')], host);
  assert.deepEqual([...kinds('dart', 'compact')], ['energy']);
  assert.deepEqual([...kinds('dart', 'hegemony')], ['kinetic']);
  const d = createDamageable({ hull: 10, flesh: 10 });
  applyDamage(d, 4, { shield: multiplier('kinetic', 'shield'), flesh: multiplier('kinetic', 'creature'), hull: multiplier('kinetic', 'armoured') });
  assert.equal(d.flesh, 4);
});

test("an elite fusion's flesh is toughened with its hull", () => {
  const sim = arena();
  const e = sim.spawnEnemy('strafer', new Vector3(0, 0, -300), undefined, 7, { side: 'bloom', host: 'compact' });
  const flesh = e.dmg.fleshMax, hull = e.dmg.hullMax;
  sim.makeElite(e);
  assert.ok(e.dmg.fleshMax > flesh && e.dmg.flesh === e.dmg.fleshMax);
  assert.ok(Math.abs(e.dmg.fleshMax / flesh - e.dmg.hullMax / hull) < 1e-9);
});

test('it flies erratically: its headings jitter and its clock runs fast or slow, from its own stream, the same each time', () => {
  const a = createErratic(createRng(4)), b = createErratic(createRng(4)), c = createErratic(createRng(5));
  const steady = { pitch: 0.2, yaw: -0.1, roll: 0, throttle: 1, boost: false, fire: true };
  const jitter = (e) => Array.from({ length: 200 }, () => erraticControls(e, steady, DT));
  const ja = jitter(a), jb = jitter(b), jc = jitter(c);
  assert.deepEqual(ja, jb, 'deterministic from its stream');
  assert.notDeepEqual(ja, jc);
  assert.ok(ja.some((x) => Math.abs(x.yaw - steady.yaw) > 0.05), 'its heading jitters');
  for (const x of ja) {
    assert.ok(Math.abs(x.pitch) <= 1 && Math.abs(x.yaw) <= 1);
    assert.equal(x.fire, steady.fire);
    assert.equal(x.throttle, steady.throttle);
  }
  const paces = new Set(Array.from({ length: 400 }, () => (erraticControls(a, steady, DT), a.pace.toFixed(3))));
  assert.ok(paces.size > 2 && [...paces].every((p) => p >= 0.5 && p <= 1.5), [...paces].join(' '));
});

test('a fusion in the sim flies its own way: two fusions of one look and a plain ship part, the fused pair together', () => {
  const path = (host) => {
    const sim = arena();
    const e = sim.spawnEnemy('strafer', new Vector3(0, 0, -400), undefined, 11, host ? { side: 'bloom', host } : {});
    run(sim, 6, () => {
      sim.player.flight.position.set(0, 0, 0);
      return controls(sim);
    });
    return e.flight.position.clone();
  };
  const plain = path(null), fused = path('rogue');
  assert.ok(plain.distanceTo(fused) > 5, 'erratic, not its role exactly');
  assert.ok(fused.distanceTo(path('rogue')) < 1e-6, 'and the same each time');
});

test("in Bloom space the raider part of a wave is fusions, of hosts from the other sides; skimmers and creatures fill the rest", () => {
  const hosts = new Set();
  let fusions = 0, creatures = 0;
  for (const env of ENVIRONMENTS) {
    for (let seed = 0; seed < 20; seed++) {
      const forks = { territory: BLOOM, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), eliteRng: createRng(seed).fork('elites') };
      for (const g of planWaves(createRng(seed).fork('waves'), 9, env, forks).flat()) {
        if (g.raid || g.ace) {
          assert.equal(g.side, 'rogue');
          assert.equal(g.host, undefined);
          continue;
        }
        assert.equal(g.side, 'bloom');
        if (ROLE_STATS[g.role].creature) {
          creatures++;
          assert.equal(g.host, undefined);
        } else {
          fusions++;
          assert.ok(SIDE_ROLES.has(g.role) && RAIDER_SIDES.includes(g.host), `${g.role} fused from ${g.host}`);
          hosts.add(g.host);
        }
      }
    }
  }
  assert.deepEqual([...hosts].sort(), [...RAIDER_SIDES].sort());
  assert.ok(fusions > 0 && creatures > 0, `${fusions} fusion groups, ${creatures} creature groups`);
});

test("on a border with the Bloom its raider groups are fusions; the human side's are its own, plain", () => {
  let fused = 0;
  for (let seed = 0; seed < 40; seed++) {
    const forks = { territory: BORDER, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), eliteRng: createRng(seed).fork('elites') };
    for (const g of planWaves(createRng(seed).fork('waves'), 9, 'belt', forks).flat()) {
      if (g.side === 'hegemony') assert.equal(g.host, undefined);
      if (g.side === 'bloom' && !ROLE_STATS[g.role].creature) {
        fused++;
        assert.ok(RAIDER_SIDES.includes(g.host));
      }
    }
  }
  assert.ok(fused > 0);
});

test("on a border the Bloom's raider groups are skimmer shoals, or at fusionShare fusions; an elite or a lead is always a fusion", () => {
  const shoals = new Set();
  let skimmers = 0, fusions = 0;
  for (let seed = 0; seed < 200; seed++) {
    const forks = { territory: BORDER, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), eliteRng: createRng(seed).fork('elites') };
    for (const g of planWaves(createRng(seed).fork('waves'), 9, 'belt', forks).flat()) {
      if (g.side !== 'bloom' || g.raid) continue;
      if (g.role === 'skimmer') {
        skimmers++;
        shoals.add(g.count);
        assert.ok(!g.elite && !g.lead && g.host === undefined, JSON.stringify(g));
      } else if (!ROLE_STATS[g.role].creature) {
        fusions++;
        assert.ok(RAIDER_SIDES.includes(g.host));
      }
    }
  }
  assert.deepEqual([...shoals].sort(), Array.from({ length: SKIMMER_SHOAL[1] - SKIMMER_SHOAL[0] + 1 }, (_, i) => SKIMMER_SHOAL[0] + i), 'shoals of every size');
  const share = fusions / (fusions + skimmers);
  assert.ok(share > fusionShare(9) - 0.08 && share < fusionShare(9) + 0.12, `fusions ${share.toFixed(2)} of the Bloom's raider groups (its elites and leads among them)`);
  // An elite raider group the Bloom fields is a fusion, whatever the draw.
  for (let seed = 0; seed < 200; seed++) {
    const forks = { territory: BORDER, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), eliteRng: createRng(seed).fork('elites') };
    for (const g of planWaves(createRng(seed).fork('waves'), 12, 'belt', forks).flat()) if (g.side === 'bloom' && (g.elite || g.lead)) assert.ok(g.host || ROLE_STATS[g.role].creature, JSON.stringify(g));
  }
});

test('the fusions\' share grows from FUSION_SHARE at the first border by FUSION_STEP a sector, within 0 and FUSION_MAX', () => {
  assert.equal(fusionShare(BORDER_FROM), FUSION_SHARE);
  assert.ok(Math.abs(fusionShare(BORDER_FROM + 4) - (FUSION_SHARE + 4 * FUSION_STEP)) < 1e-9);
  assert.equal(fusionShare(1000), FUSION_MAX);
  assert.ok(fusionShare(1) >= 0);
});

test("a fused pack's mates each fly their own erratic: one look, its own stream each", () => {
  const sim = arena();
  const pack = sim.spawnGroup('dart', new Vector3(0, 0, -400), Infinity, undefined, 77, { side: 'bloom', host: 'rogue' });
  assert.ok(pack.length > 1 && pack.every((e) => e.look === pack[0].look && e.erratic));
  run(sim, 3, () => controls(sim));
  const draws = pack.map((e) => `${e.erratic.pitch} ${e.erratic.yaw} ${e.erratic.pace}`);
  assert.equal(new Set(draws).size, pack.length, draws.join(' | '));
});

test('with a shield, flesh and a hull, a hit goes through each in turn, each at its own multiplier', () => {
  const d = createDamageable({ hull: 50, shield: 10, flesh: 20 });
  const r = applyDamage(d, 40, { shield: 2, flesh: 1, hull: 0.5 });
  // 5 raw breaks the shield (10 at 2×), 20 raw the flesh, the last 15 raw lands on the hull at half.
  assert.deepEqual([d.shield, d.flesh, d.hull], [0, 0, 42.5]);
  assert.deepEqual([r.shieldDamage, r.fleshDamage, r.hullDamage], [10, 20, 7.5]);
});
