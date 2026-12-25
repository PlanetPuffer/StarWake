// The Ghost in the game (docs/superpowers/specs/2026-12-24-ghost-boss-design.md): what a run knows of it, its parts, how it
// shows itself, and how it falls. Its hull: ghosthull.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3, Vector4 } from 'three';
import { BOSS_DRAW, bossPool } from '../src/sim/run.js';
import { FALLS } from '../src/sim/breakup.js';
import { isGuarded } from '../src/sim/stages.js';
import { debugCommand } from '../src/input/debugkeys.js';
import { ENCOUNTER_IDS } from '../src/sim/encounters.js';
import { encounterName } from '../src/sim/encounterfacts.js';
import { BOSS_NAMES } from '../src/ui/messages.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const { buildSlices, pending } = await import('../src/render/kitbuild.js');

/** A Ghost alone in open space, `off` ahead of you. */
function met({ off = 200, seed = 3 } = {}) {
  const sim = openSpace(arena({}, {}, seed)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -off), 'ghost'));
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss };
}
const still = (sim) => () => controls(sim, { throttle: -1 });

test('no run draws it yet, and the guide does not list it', () => {
  assert.equal(BOSS_DRAW.ghost, 0);
  assert.ok(!bossPool(4).includes('ghost') && bossPool(5).includes('ghost'), 'known from the sector it will join from');
  assert.ok(!ENCOUNTER_IDS.includes('ghost'));
});

test('the debug key brings it in, with its name and its parts, which guard nothing', () => {
  assert.deepEqual(debugCommand({ code: 'KeyS', shiftKey: false }, 'playing', true), ['boss', 'ghost']);
  assert.equal(BOSS_NAMES.ghost, 'GHOST');
  const { boss } = met();
  assert.deepEqual(['nose', 'drive', 'veilmast', 'tailgun'].map((role) => boss.parts.filter((p) => p.role === role).length), [1, 3, 4, 1]);
  for (const [role, name] of [['ghost', 'Ghost'], ['nose', 'Nose guns'], ['drive', 'Ghost engine'], ['veilmast', 'Veil mast'], ['tailgun', 'Tail gun'], ['mast', 'Mast']]) assert.equal(encounterName(role), name);
  assert.equal(isGuarded(boss), false, 'its hull can be hurt from the first shot');
});

test('it wheels round you and comes to its circle, fades, is out of sight, and comes back', () => {
  const { sim, boss } = met({ off: 400 }), modes = new Set();
  let least = Infinity, most = 0;
  for (let t = 0; t < 45; t += DT) {
    sim.step(DT, still(sim)());
    sim.drainEvents();
    modes.add(boss.ai.mode);
    const far = boss.flight.position.distanceTo(sim.player.flight.position);
    if (t > 15) { least = Math.min(least, far); most = Math.max(most, far); }
    assert.equal(Boolean(boss.hidden), boss.ai.mode === 'dark');
    for (const p of boss.parts) if (p.alive) assert.equal(Boolean(p.hidden), Boolean(boss.hidden));
  }
  assert.deepEqual([...modes], ['hunt', 'fade', 'dark', 'strike']);
  assert.ok(least > 60 && most < 330, `${least.toFixed(0)} to ${most.toFixed(0)} off you`);
});

test('killed by your own shot, in sight or in the dark, it is drawn falling apart and the stars behind it are let go', () => {
  for (const mode of ['hunt', 'fade', 'dark', 'strike']) {
    const sim = openSpace(arena({}, {}, 3)), root = new Group(), actors = createActors(sim, root), at = new Vector4();
    const boss = landed(sim.spawnBoss(new Vector3(0, 0, -200), 'ghost')), named = (name) => root.getObjectsByProperty('name', name);
    let time = 0;
    const draw = (seconds) => { for (let t = 0; t < seconds; t += DT) { actors.beforeStep(); sim.step(DT, still(sim)()); actors.sync(DT, 1, (time += DT)); } };
    draw(DT);
    while (pending() > 0) buildSlices(100);
    for (let i = 0; i < 60 * 40 && boss.ai.mode !== mode; i++) draw(DT);
    assert.equal(boss.ai.mode, mode);
    draw(0.2);
    assert.equal(actors.bends(sim.player.flight.position, at), mode === 'dark', `${mode}: the stars behind it`);
    boss.dmg.shield = 0; boss.dmg.hull = 1;
    sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, -8, 0).applyQuaternion(boss.flight.quaternion)), vel: new Vector3(0, 600, 0).applyQuaternion(boss.flight.quaternion), damage: 500, owner: 'player', life: 1, radius: 0.6 });
    draw(0.3);
    assert.equal(boss.alive, false, `${mode}: your shot kills it`);
    assert.equal(named('exhaust').length, 0, `${mode}: its lines go with it`);
    draw(FALLS + 1);
    assert.equal(actors.bends(sim.player.flight.position, at), false);
    const pieces = sim.wreckHulks.filter((h) => h.piece);
    assert.deepEqual([...new Set(pieces.map((h) => h.piece.n))].sort(), [0, 1, 2], `${mode}: it parts in three`);
    actors.dispose?.();
  }
});

test('it is made ahead while it is on its way, its lines with it, and only one of either stands', () => {
  const sim = openSpace(arena({}, {}, 3)), root = new Group(), actors = createActors(sim, root), named = (name) => root.getObjectsByProperty('name', name).length;
  let time = 0;
  const camera = new PerspectiveCamera(), draw = (steps) => { for (let i = 0; i < steps; i++) { actors.beforeStep(); sim.step(DT, still(sim)()); actors.sync(DT, 1, (time += DT)); actors.draw(DT, camera, 900); } };
  const { drainEvents } = sim, warned = () => { sim.drainEvents = () => { sim.drainEvents = drainEvents; return [...drainEvents.call(sim), { type: 'bossWarning', role: 'ghost', side: 'rogue' }]; }; };
  for (let i = 0; i < 2; i++) { // the second takes the first's place
    warned();
    draw(1);
    while (pending() > 0) buildSlices(100);
    draw(4);
  }
  assert.equal(named('exhaust'), 2, 'its lines and its wisps, made before it is here');
  landed(sim.spawnBoss(new Vector3(0, 0, -200), 'ghost'));
  draw(4);
  assert.equal(named('exhaust'), 2, 'the same ones once it is');
});
