// The small things the refresh missed, two directions of each beside today's: the decoy your ship throws, the burner a dropship sets on
// a Bloom pilot's home ground, and the escape pod. `npm run round -- docs/mockups/refresh-two/small.js <out>` makes their sheet.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { ALLY_COLOR, VEHICLE_PAINTS, wornPalette } from '../../../src/gen/palettes.js';
import { TAU, hoop, lamp, loft, ngon, pipe, rect, run, slab, solid, stack, stand } from '../../../src/gen/shipkit/groundparts.js';
import { ball } from '../../../src/gen/shipkit/raiderparts.js';
import { createRig } from '../../../src/gen/shipkit/satparts.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { tongueGeometry } from '../../../src/render/burners.js';
import { createDecoy } from '../../../src/render/decoy.js';
import { podGeometry } from '../../../src/render/pods.js';
import { buildShipMesh } from '../../../src/render/ships.js';

// ---------- the decoy: 2 of the drawing's units are one of the game's, its front -z; `act` 1 is open ----------

/** A flat panel in the plane of x and y, `t` thick: a dark frame and, on both its faces, a sheet of `paint` in it; `line` its corners, `rim` how wide its frame is. */
function sail(k, line, t, paint, rim = 0.86) {
  const c = [0, 1].map((i) => line.reduce((s, p) => s + p[i], 0) / line.length), inner = line.map((p) => p.map((v, i) => c[i] + (v - c[i]) * rim));
  loft(k, [[-t / 2, line], [t / 2, line]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (const s of [-1, 1]) loft(k, [[s * t * 0.4, inner], [s * t * 0.85, inner]].sort((a, b) => a[0] - b[0]), { paint, ends: [paint, paint] });
}
/** A: a beacon. A canister with its lamp behind a cage, and four vanes that lie along it as it is thrown and then fold out to a cross. */
function beacon(k) {
  const r = createRig(k), h = k.hull([[-2.3, 0.5, 0.5, 0.5, 0, 0], [-2.05, 0.72, 0.72, 0.72, 0, 0], [-1.35, 0.72, 0.72, 0.72, 0, 0]], { section: 'round', ends: ['dark', 'dark'], paint: 'body' });
  k.plate(h, [-1.9, -1.6], [-8, 8], { rise: 0.03, paint: 'accent' });
  k.drum([0, 0], [[-1.4, 0.44, 0.44, 'lamp'], [-0.2, 0.44, 0.44, 'lamp']], { seg: 16 }); // its lamp
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * TAU; stand(k, [0, 0, 0], [0, 0, a], () => k.box([0.2, 0.16, 1.3], [0, 0.66, -0.78], { paint: 'dark', both: false })); }
  const body = k.hull([[-0.25, 0.72, 0.72, 0.72, 0, 0], [0.1, 0.86, 0.86, 0.86, 0, 0], [1.5, 0.86, 0.86, 0.86, 0, 0], [1.95, 0.6, 0.6, 0.6, 0, 0]], { section: 'round', ends: ['dark', 'dark'], paint: (z) => (z > 1.5 ? 'dark' : 'body') });
  k.plate(body, [0.35, 0.62], [-8, 8], { rise: 0.03, paint: 'dark' });
  k.drum([0, 0], [[1.9, 0.34, 0.34, 'metal'], [2.3, 0.42, 0.42, 'metal'], [2.3, 0.32, 0.32, 'soot'], [1.98, 0.001, 0.001, 'soot']], { seg: 14 }); // the little push it was thrown with, spent
  for (let i = 0; i < 4; i++) r.stand([0, 0, 0], [0, 0, ((i + 0.5) / 4) * TAU], () => {
    k.box([0.9, 0.24, 0.34], [0, 0.9, 1.15], { paint: 'dark', both: false });
    r.hinge([0, 1.0, 1.15], [1, 0, 0], (s) => (1 - s.act) * -1.5 + s.act * 0.2, () => r.stand([0, 1.0, 1.15], [0, 0, 0], () => {
      k.box([0.5, 0.26, 0.2], [0, 0.1, 0], { paint: 'metal', both: false });
      sail(k, [[-0.5, 0.2], [0.5, 0.2], [0.95, 1.2], [0.95, 2.6], [0.6, 2.95], [-0.6, 2.95], [-0.95, 2.6], [-0.95, 1.2]], 0.12, 'patch');
      k.box([0.16, 2.3, 0.26], [0, 1.45, 0], { paint: 'body', both: false });
      k.box([0.8, 0.14, 0.24], [0, 2.72, 0], { paint: 'lamp', both: false });
    }));
  });
}
/** B: a false hull. Foil stretched over light ribs to your ship's own shape, its wings folded up as it is thrown, all held by the canister in its middle. */
function falseHull(k) {
  const r = createRig(k), ribs = [-2.9, -2.1, -1.3, -0.5, 0.3];
  const h = k.hull([[-3.7, 0.16, 0.1, 0.1, 0, -0.05], [-2.9, 0.42, 0.28, 0.24, 0, 0], [-1.3, 0.78, 0.56, 0.36, 0, 0], [0.3, 0.92, 0.6, 0.4, 0, 0]], { section: 'fold', ends: ['lamp', 'dark'], paint: (z, s) => (Math.abs(s) < 1.01 ? 'accent' : 'patch') });
  for (const z of ribs) k.plate(h, [z - 0.07, z + (z > 0.2 ? 0 : 0.07)], [-6, 6], { rise: 0.05, paint: 'dark' });
  k.box([0.9, 0.6, 2.6], [0, 0, 1.3], { paint: 'body', cut: 0.14 }); // the canister, seen where the foil stops
  for (const z of [0.7, 1.6]) k.box([1.0, 0.7, 0.16], [0, 0, z], { paint: 'dark' });
  k.box([0.5, 0.18, 0.5], [0, 0.36, 1.15], { paint: 'dark' }); ball(k, [0, 0.48, 1.15], 0.19, 'lamp');
  for (const s of [-1, 1]) k.rod([s * 0.8, 0.12, 0.25], [s * 0.72, 0.1, 2.45], 0.09, { paint: 'dark' });
  k.box([2.1, 0.5, 0.34], [0, 0, 2.55], { paint: 'dark', cut: 0.1 }); k.box([1.8, 0.24, 0.1], [0, 0, 2.72], { paint: 'lamp' }); // a false engine
  for (const s of [-1, 1]) {
    k.box([0.24, 0.24, 2.0], [s * 0.94, 0, 1.3], { paint: 'dark', both: false });
    r.hinge([s * 0.98, 0, 1.3], [0, 0, 1], (st) => s * ((1 - st.act) * 1.35 - 0.12), () => r.stand([s * 0.98, 0, 1.3], [-Math.PI / 2, 0, 0], () => {
      const x = (list) => list.map(([a, b]) => [s * a, b]); // (drawn flat: y runs ahead)
      sail(k, x([[0.05, 1.0], [1.35, 0.3], [1.35, -0.95], [0.05, -0.95]]), 0.1, 'patch', 0.84);
      sail(k, x([[1.4, 0.27], [2.55, -0.4], [2.55, -1.15], [1.4, -0.95]]), 0.1, 'accent', 0.8);
      loft(k, [[-0.1, x([[1.3, 0.34], [1.45, 0.26], [1.45, -0.98], [1.3, -0.98]])], [0.1, x([[1.3, 0.34], [1.45, 0.26], [1.45, -0.98], [1.3, -0.98]])]], { paint: 'dark', ends: ['dark', 'dark'] });
      loft(k, [[-0.1, x([[2.5, -0.34], [2.68, -0.44], [2.68, -1.2], [2.5, -1.2]])], [0.1, x([[2.5, -0.34], [2.68, -0.44], [2.68, -1.2], [2.5, -1.2]])]], { paint: 'lamp', ends: ['lamp', 'lamp'] });
    }));
  }
}

// ---------- the burner: y up from the ground, its front -z ----------

/** One flame nozzle along -z from `at`: its pipe, its slotted jacket, the mouth one sees into, a pilot light under it. */
function nozzle(k, [x, y, z], long, r) {
  const d = (rows) => stand(k, [x, y, z], [0, 0, 0], () => k.drum([0, 0], rows.map(([a, b, p]) => [a, b, b, p]), { seg: 14, both: false }));
  d([[-long, r * 0.78, 'soot'], [-long, r, 'metal'], [-long * 0.86, r, 'metal'], [-long * 0.86, r * 0.84, 'dark'], [-long * 0.42, r * 0.84, 'dark'], [-long * 0.42, r * 1.06, 'body'], [0, r * 1.06, 'body']]);
  d([[-long * 0.5, 0.001, 'soot'], [-long * 0.5, r * 0.74, 'soot'], [-long - 0.002, r * 0.78, 'soot']].toReversed());
  for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.125) * TAU; k.box([r * 0.34, r * 0.34, long * 0.4], [x + Math.sin(a) * r * 0.82, y + Math.cos(a) * r * 0.82, z - long * 0.64], { paint: 'metal', both: false }); }
  k.box([r * 0.4, r * 0.34, long * 0.52], [x, y - r * 1.12, z - long * 0.68], { paint: 'dark', both: false }); k.box([r * 0.26, r * 0.22, 0.12], [x, y - r * 1.12, z - long * 0.96], { paint: 'lamp', both: false });
}
/** A fuel tank lying along z about [x, y], round ended, two bands on it and its valve behind. */
function tank(k, x, y, z0, z1, r) {
  const e = r * 0.42;
  k.drum([x, y], [[z0, 0.001, 0.001, 'accent'], [z0, r * 0.55, r * 0.55, 'accent'], [z0 + e, r, r, 'accent'], [z0 + e * 2.2, r, r, 'patch'], [z1 - e, r, r, 'patch'], [z1, r * 0.55, r * 0.55, 'patch'], [z1, 0.001, 0.001, 'patch']], { seg: 18, both: true });
  for (const t of [0.34, 0.74]) { const z = z0 + (z1 - z0) * t; k.drum([x, y], [[z - 0.16, r, r, 'dark'], [z - 0.16, r * 1.07, r * 1.07, 'dark'], [z + 0.16, r * 1.07, r * 1.07, 'dark'], [z + 0.16, r, r, 'dark']], { seg: 18, both: true }); k.box([0.3, 0.5, 0.5], [x + r * 1.05, y, z], { paint: 'metal', both: true }); }
  k.drum([x, y], [[z1 - 0.05, 0.3, 0.3, 'metal'], [z1 + 0.3, 0.3, 0.3, 'metal'], [z1 + 0.3, 0.001, 0.001, 'metal']], { seg: 10, both: true });
}
const HEAD = 5.62; // how high A's nozzles are
/** A: a flame carrier on tracks, a fuel tank over each, its head of two nozzles turning all the way round. */
function carrier(k) {
  const belt = [[-5.3, 1.75], [-4.7, 2.35], [4.5, 2.35], [5.2, 1.7], [5.1, 1.1], [3.9, 0.1], [-3.8, 0.1], [-5.1, 1.1]];
  for (const s of [-1, 1]) {
    slab(k, belt, s * 2.3, s * 4.1, { paint: 'dark', ends: ['dark', 'dark'] });
    for (let i = 0; i < belt.length; i++) { // its shoes
      const [a, b] = [belt[i], belt[(i + 1) % belt.length]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.72)), lean = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; k.detail(() => k.box([1.96, 0.18, 0.5], [s * 3.2, a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t], { paint: 'metal', both: false, cut: 0, rot: [-lean, 0, 0] })); }
    }
    for (let i = 0; i < 5; i++) stand(k, [s * 4.1, 0.86, -3.2 + i * 1.6], [0, -s * Math.PI / 2, 0], () => k.drum([0, 0], [[-0.22, 0.001, 0.001, 'metal'], [-0.22, 0.2, 0.2, 'dark'], [-0.12, 0.44, 0.44, 'body'], [-0.12, 0.62, 0.62, 'metal'], [0.1, 0.62, 0.62, 'metal']], { seg: 12, both: false }));
    k.box([2.1, 0.5, 9.4], [s * 3.2, 2.72, -0.1], { paint: 'body', both: false, nose: [1, 0.5], cut: 0.12 });
    for (let i = 0; i < 4; i++) k.box([0.16, 0.95, 2.1], [s * 4.22, 2.2, -3.4 + i * 2.2], { paint: i === 1 ? 'patch' : 'body', both: false, cut: 0.05 });
  }
  const h = k.hull([[-5.0, 2.25, 2.0, 1.5, 0, 0.1], [-3.5, 2.3, 3.5, 0.9, 0, 0], [4.3, 2.3, 3.5, 0.9, 0, 0], [5.0, 2.2, 2.9, 0.4, 0, 0]].map(([z, w, t, b, x, y]) => [z, w, (t - (b < 1 ? 0.9 : 0.9)) / 1, 0.0 + 0.1, x, 0.9 + y]), { section: 'block', ends: ['dark', 'dark'], paint: 'body' });
  k.plate(h, [-4.6, -3.7], [-0.7, 0.7], { rise: 0.1, paint: 'body' }); k.box([1.5, 0.3, 0.16], [0, 2.62, -4.52], { paint: 'soot', rot: [0.75, 0, 0] });
  for (const s of [-1, 1]) { k.box([0.5, 0.5, 0.3], [s * 1.7, 2.2, -4.95], { paint: 'dark', both: false }); k.box([0.32, 0.3, 0.1], [s * 1.7, 2.2, -5.12], { paint: 'lamp', both: false }); }
  tank(k, 3.15, 3.88, -2.9, 4.6, 0.95);
  for (const s of [-1, 1]) for (const z of [-1.3, 2.9]) k.box([1.9, 0.5, 0.7], [s * 3.1, 3.05, z], { paint: 'dark', both: false });
  // Its pump, behind: a vented house, and a pipe to it from each tank.
  k.box([2.6, 1.2, 2.0], [0, 4.0, 3.4], { paint: 'body', cut: 0.2 }); k.box([1.9, 0.1, 1.3], [0, 4.62, 3.4], { paint: 'dark' });
  k.detail(() => { for (let i = 0; i < 5; i++) k.box([1.7, 0.1, 0.12], [0, 4.69, 2.9 + i * 0.25], { paint: 'metal', cut: 0 }); });
  for (const s of [-1, 1]) run(k, [[s * 3.15, 3.88, 4.85], [s * 2.0, 3.9, 5.0], [s * 1.2, 4.0, 4.3]], 0.2, { n: 8, paint: 'metal', ends: [true, true] });
  // Its head, on a collar high enough for its nozzles to pass over the tanks.
  stack(k, [[3.4, ngon(16, 1.75)], [4.1, ngon(16, 1.75)], [4.5, ngon(16, 1.4)], [4.95, ngon(16, 1.4)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z - 0.8])]), { paint: 'dark' });
  k.move([0, 4.95, -0.8], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    const o = (rows) => rows.map(([y, w, d, z]) => [y, rect(w, d, 0.5, 0, z - 0.8)]);
    stack(k, o([[4.95, 2.9, 2.9, 0], [5.75, 2.9, 2.9, 0], [6.35, 2.1, 2.0, 0.15]]), { paint: 'body', ends: ['dark', 'patch'] });
    k.box([1.3, 0.14, 1.1], [0, 6.4, -0.65], { paint: 'accent' });
    k.box([3.0, 0.9, 0.9], [0, HEAD, -2.35], { paint: 'dark', cut: 0.2 });
    for (const s of [-1, 1]) nozzle(k, [s * 0.95, HEAD, -2.5], 2.5, 0.5);
    k.box([0.5, 0.36, 0.3], [0, HEAD + 0.05, -2.85], { paint: 'lamp' });
  });
}
const LEAN = 0.3; // how far B's nozzles look down
/** B: a standing burner. Four feet a dropship sets it down on, its fuel in a great round tank over a ring of four nozzles that turns to and fro between them. */
function standing(k) {
  const r = createRig(k);
  stack(k, [[3.3, ngon(8, 2.5)], [3.7, ngon(8, 3.0)], [4.3, ngon(8, 3.0)], [4.6, ngon(8, 2.6)]], { paint: (b) => (b === 1 ? 'body' : 'dark'), ends: ['dark', 'dark'] });
  stack(k, [[1.5, ngon(12, 0.7)], [1.8, ngon(12, 1.1)], [3.4, ngon(12, 1.1)]], { paint: 'dark', ends: ['metal', null] });
  for (let i = 0; i < 4; i++) stand(k, [0, 0, 0], [0, ((i + 0.5) / 4) * TAU, 0], () => {
    k.box([1.3, 1.3, 0.9], [0, 4.0, -2.9], { paint: 'body', both: false });
    slab(k, [[-2.7, 4.5], [-3.5, 4.5], [-5.2, 1.0], [-4.5, 0.6], [-2.9, 3.4]], -0.36, 0.36, { paint: 'body', ends: ['body', 'body'] });
    slab(k, [[-3.6, 4.0], [-3.9, 3.9], [-5.15, 1.3], [-4.9, 1.2]], -0.5, 0.5, { paint: 'patch', ends: ['patch', 'patch'] });
    pipe(k, [0, 3.2, -1.9], [0, 1.9, -4.0], 0.24, { n: 8, paint: 'metal', ends: [true, true] });
    stack(k, [[0.0, ngon(8, 1.15)], [0.25, ngon(8, 1.15)], [0.6, ngon(8, 0.7)], [0.95, ngon(8, 0.5)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z - 4.9])]), { paint: 'dark', ends: ['dark', 'dark'] });
    // A bottle of the gas that drives the fuel out, in each corner.
    stack(k, [[4.3, 0.55], [6.1, 0.55], [6.5, 0.3], [6.7, 0.16]].map(([y, q]) => [y, ngon(10, q).map(([x, z]) => [x, z - 2.5])]), { paint: (b) => (b ? 'metal' : 'patch'), ends: [null, 'metal'] });
  });
  // The tank, its bands, the lifting frame on its top.
  const t = [[4.5, 1.75], [4.9, 2.05], [6.9, 2.05], [7.5, 1.7], [7.85, 0.95]];
  stack(k, t.map(([y, q]) => [y, ngon(20, q)]), { paint: (b) => (b === 1 ? 'patch' : 'body'), ends: [null, 'dark'] });
  for (const [y, p, w] of [[5.25, 'dark', 0.24], [6.1, 'accent', 0.6], [6.75, 'dark', 0.24]]) hoop(k, 20, 2.14, 2.0, y - w / 2, y + w / 2, p);
  for (let i = 0; i < 2; i++) stand(k, [0, 0, 0], [0, (i * Math.PI) / 2, 0], () => k.box([0.34, 0.3, 1.5], [0, 7.95, 0], { paint: 'dark' }));
  lamp(k, [0.34, 0.34, 0.34], [0, 8.08, 0]);
  // The ring under it.
  k.move([0, 2.6, 0], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    hoop(k, 16, 1.6, 1.08, 2.1, 3.1, 'body'); hoop(k, 16, 1.68, 1.5, 2.45, 2.75, 'accent');
    for (let i = 0; i < 4; i++) r.stand([0, 0, 0], [0, (i / 4) * TAU, 0], () => { k.box([1.0, 0.9, 0.7], [0, 2.6, -1.7], { paint: 'dark', both: false }); stand(k, [0, 2.6, -1.9], [-LEAN, 0, 0], () => nozzle(k, [0, 0, 0], 2.0, 0.46)); });
  });
}
/** Its flames, as the game draws them (render/burners.js) but no wider than the nozzle each leaves: `from` [[place, angle round]], in the drawing's units. */
function flames(from, wide, long, droop) {
  const all = new THREE.Group(), made = tongueGeometry(), paint = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  for (const [at, a] of from) for (const share of [1, 0.62]) {
    const m = new THREE.Mesh(made, paint);
    m.position.set(...at); m.scale.set(wide * share, wide * share, long * share); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-Math.sin(a), -droop, -Math.cos(a)).normalize());
    all.add(m);
  }
  return all;
}

// ---------- the escape pod: 2 of the drawing's units are one of the game's, its front -z ----------

/** A burn on hull `h`: three uneven licks of soot up its skin from its tail at `z`. */
const scorch = (k, h, z, list) => { for (const [s0, s1, long] of list) k.plate(h, [z - long, z], [s0, s1], { rise: 0.012, paint: 'soot' }); };
/** A blinking light on `at`: a dark seat, its lens, and a guard over it. */
function blinker(k, [x, y, z]) { k.box([0.6, 0.18, 0.6], [x, y + 0.05, z], { paint: 'dark', both: false }); ball(k, [x, y + 0.24, z], 0.2, 'lamp', { both: false }); }
/** A: a lifeboat. A round hull one sits up in, a window over its nose, straps round it, four little thrusters at its tail. */
function lifeboat(k) {
  const h = k.hull([[-3.9, 0.7, 0.5, 0.6, 0, -0.35], [-3.3, 1.3, 1.0, 1.05, 0, -0.2], [-2.2, 1.75, 1.6, 1.5, 0, 0], [-0.6, 1.95, 1.9, 1.75, 0, 0], [1.9, 1.95, 1.9, 1.75, 0, 0], [3.0, 1.5, 1.45, 1.35, 0, 0]], { section: 'round', smooth: true, ends: ['dark', 'dark'], cuts: [-3.2, 2.1], paint: (z) => (z < -3.2 || z > 2.1 ? 'dark' : 'body') });
  k.plate(h, [-2.9, -1.0], [-2.3, 2.3], { rise: 0.05, paint: 'dark' }); // the window's frame, and its three panes
  k.plate(h, [-2.72, -1.2], [-0.75, 0.75], { rise: 0.09, paint: 'glass' }); k.plate(h, [-2.66, -1.25], [0.95, 2.05], { rise: 0.09, paint: 'glass', both: true });
  for (const z of [-0.55, 1.35]) { k.plate(h, [z, z + 0.26], [-8, 8], { rise: 0.06, paint: 'dark' }); k.box([0.5, 0.42, 0.14], [1.98, 0.3, z + 0.13], { paint: 'metal', rot: [0, Math.PI / 2, 0] }); } // straps, a buckle each
  k.plate(h, [-0.1, 1.15], [-3, 3], { rise: 0.03, paint: 'accent' });
  k.plate(h, [0.0, 1.05], [3.3, 5.0], { rise: 0.06, paint: 'patch', both: true }); k.plate(h, [0.35, 0.7], [3.9, 4.4], { rise: 0.1, paint: 'dark', both: true }); // its hatch, and the handle in it
  scorch(k, h, 2.95, [[-7.6, -5.9, 1.3], [-5.7, -4.6, 0.8], [-3.1, -1.9, 1.15], [-1.3, 0.4, 0.75], [1.3, 2.6, 1.3], [5.2, 6.4, 1.2]]);
  for (const s of [-1, 1]) for (const y of [-1, 1]) {
    k.box([0.5, 0.5, 1.1], [s * 1.42, y * 1.35, 2.0], { paint: 'dark', both: false, nose: [0.6, 0.6] });
    k.drum([s * 1.42, y * 1.35], [[2.5, 0.2, 0.2, 'metal'], [2.85, 0.28, 0.28, 'metal'], [2.85, 0.2, 0.2, 'soot'], [2.6, 0.001, 0.001, 'soot']], { seg: 10, both: false });
  }
  k.drum([0, 0], [[2.95, 0.7, 0.7, 'metal'], [3.5, 0.9, 0.9, 'metal'], [3.5, 0.74, 0.74, 'soot'], [3.0, 0.001, 0.001, 'soot']], { seg: 16 });
  blinker(k, [0, 1.95, 0.55]);
}
/** B: a capsule. A blunt cone with a burnt shield behind it, two windows in its side, and its little rocket pack strapped to the shield. */
function capsule(k) {
  const h = k.hull([[-3.2, 0.85, 0.85, 0.85, 0, 0], [-2.5, 0.95, 0.95, 0.95, 0, 0], [-2.3, 1.1, 1.1, 1.1, 0, 0], [1.2, 2.15, 2.15, 2.15, 0, 0], [1.55, 2.2, 2.2, 2.2, 0, 0]], { section: 'round', ends: ['dark', 'dark'], cuts: [], paint: (z) => (z < -2.3 ? 'dark' : z > 1.2 ? 'dark' : 'body') });
  k.drum([0, 0], [[-3.1, 0.001, 0.001, 'soot'], [-3.1, 0.55, 0.55, 'metal'], [-3.45, 0.55, 0.55, 'metal'], [-3.45, 0.75, 0.75, 'metal'], [-3.1, 0.75, 0.75, 'metal']].toReversed(), { seg: 16 }); // the ring it is taken by
  for (const s of [[0.5, 1.9], [-1.9, -0.5]]) { k.plate(h, [-1.35, -0.15], s, { rise: 0.05, paint: 'dark' }); k.plate(h, [-1.2, -0.3], [s[0] + 0.18, s[1] - 0.18], { rise: 0.09, paint: 'glass' }); }
  k.plate(h, [-1.5, 0.75], [3.0, 5.0], { rise: 0.05, paint: 'patch', both: true }); k.plate(h, [-0.5, 0.0], [3.7, 4.3], { rise: 0.1, paint: 'dark', both: true });
  k.plate(h, [-2.2, -1.7], [-8, 8], { rise: 0.03, paint: 'accent' });
  scorch(k, h, 1.18, [[-7.7, -6.1, 0.9], [-5.8, -5.2, 0.5], [-2.7, -1.5, 0.7], [-1.0, 0.6, 1.0], [1.0, 2.5, 0.6], [5.2, 6.9, 1.0]]);
  k.drum([0, 0], [[1.5, 2.32, 2.32, 'metal'], [1.8, 2.36, 2.36, 'soot'], [2.05, 1.9, 1.9, 'soot'], [2.3, 1.0, 1.0, 'soot'], [2.35, 0.001, 0.001, 'soot']], { seg: 24 });
  k.box([1.7, 1.7, 0.9], [0, 0, 2.6], { paint: 'body', cut: 0.3 });
  for (const s of [-1, 1]) for (const y of [-1, 1]) k.drum([s * 0.42, y * 0.42], [[3.0, 0.24, 0.24, 'metal'], [3.45, 0.34, 0.34, 'metal'], [3.45, 0.25, 0.25, 'soot'], [3.1, 0.001, 0.001, 'soot']], { seg: 12, both: false });
  for (let i = 0; i < 3; i++) stand(k, [0, 0, 0], [0, 0, (i / 3) * TAU], () => { // its straps, over the shield's edge
    const line = [[1.0, 2.1], [1.55, 2.38], [1.95, 2.3], [2.5, 1.2], [2.75, 0.8]];
    solid(k, line.map(([z, y]) => [[-0.2, y - 0.06, z - 0.03], [0.2, y - 0.06, z - 0.03], [0.2, y + 0.08, z + 0.05], [-0.2, y + 0.08, z + 0.05]]), { paint: 'patch', ends: ['patch', 'patch'] });
    k.box([0.56, 0.16, 0.34], [0, 2.18, 0.95], { paint: 'metal', both: false });
  });
  blinker(k, [0, 1.95, 0.45]);
}

// ---------- the sheet ----------

const BLUE = { finish: 'clean', glare: 0.45, rim: ALLY_COLOR, body: 0xa2adba, accent: 0x2f6fc4, patch: 0xc9d2dc, dark: 0x3c4654, glow: 0x7db4ff };
const RESCUE = { finish: 'worn', glare: 0.45, rim: null, body: 0xdcd6c8, accent: 0xd07a26, patch: 0xb4b0a6, dark: 0x3d434b, glow: 0xffb04a };
const asIs = (name, wide, object) => ({ name, origin: true, size: [wide, wide, wide], pose() {}, pieces: { it: { object } } });
function decoyToday() { const d = createDecoy(); d.sync({ left: 5, flight: { position: new THREE.Vector3() } }, 0.5); return d.object; }
const podToday = () => new THREE.Mesh(podGeometry(false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
const small = (name, draw, palette, radius) => ({ name, draw, palette, unit: 0.5, origin: true, radius });
const SIDES = ['hegemony', 'compact'], RIG = 1.3; // one of a burner's drawn units, in the game's
const rig = (name, draw, turret) => SIDES.map((side) => ({ name: `${name} ${side}`, draw, palette: VEHICLE_PAINTS[side], unit: RIG, origin: true, ground: 0, radius: 9, travel: { turretYaw: turret } }));
const fire = (name, from, wide, long, droop) => ({ name, origin: true, unit: RIG, size: [30, 10, 30], pose() {}, pieces: { it: { object: () => flames(from, wide, long, droop) } } });
const TODAY = planShip(createRng(2), 'burner'); // as the studio plans it
const YAW = 1.25, turnedAt = (x, z, [px, pz]) => [px + x * Math.cos(YAW) + z * Math.sin(YAW), pz - x * Math.sin(YAW) + z * Math.cos(YAW)];
const A_FIRE = [-0.95, 0.95].map((x) => { const [a, b] = turnedAt(x, -4.15, [0, -0.8]); return [[a, HEAD, b], YAW]; });
const B_FIRE = [0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU + 0.3; const d = 1.9 + 2 * Math.cos(LEAN); return [[-Math.sin(a) * d, 2.6 - 2 * Math.sin(LEAN), -Math.cos(a) * d], a]; });
export const MODELS = [
  { ...small('decoy A', beacon, BLUE, 2.1), base: { act: 1 }, travel: { act: [0, 1] } }, { ...small('decoy B', falseHull, BLUE, 2.1), base: { act: 1 }, travel: { act: [0, 1] } }, asIs('decoy today', 5.4, decoyToday),
  ...rig('burner A', carrier, [-Math.PI, Math.PI]), ...rig('burner B', standing, [-0.35, 0.35]), fire('fire A', A_FIRE, 0.78, 9, 0.3), fire('fire B', B_FIRE, 0.72, 6, Math.tan(LEAN)), { name: 'burner today', show: { kind: 'raider', role: 'burner' }, ground: -TODAY.foot }, { name: 'fire today', origin: true, size: [40, 10, 40], pose() {}, pieces: { it: { object: () => flames(TODAY.sears.map(({ at: p, out }) => [p, Math.atan2(-out[0], -out[2])]), 3.4, 13, 0.12) } } },
  small('pod A', lifeboat, RESCUE, 2.2), small('pod B', capsule, RESCUE, 2.2), asIs('pod today', 4.4, podToday),
  asIs('ship', 5, () => buildShipMesh(planShip(createRng(3), 'wayfarer', null, { primary: { id: 'pulse', level: 5 }, secondaries: [], moduleSlots: 1, modules: [] }), wornPalette(createRng(3), 'compact'))),
];

const LETTERS = ['today', 'A', 'B'], guns = (yaw) => Array.from({ length: 4 }, () => ({ yaw, pitch: 0, kick: 0, load: 0 }));
const row = (title, height, labels, shot, o = {}) => ({ title, height, font: 34, shots: LETTERS.map((l, i) => ({ label: labels[i], ...o, ...shot(l, i) })) });
const DECOYS = ['Today', 'A: a beacon, four vanes', 'B: a false ship of foil'], RIGS = ['Today', 'A: on tracks, turning head', 'B: on feet, ring of fire'], PODS = ['Today', 'A: a lifeboat', 'B: a capsule'];
const pulse = (l, on = 0, bright = 1) => (l === 'today' ? [] : [[1.3, 0x9cc4ff], [3.4, new THREE.Color(ALLY_COLOR).multiplyScalar(0.45 * bright).getHex()]].map(([size, color]) => ({ at: l === 'A' ? [0, 0, -0.8] : [0, 0.6, 1.15], color, size, on })));
const blink = (l, on = 0) => (l === 'today' ? [] : [{ at: [0, 2.25, 0.5], color: 0xffa030, size: 1.1, on }]);
const burner = (l, side) => { const state = { turrets: guns(l === 'A' ? YAW : 0.3) }; return l === 'today' ? ['burner today', 'fire today'].map((model) => ({ model, at: [0, model === 'burner today' ? 0 : TODAY.foot, 0], yaw: 0, state: {} })) : [{ model: `burner ${l} ${side}`, at: [0, 0, 0], yaw: 0, state, stands: true }, { model: `fire ${l}`, at: [0, 0, 0], yaw: 0, state: {}, stands: true }]; };
const at = (way, far, up = 0) => way.map((v, i) => v * far + (i === 1 ? up : 0));
const WAY = [-0.62, 0.42, -0.66];
const burners = (side, name) => row(`The burner, ${name}`, 560, RIGS, (l) => ({ things: burner(l, side), eye: at(WAY, 36, 4), look: [0, 4.6, 0], fov: 40 }), { place: 'desert' });
export const ROUND = { place: 'space', sky: ['blue', 1], wide: 1900, rows: [
  row('The decoy, close', 470, DECOYS, (l) => ({ things: [{ model: `decoy ${l}`, at: [0, 0, 0], yaw: 0, state: { act: 1 } }], lights: pulse(l), eye: at([-0.62, 0.45, -0.64], 6.4), look: [0, 0, 0], fov: 42 })),
  row('The decoy as you fly, just thrown', 360, DECOYS, (l) => ({ things: [{ model: 'ship', at: [-2.4, -0.6, 0], yaw: 0, state: {} }, { model: `decoy ${l}`, at: [4, 2, -11], yaw: 2.3, pitch: 0.6, state: { act: 1 } }], lights: pulse(l, 1, 1.8), eye: [0, 2.6, 11], look: [0, 0.6, -6], fov: 50 })),
  burners('hegemony', 'the Hegemony’s'), burners('compact', 'the Compact’s'),
  row('The burner from the air', 340, RIGS, (l) => ({ things: burner(l, 'hegemony'), eye: [-60, 62, -70], look: [0, 0, 0], fov: 40 }), { place: 'desert' }),
  row('The escape pod, close', 470, PODS, (l) => ({ things: [{ model: `pod ${l}`, at: [0, 0, 0], yaw: 0, state: {} }], lights: blink(l), eye: at([-0.66, 0.42, -0.62], 6.6), look: [0, 0, 0], fov: 42 })),
  row('The escape pod, from behind', 400, PODS, (l) => ({ things: [{ model: `pod ${l}`, at: [0, 0, 0], yaw: 0, state: {} }], lights: blink(l), eye: at([-0.6, 0.42, 0.68], 6.6), look: [0, 0, 0], fov: 42 })),
  row('The escape pod, as you come for it', 360, PODS, (l) => ({ things: [{ model: 'ship', at: [-2.4, -0.6, 0], yaw: 0, state: {} }, { model: `pod ${l}`, at: [5, 2, -14], yaw: 2.4, pitch: 0.3, scale: 1.4, state: {} }], lights: blink(l, 1), eye: [0, 2.6, 11], look: [0, 0.6, -6], fov: 50 })),
] };
