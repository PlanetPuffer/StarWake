// The Tether (the sides design, docs/superpowers/specs/2026-11-26-sides-design.md, §2 "Side-unique roles"): the
// Corvane Hegemony's own frigate, flown by no other side. Two clamp arms, each a breakable part; a tractor beam reels
// its quarry (you, a wingman, a rival) toward its guns. Boost hard or break an arm to get free.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CLAMP_GAP, reelIn, reelShare } from '../src/sim/abilities.js';
import { createRng } from '../src/core/rng.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { OWN_ROLES, WAVE_WEIGHT, planWaves, roleMix } from '../src/sim/run.js';
import { OWN_SIDE, ownSide } from '../src/sim/sides.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { EVENT_TYPES, POINTS, createSim } from '../src/sim/world.js';
import { QUARRY_ROLES, ROLE_STATS } from '../src/sim/ai.js';
import { bossParts } from '../src/sim/bossparts.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { SIDE_ROLES, planRole, planSideShip } from '../src/gen/sidekits.js';
import { TYPE_COLORS, typeColor } from '../src/gen/palettes.js';
import { pickSidePalette } from '../src/gen/sidepaints.js';
import { leanRole } from '../src/sim/sides.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { DT, arena, controls, dartAhead, landed, placeAhead, run } from './simkit.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { DEFAULT_LOADOUT } from '../src/sim/loadout.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { stageShow } from '../src/sim/show.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { hostile } from '../src/sim/sides.js';
import { dangerous, tractorWarning } from '../src/ui/hud.js';
import { raiderLines } from '../src/render/lines.js';

const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;
const total = (mix) => mix.reduce((n, [, p]) => n + p, 0);
/** A sector held as `kind` by `sides` (see territory.js fillTerritory). */
const held = (sides, kind = 'rival') => ({ kind, sides });
/** Sector `s`'s waves at `seed`, held by `territory`, as the world plans them. */
const wavesOf = (seed, s, territory) => planWaves(createRng(seed), s, 'belt', { territory, sideRng: createRng(seed).fork('wave sides') });

// ---- Who flies it, and where ----

test("the Tether is the Hegemony's alone, as the Aegis is the Compact's", () => {
  assert.deepEqual({ ...OWN_SIDE }, { aegis: 'compact', reaver: 'rogue', tether: 'hegemony', destroyerhegemony: 'hegemony', destroyercompact: 'compact' });
  assert.equal(ownSide('tether'), 'hegemony');
});

test("it joins only the Hegemony's waves, from sector 8, at a share an event, beside the Compact's Aegis", () => {
  assert.deepEqual({ ...OWN_ROLES.tether }, { share: 0.018, from: 8 });
  assert.ok(Object.isFrozen(OWN_ROLES.tether));
  for (const env of [null, ...ENVIRONMENTS]) {
    for (let s = 1; s <= 15; s++) {
      const plain = roleMix(s, env), hegemony = roleMix(s, env, undefined, { hegemony: 1 });
      assert.ok(Math.abs(total(hegemony) - 1) < 1e-9, `sector ${s} ${env}: sums to 1`);
      for (const side of ['compact', 'rogue', 'bloom']) assert.equal(share(roleMix(s, env, undefined, { [side]: 1 }), 'tether'), 0, `${side} sector ${s}`);
      assert.equal(share(hegemony, 'aegis'), 0, 'no Aegis in a Hegemony wave');
      if (s < 8) {
        assert.deepEqual(hegemony, plain, `sector ${s} ${env}: unchanged before the Tether comes`);
        continue;
      }
      assert.ok(share(hegemony, 'tether') > 0 && share(hegemony, 'tether') <= 0.03, `sector ${s} ${env}: ${share(hegemony, 'tether')}`);
      const border = roleMix(s, env, undefined, { hegemony: 0.7, compact: 0.3 });
      assert.ok(Math.abs(share(border, 'tether') - 0.7 * share(hegemony, 'tether')) < 1e-12, 'on a border, as far as the Hegemony flies its groups');
      assert.ok(share(border, 'aegis') > 0, "and the Compact's Aegis beside it");
      assert.ok(Math.abs(total(border) - 1) < 1e-9);
      for (const role of ['dart', 'strafer']) assert.ok(Math.abs(share(hegemony, role) - share(plain, role)) < 1e-12, `${role} kept in sector ${s}`);
    }
  }
});

test("a wave holds one Tether at most, weighing as four ships, always the Hegemony's; no one else's waves hold one", () => {
  assert.equal(WAVE_WEIGHT.tether, 4);
  const count = (territory) => {
    let waves = 0, holding = 0;
    for (let seed = 0; seed < 200; seed++) {
      for (const wave of wavesOf(seed, 9, territory)) {
        const tethers = wave.filter((g) => g.role === 'tether');
        const n = tethers.reduce((k, g) => k + g.count, 0);
        assert.ok(n <= 1, `seed ${seed}: ${n} in a wave`);
        for (const g of tethers) assert.equal(g.side, 'hegemony', 'it flies for the Hegemony');
        waves++;
        if (n) holding++;
      }
    }
    return holding / waves;
  };
  const rival = count(held(['hegemony'])), border = count(held(['compact', 'hegemony'], 'border'));
  assert.ok(rival > 0.05 && rival < 0.35, `${rival} of the Hegemony's waves hold one`);
  assert.ok(count(held(['hegemony'], 'yours')) > 0.05, 'a Hegemony attack on your front');
  assert.ok(border > 0 && border < rival, `a border: ${border}`);
  for (const territory of [held(['compact']), held(['rogue'], 'open'), held(['compact', 'rogue'], 'border'), null]) assert.equal(count(territory), 0, JSON.stringify(territory));
});

// The owner: "Make it tougher, not rarer." Its weight makes the waves that bring it bring fewer others, and a Tether
// drawn with less room left in its wave than its weight becomes a dart pack, so its share rose to keep it coming as
// often as it did: as often as the Compact's Aegis in its space (the Tether's old share and weight, 0.015 and 2).
test("tougher, not rarer: a Hegemony sector from 8 brings Tethers at least as often as a Compact one brings Aegises", () => {
  const perSector = (role, side) => {
    let n = 0, plans = 0;
    for (let s = 8; s <= 15; s++) {
      for (const env of ENVIRONMENTS) {
        for (let seed = 0; seed < 100; seed++, plans++) {
          const plan = planWaves(createRng(seed).fork('waves'), s, env, { territory: held([side]), sideRng: createRng(seed).fork('wave sides') });
          n += plan.flat().filter((g) => g.role === role).length;
        }
      }
    }
    return n / plans;
  };
  const tethers = perSector('tether', 'hegemony'), aegises = perSector('aegis', 'compact');
  assert.ok(tethers >= aegises && tethers <= 1.1 * aegises, `${tethers.toFixed(3)} Tethers a sector against ${aegises.toFixed(3)} Aegises`);
});

test("a sector's waves hold Tethers only where the Hegemony flies them", () => {
  const holds = (territory) => {
    let n = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), sector: { number: 10, boss: 'carrier', hull: null, score: 0, slot: 0, territory } });
      n += sim.waves.flat().filter((g) => g.role === 'tether' && g.side === 'hegemony').length;
    }
    return n;
  };
  assert.ok(holds(held(['hegemony'])) > 0);
  assert.equal(holds(held(['compact'])), 0);
  assert.equal(holds(null), 0, 'no territory: the rogues, who fly none');
});

// ---- The hold, shared with your tractor clamp ----

test("the hold reels a ship toward its point before the holder's nose, CLAMP_GAP beyond both hulls, by the reel's share", () => {
  const holder = { radius: 5, flight: { position: new Vector3(10, 0, 0) } };
  const held = { radius: 3, flight: { position: new Vector3(10, 0, 100), velocity: new Vector3(0, 0, 40) } };
  const fwd = new Vector3(0, 0, -1), dt = 1 / 60, reel = 1.6;
  const point = new Vector3(10, 0, -(5 + 3 + CLAMP_GAP));
  const share = reelShare(dt, reel), before = held.flight.position.clone();
  reelIn(held, holder, fwd, dt, reel);
  assert.ok(held.flight.position.distanceTo(before.clone().lerp(point, share)) < 1e-9, 'its share of the way in');
  assert.deepEqual(held.flight.velocity.toArray(), [0, 0, 40], 'its own flight is left alone');
  for (let i = 0; i < 600; i++) reelIn(held, holder, fwd, dt, reel);
  assert.ok(held.flight.position.distanceTo(point) < 1e-6, 'all the way in, given time');
});

// ---- Its numbers and its look ----

test("the Tether's numbers: an armoured frigate that takes a quarry, kinetic guns, its tractor; its clamp arms breakable parts", () => {
  const t = ROLE_STATS.tether, arm = ROLE_STATS.tetherarm;
  assert.deepEqual([t.class, t.hull, t.shield, t.fireInterval], ['armoured', 110, 30, 0.5]);
  assert.deepEqual({ ...t.tractor }, { aim: 1.2, reach: 350, hold: 5, reel: 1.5, strain: 1, rest: 8, from: 'tetherarm' });
  assert.ok(Object.isFrozen(t.tractor));
  assert.ok(QUARRY_ROLES.includes('tether'), 'it goes for its quarry: you, a wingman, a rival');
  assert.deepEqual([arm.class, arm.hull, arm.shield, arm.fireInterval], ['armoured', 50, 0, Infinity]);
  const aegis = ROLE_STATS.aegis, gunboat = ROLE_STATS.gunboat;
  const whole = (r) => r.hull + r.shield;
  assert.ok(whole(t) > whole(aegis) && whole(t) < whole(gunboat), "an armoured frigate's standing: tougher than the Aegis, short of a gunboat");
  assert.deepEqual([POINTS.tether, POINTS.tetherarm], [375, 75]);
  assert.equal(typeColor('tether'), TYPE_COLORS.amber, 'its lights: it grabs you');
});

test("only the Hegemony builds it: an armoured spine in the Hegemony's kit, its guns at the nose, two clamp arms forward", () => {
  assert.ok(!SIDE_ROLES.has('tether'), 'not a shared role');
  for (const side of ['compact', 'rogue']) assert.throws(() => planSideShip(createRng(1), 'tether', side), /the hegemony alone builds the tether/);
  for (let seed = 0; seed < 20; seed++) {
    const p = planSideShip(createRng(seed), 'tether', 'hegemony');
    assert.deepEqual(planRole(createRng(seed), 'tether'), p, "its own plan is the Hegemony's");
    assert.equal(p.design, 'hegemony-tether');
    const [lo, hi] = ROLE_RADIUS.tether;
    assert.ok(p.radius >= lo && p.radius <= hi, `radius ${p.radius}`);
    for (const x of p.parts) assert.ok(Math.hypot(...x.pos) + Math.max(...x.size) / 2 <= p.radius + 1e-9, `its ${x.kind} reaches past its radius`);
    assert.ok(p.parts.some((x) => x.kind === 'armour'), "the Hegemony's flank armour");
    assert.equal(p.guns.length, 2, 'twin guns');
    const nose = Math.min(...p.parts.map((x) => x.pos[2] - x.size[2] / 2));
    for (const g of p.guns) assert.ok(g[2] - nose < p.radius * 0.2, 'its guns at the nose');
    assert.equal(p.mounts.length, 2);
    for (const m of p.mounts) {
      assert.equal(m.kind, 'tetherarm');
      assert.deepEqual(m.normal, [0, 0, -1], 'each arm reaches forward');
      assert.ok(m.pos[2] < -p.radius * 0.3, 'from the front of its hull');
    }
    assert.ok(Math.abs(p.mounts[0].pos[0] + p.mounts[1].pos[0]) < 1e-9 && Math.abs(p.mounts[0].pos[0]) > 0.3, 'one each side');
    const parts = bossParts(p, seed);
    assert.deepEqual(parts.map((x) => x.role), ['tetherarm', 'tetherarm']);
    for (const a of parts) assert.ok(a.plan.radius > p.radius * 0.25 && a.plan.radius < p.radius * 0.5, `an arm ${a.plan.radius} on a hull of ${p.radius}`);
  }
});

// ---- In the sim ----

const flying = (side) => shipStats({ ...startingProgress(1), side });
const TRACTOR = ROLE_STATS.tether.tractor;

/** A quiet belt sim flying for `side` against `raiders`, rocks moved far away, the player mortal and deep. */
function field({ side = null, raiders = 'hegemony', seed = 5, loadout = {} } = {}) {
  const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout(loadout), ship: flying(side), raiders });
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e6;
  d.regenTimer = Infinity;
  return sim;
}

/** An enemy of `role` `dist` ahead of the player (and `side` to its right), at rest. */
const ahead = (sim, role, dist, side = 0) => placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -dist)), dist, side);
/** A Tether `dist` behind the player, its nose on them, ready to aim. */
function behind(sim, dist) {
  const t = ahead(sim, 'tether', -dist);
  t.ai.timer = 0;
  return t;
}
/** A player bolt of `damage` dropping straight onto `e`. */
const dropOn = (sim, e, damage) => sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 8, 0)), vel: new Vector3(0, -600, 0), damage, owner: 'player', life: 0.1, radius: 0.6 });
/** Flat out ahead, boosting if `boost`. */
const away = (sim, boost = false) => () => controls(sim, { throttle: 1, boost });
const typed = (events, type) => events.filter((e) => e.type === type);

/** Run `sim` until its Tether `t` holds what it aimed at (or `seconds` pass); returns the events. */
function untilHeld(sim, t, seconds = TRACTOR.aim + 1, make = away(sim)) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT) && t.ai.mode !== 'hold'; i++) {
    sim.step(DT, make(i));
    events.push(...sim.drainEvents());
  }
  return events;
}

test("a Tether spawns on the Hegemony's side whoever the sector's raiders are, in the Hegemony's look and lean, its arms mounted", () => {
  for (const raiders of ['compact', 'rogue', 'hegemony']) {
    const sim = field({ raiders }), t = ahead(sim, 'tether', 300);
    assert.equal(t.side, 'hegemony', raiders);
    assert.equal(t.plan.design, 'hegemony-tether');
    const paints = [0, 1, 2, 3, 4, 5].map((s) => pickSidePalette(createRng(s), 'hegemony', 'tether'));
    assert.ok(paints.some((p) => p.body === t.palette.body && p.accent === t.palette.accent), "the Hegemony's paint");
    assert.equal(t.palette.glow, TYPE_COLORS.amber.hex, 'its lights amber');
    const tough = sim.difficulty.hull, lean = leanRole('hegemony', ROLE_STATS.tether);
    assert.ok(Math.abs(t.dmg.hullMax - lean.hull * tough) < 1e-9 && Math.abs(t.dmg.shieldMax - lean.shield * tough) < 1e-9, "the Hegemony's lean");
    assert.deepEqual(t.parts.map((p) => [p.role, p.alive, p.side]), [['tetherarm', true, 'hegemony'], ['tetherarm', true, 'hegemony']]);
  }
});

test('it cues its tractor at you within its reach, aims it, then holds you, reeling you toward its guns', () => {
  const sim = field(), t = behind(sim, 150);
  const events = untilHeld(sim, t);
  const cue = typed(events, 'tractorCue'), grab = typed(events, 'tractor');
  assert.equal(cue.length, 1, 'cued once');
  assert.equal(grab.length, 1, 'then took you');
  assert.deepEqual([cue[0].id, grab[0].id, grab[0].target], [t.id, t.id, sim.player.id]);
  assert.ok(cue[0].you && grab[0].you, 'each says it is you');
  for (const type of ['tractorCue', 'tractor', 'tractorMiss', 'tractorBreak']) assert.ok(EVENT_TYPES.includes(type), type);
  assert.deepEqual([t.ai.mode, t.ai.held], ['hold', sim.player]);
  const gap = () => sim.player.flight.position.distanceTo(t.flight.position);
  const grabbed = gap();
  run(sim, 2, away(sim));
  assert.ok(t.ai.mode === 'hold', 'still held: flying flat out breaks nothing');
  assert.ok(gap() < Math.min(grabbed, 100), `reeled in: ${grabbed.toFixed(0)} to ${gap().toFixed(0)}`);
  const free = field(), lone = behind(free, 150);
  lone.stun = 100;
  run(free, TRACTOR.aim + 1, away(free));
  run(free, 2, away(free));
  assert.ok(free.player.flight.position.distanceTo(lone.flight.position) > 150, 'unheld, you would have flown clear');
});

test(`boosting ${TRACTOR.strain} s while held breaks you free, and it rests ${TRACTOR.rest} s before its next`, () => {
  const sim = field(), t = behind(sim, 150);
  untilHeld(sim, t);
  assert.equal(t.ai.held, sim.player);
  let freedAt = null;
  const start = sim.time;
  for (let i = 0; i < Math.round(3 / DT) && freedAt === null; i++) {
    sim.step(DT, controls(sim, { throttle: 1, boost: true }));
    const out = typed(sim.drainEvents(), 'tractorBreak');
    if (out.length) {
      assert.deepEqual([out[0].id, out[0].target, out[0].why], [t.id, sim.player.id, 'strain']);
      freedAt = sim.time;
    }
  }
  assert.ok(freedAt !== null, 'broke free');
  assert.ok(Math.abs(freedAt - start - TRACTOR.strain) < 0.1, `after ${(freedAt - start).toFixed(2)} s of boost`);
  assert.deepEqual([t.ai.mode, t.ai.held, t.ai.timer], ['move', null, TRACTOR.rest]);
});

test(`left alone, a hold lets go after ${TRACTOR.hold} s`, () => {
  const sim = field(), t = behind(sim, 150);
  untilHeld(sim, t);
  const events = run(sim, TRACTOR.hold + 0.1, away(sim));
  assert.deepEqual(typed(events, 'tractorBreak').map((e) => e.why), ['time']);
  assert.equal(t.ai.held, null);
});

test('breaking an arm lets you go at once, and with one arm it never takes hold again', () => {
  const sim = field(), t = behind(sim, 150);
  untilHeld(sim, t);
  const [arm] = t.parts;
  dropOn(sim, arm, 1e6);
  const events = run(sim, DT * 3, away(sim));
  assert.equal(arm.alive, false, 'its arm is shot off');
  assert.ok(t.alive, 'the Tether fights on');
  assert.deepEqual(typed(events, 'tractorBreak').map((e) => e.why), ['arm']);
  t.ai.timer = 0;
  const later = run(sim, 4, () => { placeAhead(sim, t, -150); return controls(sim); });
  assert.equal(typed(later, 'tractorCue').length, 0, 'it never aims again');
});

test('a stun lets go of what it holds, and loses an aim it was charging', () => {
  const sim = field(), t = behind(sim, 150);
  untilHeld(sim, t);
  t.stun = 0.5;
  const events = run(sim, DT * 2, away(sim));
  assert.deepEqual(typed(events, 'tractorBreak').map((e) => e.why), ['stun']);
  const again = field(), u = behind(again, 150);
  run(again, TRACTOR.aim / 2, away(again));
  assert.equal(u.ai.mode, 'aim');
  u.stun = 0.5;
  run(again, DT, away(again));
  assert.deepEqual([u.ai.mode, u.ai.charge, u.ai.mark], ['move', 0, null]);
});

test('it aims only within its reach, and a hold snaps once you are past it', () => {
  const sim = field(), t = behind(sim, TRACTOR.reach + 60);
  const events = run(sim, 1, () => { placeAhead(sim, t, -(TRACTOR.reach + 60)); return controls(sim); });
  assert.equal(typed(events, 'tractorCue').length, 0, 'out of reach');
  const near = field(), u = behind(near, 150);
  untilHeld(near, u);
  near.player.flight.position.addScaledVector(new Vector3(0, 1, 0), TRACTOR.reach + 50);
  assert.deepEqual(typed(run(near, DT, away(near)), 'tractorBreak').map((e) => e.why), ['far']);
});

test('a Tether of your own side never aims its tractor at you', () => {
  const sim = field({ side: 'hegemony', raiders: 'compact' }), t = behind(sim, 150);
  const events = run(sim, 2, () => { placeAhead(sim, t, -150); return controls(sim); });
  assert.equal(typed(events, 'tractorCue').length, 0, 'it never cues at you');
  assert.equal(t.ai.mode, 'move');
});

test('shot down while it holds you, it lets go as it dies, and says so', () => {
  const sim = field(), t = behind(sim, 150);
  untilHeld(sim, t);
  t.dmg.shield = 0;
  t.dmg.hull = 1;
  dropOn(sim, t, 1e6);
  const events = run(sim, 0.2, away(sim));
  assert.equal(t.alive, false);
  assert.deepEqual(typed(events, 'tractorBreak').map((e) => [e.why, e.you]), [['down', true]]);
  assert.equal(t.ai.held, null);
});

test('cloaking while held slips the hold; a held wingman that dies is let go', () => {
  const sim = field({ loadout: { modules: [{ id: 'cloak', level: 5 }] } }), t = behind(sim, 150);
  untilHeld(sim, t);
  const slip = run(sim, 0.2, (i) => controls(sim, { throttle: 1, modules: [i === 1, false] }));
  assert.ok(sim.player.cloaked, 'cloaked');
  assert.deepEqual(typed(slip, 'tractorBreak').map((e) => e.why), ['lost']);
  const wing = field();
  const [w, other] = landed(wing.callWing({ elite: false }));
  other.alive = false;
  const u = ahead(wing, 'tether', 400);
  w.flight.position.copy(u.flight.position).add(new Vector3(0, 0, -120));
  Object.assign(u.ai, { timer: 0, quarry: w, quarryT: Infinity });
  untilHeld(wing, u, TRACTOR.aim + 1, () => controls(wing));
  assert.equal(u.ai.held, w);
  w.alive = false;
  assert.deepEqual(typed(run(wing, DT, () => controls(wing)), 'tractorBreak').map((e) => e.why), ['gone']);
});

test('a phase blink slips a hold, and a tractor that comes due while you are out of phase misses you', () => {
  const blinker = () => field({ side: 'compact', loadout: { abilities: { compact: { id: 'phaseblink', level: 1 } } } });
  const sim = blinker(), t = behind(sim, 150);
  untilHeld(sim, t);
  assert.equal(t.ai.held, sim.player);
  run(sim, 2, () => controls(sim)); // reeled in close, so the blink's jump stays inside its reach
  const slip = run(sim, 0.1, (i) => controls(sim, { ability: i === 0 }));
  assert.deepEqual(typed(slip, 'tractorBreak').map((e) => e.why), ['lost']);
  const due = blinker(), u = behind(due, 60);
  run(due, DT, () => controls(due));
  assert.equal(u.ai.mode, 'aim');
  run(due, TRACTOR.aim - 0.05, () => controls(due));
  const miss = run(due, 0.1, (i) => controls(due, { ability: i === 0 }));
  assert.deepEqual(typed(miss, 'tractorMiss').map((e) => e.why), ['fast']);
  assert.equal(u.ai.held, null);
});

test('two Tethers on one ship: the second misses', () => {
  const sim = field(), t = behind(sim, 150), u = ahead(sim, 'tether', -150, 40);
  u.ai.timer = 0;
  const events = run(sim, TRACTOR.aim + 0.3, away(sim));
  assert.equal(typed(events, 'tractor').length, 1, 'one takes hold');
  assert.deepEqual(typed(events, 'tractorMiss').map((e) => e.why), ['held']);
  assert.ok([t, u].filter((x) => x.ai.held === sim.player).length === 1);
});

test('it reels in a rival it takes as quarry, which boosts free; a rival that hides slips it', () => {
  for (const hide of [false, true]) {
    const sim = field({ raiders: 'compact' });
    const rival = ahead(sim, 'dart', 400), t = ahead(sim, 'tether', 400, 120);
    assert.equal(rival.side, 'compact');
    Object.assign(t.ai, { timer: 0, quarry: rival, quarryT: Infinity });
    untilHeld(sim, t, TRACTOR.aim + 1, () => controls(sim));
    assert.equal(t.ai.held, rival, `hide ${hide}: it took the rival`);
    if (hide) rival.hidden = true;
    let why = null;
    for (let i = 0; i < Math.round(3 / DT) && why === null; i++) {
      sim.step(DT, controls(sim));
      why = typed(sim.drainEvents(), 'tractorBreak')[0]?.why ?? null;
    }
    assert.equal(why, hide ? 'lost' : 'strain');
  }
});

test("one ship, one hold: an allied Tether misses a ship your clamp holds, and your clamp can't take a ship a Tether holds", () => {
  const clamping = () => {
    const sim = arena({ abilities: { hegemony: { id: 'tractorclamp', level: 1 } } }, {}, 5, { ship: flying('hegemony') });
    const dart = dartAhead(sim, 300), t = ahead(sim, 'tether', 300, 150);
    t.ai.quarry = dart;
    t.ai.quarryT = Infinity;
    return { sim, dart, t };
  };
  const press = (sim) => (i) => controls(sim, { ability: i === 2 });
  const mine = clamping();
  run(mine.sim, 0.1, () => controls(mine.sim));
  run(mine.sim, 3 * DT, press(mine.sim));
  assert.equal(mine.sim.player.ability.held, mine.dart, 'your clamp holds it');
  mine.t.ai.timer = 0;
  const missed = run(mine.sim, TRACTOR.aim + 0.3, () => controls(mine.sim));
  assert.deepEqual(typed(missed, 'tractorMiss').map((e) => e.why), ['held']);
  assert.equal(mine.t.ai.held, null);
  const theirs = clamping();
  theirs.t.ai.timer = 0;
  untilHeld(theirs.sim, theirs.t, TRACTOR.aim + 1, () => controls(theirs.sim));
  assert.equal(theirs.t.ai.held, theirs.dart, 'the Tether holds it');
  const refused = run(theirs.sim, 3 * DT, press(theirs.sim));
  assert.ok(typed(refused, 'abilityRefused').some((e) => e.reason === 'fast'), 'held fast');
});

test('it reels in a wingman it takes as quarry; the wingman boosts against it and breaks free', () => {
  const sim = field();
  const [w, other] = landed(sim.callWing({ elite: false }));
  other.alive = false;
  const t = ahead(sim, 'tether', 400);
  w.flight.position.copy(t.flight.position).add(new Vector3(0, 0, -120));
  t.ai.timer = 0;
  t.ai.quarry = w;
  t.ai.quarryT = Infinity; // held on the wingman, as a distress call's raid is on its freighter
  const events = untilHeld(sim, t, TRACTOR.aim + 1, () => controls(sim));
  assert.equal(t.ai.held, w, typed(events, 'tractorMiss').length ? 'it missed' : 'it took no hold');
  let boosted = false, why = null;
  for (let i = 0; i < Math.round(3 / DT) && why === null; i++) {
    sim.step(DT, controls(sim));
    boosted ||= w.flight.boosting;
    why = typed(sim.drainEvents(), 'tractorBreak')[0]?.why ?? null;
  }
  assert.ok(boosted, 'it boosted against the pull');
  assert.equal(why, 'strain');
});

// ---- The Encounters tab, its show, the HUD and the lines ----

test("its Encounters entry: a Ship met in the Hegemony's raids from sector 8, its arms its parts", () => {
  const f = encounterFacts('tether');
  assert.equal(f.section, 'Ships');
  assert.equal(f.name, 'Tether');
  assert.match(f.description, /reels/);
  assert.match(f.tip, /boost/i);
  assert.equal(f.found.from, OWN_ROLES.tether.from);
  assert.deepEqual(f.found.places, ['Only in Hegemony raids, rarely', 'Every environment']);
  assert.deepEqual(f.parts.map((p) => [p.role, p.name]), [['tetherarm', 'Clamp arm']]);
  assert.equal(f.points, 375);
  assert.equal(f.elite, null, 'no kit: never an elite');
  const variants = encounterVariants('tether', { tether: 3 }, 'hegemony');
  assert.ok(variants.length >= 1 && variants.every((v) => !v.elite && / arms$/.test(v.label)), variants.map((v) => v.label).join(', '));
});

test('its show stages it hostile to the stand-in whatever side it flies, and it reels the stand-in in', () => {
  for (const side of [null, 'compact', 'hegemony']) {
    const ship = { ...BASE_SHIP, side };
    const show = stageShow({ id: 'tether', variant: encounterVariants('tether', {}, 'hegemony')[0], ship, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    const t = show.staged.ships.find((e) => e.role === 'tether');
    assert.ok(hostile(t.side, show.sim.player.side), `${side}: it fights the stand-in`);
    let cued = false;
    for (let i = 0; i < Math.round(12 / DT) && !cued; i++) {
      show.step(DT);
      cued = show.sim.drainEvents().some((e) => e.type === 'tractorCue');
    }
    assert.ok(cued, `${side}: it aims its tractor in the show`);
  }
});

test('the HUD warns while it aims, and tells you how to break its hold while it holds you', () => {
  const sim = field(), t = behind(sim, 150);
  assert.equal(dangerous(t), false);
  assert.equal(tractorWarning(sim), '');
  untilHeld(sim, t, TRACTOR.aim / 2);
  assert.equal(t.ai.mode, 'aim');
  assert.equal(dangerous(t), true, 'aiming');
  untilHeld(sim, t);
  assert.equal(dangerous(t), true, 'holding');
  assert.equal(tractorWarning(sim), 'TRACTOR LOCK · BOOST TO BREAK FREE');
  t.ai.held = null;
  assert.equal(tractorWarning(sim), '');
});

test('its tractor draws: a faint line to what it aims at, brightening; while it holds, a beam from each standing arm', () => {
  const sim = field(), t = behind(sim, 150);
  const lines = () => {
    const drawn = [];
    raiderLines({ add: (from, to, color, width) => drawn.push({ from: from.clone(), to: to.clone(), color: color.clone(), width }) }, sim, (s) => s.flight, 0);
    return drawn;
  };
  assert.equal(lines().length, 0);
  untilHeld(sim, t, TRACTOR.aim / 4);
  const early = lines();
  assert.equal(early.length, 1, 'its aim');
  assert.ok(early[0].to.distanceTo(sim.player.flight.position) < 1e-6, 'to you');
  untilHeld(sim, t, TRACTOR.aim / 2);
  assert.ok(lines()[0].color.r > early[0].color.r, 'brighter as it charges');
  untilHeld(sim, t);
  const beams = lines();
  assert.equal(beams.length, 2, 'one from each arm');
  for (const [k, b] of beams.entries()) {
    assert.ok(b.from.distanceTo(t.parts[k].flight.position) < 1e-6, 'from its arm');
    assert.ok(b.to.distanceTo(sim.player.flight.position) < 1e-6, 'to you');
  }
  t.parts[0].alive = false;
  t.ai.held = sim.player; // as the world would have let go, but drawn here alone
  assert.equal(lines().length, 1, 'none from a fallen arm');
});
