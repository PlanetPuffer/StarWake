// The great walker at the head of their army, drawn as the game draws it: actors.js and walkerview.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { createWalkerView } = await import('../src/render/walkerview.js');
const { ENDLESS, warSim } = await import('./groundwarkit.js');
const { DT, controls } = await import('./simkit.js');

for (const id of ['siege', 'keep', 'gantry']) {
  test(`${id}: killed by your own shot as it strikes at your army, the frames after are drawn`, () => {
    const sim = warSim({ seed: 1, walker: id, forces: { ...ENDLESS, theirs: [3, 1, 90] } }), w = sim.walker, scene = new Scene(), actors = createActors(sim, scene);
    const view = createWalkerView(sim, scene, new Vector3(300, 800, 200), actors.effects), eye = new Vector3();
    sim.invincible = true;
    const step = () => {
      sim.step(DT, controls(sim));
      actors.sync(DT, 1, sim.time);
      view.sync(DT, sim.time, 'high', eye.copy(w.body.flight.position).add(new Vector3(120, 60, 260)));
    };
    const till = (done, what) => { for (let t = 0; !done(); t += DT) { assert.ok(t < 200, what); step(); } };
    till(() => w.army.out, 'it never sets out');
    till(() => w.army.shot?.phase === (id === 'keep' ? 'sends' : id === 'gantry' ? 'burns' : 'lays') && (id !== 'keep' || w.army.shot.sent > 1), 'it never strikes');
    for (const e of [...w.knees.slice(0, 3), w.core]) {
      e.dmg.hull = 0.01;
      sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -300, 0), damage: 60, owner: 'player', life: 1, radius: 3 });
      for (let i = 0; i < 90; i++) step();
    }
    assert.equal(w.mode, 'dead');
    for (let i = 0; i < 8 / DT; i++) step();
    view.dispose();
  });
}
