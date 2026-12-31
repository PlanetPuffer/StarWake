// What is heard of the bulwarks' walls (src/audio/treadear.js): the nearest of those that came down, near by only, and no patter however many walk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createTreadEar } from '../src/audio/treadear.js';

const ear = () => { const played = []; return { played, ...createTreadEar({ wallTreads: (at) => played.push(at) }, (p) => p.clone()) }; };
const at = (time) => ({ time, player: { flight: { position: new Vector3() } } });

test('of two walls that strike at once the nearer is heard, once; and far off none is', () => {
  const { listen, played } = ear(), down = [new Vector3(90, 0, 0), new Vector3(60, 0, 0)];
  listen(down, at(1));
  assert.deepEqual(played.map((p) => p.x), [60]);
  assert.equal(down.length, 0, 'it empties the list');
  listen([new Vector3(400, 0, 0)], at(9));
  assert.equal(played.length, 1);
});

test('a crowd of them never patters', () => {
  const { listen, played } = ear(), sim = at(0);
  for (; sim.time < 10; sim.time += 1 / 60) if (Math.round(sim.time * 60) % 7 === 0) listen([new Vector3(50, 0, 0)], sim);
  assert.ok(played.length >= 15 && played.length <= 23, `${played.length} in 10 s`);
});
