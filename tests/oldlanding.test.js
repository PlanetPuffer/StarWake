// A save from before seven drove from a dropship (src/sim/baseboth.js broughtUp): an attack left under way with a squad of three of full size on the ground.
// fixtures/both-before-seven.json is the record as the game wrote it then: a siege on a usual base, left at 72 s, the first dropship's two tanks and siege gun on their way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { broughtUp, vehiclesDown } from '../src/sim/baseboth.js';
import { LANDS, STALKERS, landingOf, shareOf } from '../src/sim/smallforce.js';
import { SQUAD } from '../src/sim/baseattack.js';
import { savedBoth } from './basefightkit.js';
import { DT, controls } from './simkit.js';

const saved = () => JSON.parse(readFileSync(new URL('./fixtures/both-before-seven.json', import.meta.url)));
/** `sim` for `s` s, you far over it. */
const go = (sim, s) => { for (let t = 0; t < s; t += DT) { if (!sim.baseFight.inSpace) sim.player.flight.position.set(0, 3000, 0); sim.step(DT, controls(sim)); sim.drainEvents(); } };
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} for ${b}`);
const counted = (squad) => squad.reduce((n, v) => n + v.counts, 0);

test('it opens: its three are the seven of a landing, each in its own place, as strong together as they were and as far on their way', () => {
  const sim = savedBoth(saved()), few = ['tank', 'tank', 'siegegun'];
  go(sim, DT);
  const squad = [...sim.baseFight.vehicles];
  assert.deepEqual(squad.map((v) => v.kind), landingOf(few));
  assert.deepEqual(squad.map((v) => v.i), [0, 1, 2, 3, 4, 5, 6]);
  for (const kind of new Set(few)) near(squad.filter((v) => v.kind === kind).reduce((n, v) => n + v.ship.dmg.hull, 0), few.filter((f) => f === kind).length * squad.find((v) => v.kind === kind).ship.dmg.hullMax / shareOf(few, kind), kind);
  near(counted(squad), SQUAD, 'what it counts for');
  for (const [i, v] of squad.entries()) for (const w of squad.slice(i + 1)) assert.ok(v.ship.flight.position.distanceTo(w.ship.flight.position) > 6, `${v.i} and ${w.i} are in each other`);
  for (const v of squad) assert.ok(v.lane.left[v.next] < 420, `${v.kind} ${v.i} is on its way: ${v.lane.left[v.next].toFixed(0)}`);
  go(sim, 20);
  const next = sim.baseFight.handBack();
  assert.equal(next.drops[0].squad.length, squad.filter((v) => v.ship.alive).length);
  assert.deepEqual(broughtUp(next), next, 'and once only');
  const above = savedBoth(saved(), { above: true });
  go(above, 20);
  assert.ok(above.baseFight.handBack().drops[0].squad.length <= LANDS);
});

test('the hurt and the few that are left of a squad stay as strong as they were; a stalker is two with the legs it had, a shield vehicle one', () => {
  const held = (squad) => { const both = saved(), [whole] = both.drops[0].squad; both.drops[0].squad = squad.map((v) => ({ ...whole, ...v })); return both; };
  const as = (...squad) => broughtUp(held(squad)).drops[0].squad;
  const strength = (squad, few) => squad.reduce((n, v) => n + v.hull * shareOf(few, v.kind), 0);
  const one = as({ kind: 'tank', i: 1, hull: 0.4, counts: 1 });
  assert.ok(one.every((v) => v.kind === 'tank' && v.hull <= 1) && one.length === 3);
  near(strength(one, ['tank', 'tank', 'rack']), 0.4, 'a tank hurt'); near(counted(one), 1, 'which counts for one');
  const lee = as({ kind: 'shield', i: 0, hull: 0.5, counts: 2 }, { kind: 'flaktank', i: 1, hull: 0.8, counts: 1 });
  assert.deepEqual(lee.map((v) => [v.kind, v.i, v.hull]), [['shield', 0, 0.5], ...[1, 2, 3, 4].map((i) => ['flaktank', i, 0.8])]); near(counted(lee), SQUAD, 'with who shelters');
  const old = { kind: 'stalker', i: 0, hull: 0.6, counts: 3, legs: { off: [2], took: [4, 0, 8, 0], by: 'player', byCar: true } }, walks = as(old);
  assert.deepEqual(walks.map((v) => [v.i, v.hull, v.counts, v.legs]), [0, 1].map((i) => [i, 0.6, 3 / STALKERS, { off: [2], took: [2, 0, 4, 0], by: 'player', byCar: true }]));
  const both = { ...held([old]), sector: 14 }, sim = savedBoth(Object.assign(both, { drops: [{ ...both.drops[0], n: 3 }] })); // (of sector 14's seven, the fourth is a stalker's)
  go(sim, DT);
  assert.deepEqual(sim.baseFight.vehicles.map((v) => [v.kind, v.i, [...v.walker.off]]), [['stalker', 0, [2]], ['stalker', 1, [2]]], 'and they stand so');
  assert.deepEqual(as(), []);
  assert.ok(vehiclesDown({ drops: [{ at: 'down', squad: null }] }) === LANDS);
});
