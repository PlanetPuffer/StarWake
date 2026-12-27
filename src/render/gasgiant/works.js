// The gas giant's floating works and the quiet life round them: each a mesh of the ship kit's (gen/shipkit/gasworks.js) in the
// kit's own material, swaying as gen/gasworks.js says; vapour let off by its cells and the gas burning at its stack; and the
// lighters that go from one pad to another's. Nothing here is met by the sim.
//
// To hang a target on one: `objects[i].add(mesh)` at one of gen/gasworks.js SEATS (times nothing: they are in the works' own
// units, UNIT of the world's); what the sim needs is the same pose from `worksAt`, with no view.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { CELL, PAD, RACK, TOPS, UNIT, planWorks, worksAt } from '../../gen/gasworks.js';
import { FLARE, drawLighter, drawWorks } from '../../gen/shipkit/gasworks.js';
import { createKit } from '../../gen/shipkit/kit.js';
import { createMoves, restState } from '../../gen/shipkit/motion.js';
import { WEAR_GLSL } from '../glsl.js';
import { paintsOf, shipMaterial } from '../kitship.js';
import { raiderPaints } from '../raiderlook.js';
import { GUARD, racked } from '../../gen/warships/organguards.js';
import { createFloats } from './floats.js';

const PAINT = { body: 0x7d776e, accent: 0x8a4a40, patch: 0xc2b494, dark: 0x3a3a3c, engine: 0xffb464, glow: 0xffd9a0 }; // iron grey, brick, sand
const LIGHTERS = 3;
const TRIP = { speed: 46, wait: [7, 16], arch: 46, over: 1.1 }; // units a second; seconds at a pad; how high it swings over; how far over the pad it hangs, in the works' units

const shapes = new Map(); // by name, kept: every gas giant's are the same
export function shapeOf(name, draw) {
  if (!shapes.has(name)) {
    const k = createKit();
    draw(k);
    const g = k.finish();
    g.computeBoundingSphere();
    shapes.set(name, g);
  }
  return shapes.get(name);
}

const GAS_VERTEX = /* glsl */ `
attribute vec3 aAt;
attribute vec4 aHow; // its phase, its size in the works' units, its kind (0 vapour, 1 flame, 2 glow), how often it comes
uniform float uTime;
uniform vec2 uDown; // down the wind, in the works' own axes
varying vec2 vUv;
varying float vAge, vKind, vSeed, vNear;
#include <fog_pars_vertex>
void main() {
  float age = fract(uTime * aHow.w + aHow.x), kind = aHow.z, grow = kind < 0.5 ? 0.55 + 2.6 * sqrt(age) : kind < 1.5 ? 1.1 - 0.8 * age : 1.0;
  vec3 at = aAt;
  if (kind < 0.5) at += vec3(uDown.x, 0.0, uDown.y) * age * (1.0 + age) * 4.2 + vec3(0.0, 3.6 * sqrt(age), 0.0);
  else if (kind < 1.5) at += vec3(uDown.x, 0.0, uDown.y) * age * 1.1 + vec3(0.0, 1.5 * age, 0.0);
  vec4 mvPosition = modelViewMatrix * vec4(at, 1.0);
  mvPosition.xy += position.xy * aHow.y * grow * ${UNIT.toFixed(1)} * 2.0;
  gl_Position = projectionMatrix * mvPosition;
  vUv = position.xy * 2.0;
  vNear = smoothstep(14.0, 80.0, -mvPosition.z); // none of it over the whole view as you fly through
  vAge = age; vKind = kind; vSeed = aHow.x * 17.0;
  #include <fog_vertex>
}`;
const GAS_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vAge, vKind, vSeed, vNear;
uniform vec3 uLit, uShade;
uniform float uTime;
#include <fog_pars_fragment>
${WEAR_GLSL}
void main() {
  float r = length(vUv);
  if (r >= 1.0) discard;
  float cover = 0.0, much = 0.0, round = 1.0 - r * r, n = noise3(vec3(vUv * 1.7 + vSeed, uTime * 0.35 + vSeed)) * 0.65 + noise3(vec3(vUv * 4.1 - vSeed, uTime * 0.6)) * 0.35;
  if (vKind < 0.5) {
    float a = smoothstep(0.25, 0.95, round * 0.75 + n * 0.55 - 0.08) * round * (1.0 - vAge) * smoothstep(0.0, 0.08, vAge) * 0.62;
    vec3 c = mix(uShade, uLit, clamp(0.45 + 0.5 * vUv.y + 0.4 * (n - 0.5), 0.0, 1.0));
    gl_FragColor = vec4(c, 1.0); cover = a; much = a;
  } else if (vKind < 1.5) {
    float a = round * round * (0.55 + 0.9 * n) * (1.0 - vAge);
    gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.36), vec3(0.9, 0.3, 0.08), vAge) * 2.6, 1.0); much = a;
  } else { gl_FragColor = vec4(1.0, 0.55, 0.24, 1.0); much = round * round * round * 0.32 * (0.85 + 0.3 * noise3(vec3(uTime * 7.0, vSeed, 0.0))); }
  #ifdef USE_FOG
  float haze = smoothstep(fogNear, fogFar, vFogDepth);
  if (cover > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze); else much *= 1.0 - haze;
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * much, cover) * vNear;
}`;

/** What the gas is made of, in one draw: `fill(add)` puts each quad there is, `add(its place, its phase, its size, its kind, how often it comes)`. */
export function puffs(fill) {
  const at = [], how = [];
  fill((p, ...h) => { at.push(...p); how.push(...h); });
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(Float32Array.from(at), 3));
  g.setAttribute('aHow', new THREE.InstancedBufferAttribute(Float32Array.from(how), 4));
  g.instanceCount = at.length / 3;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 26);
  return g;
}
/** A puff of vapour, off `p`, and a flame of `n` quads standing at `p`, `size` times a works'. */
export const puffAt = (add, p, phase, size, every) => add(p, phase, size, 0, every);
export function flameAt(add, p, n, size) {
  for (let i = 0; i < n; i++) add(p, i / n, (0.42 + 0.2 * ((i * 0.618) % 1)) * size, 1, 1.5);
  add(p, 0.5, 2.6 * size, 2, 0);
}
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

/** The works of the gas giant of `seed`, its cloud's level at `level`, and what floats round them (`afloat`: see floats.js), its guards on their racks (`works`, the world's, each with its `hung`) in `side`'s paint: `{ object, objects, update(time), dispose() }`; the `sea` (cloudsea.js) is told where each stands, for its shade. */
export function createGasWorks(seed, level, { works, afloat, raiders }, { sea, lit, dark, wind }) {
  const object = new THREE.Group(), plan = planWorks(seed), r = createRng(seed).fork('gas works look');
  const moves = createMoves([]);
  moves.set(restState());
  const material = sea.veil(shipMaterial(paintsOf(PAINT), { moves, rim: 0x9a8f84 })), { u } = material.userData;
  u.uFill.value = 0.2;
  u.uLamp.value = 1.6;
  u.uFire.value = 1.6;
  u.uRim.value.multiplyScalar(0.5);
  const gas = new THREE.ShaderMaterial({
    vertexShader: GAS_VERTEX, fragmentShader: GAS_FRAGMENT, transparent: true, depthWrite: false, fog: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uDown: { value: new THREE.Vector2() }, uLit: { value: lit }, uShade: { value: dark } },
  });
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
    const places = works.flatMap((w, i) => RACK.hooks.flatMap((h, hook) => (h.role === role ? [{ w, i, hook, at: new THREE.Matrix4().makeRotationY(Math.PI).setPosition(...h.at).scale(new THREE.Vector3().setScalar(GUARD[role] / UNIT)) }] : [])));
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
