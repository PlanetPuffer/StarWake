// Lines of light with soft edges (render/softlines.js), and what the prison barge draws with them (render/bargeview.js): the line that
// warns you, as thin on your screen near as far, and her beam as it passes you by. The widths are the shader's own words, reckoned here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Vector3 } from 'three';
import { HALF, LEFT, createSoftLines } from '../src/render/softlines.js';
import { createBargeFire } from '../src/render/bargeview.js';
import { HOLD_BEAM } from '../src/sim/bargefight.js';
import { DT, arena, controls } from './simkit.js';

const smoothstep = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a, b, s) => a + (b - a) * s;
const reckon = (words, given) => new Function('max', 'min', 'mix', 'smoothstep', ...Object.keys(given), `return ${words}`)(Math.max, Math.min, mix, smoothstep, ...Object.values(given));
const PIXEL = Math.tan((35 * Math.PI) / 180), SEAT = 11.5; // half the height you see at a depth of one, at 70 degrees; how far off your ship your eye is (camera.js CHASE)
/** How wide it is drawn at `depth`, in shares of the screen's height. */
const across = ({ wide }, s, depth) => reckon(HALF, { wide, s, depth, pixel: PIXEL }) / (depth * PIXEL);
const left = ({ wide, tail, reach }, s, eye) => reckon(LEFT, { s, eye, near: wide.w, tail, reach });

/** A pilot off her bow whom her beam is for, seen each step as it is drawn, until `till`. */
function fight(till, fly = () => {}) {
  const sim = arena({}, {}, 3), boss = sim.spawnBoss(new Vector3(), 'barge'), f = sim.player.flight, quiet = controls(sim), scene = new Group(), fire = createBargeFire(scene), tubes = [];
  f.position.set(200, 200, -620);
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  sim.invincible = true;
  const { grip, scrap, turnIn } = boss.ai;
  turnIn.wait = scrap.wait = 1e9;
  grip.wait = HOLD_BEAM.tell;
  const lines = { add: (from, to, color, width) => tubes.push({ from: from.clone(), to: to.clone(), width }) };
  for (let t = 0; t < 12; t += DT) {
    f.velocity.set(0, 0, 0);
    fly(grip, f);
    sim.step(DT, quiet);
    tubes.length = 0;
    fire.sync(sim, sim.time, (ship) => ship.flight, lines);
    if (till(grip)) return { grip, f, tubes, soft: drawn(scene.getObjectByName('barge light')) };
  }
  throw new Error('it never came');
}
/** What a pool of them draws. */
function drawn({ visible, geometry }) {
  const of = (key, i) => new Vector3().fromBufferAttribute(geometry.getAttribute(key), i), at = (key, i) => geometry.getAttribute(key).array.slice(i * geometry.getAttribute(key).itemSize, (i + 1) * geometry.getAttribute(key).itemSize);
  return Array.from({ length: visible ? geometry.instanceCount : 0 }, (_, i) => {
    const from = of('aFrom', i), to = of('aTo', i), [x, y, z, w] = at('aWide', i), [tail, runs] = at('aEnds', i), tone = of('aTone', i);
    return { from, to, wide: { x, y, z, w }, tail, runs, reach: from.distanceTo(to), strong: tone.x + tone.y + tone.z };
  });
}

test('a pool of soft lines draws what it is given up to its size, and is not drawn at all with none', () => {
  const scene = new Group(), pool = createSoftLines(scene, 2, 'some light'), [mesh] = scene.children, at = new Vector3(0, 0, -9);
  assert.equal(mesh.visible, false);
  pool.begin();
  for (let i = 0; i < 4; i++) pool.add(new Vector3(), at, new Color(1, 1, 1), 1, { wide: 1 });
  pool.end(3);
  assert.deepEqual([mesh.visible, mesh.geometry.instanceCount], [true, 2]);
  pool.begin();
  pool.add(new Vector3(), at, new Color(1, 1, 1), 0, { wide: 1 }); // no light in it
  pool.end(3);
  assert.equal(mesh.visible, false);
  pool.dispose();
  assert.equal(scene.children.length, 0);
});

test('the barge\'s warning is a hairline, as wide on your screen near you as at her emitter, brighter and steady once it stops', () => {
  const finds = fight((g) => g.mode === 'finds' && g.t > 1), stands = fight((g) => g.mode === 'stands' && g.t > HOLD_BEAM.tell - 0.2);
  for (const { soft, tubes, f, grip } of [finds, stands]) {
    assert.equal(tubes.length, 0, 'no flat tube');
    assert.ok(soft.length > 0);
    for (const l of soft) {
      const [near, far] = [across(l, 1, SEAT), across(l, 0, 600)];
      assert.ok(near > 0.001 && near < 0.015, `${(100 * near).toFixed(2)}% of the screen's height`);
      assert.ok(Math.abs(near - far) < 1e-6);
      const past = l.to.distanceTo(grip.from) - f.position.distanceTo(grip.from);
      assert.ok(past > -1 && past < 9 && left(l, 1 - 6 / l.reach, 100) > 0.3, `it comes to you, and ${past.toFixed(1)} past you`);
      assert.ok(left(l, 0.5, SEAT) > 0.9 && left(l, 0.5, 2) < 0.1, 'whole at your ship, gone at your eye');
    }
  }
  const sum = (of, { soft }) => soft.reduce((n, l) => n + l[of], 0);
  assert.ok(sum('strong', stands) > 1.2 * sum('strong', finds));
  assert.ok(sum('runs', finds) > 0 && sum('runs', stands) === 0);
});

test('past the ship she holds nothing is drawn but a short tail', () => {
  const { grip, f, tubes, soft } = fight((g) => g.mode === 'holds' && g.t > 0.1), way = f.position.clone().sub(grip.from).normalize();
  assert.equal(soft.length, 0);
  const past = (p) => p.clone().sub(f.position).dot(way);
  assert.ok(tubes.length > 3);
  for (const l of tubes.filter((l) => l.width > 0.2)) assert.ok(Math.max(past(l.from), past(l.to)) < 6, `${past(l.to).toFixed(1)} past you`);
});

test('as she lets you go her beam dies with a soft end at your ship', () => {
  const { tubes, soft, f } = fight((g) => g.mode === 'rest' && g.fade > 0);
  assert.equal(tubes.length, 0);
  assert.ok(soft.length > 1);
  for (const l of soft) assert.ok(l.to.distanceTo(f.position) < 1 && left(l, 1 - 0.5 / l.reach, 100) < 0.05);
});

test('fired at nobody, her beam goes on as light with soft edges, gone before it is at your eye', () => {
  const { tubes, soft, f } = fight((g) => g.mode === 'rest' && g.fade > 0, (g, f) => { if (g.mode === 'stands') f.position.y += 90 * DT; });
  assert.equal(tubes.length, 0, 'no flat tube');
  assert.ok(soft.length > 1);
  for (const l of soft) {
    assert.ok(l.from.distanceTo(l.to) > l.from.distanceTo(f.position) + 100, 'on past where you were');
    assert.ok(left(l, 0.5, SEAT) < 0.35 && left(l, 0.5, 3) < 0.03 && left(l, 0.5, 200) === 1);
  }
});
