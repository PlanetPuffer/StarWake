// Where a navy's destroyer fights in a fleet battle (battle.js STATION, the destroyers design, §3): out ahead of its fleet,
// clear of its own capital's turrets, in sight, on top of nobody, clear of rocks, and there it stays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REACH } from '../src/sim/destroyer.js';
import { arriving } from '../src/sim/hyperspace.js';
import { DT, controls } from './simkit.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';

const TURRETS = 500; // how far a capital's turrets reach (ai.js TURRET_RANGE)
const OTHER = { hegemony: 'compact', compact: 'hegemony' }, isOne = (e) => e.role.startsWith('destroyer');
const capOf = (sim, e) => sim.capitals.find((c) => c.side === e.side);
const offTurrets = (cap, at) => Math.min(...cap.parts.filter((p) => p.role === 'pdturret').map((p) => p.flight.position.distanceTo(at)));
const offRocks = (sim, at) => Math.min(...sim.asteroids.filter((o) => o.alive).map((o) => o.pos.distanceTo(at) - o.radius));

for (const side of ['compact', 'hegemony']) test(`flying for the ${side}: each comes in out of both capitals' turrets, in sight of you or the middle, on top of nobody and clear of rocks, and fights there`, () => {
  for (const seed of [3, 4]) {
    const sim = battleSector({ seed, side, rival: OTHER[side], number: 10, destroyers: true }), seen = new Set(), steps = { all: 0, under: 0 };
    for (let t = 0; t < 200; t += DT) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      const { ours, theirs } = capitalsOf(sim), middle = ours.flight.position.clone().lerp(theirs.flight.position, 0.5);
      for (const e of sim.enemies) if (isOne(e) && e.alive) {
        const at = e.flight.position;
        if (!seen.has(e.id)) {
          seen.add(e.id);
          assert.ok(arriving(e), 'it jumps in');
          assert.ok(offTurrets(ours, at) > TURRETS && offTurrets(theirs, at) > TURRETS, `${e.role} out of the turrets' reach`);
          assert.ok(at.distanceTo(middle) < 1000, `${at.distanceTo(middle).toFixed(0)} off the middle`);
          assert.ok(offRocks(sim, at) > REACH, 'clear of rocks');
          const others = [sim.player, ...sim.enemies, ...sim.wing].filter((o) => o !== e && o.alive && !o.mount);
          assert.ok(others.every((o) => o.flight.position.distanceTo(at) > 150), 'on top of nobody');
        }
        steps.all++;
        if (offTurrets(capOf(sim, e), at) < TURRETS) steps.under++;
      }
    }
    assert.ok(seen.size >= 4, `${seen.size} came`);
    assert.ok(steps.under < 0.02 * steps.all, `under its own turrets ${(100 * steps.under / steps.all).toFixed(0)}% of the time`);
  }
});

test('with a rock on its station it comes in beside it', () => {
  const where = (rock) => {
    const sim = battleSector({ number: 10, destroyers: true });
    fly(sim, 20);
    if (rock) {
      const o = sim.asteroids.find((x) => x.alive && x.radius > 5);
      o.pos.copy(rock);
      o.vel?.set(0, 0, 0);
      o.hp = Infinity;
      sim.step(DT, controls(sim));
    }
    const had = new Set(sim.enemies.filter(isOne).map((e) => e.id));
    let at = null;
    for (let t = 0; t < 60 && !at; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); at = sim.enemies.find((e) => isOne(e) && !had.has(e.id))?.flight.position.clone() ?? null; }
    return { at, room: offRocks(sim, at) };
  };
  const free = where(null), beside = where(free.at);
  assert.ok(beside.at.distanceTo(free.at) > REACH, 'not in the rock');
  assert.ok(beside.room > REACH, `${beside.room.toFixed(0)} off the nearest rock`);
  assert.ok(beside.at.distanceTo(free.at) < 500, 'near its station still');
});
