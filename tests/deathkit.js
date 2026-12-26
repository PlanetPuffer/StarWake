// A capital ship's whole death flown and drawn as the game does both, for tests/bastiondeath.test.js and tests/talondeath.test.js.
import * as THREE from 'three';
import { hullPoint } from '../src/sim/boss.js';
import { controls, DT } from './simkit.js';

// Enough of a 2D canvas for the engine glow texture (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createView } = await import('../src/render/view.js');

const { Vector3 } = THREE;
/** Where you wait in its frame, clear of its pieces and of the gate. */
export const AWAY = [700, 300, 0];

/** `sim` flown and drawn: `step(seconds, at)` holds you at `at` in `cap`'s frame, keeping every event with the second it came; `sections()` the pieces drawn. */
export function shown(sim, cap) {
  const gfx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000), renderer: { domElement: { height: 800 } }, quality: 'high', compile() {}, render() {}, bake: () => () => {} };
  const view = createView(sim, gfx), facing = new THREE.Quaternion(), events = [];
  let time = 0;
  const step = (seconds, at) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      hullPoint(cap, new Vector3(...at), sim.player.flight.position);
      sim.player.flight.velocity.set(0, 0, 0);
      view.beforeStep();
      sim.step(DT, controls(sim));
      time += DT;
      for (const e of view.frame(DT, 1, facing)) events.push({ ...e, t: time });
    }
  };
  const named = (name) => { const out = []; gfx.scene.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
  return { step, events, at: () => time, sections: () => named('section'), whole: () => named('capital').length, group: () => gfx.scene };
}
