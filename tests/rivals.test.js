// A named rival (the rival flights design, §4, with the owner's rulings of 2026-12-08): their kit, their toughness,
// their flying map, their dodging, their habits, and the harness's terms for them (§8): the floor on the time the
// reference pilot at full upgrades takes to down one, and what one lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ALLY_KIT, RIVAL_KIT } from '../src/sim/kits.js';
import { MIN_LEVEL } from '../src/sim/arsenal.js';
import { TIER_LEVEL, TIERS, rivalFlying, rivalKit } from '../src/sim/pilots.js';
import { RIVAL_TOUGH, mateShip, rivalToughness } from '../src/sim/squadron.js';
import { SHARED_SHIPS, SHIPS, SHIP_IDS, TRACKS } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { shieldFor } from '../src/sim/modules.js';
import { GUARD_TIME, pickQuarry } from '../src/sim/ai.js';
import { DODGE, DODGE_GREEN, DODGE_STYLE, createDodge, createFlying, dodgeControls } from '../src/sim/wing.js';
import { RIVAL_FLOOR, RIVAL_SECONDS, RIVAL_SEEDS, RIVAL_THREAT } from './curvekit.js';
import { TIER_TRAIT, duel, rivalOf } from './rivalkit.js';
import { DT, arena, controls, landed } from './simkit.js';

test("a rival's kit: a mate's rule from the ally pool less the lance and the penetrator, at their tier's level, a rookie's with no module", () => {
  assert.deepEqual(RIVAL_KIT.secondaries, ALLY_KIT.secondaries.filter((id) => id !== 'lance' && id !== 'penetrator'));
  assert.deepEqual([RIVAL_KIT.primary, RIVAL_KIT.shields, RIVAL_KIT.modules], [ALLY_KIT.primary, ALLY_KIT.shields, ALLY_KIT.modules]);
  assert.ok(!ALLY_KIT.modules.includes('cloak') && !ALLY_KIT.modules.includes('drone'));
  const seen = new Set();
  for (let seed = 0; seed < 300; seed++) {
    for (const tier of TIERS) {
      const k = rivalKit(seed, tier);
      assert.deepEqual(rivalKit(seed, tier), k, 'from their own seed');
      assert.equal(k.level, TIER_LEVEL[tier]);
      assert.ok(!k.secondaries.includes('lance') && !k.secondaries.includes('penetrator'));
      assert.equal(k.module === null, tier === 'rookie');
      assert.ok(RIVAL_KIT.shields.includes(k.shield));
      seen.add(k.secondaries[0]);
    }
  }
  assert.deepEqual([...seen].sort(), [...RIVAL_KIT.secondaries].sort(), 'every secondary comes up');
});

test("a rival's toughness: RIVAL_TOUGH of their tier times a player's in that ship at their level, whatever the sector", (t) => {
  assert.ok(RIVAL_TOUGH.rookie > 1 && RIVAL_TOUGH.rookie < RIVAL_TOUGH.regular && RIVAL_TOUGH.regular < RIVAL_TOUGH.veteran && RIVAL_TOUGH.veteran <= 3, 'rising by tier, never past 3× (the owner, 2026-12-08)');
  const rows = [];
  for (const tier of TIERS) {
    const kit = { shield: 'standard', level: TIER_LEVEL[tier] };
    const cells = SHIP_IDS.map((id) => {
      const r = rivalToughness(id, kit, tier, TUNING_DEFAULTS), s = SHIPS[id], step = (k) => 1 + TRACKS[k].step * (kit.level - MIN_LEVEL);
      const plating = s.signature === 'plating' ? step('plating') : 1;
      assert.ok(Math.abs(r.hull - RIVAL_TOUGH[tier] * TUNING_DEFAULTS.playerHull * s.hull * step('hull')) < 1e-9, `${tier} ${id} hull`);
      assert.ok(Math.abs(r.shield - RIVAL_TOUGH[tier] * shieldFor({ id: kit.shield, level: kit.level }, TUNING_DEFAULTS).capacity * s.shield * plating) < 1e-9, `${tier} ${id} shield`);
      return `${id} ${Math.round(r.hull)}+${Math.round(r.shield)}`;
    });
    rows.push(`${tier} (×${RIVAL_TOUGH[tier]}): ${cells.join(', ')}`);
  }
  t.diagnostic(`hull + shield on a standard shield:\n${rows.join('\n')}`);
});

test("a rival's flying map: a trait of 0.5 flies as a plain elite, above it better and below it worse", () => {
  const at = (v) => rivalFlying({ accuracy: v, aggression: v, nerve: v, reflexes: v });
  assert.deepEqual(at(0.5), { spread: 1, lead: 1, press: 1, breakAt: 0, react: 1, repick: 1, lock: 1 });
  const best = at(1), worst = at(0);
  assert.ok(best.spread < 1 && best.press < 1 && best.react < 1 && best.repick < 1 && best.lock < 1 && best.lead === 1 && best.breakAt === 0);
  assert.ok(worst.spread > 1 && worst.press > 1 && worst.react > 1 && worst.repick > 1 && worst.lock > 1 && worst.lead < 1 && worst.breakAt > 0);
  for (const fly of [best, worst]) for (const v of Object.values(fly)) assert.ok(v >= 0 && Number.isFinite(v));
});

// ---- Dodging (the owner's of 2026-12-08): from their traits, in their habit's style ----

/** An arena with a rival of `traits` and `habit` landed 250 ahead of you, you on them (your target, lead on). */
function lined(traits, habit = 'stubborn') {
  const sim = arena();
  const f = sim.player.flight;
  const e = sim.spawnRival({ ...rivalOf({ tier: 'regular', kit: rivalKit(1, 'regular'), habit }), traits }, f.position.clone().add(new Vector3(0, 0, -250)));
  e.arrival = 0;
  return { sim, e };
}
const T = (v, over = {}) => ({ accuracy: v, aggression: v, nerve: v, reflexes: v, ...over });
/** Step `e`'s dodge with you holding it lined up, until it dodges (or `seconds` pass): the seconds it took, or null. */
function untilDodge(sim, e, { fire = false, seconds = 5 } = {}) {
  for (let t = 0; t < seconds; t += DT) {
    Object.assign(sim.player, { target: e, leadAngle: 0 });
    dodgeControls(e, sim, { pitch: 0, yaw: 0, roll: 0, throttle: 0.5, boost: false, fire, aim: null }, DT);
    if (e.flying.dodge.left > 0) return t + DT;
  }
  return null;
}

test('reflexes: lined up in your sights, a sharp rival dodges sooner than a slow one; neither before their delay', () => {
  const quick = lined(T(1)), slow = lined(T(0));
  const tq = untilDodge(quick.sim, quick.e), ts = untilDodge(slow.sim, slow.e);
  assert.ok(Math.abs(tq - DODGE.react * quick.e.flying.fly.react) <= 2 * DT, `quick ${tq}`);
  assert.ok(Math.abs(ts - DODGE.react * slow.e.flying.fly.react) <= 2 * DT, `slow ${ts}`);
  assert.ok(tq < ts);
  const free = lined(T(1));
  free.sim.player.target = null;
  for (let i = 0; i < 120; i++) dodgeControls(free.e, free.sim, { pitch: 0, yaw: 0, roll: 0, throttle: 1, boost: false, fire: false, aim: null }, DT);
  assert.equal(free.e.flying.dodge.n, 0, 'never with you off them');
});

test('nerve: on an attack run a steady rival holds it under your guns longer than a nervous one', () => {
  const steady = lined(T(0.5, { nerve: 1 })), nervous = lined(T(0.5, { nerve: 0 }));
  const a = untilDodge(steady.sim, steady.e, { fire: true }), b = untilDodge(nervous.sim, nervous.e, { fire: true });
  assert.ok(Math.abs(a - b - DODGE.hold) <= 2 * DT, `${a} against ${b}`);
});

test('aggression: a pushy rival turns back in sooner after a dodge', () => {
  const pushy = lined(T(0.5, { aggression: 1 })), timid = lined(T(0.5, { aggression: 0 }));
  untilDodge(pushy.sim, pushy.e);
  untilDodge(timid.sim, timid.e);
  assert.ok(pushy.e.flying.dodge.left < timid.e.flying.dodge.left);
  const length = (x) => x.e.flying.dodge.left + DT; // its first step run already
  assert.ok(Math.abs(length(timid) / length(pushy) - timid.e.flying.fly.press / pushy.e.flying.fly.press) < 1e-6);
});

test('a rookie in a duel (DODGE_GREEN) breaks at once with you on them, their attack run dropped, and runs on longer', () => {
  const usual = lined(T(0.45)), green = lined(T(0.45));
  green.e.flying = createFlying(green.e.pilot, rivalFlying, 1, DODGE_GREEN);
  const a = untilDodge(usual.sim, usual.e, { fire: true }), b = untilDodge(green.sim, green.e, { fire: true });
  assert.ok(Math.abs(b - DODGE_GREEN.react * green.e.flying.fly.react) <= 2 * DT, `no longer on an attack run: ${b}`);
  assert.ok(b < 0.5 * a, `${b} against ${a}`);
  assert.ok(green.e.flying.dodge.left > usual.e.flying.dodge.left);
  const wide = lined(T(0.45)), within = (DODGE_GREEN.cone + DODGE.cone) / 2;
  wide.e.flying = createFlying(wide.e.pilot, rivalFlying, 1, DODGE_GREEN);
  for (let i = 0; i < 180; i++) {
    Object.assign(wide.sim.player, { target: wide.e, leadAngle: within });
    dodgeControls(wide.e, wide.sim, { pitch: 0, yaw: 0, roll: 0, throttle: 1, boost: false, fire: false, aim: null }, DT);
  }
  assert.equal(wide.e.flying.dodge.n, 0, 'they never notice you near them, only on them');
});

test('a hit lines them up too', () => {
  const { sim, e } = lined(T(0.5));
  sim.player.target = null;
  e.flying.hitAt = sim.time;
  let t = 0;
  for (; t < 2 && e.flying.dodge.left <= 0; t += DT) dodgeControls(e, sim, { pitch: 0, yaw: 0, roll: 0, throttle: 1, boost: false, fire: false, aim: null }, DT);
  assert.ok(e.flying.dodge.left > 0 && t <= DODGE.hit + DT);
});

test("the style is the habit's: a jinker weaves with their guns on you, the rest turn across your line of fire holding it", () => {
  assert.deepEqual(new Set(Object.values(DODGE_STYLE)), new Set(['jink', 'roll', 'break']));
  const style = (habit) => {
    const { sim, e } = lined(T(0.5), habit);
    untilDodge(sim, e);
    const c = { pitch: 0, yaw: 0, roll: 0, throttle: 0.5, boost: false, fire: true, aim: null };
    dodgeControls(e, sim, c, DT);
    return c;
  };
  assert.equal(style('jinker').fire, true);
  for (const habit of ['stubborn', 'hunter', 'guardian', 'grudge', 'wingmate']) {
    const c = style(habit);
    assert.equal(c.fire, false, habit);
    assert.equal(c.throttle, 1, habit);
  }
  // A break swings them off your line: flown out, they end up across it, not along it.
  const { sim, e } = lined(T(0.5), 'stubborn');
  sim.invincible = true;
  e.flying.dodge.left = DODGE.time;
  e.flying.dodge.sign = 1;
  for (let i = 0; i < 40; i++) sim.step(DT, controls(sim));
  const line = e.flight.position.clone().sub(sim.player.flight.position).normalize();
  const nose = new Vector3(0, 0, -1).applyQuaternion(e.flight.quaternion);
  assert.ok(Math.abs(nose.dot(line)) < 0.5, `its nose swung across your line (${nose.dot(line).toFixed(2)})`);
});

test('a dodge is the same for the same seed', () => {
  const a = lined(T(0.7), 'hunter'), b = lined(T(0.7), 'hunter');
  for (let i = 0; i < 200; i++) {
    for (const { sim, e } of [a, b]) {
      sim.player.target = e;
      sim.step(DT, controls(sim));
    }
  }
  assert.deepEqual(a.e.flight.position.toArray(), b.e.flight.position.toArray());
  assert.deepEqual(createDodge(), { lined: 0, left: 0, rest: 0, sign: 1, n: 0, t: 0, by: -1, pace: 1, ways: DODGE });
});

test("the floor's seeds fly every one of the six ships", () => {
  assert.deepEqual(new Set(SEEDS.map((s) => mateShip({ seed: s }))), new Set(SHARED_SHIPS));
});

// ---- Habits: who a rival goes for (ai.js pickQuarry, read by wing.js rivalThink) ----

test('a grudge-holder hunts whoever hurt them last; a hunter comes for you over a nearer ship; a guardian answers a hurt wingmate', () => {
  const sim = arena();
  const p = sim.player.flight.position, at = p.clone().add(new Vector3(400, 0, -400));
  const rogue = sim.spawnEnemy('dart', at.clone().add(new Vector3(40, 0, 0)), undefined, undefined, { side: 'rogue' });
  const mate = sim.spawnEnemy('dart', at.clone().add(new Vector3(0, 200, 0)), undefined, undefined, { side: 'hegemony' });
  for (const s of [rogue, mate]) s.arrival = 0;
  const of = (habit, set = () => {}) => {
    const e = sim.spawnRival(rivalOf({ tier: 'regular', kit: rivalKit(2, 'regular'), habit }), at.clone());
    e.arrival = 0;
    set(e);
    const q = pickQuarry(e, sim);
    e.alive = false;
    return q;
  };
  assert.equal(of('stubborn'), rogue, 'the set-up: a plain rival takes the nearer rogue');
  assert.equal(of('hunter'), sim.player);
  assert.equal(of('grudge', (e) => { e.flying.hurtBy = sim.player.id; }), sim.player);
  sim.hurtSide.hegemony = { by: sim.player.id, of: mate.id, at: sim.time };
  assert.equal(of('guardian'), sim.player);
  sim.hurtSide.hegemony = { by: sim.player.id, of: mate.id, at: sim.time - GUARD_TIME - 0.1 };
  assert.equal(of('guardian'), rogue, 'long ago');
});

// ---- The harness's terms (§8): measured against one rival in the sim ----

const SEEDS = Array.from({ length: RIVAL_SEEDS }, (_, i) => i + 1);
const HABITS = ['stubborn', 'jinker', 'hunter', 'guardian'];
/** Seed `s`'s rival of `tier`: its ship (squadron.js mateShip), kit and habit by the seed, its traits the tier's (rivalkit.js TIER_TRAIT). */
const seeded = (tier, s, trait) => rivalOf({ tier, kit: rivalKit(s * 7, tier), seed: s, habit: HABITS[s % HABITS.length], trait });
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the floor: the reference pilot at full upgrades on a maxed rail driver takes at least RIVAL_FLOOR to down one rival, on the median', (t) => {
  for (const tier of TIERS) {
    const runs = SEEDS.map((s) => duel(seeded(tier, s), { seed: s, seconds: 60 }));
    const kills = runs.map((r) => r.kill ?? 60), plain = SEEDS.map((s) => duel(seeded(tier, s), { seed: s, seconds: 60, dodge: false }));
    const landed = (rs) => (100 * mean(rs.map((r) => r.hits / Math.max(1, r.shots)))).toFixed(0), on = (rs) => (100 * mean(rs.map((r) => r.onTarget))).toFixed(0);
    t.diagnostic(`${tier} (traits ${TIER_TRAIT[tier]}, ×${RIVAL_TOUGH[tier]}): median ${median(kills).toFixed(1)} s, mean ${mean(kills).toFixed(1)}, fastest ${Math.min(...kills).toFixed(1)}, `
      + `${runs.filter((r) => r.kill === null).length} of ${SEEDS.length} past 60 s; on target ${on(runs)}% of the time, ${landed(runs)}% of shots landing `
      + `(without dodging: median ${median(plain.map((r) => r.kill ?? 60)).toFixed(1)} s, on target ${on(plain)}%, ${landed(plain)}% landing)`);
    assert.ok(median(kills) >= RIVAL_FLOOR[tier], `${tier}: ${median(kills)}`);
    assert.ok(Math.abs(median(kills) / RIVAL_SECONDS[tier] - 1) <= 0.25, `${tier}: ${median(kills)} against the ceiling's term`);
    assert.ok(median(kills) > median(plain.map((r) => r.kill ?? 60)), `${tier}: dodging lengthens the fight`);
  }
});

test('one sworn to you (story.js) is met as the reference rival is: the floor and the threat are theirs too', () => {
  for (const seed of SEEDS.slice(0, 4)) {
    const { sim: a, foe: x, ...plain } = duel(seeded('veteran', seed), { seed, seconds: 60 });
    const { sim: b, foe, ...sworn } = duel({ ...seeded('veteran', seed), owes: 'you' }, { seed, seconds: 60 });
    assert.equal(foe.pilot.sworn.to, 'you');
    assert.deepEqual(sworn, plain);
  }
});

test('RIVAL_THREAT: what one rival lands a second on the reference pilot, by tier, within 25% of the term', (t) => {
  for (const tier of TIERS) {
    const dealt = mean(SEEDS.slice(0, 24).map((s) => duel(seeded(tier, s), { seed: s, seconds: 60, deep: true }).dealt));
    t.diagnostic(`${tier}: ${dealt.toFixed(2)} a second (term ${RIVAL_THREAT[tier]})`);
    assert.ok(Math.abs(dealt / RIVAL_THREAT[tier] - 1) <= 0.25, `${tier}: ${dealt}`);
  }
});

// ---- A rival's kit at what they fight (the owner, 2026-12-08): rivals only ----

const SEEKER_KIT = Object.freeze({ primary: 'pulse', secondaries: ['seeker'], module: 'flares', shield: 'standard', level: 3 });

/** The missiles of `e`'s that left this step (a pooled slot is new once it was not active the step before): their targets. */
const launchedNow = (sim, e, was) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === e.id && !was.has(o)) out.push({ target: o.target }); });
  return out;
};
const activeNow = (sim) => {
  const set = new Set();
  sim.ordnance.forEachActive((o) => set.add(o));
  return set;
};

/**
 * An arena with you far behind (`far`), a wingman held `gap` straight ahead of a ship of yours' nose-on foe: a rival
 * carrying a seeker (or, with `elite`, a plain elite dart armed with the same kit), facing the wingman. Stepped
 * `seconds` with both held in place; the missiles launched and at whom.
 */
function atWingman({ gap = 250, elite = false, seconds = 4, far = 3000 } = {}) {
  const sim = arena();
  const you = sim.player.flight.position;
  const [w] = landed(sim.callWing({ elite: false }));
  const at = you.clone().add(new Vector3(0, 0, -far));
  const e = elite
    ? sim.spawnEnemy('dart', at.clone(), undefined, undefined, { side: 'hegemony' })
    : sim.spawnRival(rivalOf({ tier: 'regular', kit: { ...SEEKER_KIT } }), at.clone());
  if (elite) {
    sim.makeElite(e);
    sim.armKit(e, { ...SEEKER_KIT });
  }
  e.arrival = 0;
  const wAt = at.clone().add(new Vector3(0, 0, -gap));
  const launched = [];
  for (let i = 0; i < seconds / DT; i++) {
    for (const [s, p] of [[e, at], [w, wAt]]) {
      s.flight.position.copy(p);
      s.flight.velocity.set(0, 0, 0);
    }
    e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(0, 0, -1)); // nose on the wingman
    const was = activeNow(sim);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    launched.push(...launchedNow(sim, e, was)); // a pooled missile's target is read as it leaves
  }
  return { sim, e, w, launched };
}

test("a rival fighting a wingman fires their seeker at the wingman, not at you", () => {
  const { e, w, launched } = atWingman();
  assert.equal(e.mind.foe, w, 'the set-up: they fight the wingman');
  assert.ok(launched.length > 0, 'it fired');
  assert.ok(launched.every((o) => o.target === w), `at the wingman: ${launched.map((o) => o.target?.role ?? o.target).join(', ')}`);
});

test('out of the seeker\'s reach a rival holds it', () => {
  const { e, w, launched } = atWingman({ gap: 1200 });
  assert.equal(e.mind.foe, w);
  assert.equal(launched.length, 0);
  assert.ok(e.kit.secondaries.every((s) => s.phase === 'idle'));
});

test('an ordinary elite still fires its kit only at you: a wingman nose-on, its quarry, you far off, it holds', () => {
  const { e, w, launched } = atWingman({ elite: true });
  assert.equal(e.ai.quarry, w, 'the set-up: it goes for the wingman');
  assert.equal(launched.length, 0);
});

test("a wingman with flares throws them at a rival's seeker homing on it, as you can", () => {
  const sim = arena();
  const [w] = landed(sim.callWing({ elite: true }));
  sim.armKit(w, { ...SEEKER_KIT, secondaries: [], module: 'flares' });
  const e = sim.spawnRival(rivalOf({ tier: 'regular', kit: { ...SEEKER_KIT } }), w.flight.position.clone().add(new Vector3(0, 0, -300)));
  e.arrival = 0;
  const events = [];
  for (let i = 0; i < 8 / DT && !events.some((ev) => ev.type === 'flares' && ev.id === w.id); i++) {
    w.flight.position.copy(e.flight.position).add(new Vector3(0, 0, -300));
    w.flight.velocity.set(0, 0, 0);
    e.ai.quarry = w;
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(events.some((ev) => ev.type === 'missile' && ev.owner === 'enemy'), 'the set-up: the rival fired at it');
  assert.ok(events.some((ev) => ev.type === 'flares' && ev.id === w.id), 'the wingman threw its flares');
});

test("a rival's EMP reaches the wing: a wingman in it loses its shield as you would; an elite's touches no wingman", () => {
  const empKit = { ...SEEKER_KIT, secondaries: ['emp'] };
  for (const elite of [false, true]) {
    const sim = arena();
    const [w] = landed(sim.callWing({ elite: false }));
    const at = sim.player.flight.position.clone().add(new Vector3(0, 0, -3000));
    const e = elite ? sim.spawnEnemy('dart', at.clone(), undefined, undefined, { side: 'hegemony' }) : sim.spawnRival(rivalOf({ tier: 'regular', kit: { ...empKit } }), at.clone());
    if (elite) sim.armKit(e, { ...empKit });
    e.arrival = 0;
    let hit = false;
    for (let i = 0; i < 8 / DT && !hit; i++) {
      w.flight.position.copy(at).add(new Vector3(0, 0, -20));
      w.flight.velocity.set(0, 0, 0);
      e.flight.position.copy(at);
      sim.step(DT, controls(sim));
      hit = sim.drainEvents().some((ev) => ev.type === 'emp' && ev.owner === 'enemy');
    }
    if (elite) {
      assert.equal(hit, false, 'an elite never turns its EMP on a wingman');
      continue;
    }
    assert.ok(hit, 'the rival pulsed at the wingman');
    assert.equal(w.dmg.shield, 0, 'its shield gone');
  }
});

test("a rival turned from you to a wingman lets go of what its kit held on you: no lock on you lingers, nor its warning", () => {
  const { sim, e, w } = atWingman({ seconds: 0.2, gap: 250 });
  const s = e.kit.secondaries[0];
  Object.assign(s, { phase: 'locking', lockT: 0.1 });
  e.kit.prey = sim.player; // as if it had been on you
  sim.step(DT, controls(sim));
  assert.equal(e.mind.foe, w);
  assert.ok(!sim.lockingPlayer.includes(e), 'no warning on you');
  assert.ok(s.phase === 'idle' || s.target !== sim.player, 'the lock on you let go');
});
