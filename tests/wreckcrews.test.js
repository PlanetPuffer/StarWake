// The wreck drones, the Starwake's second relic (src/sim/wreckcrews.js): when a wreck's crew comes to your ship, what it
// mends and when it goes back, that nothing in a fight changes without them, and what a run and a save keep of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { seedFor } from '../src/gen/scene.js';
import { applyDamage } from '../src/sim/damage.js';
import { MEND_AFTER, MEND_RATE } from '../src/sim/mending.js';
import { mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { fitRelic } from '../src/sim/storyrelics.js';
import { bankVoyage, voyageFor } from '../src/sim/voyage.js';
import { createSim } from '../src/sim/world.js';
import { CALL, FLY, HOLD, MOST } from '../src/sim/wreckcrews.js';
import { messageFor } from '../src/ui/messages.js';
import { createDrones } from '../src/render/drones.js';
import { DT, controls } from './simkit.js';

const DONE = { heard: 8, done: 2 };
/** A run launched with `relic` fitted and the second chapter done, in a wreck field. */
function fieldRun(relic = 'wreckdrones', seed = 7, more = {}) {
  const progress = { ...startingProgress(seed), voyage: DONE, ...(relic && { relic }) };
  return { ...createRun(seed, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(progress)), sector: 5, sectorSeed: seedFor('wrecks', seed), planet: false, twist: null, boss: null, ...more };
}
const simOf = (run) => { const sim = createSim({ ...sectorOptions(run), ship: shipStats(startingProgress(run.seed)) }); sim.player.dmg.shield = sim.player.dmg.shieldMax; return sim; };
/** A place `off` out from wreck `w`'s first ball, on the side away from every other. */
function beside(sim, w, off) {
  const [at] = sim.derelictHulks[w].spheres, best = new THREE.Vector3();
  let far = -Infinity;
  for (let k = 0; k < 60; k++) {
    const y = 1 - (2 * k + 1) / 60, a = k * 2.4, pos = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)).multiplyScalar(at.radius + off).add(at.pos);
    const room = Math.min(...sim.hulks.filter((s) => s !== at).map((s) => s.pos.distanceTo(pos) - s.radius));
    if (room > far) { far = room; best.copy(pos); }
  }
  return best;
}
/** Held at `pos` for `seconds` with nobody about, `hit` lost a second: the events. */
function stay(sim, pos, seconds, hit = 0) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) {
    for (const e of sim.enemies) e.alive = false;
    sim.player.flight.position.copy(pos);
    sim.player.flight.velocity.set(0, 0, 0);
    if (hit) { sim.player.dmg.shield = 0; applyDamage(sim.player.dmg, hit * DT); }
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const FAR = new THREE.Vector3(0, 4000, 0);
const hurt = (sim, share) => { sim.player.dmg.hull = share * sim.player.dmg.hullMax; };
const hullOf = (sim) => sim.player.dmg.hull / sim.player.dmg.hullMax;

test('near a wreck and left alone, its crew flies to your ship and mends the hull at the rate the living hull does, never the shield', () => {
  const sim = simOf(fieldRun()), near = beside(sim, 0, 60);
  hurt(sim, 0.4);
  stay(sim, FAR, MEND_AFTER + 1);
  assert.equal(sim.wreckCrews.at, null);
  assert.equal(hullOf(sim), 0.4, 'far off, nothing');
  stay(sim, near, FLY * 0.9);
  assert.equal(sim.wreckCrews.at, 0, 'on their way');
  assert.equal(hullOf(sim), 0.4, 'nothing till they are there');
  stay(sim, near, FLY * 0.1 + 5);
  assert.ok(Math.abs(hullOf(sim) - 0.4 - 5 * MEND_RATE) < 0.003, `${hullOf(sim)}`);
  assert.equal(sim.wreckCrews.out[0], 1);
  assert.equal(sim.wing.length, 0);
});

test('they are called from CALL off and follow you to HOLD, then go back to their wreck', () => {
  const sim = simOf(fieldRun()), [ball] = sim.derelictHulks[0].spheres;
  const out = beside(sim, 0, 1).sub(ball.pos).normalize(), reach = (p) => Math.min(...sim.derelictHulks[0].spheres.map((s) => s.pos.distanceTo(p) - s.radius));
  const at = (far) => { const p = ball.pos.clone(); while (reach(p) < far) p.addScaledVector(out, 1); return p; };
  for (const d of sim.derelictHulks.slice(1)) for (const s of d.spheres) s.pos.y += 9000; // this wreck alone
  hurt(sim, 0.4);
  stay(sim, at(CALL + 5), MEND_AFTER + 1);
  assert.equal(sim.wreckCrews.at, null);
  stay(sim, at(CALL - 5), 0.1);
  assert.equal(sim.wreckCrews.at, 0);
  stay(sim, at(HOLD - 5), FLY + 1);
  assert.equal(sim.wreckCrews.at, 0);
  stay(sim, at(HOLD + 5), FLY / 2);
  assert.equal(sim.wreckCrews.at, null);
  assert.ok(sim.wreckCrews.out[0] > 0 && sim.wreckCrews.out[0] < 1, 'on their way back');
});

test('a hit sends them back, and they come again once you have been left alone', () => {
  const sim = simOf(fieldRun()), near = beside(sim, 0, 60);
  hurt(sim, 0.4);
  stay(sim, near, MEND_AFTER + FLY + 2);
  const had = hullOf(sim);
  stay(sim, near, 0.2, 1);
  assert.equal(sim.wreckCrews.at, null);
  const low = hullOf(sim);
  stay(sim, near, MEND_AFTER - 0.3);
  assert.equal(hullOf(sim), low);
  assert.ok(low < had);
  assert.equal(sim.wreckCrews.out[0], 0, 'home');
  stay(sim, near, FLY + 1.5);
  assert.ok(hullOf(sim) > low);
});

test('one crew mends so much of your hull a sector and no more, hits between or not; then it is the next wreck\'s turn', () => {
  const sim = simOf(fieldRun()), [a, b] = [0, 1].map((w) => beside(sim, w, 40));
  for (const d of sim.derelictHulks.slice(2)) for (const s of d.spheres) s.pos.y += 9000;
  for (const s of sim.derelictHulks[1].spheres) s.pos.x += 3000;
  b.x += 3000;
  hurt(sim, 0.2);
  stay(sim, a, MEND_AFTER + 5);
  sim.player.dmg.hull -= 0.02 * sim.player.dmg.hullMax;
  stay(sim, a, 60);
  assert.ok(Math.abs(hullOf(sim) - 0.18 - MOST) < 1e-6, `${hullOf(sim)}`);
  assert.equal(sim.wreckCrews.at, null, 'spent, they are home');
  stay(sim, FAR, 3);
  stay(sim, a, 10);
  assert.ok(Math.abs(hullOf(sim) - 0.18 - MOST) < 1e-6);
  stay(sim, b, 60);
  assert.ok(Math.abs(hullOf(sim) - 0.18 - 2 * MOST) < 1e-6);
});

test('it is so much a sector and not a leg: down to a planet and up again, or out of a jump trap, a spent crew stays home', () => {
  const run = fieldRun('wreckdrones', 7, { planet: true, leg: 'space', spaceWaves: 1, boss: 'carrier' }), sim = simOf(run), near = beside(sim, 0, 40);
  for (const d of sim.derelictHulks.slice(1)) for (const s of d.spheres) s.pos.y += 9000;
  hurt(sim, 0.2);
  stay(sim, near, 30);
  const { seed } = sim.derelictHulks[0], down = foldLeg(run, sim, 'surface'), ground = simOf(down);
  assert.ok(ground.terrain);
  assert.equal(ground.wreckCrews, null, 'none on the ground');
  for (const back of [foldLeg(down, ground, 'orbit'), foldLeg(run, sim, 'space')]) {
    const { wreckCrews, derelictHulks } = simOf(back), w = derelictHulks.findIndex((d) => d.seed === seed);
    assert.ok(Math.abs(wreckCrews.given[w] - MOST) < 1e-6);
    assert.ok(wreckCrews.given.every((g, i) => i === w || g === 0));
  }
  assert.equal(advanceRun(run, sim, routeCards(run)[0]).carry, null, 'the next sector starts afresh');
});

test('lost, or aboard a capital, nobody is mended', () => {
  for (const set of [(sim) => { sim.player.alive = false; }, (sim) => { sim.player.landing = {}; }]) {
    const sim = simOf(fieldRun());
    sim.player.flight.position.copy(beside(sim, 0, 60));
    hurt(sim, 0.4);
    set(sim);
    for (let t = 0; t < MEND_AFTER + FLY + 2; t += DT) sim.wreckCrews.step(DT);
    assert.equal(sim.wreckCrews.at, null);
    assert.equal(hullOf(sim), 0.4);
  }
});

test('a whole hull calls nobody, and a hull never goes over whole', () => {
  const sim = simOf(fieldRun()), near = beside(sim, 0, 60);
  stay(sim, near, MEND_AFTER + 2);
  assert.equal(sim.wreckCrews.at, null);
  hurt(sim, 0.97);
  stay(sim, near, MEND_AFTER + 8);
  assert.equal(hullOf(sim), 1);
  assert.equal(sim.wreckCrews.at, null);
});

test('the comms say it once a run, the first time a crew is at your hull', () => {
  const run = fieldRun(), said = [];
  const flown = (r) => { const sim = simOf(r); hurt(sim, 0.4); said.push(stay(sim, beside(sim, 0, 60), MEND_AFTER + FLY + 1).filter((e) => e.type === 'crewMend')); return sim; };
  const sim = flown(run);
  assert.equal(said[0].length, 1);
  const { news, centre, turn } = messageFor(said[0][0], sim);
  assert.match(news.text, /DRONES/);
  assert.ok(!centre && !turn);
  sim.player.dmg.hull = sim.player.dmg.hullMax;
  const next = { ...advanceRun(run, sim, routeCards(run)[0]), sectorSeed: seedFor('wrecks', 9), planet: false, boss: null, leg: null };
  assert.deepEqual(next.voyage.said, ['crew']);
  flown(next);
  assert.equal(said[1].length, 0);
  assert.deepEqual(bankVoyage(DONE, next.voyage), DONE, 'nothing of it is saved');
});

test('without the relic a sector has no crews, and the fight is the same step for step whether it is fitted or not while your hull is whole', () => {
  assert.equal(simOf(fieldRun(null)).wreckCrews, null);
  assert.equal(simOf(fieldRun('gatekey')).wreckCrews, null);
  const flown = (relic) => {
    const sim = simOf(fieldRun(relic, 11)), out = [];
    sim.invincible = true;
    for (let k = 0; k < 60 * 20; k++) {
      sim.step(DT, controls(sim, { fire: k % 90 < 45 }));
      if (k % 60 === 0) out.push(sim.player.dmg.shield, ...sim.enemies.flatMap((e) => [e.id, ...e.flight.position.toArray()]));
    }
    return JSON.stringify(out);
  };
  assert.equal(flown('wreckdrones'), flown(null));
});

test('a sector without wrecks has none', () => {
  assert.equal(simOf(fieldRun('wreckdrones', 7, { sectorSeed: seedFor('belt', 7) })).wreckCrews, null);
});

test('a save with the graft fitted has the wreck drones in its place, and a run launched from it flies with them', () => {
  const saved = JSON.parse(JSON.stringify({ ...startingProgress(3), voyage: DONE, relic: 'graft' })), progress = mergeProgress(saved, 3);
  assert.equal(progress.relic, 'wreckdrones');
  assert.equal(voyageFor(progress).relic, 'wreckdrones');
  assert.equal(voyageFor({ ...progress, relic: 'graft' }).relic, 'wreckdrones');
  assert.equal('relic' in fitRelic(progress, 'wreckdrones'), false, 'a click takes it out');
  assert.equal('relic' in mergeProgress({ ...saved, voyage: { heard: 4, done: 1 } }, 3), false, 'not yours yet');
});

test('drawn, some of the crew leave their wreck for your ship and are back at it afterwards; the rest look at you', () => {
  const sim = simOf(fieldRun()), drones = createDrones(sim, new THREE.Scene(), (ship) => ship.flight), camera = new THREE.PerspectiveCamera(), near = beside(sim, 0, 60);
  const you = sim.player.flight.position, close = () => drones.drones.filter((d) => d.pos.distanceTo(you) < 12).length;
  hurt(sim, 0.4);
  stay(sim, near, MEND_AFTER + 0.1);
  for (let k = 0; k < 20; k++) drones.sync(k * 0.05, 0.05, camera);
  assert.equal(close(), 0);
  stay(sim, near, FLY + 0.5);
  for (let k = 0; k < 60; k++) drones.sync(1 + k * 0.05, 0.05, camera);
  assert.ok(close() >= 4, `${close()} at your hull`);
  assert.ok(drones.drones.length > close());
  stay(sim, near, FLY + 0.5, 1);
  for (let k = 0; k < 20; k++) drones.sync(4 + k * 0.05, 0.05, camera);
  assert.equal(close(), 0);
  drones.dispose();
});
