// The gas giant's floating works and the quiet life round them: each a mesh of the ship kit's (gen/shipkit/gasworks.js) in the
// kit's own material, swaying as gen/gasworks.js says; vapour let off by its cells and the gas burning at its stack; and the
// lighters that go from one pad to another's. The works and the floats are the world's too (sim/gasgiant.js, sim/gasfloats.js); the lighters are only seen.
//
// To hang a target on one: `objects[i].add(mesh)` at one of gen/gasworks.js SEATS (times nothing: they are in the works' own
// units, UNIT of the world's); what the sim needs is the same pose from `worksAt`, with no view.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { CELL, PAD, RACK, TOPS, UNIT, planWorks, worksAt } from '../../gen/gasworks.js';
import { FLARE, drawLighter, drawWorks } from '../../gen/shipkit/gasworks.js';
import { shipMaterial } from '../kitship.js';
import { FLOATS } from '../../gen/shipkit/gasfloats.js';
import { raiderPaints } from '../raiderlook.js';
import { GUARD, racked } from '../../gen/warships/organguards.js';
import { createFloats } from './floats.js';
import { worksMaterial } from './material.js';
import { gasMaterial, puffAt, puffs, shapeOf, shapeSteps } from './vapour.js';

const LIGHTERS = 3;
const TRIP = { speed: 46, wait: [7, 16], arch: 46, over: 1.1 }; // units a second; seconds at a pad; how high it swings over; how far over the pad it hangs, in the works' units

/** The gas over one works: vapour from its cells' vents, and the flame and the glow at its stack. All of it by the time alone. */
const gasGeometry = (r) => puffs((add) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    if (r.chance(0.3)) continue; // some hold theirs in
    const n = 7, every = 1 / r.range(9, 15);
    for (let i = 0; i < n; i++) puffAt(add, [x * CELL.at[0], CELL.at[1] + CELL.r + 0.9, z * CELL.at[2]], (i + r.range(-0.25, 0.25) + 1) / n, r.range(0.55, 0.85), every);
  }
  for (let i = 0; i < 9; i++) add(FLARE, i / 9, r.range(0.42, 0.62), 1, 1.5);
  add(FLARE, 0.5, 2.6, 2, 0);
});

const smooth = (t) => t * t * (3 - 2 * t);
/** A lighter's round: pad to pad over the works of `plan`, never the same one twice running: `at(time, out)` its place, its turn and how hard it burns. */
function createRoute(r, plan) {
  const pose = {}, pad = (i, time, out) => {
    worksAt(plan[i], time, pose);
    const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw), [x, , z] = PAD.at;
    return out.set(pose.x + (x * c + z * s) * UNIT, pose.y + (TRIP.over + PAD.at[1]) * UNIT, pose.z + (z * c - x * s) * UNIT);
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), next = (from) => (from + r.int(1, plan.length - 1)) % plan.length;
  let from = r.int(0, plan.length - 1), to = next(from), left = -r.range(0, 30), waits = r.range(...TRIP.wait), side = r.range(-60, 60), yaw = 0, was = null;
  return (time, out) => {
    pad(from, time, a); pad(to, time, b);
    const far = a.distanceTo(b), lasts = far / TRIP.speed;
    if (time - left > lasts + waits) { // on to another
      from = to; to = next(from); left = time; waits = r.range(...TRIP.wait); side = r.range(-60, 60);
      a.copy(b); pad(to, time, b);
    }
    const t = Math.min(1, Math.max(0, (time - left) / lasts)), k = smooth(t), swing = Math.sin(k * Math.PI), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    out.position.lerpVectors(a, b, k);
    out.position.y += TRIP.arch * swing;
    out.position.x += (dz / l) * side * swing;
    out.position.z -= (dx / l) * side * swing;
    const bend = Math.cos(k * Math.PI) * Math.PI * side, want = Math.atan2(-(dx + (dz / l) * bend), -(dz - (dx / l) * bend)); // along its way
    const dt = was === null ? 1e3 : Math.max(0, time - was), turn = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
    if (t > 0) yaw += turn * (1 - Math.exp(-dt * 0.9));
    was = time;
    const push = t > 0 && t < 1 ? 4 * k * (1 - k) : 0;
    out.rotation.set(-0.12 * push * Math.cos(k * Math.PI), yaw, 0.16 * Math.sin(turn) * push);
    return push;
  };
}

/** The shapes of all that hangs and floats over the gas giant of `seed` made ready, in steps (see core/steps.js): createGasWorks makes what is not. */
export function* readyGasWorks(seed, afloat) {
  const plan = planWorks(seed);
  for (const { top } of plan) yield* shapeSteps(top, (k) => drawWorks(k, top));
  if (plan.length > 1) yield* shapeSteps('lighter', drawLighter);
  for (const kind of new Set(afloat.map((o) => o.f.kind))) yield* shapeSteps(kind, FLOATS[kind]);
  for (const role of Object.keys(racked)) yield* shapeSteps(`racked ${role}`, racked[role]);
}

/** The works of the gas giant of `seed`, its cloud's level at `level`, and what floats round them (`afloat`: see floats.js), its guards on their racks (`works`, the world's, each with its `hung`; null over a bare one, which has none) in the paint of the side `raiders`: `{ object, objects, update(time), dispose() }`; the `sea` (cloudsea.js) is told where each stands, for its shade. */
export function createGasWorks(seed, level, { works, afloat, raiders }, { sea, lit, dark, wind }) {
  const object = new THREE.Group(), plan = planWorks(seed), r = createRng(seed).fork('gas works look');
  const { material, moves } = worksMaterial();
  sea.veil(material);
  const gas = gasMaterial(lit, dark);
  const pose = {};
  const objects = plan.map((w) => {
    const g = new THREE.Group(), hull = new THREE.Mesh(shapeOf(w.top, (k) => drawWorks(k, w.top)), material), over = new THREE.Mesh(gasGeometry(r), gas);
    g.scale.setScalar(UNIT);
    g.rotation.order = 'YXZ';
    const c = Math.cos(w.yaw), s = Math.sin(w.yaw), down = new THREE.Vector2(wind.x * c - wind.y * s, wind.x * s + wind.y * c).normalize();
    over.onBeforeRender = () => { gas.uniforms.uDown.value.copy(down); gas.uniformsNeedUpdate = true; };
    over.renderOrder = -1;
    g.add(hull, over);
    object.add(g);
    return g;
  });
  const lighters = plan.length < 2 ? [] : Array.from({ length: LIGHTERS }, () => {
    const g = new THREE.Mesh(shapeOf('lighter', drawLighter), material), route = createRoute(r, plan);
    g.scale.setScalar(UNIT);
    g.rotation.order = 'YXZ';
    object.add(g);
    return { g, route };
  });
  const floats = createFloats(afloat, level, material, gas), away = new THREE.Vector2(wind.x, wind.y).normalize();
  for (const g of floats.object.children) if (g.material === gas) g.onBeforeRender = () => { gas.uniforms.uDown.value.copy(away); gas.uniformsNeedUpdate = true; };
  object.add(floats.object);
  // The guards that hang yet: one draw for the Forks and one for the Anvils, over every works. Those that ride are ships.
  const racks = Object.keys(racked).map((role) => {
    const places = (works ?? []).flatMap((w, i) => RACK.hooks.flatMap((h, hook) => (h.role === role ? [{ w, i, hook, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(...h.at).scale(new THREE.Vector3().setScalar(GUARD[role] / UNIT)) }] : [])));
    const paint = sea.veil(shipMaterial(raiderPaints({ side: raiders }, role).paints, { moves })), mesh = new THREE.InstancedMesh(shapeOf(`racked ${role}`, racked[role]), paint, places.length);
    paint.userData.u.uFill.value = 0.3;
    mesh.name = `racked ${role}`;
    mesh.frustumCulled = false;
    object.add(mesh);
    return { places, mesh, paint };
  });
  const hangs = new THREE.Matrix4();
  return {
    object, objects,
    update(time) {
      gas.uniforms.uTime.value = time;
      floats.update(time);
      for (let i = 0; i < plan.length; i++) {
        worksAt(plan[i], time, pose);
        const g = objects[i];
        g.position.set(pose.x, level + pose.y, pose.z);
        g.rotation.set(pose.pitch, pose.yaw, pose.roll);
        sea.works[i]?.set(pose.x, level + pose.y, pose.z, 125);
      }
      for (const { places, mesh } of racks) {
        let n = 0;
        for (const { w, i, hook, at } of places) if (w.hung[hook]) { objects[i].updateMatrix(); mesh.setMatrixAt(n++, hangs.multiplyMatrices(objects[i].matrix, at)); }
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const { g, route } of lighters) {
        route(time, g);
        g.position.y += level;
      }
    },
    dispose() {
      for (const g of objects) g.children[1].geometry.dispose();
      floats.dispose();
      for (const { mesh, paint } of racks) { mesh.dispose(); paint.dispose(); }
      material.dispose();
      gas.dispose();
    },
  };
}
