// The page side of draw.mjs for the second round of units (`units-2`): its scenes, beside those of page.js.
import * as THREE from 'three';
import { LEVEL } from '../../../src/gen/baseplan.js';
import { burn as sooted, skinMaterial } from '../../../src/render/base/skin.js';
import { LIFT, bayAt, buildGarage } from './garage.js';
import { BLUE, ORANGE, PI, SCENES, SMOKE, bank, burst, burstOf, column, crater, dig, dust, extras, fire, flash, guns, noises, place, puff, put, rounds, sheet, spout, trail, trap, trench, wingOf, wire } from './page.js';

/** `name` by itself, so that `r` units fill half the height, seen from `up` (radians over the ground) with its nose turned `way` from you. */
const view = (name, r, { up = 0.41, way = 0.68, lift = 0.24, state = { act: 1, shields: 1, charge: 0 } } = {}) => ({ field: [560, 330], draw() {
  put(name, 330, 0, { way: PI - way, state: { ...guns(), ...state } });
  const far = r * 3.6;
  return { eye: [330 - far * Math.cos(up), 0, far * Math.sin(up)], look: [330, 0, r * lift], fov: 24, clear: true, over: true };
} });
const WAYS = { seat: {}, over: { up: 1.35, way: 0.5 }, side: { up: 0.12, way: PI / 2 } };
for (const id of 'ABC') for (const what of ['light', 'heavy', 'cannon', 'rack', 'quick', 'wall']) for (const [from, how] of Object.entries(WAYS)) SCENES[`pale ${id} ${what}, ${from}`] = view(`pale ${id} ${what}`, 17, how);
for (const [name, r] of [['compact tank', 17], ['compact stalker', 24], ['compact lander', 40]]) SCENES[`ref ${name}`] = view(name === 'compact lander' ? 'lander compact' : `attacker ${name}`, r);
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
    if (lift) { const [x, y, z] = LIFT.at(lv); stand(lift, [x, y + LIFT.up, z], 0.5, { turretYaw: 0.5 }); for (const e of [-1, 1]) { const [a, b, up] = inside([x + e * 5, y + LIFT.up + 4.4, z + 3]), p = place(a, b, up); puff(p, 1.8, [3.2, 2.8, 2.2], 1, true); puff(p, 6, [0.6, 0.42, 0.26], 0.4, true); for (let i = 0; i < 16; i++) puff(p.clone().add(new THREE.Vector3((Math.sin(i * 7.1)) * 3, -i * 0.32, Math.cos(i * 5.3) * 3)), 0.7, [3, 2, 0.8], 1, true); } }
    const at = (p) => { const [a, b, up] = inside(p); return [a, b, up]; };
    return { eye: at(eye), look: at(look), fov, clear: true, over: true, near: [[LOT[0] - 420, LOT[1] + 10], 110] };
  } };
}
SCENES['garage 1'] = garage(1, { bays: [['pale A cannon', 1, 0]], out: [['pale A rack', -10, 32, -0.8]], lift: null, eye: [-38, 28, 78], look: [5, 7, 8] });
SCENES['garage 3'] = garage(3, { bays: [['pale A cannon', 0, 1], ['pale A rack', 1, 1], ['pale A quick', 1, 0]], out: [['pale A wall', -4, 28, -0.7], ['pale A cannon', -20, 50, -1.25]], lift: 'pale A rack', eye: [-24, 52, 126], look: [5, 7, 20] });

// ---------- a wave coming ----------
/** The second wave: the first one's wrecks before you, the new one rolling up behind its wall of light, its dropships setting the rest down behind it, out of the worst fire. */
SCENES.wave = { field: [900, 480], draw() {
  const r = ((s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; })(23), on = (u, v, up = 5) => place(u, v, up);
  for (let i = 0; i < 60; i++) crater(150 + (r() + r()) * 130, (r() - 0.5) * 460, 5 + r() ** 2 * 15);
  trench(150, -210, -30, 1); trench(164, 40, 220, 1); dig(300, 620);
  for (const [u, v, n] of [[196, -120, 7], [204, 60, 7], [190, 170, 6]]) for (let i = 0; i < n; i++) trap(u + (r() - 0.5) * 40, v + (r() - 0.5) * 80, 5 + r() * 3);
  wire(178, -200, -90); wire(182, 30, 150);
  // Yours, iron, dug in and firing.
  const mine = (kind, u, v, a, aim, hit, state) => { put(`attacker hegemony ${kind}`, u, v, { way: a, tilts: true, state: { ...guns(aim), ...state } }); if (hit) { const m = on(u + 12, v, 6); flash(m, ORANGE.map((x) => x * 0.6), 8); burstOf(m, on(...hit), ORANGE, 3, 0.7, [0.12, 0.3 + r() * 0.5], 10); } };
  mine('tank', 226, -34, 0.25, 0.2, [318, -78, 6]); mine('tank', 218, 8, -0.2, 0.1, [306, 14, 8]); mine('tank', 232, 48, 0.15, -0.25, [310, 88, 6]); mine('flaktank', 204, -58, 0, 0.3, null, { turretPitch: 0.8 }); mine('siegegun', 196, 66, 0, 0, null, { act: 1 });
  // What is left of the wave before.
  for (const [u, v, a, roll] of [[262, -16, 2.6, 0.2], [274, 74, 3.9, -0.2], [250, -92, 3.4, 0]]) put('burnt pale', u, v, { way: a, tilts: true, up: roll ? 0.4 : 0 });
  for (const [u, v, s] of [[262, -16, 7], [274, 74, 9], [250, -92, 7]]) { fire(u, v, s); column(u, v, 70 + r() * 60, 15, SMOKE, 0.5); }
  // The new wave, not in rows.
  const come = (what, u, v, a, aim, hit, state) => { put(`pale A ${what}`, u, v, { way: PI + a, tilts: true, state: { ...guns(aim), ...state } }); dust(u + 8, v, -1, 70, 11); if (hit) { const m = on(u - 13, v, 5); flash(m, BLUE.map((x) => x * 0.6), 8); burstOf(m, on(...hit), BLUE, 3, 0.7, [0.1 + r() * 0.3, 0.5 + r() * 0.4], 10); } };
  come('wall', 318, -8, 0.04, 0, null, { act: 1 }); sheet(318, -8, -1, [0.35, 0.85, 1.9], 58, 26); for (const v of [-20, 6]) flash(on(300, v, 12), ORANGE, 8);
  come('cannon', 350, -34, 0.08, 0, null); come('cannon', 356, 12, -0.12, 0, null); come('cannon', 322, -78, 0.2, 0.05, [222, -40, 6]); come('cannon', 330, 62, -0.15, 0, [222, 40, 6]); come('cannon', 362, 102, -0.3, 0.1, [228, 60, 6]); come('quick', 388, 44, 0.1, 0.4, null, { turretPitch: 0.7 }); come('rack', 398, -66, 0.05, 0, null, { act: 1 }); come('cannon', 420, 0, 0.1, 0, null); come('cannon', 388, 84, -0.2, 0, [230, 44, 6]); come('quick', 372, -92, 0.15, 0.2, null, { turretPitch: 0.6 }); come('cannon', 372, -128, 0.25, 0, [208, -70, 6]);
  for (let i = 0; i < 5; i++) { const a = on(392, -66 + i, 14), b = on(190 + r() * 60, -80 + r() * 150, 4), t = [0.2, 0.31, 0.36, 0.58, 0.8][i], at = (q) => { const p = a.clone().lerp(b, q); p.y += 260 * q * (1 - q); return p; }; for (let k = 0; k < 14; k++) puff(at((t * k) / 14), 3 + (1 - k / 14) * 5, [0.72, 0.7, 0.68], 0.4); puff(at(t), 4, [0.6, 1.4, 3], 1, true); }
  bank(440, 0, 330, 20, [0.52, 0.4, 0.28], 0.16); bank(480, -130, 200, 24, [0.52, 0.4, 0.28], 0.14);
  // Behind it: one down with its load driving off, one settling on its jets, one on its glide; two of their fliers with them.
  put('lander compact', 450, -66, { up: 20, scale: 4, way: PI + 0.2, state: { act: 1 } }); come('cannon', 408, -76, 0.2, 0, null); come('quick', 402, -48, 0.1, 0, null);
  put('lander compact', 470, 74, { up: 30, scale: 4, way: PI - 0.15, state: { act: 0.6 } }); for (const [a, b] of [[-14, -14], [-14, 14], [14, -14], [14, 14]]) { trail(on(470 + a * 2, 74 + b * 2.4, 22), on(470 + a * 2, 74 + b * 2.4, 3), 10, [0.5, 1.1, 2.2], 0.5, 0, 9); }
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 20 + r() * 46; puff(on(456 + Math.cos(a) * d * 1.3, 74 + Math.sin(a) * d, 5 + r() * 9), 20 + r() * 22, [0.56, 0.43, 0.3], 0.34); }
  put('lander compact', 640, -6, { up: 92, scale: 4, way: PI + 0.1, state: { act: 0, burn: 14 } }); wingOf('dart compact', 620, -90, 120, { way: PI + 0.1 }); wingOf('dart compact', 640, 60, 132, { way: PI - 0.1, roll: 0.3 });
  wingOf('strafer compact', 300, 130, 74, { way: PI + 0.4, roll: 0.4, pitch: -0.12 }); wingOf('dart hegemony', 260, 150, 82, { way: PI * 1.75, roll: 0.6 }); burstOf(on(268, 144, 82), on(298, 131, 75), ORANGE, 5, 0.5, [0.1, 0.9], 3);
  for (const [u, v, s, t] of [[236, -78, 1, 0.35], [244, 22, 0.8, 0.5], [286, 30, 1.2, 0.3], [232, 104, 1, 0.4], [290, -120, 1.1, 0.5]]) spout(u, v, s, t);
  for (const [u, v, up] of [[330, 40, 96], [360, -30, 120], [420, 90, 128]]) burst(u, v, up, 12); burstOf(on(204, -58, 9), on(330, 40, 96), ORANGE, 7, 0.6, [0.05, 0.95], 6);
  column(760, -260, 330, 70, SMOKE, 0.55); column(900, 240, 380, 80, SMOKE, 0.5); fire(700, -210, 14); rounds(on(196, 66, 14), on(540, -20, 8), ORANGE, 2, 8, 1.4, 100, [0.4, 0.9]);
  return { eye: [134, -14, 62], look: [330, 2, 10], fov: 47, over: true };
} };

/** The Hegemony's and the three shapes at one scale: the light ones before, the heavy ones behind. */
SCENES.lineup = { field: [560, 330], draw() {
  ['attacker hegemony tank', 'pale A cannon', 'pale B cannon', 'pale C cannon'].forEach((name, i) => put(name, 316, -46 + i * 30, { way: PI - 0.62, tilts: true, state: guns() }));
  ['hegemony heavy', 'pale A wall', 'pale B wall', 'pale C wall'].forEach((name, i) => put(name, 350, -52 + i * 36, { way: PI - 0.62, tilts: true, state: guns() }));
  return { eye: [226, 0, 52], look: [338, 1, 7], fov: 50, clear: true, over: true };
} };
for (const id of 'ABC') for (const [name, what, r, state] of [['light', 'cannon', 11.5], ['heavy', 'wall', 18, { act: 0 }]]) SCENES[`${id}, ${name}`] = view(`pale ${id} ${what}`, r, state && { state, lift: 0.36 });
for (const what of ['cannon', 'quick', 'rack']) SCENES[`A with ${what}`] = view(`pale A ${what}`, 12.5);
SCENES['A with wall'] = { field: [560, 330], draw() { put('pale A wall', 330, 0, { way: PI - 0.5, tilts: true, state: { act: 1, ...guns() } }); sheet(330, 0, -1, [0.35, 0.85, 1.9], 34, 22); return { eye: [262, -26, 36], look: [324, 1, 8], fov: 30, clear: true, over: true }; } };
SCENES['pale crawler'] = view('pale crawler', 56, { lift: 0.36, state: { act: 1, turretPitch: 0.45, turretYaw: 0 } });
