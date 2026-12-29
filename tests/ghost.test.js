// The Ghost in the game (docs/superpowers/specs/2026-12-24-ghost-boss-design.md): what a run knows of it, its parts, how it
// shows itself, and how it falls. Its hull: ghosthull.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, PerspectiveCamera, Quaternion, Vector3, Vector4 } from 'three';
import { BOSS_DRAW, bossPool } from '../src/sim/run.js';
import { FALLS, piecePose } from '../src/sim/breakup.js';
import { applyBreach } from '../src/sim/breach.js';
import { JUMP } from '../src/sim/ghostfight.js';
import { isGuarded } from '../src/sim/stages.js';
import { debugCommand } from '../src/input/debugkeys.js';
import { ENCOUNTER_IDS } from '../src/sim/encounters.js';
import { encounterName } from '../src/sim/encounterfacts.js';
import { BOSS_NAMES } from '../src/ui/messages.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createExhaust } = await import('../src/render/exhaust.js');
const { createJumpLight } = await import('../src/render/jumplight.js');
const { rippleOf, veilOf } = await import('../src/render/ghostview.js');
const { createActors } = await import('../src/render/actors.js');
const { createWarshipViews } = await import('../src/render/warshipview.js');
const { buildSlices, pending } = await import('../src/render/kitbuild.js');

/** A Ghost alone in open space, `off` ahead of you. */
function met({ off = 200, seed = 3 } = {}) {
  const sim = openSpace(arena({}, {}, seed)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -off), 'ghost'));
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss };
}
const still = (sim) => () => controls(sim, { throttle: -1 });

test('runs draw it from sector 5, as often as a warship, and the Encounters page has it', () => {
  assert.equal(BOSS_DRAW.ghost, BOSS_DRAW.carrier);
  assert.ok(!bossPool(4).includes('ghost') && bossPool(5).includes('ghost'));
  assert.ok(ENCOUNTER_IDS.includes('ghost'));
});

test('the debug key brings it in, with its name and its parts, which guard nothing', () => {
  assert.deepEqual(debugCommand({ code: 'KeyS', shiftKey: false }, 'playing', true), ['boss', 'ghost']);
  assert.equal(BOSS_NAMES.ghost, 'GHOST');
  const { boss } = met();
  assert.deepEqual(['nose', 'drive', 'veilmast', 'tailgun'].map((role) => boss.parts.filter((p) => p.role === role).length), [1, 3, 4, 1]);
  for (const [role, name] of [['ghost', 'Ghost'], ['nose', 'Nose guns'], ['drive', 'Ghost engine'], ['veilmast', 'Veil mast'], ['tailgun', 'Tail gun'], ['mast', 'Mast']]) assert.equal(encounterName(role), name);
  assert.equal(isGuarded(boss), false, 'its hull can be hurt from the first shot');
});

test('while it is dark it and its parts are out of sight, and only then', () => {
  const { sim, boss } = met({ off: 400 });
  let dark = 0;
  for (let t = 0; t < 45; t += DT) {
    sim.step(DT, still(sim)());
    sim.drainEvents();
    dark += boss.ai.mode === 'dark';
    assert.equal(Boolean(boss.hidden), boss.ai.mode === 'dark');
    for (const p of boss.parts) if (p.alive) assert.equal(Boolean(p.hidden), Boolean(boss.hidden) || boss.ai.falses.out.length > 0, 'and while false ghosts, which have none, fly beside it');
  }
  assert.ok(dark > 0);
});

/** A Ghost in open space drawn as the game draws it, held `at` off you if given: `draw(seconds)`; `to(mode)`: on until it is in that mode; its meshes by name. */
function drawn(at = null) {
  const sim = openSpace(arena({}, {}, 3)), root = new Group(), actors = createActors(sim, root);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -200), 'ghost')), named = (name) => root.getObjectsByProperty('name', name);
  let time = 0;
  const draw = (seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      actors.beforeStep();
      sim.step(DT, still(sim)());
      if (at) boss.flight.position.copy(sim.player.flight.position).add(at);
      actors.sync(DT, 1, (time += DT));
    }
  };
  draw(DT);
  while (pending() > 0) buildSlices(100);
  const to = (mode) => { for (let i = 0; i < 60 * 40 && boss.ai.mode !== mode; i++) draw(DT); assert.equal(boss.ai.mode, mode); };
  const [hull, flame, depth, veil] = named('ghost')[0].children[0].children;
  return { sim, boss, actors, draw, to, named, hull, flame, depth, veil };
}
/** When the points of line mesh `m` that still show at `now` were laid, the oldest first. */
const laid = (m, now, life = 2) => [...new Set(Array.from({ length: m.geometry.attributes.born.count }, (_, i) => m.geometry.attributes.born.getX(i)))].filter((t) => t > now - life).sort((a, b) => a - b);

test('seen, it flies with its engines lit and three growing lines behind it; dark, nothing of it is drawn but a wisp at each kick', () => {
  const { sim, boss, draw, to, named, hull, flame, veil } = drawn(), [lines, wisps] = named('exhaust'), { uTurn } = hull.material.userData.u, still = uTurn.value.map((q) => q.clone());
  draw(1.5);
  assert.deepEqual([hull.visible, flame.visible, veil.visible], [true, true, false]);
  assert.ok(uTurn.value.some((q, i) => q.angleTo(still[i]) > 0.01), 'its flaps move as it turns');
  assert.ok(laid(lines, sim.time).length > 12, `${laid(lines, sim.time).length} points`);
  assert.equal(laid(wisps, sim.time).length, 0);
  to('fade');
  draw(0.3);
  assert.deepEqual([hull.visible, flame.visible, veil.visible], [false, true, true]);
  draw(0.3);
  assert.equal(flame.visible, false, 'its engines go out half way');
  const out = sim.time;
  to('dark');
  draw(3);
  assert.deepEqual([hull.visible, flame.visible, veil.visible], [false, false, false]);
  assert.ok(laid(lines, sim.time, 10).at(-1) < out, 'no line laid after that');
  assert.equal(lines.visible, false);
  assert.ok(laid(wisps, sim.time, 3).length > 6, 'a wisp at its kicks…');
  boss.ai.kick = 0;
  to('strike');
  draw(0.3);
  assert.deepEqual([hull.visible, flame.visible, veil.visible], [false, true, true]);
  draw(1);
  assert.deepEqual([hull.visible, veil.visible], [true, false]);
});

test('its masts stand and its bays open as it fades', () => {
  const { boss, draw, to, hull } = drawn(), { uDial } = hull.material.userData.u;
  draw(1);
  const seen = JSON.stringify(uDial.value);
  to('dark');
  draw(0.1);
  assert.notEqual(JSON.stringify(uDial.value), seen);
  assert.ok(boss.ai.up > 0);
});

test('the stars behind it bend as it goes dark, eased in, and less the more of it shows', () => {
  const far = drawn(new Vector3(0, 0, -200)), near = drawn(new Vector3(0, 0, -60)), at = new Vector4();
  const wide = ({ actors, sim }) => (actors.bends(sim.player.flight.position, at) ? at.w : 0);
  far.draw(1);
  assert.equal(wide(far), 0, 'not while it is seen');
  far.to('dark');
  far.draw(0.1);
  const first = wide(far);
  far.draw(1);
  const whole = wide(far);
  assert.ok(first > 0 && first < 0.4 * whole, `${first} then ${whole}`);
  assert.ok(Math.abs(whole - 34 / 200) < 0.005, `${whole}: 34 across at 200 off`);
  assert.ok(at.z < -0.95, 'where it is');
  near.to('dark');
  near.draw(1);
  assert.ok(wide(near) < 0.6 * 0.5 && wide(near) > 0, `${wide(near)} at 60 off, where its edge shows`);
});

test('what burns on it is not seen in the dark', () => {
  const { boss, sim } = met(), views = createWarshipViews(new Group()), you = sim.player.flight.position, fires = (mode, t) => { Object.assign(boss.ai, { mode, t }); views.update(DT, sim.time, () => 0, you); return views.fires.length; };
  views.add(boss).position.copy(boss.flight.position);
  assert.equal(fires('hunt', 1), 0);
  views.lost(boss.parts[1]);
  assert.ok(fires('hunt', 1) > 0, 'a shot-off engine burns');
  assert.deepEqual([fires('fade', 0.8), fires('dark', 2)], [0, 0]);
  assert.ok(fires('strike', 0.1) > 0);
});

test('in the dark nothing drawn round a boss shows it: no breach mark, no glow of its shield, no flash as its hull seals, no sparks while it is stunned', () => {
  const lit = (mode, what) => {
    const { sim, boss, actors, draw, to, named } = drawn(), root = named('light')[0].parent, camera = new PerspectiveCamera(70, 1.6, 0.1, 1e5), calls = [];
    to(mode);
    draw(0.8);
    Object.assign(boss.ai, { mode, t: 0.7, kick: 0, veil: 99, runs: 99 });
    boss.ai.dark.cold = 9;
    for (const name of ['arrivalFlash', 'shieldFlash', 'sparks']) {
      const does = actors.effects[name];
      actors.effects[name] = (...args) => { calls.push(name); does(...args); };
    }
    const { drainEvents } = sim, pos = boss.flight.position, events = { seal: { type: 'bossSeal', id: boss.id, pos, radius: boss.radius }, shield: { type: 'hit', targetId: boss.id, pos, shield: true, effect: 'weak' } }[what];
    if (what === 'breach') applyBreach(boss.breach, 1.5, sim.time, false);
    if (what === 'stun') boss.stun = 1;
    sim.drainEvents = () => (sim.drainEvents = drainEvents, events ? [events] : []);
    const { random } = Math;
    Math.random = () => 0; // whatever is drawn by chance is drawn: a spark missed by luck proves nothing, seen or in the dark
    try { draw(0.5); } finally { Math.random = random; }
    assert.equal(Boolean(boss.hidden), mode === 'dark');
    actors.draw(DT, camera, 800);
    root.traverse((o) => { if (o.isLineLoop && o.visible) calls.push('mark'); });
    actors.dispose();
    return calls;
  };
  for (const [what, shows] of [['breach', 'mark'], ['shield', 'shieldFlash'], ['seal', 'arrivalFlash'], ['stun', 'sparks']]) {
    assert.ok(lit('run', what).includes(shows), `${what}: seen`);
    assert.ok(!lit('dark', what).includes(shows), `${what}: in the dark`);
  }
});

test('killed by your own shot, in sight or in the dark, it is seen falling apart and the stars behind it are let go', () => {
  for (const mode of ['hunt', 'fade', 'dark', 'strike']) {
    const { sim, boss, actors, draw, to, named, hull, flame, veil } = drawn(), at = new Vector4();
    to(mode);
    draw(0.2);
    boss.dmg.shield = 0; boss.dmg.hull = 1;
    sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, -8, 0).applyQuaternion(boss.flight.quaternion)), vel: new Vector3(0, 600, 0).applyQuaternion(boss.flight.quaternion), damage: 500, owner: 'player', life: 1, radius: 0.6 });
    for (let i = 0; i < 18 && boss.alive; i++) draw(DT);
    assert.equal(boss.alive, false, `${mode}: your shot kills it`);
    assert.deepEqual([hull.visible, veil.visible], [true, false], `${mode}: it is seen as it falls`);
    let tries = 0, coughs = 0;
    for (let i = 0; i < 85; i++) {
      const was = [veil.visible, flame.visible];
      draw(DT);
      tries += veil.visible && !was[0];
      coughs += flame.visible && !was[1];
      assert.notEqual(hull.visible, veil.visible, `${mode}: whole, under its veil or not`);
    }
    assert.deepEqual([tries, coughs], [2, 3], `${mode}: its veil tries twice, its engines cough`);
    draw(0.7);
    const { fall } = sim.wreckHulks.find((h) => h.piece).piece, stood = (n) => { const at = new Vector3(); piecePose(fall, n, sim.time, at, new Quaternion()); return at; };
    const apart = [0, 2].map((n) => stood(n).distanceTo(stood(1)) - fall.pieces[n].center.distanceTo(fall.pieces[1].center));
    assert.deepEqual([apart.map((d) => d > 0.5), named('ghost piece').length], [[false, true], 3], `${mode}: one side hull tears loose first`);
    assert.equal(named('exhaust').length, 0, `${mode}: its lines go with it`);
    assert.equal(actors.bends(sim.player.flight.position, at), false);
    draw(FALLS);
    assert.deepEqual([...new Set(sim.wreckHulks.filter((h) => h.piece).map((h) => h.piece.n))].sort(), [0, 1, 2], `${mode}: it parts in three`);
    assert.equal(named('ghost piece').length, 3, `${mode}: and is drawn so`);
    actors.dispose();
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
  assert.equal(named('exhaust'), 6, 'its lines and its wisps, and its two false ghosts\', made before it is here');
  landed(sim.spawnBoss(new Vector3(0, 0, -200), 'ghost'));
  draw(4);
  assert.equal(named('exhaust'), 6, 'the same ones once it is');
  actors.dispose();
  assert.equal(named('exhaust'), 0);
});

test('before a jump its lights run in and a light opens where it will come out; landed, its lines begin anew there', () => {
  const out = veilOf({ mode: 'jump', t: 0 }, 100, 9), group = new Group(), light = createJumpLight(group), { mesh } = light;
  const ends = out.meet;
  assert.equal(out.aft, null, 'no veil');
  assert.ok(ends > 25 && veilOf({ mode: 'jump', t: JUMP.tell }, 100, 9).meet < 1);
  assert.equal(veilOf({ mode: 'hunt', t: 1 }, 100, 9).meet, null);
  light.update(new Vector3(5, 6, 7), 0, Infinity);
  assert.equal(mesh.visible, false);
  light.update(new Vector3(5, 6, 7), 0.5, Infinity);
  assert.ok(mesh.visible && mesh.position.x === 5);
  light.update(new Vector3(5, 6, 7), 0, 0.1);
  assert.ok(mesh.visible, 'going out');
  light.update(new Vector3(5, 6, 7), 0, 1);
  assert.equal(mesh.visible, false);
  const lines = createExhaust(group, { lines: 1, most: 8, life: 1, wide: 1, step: 2, hot: new Color(), cool: new Color() }), xs = () => { const a = lines.mesh.geometry.attributes.position; return Array.from({ length: a.count }, (_, i) => a.getX(i)); };
  for (let i = 0; i < 4; i++) lines.lay(0, new Vector3(3 * i, 0, 0), 0.1 * i);
  assert.ok(new Set(xs()).size > 2);
  lines.lay(0, new Vector3(250, 0, 0), 0.5);
  assert.deepEqual([...new Set(xs())], [250], 'none drawn across the jump');
});

test('left before it arrives, nothing made ahead for it is left behind', () => {
  const group = new Group(), views = createWarshipViews(group);
  views.want('ghost', 1, 'rogue');
  while (pending() > 0) buildSlices(100);
  views.ready();
  assert.equal(group.children.length, 4, 'its hull, its lines, its wisps and the light it jumps to');
  views.dispose();
  assert.equal(group.children.length, 0);
});

test('a light runs out over a false ghost now and then, from its middle to its ends, and not at once as it shows', () => {
  const at = Array.from({ length: 300 }, (_, i) => rippleOf(i / 60)), runs = at.filter((r, i) => r !== null && at[i - 1] === null || i === 0 && r !== null).length;
  assert.ok(at.slice(0, 29).every((r) => r === null), 'half a second to pick by eye');
  assert.ok(runs >= 3, `${runs} times in five seconds`);
  for (let i = 1; i < at.length; i++) if (at[i] !== null && at[i - 1] !== null) assert.ok(at[i] > at[i - 1], 'outward');
});
