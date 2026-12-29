// Drops: small things that turn and bob where the sim's pickups float, each lit in its colour inside a soft shell of it, and
// told by its shape too: a hull patch is a green canister, credits a flat gold chip, a consumable a violet cell, waisted
// between two plates, and a brood's seed a pink pod, larger. They blink through their last seconds before they fade.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A drop's colour by kind, in the scene and on the radar. */
export const PICKUP_COLORS = { hull: new THREE.Color(0x6dff9a), credits: new THREE.Color(0xffd25a), consumable: new THREE.Color(0xb48cff), seed: new THREE.Color(0xff6fb4) };
const SIZE = 1.3;
const BLINK_FROM = 4; // seconds of life left when the blinking starts
const BLINK_HZ = 4;

/** A pickup's opacity: steady, then blinking between 0.25 and 1 through its last four seconds. */
export function pickupAlpha(life) {
  if (life >= BLINK_FROM) return 1;
  return 0.625 + 0.375 * Math.cos(2 * Math.PI * BLINK_HZ * life);
}

// ---------- what lies in the glow ----------
const LIT = 1, WORN = 0.5, CASE = 0.12; // how much of its light a face gives: its lamp's, a lit edge's, and its dark casing's
/** `geometry`, all of it giving `share` of the light. */
const part = (geometry, share) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of ['normal', 'uv']) g.deleteAttribute(name);
  return g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(share), 3));
};
const drum = (r, h, y, share, n = 8, r1 = r) => part(new THREE.CylinderGeometry(r1, r, h, n).translate(0, y, 0), share);
const slab = (size, at, share) => part(new THREE.BoxGeometry(...size).translate(...at), share);
/** Each kind's own shape, about as big as the shell is in the middle. */
export const SHAPES = {
  hull: () => mergeGeometries([ // a canister: a lit tube in dark hoops, a lit end each side (end on it must glow too), its valve on top
    drum(0.72, 2.1, 0, LIT), drum(0.84, 0.34, 0, CASE),
    ...[-1, 1].flatMap((s) => [drum(0.86, 0.36, s * 1.06, CASE), drum(0.68, 0.2, s * 1.32, LIT)]),
    drum(0.24, 0.36, 1.55, WORN, 6),
  ]),
  credits: () => mergeGeometries([ // a chip: a lit face each side in a dark frame, its contacts along two edges
    slab([1.8, 1.8, 0.44], [0, 0, 0], LIT), ...[-1, 1].flatMap((s) => [slab([2.2, 0.2, 0.3], [0, s * 1, 0], CASE), slab([0.2, 1.8, 0.3], [s * 1, 0, 0], CASE), slab([0.56, 0.56, 0.1], [0, 0, s * 0.24], CASE)]),
    ...[-1, 1].flatMap((s) => [-0.6, 0, 0.6].map((y) => slab([0.26, 0.3, 0.2], [s * 1.2, y, 0], LIT))),
  ]),
  consumable: () => mergeGeometries([ // a cell: its light drawn in at the waist between two dark plates, three posts round it
    drum(0.86, 0.95, -0.475, LIT, 6, 0.4), drum(0.4, 0.95, 0.475, LIT, 6, 0.86),
    ...[-1, 1].flatMap((s) => [drum(1.22, 0.3, s * 1.08, CASE, 6), drum(0.62, 0.18, s * 1.3, WORN, 6)]),
    ...[0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2; return part(new THREE.CylinderGeometry(0.12, 0.12, 2, 4).translate(Math.sin(a) * 1.02, 0, Math.cos(a) * 1.02), CASE); }),
  ]),
  seed: () => part(new THREE.IcosahedronGeometry(SIZE, 1).scale(0.95, 0.95, 1.7), LIT),
};

/** How hot each burns: the less of it is lit, the hotter, so that all glow as far as they always have. */
const HEAT = { hull: 4.6, credits: 4.6, consumable: 4.4, seed: 2.2 };

/** A pool of `max` drops, one per slot of the sim's pickup pool. */
export function createPickups(max) {
  const object = new THREE.Group();
  const gem = new THREE.OctahedronGeometry(SIZE), shapes = Object.fromEntries(Object.entries(SHAPES).map(([kind, draw]) => [kind, draw()]));
  for (let i = 0; i < max; i++) {
    const core = new THREE.Mesh(shapes.hull, new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false, vertexColors: true }));
    const shell = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, // fog tints additive glows into haze
    }));
    shell.scale.setScalar(1.9);
    const mesh = new THREE.Group();
    mesh.add(core, shell);
    mesh.userData.core = core;
    mesh.userData.shell = shell;
    mesh.visible = false;
    object.add(mesh);
  }

  return {
    object,
    /** `pickups` is `sim.pickups`, slot for slot. */
    sync(pickups, time) {
      pickups.forEach((p, i) => {
        const mesh = object.children[i];
        mesh.visible = p.alive;
        if (!p.alive) return;
        const { core, shell } = mesh.userData;
        const a = pickupAlpha(p.life), seed = p.kind === 'seed';
        core.geometry = shapes[p.kind];
        shell.geometry = seed ? shapes.seed : gem;
        shell.scale.setScalar(seed ? 1.9 + 0.35 * Math.sin(time * 5) : 1.9); // a seed breathes
        mesh.position.copy(p.pos);
        mesh.position.y += Math.sin(time * 3 + i) * 0.4;
        mesh.rotation.set(time * 0.7 + i, time * 1.9, 0);
        core.material.color.copy(PICKUP_COLORS[p.kind]).multiplyScalar(HEAT[p.kind]);
        core.material.opacity = a;
        shell.material.color.copy(PICKUP_COLORS[p.kind]).multiplyScalar(0.5);
        shell.material.opacity = 0.35 * a;
      });
    },
  };
}
