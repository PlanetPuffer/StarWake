// Side abilities in the sim (the sides design, §5): each in a quiet arena, on its key, as its rule says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { forwardOf } from '../src/sim/flight.js';
import { STRIKE_FALL, STRIKE_GAP, strikePattern } from '../src/sim/abilities.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { DT, arena, controls, dartAhead, placeAhead, run } from './simkit.js';

/** A ship flying for `side`, its stock Wayfarer. */
const shipFor = (side) => shipStats({ ...startingProgress(0), side });

/** A quiet arena for a pilot flying for `side` with ability `id` at `level` fitted for that side. */
function fitted(id, side, level = 1, loadout = {}) {
  const sim = arena({ ...loadout, abilities: { [side]: { id, level } } }, {}, 5, { ship: shipFor(side) });
  return sim;
}

/** Press the ability key on step `at` of a run (held one step), with `extra` controls on every step. */
const press = (sim, at = 2, extra = {}) => (i) => controls(sim, { ...extra, ability: i === at });

/** An enemy bolt of `damage` fired at the player from just ahead, landing in a step or two. */
function boltAt(sim, damage) {
  const p = sim.player.flight.position;
  const from = forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(15).add(p);
  sim.projectiles.spawn({ pos: from, vel: p.clone().sub(from).setLength(600), damage, owner: 'enemy', life: 1, radius: 0.6 });
}

test('an ability is armed only for its own side: another side\'s, or none, arms nothing', () => {
  assert.equal(fitted('phaseblink', 'compact').player.ability.id, 'phaseblink');
  const other = arena({ abilities: { compact: { id: 'phaseblink', level: 1 } } }, {}, 5, { ship: shipFor('hegemony') });
  assert.equal(other.player.ability, null);
  const none = arena({ abilities: { compact: { id: 'phaseblink', level: 1 } } });
  assert.equal(none.player.ability, null, 'unaligned');
});

test('a phase blink jumps ahead at once and nothing lands on the ship for its window', () => {
  const sim = fitted('phaseblink', 'compact');
  sim.invincible = false;
  const st = statsFor('phaseblink', 1), start = sim.player.flight.position.clone();
  const events = run(sim, 3 * DT, press(sim));
  assert.ok(events.some((e) => e.type === 'blink'));
  const moved = sim.player.flight.position.distanceTo(start);
  assert.ok(Math.abs(moved - st.distance) < 5, `jumped ${moved.toFixed(1)}`);
  const d = sim.player.dmg, before = d.shield + d.hull;
  boltAt(sim, 20);
  run(sim, 0.1, () => controls(sim));
  assert.equal(d.shield + d.hull, before, 'out of phase: the bolt does nothing');
  run(sim, st.duration, () => controls(sim));
  boltAt(sim, 20);
  run(sim, 0.1, () => controls(sim));
  assert.ok(d.shield + d.hull < before, 'back in phase it lands');
  assert.ok(sim.player.ability.cooldown > 0);
});

test('a phase blink stops short of a rock in its way', () => {
  const sim = fitted('phaseblink', 'compact');
  const rock = sim.asteroids[0], st = statsFor('phaseblink', 1);
  const p = sim.player.flight;
  rock.pos.copy(forwardOf(p.quaternion, new Vector3()).multiplyScalar(st.distance).add(p.position));
  rock.radius = 40;
  sim.obstacleGrid.clear();
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  run(sim, 3 * DT, press(sim));
  assert.ok(p.position.distanceTo(rock.pos) > rock.radius + sim.player.radius, 'not inside the rock');
});

test('armour surge takes its cut off every hit while it runs', () => {
  const sim = fitted('armoursurge', 'hegemony');
  sim.invincible = false;
  const st = statsFor('armoursurge', 1), d = sim.player.dmg;
  d.shield = d.shieldMax = 0;
  run(sim, 3 * DT, press(sim));
  boltAt(sim, 20);
  run(sim, 0.1, () => controls(sim));
  const surged = d.hullMax - d.hull;
  run(sim, st.duration, () => controls(sim));
  const hull = d.hull;
  boltAt(sim, 20);
  run(sim, 0.1, () => controls(sim));
  const plain = hull - d.hull;
  assert.ok(plain > 0 && Math.abs(surged / plain - (1 - st.cut)) < 1e-6, `${surged} against ${plain}`);
});

test('beam surge makes the energy shots pierce the ship they hit to the next', () => {
  const hits = (surge) => {
    const sim = fitted('beamsurge', 'compact');
    const near = dartAhead(sim, 200), far = dartAhead(sim, 260);
    run(sim, 1.2, (i) => controls(sim, { fire: true, ability: surge && i === 2 }));
    return [near.dmg.hull < 1000, far.dmg.hull < 1000];
  };
  assert.deepEqual(hits(false), [true, false], 'without it the first ship stops the bolts');
  assert.deepEqual(hits(true), [true, true]);
});

test('beam surge does nothing for kinetic shots', () => {
  const sim = fitted('beamsurge', 'compact', 1, { primary: { id: 'rail', level: 1 } });
  run(sim, 3 * DT, press(sim));
  assert.ok(sim.player.ability.active > 0);
  assert.equal(sim.player.primary.shot.pierce, statsFor('rail', 1).pierce);
});

test('an arc burst strikes every enemy close around the ship at once, and nothing beyond its radius', () => {
  const sim = fitted('arcburst', 'compact');
  const st = statsFor('arcburst', 1);
  const near = dartAhead(sim, 60), far = dartAhead(sim, st.radius + 120);
  for (const e of [near, far]) e.dmg.hull = e.dmg.hullMax = e.dmg.shield = e.dmg.shieldMax = 1000;
  const total = (e) => e.dmg.hull + e.dmg.shield;
  const events = run(sim, 3 * DT, press(sim));
  const burst = events.find((e) => e.type === 'arcBurst');
  assert.ok(burst && burst.radius === st.radius, 'the ring goes off, its radius told');
  assert.ok(total(near) < 2000 - 0.4 * st.damage, `the near dart is struck: ${(2000 - total(near)).toFixed(1)}`);
  assert.equal(total(far), 2000, 'the far one is out of it');
  assert.equal(sim.player.ability.active, 0, 'instant: it cools down from the press');
  assert.ok(sim.player.ability.cooldown > 0);
});

test('every ability event is a registered event', () => {
  for (const type of ['ability', 'abilityRefused', 'arcBurst', 'blink', 'clamp', 'strikeMark']) assert.ok(EVENT_TYPES.includes(type), type);
});

test('a tractor clamp reels its target in before the nose and holds it jammed; it refuses with nothing to take', () => {
  const sim = fitted('tractorclamp', 'hegemony');
  const st = statsFor('tractorclamp', 1);
  const events = run(sim, 0.2, (i) => controls(sim, { ability: i === 2 }));
  assert.ok(events.some((e) => e.type === 'abilityRefused' && e.reason === 'none'));
  assert.equal(sim.player.ability.cooldown, 0, 'a refusal costs no cooldown');
  const dart = dartAhead(sim, 350);
  dart.stun = 0;
  run(sim, 0.1, () => controls(sim));
  assert.equal(sim.player.target, dart);
  run(sim, 3 * DT, press(sim));
  assert.equal(sim.player.ability.held, dart);
  run(sim, st.reel + 0.2, () => controls(sim));
  const gap = dart.flight.position.distanceTo(sim.player.flight.position);
  assert.ok(gap < sim.player.radius + dart.radius + 30, `held ${gap.toFixed(1)} off`);
  assert.ok(dart.stun > 0, 'jammed');
  run(sim, st.duration, () => controls(sim));
  assert.equal(sim.player.ability.held, null, 'let go');
  assert.ok(sim.player.ability.cooldown > 0);
});

test('a clamp will not take a ship that fights only you, nor one out of reach', () => {
  const sim = fitted('tractorclamp', 'hegemony');
  const dart = dartAhead(sim, 300);
  dart.fenced = true;
  run(sim, 0.1, () => controls(sim));
  let events = run(sim, 3 * DT, press(sim));
  assert.ok(events.some((e) => e.type === 'abilityRefused' && e.reason === 'big'));
  dart.fenced = false;
  placeAhead(sim, dart, statsFor('tractorclamp', 1).reach + 100);
  run(sim, 0.1, () => controls(sim));
  events = run(sim, 3 * DT, press(sim));
  assert.ok(events.some((e) => e.type === 'abilityRefused' && e.reason === 'far'));
});

test('a clamp lets go at once when the ship it holds dies, and cools down', () => {
  const sim = fitted('tractorclamp', 'hegemony');
  const dart = dartAhead(sim, 300);
  run(sim, 0.1, () => controls(sim));
  run(sim, 3 * DT, press(sim));
  assert.equal(sim.player.ability.held, dart);
  dart.alive = false;
  const events = run(sim, 2 * DT, () => controls(sim));
  assert.equal(sim.player.ability.held, null);
  assert.equal(sim.player.ability.active, 0, 'its run ends with its ship');
  assert.ok(sim.player.ability.cooldown > 0);
  assert.ok(events.some((e) => e.type === 'ability' && !e.on));
});

test('a clamp will not take a ship the world holds in place: a latched leech, a perched barbshell, a ground site', () => {
  const sim = fitted('tractorclamp', 'hegemony');
  const dart = dartAhead(sim, 300);
  dart.grounded = true;
  run(sim, 0.1, () => controls(sim));
  const events = run(sim, 3 * DT, press(sim));
  assert.ok(events.some((e) => e.type === 'abilityRefused' && e.reason === 'fast'));
  assert.equal(sim.player.ability.cooldown, 0);
});

for (const id of ['arcburst', 'mortarstrike', 'tractorclamp']) {
  test(`${id === 'arcburst' ? 'an arc burst' : id === 'mortarstrike' ? 'a mortar strike' : 'a tractor clamp'} breaks a cloak, as firing does`, () => {
    const side = id === 'arcburst' ? 'compact' : 'hegemony';
    const sim = fitted(id, side, 1, { modules: [{ id: 'cloak', level: 5 }] });
    dartAhead(sim, 300);
    run(sim, 0.1, () => controls(sim));
    run(sim, 2 * DT, (i) => controls(sim, { modules: [i === 1, false] }));
    assert.equal(sim.player.cloaked, true, 'cloaked');
    run(sim, 3 * DT, press(sim));
    assert.ok(sim.player.ability.active > 0 || sim.player.ability.cooldown > 0, 'it went');
    assert.equal(sim.player.cloaked, false);
  });
}

test('a mortar strike shells its target\'s spot after its delay, in its pattern', () => {
  const sim = fitted('mortarstrike', 'hegemony');
  const st = statsFor('mortarstrike', 1);
  const dart = dartAhead(sim, 450);
  run(sim, 0.1, () => controls(sim));
  const mark = dart.flight.position.clone();
  const hold = (i) => { placeAhead(sim, dart, 450); return controls(sim, { ability: i === 2 }); };
  const early = run(sim, st.delay - 0.05, hold);
  const marked = early.find((e) => e.type === 'strikeMark');
  assert.ok(marked && marked.pos.distanceTo(mark) < 5, 'marked on the target');
  assert.ok(!early.some((e) => e.type === 'burst'), 'nothing lands before the delay');
  const bursts = run(sim, st.shells * STRIKE_GAP + 0.3, hold).filter((e) => e.type === 'burst' && e.kind === 'shell');
  assert.equal(bursts.length, st.shells);
  const spots = strikePattern(st.shells, st.radius);
  bursts.forEach((b, k) => {
    const [x, z] = spots[k];
    assert.ok(b.pos.distanceTo(marked.pos.clone().add(new Vector3(x, 0, z))) < 12, `shell ${k} on its spot`);
  });
  assert.ok(dart.dmg.hull < 1000, 'the target took the shelling');
});

test('a strike\'s pattern fills its disc, its shells falling one gap apart', () => {
  const spots = strikePattern(6, 70);
  for (const [x, z] of spots) assert.ok(Math.hypot(x, z) <= 70);
  assert.ok(Math.hypot(...spots[0]) < Math.hypot(...spots[5]));
  assert.deepEqual(strikePattern(6, 70), spots, 'no draws');
  assert.ok(STRIKE_FALL < statsFor('mortarstrike', 1).delay);
});

test('with no target a mortar strike marks the spot straight ahead', () => {
  const sim = fitted('mortarstrike', 'hegemony');
  const st = statsFor('mortarstrike', 1), p = sim.player.flight;
  const ahead = forwardOf(p.quaternion, new Vector3()).multiplyScalar(st.ahead).add(p.position);
  const events = run(sim, 3 * DT, press(sim));
  const marked = events.find((e) => e.type === 'strikeMark');
  assert.ok(marked && marked.pos.distanceTo(ahead) < 5);
});

test('the ship dying ends a running ability and lets a clamped ship go', () => {
  const sim = fitted('tractorclamp', 'hegemony');
  const dart = dartAhead(sim, 300);
  dart.stun = 0;
  run(sim, 0.1, () => controls(sim));
  run(sim, 3 * DT, press(sim));
  assert.equal(sim.player.ability.held, dart);
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 1;
  boltAt(sim, 50);
  run(sim, 0.1, () => controls(sim));
  assert.equal(sim.player.alive, false);
  assert.equal(sim.player.ability.active, 0);
  assert.equal(sim.player.ability.held, null);
});

test('a planet sector\'s next leg goes on with the ability cooling down as it was left', async () => {
  const { foldLeg, sectorOptions, createRun } = await import('../src/sim/run.js');
  const { createSim } = await import('../src/sim/world.js');
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const ship = shipFor('hegemony'), armed = mergeLoadout({ abilities: { hegemony: { id: 'armoursurge', level: 2 } } });
  const run = { ...createRun(7), sector: 3, planet: true };
  const space = createSim({ ...sectorOptions(run), loadout: armed, ship });
  space.player.ability.cooldown = 7.5;
  const surface = createSim({ ...sectorOptions(foldLeg(run, space, 'surface')), loadout: armed, ship });
  const a = surface.player.ability;
  assert.deepEqual([a.id, a.level, a.active, a.cooldown], ['armoursurge', 2, 0, 7.5]);
});
