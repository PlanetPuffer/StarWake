// A Bloom pilot's own ground on the HUD, the radar, the board and the route card (the Bloom descent design, §2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MARK_ORDER, TARGET_MARKERS, groundMark, groundSteps, groundText, phaseLabel } from '../src/ui/hud.js';
import { arrivalGoal, messageFor } from '../src/ui/messages.js';
import { cardLines } from '../src/ui/routemodel.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { SIDE_MARKS, markOf } from '../src/ui/sidemarks.js';
import { beaconColor } from '../src/render/ships.js';
import { ALLY_COLOR } from '../src/gen/palettes.js';
import { NESTS, landings } from '../src/sim/landingforce.js';
import { groundSim } from './groundkit.js';
import { DT, controls } from './simkit.js';

function until(sim, seconds, done) {
  for (let t = 0; t < seconds && !done(); t += DT) {
    sim.player.flight.position.set(0, sim.terrain.surfaceAt(0, 0) + 700, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
}
const standing = (sim, role) => sim.enemies.filter((e) => e.alive && e.role === role);
const marked = (sim, kind) => sim.enemies.filter((e) => groundMark(sim, e, kind));

test('the goal line asks for both; its steps count the nests left and the force down', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  assert.equal(phaseLabel(sim), 'DEFEND THE NESTS · DOWN THE LANDING FORCE');
  assert.equal(arrivalGoal(sim), 'DEFEND THE NESTS · DOWN THE LANDING FORCE');
  assert.deepEqual(groundSteps(sim).map((s) => s.text), ['NESTS 4 OF 4', 'LANDING FORCE 0 OF 4 DOWN']);
  sim.player.flight.position.y = sim.terrain.ceiling - 20;
  assert.equal(phaseLabel(sim), 'OBJECTIVE UNFINISHED · CLIMB TO LEAVE ANYWAY');
  Object.assign(sim.objective, { done: true, lost: true });
  assert.match(phaseLabel(sim), /^CLIMB TO ORBIT/);
  assert.deepEqual(groundSteps(sim), []);
});

test('each nest has a marker, and each dropship and beachhead one of its own', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  assert.equal(marked(sim, 'nest').length, NESTS);
  until(sim, 60, () => standing(sim, 'burner').length > 0);
  const [burner] = standing(sim, 'burner'), [gun] = standing(sim, 'flak'), [ship] = standing(sim, 'dropship');
  assert.deepEqual(new Set(marked(sim, 'target')), new Set([burner, ship]), 'its burner stands for the beachhead');
  assert.equal(groundText(burner, 'target', 99.6), 'BURNER 100');
  assert.equal(groundText(ship, 'target', 50), 'DROPSHIP 50');
  const [nest] = marked(sim, 'nest');
  nest.dmg.hull = nest.dmg.hullMax;
  assert.equal(groundText(nest, 'nest', 50), 'NEST 50');
  nest.dmg.hull = nest.dmg.hullMax * 0.4;
  assert.equal(groundText(nest, 'nest', 50), 'NEST 40%');
  burner.alive = false;
  assert.ok(groundMark(sim, gun, 'target'), 'then its gun does');
  Object.assign(sim.objective, { done: true, lost: true });
  assert.equal(marked(sim, 'target').length + marked(sim, 'nest').length, 0, 'none once it is settled');
  assert.ok(NESTS + 2 * landings(30) <= TARGET_MARKERS && MARK_ORDER[0] === 'target');
});

test('what stands on your ground shows by side: a square on the radar, yours the ally’s', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  until(sim, 60, () => standing(sim, 'burner').length > 0);
  const [burner] = standing(sim, 'burner'), [nest] = standing(sim, 'eggsac');
  assert.equal(markOf(nest, sim), SIDE_MARKS.ally);
  assert.equal(markOf(burner, sim), SIDE_MARKS.compact);
  assert.equal(beaconColor(nest), ALLY_COLOR);
  const out = createBlips(), me = { position: nest.flight.position.clone(), quaternion: sim.player.flight.quaternion };
  const blips = out.slice(0, radarBlips(sim, me, [], out));
  assert.ok(blips.some((b) => b.shape === 'square' && b.color === SIDE_MARKS.ally.color));
  assert.ok(blips.some((b) => b.shape === 'square' && b.color === SIDE_MARKS.compact.color));
});

test('a ground target anywhere else keeps its own look', () => {
  const sim = groundSim({ seed: 1, sector: 6, side: 'compact', territory: { kind: 'rival', sides: ['bloom'] } });
  assert.ok(sim.enemies.filter((e) => e.grounded).every((e) => markOf(e, sim) === null));
  assert.deepEqual(groundSteps(sim), []);
});

test('the board says what lands, what burns and how it ended', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  const say = (ev) => messageFor(ev, sim);
  assert.equal(say({ type: 'beachhead' }).news.text, 'BEACHHEAD SET DOWN · KILL ITS BURNER');
  assert.equal(say({ type: 'nestLost', left: 2 }).news.text, 'NEST LOST · 2 LEFT');
  assert.equal(say({ type: 'targetDown', role: 'dropship', left: 3 }).news.text, 'DROPSHIP DOWN · 3 LEFT');
  assert.equal(say({ type: 'objectiveDone', bonus: 1600, deduction: 0 }).centre.head, 'GROUND HELD');
  assert.equal(say({ type: 'groundLost' }).centre.head, 'NESTS LOST');
});

test('the route card names your ground', () => {
  const card = { environment: 'belt', planet: true, biome: 'alien', boss: null, twist: null, spaceWaves: 1, territory: { kind: 'yours', sides: ['compact'] }, mix: { kind: 'squadron', role: 'defence', wing: 0 } };
  const lines = cardLines(card, 5).map((l) => l.text);
  assert.ok(lines.includes('YOUR GROUND · DEFEND THE NESTS · 1 WAVE, THEN DOWN'), lines.join(' | '));
});
