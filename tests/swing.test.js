// The Switchblade (docs/superpowers/specs/2026-12-23-switchblade-design.md): the rule its wings swing by (sim/swing.js),
// its record, and all that follows them in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { shotRadius } from '../src/sim/boss.js';
import { createRng } from '../src/core/rng.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { gunPoint } from '../src/sim/pivots.js';
import { BASE_SHIP, PRICES, SHARED_SHIPS, SHIPS, SHIP_IDS, flyable, mergeProgress, milestoneMet, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { mateShip } from '../src/sim/squadron.js';
import { RULE, createWings, stepWings, wingsMul } from '../src/sim/swing.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { createSim } from '../src/sim/world.js';
import { planWing } from '../src/sim/wing.js';
import { approach, flyIn, quiet, withCarrier } from './landingkit.js';
import { DT, controls, dartAhead, run } from './simkit.js';

const close = (a, b, msg, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${msg}: ${a} vs ${b}`);
const PERKS = SHIPS.switchblade.perks;
const EVERY = ['aaa', 'aab', 'aba', 'abb', 'baa', 'bab', 'bba', 'bbb'];

/** The Switchblade's stats, Hinges at `hinges`, with `perks`, for `side`. */
function blade({ hinges = 1, perks = '', side = null, id = 'switchblade' } = {}) {
  const tracks = { ...Object.fromEntries(trackIds(id).map((t) => [t, 1])), ...(id === 'switchblade' && { hinges }) };
  const mastery = perks ? { [id]: { points: 100, perks: [...perks] } } : {};
  return shipStats({ ...startingProgress(0), side, ship: id, mastery, fleet: { [id]: { tracks, secondarySlots: 2, moduleSlots: 1 } } }, id);
}
/** A quiet sim flying `ship`, invincible, the rocks pushed out of the way. */
function flying(ship = blade(), loadout = {}, options = {}) {
  const sim = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout(loadout), ship, ...options });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}
/** Its throttle set, held at it. */
const at = (sim, throttle, extra) => (i) => { sim.player.flight.throttle = throttle; return controls(sim, typeof extra === 'function' ? extra(i) : extra); };
const moves = (events) => events.filter((e) => e.type === 'wings').map((e) => e.move);
const settle = (sim, throttle, extra, seconds = 4) => run(sim, seconds, at(sim, throttle, extra));

// ---- the rule ----

const CRUISE = 95, STATS = blade().wings;
const fly = (over = {}) => ({ held: null, boosting: false, braking: false, throttle: 0.8, speed: 70, cruise: CRUISE, ...over });
const stepped = (w, over, seconds) => { const out = []; for (let i = 0; i < Math.round(seconds / DT); i++) { const m = stepWings(w, fly(over), DT); if (m) out.push(m); } return out; };

test('boost folds them at once, the brake opens them, and between the two the throttle has it', () => {
  const w = createWings(STATS);
  assert.deepEqual([w.open, w.t], [false, 0], 'folded to begin with');
  assert.deepEqual(stepped(w, {}, 2), [], 'neither slow nor told: they stay as they are');
  assert.deepEqual(stepped(w, { braking: true }, 1), ['open', 'lock']);
  assert.equal(w.t, 1);
  assert.deepEqual(stepped(w, {}, 2), [], 'and stay open');
  assert.deepEqual(stepped(w, { boosting: true, braking: true, throttle: 0.2 }, 1), ['fold', 'lock'], 'a boost wins over all');
  assert.deepEqual(stepped(w, { throttle: RULE.open }, 1), ['open', 'lock'], 'a low throttle opens them');
  assert.deepEqual(stepped(w, { throttle: 1, speed: 91 }, 1), [], 'full throttle folds them only once it is up to speed');
  assert.deepEqual(stepped(w, { throttle: 0.94, speed: 95 }, 1), [], 'and only at full throttle');
  assert.deepEqual(stepped(w, { throttle: 1, speed: 93 }, 1), ['fold', 'lock']);
});

test('a speed that is not its own (flung, knocked, a boost running out) folds nothing', () => {
  const w = createWings(STATS);
  stepped(w, { braking: true }, 1);
  assert.deepEqual(stepped(w, { throttle: 1, speed: 180 }, 1), []);
});

test('a bay or a jump holds them folded, a siege lock open, whatever is pressed', () => {
  const w = createWings(STATS);
  stepped(w, { braking: true }, 1);
  assert.deepEqual(stepped(w, { held: 'folded', braking: true, throttle: 0 }, 1), ['fold', 'lock']);
  assert.deepEqual(stepped(w, { held: 'open', boosting: true, throttle: 1, speed: 180 }, 1), ['open', 'lock']);
});

test('a swing takes its time, turns back halfway from where it is, and what a stance changes follows it', () => {
  const w = createWings(STATS), steps = (over) => { let n = 0; while (w.t < 1 && w.open) { stepWings(w, fly(over), DT); n++; } return n; };
  stepWings(w, fly({ braking: true }), DT);
  close((steps({ braking: true }) + 1) * DT, STATS.toOpen, 'the time to open', DT);
  stepped(w, { boosting: true }, STATS.toFold / 2);
  close(w.t, 0.5, 'halfway shut', 0.06);
  const half = w.t;
  close(wingsMul(w, 'speed'), STATS.folded.speed + (STATS.open.speed - STATS.folded.speed) * half, 'its speed there');
  assert.equal(stepWings(w, fly({ braking: true }), DT), 'open');
  close(w.t, half + DT / STATS.toOpen, 'it opens again from there');
  assert.equal(wingsMul(null, 'damage'), 1, 'a ship with no wings');
});

test('at any throttle of 95% or more it folds, once it is up to the speed that asks for; at any less it stays open', () => {
  for (const [throttle, folds] of [[RULE.fold, true], [0.96, true], [1, true], [RULE.fold - 0.01, false]]) {
    const sim = opened();
    assert.deepEqual(moves(settle(sim, throttle, {}, 8)), folds ? ['fold', 'lock'] : [], `${throttle}`);
  }
});

test('tapping the brake at full throttle never makes them flutter', () => {
  for (const hz of [2, 5, 10]) {
    const sim = flying();
    settle(sim, 1, { boost: true }, 2);
    const events = run(sim, 6, at(sim, 1, (i) => ({ brake: Math.floor(i * DT * hz * 2) % 2 === 0 })));
    assert.ok(moves(events).filter((m) => m !== 'lock').length <= 1, `${hz} a second: ${moves(events)}`);
  }
});

// ---- the record ----

test('it is a ship every side may buy behind the Prism, in sets of nine others that stay as they were', () => {
  assert.equal(SHIPS.switchblade.milestone, 'prism');
  assert.equal(PRICES.ship.switchblade, 2800);
  assert.deepEqual(SHARED_SHIPS, ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock']);
  for (const side of [null, ...SIDE_IDS]) {
    const p = mergeProgress({ ...startingProgress(0), side });
    assert.equal(milestoneMet(p, 'switchblade'), false);
    assert.ok(flyable({ ...p, ships: [...(p.ships ?? []), 'switchblade'], fleet: { ...p.fleet, switchblade: p.fleet.wayfarer } }, 'switchblade'), `${side} may fly it`);
  }
  for (const id of SHIP_IDS) if (id !== 'switchblade') assert.equal(shipStats(startingProgress(0), id).wings, null, id);
});

test('no wingman and no rival is ever given it, whatever the seed', () => {
  for (let seed = 0; seed < 1000; seed++) assert.ok(SHARED_SHIPS.slice(0, 6).includes(mateShip({ seed })), `${seed}`);
  const rng = createRng(3);
  for (let i = 0; i < 60; i++) for (const w of planWing(rng, 5)) assert.notEqual(w.ship, 'switchblade');
});

test('whatever perks it has, open guns are never less than 1.4 times folded ones, and folded is never less than 15% faster', () => {
  for (const perks of ['', ...EVERY]) for (const hinges of [1, 5]) {
    const { open, folded } = blade({ perks, hinges }).wings;
    assert.ok(open.damage / folded.damage >= 1.4, `${perks}: ${(open.damage / folded.damage).toFixed(2)}`);
    assert.ok(folded.speed / open.speed >= 1.15, `${perks}: ${(folded.speed / open.speed).toFixed(2)}`);
    assert.ok(open.taken <= 0.75 && folded.taken === 1, `${perks} takes ${open.taken}`);
    assert.ok(folded.size < open.size, perks);
  }
});

test('its perks and Hinges change what they say', () => {
  const w = (perks, hinges = 1) => blade({ perks, hinges }).wings, base = w('');
  close(w('', 5).open.taken, base.open.taken * 0.92, 'Hinges at 5');
  close(w('a').toOpen, base.toOpen / 2, 'Spring hinges');
  close(w('b').open.brake, 1.5, 'Air brake');
  close(w('aa').folded.size, (base.folded.size * 7) / 8, 'Thin edge');
  close(w('ab').open.taken, base.open.taken * 0.9, 'Shutters');
  close(w('aaa').open.damage - 1, 1.5 * (base.open.damage - 1), 'Cleaver, open');
  close(1 - w('aaa').folded.damage, 1.5 * (1 - base.folded.damage), 'Cleaver, folded');
  assert.equal(PERKS.length, 3);
});

// ---- the sim ----

const folded = (options, loadout) => { const sim = flying(blade(options), loadout); settle(sim, 1, { boost: true }, 1.5); assert.equal(sim.player.wings.t, 0); return sim; };
const opened = (options, loadout) => { const sim = flying(blade(options), loadout); settle(sim, 0.5); assert.equal(sim.player.wings.t, 1); return sim; };

test('it comes out of a jump folded, and at half throttle opens at once', () => {
  const sim = flying();
  assert.equal(sim.player.wings.t, 0);
  assert.deepEqual(moves(run(sim, 1, () => controls(sim))), ['open', 'lock']);
});

test('folded it flies faster than open, and boosts faster than it is built to', () => {
  const sim = opened(), top = TUNING_DEFAULTS.maxSpeed * sim.ship.speed, speed = () => sim.player.flight.velocity.length();
  const least = TUNING_DEFAULTS.minSpeed;
  close(speed(), least + (top * STATS.open.speed - least) / 2, 'open, at half throttle', 0.5);
  settle(sim, 1, {}, 8);
  assert.equal(sim.player.wings.t, 0, 'at full throttle it runs up to speed and folds');
  close(speed(), top * STATS.folded.speed, 'folded, flat out', 0.5);
  settle(sim, 1, { boost: true }, 2);
  close(speed(), TUNING_DEFAULTS.boostSpeed * sim.ship.speed * STATS.folded.speed, 'boosting', 0.5);
});

test("Air brake bites harder with the wings open, and no other ship's brake changes", () => {
  const lost = (sim) => { settle(sim, 1, { boost: true }, 2); run(sim, STATS.toOpen, at(sim, 1, { brake: true })); const was = sim.player.flight.velocity.length(); run(sim, 0.2, at(sim, 1, { brake: true })); return was - sim.player.flight.velocity.length(); };
  close(lost(flying(blade({ perks: 'b' }))) / lost(flying(blade({ perks: 'a' }))), 1.5, 'half as hard again', 0.02);
});

/** What `loadout`'s guns take off a dart held ahead over `seconds`, from `sim` with its wings held as they are. */
function dealt(sim, seconds, fire) {
  const e = dartAhead(sim, 90), t = sim.player.wings.t, stats = sim.player.wings.stats;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  sim.player.wings.stats = { ...stats, toOpen: Infinity, toFold: Infinity }; // held where they are
  sim.player.flight.velocity.set(0, 0, 0);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const f = sim.player.flight;
    f.position.set(0, 0, 0);
    e.flight.position.copy(forwardOf(f.quaternion, new Vector3()).multiplyScalar(90));
    e.flight.velocity.set(0, 0, 0);
    f.throttle = 0;
    f.velocity.set(0, 0, 0);
    e.stun = 10;
    sim.step(DT, controls(sim, fire(i)));
    sim.drainEvents();
  }
  assert.equal(sim.player.wings.t, t);
  return 1e6 - e.dmg.hull;
}

test('every weapon hits as hard as the wings say: guns, beams, missiles and the charged lance', () => {
  const ratio = STATS.open.damage / STATS.folded.damage;
  const cases = [
    ...['pulse', 'beamcarbine', 'arccaster'].map((id) => [id, { primary: { id, level: 1 } }, 2, () => ({ fire: true })]),
    ...['seeker', 'lance', 'flak'].map((id) => [id, { secondaries: [{ id, level: 1 }] }, 6, (i) => ({ secondary: i < 150 })]),
  ];
  for (const [id, loadout, seconds, fire] of cases) {
    const a = dealt(folded({}, loadout), seconds, fire), b = dealt(opened({}, loadout), seconds, fire);
    assert.ok(a > 0, `${id} hits`);
    close(b / a, ratio, id, 0.03);
  }
  assert.ok(statsFor('seeker', 1).damage > 0);
});

test('what it takes follows the wings too', () => {
  const taken = (sim) => {
    const p = sim.player;
    sim.invincible = false;
    p.dmg.shield = 0;
    const hull = p.dmg.hull;
    p.wings.stats = { ...p.wings.stats, toOpen: Infinity, toFold: Infinity };
    sim.projectiles.spawn({ pos: p.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -420, 0).add(p.flight.velocity), damage: 60, owner: 'enemy', life: 1, radius: 0.6 });
    for (let i = 0; i < 4 && p.dmg.hull === hull; i++) sim.step(DT, controls(sim));
    return hull - p.dmg.hull;
  };
  close(taken(opened()) / taken(folded()), STATS.open.taken, 'open against folded', 0.005); // the shield came back a hair before it landed
});

test('a bolt that passes a folded one hits an open one, and what it bumps into never changes', () => {
  const struck = (sim, off) => {
    const p = sim.player, right = rightOf(p.flight.quaternion, new Vector3());
    p.wings.stats = { ...p.wings.stats, toOpen: Infinity, toFold: Infinity };
    sim.invincible = false;
    const pool = p.dmg.hull + p.dmg.shield, from = p.flight.position.clone().addScaledVector(right, off).addScaledVector(forwardOf(p.flight.quaternion, new Vector3()), 12);
    sim.projectiles.spawn({ pos: from, vel: forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(-420).add(p.flight.velocity), damage: 10, owner: 'enemy', life: 1, radius: 0.2 });
    for (let i = 0; i < 4; i++) sim.step(DT, controls(sim));
    return p.dmg.hull + p.dmg.shield < pool;
  };
  const [a, b] = [folded().player, opened().player];
  close(shotRadius(a), a.radius * STATS.folded.size, 'folded');
  close(shotRadius(b), b.radius * STATS.open.size, 'open');
  assert.equal(a.radius, b.radius);
  const off = (0.9 * (shotRadius(a) + shotRadius(b))) / 2 + 0.2;
  assert.equal(struck(folded(), off), false, 'folded');
  assert.equal(struck(opened(), off), true, 'open');
  assert.equal(shotRadius(flying(BASE_SHIP).player), flying(BASE_SHIP).player.radius, "any other ship's is its own radius");
});

test('a shock ring meets as much of it as the wings show', () => {
  const caught = (sim) => {
    const p = sim.player, r = 60;
    p.wings.stats = { ...p.wings.stats, toOpen: Infinity, toFold: Infinity };
    p.flight.velocity.set(0, 0, 0);
    const between = (STATS.folded.size + STATS.open.size) / 2;
    const center = p.flight.position.clone().add(new Vector3(r + between * p.radius, 0, 0)), ring = { center, r: r - 1e-3, band: 0, speed: 0, max: 100, damage: 0, scale: 1, shove: 0, hits: [], kind: 'kinetic', side: null, source: null };
    sim.rings.push(ring);
    sim.step(1e-6, controls(sim));
    return ring.hits.includes(p);
  };
  assert.equal(caught(folded()), false, 'folded');
  assert.equal(caught(opened()), true, 'open');
});

test('swinging open beside a wall moves it nowhere it was not going', () => {
  const path = (stats) => {
    const sim = folded(), p = sim.player, f = p.flight, rock = sim.asteroids[0];
    p.wings.stats = { ...STATS, open: { ...STATS.open, speed: STATS.folded.speed }, ...stats };
    rock.vel?.set(0, 0, 0);
    rock.pos.copy(f.position).addScaledVector(rightOf(f.quaternion, new Vector3()), rock.radius + p.radius + 0.05);
    f.velocity.set(0, 0, 0);
    f.throttle = 0;
    const start = f.position.clone();
    run(sim, 1, () => { f.velocity.set(0, 0, 0); return controls(sim, { brake: true }); });
    return f.position.clone().sub(start);
  };
  assert.ok(path({}).distanceTo(path({ toOpen: Infinity })) < 1e-9);
});

test('each gun rides its blade: folded, its shots leave from close along the hull; open, from out on the wings', () => {
  const out = (sim) => { const p = sim.player, g = gunPoint(p, 0, new Vector3()).sub(p.flight.position); return Math.abs(g.dot(rightOf(p.flight.quaternion, new Vector3()))); };
  const a = out(folded()), b = out(opened());
  assert.ok(a < b - 0.7, `${a.toFixed(2)} folded, ${b.toFixed(2)} open`);
});

test('it lies folded in a bay from the mouth on, and is launched folded', () => {
  const sim = quiet('compact', {}, blade({ side: 'compact' }));
  approach(sim, withCarrier(sim), 60);
  const events = flyIn(sim);
  assert.ok(events.some((e) => e.type === 'landing'));
  run(sim, 1, () => controls(sim, { brake: true }));
  assert.equal(sim.player.wings.t, 0, 'in the bay');
  while (sim.player.landing?.phase === 'glide') run(sim, 0.1, () => controls(sim));
  assert.ok(sim.launch());
  assert.deepEqual(moves(run(sim, 0.5, () => controls(sim))), [], 'and out of it');
  assert.equal(sim.player.wings.t, 0);
});

test('it stands open in a siege lock', () => {
  const sim = flying(blade({ side: 'hegemony' }), { abilities: { hegemony: { id: 'siegelock', level: 1 } } });
  settle(sim, 1, { boost: true }, 1.5);
  run(sim, 1, at(sim, 1, (i) => ({ ability: i < 3 })));
  assert.equal(sim.player.ability.active > 0, true, 'locked');
  assert.equal(sim.player.wings.t, 1);
});
