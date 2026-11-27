// Your side's ships in the field (the fleet battles design, PR 3): an NPC built on your side, as your capital's
// fighters in a battle are, is on your side. You never target it, your fire and your wing's pass it by, it never comes
// for you or touches you, and it fights the other side's ships. An unaligned pilot has no side, so none is theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { comesForYou } from '../src/sim/ai.js';
import { DT, arena, controls, placeAhead, run } from './simkit.js';

const flying = (side) => shipStats({ ...startingProgress(1), side });
const compact = () => arena({}, {}, 5, { ship: flying('compact') });

test("an NPC of your side is friendly; of any other side, or for an unaligned pilot, it is not", () => {
  const sim = compact();
  const ours = sim.spawnEnemy('dart', new Vector3(0, 0, -200), undefined, undefined, { side: 'compact' });
  const theirs = sim.spawnEnemy('dart', new Vector3(40, 0, -200), undefined, undefined, { side: 'hegemony' });
  assert.equal(ours.friendly, true);
  assert.equal(theirs.friendly, false);
  const unaligned = arena();
  assert.equal(unaligned.spawnEnemy('dart', new Vector3(0, 0, -200), undefined, undefined, { side: 'compact' }).friendly, false);
});

test('you never target a friendly ship, nor do your shots or your wing hurt it', () => {
  const sim = compact();
  const ours = sim.spawnEnemy('dart', new Vector3(0, 0, -120), undefined, undefined, { side: 'compact' });
  assert.ok(!sim.foesOf('player').includes(ours));
  assert.ok(!sim.foesOf('wing').includes(ours));
  const hull = ours.dmg.hull + ours.dmg.shield;
  run(sim, 1.5, () => {
    placeAhead(sim, ours, 120);
    ours.stun = 1;
    return controls(sim, { fire: true });
  });
  assert.equal(ours.dmg.hull + ours.dmg.shield, hull, 'your bolts passed it by');
  assert.notEqual(sim.player.target, ours);
});

test("a friendly ship never comes for you; it goes for the other side's ships", () => {
  const sim = compact();
  const ours = sim.spawnEnemy('dart', new Vector3(0, 0, -300), undefined, undefined, { side: 'compact' });
  assert.equal(comesForYou(ours, sim), false);
  const theirs = sim.spawnEnemy('dart', new Vector3(0, 0, -900), undefined, undefined, { side: 'hegemony' });
  theirs.stun = 100;
  let fired = false;
  for (let i = 0; i < 10 / DT && !fired; i++) {
    sim.step(DT, controls(sim));
    fired = sim.drainEvents().some((e) => e.type === 'shot' && e.id === ours.id);
  }
  assert.equal(ours.ai.quarry, theirs, 'its quarry is the hostile dart');
  assert.ok(fired, 'it fired on the hostile dart');
});
