// What the place itself is heard to do (src/audio/ambient.js): the wind of a planet and of a comet's trail, on real
// sims, and a dead ship's groans.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { RUSH, createGroaning, lineNear, windOn } from '../src/audio/ambient.js';
import { hullGap } from '../src/sim/boss.js';
import { COMET, freeAt } from '../src/sim/spaceevents.js';
import { groundSim } from './groundkit.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';
import { stage } from './spacekit.js';
import { wreckSim } from './wreckkit.js';

test("a planet's wind is your speed through its air, and a gust's where that is the more", () => {
  const sim = groundSim(), v = sim.player.flight.velocity, gust = { phase: 'blow', timer: 1 };
  const over = (speed, hazards) => { v.set(speed * sim.playerParams.boostSpeed, 0, 0); return windOn(Object.create(sim, { hazards: { value: hazards } })); };
  assert.equal(over(0.5, null), 0.5);
  assert.equal(over(3, null), 1);
  assert.equal(over(0.5, { gust }), 1);
  sim.player.alive = false;
  assert.equal(over(0.5, { gust }), 0);
});

test('in space there is no wind but a comet\'s trail: it rises as the trail nears, is quiet even in it, and goes with it', () => {
  const sim = stage({ seed: 1, number: 6, hands: 'average', environment: 'belt' }), p = sim.player.flight.position;
  sim.invincible = true;
  sim.step(DT, controls(sim));
  assert.equal(windOn(sim), 0);
  assert.ok(sim.callSpaceEvent());
  assert.equal(sim.space.kind, 'comet');
  const e = sim.space, levels = [];
  for (let t = 0; t < 60; t += DT) { sim.step(DT, controls(sim)); levels.push(windOn(sim)); }
  const most = Math.max(...levels), jump = Math.max(...levels.map((l, i) => Math.abs(l - (levels[i - 1] ?? 0))));
  assert.ok(levels[0] === 0 && most > 0 && most <= RUSH, `${levels[0]} to ${most}`);
  assert.ok(jump < 0.02, `a step of ${jump} in one frame`); // the lump and the trail's end pass without a cut
  e.phase = 'on'; // it has left by now
  const across = new Vector3(0, 1, 0).cross(e.dir).normalize(), at = (off) => { p.copy(e.from).addScaledVector(e.dir, e.length / 2).addScaledVector(across, off); return windOn(sim); };
  assert.ok(freeAt(e, (at(0), p)));
  assert.equal(at(0), RUSH);
  assert.ok(at(COMET.far) < RUSH && at(COMET.far) > at(COMET.far + 100) && at(COMET.far + 100) > 0);
  assert.equal(at(COMET.far + 300), 0);
  at(0);
  e.phase = 'over';
  assert.equal(windOn(sim), 0);
});

test('a dead ship groans as you come close to its hull, once more if you stay by it, and then no more', () => {
  const { sim, ship } = wreckSim(), p = sim.player.flight.position, groans = createGroaning();
  const near = () => p.copy(ship.flight.position), far = () => p.copy(ship.flight.position).add(new Vector3(0, 3000, 0));
  /** When it groaned over `seconds` of being where `put` puts you. */
  const over = (seconds, put) => { const at = []; for (let t = 0; t < seconds; t += 0.5) { put(); if (groans(sim)) at.push(t); sim.time += 0.5; } return at; };
  assert.deepEqual(over(20, far), []);
  const off = () => { p.copy(ship.flight.position); while (hullGap(ship, p) < 200) p.y += 20; };
  assert.deepEqual(over(20, off), [], '200 off its hull');
  assert.deepEqual(over(30, near), [0]);
  assert.deepEqual(over(200, near), [10]);
  assert.deepEqual(over(60, far), []);
  assert.deepEqual(over(60, near), []);
  assert.equal(groans({ ...sim, deadShip: null }), false);
});

test('over a battle on the ground its guns are heard, the nearer where the armies meet the louder, and no more once it is over', () => {
  const sim = warSim({}), g = sim.groundFight, { at } = g.field, over = (u, up) => { const x = at.x(u, 0), z = at.z(u, 0); sim.player.flight.position.set(x, sim.terrain.surfaceAt(x, z) + up, z); return lineNear(sim); };
  assert.equal(over(g.front, 60), 1);
  const [near, far] = [over(g.front - 250, 60), over(g.front - 500, 60)];
  assert.ok(near < 1 && far < near && far > 0, `${near} ${far}`);
  assert.equal(over(g.front, 900), 0, 'the whole front is heard still');
  for (const p of g.places) p.side = g.yours;
  sim.step(DT, controls(sim));
  assert.equal(over(g.front, 60), null);
  assert.equal(lineNear({ ...sim, groundFight: null }), null);
});
