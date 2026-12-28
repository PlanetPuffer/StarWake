// What Communion takes of your display (src/ui/taken.js): its words come one by one, go back with the hits, and none with less of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FRIENDS } from '../src/sim/starwakecommunion.js';
import { bossBar } from '../src/ui/hud.js';
import { createBlips, radarBlips, RADAR_RANGE } from '../src/ui/radarmodel.js';
import { createTaken, friendAt, takenNow } from '../src/ui/taken.js';
import { ALLY_COLOR } from '../src/gen/palettes.js';
import { starwakeSim } from './starwakekit.js';

const at = (over, less = false) => takenNow({ mode: 'many', t: 5, v: 20, hits: 0, lastHit: -Infinity, ...over }, less, createTaken());
const none = createTaken();

test('the words come one after another, some go back with each hit, and all in the light', () => {
  assert.deepEqual(at({ mode: 'turn', v: 10 }), none);
  assert.deepEqual([11.5, 12.5, 13.5].map((v) => { const { hull, shield, boost } = at({ mode: 'turn', v }); return [hull, shield, boost]; }), [['WARM', null, null], ['WARM', 'HELD', null], ['WARM', 'HELD', 'KEPT']]);
  const all = at({});
  assert.ok(all.name && all.friends > 20 && all.named === FRIENDS.length);
  const one = at({ hits: 1, lastHit: 18 }), two = at({ hits: 2, lastHit: 18 });
  assert.ok(one.shield === null && one.hull === 'WARM' && one.boost === 'KEPT' && one.name && one.friends < all.friends && one.named < all.named);
  assert.ok(two.boost === null && two.hull === 'WARM' && !two.name && two.friends < one.friends && two.friends > 0);
  assert.equal(at({ hits: 1, lastHit: 19.8 }).shield, 'HELD', 'a breath after the hit');
  assert.deepEqual(at({ mode: 'light', t: 1, hits: 3, lastHit: 19 }), none);
  for (const mode of ['none', 'rests']) assert.deepEqual(at({ mode }), none);
  assert.deepEqual(takenNow(null, false, createTaken()), none);
});

test('with less of it your display keeps its own words', () => assert.deepEqual(at({}, true), none));

test('friends stand about you on the radar, all within its reach, under whatever is really there', () => {
  const sim = starwakeSim(), me = { position: new Vector3(5, 6, 7), quaternion: new Quaternion() }, out = createBlips(), taken = at({});
  const n = radarBlips(sim, me, [], out, taken), bare = radarBlips(sim, me, [], createBlips());
  assert.equal(n - bare, taken.friends);
  assert.ok(out.slice(bare, n).every((b) => b.color === ALLY_COLOR && !b.pinned && Math.hypot(b.x, b.y) < 1));
  for (let i = 0; i < taken.friends; i++) for (const v of [11, 20, 50]) assert.ok(friendAt(i, v, new Vector3()).length() < RADAR_RANGE);
});

test('it has a bar till it has stopped, under your own ship\'s name while that is taken', () => {
  const sim = starwakeSim(), { foe } = sim.starwake;
  foe.dmg.hull = 0.3 * foe.dmg.hullMax;
  assert.equal(bossBar(sim).name, 'THE STARWAKE');
  assert.ok(Math.abs(bossBar(sim).hull - 0.3) < 1e-9);
  assert.equal(bossBar(sim, { name: true }).name, 'WAYFARER');
  assert.ok(bossBar(sim, { name: true }).ours);
  sim.mission.done = true;
  assert.equal(bossBar(sim), null);
});
