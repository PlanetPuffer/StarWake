// What each weapon of a battle on the ground looks like (src/render/warshots.js) against what the battle fires (src/sim/warexchange.js, groundwar.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOTS } from '../src/render/warshots.js';
import { ARMS } from '../src/sim/warexchange.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const size = ({ round: [w, h, l] }) => w * h * l;

test('every shot of a battle has a row of its own, no two alike, and what goes at a flier is the largest and as bright as any', () => {
  for (const of of Object.values(ARMS)) for (const arm of [of.arm, of.light?.rakes?.arm]) if (arm) assert.ok(SHOTS[arm], arm);
  const { tracer, ...rest } = SHOTS, own = Object.values(rest);
  for (const a of own) {
    assert.ok(size(a) < size(tracer) && a.bright <= tracer.bright);
    for (const b of own) assert.ok(a === b || size(a) > size(b) * 1.3 || size(b) > size(a) * 1.3 || Math.abs(a.round[2] / a.round[0] - b.round[2] / b.round[0]) > 3);
  }
  assert.ok(SHOTS.cannon.round.every((r, i) => r <= [3.2, 3.2, 17][i] / 2), 'half what it was, or less');
});

test('what is fired at you is a tracer, what goes along the ground never is', () => {
  const sim = warSim({ seed: 4 }), { armies: [, theirs], field: { at } } = sim.groundFight, kinds = new Set(), low = new Set();
  sim.invincible = true;
  for (let i = 0; i < 60 / DT; i++) {
    // Low over their front line, then high out of reach: a light gun with you to shoot at leaves the ground alone, and here that can be all of them.
    const x = at.x(1200 - theirs.fore, 0), z = at.z(1200 - theirs.fore, 0), over = i < 40 / DT ? 90 : 900;
    sim.player.flight.position.set(x, sim.terrain.surfaceAt(x, z) + over, z);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'shot' && ev.arm) (ev.dir.y > 0.3 ? kinds : low).add(ev.arm);
  }
  assert.deepEqual([...kinds], ['tracer']);
  assert.ok(low.has('cannon') && low.has('light'));
});
