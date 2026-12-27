// Manoeuvring thrusters (docs/superpowers/specs/2026-11-27-thrusters-design.md): where a plan's jets sit, which fire
// for what the flight does, and the pool that draws them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip, planVehicle } from '../src/gen/shipplan.js';
import { Euler, Quaternion as Q, Vector3 as V } from 'three';
import { APPENDAGES, BIG_RADIUS } from '../src/gen/thrusters.js';
import { RAIDER_SIDES, SIDE_ROLES, planRole, planSideShip } from '../src/gen/sidekits.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';

const SEEDS = Array.from({ length: 12 }, (_, i) => i);
const near = (a, b) => Math.abs(a - b) < 1e-9;
/** Every plan `role` and `seed` give: for a shared raider role each side's (sidekits.js), for an attacker's vehicle every one there is, else its own (a side-unique role's its side's). */
const plansOf = (role, seed) => {
  if (role === 'vehicle') return Object.keys(ATTACKERS).map((id) => planVehicle(createRng(seed), ...id.split(' ')));
  return SIDE_ROLES.has(role) ? RAIDER_SIDES.map((side) => planSideShip(createRng(seed), role, side)) : [planRole(createRng(seed), role)];
};
/** Each side's dart of `seed`. */
const darts = (seed) => plansOf('dart', seed);
/** The jets of `plan` exhausting along `dir`, with `where` true of their position. */
const jets = (plan, dir, where = () => true) =>
  plan.thrusters.map((t, k) => ({ ...t, k })).filter((t) => t.dir.every((v, i) => near(v, dir[i])) && where(t.at));

test('every design with engines plans thrusters, those without plan none, but the Organ and the Dreadnought their own, and the same plan always gets the same jets', () => {
  for (const role of Object.keys(ROLE_RADIUS)) {
    for (const seed of SEEDS) for (const [k, plan] of plansOf(role, seed).entries()) {
      const at = `${role} (${plan.design}) seed ${seed}`;
      const want = role === 'organ' ? 24 : role === 'dreadnought' ? 16 : plan.engines.length === 0 ? 0 : plan.radius >= BIG_RADIUS ? 12 : 14;
      assert.equal(plan.thrusters.length, want, `${at}: ${plan.thrusters.length} jets`);
      for (const t of plan.thrusters) {
        assert.ok(near(Math.hypot(...t.dir), 1), `${at}: a jet's exhaust is not a unit direction`);
        assert.ok(Math.hypot(...t.at) <= plan.radius * 1.1, `${at}: a jet sits off the ship at ${t.at}`);
        assert.ok(t.size > 0 && t.size < plan.radius * 0.1, `${at}: a jet's size ${t.size}`);
      }
      assert.deepEqual(plansOf(role, seed)[k].thrusters, plan.thrusters, `${at}: planned differently twice`);
    }
  }
});

test("a fighter's jets: a side, top and bottom jet at its nose and its tail, two retros, and a pair on each wingtip", () => {
  for (const seed of SEEDS) for (const plan of darts(seed)) {
    const fore = (at) => at[2] < 0, aft = (at) => at[2] > 0;
    for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) {
      assert.equal(jets(plan, dir, fore).length >= 1, true, `${plan.design}: no nose jet exhausting ${dir}`);
      assert.equal(jets(plan, dir, aft).length >= 1, true, `${plan.design}: no tail jet exhausting ${dir}`);
    }
    assert.equal(jets(plan, [0, 0, -1]).length, 2, `${plan.design}: retros`);
    const span = Math.max(...plan.thrusters.map((t) => Math.abs(t.at[0])));
    const tips = plan.thrusters.filter((t) => near(Math.abs(t.at[0]), span) && t.dir[0] === 0 && t.dir[2] === 0);
    assert.equal(tips.length, 4, `${plan.design}: wingtip jets`);
  }
});

test('a big ship plans fewer jets: no top or bottom jet at its tail', () => {
  for (const seed of SEEDS.slice(0, 4)) {
    const plan = planShip(createRng(seed), 'carrier'), at = `carrier (${plan.design}) seed ${seed}`;
    assert.equal(plan.thrusters.length, 12, at);
    assert.equal(jets(plan, [0, 0, -1]).length, 2, `${at}: retros`);
    assert.equal(plan.thrusters.filter((t) => t.axis === 2).length, 4, `${at}: wingtip jets`);
    assert.equal(jets(plan, [0, 1, 0], (p) => p[2] > 0).filter((t) => t.axis !== 2).length, 0, `${at}: a top jet at the tail`);
  }
});

/** How far point `p` is from part `part`'s box (its rotation taken in), the nearer of it and its mirror image. */
function offPart(p, part) {
  const q = new Q().setFromEuler(new Euler(...part.rot)), inv = q.clone().invert(), h = part.size.map((v) => v / 2);
  let best = Infinity;
  for (const m of part.mirror ? [1, -1] : [1]) {
    const local = new V(p[0] - m * part.pos[0], p[1] - part.pos[1], p[2] - part.pos[2]);
    if (m < 0) local.x = -local.x; // a mirror image is the part reflected in x
    local.applyQuaternion(inv);
    best = Math.min(best, Math.hypot(...[local.x, local.y, local.z].map((v, i) => Math.max(0, Math.abs(v) - h[i]))));
  }
  return best;
}

test('every jet sits on the hull: a turning or braking jet on a body (not a fin, wing or gun), a wingtip jet on its tip', () => {
  for (const role of Object.keys(ROLE_RADIUS)) for (const seed of SEEDS) for (const plan of plansOf(role, seed)) {
    const at = `${role} (${plan.design}) seed ${seed}`;
    const bodies = plan.parts.filter((p) => !APPENDAGES.has(p.kind));
    for (const t of plan.thrusters) {
      const on = t.axis === 2 ? plan.parts : bodies, off = Math.min(...on.map((p) => offPart(t.at, p)));
      assert.ok(off <= plan.radius * 0.02, `${at}: the jet at ${t.at.map((v) => v.toFixed(2))} exhausting ${t.dir} floats ${(off / plan.radius).toFixed(3)} R off the hull`);
    }
  }
});

// ---------- what fires them: the flight's own motion over a step ----------
const Quaternion = Q, Vector3 = V;
const { FLIGHT_DEFAULTS: P, createFlightState, stepFlight } = await import('../src/sim/flight.js');
const { jetLevels, shipMotion } = await import('../src/render/thrusters.js');
const DT = 1 / 60;
const FIGHTER = darts(2)[0];
const HOLD = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false };

/** A ship's jet levels (a fighter's, or `plan`'s) over one step of `controls`, after `settle` steps of the same (so a turn is under way). */
function levelsOver(controls, { settle = 30, setup = () => {}, plan = FIGHTER } = {}) {
  const s = createFlightState();
  setup(s);
  for (let i = 0; i < settle; i++) stepFlight(s, controls, P, DT);
  const q = s.quaternion.clone(), v = s.velocity.clone();
  stepFlight(s, controls, P, DT);
  const omega = new Vector3(), accel = new Vector3();
  shipMotion(q, s.quaternion, v, s.velocity, DT, omega, accel);
  return jetLevels(plan.thrusters, plan.radius, omega, accel, new Float32Array(plan.thrusters.length));
}
const fore = (at) => at[2] < 0, aft = (at) => at[2] > 0;
/** The highest level among the jets exhausting along `dir` where `where` holds. */
const lit = (levels, dir, where) => Math.max(...jets(FIGHTER, dir, where).map((t) => levels[t.k]));

test("a turn fires a jet on the side opposite it: a yaw right lights the nose's left jet, not its right", () => {
  const levels = levelsOver({ ...HOLD, yaw: 1 });
  assert.ok(lit(levels, [-1, 0, 0], fore) > 0.5, `the nose's left jet at ${lit(levels, [-1, 0, 0], fore)}`);
  assert.equal(lit(levels, [1, 0, 0], fore), 0, "the nose's right jet fires");
});

test("a pitch up lights the nose's bottom jet, and a roll right the right wingtip's up jet", () => {
  const up = levelsOver({ ...HOLD, pitch: 1 });
  assert.ok(lit(up, [0, -1, 0], fore) > 0.5, "the nose's bottom jet");
  assert.equal(lit(up, [0, 1, 0], fore), 0, "the nose's top jet fires");
  const roll = levelsOver({ ...HOLD, roll: 1 });
  const span = Math.max(...FIGHTER.thrusters.map((t) => Math.abs(t.at[0])));
  assert.ok(lit(roll, [0, 1, 0], (at) => near(at[0], span)) > 0.5, "the right tip's up jet");
  assert.equal(lit(roll, [0, -1, 0], (at) => near(at[0], span)), 0, "the right tip's down jet fires");
});

test('ordinary steering lights no jet: a gentle turn on any axis, and a small correction', () => {
  for (const turn of ['pitch', 'yaw', 'roll']) {
    const levels = levelsOver({ ...HOLD, [turn]: 0.25 });
    assert.deepEqual([...levels], [...levels].map(() => 0), `a gentle ${turn} fires a jet`);
  }
  const nudge = levelsOver(HOLD, { settle: 0, setup: (s) => s.velocity.set(-10, 0, -30) });
  assert.deepEqual([...nudge], [...nudge].map(() => 0), 'a small sideways drift fires a jet');
  assert.ok(Math.max(...levelsOver({ ...HOLD, yaw: 0.7 })) > 0, 'a firm turn lights nothing');
  assert.ok(Math.max(...levelsOver(HOLD, { settle: 0, setup: (s) => s.velocity.set(-20, 0, -30) })) > 0, 'a real sideways push lights nothing');
});

test('a brake fires the retros', () => {
  const levels = levelsOver({ ...HOLD, throttle: -1 }, { settle: 2, setup: (s) => { s.throttle = 1; s.velocity.set(0, 0, -P.maxSpeed); } });
  assert.ok(lit(levels, [0, 0, -1], () => true) > 0.5, 'the retros');
  FIGHTER.thrusters.forEach((t, k) => { if (t.dir[2] === 0) assert.equal(levels[k], 0, `a ${t.dir} jet fires on a straight brake`); });
});

test('a sideways push fires the jets on the far side, at the nose and the tail', () => {
  // Drifting left of the nose: the velocity is pulled round to the right, a push to the right.
  const levels = levelsOver(HOLD, { settle: 0, setup: (s) => s.velocity.set(-25, 0, -30) });
  assert.ok(lit(levels, [-1, 0, 0], fore) > 0.5, "the nose's left jet");
  assert.ok(lit(levels, [-1, 0, 0], aft) > 0.5, "the tail's left jet");
  assert.equal(lit(levels, [1, 0, 0], fore), 0);
  assert.equal(lit(levels, [1, 0, 0], aft), 0);
});

test('a turn fires only the jets for its own axis: no retro, and no jet for another axis', () => {
  const small = Object.keys(ROLE_RADIUS).flatMap((role) => SEEDS.slice(0, 4).flatMap((seed) => plansOf(role, seed)))
    .filter((p) => p.thrusters.length > 0 && p.radius < BIG_RADIUS);
  for (const plan of small) for (const [turn, axis] of [['pitch', 0], ['yaw', 1], ['roll', 2]]) {
    const levels = levelsOver({ ...HOLD, [turn]: 1 }, { plan }), at = `${plan.role} (${plan.design}) ${turn}`;
    plan.thrusters.forEach((t, k) => {
      if (levels[k] === 0) return;
      assert.ok(t.axis === axis || (t.push && t.dir[2] === 0 && axis !== 2), `${at}: the jet at ${t.at.map((v) => v.toFixed(2))} exhausting ${t.dir} fires at ${levels[k].toFixed(2)}`);
    });
    assert.ok(Math.max(...levels) > 0.5, `${at}: nothing fires`);
  }
});

test('flying straight at a steady speed fires none', () => {
  const levels = levelsOver(HOLD, { settle: 120 });
  assert.deepEqual([...levels], [...levels].map(() => 0));
});

test('a step of no time is no motion', () => {
  const omega = new Vector3(1, 1, 1), accel = new Vector3(1, 1, 1);
  shipMotion(new Quaternion(), new Quaternion(0, 0.1, 0, 1).normalize(), new Vector3(), new Vector3(5, 0, 0), 0, omega, accel);
  assert.deepEqual([omega.toArray(), accel.toArray()], [[0, 0, 0], [0, 0, 0]]);
});

// ---------- the pool that draws them ----------
const { Group, Matrix4, Object3D } = await import('three');
const { MAX_JETS, createThrusters, easeLevels } = await import('../src/render/thrusters.js');

test('the pool never draws more than its maximum, however many ships fire every jet', () => {
  const view = createThrusters(new Group(), 50), pose = new Object3D(), full = new Float32Array(FIGHTER.thrusters.length).fill(1);
  view.begin();
  for (let i = 0; i < 40; i++) view.add(pose, FIGHTER.thrusters, full, i, 0);
  view.end();
  assert.equal(view.mesh.count, 50);
  assert.ok(MAX_JETS >= 100 && MAX_JETS <= 200, `MAX_JETS ${MAX_JETS}`);
  view.dispose();
});

test('a jet at rest draws nothing, and a lit one is drawn at its nozzle on the ship', () => {
  const view = createThrusters(new Group()), pose = new Object3D();
  pose.position.set(100, 0, 0);
  const levels = new Float32Array(FIGHTER.thrusters.length);
  view.begin();
  view.add(pose, FIGHTER.thrusters, levels, 0, 0);
  view.end();
  assert.equal(view.mesh.count, 0, 'jets at rest are drawn');
  levels[0] = 1;
  view.begin();
  view.add(pose, FIGHTER.thrusters, levels, 0, 0);
  view.end();
  assert.equal(view.mesh.count, 1);
  const m = new Matrix4(), at = new Vector3();
  view.mesh.getMatrixAt(0, m);
  at.setFromMatrixPosition(m);
  // to a float's precision 100 out (the instance matrices are 32-bit: about 8e-6 there)
  assert.ok(at.distanceTo(new Vector3(...FIGHTER.thrusters[0].at).add(pose.position)) < 5e-5, `drawn at ${at.toArray()}`);
  view.dispose();
});

test('a jet lights at once and dies back over a moment: a puff, not a flicker', () => {
  const levels = new Float32Array(2), targets = new Float32Array([1, 0]);
  easeLevels(levels, targets, DT);
  assert.deepEqual([...levels], [1, 0], 'lit at once');
  targets[0] = 0;
  easeLevels(levels, targets, DT);
  assert.ok(levels[0] > 0.4 && levels[0] < 1, `one frame on: ${levels[0]}`);
  for (let i = 0; i < 20; i++) easeLevels(levels, targets, DT);
  assert.ok(levels[0] < 0.01, `a third of a second on: ${levels[0]}`);
});

test("what a player's ship has fitted never moves its jets", async () => {
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const stock = planShip(createRng(4), 'interceptor');
  const fitted = planShip(createRng(4), 'interceptor', null, mergeLoadout({ secondarySlots: 4, secondaries: Array(4).fill({ id: 'missile', level: 1 }) }));
  assert.notDeepEqual(fitted.parts, stock.parts, 'the fit changes nothing on the hull');
  assert.deepEqual(fitted.thrusters, stock.thrusters);
});

test('the brake fires the retros fully for as long as it is slowing, on every ship you fly', async () => {
  const { scaledParams } = await import('../src/sim/flight.js');
  const { SHIPS, shipStats, startingProgress } = await import('../src/sim/progress.js');
  const omega = new Vector3(), push = new Vector3();
  for (const id of Object.keys(SHIPS)) {
    const p = scaledParams(P, shipStats(startingProgress(), id));
    const plan = planShip(createRng(4), id);
    const retros = plan.thrusters.map((t, k) => ({ ...t, k })).filter((t) => near(t.dir[2], -1));
    const s = createFlightState({ params: p });
    s.velocity.set(0, 0, -p.boostSpeed);
    s.throttle = 1;
    let slowing = 0;
    while (s.velocity.length() > p.minSpeed + 2) {
      const q = s.quaternion.clone(), v = s.velocity.clone();
      stepFlight(s, { ...HOLD, brake: true }, p, DT);
      shipMotion(q, s.quaternion, v, s.velocity, DT, omega, push);
      const levels = jetLevels(plan.thrusters, plan.radius, omega, push, new Float32Array(plan.thrusters.length));
      assert.ok(retros.length > 0 && retros.every((t) => levels[t.k] === 1), `${id} at ${s.velocity.length()}`);
      slowing++;
    }
    assert.ok(slowing > 30, id);
  }
});
