// The film of the four new defences at work, and what they throw: the truck drives up, stands, fans its racks and
// fires; the pop-up gun rises, fires and sinks; the rig mends a dead flak gun; the battery lays its wall, with one gap,
// and cools.
import * as THREE from 'three';
import { drawFrame, flyTo, gfx } from '../planet-fights/stage.js';
import { flare, plume, puffs } from '../planet-fights/fx.js';
import { flak as burst, flash, shell, tracer } from '../planet-fights/acts.js';
import { model, today } from '../ground-look/model.js';
import { DEFENCES } from './defences.js';
import { rig } from './rig.js';

export const WORK_SECONDS = 17.8;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v) => Math.min(1, Math.max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const TUBES = [0, 1, 2].flatMap((r) => [[-0.29, 0.58], [0.29, 0.58], [-0.29, 0], [0.29, 0]].map(([x, y]) => [r, x, y]));
export const from = (m, part, x, y, z) => { const o = m.parts[part]; o.updateWorldMatrix(true, false); return { p: V(x, y, z).applyMatrix4(o.matrixWorld), d: V(0, 0, -1).transformDirection(o.matrixWorld) }; };
const steel = new THREE.MeshLambertMaterial({ color: 0x9a9fa6, emissive: 0x2a2d31, flatShading: true }), red = new THREE.MeshLambertMaterial({ color: 0xba4a1c, emissive: 0x331005, flatShading: true });
/** A small rocket at `p` going `d`, its smoke back along `way` (a function of 0 to 1) for as much as it has flown, `t`. */
export function rocket(fx, way, t) {
  const p = way(t), d = way(t + 0.01).sub(way(t - 0.01)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), n = Math.round(10 + 46 * t);
  for (const [geo, mat, off] of [[[0.34, 0.34, 3.0], steel, 0], [[0.02, 0.34, 0.9], red, 1.95], [[0.34, 0.8, 0.8], steel, -1.3]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(...geo, off < -1 ? 4 : 7), mat); b.position.copy(p).addScaledVector(d, off); b.quaternion.copy(q); fx.add(b); }
  for (let i = 0; i < n; i++) { const k = 1 - i / n, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.5 * (1 - k * 0.65), color: 0xb9b2a6, rotation: i * 1.9 })); m.position.copy(way((t * i) / n)); m.scale.setScalar(1.8 + k * 3); fx.add(m); }
  fx.add(flare(p.clone().addScaledVector(d, -1.9), 6, 0xffa050, 0.9), tracer(p.clone().addScaledVector(d, -5.5), p.clone().addScaledVector(d, -1.7), 0.3, 0xffa050, 1));
}
/** The truck's twelve rockets, the first `age` seconds out of its tube, spread as its racks are. */
function rockets(fx, m, age, far = 150) {
  TUBES.forEach(([r, x, y], i) => {
    const u = age - i * 0.075; if (u <= 0) return;
    const o = from(m, `rack${r}`, x, y, -4.6), t = Math.min(1, u / 1.7), a = o.p, b = a.clone().addScaledVector(o.d, far * 0.6), c = a.clone().addScaledVector(o.d, far * 1.25).add(V(0, -far * 0.12, 0));
    if (t < 1) rocket(fx, (v) => a.clone().multiplyScalar((1 - v) ** 2).addScaledVector(b, 2 * v * (1 - v)).addScaledVector(c, v * v), 0.02 + 0.98 * t ** 1.4);
    if (u < 0.14) fx.add(flare(a, 11, 0xff9040, 0.7));
  });
}
/** The wall: ten bursts in six files across the way, two high, one file left clear; `age` from the shots leaving. */
const FILES = 6, GAP = 3, STEP = 24;
const wallAt = (mid, i, j) => mid.clone().add(V((i - (FILES - 1) / 2) * STEP + (i < GAP ? -8 : 8), (j - 0.5) * 27 + 4 * Math.sin(i * 2.3 + j), 9 * Math.sin(i * 1.7 + j * 2)));
export function wall(fx, m, mid, age, fly = 0.42) {
  let n = 0;
  for (let i = 0; i < FILES; i++) for (let j = 0; j < 2; j++) {
    if (i === GAP) continue;
    const k = n++, o = from(m, `pair${Math.floor(k / 2)}`, 0, k % 2 ? 0.62 : -0.62, -8.4), to = wallAt(mid, i, j), u = age / fly - 0.03 * ((k * 7) % 5);
    if (age < 0.16) fx.add(flash(o, 4));
    if (u < 1) { if (u > 0) { const p = o.p.clone().lerp(to, u); fx.add(tracer(p.clone().addScaledVector(to.clone().sub(o.p).normalize(), -14), p, 0.4, 0xff8a40)); } continue; }
    const a = (u - 1) * fly;
    if (a < 0.5) { fx.add(burst(to, 42, k * 1.7, a / 0.5)); }
    // Then its smoke hangs, thinning: it dims what is behind it and does no harm.
    const hang = clamp(a / 0.35) * (1 - clamp((a - 1.6) / 2.6));
    for (let q = 0; q < 6; q++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.5 * hang, color: q % 2 ? 0x2b2826 : 0x47413c, rotation: q * 1.7 + k })); s.position.copy(to).add(V(8 * Math.sin(q * 2.4 + k), 7 * Math.cos(q * 1.9 + k), 4 * Math.sin(q * 3 + k))); s.scale.setScalar(21 + 8 * clamp(a / 2)); fx.add(s); }
  }
}
/** Steam off hot barrels. */
function steam(fx, m, t, k) {
  for (let i = 0; i < 5; i++) for (const z of [-3.5, -7.8]) for (let q = 0; q < 4; q++) {
    const u = (t * 0.55 + q / 4 + i * 0.13) % 1, o = from(m, `pair${i}`, 0, 0.5, z), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.4 * k * (1 - u) * clamp(u * 6), color: 0xd8d2c8, rotation: i + q * 2 + u }));
    s.position.copy(o.p).add(V(5 * u + Math.sin(i * 3 + q), 11 * u, 1.5 * Math.sin(q * 2 + i))); s.scale.setScalar(2.2 + 6 * u); fx.add(s);
  }
}
/** A torch at work: a hard blue-white point and sparks that fall from it. */
export function sparks(fx, p, t, k = 1) {
  fx.add(flare(p, k * (7 + 3 * Math.sin(t * 60)), 0xbfe0ff, 1.2), flare(p, 2.4 * k, 0xffffff, 1.6));
  for (let i = 0; i < 16; i++) { const u = (t * 2.2 + i * 0.137) % 1, a = i * 2.4, v = V(Math.cos(a) * 5, 3 + 3 * ((i * 0.61) % 1), Math.sin(a) * 5), q = p.clone().addScaledVector(v, u).add(V(0, -9 * u * u, 0)); fx.add(tracer(q, q.clone().addScaledVector(v.clone().add(V(0, -18 * u, 0)), 0.07), 0.07, 0xffb060, 1 - u)); }
}
/** The same for a still picture (stage.js's `stand`). */
export const acts = {
  rockets: (fx, m) => rockets(fx, m, 1.1),
  shot: (fx, m) => { const o = from(m, 'tube', 0, 0, -5.6); fx.add(flash(o, 12), shell(o.p.clone().addScaledVector(o.d, 46), o.d, { size: 0.55, trail: 40 })); },
  weld: (fx, m) => sparks(fx, from(m, 'hand', 0, 0, -1.7).p, 0.3),
  wall: (fx, m, p) => wall(fx, m, p([0, 74, -128]), 0.78),
  cool: (fx, m) => steam(fx, m, 1.3, 1),
};

// ---------- the film ----------

const SPOT = [-980, 280], CUTS = [4.8, 8.6, 11.6, 15.6], SEAT = 13.3, P = { truck: [-20, 0], pop: [40, -6], rig: [-6, -58], gun: [-4, -74.5], battery: [58, -96] };
let S = null;
function open(bare) {
  const s = bare({ biome: 'desert', seed: 9 }, true), fx = new THREE.Group(), at = (x, y, z) => V(SPOT[0] + x, s.terrain.surfaceAt(SPOT[0] + x, SPOT[1] + z) + y, SPOT[1] + z), m = {};
  for (const [k, id] of [['truck', 'rockettruck'], ['pop', 'popup'], ['rig', 'rig'], ['battery', 'flakbattery']]) { m[k] = rig(DEFENCES[id], 'hegemony', 2); s.extra.add(m[k].group); m[k].group.position.copy(at(P[k][0], 0, P[k][1])); }
  m.gun = model('flak', 'hegemony', today('flak').s); m.gun.group.position.copy(at(P.gun[0], 0, P.gun[1])); s.extra.add(m.gun.group);
  const smoke = plume(at(P.gun[0], 5, P.gun[1]), { high: 46, wide: 6, wind: [0.35, 0.1], n: 20 });
  s.extra.add(fx, smoke);
  return { s, fx, at, m, smoke };
}
const WALL = [P.battery[0] + 6, 74, P.battery[1] - 128];
/** Where your ship is: across the truck, over the pop-up gun, then through the gap in the wall. */
function ship(t) {
  const { at } = S, [a, b, c] = CUTS;
  if (t < a) return at(-20, 0, 0).add(V(-75 + 26 * t, 60, -150));
  if (t < b) { const u = t - a; return at(...[P.pop[0], 0, P.pop[1]]).add(V(-38 + 6 * u, 40 - 2 * u, -130 + 46 * u)); }
  if (t < c) return at(0, 200, -400);
  const u = t - c - 0.9, gap = V((GAP - 2.5) * STEP, 0, 0), w = at(WALL[0], WALL[1], WALL[2]).add(gap); // through it 2.75 s in
  return w.add(V(-46 * (1 - ease((u - 1.1) / 1.25)), 5 * Math.sin(u), 70 * (u - 2.45)));
}
export function work(t, dt, bare) {
  if (!S || t === 0) S = open(bare);
  const { s, fx, at, m, smoke } = S, p = ship(t), q = ship(t + 0.05), [a, b, c, d] = CUTS, aim = flyTo(s, p, q.clone().add(V().subVectors(q, p).multiplyScalar(20)), { roll: t < a ? -0.2 : t > c ? 0.5 * Math.sin((t - c) * 1.6) : 0.3 });
  fx.traverse((o) => { if (o.material && o.material !== steel && o.material !== red) o.material.dispose(); }); fx.clear();
  { // the truck: drives, stands, fans, fires, packs up again
    const go = 17 * ease(t / 1.5), x = P.truck[0] - 14 + go, set = clamp((t - 1.35) / 1.1), lit = clamp((t - 2.2) / 0.9), fired = t - 3.15;
    m.truck.group.position.copy(at(x, 0, P.truck[1])); m.truck.group.rotation.y = -Math.PI / 2;
    m.truck.set({ drive: go / 2, set, yaw: 1.72, pitch: 0.72, charge: fired < 0 ? lit : Math.max(0, 1 - fired / 0.9), kick: fired > 0 && fired < 1 ? 0.5 + 0.5 * Math.sin(fired * 80) : 0 });
    if (t < a && fired > 0) rockets(fx, m.truck, fired);
  }
  { // the pop-up gun
    const u = t - a, hinge = m.pop.group.position.clone().add(V(0, 8.3, 0)), v = p.clone().sub(hinge), fired = u - 2.35, up = u < 2.75 ? clamp((u - 0.15) / 1.35) : 1 - clamp((u - 2.8) / 0.95);
    m.pop.set({ up, yaw: Math.atan2(-v.x, -v.z), pitch: clamp(Math.atan2(v.y, Math.hypot(v.x, v.z)) / 1.3) * 1.3, charge: fired < 0 ? ease((u - 1.35) / 1.0) : Math.max(0, 1 - fired / 0.2), kick: fired > 0 ? Math.max(0, 1 - fired / 0.4) : 0 });
    if (fired > 0 && t < b) { const o = from(m.pop, 'tube', 0, 0, -5.6); if (fired < 0.14) fx.add(flash(o, 26)); if (fired < 1.0) fx.add(shell((S.shot ??= { p: o.p.clone(), d: o.d.clone() }).p.clone().addScaledVector(S.shot.d, 230 * fired), S.shot.d, { size: 0.55, trail: Math.min(60, 230 * fired) })); }
  }
  { // the rig, and the gun it brings back
    const u = t - b, go = 13 * ease(u / 0.9), weld = u > 1.35 && u < 2.35 ? 1 : 0, alive = ease((u - 2.3) / 0.6);
    m.rig.group.position.copy(at(P.rig[0] + 3.4, 0, P.rig[1] + 18.6 - go)); m.rig.group.rotation.y = 0;
    m.rig.set({ drive: go / 2, reach: clamp((u - 0.5) / 0.85) - 0.5 * clamp((u - 2.4) / 0.6), weld, time: t });
    m.gun.set({ yaw: 0.5 - 0.5 * alive, pitch: 0.02 + 0.75 * alive, glow: alive });
    smoke.visible = t < c; smoke.userData.at((t * 0.5) % 1, 1 - alive);
    if (weld) sparks(fx, from(m.rig, 'hand', 0, 0, -1.7).p, t);
  }
  { // the battery: lays, lights its barrels in turn, all go, then it cools
    const u = t - c, mid = at(...WALL), o = m.battery.group.position.clone().add(V(0, 10, 0)), v = mid.clone().sub(o), up = Math.atan2(v.y, Math.hypot(v.x, v.z)), yaw = Math.atan2(-v.x, -v.z), fired = u - 1.55, cool = fired < 0 ? 0 : 1 - fired / 6.5, tip = ease((fired - 0.8) / 0.9);
    m.battery.set({ yaw: yaw * ease((u + 0.3) / 0.9), pitch: 0.12 + (up - 0.12) * ease((u + 0.3) / 0.9) + (1.38 - up) * tip, lit: fired < 0 ? clamp((u - 0.35) / 1.05) : 0, kick: fired > 0 ? Math.max(0, 1 - fired / 0.5) : 0, cool: fired < 0.8 ? cool * (fired > 0 ? 0.98 : 0) : cool, time: t });
    if (t > c && fired > 0) { wall(fx, m.battery, mid, fired); if (fired > 0.9) steam(fx, m.battery, t, clamp((fired - 0.9) / 0.8)); }
  }
  const u = t < a ? t : t < b ? t - a : t < c ? t - b : t < d ? t - c : t - d, B = P.battery;
  const camera = t < a ? { eye: at(-8 - 1.2 * u, 12, 22 + 0.6 * u), aim: at(-18, 6 + 9 * ease((t - 2.6) / 1.2), -10), fov: 60 }
    : t < b ? { eye: at(P.pop[0] + 19 - 1.5 * u, 8, P.pop[1] + 22), aim: at(P.pop[0] - 4, 8 + 3 * ease(u - 0.8), P.pop[1] - 8), fov: 62 }
      : t < c ? { eye: at(P.rig[0] + 31 - 2 * u, 11, P.rig[1] - 12), aim: at(P.rig[0] - 1, 7.5, P.rig[1] - 5), fov: 56 }
        : t < SEAT ? { eye: at(B[0] - 25, 9, B[1] - 34), aim: at(B[0] + 1, 12, B[1] - 3), fov: 52 }
          : t < d ? { eye: p.clone().add(V(0, 9, -30)), aim: p.clone().add(V(4, -7, 90)), fov: 66 }
          : { eye: at(B[0] + 27 - 3 * u, 17, B[1] + 34), aim: at(B[0] - 1, 11, B[1]), fov: 52 };
  drawFrame(s, aim, { dt, camera });
  gfx.render();
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
