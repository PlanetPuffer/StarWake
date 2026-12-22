// Side abilities in the sim, the last three rungs of each ladder (the sides design, §5): each in a quiet arena, on its
// key, as its rule says. The first three of each are in abilitiessim.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { FIGHTERS } from '../src/sim/abilities.js';
import { MAX_WING, WING_GUN } from '../src/sim/wing.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { DT, arena, controls, dartAhead, placeAhead, run } from './simkit.js';

/** A ship flying for `side`, its stock Wayfarer. */
const shipFor = (side) => shipStats({ ...startingProgress(0), side });

/** A quiet arena for a pilot flying for `side` with ability `id` at `level` fitted for that side. */
const fitted = (id, side, level = 1, loadout = {}) => arena({ ...loadout, abilities: { [side]: { id, level } } }, {}, 5, { ship: shipFor(side) });

/** Press the ability key on step `at` of a run (held one step), with `extra` controls on every step. */
const press = (sim, at = 2, extra = {}) => (i) => controls(sim, { ...extra, ability: i === at });

/** An enemy bolt of `damage` fired at the player from `from` (a point), landing in a step or two. */
function boltFrom(sim, from, damage) {
  const p = sim.player.flight.position;
  sim.projectiles.spawn({ pos: from, vel: p.clone().sub(from).setLength(600), damage, owner: 'enemy', life: 1, radius: 0.6 });
}

/** A point `ahead` along the player's nose (negative: behind) and `side` to its right. */
function along(sim, ahead, side = 0) {
  const f = sim.player.flight;
  return forwardOf(f.quaternion, new Vector3()).multiplyScalar(ahead).add(f.position).addScaledVector(rightOf(f.quaternion, new Vector3()), side);
}

/** An enemy missile `ahead` along the nose, flying straight at the player. */
function missileAt(sim, ahead, side = 0) {
  const pos = along(sim, ahead, side), p = sim.player;
  return sim.ordnance.spawn({
    kind: 'missile', pos, vel: p.flight.position.clone().sub(pos).setLength(200), damage: 20, life: 5, turnRate: 3, speed: 200,
    target: p, targetId: p.id, owner: 'enemy', side: 'rogue',
  });
}

const total = (d) => d.shield + d.hull;

test('every new ability event is a registered event', () => {
  for (const type of ['aegis', 'barrierStop', 'ram', 'screenShot', 'siegeLock']) assert.ok(EVENT_TYPES.includes(type), type);
});

// ---- Aegis bubble ----

test('an aegis bubble takes the hits on you and on the wingmen near you before the shield, and is gone at its end', () => {
  const sim = fitted('aegisbubble', 'compact');
  sim.invincible = false;
  const st = statsFor('aegisbubble', 1);
  const [near, far] = sim.callWing({ elite: false });
  run(sim, 2.2, () => controls(sim)); // the wing arrives
  near.flight.position.copy(along(sim, -60));
  far.flight.position.copy(along(sim, -(st.radius + 200)));
  const events = run(sim, 3 * DT, press(sim));
  assert.ok(events.some((e) => e.type === 'aegis'), 'it goes up');
  assert.equal(sim.player.aegis, st.own);
  assert.equal(near.aegis, st.capacity);
  assert.equal(far.aegis ?? 0, 0, 'beyond its reach, none');
  const d = sim.player.dmg, before = total(d);
  boltFrom(sim, along(sim, 15), st.own / 2);
  run(sim, 0.1, () => controls(sim));
  assert.equal(total(d), before, 'the bubble took it');
  assert.ok(Math.abs(sim.player.aegis - st.own / 2) < 1e-9);
  boltFrom(sim, along(sim, 15), st.own);
  run(sim, 0.1, () => controls(sim));
  assert.ok(Math.abs(before - total(d) - st.own / 2) < 1e-6, `what it could not hold goes through: ${before - total(d)}`);
  run(sim, st.duration, () => controls(sim));
  assert.equal(near.aegis, 0, 'gone at its end');
  assert.ok(sim.player.ability.cooldown > 0);
});

// ---- Barrier ----

test('a barrier stops enemy shots and missiles that meet it from ahead; those from behind land', () => {
  const sim = fitted('barrier', 'compact');
  sim.invincible = false;
  const d = sim.player.dmg;
  run(sim, 3 * DT, press(sim));
  assert.ok(sim.player.ability.active > 0);
  const before = total(d);
  boltFrom(sim, along(sim, 120, 5), 10);
  const missile = missileAt(sim, 150);
  const events = run(sim, 1, () => controls(sim));
  assert.equal(total(d), before, 'nothing from ahead lands');
  assert.equal(missile.active, false, 'the missile stopped on it');
  assert.ok(events.filter((e) => e.type === 'barrierStop').length >= 2);
  boltFrom(sim, along(sim, -60), 10);
  run(sim, 0.2, () => controls(sim));
  assert.ok(total(d) < before, 'a shot from behind lands');
});

test('a barrier does not reach past its width, and is down once its time is up', () => {
  const sim = fitted('barrier', 'compact');
  sim.invincible = false;
  const st = statsFor('barrier', 1), d = sim.player.dmg;
  run(sim, 3 * DT, press(sim));
  const before = total(d);
  sim.projectiles.spawn({ pos: along(sim, 120, st.width + 30), vel: forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(-600), damage: 10, owner: 'enemy', life: 1, radius: 0.6 });
  const events = run(sim, 0.4, () => controls(sim));
  assert.ok(!events.some((e) => e.type === 'barrierStop'), 'wide of the wall it flies on');
  run(sim, st.duration, () => controls(sim));
  boltFrom(sim, along(sim, 120), 10);
  run(sim, 0.4, () => controls(sim));
  assert.ok(total(d) < before, 'down: it lands');
});

// ---- Call Needles ----

test('call Needles brings two Compact interceptors on a screening job, who leave when it ends', () => {
  const sim = fitted('needles', 'compact');
  const st = statsFor('needles', 1);
  run(sim, 3 * DT, press(sim));
  const needles = sim.wing.filter((w) => w.alive && w.job === 'screen');
  assert.equal(needles.length, FIGHTERS);
  for (const w of needles) {
    assert.ok(w.plan.design.startsWith('compact-'), `built in the Compact's kit: ${w.plan.design}`);
    assert.equal(w.side, sim.player.side);
  }
  const events = run(sim, st.duration + 0.5, () => controls(sim));
  assert.ok(events.some((e) => e.type === 'wingOut'), 'they warp out');
  assert.equal(sim.wing.filter((w) => w.alive && w.job).length, 0);
});

test('Needles shoot down an enemy missile coming at you, and hold their spots on your wings', () => {
  const sim = fitted('needles', 'compact');
  run(sim, 3 * DT, press(sim));
  run(sim, 2.5, () => controls(sim)); // they arrive and take their spots
  const needles = sim.wing.filter((w) => w.job === 'screen');
  for (const w of needles) assert.ok(w.flight.position.distanceTo(sim.player.flight.position) < 120, 'close on your wing');
  const missile = missileAt(sim, 180);
  const events = run(sim, 1, () => controls(sim));
  assert.equal(missile.active, false, 'shot down');
  assert.ok(events.some((e) => e.type === 'screenShot'));
  for (const w of needles) assert.equal(w.mind.foe, null, 'they never chase');
});

test('call Needles refuses with the wing full, and spends nothing', () => {
  const sim = fitted('needles', 'compact');
  while (sim.wing.filter((w) => w.alive).length < MAX_WING) sim.callWing({ elite: false });
  const events = run(sim, 3 * DT, press(sim));
  assert.ok(events.some((e) => e.type === 'abilityRefused' && e.reason === 'wing'));
  assert.equal(sim.player.ability.cooldown, 0);
});

test('a Wing beacon refuses, spending nothing, when a call has filled the wing', () => {
  const sim = fitted('needles', 'compact');
  for (const w of sim.callWing({ elite: false })) w.beacon = false; // a patrol's pair, not a beacon's
  run(sim, 3 * DT, press(sim));
  assert.equal(sim.wing.filter((w) => w.alive).length, MAX_WING);
  sim.drainEvents();
  assert.deepEqual(sim.callBeacon(), []);
  assert.deepEqual(sim.drainEvents().map((e) => `${e.type}:${e.reason}`), ['consumableRefused:full']);
  assert.equal(sim.beacon, null, 'no beacon timer starts');
});

// ---- Call Talons ----

test('call Talons brings two Hegemony strike fighters who go for your target, wherever it is', () => {
  const sim = fitted('talons', 'hegemony');
  const dart = dartAhead(sim, 400);
  run(sim, 0.1, () => controls(sim));
  assert.equal(sim.player.target, dart);
  placeAhead(sim, dart, 1600); // far past any wingman's roam
  run(sim, 3 * DT, press(sim));
  const talons = sim.wing.filter((w) => w.alive && w.job === 'strike');
  assert.equal(talons.length, FIGHTERS);
  for (const w of talons) assert.ok(w.plan.design.startsWith('hegemony-'), w.plan.design);
  run(sim, 2.5, () => controls(sim));
  for (const w of talons) assert.equal(w.mind.foe, dart, 'on your target');
});

test("the Talons' guns are their ability's: heavy kinetic shots", () => {
  const sim = fitted('talons', 'hegemony');
  const st = statsFor('talons', 1);
  const dart = dartAhead(sim, 300);
  run(sim, 0.1, () => controls(sim));
  run(sim, 3 * DT, press(sim));
  const shots = [];
  run(sim, 6, () => {
    sim.projectiles.forEachActive((b) => { if (b.owner === 'wing') shots.push(b); });
    return controls(sim);
  });
  assert.ok(shots.length > 0, 'they fire');
  assert.ok(shots.every((b) => b.damageKind === 'kinetic'));
  assert.ok(dart.dmg.hull < 1000, 'and hit');
  assert.ok(st.damage > WING_GUN.damage, 'heavier than a wingman\'s bolt');
});

test('a planet sector\'s next leg brings a running call\'s fighters along, on their job, leaving when it ends', async () => {
  const { foldLeg, sectorOptions, createRun } = await import('../src/sim/run.js');
  const { createSim } = await import('../src/sim/world.js');
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const ship = shipFor('hegemony'), armed = mergeLoadout({ abilities: { hegemony: { id: 'talons', level: 1 } } });
  const run0 = { ...createRun(7), sector: 3, planet: true };
  const space = createSim({ ...sectorOptions(run0), loadout: armed, ship });
  space.step(DT, controls(space));
  space.step(DT, controls(space, { ability: true }));
  assert.equal(space.wing.filter((w) => w.job === 'strike').length, FIGHTERS);
  const surface = createSim({ ...sectorOptions(foldLeg(run0, space, 'surface')), loadout: armed, ship });
  const talons = surface.wing.filter((w) => w.alive && w.job === 'strike');
  assert.equal(talons.length, FIGHTERS, 'they came along');
  assert.ok(talons.every((w) => w.called === 'talons' && w.gun?.kind === 'kinetic' && w.plan.design.startsWith('hegemony-')));
  surface.player.ability.active = DT / 2;
  surface.step(DT, controls(surface));
  assert.equal(surface.wing.filter((w) => w.alive && w.job).length, 0, 'gone with the call');
});

// ---- Ram prow ----

test('a ram prow strikes a ship you boost into and holds it; you take nothing; each ship once a run', () => {
  const sim = fitted('ramprow', 'hegemony');
  sim.invincible = false;
  const st = statsFor('ramprow', 1), d = sim.player.dmg, before = total(d);
  const dart = dartAhead(sim, 80);
  dart.stun = 0;
  const events = run(sim, 1.5, (i) => {
    if (i < 3) placeAhead(sim, dart, 80);
    else dart.flight.velocity.set(0, 0, 0);
    return controls(sim, { ability: i === 2, boost: true, throttle: 1 });
  });
  const rams = events.filter((e) => e.type === 'ram');
  assert.equal(rams.length, 1, 'struck once');
  const lean = shipFor('hegemony').kinds.kinetic;
  assert.ok(1000 - dart.dmg.hull >= st.damage * lean - 1e-6, `struck for ${1000 - dart.dmg.hull}`);
  assert.ok(dart.stun > 0, 'held');
  assert.equal(total(d), before, 'you take nothing');
});

test('a ram prow does nothing while not boosting', () => {
  const sim = fitted('ramprow', 'hegemony');
  const dart = dartAhead(sim, 40);
  const events = run(sim, 1, (i) => {
    placeAhead(sim, dart, 15);
    return controls(sim, { ability: i === 2 });
  });
  assert.ok(!events.some((e) => e.type === 'ram'));
  assert.equal(dart.dmg.hull, 1000);
});

// ---- Siege lock ----

test('siege lock stops you dead and holds you there, your primary faster and harder, until you thrust', () => {
  const sim = fitted('siegelock', 'hegemony');
  const st = statsFor('siegelock', 1), f = sim.player.flight;
  run(sim, 1, () => controls(sim, { throttle: 1 }));
  assert.ok(f.velocity.length() > 10, 'moving first');
  const plain = sim.player.primary.shot;
  const periodBefore = plain.period, damageBefore = plain.damage;
  run(sim, 3 * DT, (i) => controls(sim, { ability: i === 0 }));
  assert.ok(sim.player.ability.active > 0);
  const at = f.position.clone();
  run(sim, 1, () => controls(sim));
  assert.ok(f.position.distanceTo(at) < 1e-6, 'held where it stopped');
  assert.ok(f.velocity.length() < 1e-6);
  const shot = sim.player.primary.shot;
  assert.ok(Math.abs(shot.period - periodBefore / st.rateMul) < 1e-6, 'faster');
  assert.ok(Math.abs(shot.damage - damageBefore * st.damageMul) < 1e-6, 'harder');
  const events = run(sim, 0.2, () => controls(sim, { throttle: 1 }));
  assert.ok(events.some((e) => e.type === 'ability' && e.id === 'siegelock' && !e.on), 'a thrust ends it');
  assert.equal(sim.player.ability.active, 0);
  assert.ok(sim.player.ability.cooldown > 0);
});

test("a planet sector's next leg goes on with a running siege lock or ram prow: locked where it starts, ramming as before", async () => {
  const { foldLeg, sectorOptions, createRun } = await import('../src/sim/run.js');
  const { createSim } = await import('../src/sim/world.js');
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const ship = shipFor('hegemony'), run0 = { ...createRun(7), sector: 3, planet: true };
  for (const id of ['siegelock', 'ramprow']) {
    const armed = mergeLoadout({ abilities: { hegemony: { id, level: 1 } } });
    const space = createSim({ ...sectorOptions(run0), loadout: armed, ship });
    space.step(DT, controls(space));
    space.step(DT, controls(space, { ability: true }));
    const surface = createSim({ ...sectorOptions(foldLeg(run0, space, 'surface')), loadout: armed, ship });
    assert.ok(surface.player.ability.active > 0, `${id} still running`);
    surface.step(DT, controls(surface, { boost: id === 'ramprow', throttle: 0 }));
    const at = surface.player.flight.position.clone();
    for (let i = 0; i < 10; i++) surface.step(DT, controls(surface, { boost: id === 'ramprow' }));
    if (id === 'siegelock') assert.ok(surface.player.flight.position.distanceTo(at) < 1e-6, 'held where the leg began');
    else {
      const dart = dartAhead(surface, 60);
      dart.stun = 0;
      const events = run(surface, 1, (i) => {
        if (i < 3) placeAhead(surface, dart, 60);
        else dart.flight.velocity.set(0, 0, 0);
        return controls(surface, { boost: true, throttle: 1 });
      });
      assert.equal(events.filter((e) => e.type === 'ram').length, 1, 'rams as before');
    }
  }
});

test('siege lock pressed while holding the throttle holds until a fresh thrust', () => {
  const sim = fitted('siegelock', 'hegemony');
  run(sim, 0.5, (i) => controls(sim, { throttle: 1, ability: i === 10 }));
  assert.ok(sim.player.ability.active > 0, 'still locked with the throttle held through the press');
  run(sim, 0.1, () => controls(sim));
  run(sim, 0.1, () => controls(sim, { boost: true }));
  assert.equal(sim.player.ability.active, 0, 'a boost after ends it');
});

test('braking does not end a siege lock', () => {
  const sim = fitted('siegelock', 'hegemony');
  run(sim, 3 * DT, press(sim));
  assert.ok(sim.player.ability.active > 0);
  run(sim, 0.2, () => controls(sim, { throttle: -1 }));
  assert.ok(sim.player.ability.active > 0, 'still locked');
});

test('the brake neither ends a siege lock nor counts as a move, nor does a Space held with it', () => {
  const sim = fitted('siegelock', 'hegemony');
  const f = sim.player.flight;
  run(sim, 3 * DT, press(sim));
  const at = f.position.clone(), throttle = f.throttle;
  run(sim, 0.2, () => controls(sim, { brake: true }));
  run(sim, 0.2, () => controls(sim, { brake: true, boost: true }));
  run(sim, 0.2, () => controls(sim, { boost: true })); // let go of the brake, Space still down
  assert.ok(sim.player.ability.active > 0, 'still locked');
  assert.ok(f.position.distanceTo(at) < 1e-6);
  assert.equal(f.throttle, throttle);
  sim.player.ability.active = DT / 2; // the lock runs out
  run(sim, 0.2, () => controls(sim, { boost: true }));
  assert.equal(sim.player.ability.active, 0);
  assert.equal(f.boosting, false, 'the Space held with the brake is spent');
  run(sim, 0.1, () => controls(sim));
  run(sim, 0.1, () => controls(sim, { boost: true }));
  assert.equal(f.boosting, true);
});

test('a boost held until it ran dry stays spent through a siege lock, as it does without one', () => {
  const sim = fitted('siegelock', 'hegemony');
  const f = sim.player.flight;
  run(sim, 0.5, () => controls(sim, { boost: true }));
  f.boost = DT; // nearly dry
  run(sim, 0.1, () => controls(sim, { boost: true }));
  assert.equal(f.boosting, false);
  run(sim, 3 * DT, press(sim, 1, { boost: true }));
  assert.ok(sim.player.ability.active > 0);
  f.boost = sim.playerParams.boostMax;
  sim.player.ability.active = DT / 2;
  run(sim, 0.2, () => controls(sim, { boost: true }));
  assert.equal(sim.player.ability.active, 0);
  assert.equal(f.boosting, false);
});

test('the brake reaches the ship through the world', () => {
  const sim = fitted('siegelock', 'hegemony');
  const f = sim.player.flight;
  run(sim, 2, () => controls(sim, { throttle: 1 }));
  run(sim, 2, () => controls(sim, { brake: true }));
  assert.ok(Math.abs(f.velocity.length() - sim.playerParams.minSpeed) < 0.5, `${f.velocity.length()}`);
  assert.equal(f.throttle, 1);
});

test('a boost held through a siege lock neither burns the gauge nor counts as boosting', () => {
  const sim = fitted('siegelock', 'hegemony');
  const f = sim.player.flight;
  run(sim, 3 * DT, press(sim, 2, { boost: true }));
  assert.ok(sim.player.ability.active > 0);
  const gauge = f.boost;
  run(sim, 1, () => controls(sim, { boost: true }));
  assert.ok(sim.player.ability.active > 0, 'still locked');
  assert.equal(f.boosting, false);
  assert.ok(f.boost >= gauge, `gauge ${gauge} -> ${f.boost}`);
});
