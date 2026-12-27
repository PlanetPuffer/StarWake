// The page side of draw.mjs for the second round of units (`units-2`): its scenes, beside those of page.js.
import * as THREE from 'three';
import { LEVEL } from '../../../src/gen/baseplan.js';
import { burn as sooted, skinMaterial } from '../../../src/render/base/skin.js';
import { LIFT, bayAt, buildGarage } from './garage.js';
import { PI, SCENES, extras, guns, noises, place, puff, put } from './page.js';

/** `name` by itself, so that `r` units fill half the height, seen from `up` (radians over the ground) with its nose turned `way` from you. */
const view = (name, r, { up = 0.41, way = 0.68, state = { act: 1, shields: 1, charge: 0 } } = {}) => ({ field: [560, 330], draw() {
  put(name, 330, 0, { way: PI - way, state: { ...guns(), ...state } });
  const far = r * 3.6;
  return { eye: [330 - far * Math.cos(up), 0, far * Math.sin(up)], look: [330, 0, r * 0.24], fov: 24, clear: true, over: true };
} });
const WAYS = { seat: {}, over: { up: 1.35, way: 0.5 }, side: { up: 0.12, way: PI / 2 } };
for (const id of 'ABC') for (const what of ['light', 'heavy', 'cannon', 'rack', 'quick', 'wall']) for (const [from, how] of Object.entries(WAYS)) SCENES[`pale ${id} ${what}, ${from}`] = view(`pale ${id} ${what}`, 17, how);
for (const [name, r] of [['compact tank', 17], ['compact stalker', 24], ['compact lander', 40]]) SCENES[`ref ${name}`] = view(name === 'compact lander' ? 'lander compact' : `attacker ${name}`, r);
SCENES['pale crawler'] = view('pale crawler', 46, { state: { act: 1, turretPitch: 0.45, turretYaw: 0 } });
SCENES['pale crawler, over'] = view('pale crawler', 46, WAYS.over);

// ---------- the Garage, by the west gate ----------
const LOT = [-254, -58], LOOKS = (70 * Math.PI) / 180, ORIGIN = [322, -34]; // (a scene at Cairn counts from there)
/** A point of the Garage's own frame, as the scene's own (u, v), and how high over the ground. */
const inside = ([x, y, z]) => { const c = Math.cos(LOOKS), s = Math.sin(LOOKS); return [LOT[0] + x * c + z * s - ORIGIN[0], LOT[1] - x * s + z * c - ORIGIN[1], y]; };
/** What grows where it stands is gone (the build's plan keeps the lot bare). */
function clear() {
  starwake.gfx.scene.traverse((o) => { const { only, cleared } = o.userData; if (!only || cleared) return; const off = ({ x, z }) => Math.hypot(x - LOT[0] - 18, z - LOT[1] - 6) > 74; o.userData.cleared = true; o.userData.only = (keep) => only((t) => off(t) && keep(t)); o.userData.only(() => true); });
}
let skin = null;
function garage(lv, { bays, out, lift, eye, look, fov = 40 }) {
  return { cairn: true, draw() {
    skin ??= skinMaterial(noises());
    const g = buildGarage(lv); sooted(g, [[0, -999, 0, 1]]);
    clear();
    const m = new THREE.Mesh(g, skin), [u, v] = inside([0, 0, 0]); m.position.copy(place(u, v)); m.rotation.y = LOOKS; m.castShadow = m.receiveShadow = true; extras.add(m);
    // A nose along the frame's +z; `turn` from there.
    const stand = (name, at, turn = 0, state) => { const [a, b, up] = inside(at), way = Math.atan2(Math.cos(LOOKS + turn), Math.sin(LOOKS + turn)); put(name, a, b, { way, up, state: { act: 0, ...guns(), ...state } }); };
    for (const [name, i, f, state] of bays) stand(name, bayAt(lv, i, f), 0, state);
    for (const [name, x, z, turn, state] of out) stand(name, [x, 0.4, z], turn, state);
    if (lift) { const [x, y, z] = LIFT.at(lv); stand(lift, [x, y + LIFT.up, z], 0.5, { turretYaw: 0.5 }); for (const e of [-1, 1]) { const [a, b, up] = inside([x + e * 5, y + LIFT.up + 4.4, z + 3]), p = place(a, b, up); puff(p, 3.4, [3.4, 3, 2.4], 1, true); puff(p, 12, [0.8, 0.6, 0.4], 0.5, true); for (let i = 0; i < 16; i++) puff(p.clone().add(new THREE.Vector3((Math.sin(i * 7.1)) * 3, -i * 0.32, Math.cos(i * 5.3) * 3)), 0.7, [3, 2, 0.8], 1, true); } }
    const at = (p) => { const [a, b, up] = inside(p); return [a, b, up]; };
    return { eye: at(eye), look: at(look), fov, clear: true, over: true, near: [[LOT[0] - 420, LOT[1] + 10], 110] };
  } };
}
SCENES['garage 1'] = garage(1, { bays: [['pale A cannon', 1, 0]], out: [['pale A rack', -10, 32, -0.8]], lift: null, eye: [-38, 28, 78], look: [5, 7, 8] });
SCENES['garage 3'] = garage(3, { bays: [['pale A cannon', 0, 1], ['pale A rack', 2, 1], ['pale A quick', 2, 0]], out: [['pale A wall', -6, 32, -1.0], ['pale A cannon', -55, 38, -1.35]], lift: 'pale A rack', eye: [-36, 44, 104], look: [-1, 10, 10] });
