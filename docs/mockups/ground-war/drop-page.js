// The page side of draw.mjs for the walker let down at Cairn (`walker-drop`): its scenes, beside those of page.js and units-page.js.
import * as THREE from 'three';
import { createGait, placeGait, stepGait } from '../../../src/gen/walkergait.js';
import { createWalker } from '../../../src/render/walker.js';
import { LIFTERS } from './lifter.js';
import { BLUE, ORANGE, PI, SCENES, SMOKE, bank, burst, burstOf, column, dust, extras, facing, fire, flash, guns, place, puff, put, sheet, spout, trail, wingOf } from './page.js';
import './units-page.js';

const flat = () => 0, V = (x, y, z) => new THREE.Vector3(x, y, z);
const stood = new Map(); // a walker is built once and stood again in each picture
/** Walker `id` with its middle `up` over (u, v): its legs `fold` 1 folded under it as it hangs, 0 as they stand with their feet `up` below its middle; `tip` how far its nose is down. */
function walker(id, u, v, up, { way = 0, turn = 0, fold = 0, tip = 0 } = {}) {
  const w = stood.get(id) ?? stood.set(id, createWalker(id)).get(id), g = createGait(w.plan), L = w.plan.legs, [yaw] = facing(way), base = place(u, v, up);
  placeGait(g, flat, 0, 0); stepGait(g, 0, flat);
  g.pos[1] = 0; g.pitch = -tip;
  const c = Math.cos(tip), s = Math.sin(-tip), turned = ([x, y, z]) => [x, y * c - z * s, y * s + z * c];
  g.legs.forEach((leg, i) => {
    const hip = turned(L.hips[i]), [fx, fz] = L.feet[i], far = Math.hypot(fx, fz), slim = id === 'gantry', o = slim ? [Math.sign(fx), 0] : [fx / far, fz / far], a = 0.4, d = a - L.tight;
    // Folded: the thigh up and out, the shin back down under it as far as the knee goes.
    const knee = [hip[0] + o[0] * L.thigh * Math.cos(a), hip[1] + L.thigh * Math.sin(a), hip[2] + o[1] * L.thigh * Math.cos(a)], ankle = [knee[0] + o[0] * L.shin * Math.cos(d), knee[1] + L.shin * Math.sin(d), knee[2] + o[1] * L.shin * Math.cos(d)];
    // Standing: the foot on the ground at its place, the knee up and out from the straight line, by exact lengths.
    const foot = [fx, -up + L.sole, fz], at = ankle.map((p, k) => foot[k] + (p - foot[k]) * fold), line = at.map((p, k) => p - hip[k]), l = Math.hypot(...line), b = Math.max(L.shin, l / 0.985 - L.thigh), t = (L.thigh ** 2 - b * b + l * l) / (2 * l), r = Math.sqrt(Math.max(0, L.thigh ** 2 - t * t));
    const n = line.map((p) => p / l), out = V(o[0], 0.9, o[1]).addScaledVector(V(...n), -(o[0] * n[0] + 0.9 * n[1] + o[1] * n[2])).normalize();
    leg.hip = hip; leg.ankle = at; leg.knee = fold === 1 ? knee : [0, 1, 2].map((k) => hip[k] + n[k] * t + out.getComponent(k) * r); leg.strut = b - L.shin; leg.sole = [0, 1, 0];
  });
  w.follow(g); w.near(true); for (const f of w.body.design.fittings) w.body.fittings[f.name].heat = 0.4; w.body.pose();
  w.object.position.copy(base); w.object.rotation.set(0, yaw + turn, 0); w.object.updateMatrixWorld(true); w.object.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  extras.add(w.object);
  return (p) => w.object.localToWorld(V(...turned(p)));
}
const bars = new THREE.CylinderGeometry(1, 1, 1, 6);
function bar(a, b, r, colour) { const m = new THREE.Mesh(bars, new THREE.MeshBasicMaterial({ color: new THREE.Color(...colour), fog: true })); m.position.copy(a).lerp(b, 0.5); m.scale.set(r, a.distanceTo(b), r); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); extras.add(m); }
const ROPE = { hegemony: [0.045, 0.045, 0.05], compact: [0.7, 1.7, 3.4] };
/**
 * `side`'s lifter with its belly `up` over (u, v). `low` how far under it its walker's middle hangs (left out: drawn up); `fold`, `tip` as `walker`; `free` its cables let go,
 * their ends loose; `none`: it carries nothing.
 */
function lifter(side, u, v, up, { way = 0, roll = 0, pitch = 0, low, fold = 1, tip = 0, free = false, none = false } = {}) {
  const { walker: id, cables, hung, turn, holds } = LIFTERS[side], [yaw] = facing(way), at = place(u, v, up), down = low ?? -hung, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), on = (p) => V(...p).applyQuaternion(q).add(at);
  put(`lifter ${side}`, u, v, { up, way, state: { act: low === undefined ? 0 : 1, spin: 0.4 } }); lift.push([u, v, roll, pitch]);
  if (none) return on;
  const spot = free ? null : walker(id, u, v, up - down, { way, turn, fold, tip });
  if (low === undefined && side === 'hegemony') return on;
  for (const s of [1, -1]) cables.forEach((c, i) => {
    const a = on([s * c[0], c[1], c[2]]);
    if (free) { const b = on([s * (c[0] + 5 + i * 3), c[1] - free - i * 9, c[2] + 14 + i * 4]), m = a.clone().lerp(b, 0.5).add(V(0, -7, 0)); bar(a, m, 0.8, ROPE[side]); bar(m, b, 0.8, ROPE[side]); return; }
    const [x, y, z] = holds[i], h = turn ? [z, y, -s * x] : [s * x, y, z]; bar(a, spot(h), 0.8, ROPE[side]);
  });
  return on;
}
const lift = [];
/** The push of its engines: light under each, haze, and dust thrown out from under it over the ground. */
function push(side, on, up, { ground = true, u, v } = {}) {
  const spots = side === 'hegemony' ? [-84, 82].flatMap((z) => [-15, 13].flatMap((q) => [88, -88].map((x) => [x, 14, z + q]))) : [-92, 0, 92].flatMap((z) => [134, -134].map((x) => [x, 4, z])), c = side === 'hegemony' ? [2.6, 1.05, 0.3] : [0.35, 0.9, 2.2];
  for (const [x, y, z] of spots) for (let k = 0; k < 7; k++) puff(on([x, y - 4 - k * 6, z]), (side === 'hegemony' ? 20 : 34) * (1 - k * 0.07), c, 0.3 * (1 - k / 8), true);
  if (!ground) return;
  for (let i = 0; i < 90; i++) { const a = (i * 2.4) % 6.283, d = 40 + ((i * 53) % 150); puff(place(u + Math.cos(a) * d, v + Math.sin(a) * d, 5 + ((i * 17) % 20)), 34 + ((i * 29) % 40), [0.6, 0.55, 0.47], 0.26); }
}

SCENES.lifters = { field: [900, 700], draw() {
  lifter('hegemony', 420, -190, 150, { way: PI - 0.75 }); lifter('compact', 440, 190, 150, { way: PI - 0.75 });
  put('lander hegemony', 300, -40, { up: 96, way: PI - 0.75, state: { act: 0 } }); put('lander compact', 300, 70, { up: 96, way: PI - 0.75, state: { act: 0 } });
  return { eye: [-60, 0, 190], look: [420, 0, 120], fov: 50, clear: true, over: true };
} };
for (const side of ['hegemony', 'compact']) SCENES[`lifter ${side}`] = { field: [900, 700], draw() { lifter(side, 420, 0, 170, { way: PI - 0.7 }); return { eye: [40, 0, 170], look: [420, 0, 145], fov: 44, clear: true, over: true }; } };
for (const side of ['hegemony', 'compact']) SCENES[`top ${side}`] = { field: [900, 700], draw() { lifter(side, 420, 0, 60, { way: PI / 2 + 0.4, low: 60, fold: 0.5 }); return { eye: [150, 60, 330], look: [420, 0, 60], fov: 44, clear: true, over: true }; } };
