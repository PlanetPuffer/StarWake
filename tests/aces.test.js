// A bounty's ace (docs/superpowers/specs/2026-12-21-bounty-ace-design.md): its skill and its dodge, whom it comes for
// and who leaves it alone, its toughness, fire and kit by sector, and the harness's terms for it (§6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ACE_KIT, aceKitAt, aceSecondaries, gunsAtSector, planKit } from '../src/sim/kits.js';
import { ACE_DODGE, ACE_TRAIT, TRAIT_IDS, aceDodgeAt, rivalFlying } from '../src/sim/pilots.js';
import { ACE_EASED, ACE_FIRE, ACE_HULL, aceFire, aceHull } from '../src/sim/world.js';
import { ROLE_STATS, STUNNED, aiControls, pickQuarry } from '../src/sim/ai.js';
import { DODGE, dodgeControls } from '../src/sim/wing.js';
import { difficulty, planWaves } from '../src/sim/run.js';
import { statsFor } from '../src/sim/arsenal.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRng } from '../src/core/rng.js';
import { ACE_CEILING, ACE_FLOOR, ACE_LIGHT, ACE_SEEDS, ACE_THREAT } from './curvekit.js';
import { MAXED_SHIP, aceOf, duel, rivalOf } from './rivalkit.js';
import { DT, arena, controls, run } from './simkit.js';

const KIT = Object.freeze({ primary: 'pulse', secondaries: ['flak'], module: 'repair', shield: 'nova', level: 3 });

/** An arena with an ace of `role` arrived `ahead` of you, as one in sector `sector` is (at 12 its dodge is in full). */
function met(role = 'gunboat', { ahead = 250, sector = 12, kit = role === 'frigate' ? { ...KIT, primary: null } : KIT, options = {} } = {}) {
  const sim = arena({}, {}, 5, options);
  sim.curve = sector;
  const e = sim.spawnEnemy(role, sim.player.flight.position.clone().add(new Vector3(0, 0, -ahead)), undefined, undefined, { side: 'rogue' });
  sim.makeAce(e);
  sim.armKit(e, kit);
  return { sim, e };
}
/** Step `sim` with you holding `e` lined up, until it dodges (or `seconds` pass): the seconds it took, or null. */
function untilDodge(sim, e, seconds = 3) {
  for (let t = 0; t < seconds; t += DT) {
    Object.assign(sim.player, { target: e, leadAngle: 0 });
    aiControls(e, sim, DT, dodgeControls);
    if (e.flying.dodge.left > 0) return t + DT;
  }
  return null;
}

test("every ace flies at ACE_TRAIT in all four traits on the rival's map, with the hunter's habit, and is no roster pilot", () => {
  const { e } = met();
  assert.equal(ACE_TRAIT, 0.8);
  for (const t of TRAIT_IDS) assert.equal(e.flying.traits[t], ACE_TRAIT, t);
  assert.deepEqual(e.flying.fly, rivalFlying(e.flying.traits));
  assert.equal(e.flying.habit, 'hunter');
  assert.equal(e.pilot, undefined);
  assert.equal(arena().spawnEnemy('dart', new Vector3(0, 0, -300)).flying, null, 'nobody flies a plain raider');
});

test('an ace shoots straighter than an elite and locks sooner', () => {
  const spread = (ace) => {
    const { sim, e } = met();
    if (!ace) e.flying = null;
    const you = sim.player.flight.position.clone(), at = e.flight.position.clone(), off = [];
    for (let i = 0; i < 30 / DT; i++) { // both held still, so its domes sit dead on you and only the spread strays
      sim.player.flight.position.copy(you);
      sim.player.flight.velocity.set(0, 0, 0);
      e.flight.position.copy(at);
      e.flight.velocity.set(0, 0, 0);
      sim.player.target = null;
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.id === e.id) off.push(ev.dir.angleTo(you.clone().sub(ev.pos)));
    }
    assert.ok(off.length > 30, `${off.length} shots`);
    return mean(off);
  };
  assert.ok(spread(true) < 0.75 * spread(false), `${spread(true)} against ${spread(false)}`);
  const lock = (ace) => {
    const { sim, e } = met();
    if (!ace) e.flying = null;
    sim.armKit(e, { ...KIT, secondaries: ['seeker'] });
    return e.kit.secondaries[0].stats.lockTime;
  };
  assert.ok(Math.abs(lock(true) / lock(false) - rivalFlying(met().e.flying.traits).lock) < 1e-9);
});

// ---- Dodging (§3) ----

test('lined up in your sights, a gunboat and a frigate ace dodge as soon as their reflexes allow: boosting off your line', () => {
  for (const role of ['gunboat', 'frigate']) {
    const { sim, e } = met(role);
    const t = untilDodge(sim, e);
    assert.ok(Math.abs(t - DODGE.react * e.flying.fly.react) <= 2 * DT, `${role}: ${t}`);
    const c = aiControls(e, sim, DT, dodgeControls);
    assert.equal(c.boost, true, role);
    assert.equal(c.throttle, 1, role);
    const free = met(role);
    free.sim.player.target = null;
    for (let i = 0; i < 180; i++) aiControls(free.e, free.sim, DT, dodgeControls);
    assert.equal(free.e.flying.dodge.n, 0, `${role}: never with you off it`);
  }
});

test('an ace dodges in the sim, its domes firing on through it; a plain elite gunboat never dodges', () => {
  const { sim, e } = met();
  let dodged = 0, fired = 0;
  for (let i = 0; i < 20 / DT; i++) {
    sim.player.target = e;
    const f = sim.player.flight;
    sim.step(DT, controls(sim, { aimDir: e.flight.position.clone().sub(f.position).normalize() }));
    const shots = sim.drainEvents().filter((ev) => ev.type === 'shot' && ev.id === e.id).length;
    if (e.flying.dodge.left > 0) { dodged++; fired += shots; }
  }
  assert.ok(dodged > 0, 'it dodged');
  assert.ok(fired > 0, 'its domes fired in a dodge');
  const elite = sim.spawnEnemy('gunboat', new Vector3(900, 0, 0), undefined, undefined, { side: 'rogue' });
  sim.makeElite(elite);
  assert.equal(elite.flying, null, 'no skill and no dodge of its own');
});

test('a stunned ace only drifts: its dodge waits, and the shared stunned controls stay as they are', () => {
  const { sim, e } = met();
  untilDodge(sim, e);
  e.stun = 1;
  const left = e.flying.dodge.left;
  assert.equal(aiControls(e, sim, DT, dodgeControls), STUNNED);
  assert.equal(e.flying.dodge.left, left);
  assert.equal(STUNNED.boost, false);
});

test('its dodge comes in by the sector: none in 2 and 3, a long rest between two from 4, a rival\'s own from 8', () => {
  assert.deepEqual([1, 2, 3].map(aceDodgeAt), [null, null, null]);
  assert.deepEqual([4, 5, 6, 7, 8, 20].map(aceDodgeAt), [9, 7, 5, 3, 1, 1]);
  for (const [sector, role] of [[2, 'strafer'], [3, 'frigate'], [3, 'gunboat']]) {
    const { sim, e } = met(role, { sector });
    assert.equal(e.flying.dodge, null, `${role} in ${sector}`);
    assert.equal(e.flying.fly.spread, met(role).e.flying.fly.spread, 'its skill is the same in every sector');
    Object.assign(sim.player, { target: e, leadAngle: 0 });
    run(sim, 1, () => controls(sim)); // flies on with no dodge to step
  }
  const rest = (sector) => {
    const { sim, e } = met('gunboat', { sector });
    untilDodge(sim, e);
    return e.flying.dodge.rest;
  };
  assert.ok(Math.abs(rest(4) / rest(8) - ACE_DODGE.rest) < 1e-9);
  assert.ok(Math.abs(rest(6) / rest(8) - 5) < 1e-9);
});

// ---- Whom it hunts, and who leaves it to you (§2) ----

test('an ace comes for you over a nearer ship while it can see you; with you unseen it may turn on its wave', () => {
  const { sim, e } = met('gunboat', { ahead: 500 });
  const near = sim.spawnEnemy('dart', e.flight.position.clone().add(new Vector3(40, 0, 0)), undefined, undefined, { side: 'hegemony' });
  assert.equal(pickQuarry(e, sim), sim.player);
  sim.player.cloaked = true;
  assert.ok(sim.player.unseen);
  assert.equal(pickQuarry(e, sim), near);
});

test('no other enemy takes an ace as its quarry: not the nearest pick, nor a grudge or a guardian', () => {
  const { sim, e } = met('gunboat', { ahead: 900 });
  const at = e.flight.position.clone().add(new Vector3(60, 0, 0));
  for (const role of ['dart', 'strafer', 'rammer', 'gunboat', 'frigate']) {
    const o = sim.spawnEnemy(role, at.clone(), undefined, undefined, { side: 'hegemony' });
    assert.equal(pickQuarry(o, sim), sim.player, role);
    o.alive = false;
  }
  const plain = sim.spawnEnemy('dart', at.clone().add(new Vector3(0, 30, 0)), undefined, undefined, { side: 'rogue' });
  const rival = (habit) => {
    const r = sim.spawnRival(rivalOf({ tier: 'regular', kit: { ...KIT, shield: 'standard' }, habit }), at.clone());
    r.arrival = 0;
    return r;
  };
  const grudge = rival('grudge');
  grudge.flying.hurtBy = plain.id;
  assert.equal(pickQuarry(grudge, sim), plain, 'the set-up: a grudge holds');
  grudge.flying.hurtBy = e.id;
  assert.notEqual(pickQuarry(grudge, sim), e);
  grudge.alive = false;
  const guardian = rival('guardian');
  sim.hurtSide.hegemony = { by: e.id, of: -5, at: sim.time };
  assert.notEqual(pickQuarry(guardian, sim), e);
});

test("no enemy side's fire hurts an ace, whoever you fly for; yours and your wing's do, and its own still hurts the wave", () => {
  for (const side of [null, 'compact']) {
    const { sim, e } = met('gunboat', { options: side ? { ship: { ...MAXED_SHIP, side } } : {} });
    const wave = sim.spawnEnemy('dart', new Vector3(500, 0, -500), undefined, undefined, { side: 'hegemony' });
    assert.ok(!sim.foesOf('enemy', 'hegemony').includes(e));
    assert.ok(!sim.foesOf('enemy', 'bloom').includes(e));
    assert.ok(sim.foesOf('player').includes(e) && sim.foesOf('wing').includes(e));
    assert.ok(sim.foesOf('enemy', 'rogue').includes(wave));
    assert.equal(e.fenced, false);
    const was = e.dmg.hull + e.dmg.shield;
    e.stun = 100;
    e.flight.velocity.set(0, 0, 0);
    const shoot = (owner, by) => {
      sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0)), vel: new Vector3(0, -300, 0), damage: 50, owner, life: 1, radius: 0.6, ...by });
      for (let i = 0; i < 10; i++) sim.step(DT, controls(sim));
    };
    shoot('enemy', { side: 'hegemony', source: wave.id });
    assert.equal(e.dmg.hull + e.dmg.shield, was, 'the shot passed through it');
    shoot('player', {});
    assert.ok(e.dmg.hull + e.dmg.shield < was);
  }
});

test("an ace your rider has turned is off the truce while it flies for you, and back on it once let go", () => {
  const sim = arena({ abilities: { bloom: { id: 'launchrider', level: 1 } } }, {}, 5, { ship: shipStats({ ...startingProgress(0), side: 'bloom' }) });
  const e = sim.spawnEnemy('gunboat', sim.player.flight.position.clone().add(new Vector3(0, 0, -250)), undefined, undefined, { side: 'rogue' });
  sim.makeAce(e);
  const foe = sim.spawnEnemy('dart', e.flight.position.clone().add(new Vector3(60, 0, 0)), undefined, undefined, { side: 'hegemony' });
  const guardian = sim.spawnRival(rivalOf({ tier: 'regular', kit: { ...KIT, shield: 'standard' }, habit: 'guardian' }), e.flight.position.clone().add(new Vector3(-60, 0, 0)));
  Object.assign(guardian, { arrival: 0, stun: 100 });
  const hurtIt = () => { sim.hurtSide.hegemony = { by: e.id, of: -5, at: sim.time }; };
  sim.player.target = e;
  const fly = (seconds, key) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      const aimDir = e.flight.position.clone().sub(sim.player.flight.position).normalize();
      sim.step(DT, controls(sim, { aimDir, ability: key && i === 2 }));
    }
  };
  hurtIt();
  assert.notEqual(pickQuarry(foe, sim), e);
  assert.notEqual(pickQuarry(guardian, sim), e);
  assert.ok(!sim.foesOf('enemy', 'hegemony').includes(e));
  fly(0.1, false);
  fly(0.1, true);
  assert.equal(e.side, 'bloom', 'the set-up: the rider turned it');
  hurtIt();
  assert.ok(sim.foesOf('enemy', 'hegemony').includes(e), 'their fire hurts it');
  sim.player.cloaked = true; // you out of it: only the ace and the rider on it are left of your side
  foe.flight.position.copy(e.flight.position).addScaledVector(e.flight.position.clone().sub(e.taken.rider.flight.position).normalize(), 60);
  assert.equal(pickQuarry(foe, sim), e, 'the nearest of your side to it');
  sim.player.cloaked = false;
  assert.equal(pickQuarry(guardian, sim), e, 'a guardian comes for what hurt its own');
  fly(statsFor('launchrider', 1).duration + 0.5, false);
  assert.equal(e.side, 'rogue');
  assert.ok(!sim.foesOf('enemy', 'hegemony').includes(e));
});

// ---- Toughness, fire and kit (§4) ----

test("an ace's toughness is its hull's times its role's: a gunboat's lower, as it dodges best", () => {
  for (const role of ['gunboat', 'frigate', 'strafer']) {
    const { e } = met(role);
    assert.equal(e.dmg.hullMax, ACE_HULL[role] * ROLE_STATS[role].hull, role);
  }
  assert.ok(ACE_HULL.gunboat < ACE_HULL.frigate);
});

test("a gunboat ace whose dodge is still coming in keeps a stouter hull and a weaker gun; no other hull's change", () => {
  for (const sector of [4, 7]) {
    const { sim, e } = met('gunboat', { sector });
    assert.equal(e.dmg.hullMax, ACE_EASED.hull * ROLE_STATS.gunboat.hull);
    const { sim: at, e: plain } = met('gunboat', { sector });
    plain.ace = null;
    at.armKit(plain, KIT);
    sim.armKit(e, KIT);
    assert.ok(Math.abs(e.kit.primary.shot.damage / plain.kit.primary.shot.damage - ACE_EASED.fire) < 1e-9);
  }
  for (const s of [2, 3, 4, 8, 12]) for (const role of ['strafer', 'frigate', 'sniper']) assert.deepEqual([aceHull(role, s), aceFire(role, s)], [ACE_HULL[role], ACE_FIRE]);
  assert.deepEqual([aceHull('gunboat', ACE_DODGE.full), aceFire('gunboat', ACE_DODGE.full)], [ACE_HULL.gunboat, ACE_FIRE]);
});

test("an ace's kit primary deals ACE_FIRE times an elite's", () => {
  const { e } = met();
  const { sim, e: plain } = met();
  plain.ace = null;
  sim.armKit(plain, KIT);
  assert.ok(Math.abs(e.kit.primary.shot.damage / plain.kit.primary.shot.damage - ACE_FIRE) < 1e-9);
});

test('its kit rises with the sector: level 3 to sector 6, 4 from 7, 5 from 10 with a second, different secondary drawn last', () => {
  const at = (s) => [aceKitAt(s).level, aceKitAt(s).secondaries];
  assert.deepEqual([2, 6, 7, 9, 10, 15, 40].map(at), [[3, 1], [3, 1], [4, 1], [4, 1], [5, 2], [5, 2], [5, 2]]);
  assert.ok(Object.isFrozen(ACE_KIT));
  for (const role of ['gunboat', 'frigate', 'strafer', 'sniper']) {
    const seconds = new Set();
    for (let seed = 0; seed < 100; seed++) {
      const open = gunsAtSector(12), low = planKit(createRng(seed), role, aceKitAt(3), open), high = planKit(createRng(seed), role, aceKitAt(12), open);
      assert.deepEqual({ ...high, level: 3, secondaries: high.secondaries.slice(0, 1) }, low, `${role} ${seed}: no other item changes`);
      assert.equal(new Set(high.secondaries).size, 2, `${role} ${seed}: two different ones`);
      for (const id of high.secondaries) assert.ok(aceSecondaries(role).includes(id));
      seconds.add(high.secondaries[1]);
    }
    assert.equal(seconds.size, aceSecondaries(role).length, `${role}: any of its list comes second`);
  }
});

test("a bounty sector's plan carries the ace's kit of its place on the curve, and nothing else in the plan moves", () => {
  for (const [s, level, n] of [[4, 3, 1], [8, 4, 1], [12, 5, 2]]) {
    const plan = (twist) => planWaves(createRng(3), s, 'belt', { twist, kitRng: createRng(9) });
    const ace = plan('bounty').flat().find((g) => g.ace);
    assert.deepEqual([ace.kit.level, ace.kit.secondaries.length], [level, n], `sector ${s}`);
    assert.deepEqual(plan('bounty').map((w) => w.filter((g) => !g.ace)), plan(null));
  }
});

test('an ace arms both its secondaries, each with two charges, and fires them both', () => {
  const { sim, e } = met('gunboat', { kit: { ...KIT, level: 5, secondaries: ['flak', 'seeker'] } });
  assert.deepEqual(e.kit.secondaries.map((s) => [s.id, s.charges]), [['flak', 2], ['seeker', 2]]);
  const fired = new Set();
  for (let i = 0; i < 60 / DT && fired.size < 2; i++) {
    sim.step(DT, controls(sim, { throttle: 0.5 }));
    for (const s of e.kit.secondaries) if (s.charges < 2) fired.add(s.id);
    sim.drainEvents();
  }
  assert.deepEqual([...fired].sort(), ['flak', 'seeker']);
});

// ---- The harness's terms (§6): one ace alone, in the rivals' duel ----

const SEEDS = Array.from({ length: ACE_SEEDS }, (_, i) => i + 1);
const SECTORS = Object.keys(ACE_FLOOR).map(Number);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const kills = (n, dodge = true) => SEEDS.map((s) => duel(aceOf(n, s), { seed: s, seconds: 60, dodge }).kill ?? Infinity);

test('ACE_FLOOR and ACE_CEILING: the reference pilot at full upgrades downs an ace in no less than the floor on the median, nor so long the duel drags', (t) => {
  for (const n of SECTORS) {
    const ks = kills(n), m = median(ks), long = ks.filter((k) => k > 60).length;
    t.diagnostic(`sector ${n}: median ${m.toFixed(1)} s (floor ${ACE_FLOOR[n]}), ${long} of ${ks.length} past 60 s`);
    assert.ok(m >= ACE_FLOOR[n], `sector ${n}: ${m}`);
    assert.ok(m <= ACE_CEILING.median, `sector ${n}: ${m}`);
    assert.ok(long <= ACE_CEILING.long, `sector ${n}: ${long} past 60 s`);
  }
});

test('ACE_LIGHT: a lighter ship downs an early ace in good time', (t) => {
  for (const { sector, level, median: most, long } of ACE_LIGHT) {
    const ks = SEEDS.slice(0, 24).map((s) => duel(aceOf(sector, s), { seed: s, seconds: 120, level }).kill ?? Infinity);
    const m = median(ks), past = ks.filter((k) => k > 90).length;
    t.diagnostic(`sector ${sector}, level ${level}: median ${m.toFixed(1)} s (at most ${most}), ${past} of ${ks.length} past 90 s`);
    assert.ok(m <= most, `sector ${sector}: ${m}`);
    assert.ok(past <= long * ks.length, `sector ${sector}: ${past} past 90 s`);
  }
});

test("dodging lengthens the fight with a gunboat ace", () => {
  for (const n of [4, 8, 12]) assert.ok(median(kills(n)) > median(kills(n, false)), `sector ${n}`);
});

test('ACE_THREAT: what an ace lands a second on the reference pilot, by sector, within 25% of the term', (t) => {
  for (const n of SECTORS) {
    const dealt = mean(SEEDS.slice(0, 8).map((s) => duel(aceOf(n, s), { seed: s, seconds: 60, deep: true }).dealt));
    t.diagnostic(`sector ${n}: ${dealt.toFixed(2)} a second (term ${ACE_THREAT[n]}; damage ×${difficulty(n).damage.toFixed(2)})`);
    assert.ok(Math.abs(dealt / ACE_THREAT[n] - 1) <= 0.25, `sector ${n}: ${dealt}`);
  }
});
