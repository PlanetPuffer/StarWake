// A lit gate (src/sim/litgate.js): with the story's first chapter done, flying through it mends 5% of your hull, once,
// whatever you fly; and which gates are lit. (That a warp hole,
// a duel's way out and a jump trap's tear are not is held where those open: battlefall, duelsim and snare.test.js.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { GATE_MEND } from '../src/sim/litgate.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, atWarp, createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { voyageFor } from '../src/sim/voyage.js';
import { createSim } from '../src/sim/world.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';

/** A run in an ordinary sector, the first chapter `done` or not. */
const runOf = (done = 1, more = {}) => ({ ...createRun(5, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor({ ...startingProgress(5), voyage: { heard: 4, done } })), sector: 5, planet: false, twist: null, boss: null, ...more });
/** Its sim, cleared, its gate open, `events` since; your hull at `share` first. */
function opened(run, share = 0.5) {
  const sim = createSim({ ...sectorOptions(run), ship: shipStats(startingProgress(5), run.ship) }), events = [];
  sim.player.dmg.hull = share * sim.player.dmg.hullMax;
  for (let i = 0; i < 60 * 400 && !sim.gate; i++) {
    for (const e of sim.enemies) e.alive = false;
    sim.player.flight.position.set(0, 1500, 0);
    sim.player.dmg.hull = share * sim.player.dmg.hullMax;
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(sim.gate);
  return { sim, events };
}
/** Straight through `sim`'s gate at `speed`: your hull's share step by step. */
function through(sim, speed = 80) {
  const f = sim.player.flight, { pos, normal } = sim.gate, seen = [];
  f.position.copy(pos).addScaledVector(normal, 120);
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), normal.clone().negate());
  for (let i = 0; i < 600 && sim.phase !== 'warped'; i++) {
    f.velocity.copy(normal).multiplyScalar(-speed);
    sim.step(DT, controls(sim, { throttle: 1 }));
    seen.push(sim.player.dmg.hull / sim.player.dmg.hullMax);
  }
  assert.equal(sim.phase, 'warped');
  return seen;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a}, not ${b}`);

test('with the first chapter done a gate mends 5% of the whole hull as you go through, seen to climb on the way in, and the next sector starts with it', () => {
  assert.equal(GATE_MEND, 0.05);
  const run = runOf(), { sim } = opened(run), seen = through(sim), climbing = seen.filter((h) => h > 0.5 && h < 0.55 - 1e-9).length;
  near(seen.at(-1), 0.55);
  assert.ok(climbing * DT > 0.4, `it climbs for ${(climbing * DT).toFixed(2)} s`);
  for (let i = 0; i < 60; i++) sim.step(DT, controls(sim));
  near(sim.player.dmg.hull / sim.player.dmg.hullMax, 0.55);
  const warped = atWarp(run, sim), next = advanceRun(warped, sim, routeCards(warped)[0]), { hullMax } = sim.player.dmg;
  near(next.hull / hullMax, 0.55 + sim.ship.warpRepair);
  const again = JSON.parse(JSON.stringify(next));
  assert.equal(createSim({ ...sectorOptions(again), ship: sim.ship }).player.dmg.hull, next.hull, 'a run kept and read back starts with as much');
});

test('one gate mends once, however often you come near it, and never over the whole', () => {
  const { sim } = opened(runOf()), f = sim.player.flight, { pos, normal } = sim.gate;
  for (let k = 0; k < 5; k++) for (const off of [200, 35]) {
    f.position.copy(pos).addScaledVector(normal, off);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
  }
  assert.ok(sim.player.dmg.hull / sim.player.dmg.hullMax <= 0.55 + 1e-9);
  near(through(sim).at(-1), 0.55);
  near(through(opened(runOf(), 0.98).sim).at(-1), 1);
  const by = opened(runOf(), 1).sim;
  by.player.flight.position.copy(by.gate.pos).addScaledVector(by.gate.normal, 35);
  by.step(DT, controls(by));
  by.player.dmg.hull = 0.5 * by.player.dmg.hullMax;
  near(through(by).at(-1), 0.55); // near it whole, hurt after: none of it is lost
});

test('before the chapter a gate is as it was: not lit, and it mends nothing', () => {
  const { sim } = opened(runOf(0));
  assert.equal(sim.gate.lit, false);
  near(through(sim).at(-1), 0.5);
});

test('the shield gets none of it, and every ship gets the same share of its own hull', () => {
  for (const ship of ['wayfarer', 'starwake']) {
    const { sim } = opened(runOf(1, { ship })), { shield } = sim.player.dmg;
    sim.player.dmg.mend = null; // the Starwake's own mending aside
    const was = sim.player.dmg.hull;
    through(sim, 200);
    near((sim.player.dmg.hull - was) / sim.player.dmg.hullMax, 0.05);
    assert.equal(sim.player.dmg.shield, shield);
  }
});

test('the comms say it under the gate\'s line the first time in a run that you are hurt, and not again', () => {
  const line = ({ events, sim }) => messageFor(events.find((e) => e.type === 'gateOpen'), sim).turn;
  const run = runOf(), whole = opened(run, 1), first = opened(run);
  assert.equal(line(whole).under ?? line(whole).line ?? null, null);
  assert.deepEqual(whole.sim.said, []);
  assert.match(JSON.stringify(line(first)), /mends your hull/);
  assert.doesNotMatch(JSON.stringify(line(opened({ ...run, voyage: { ...run.voyage, said: first.sim.said } }))), /mends/);
  assert.doesNotMatch(JSON.stringify(line(opened(runOf(0)))), /mends/);
});
