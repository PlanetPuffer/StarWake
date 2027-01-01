// The rogues' cruiser remembers, and comes back (src/sim/roguecruiserback.js; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { PART } from '../src/gen/roguecruiserplan.js';
import { ARMED, LEAVES, UNDER_FIRE } from '../src/sim/roguecruiser.js';
import { noteHarm } from '../src/sim/bossquarry.js';
import { CAGED, FRESH, HULLS, PLATED, SOONEST, afterMeeting, bountyOf, mergeSheath } from '../src/sim/roguecruiserback.js';
import { stageOf } from '../src/sim/roguecruiserguns.js';
import { mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { ROGUE_BOUNTY } from '../src/sim/sides.js';
import { createSim } from '../src/sim/world.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, arena, controls } from './simkit.js';

const back = (escapes, plated = null) => ({ escapes, plated });
const run = (sim, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim)); each(sim.drainEvents()); } };
/** A sector with it called as `memory` has it. */
function called(memory, each) {
  const sim = arena({}, {}, 5);
  sim.invincible = true;
  const c = sim.callRogueCruiser(11, { back: memory });
  run(sim, DT / 2, each);
  return { sim, c };
}
/** What one shot of yours of `kind` at `ship`, from `way` out, costs its hull. */
function shoot(sim, ship, damageKind, way, damage = 20) {
  const was = ship.dmg.hull, n = way.clone().normalize();
  sim.projectiles.spawn({ pos: ship.flight.position.clone().addScaledVector(n, 130), vel: n.clone().multiplyScalar(-400).add(ship.flight.velocity), damage, damageKind, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 60 && ship.dmg.hull === was; i++) run(sim, DT / 2);
  return was - ship.dmg.hull;
}
const engineOf = (c) => c.parts.find((p) => p.role === 'sheathengine');
const behind = (c) => new Vector3(0, 0, 1).applyQuaternion(c.flight.quaternion);

test('its hull at its meetings: 100, 70, 100, then 150 in the hundred for good, its parts as much of it as ever', () => {
  const whole = called(FRESH).c.dmg.hullMax;
  for (const [escapes, share] of [[0, 1], [1, 0.7], [2, 1], [3, 1.5]]) {
    const { c } = called(back(escapes));
    assert.ok(Math.abs(c.dmg.hullMax / whole - share) < 1e-9, `${escapes}`);
    assert.equal(c.dmg.hull, c.dmg.hullMax);
    assert.ok(c.parts.length > 0 && c.parts.every((p) => p.alive && p.dmg.hull === p.dmg.hullMax), 'whole');
    const gun = c.parts.find((p) => p.role === 'sheathgun');
    assert.ok(Math.abs(gun.dmg.hullMax - gun.plate.share * ARMED * c.dmg.hullMax) < 1e-6);
  }
});

test('from its first return its engines are caged, and still cost less to shoot off than they take off its hull', () => {
  const { c } = called(back(1)), e = engineOf(c);
  assert.ok(Math.abs(e.dmg.hullMax - PART[e.of].share * c.dmg.hullMax * CAGED) < 1e-6);
  assert.ok(CAGED > 1 && CAGED / PART[e.of].takes < 1);
  const bare = called(FRESH).c, one = engineOf(bare);
  assert.ok(Math.abs(one.dmg.hullMax - PART[one.of].share * bare.dmg.hullMax) < 1e-6);
});

test('its plates take a quarter off the one kind, on its hull and on its parts, and nothing off the others', () => {
  for (const kind of ['energy', 'kinetic']) for (const on of [(c) => c, engineOf]) {
    const hit = (memory) => { const { sim, c } = called(memory), s = on(c); return shoot(sim, s, kind, behind(c)); };
    const bare = hit(back(1)), same = hit(back(1, kind)), other = hit(back(1, 'explosive'));
    assert.ok(bare > 0, 'it is hit');
    assert.ok(Math.abs(same / bare - PLATED) < 0.01, `${kind}: ${same} of ${bare}`);
    assert.ok(Math.abs(other / bare - 1) < 0.01);
  }
});

test('back, it skips its opening stage every time; later stages come by share as ever, and at 150 in the hundred it is in its last from the start', () => {
  for (const [escapes, ...stages] of [[0, 0, 1, 2], [1, 1, 1, 2], [2, 1, 1, 2], [3, 2, 2, 2]]) {
    const { c } = called(back(escapes));
    for (const [i, share] of [1, 0.5, 0.2].entries()) {
      c.dmg.hull = share * c.dmg.hullMax;
      assert.equal(stageOf(c), stages[i], `${escapes} away, ${share} of its hull left`);
    }
  }
});

test('at 150 in the hundred it begins nothing alone, its hull whole; at its first return it does', () => {
  const alone = (escapes) => {
    const { sim, c } = called(back(escapes));
    let n = 0, one = 0, was = 0;
    run(sim, 90, () => {
      c.dmg.hull = c.dmg.hullMax;
      if (c.arms.count === was) return;
      was = c.arms.count; n++;
      if (!c.arms.last.includes(' ')) one++;
    });
    return { n, one };
  };
  const most = alone(3), first = alone(1);
  assert.ok(most.n >= 5, `${most.n} attacks`);
  assert.equal(most.one, 0);
  assert.ok(first.one > 0);
});

test('it still runs below 15 in the hundred of the hull of that meeting; away, the sector says so, and what hurt it most', () => {
  const { sim, c } = called(back(3));
  c.fly.fought = 99;
  shoot(sim, c, 'kinetic', behind(c), 30);
  shoot(sim, c, 'energy', behind(c), 5);
  c.dmg.hull = (LEAVES + 0.02) * c.dmg.hullMax;
  run(sim, 0.1);
  assert.equal(c.fly.leaving, false);
  c.dmg.hull = (LEAVES - 0.01) * c.dmg.hullMax;
  run(sim, 0.1);
  assert.equal(c.fly.leaving, true);
  assert.equal(sim.rogueCruiserEnd, null);
  const far = sim.player.flight.position;
  for (let t = 0; t < 60 && !sim.rogueCruiserEnd; t += 1) { far.copy(c.flight.position).addScaledVector(behind(c), 3000); sim.player.flight.quaternion.copy(c.flight.quaternion).multiply({ x: 0, y: 1, z: 0, w: 0 }); run(sim, 1); }
  assert.deepEqual(sim.rogueCruiserEnd, { fled: true, by: 'kinetic' });
});

test('it has got away from when it no longer holds its wave, though you still watch it go; not while you keep up with it, nor once it is destroyed after all', () => {
  const { sim, c } = called(back(1));
  shoot(sim, c, 'kinetic', behind(c), 30);
  c.dmg.hull = (LEAVES - 0.01) * c.dmg.hullMax;
  run(sim, 0.1);
  const watch = (off) => { for (let t = 0; t < 3; t += 0.1) { sim.player.flight.position.copy(c.flight.position).addScaledVector(behind(c), off); sim.player.flight.quaternion.copy(c.flight.quaternion); run(sim, 0.1); } return sim.rogueCruiserEnd; };
  assert.equal(watch(600), null);
  assert.deepEqual(watch(3000), { fled: true, by: 'kinetic' });
  assert.ok(c.alive && c.fly.leaving, 'in your sight it is still there');
  assert.deepEqual(afterMeeting(back(1), { cleared: true, player: sim.player, rogueCruiserEnd: sim.rogueCruiserEnd }), back(2, 'kinetic'));
  assert.equal(watch(600), null);
  watch(3000);
  sim.cleared = true;
  assert.deepEqual(watch(600), { fled: true, by: 'kinetic' }, 'the sector cleared, going after it takes nothing back');
  c.dmg.hull = 0.01;
  for (let i = 0; i < 20 && c.alive; i++) shoot(sim, c, 'kinetic', behind(c), 200);
  assert.deepEqual([c.alive, sim.rogueCruiserEnd], [false, { fled: false, by: null }]);
});

test('it wears by the hull of that meeting: under fire for as long, one of half as much hull again is worn by two thirds of it, one of 70 in the hundred by more', () => {
  const fought = [0, 1, 2, 3].map((escapes) => {
    const { sim, c } = called(back(escapes));
    noteHarm(c, 0, 1, sim.time);
    run(sim, UNDER_FIRE / 2);
    return c.fly.fought;
  });
  HULLS.forEach((hull, i) => assert.ok(Math.abs(fought[i] * hull - fought[0]) < 1e-9 && fought[0] > UNDER_FIRE / 2 - 0.1, `${fought}`));
});

test('time under the kind its plates are against wears it by as much as they let through, till it is hit with another', () => {
  const wears = (memory, ...kinds) => {
    const { sim, c } = called(memory);
    return kinds.map((kind) => {
      assert.ok(shoot(sim, c, kind, behind(c)) > 0, 'it is hit');
      const was = c.fly.fought;
      run(sim, UNDER_FIRE / 2);
      return c.fly.fought - was;
    });
  };
  const [bare] = wears(back(2), 'energy'), [same, other, again] = wears(back(2, 'energy'), 'energy', 'kinetic', 'energy');
  assert.ok(bare > UNDER_FIRE / 2 - 0.1, `${bare}`);
  for (const [n, share] of [[same, PLATED], [other, 1], [again, PLATED]]) assert.ok(Math.abs(n / bare - share) < 0.01, `${n} of ${bare}, not ${share}`);
});

test('destroyed, it is done with, and its bounty grows by half of it for each escape, its parts paying what they did', () => {
  for (const [escapes, credits] of [[0, 240], [1, 360], [2, 480], [3, 600]]) {
    const { sim, c } = called(back(escapes)), told = [], was = sim.bounty;
    assert.equal(bountyOf(ROGUE_BOUNTY.sheath, back(escapes)), credits);
    c.dmg.hull = 1;
    shoot(sim, c, 'energy', behind(c), 400);
    run(sim, 0.1, (evs) => told.push(...evs));
    assert.deepEqual(sim.rogueCruiserEnd, { fled: false, by: null });
    assert.equal(sim.bounty - was, credits);
  }
});

test('an escape counts only from a sector cleared; lost, left or died in, all is as it was; destroyed always clears it', () => {
  const fled = { rogueCruiserEnd: { fled: true, by: 'energy' }, cleared: true, player: { alive: true } };
  assert.deepEqual(afterMeeting(FRESH, fled), back(1, 'energy'));
  assert.deepEqual(afterMeeting(back(1, 'energy'), { ...fled, rogueCruiserEnd: { fled: true, by: 'kinetic' } }), back(2, 'kinetic'));
  assert.deepEqual(afterMeeting(back(2, 'energy'), { ...fled, rogueCruiserEnd: { fled: true, by: null } }), back(3, 'energy'), 'its old plates stay');
  assert.deepEqual(afterMeeting(back(3, 'energy'), fled), back(3, 'energy'), 'three is the most');
  for (const not of [{ cleared: false }, { player: { alive: false } }, { rogueCruiserEnd: null }]) assert.deepEqual(afterMeeting(back(1, 'energy'), { ...fled, ...not }), back(1, 'energy'));
  assert.deepEqual(afterMeeting(back(3, 'energy'), { ...fled, rogueCruiserEnd: { fled: false, by: null }, cleared: false }), FRESH);
});

test('a run has it back two sectors on at the soonest, as it remembers; destroyed, not again in that run; and the save keeps it', () => {
  const at = (sector, memory) => ({ ...createRun(3, [], 'wayfarer', null, {}, 0), sector, boss: null, sheath: memory });
  const after = (from, end) => {
    const sim = createSim(sectorOptions(from));
    Object.assign(sim, { rogueCruiserMet: true, rogueCruiserEnd: end, cleared: true });
    return { sim, next: advanceRun(from, sim, routeCards(from)[0]) };
  };
  const { sim, next } = after(at(7, FRESH), { fled: true, by: 'energy' });
  assert.deepEqual(next.sheath, back(1, 'energy'));
  assert.equal(SOONEST, 2);
  assert.equal(sectorOptions(next).sector.cruiserMet, true, 'not in the very next');
  const open = sectorOptions({ ...next, sector: 9 }).sector;
  assert.equal(open.cruiserMet, undefined);
  assert.deepEqual(open.sheath, back(1, 'energy'));
  const broken = after(at(7, back(3, 'energy')), { fled: false, by: null }).next;
  assert.deepEqual(broken.sheath, FRESH);
  assert.equal(sectorOptions({ ...broken, sector: 12 }).sector.cruiserMet, true);
  const { progress } = endRun(at(7, FRESH), sim, startingProgress(1));
  assert.deepEqual(progress.sheath, back(1, 'energy'));
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(progress)), 1).sheath, back(1, 'energy'));
  assert.deepEqual(resetProgress(progress, 2).sheath, back(1, 'energy'), 'it was not bought');
});

test('a save from before it, or a spoiled one, reads as never met', () => {
  const old = startingProgress(1);
  delete old.sheath;
  assert.deepEqual(mergeProgress(old, 1).sheath, FRESH);
  for (const bad of [null, 3, [], { escapes: -1 }, { escapes: 'x', plated: 'energy' }, { escapes: 0, plated: 'energy' }]) assert.deepEqual(mergeSheath(bad), FRESH);
  assert.deepEqual(mergeSheath({ escapes: 9, plated: 'cheese' }), back(3));
});

test('back, it is told of in one line, with what it is plated against', () => {
  const told = [];
  called(back(2, 'kinetic'), (evs) => told.push(...evs));
  const ev = told.find((e) => e.type === 'sheath' && e.what === 'comes');
  const says = (e) => messageFor(e, {}).news.text;
  assert.equal(says(ev), 'THE ROGUE CRUISER IS BACK · PLATED AGAINST KINETIC');
  assert.match(says({ ...ev, plated: null }), /IS BACK · ITS ENGINES ARE CAGED$/);
  assert.match(says({ ...ev, escapes: 0, plated: null }), /^A ROGUE CRUISER IS HERE/);
});
