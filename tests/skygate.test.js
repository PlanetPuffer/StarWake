// The broken Gate in the sky once the story is won: where it hangs, who sees it, and that nothing else changes with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/world.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { placeSkyGate, SKY_GATE } from '../src/gen/skygate.js';
import { titleLayout } from '../src/render/titlelayout.js';
import { POINTS, wakeBands } from '../src/render/titlecourse.js';
import * as THREE from 'three';
import { SKY_GATE_MASK } from '../src/gen/skygateshape.js';
import { planSector } from '../src/gen/scene.js';
import { createRng } from '../src/core/rng.js';
import { controls } from './simkit.js';
import { newVoyage, storyWon } from '../src/sim/voyage.js';

const BLOOM = { kind: 'incursion', sides: ['bloom'] };
const sector = (more = {}) => ({ number: 4, territory: BLOOM, gateBroken: true, ...more });
const sim = (more, seed = 77) => createSim({ seed, sector: sector(more) });

test('the story is won with its fifth chapter done, and not before', () => {
  assert.equal(storyWon(newVoyage()), false);
  assert.equal(storyWon({ done: 4 }), false);
  assert.equal(storyWon({ done: 5 }), true);
  assert.equal(storyWon(undefined), false);
});

test('it hangs where the Bloom is, once won, and nowhere else', () => {
  assert.ok(sim().skyGate);
  assert.equal(sim({ gateBroken: false }).skyGate, null);
  assert.equal(sim({ territory: { kind: 'open', sides: ['rogue'] } }).skyGate, null);
  assert.equal(sim({ mix: { kind: 'solo', story: true } }).skyGate, null);
  assert.equal(createSim({ seed: 77 }).skyGate, null);
});

test('a run tells its sectors once the story is won, and a Bloom pilot sees it over their own ground', () => {
  const told = (done) => sectorOptions({ ...createRun(7), voyage: { ...newVoyage(), heard: 4 * done, done } }).sector.gateBroken;
  assert.equal(told(5), true);
  assert.equal(told(4), undefined);
  const own = { kind: 'yours', sides: ['compact'] };
  const at = (side) => createSim({ seed: 77, ship: { ...BASE_SHIP, side }, sector: sector({ territory: own }) }).skyGate;
  assert.ok(at('bloom'));
  assert.equal(at('compact'), null);
});

test('the same sector has it in the same place, and is otherwise the same to the last bit', () => {
  const a = sim(), b = sim(), without = sim({ gateBroken: false });
  assert.deepEqual(a.skyGate, b.skyGate);
  assert.deepEqual(a.plan, without.plan);
  for (let i = 0; i < 240; i++) { a.step(1 / 60, controls(a)); without.step(1 / 60, controls(without)); }
  const state = (s) => JSON.stringify([s.enemies.map((e) => [e.role, e.flight.position, e.flight.quaternion]), s.asteroids.map((r) => r.pos), s.player.flight.position]);
  assert.equal(state(a), state(without));
});

test('it is never across a planet or the star, seen from the middle of the sector', () => {
  const half = Math.atan(SKY_GATE.wide / 2);
  let placed = 0, sectors = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const environment of ['belt', 'ringed', 'corona', 'nebula', 'wrecks']) {
      const plan = planSector(seed, environment, { alien: true });
      const way = placeSkyGate(createRng(seed).fork('sky gate'), plan);
      sectors++;
      if (!way) continue;
      placed++;
      assert.ok(Math.abs(Math.hypot(...way) - 1) < 1e-9);
      for (const b of [...plan.planets, plan.star]) {
        const far = Math.hypot(...b.pos), between = Math.acos(way.reduce((s, v, i) => s + (v * b.pos[i]) / far, 0));
        assert.ok(between > half + Math.asin(Math.min(1, b.radius / far)), `seed ${seed} ${environment}`);
      }
    }
  }
  assert.ok(placed > 0.95 * sectors, `${placed} of ${sectors}`);
});

test('its traced shape fills its picture', () => {
  const runs = SKY_GATE_MASK.runs.split('.').map((r) => parseInt(r, 36));
  assert.equal(runs.reduce((a, b) => a + b, 0), SKY_GATE_MASK.wide * SKY_GATE_MASK.high);
  const filled = runs.filter((_, i) => i % 2).reduce((a, b) => a + b, 0) / (SKY_GATE_MASK.wide * SKY_GATE_MASK.high);
  assert.ok(filled > 0.1 && filled < 0.7, `${filled}`);
});

test('behind the title the Starwake stands clear of the list of keys, in every window it is drawn for', () => {
  // The keys end some 235 pixels right of the middle (their width does not change with the window's).
  for (const [width, height] of [[1280, 720], [1600, 900], [1920, 1080], [2560, 1080]]) {
    const words = width / 2 + 235, { x, wide } = titleLayout(width, height, words);
    assert.ok(x - wide / 2 > words && x + wide / 2 <= width, `${width}x${height}: ${x} ${wide}`);
  }
});

test('its wake comes out of the distance, ends at the ship, and crosses no word', () => {
  const eye = Math.tan((20 * Math.PI) / 180), way = new THREE.Vector3(-0.66, -0.12, 0.74).normalize();
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), way, new THREE.Vector3(0, 1, 0)));
  for (const [w, h] of [[1280, 720], [1600, 900], [1920, 1080], [2560, 1000]]) {
    const cx = w / 2, cy = h / 2;
    // The title, the list of keys and CLICK TO START, as the page lays them about its middle: [left, top, right, bottom].
    const boxes = [[cx - 350, cy - 265, cx + 350, cy - 195], [cx - 235, cy - 82, cx + 235, cy + 230], [cx - 88, cy + 273, cx + 88, cy + 292]];
    const words = { right: cx + 235, bottom: cy + 292 }, laid = titleLayout(w, h, words.right), far = (100 * 9.8) / ((laid.wide / h) * eye * 100);
    const position = new THREE.Vector3((2 * laid.x / w - 1) * eye * (w / h) * far, (1 - 2 * laid.y / h) * eye * far, -far);
    const bands = wakeBands({ width: w, height: h, words, eye, ship: { position, quaternion, radius: 9.8 }, way });
    const shown = (i, o) => { const [x, y, z] = bands.subarray(i * 6 + o, i * 6 + o + 3); return [(x / -z / eye / (w / h) + 1) * cx, (1 - y / -z / eye) * cy, -z]; };
    for (let i = 0; i < POINTS; i++) {
      for (const o of [0, 3]) {
        const [x, y] = shown(i, o);
        for (const [left, top, right, bottom] of boxes) assert.ok(x < left || x > right || y < top || y > bottom, `${w}x${h}: ${x.toFixed(0)}, ${y.toFixed(0)} is on a word`);
      }
    }
    assert.ok(shown(0, 0)[0] < 0 && shown(0, 0)[2] > 4 * far, 'it starts off the left edge, far off');
    const end = new THREE.Vector3().fromArray(bands, (POINTS - 1) * 6).add(new THREE.Vector3().fromArray(bands, (POINTS - 1) * 6 + 3)).multiplyScalar(0.5);
    assert.ok(end.distanceTo(position) < 9.8, 'and ends at the ship');
  }
});
