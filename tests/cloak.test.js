// The cloak: enemies lose the player, stop firing and fly to where they last saw them; firing breaks it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { target } from '../src/sim/ai.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { DT, arena, controls, killPlayer, respawn, run } from './simkit.js';

const E = { modules: [true, false] };
const pressE = (sim) => [...run(sim, DT, () => controls(sim)), ...run(sim, DT, () => controls(sim, E))];
const enemyShots = (events) => events.filter((e) => e.type === 'shot' && e.owner === 'enemy');

/** Six darts in a ring 150 ahead of the player, facing it, free to fly and fire. */
function ring(sim) {
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3()), right = rightOf(p.quaternion, new Vector3());
  const up = new Vector3().crossVectors(right, fwd);
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    const pos = p.position.clone().addScaledVector(fwd, 150).addScaledVector(right, 30 * Math.cos(a)).addScaledVector(up, 30 * Math.sin(a));
    return sim.spawnEnemy('dart', pos);
  });
}

test('enemies fire no shots at a cloaked player', () => {
  const open = arena();
  ring(open);
  assert.ok(enemyShots(run(open, 4, () => controls(open))).length > 0, 'uncloaked, the darts fire');

  const sim = arena({ modules: [{ id: 'cloak', level: 1 }] });
  ring(sim);
  const pressed = pressE(sim);
  assert.ok(pressed.some((e) => e.type === 'cloak' && e.on), 'cloak on');
  assert.ok(EVENT_TYPES.includes('cloak'));
  assert.equal(sim.player.cloaked, true);
  assert.deepEqual(enemyShots(run(sim, 3.9, () => controls(sim))), [], 'no shots while cloaked');
});

test('cloaked, enemies fly to where they last saw the player', () => {
  for (const cloak of [true, false]) {
    const sim = arena({ modules: [{ id: 'cloak', level: 5 }] });
    const p = sim.player.flight;
    if (cloak) pressE(sim);
    const seen = p.position.clone();
    const side = rightOf(p.quaternion, new Vector3());
    // Darts 400 off to the side, heading for the player; then the player jumps 800 along its nose.
    const darts = [-20, 0, 20].map((k) => sim.spawnEnemy('dart', seen.clone().addScaledVector(side, 400).add(new Vector3(0, k, 0))));
    p.position.addScaledVector(forwardOf(p.quaternion, new Vector3()), 800);
    if (cloak) assert.deepEqual(target(sim).position.toArray(), seen.toArray(), 'the AI aims at the last-seen point');
    const before = darts.map((d) => [d.flight.position.distanceTo(seen), d.flight.position.distanceTo(p.position)]);
    run(sim, 2, () => controls(sim));
    darts.forEach((d, i) => {
      const toSeen = d.flight.position.distanceTo(seen), toPlayer = d.flight.position.distanceTo(p.position);
      if (cloak) {
        assert.ok(toSeen < before[i][0] - 50, `dart ${i} closed on the last-seen point: ${before[i][0]} → ${toSeen}`);
        assert.ok(toPlayer >= before[i][1] - 1, `dart ${i} did not close on the hidden player: ${before[i][1]} → ${toPlayer}`);
      } else {
        assert.ok(toPlayer < before[i][1] - 50, `uncloaked, dart ${i} chases the player`);
      }
    });
  }
});

test('firing the guns breaks the cloak', () => {
  const sim = arena({ modules: [{ id: 'cloak', level: 1 }] });
  pressE(sim);
  const ev = run(sim, DT, () => controls(sim, { fire: true }));
  assert.equal(sim.player.cloaked, false);
  assert.ok(ev.some((e) => e.type === 'cloak' && !e.on));
  assert.ok(ev.some((e) => e.type === 'module' && e.id === 'cloak' && !e.on));
  const m = sim.player.modules[0];
  assert.ok(m.active === 0 && m.cooldown > 19.9, 'its cooldown started');
});

test('firing a secondary breaks the cloak; holding a lock does not', () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }], modules: [{ id: 'cloak', level: 5 }] });
  pressE(sim);
  run(sim, 0.3, () => controls(sim, { secondary: true }));
  assert.equal(sim.player.cloaked, true, 'holding the trigger is not firing');
  const ev = run(sim, DT, () => controls(sim));
  assert.ok(ev.some((e) => e.type === 'missile'), 'the release fired');
  assert.equal(sim.player.cloaked, false);
});

test('after any end of the cloak enemies track the real player again', () => {
  const ends = {
    timer: (sim) => run(sim, 4.1, () => controls(sim)),
    fire: (sim) => run(sim, DT, () => controls(sim, { fire: true })),
    death: (sim) => respawn(sim),
  };
  for (const [how, end] of Object.entries(ends)) {
    const sim = arena({ modules: [{ id: 'cloak', level: 1 }] });
    pressE(sim);
    assert.equal(sim.player.cloaked, true, how);
    end(sim);
    run(sim, DT, () => controls(sim));
    assert.equal(sim.player.cloaked, false, how);
    assert.equal(target(sim), sim.player.flight, `${how}: the AI aims at the player`);
  }
});

test('a cloak ends at death, and the respawned ship can cloak again at once', () => {
  const sim = arena({ modules: [{ id: 'cloak', level: 1 }] });
  pressE(sim);
  const ev = killPlayer(sim);
  assert.ok(ev.some((e) => e.type === 'cloak' && !e.on));
  run(sim, 2.5, () => controls(sim));
  assert.ok(sim.player.alive);
  assert.ok(pressE(sim).some((e) => e.type === 'cloak' && e.on), 'fresh modules are ready');
});
