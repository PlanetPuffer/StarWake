// The attack on your base on the ground must step no dearer than a full fleet battle may (tests/fleetperf.test.js): within
// MARGIN of the busiest boss sector's fight, with every defence a base can hold bought, the Gunnery school and the Beacon at III and its three
// ships come, eight fliers over it, dropships coming down and vehicles on the ground, all of it firing; and so must the Bloom's raid, all its soldiers out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSIEST_BOSS, benchHeld, held, yardstick } from './benchkit.js';
import { DT, controls } from './simkit.js';
import { fullAttack } from './baseattackkit.js';
import { BASES, baseSim, baseWith } from './basefightkit.js';
import { BIG, RAIDERS_MOST } from '../src/sim/baseraiders.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { OUTPOSTS, SPOTS } from '../src/gen/baseplan.js';
import { GUNS } from '../src/sim/baseguns.js';

const MARGIN = 1; // the fleet battle's own
const ATTACKS = 8; // how many attacks are held to it

/** The attack of `seed` at its fullest (see baseattackkit.js), all of it at work, with outposts `posts`; null if it never fills. */
function attackOf(seed, posts) {
  const sim = fullAttack({ baseSim, baseWith, DT, controls, SPOTS }, seed, posts);
  if (!sim) return null;
  assert.equal(sim.baseFight.ships.ships.filter((w) => !w.home).length, 3);
  assert.equal(sim.baseFight.guns.guns.length, SPOTS.length);
  assert.ok(sim.baseFight.guns.guns.filter((g) => GUNS[g.ship.role] && g.ship.ai.quarry).length > 10, 'the guns are at work');
  return sim;
}

/**
 * The attacks of the first ATTACKS seeds that fill, each `() => sim`, the one it was found by first: how much is up in one as it does (three to
 * eight dropships) is chance, and what it costs with it; in some there are never more than six fliers as a dropship comes down.
 */
function attacks(posts, awake = (sim) => sim) {
  const out = [];
  for (let seed = 1; out.length < ATTACKS; seed++) {
    if (seed > 2 * ATTACKS) throw new Error(`only ${out.length} of ${2 * ATTACKS} attacks filled`);
    let found = attackOf(seed, posts);
    if (found) out.push(() => { const sim = found ?? attackOf(seed, posts); found = null; return awake(sim); });
  }
  return out;
}

test(`the attack on your base at its fullest steps within ${MARGIN * 100}% of the ${BUSIEST_BOSS}'s fight, the dearest of ${ATTACKS} attacks`, () => {
  benchHeld([yardstick, ...attacks()], ({ ms: [b, ...all] }) => {
    held('the attack on your base', Math.max(...all) / b, 1 + MARGIN, `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});

/** `sim`, its four outposts awake for good: over each hangs one of the fliers, that nothing wears down. */
function allAwake(sim) {
  const over = OUTPOSTS.map((o, i) => {
    const e = sim.baseFight.fliers[i];
    e.dmg.hull = e.dmg.hullMax = 1e9;
    return { e, o };
  });
  const fly = sim.benchPilot ?? controls;
  sim.benchPilot = (s) => { for (const { e, o } of over) e.flight.position.set(o.x + 120, o.top + 160, o.z); return fly(s); };
  for (let i = 0; i < 2 / DT; i++) { sim.step(DT, sim.benchPilot(sim)); sim.drainEvents(); }
  assert.equal(sim.baseFight.postGuns.awake.length, 16);
  return sim;
}

test(`and with four outposts at IV, all of their guns awake, within ${MARGIN * 100}% of it too`, () => {
  const posts = Object.fromEntries(OUTPOSTS.map(({ id }) => [id, { level: 4 }]));
  benchHeld([yardstick, ...attacks(posts, allAwake)], ({ ms: [b, ...all] }) => {
    held('the attack on your base, four outposts at IV', Math.max(...all) / b, 1 + MARGIN, `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});

/** The siege of `seed` in space over a full base, a navy's or `by` the Bloom, its cruiser here with the places of six raiders taken (a navy's destroyer, which has BIG.room of them, and three), two dropships on their way (of the Bloom's four pods, and two more in its Crescent's seats) and eight of the base's ships up, none of theirs to be worn down; null if it never fills. */
function overhead(seed, by) {
  const sim = baseSim({ ...(by && { by }), kind: 'space', size: 'siege', sector: 12, seed, base: BASES.full }), fight = sim.baseFight, theirs = () => sim.enemies.filter((e) => e.alive && !e.friendly);
  const big = () => fight.fliers.some((e) => isDestroyer(e.role)), places = () => fight.fliers.reduce((n, e) => n + (isDestroyer(e.role) ? BIG.room : 1), 0);
  const full = () => fight.cruiser?.alive && (by || big()) && places() >= RAIDERS_MOST && fight.ships.ships.length >= 8 && fight.landings.filter((k) => k.ship.alive).length >= (by ? 6 : 2);
  for (let t = 0; t < 200 && !full(); t += DT) {
    for (const e of theirs()) e.dmg.hull = e.dmg.hullMax;
    if (!by && t > BIG.after.siege && !big()) for (const e of fight.fliers.slice(RAIDERS_MOST - BIG.room)) e.alive = false; // nobody of theirs falls here: so there is room for it
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  return full() ? sim : null;
}

test(`and one fought in space over it, its cruiser there, within ${MARGIN * 100}% of it too`, () => {
  const seeds = Array.from({ length: 12 }, (_, i) => i + 1).filter((seed) => overhead(seed)).slice(0, 4);
  assert.equal(seeds.length, 4);
  benchHeld([yardstick, ...seeds.map((seed) => () => overhead(seed))], ({ ms: [b, ...all] }) => {
    held('the attack on your base in space', Math.max(...all) / b, 1 + MARGIN, `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});

test(`and the Bloom's there, its Crescent with pods in its seats, within ${MARGIN * 100}% of it too`, () => {
  const seeds = Array.from({ length: 12 }, (_, i) => i + 1).filter((seed) => overhead(seed, 'bloom')).slice(0, 4);
  assert.equal(seeds.length, 4);
  benchHeld([yardstick, ...seeds.map((seed) => () => overhead(seed, 'bloom'))], ({ ms: [b, ...all] }) => {
    held("the Bloom's siege in space", Math.max(...all) / b, 1 + MARGIN, `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});

/** The Bloom's raid of `seed` over a full base, all six pods' soldiers on the ground at once and none of them to be worn down. */
function swarmed(seed) {
  const sim = baseSim({ by: 'bloom', size: 'raid', sector: 12, seed, base: BASES.full }), fight = sim.baseFight, full = () => fight.vehicles.length === 36;
  for (let t = 0; t < 200 && !full(); t += DT) {
    for (const e of sim.enemies) if (!e.friendly) e.dmg.hull = e.dmg.hullMax = 1e9;
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.ok(full(), `${fight.vehicles.length} on the ground`);
  return sim;
}

test(`and the Bloom's raid, its thirty-six soldiers on the ground, within ${MARGIN * 100}% of it too`, () => {
  benchHeld([yardstick, ...[1, 2, 3, 4].map((seed) => () => swarmed(seed))], ({ ms: [b, ...all] }) => {
    held("the Bloom's raid on your base", Math.max(...all) / b, 1 + MARGIN, `${all.map((t) => (t / b).toFixed(2)).join(' ')} times ${b.toFixed(3)} ms a step`);
  });
});
