// The other two that may be fought for extra pay: the diving warship (ocean) and the sky fortress (city, lava). Ten to the unit.
import * as THREE from 'three';
import { fbm } from './air.js';
import { flare } from './fx.js';
import { machinePaint, made, rail, slits } from './parts.js';

const sum = (n, f) => { for (let i = 0; i < n; i++) f(i); };
export const gunhouse = (w, n, long) => (k) => { // a low armoured gunhouse, its barrels at -Z
  k.drum([0, 0], [[-0.3 * w, 0.74 * w, 0.74 * w, 'dark'], [0.06 * w, 0.74 * w, 0.74 * w, 'dark'], [0.06 * w, 0.01, 0.01, 'dark']], { both: false, seg: 20, stand: [0, 0] });
  k.hull([[-0.95 * w, 0.5 * w, 0.14 * w, 0.2 * w, 0, 0.3 * w], [-0.35 * w, 0.78 * w, 0.36 * w, 0.24 * w, 0, 0.3 * w], [0.6 * w, 0.72 * w, 0.34 * w, 0.24 * w, 0, 0.3 * w], [0.95 * w, 0.46 * w, 0.2 * w, 0.2 * w, 0, 0.3 * w]], { section: 'block', paint: (z, s) => (z > 0.6 * w ? 'dark' : s < 1 && z > -0.3 * w ? 'accent' : 'body') });
  sum(n, (i) => { const x = (i - (n - 1) / 2) * 0.46 * w; k.rod([x, 0.32 * w, -0.7 * w], [x, 0.32 * w, (-0.7 - long * 0.4) * w], 0.13 * w, { seg: 12, paint: 'dark' }); k.rod([x, 0.32 * w, -0.7 * w], [x, 0.32 * w, (-0.7 - long) * w], 0.085 * w, { seg: 12, paint: 'metal' }); k.rod([x, 0.32 * w, (-0.62 - long) * w], [x, 0.32 * w, (-0.76 - long) * w], 0.12 * w, { seg: 12, paint: 'dark' }); });
};
const furnace = (r, h) => (k) => {
  k.drum([0, 0], [[0, r, r, 'dark'], [0.12, r, r, 'dark'], [0.12, r * 0.8, r * 0.8, 'fire', 0.4], [h, r * 0.8, r * 0.8, 'fire', 0.8], [h, r, r, 'dark'], [h + 0.12, r, r, 'dark'], [h + 0.12, r * 0.6, r * 0.6, 'fire', 0.9], [h + 0.12, 0.001, 0.001, 'fire', 0.9]], { both: false, seg: 18, stand: [0, 0] });
  sum(8, (i) => { const a = (i / 8) * 6.283; k.rod([Math.cos(a) * r * 0.92, 0, Math.sin(a) * r * 0.92], [Math.cos(a) * r * 0.92, h, Math.sin(a) * r * 0.92], 0.05, { seg: 6, paint: 'metal' }); });
};

/** Foam: a flat patch of broken white on the water, `w` by `l`, thick at its middle line. */
let foamMap = null;
function foam(w, l, opacity = 0.8, edge = false) {
  if (!foamMap) {
    const n = 384, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'), im = x.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, d = Math.max(0, 1 - Math.hypot(u, v)), web = 1 - Math.abs(fbm(u * 9 + 5, v * 26 + 7, 4) * 2 - 1), f = Math.max(0, web - 0.9 + d * 0.34) * 5 * Math.min(1, d * 4); im.data.set([255, 255, 255, 255 * Math.min(1, f)], (j * n + i) * 4); }
    x.putImageData(im, 0, 0);
    foamMap = new THREE.CanvasTexture(c); foamMap.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: foamMap, transparent: true, opacity, depthWrite: false, color: edge ? 0xbfd8dc : 0xffffff, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2;
  return m;
}
/**
 * The diving warship on the water at y 0, its nose at -Z, `up` 0 under it to 1 with its deck out: a long low hull,
 * two gunhouses, a sail, and the vents down its back that stand open while it breathes.
 */
export function diver({ side = 'compact', up = 1, murk = false, open = 1, aim = 0.5, pitch = 0 } = {}) {
  const paint = machinePaint(side, { fill: 0.26, fire: 1.3 }), g = new THREE.Group(), ship = new THREE.Group();
  ship.add(made((k) => {
    const h = k.hull([[-11.5, 0.12, 0.3, 0.6, 0, 0.35], [-10, 0.75, 0.62, 0.9, 0, 0.2], [-7, 1.5, 0.95, 1.3], [-2, 1.95, 1.1, 1.5], [4, 1.95, 1.1, 1.5], [8.5, 1.25, 0.9, 1.2], [11.2, 0.4, 0.45, 0.6, 0, 0.05], [12, 0.1, 0.2, 0.2, 0, 0.05]], { section: 'belt', paint: (z, s) => (Math.abs(s) > 3.2 ? 'dark' : 'body'), cuts: [-8.6, -8.2] });
    for (const z of [-9.4, -7.2, -4.9, 5.9, 7.9]) k.plate(h, [z, z + 1.7], [0, 2.9], { rise: 0.09, lift: 0.14, both: true, paint: 'body' });
    for (const z of [-3.0, -0.9, 1.2, 3.3]) k.plate(h, [z, z + 1.8], [1.4, 3.1], { rise: 0.1, lift: 0.15, both: true });
    k.plate(h, [-8.0, -7.6], [0, 3.2], { rise: 0.2, both: true, paint: 'accent' });
    k.plate(h, [8.8, 9.2], [0, 3.2], { rise: 0.16, both: true, paint: 'accent' });
    // Its sail: a tall blade amidships, lit along its brow, masts over it.
    const s = k.hull([[-1.9, 0.12, 1.2, 0.1, 0, 1.0], [-1.2, 0.52, 2.5, 0.1, 0, 1.0], [0.9, 0.6, 2.6, 0.1, 0, 1.0], [2.5, 0.2, 1.5, 0.1, 0, 1.0]], { section: 'block', paint: 'body' });
    k.plate(s, [-0.4, 0.4], [0, 2.2], { rise: 0.05, both: true, paint: 'accent' });
    k.box([0.95, 0.12, 0.1], [0, 3.05, -1.18], { paint: 'lamp', both: false, cut: 0 });
    slits(k, [0.57, 2.9, -0.9], [0.6, 2.9, -0.5], 3, { w: 0.12, h: 0.09, both: true });
    k.wing([[0.4, 2.5, -0.9, 0.4, 0.14], [1.7, 2.5, -0.5, 0.35, 0.06]], { paint: (i, c) => (c > 0.7 ? 'accent' : 'body') });
    for (const [x, z, t] of [[0.2, 0.2, 5.4], [-0.15, 0.7, 6.2], [0.1, 1.2, 4.9]]) { k.rod([x, 3.4, z], [x, t, z], 0.06, { seg: 6, paint: 'metal' }); k.box([0.16, 0.24, 0.16], [x, t, z], { paint: 'dark', both: false }); }
    // Diving planes, a tail.
    k.wing([[1.0, 0.1, -9.2, -7.9, 0.2], [2.9, 0.0, -8.4, -7.7, 0.08]], { paint: (i, c) => (c > 0.6 ? 'accent' : 'body') });
    k.fin([[0, 0], [2.0, 1.0], [2.0, 1.9], [0, 2.1]], 0.2, [0, 0.2, 9.4], 0, { both: false, paint: 'accent' });
    // Silo lids along its foredeck.
    sum(3, (i) => { k.box([0.6, 0.12, 0.6], [0.42, 1.18, -3.6 + i * 0.75], { paint: 'dark' }); });
    rail(k, [[1.0, 1.02, -7.0], [1.15, 1.12, -4.6]], { both: true, h: 0.3, r: 0.02 });
    // The vents' well, down its back behind the sail.
    k.box([2.0, 0.4, 3.0], [0, 1.0, 4.7], { paint: 'soot', both: false });
  }, paint));
  const cores = made((k) => sum(3, (i) => { k.box([1.5, 0.2, 0.6], [0, 1.16, 3.85 + i * 0.85], { paint: 'fire', both: false, cut: 0.05 }); k.box([1.7, 0.3, 0.12], [0, 1.18, 3.42 + i * 0.85], { paint: 'dark', both: false }); }), paint);
  cores.visible = open > 0.05; ship.add(cores);
  for (const s of [-1, 1]) { const lid = made((k) => { k.box([1.05, 0.16, 3.1], [0, 0, 0], { paint: 'accent', both: false, cut: 0.05 }); sum(4, (i) => k.box([0.8, 0.12, 0.2], [0, 0.1, -1.1 + i * 0.72], { paint: 'dark', both: false })); }, paint); lid.position.set(s * (0.52 + 0.75 * open), 1.24 + 0.45 * open, 4.7); lid.rotation.z = -s * 1.15 * open; ship.add(lid); }
  for (const [z, y, r] of [[-5.6, 1.05, aim], [7.0, 1.0, aim + 0.3]]) { const t = made(gunhouse(1.05, 2, 2.1), paint); t.position.set(0, y, z); t.rotation.set(0, r, 0); ship.add(t); (g.userData.guns ??= []).push(t); }
  ship.position.y = -4.6 * (1 - up) + 0.35; ship.rotation.x = pitch;
  g.add(ship);
  if (murk) { // seen through the water: no paint and no seams, one dark shape, darkest along its keel line
    const deep = new THREE.MeshBasicMaterial({ color: 0x061422, fog: false });
    ship.traverse((o) => { if (o.isMesh) o.material = deep; });
    cores.visible = false;
  }
  // The water it breaks: foam down its sides, a wake, spray at the bow.
  if (up > 0.3) { const a = foam(9, 26, 0.95), b = foam(17, 34, 0.35, true), c = foam(7, 22, 0.7); a.position.set(0, 0.04, 0.5); b.position.set(0, 0.03, 4); c.position.set(0, 0.05, 17); g.add(b, a, c); }
  else { // its masts' wake, the water it pushes up over its back, the foam where its breath comes up
    const a = foam(7, 34, 0.7, true), b = foam(2.6, 30, 0.95), c = foam(8, 26, 0.35, true), d = foam(5, 6, 0.9);
    a.position.set(0, 0.03, 9); b.position.set(0, 0.05, 12); c.position.set(0, 0.02, 0); d.position.set(0, 0.06, 1.2); g.add(a, b, c, d);
  }
  g.scale.setScalar(10);
  return g;
}
/** While it is under: the real water shows its hull, its masts cut a thin wake. */
export const under = (o = {}) => diver({ ...o, up: 0.42, open: 0, murk: true });

/**
 * The sky fortress: a long citadel with three lift engines close along each flank, its keep below, its launch deck through its
 * middle. `down` lift engines by number are dead and it lists; `open` the armour is off its heart.
 */
const LIFTS = [[5.3, -6.6], [-5.3, -6.6], [6.3, 0.2], [-6.3, 0.2], [5.9, 7.0], [-5.9, 7.0]], LIFT = 0.74;
export function fortress({ side = 'hegemony', down = [], open = 0, fine = true } = {}) {
  const paint = machinePaint(side, { fill: 0.24, fire: 1.35, lamp: 1.5 }), g = new THREE.Group(), body = new THREE.Group();
  const kit = (d) => made(d, paint, { fine });
  body.add(kit((k) => {
    // The deck: a long broken wedge of plate, a dark belt under it, the launch mouth through its bows.
    const h = k.hull([[-10.5, 1.6, 0.35, 0.5, 0, 0.1], [-8.6, 2.9, 0.75, 1.0], [-3.5, 4.0, 1.05, 1.3], [4.5, 4.3, 1.1, 1.3], [8.2, 3.2, 0.95, 1.1], [9.6, 2.2, 0.7, 0.8]], { section: 'belt', paint: (z, s) => (Math.abs(s) > 3.2 ? 'dark' : 'body'), cuts: [-6.2], ends: ['dark', 'dark'] });
    for (const z of [-8.2, -5.9, -3.4, -0.9, 1.6, 4.1, 6.4]) { k.plate(h, [z, z + 2.0], [1.05, 1.95], { rise: 0.1, lift: 0.16, both: true }); k.plate(h, [z, z + 2.0], [2.05, 2.9], { rise: 0.14, lift: 0.2, both: true, paint: z === -0.9 || z === 4.1 ? 'patch' : 'body' }); }
    k.plate(h, [-6.4, -5.95], [0, 3.1], { rise: 0.24, both: true, paint: 'accent' }); k.plate(h, [8.4, 8.8], [0, 3.1], { rise: 0.2, both: true, paint: 'accent' });
    // The launch mouth.
    k.box([3.4, 0.9, 0.4], [0, -0.35, -9.6], { paint: 'dark', both: false }); k.box([2.7, 0.5, 0.1], [0, -0.38, -9.83], { paint: 'fire', both: false, cut: 0 }); k.box([3.0, 0.1, 2.6], [0, -0.78, -10.6], { paint: 'body', both: false, cut: 0.03 });
    sum(5, (i) => k.box([0.1, 0.1, 0.1], [1.35, -0.68, -11.7 + i * 0.5], { paint: 'lamp', cut: 0 }));
    // Its citadel: three steps back to a bridge, funnels behind it.
    for (const [z0, z1, w, y, t] of [[-3.2, 5.2, 2.2, 0.95, 1.1], [-1.9, 4.2, 1.6, 1.95, 1.0], [-0.9, 2.4, 1.05, 2.85, 1.05]]) {
      const c = k.hull([[z0, w * 0.72, t * 0.5, 0.1, 0, y], [z0 + 0.7, w, t, 0.1, 0, y], [z1 - 0.5, w * 0.95, t, 0.1, 0, y], [z1, w * 0.7, t * 0.7, 0.1, 0, y]], { section: 'block', paint: (z, s) => (z < z0 + 0.7 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
      slits(k, [w * 0.99, y + t * 0.5, z0 + 1.0], [w * 0.96, y + t * 0.5, z1 - 0.8], Math.round((z1 - z0) * 1.6), { w: 0.22, h: 0.11, both: true, skip: (i) => i % 5 === 3 });
    }
    k.box([1.7, 0.16, 0.12], [0, 3.6, -0.5], { paint: 'lamp', both: false, cut: 0 }); k.box([2.3, 0.22, 0.9], [0, 3.95, -0.3], { paint: 'accent', both: false });
    for (const z of [3.2, 4.5]) { k.drum([0.62, 0], [[1.9, 0.5, 0.5, 'dark'], [4.2, 0.42, 0.42, 'accent'], [4.5, 0.42, 0.42, 'dark'], [4.8, 0.44, 0.44, 'dark'], [4.8, 0.32, 0.32, 'soot'], [4.4, 0.01, 0.01, 'soot']], { seg: 16, stand: [0, z] }); }
    k.rod([0.5, 3.9, 0.6], [0.5, 6.6, 0.9], 0.08, { seg: 8, paint: 'metal' }); k.rod([-0.2, 5.6, 0.75], [1.2, 5.6, 0.75], 0.05, { seg: 6, paint: 'metal' }); k.box([0.18, 0.18, 0.18], [0.5, 6.65, 0.9], { paint: 'lamp', both: false, cut: 0 });
    // The keel: a long gallery under it, narrowing to where its heart hangs.
    const u = k.hull([[-5.6, 0.7, 0.2, 1.0, 0, -1.1], [-4.2, 1.7, 0.2, 2.2, 0, -1.1], [4.4, 1.9, 0.2, 2.4, 0, -1.1], [6.6, 0.9, 0.2, 1.2, 0, -1.1]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
    for (const z of [-3.4, -1.2, 1.0, 3.0]) k.plate(u, [z, z + 1.7], [1.2, 2.7], { rise: 0.12, both: true, paint: z === 1.0 ? 'accent' : 'body' });
    slits(k, [1.86, -1.75, -3.4], [1.98, -1.75, 3.8], 13, { w: 0.24, h: 0.13, both: true, skip: (i) => i % 6 === 4 });
    k.drum([0, 0], [[-5.6, 1.3, 1.3, 'dark'], [-5.0, 1.5, 1.5, 'dark'], [-3.3, 1.7, 1.7, 'dark'], [-3.3, 0.01, 0.01, 'dark']], { both: false, seg: 16, stand: [0, 0.4] }); // the heart's house
    // The shoulders its lift engines hang from.
    for (const [x, z] of LIFTS) if (x > 0) { k.box([3.0, 0.8, 1.7], [x - 1.6, 0, z * 0.94], { paint: 'dark', tail: [1, 0.8], nose: [1, 0.8] }); k.box([1.6, 0.3, 2.1], [x - 1.5, 0.52, z * 0.94], { paint: 'body', nose: [0.8, 0.6], tail: [0.8, 0.6] }); k.rod([1.9, -2.2, z * 0.7], [x - 0.5, -0.6, z], 0.16, { seg: 10, paint: 'metal', both: true }); }
  }));
  LIFTS.forEach(([x, z], i) => {
    const dead = down.includes(i), m = dead ? machinePaint(side, { fill: 0.1, fire: 0, lamp: 0 }) : paint;
    const e = made((k) => {
      k.drum([0, 0], [[-1.5, 1.4, 1.4, 'dark'], [-1.5, 1.75, 1.75, 'dark'], [-1.0, 2.0, 2.0, 'body'], [0.3, 2.1, 2.1, 'accent'], [0.55, 2.1, 2.1, 'body'], [1.2, 1.8, 1.8, 'dark'], [1.55, 1.3, 1.3, 'dark'], [1.55, 0.01, 0.01, 'dark']], { both: false, seg: 24, stand: [0, 0] });
      k.drum([0, 0], [[-1.2, 0.001, 0.001, 'fire', 0.9], [-1.2, 0.6, 0.6, 'fire', 0.7], [-1.2, 1.4, 1.4, 'fire', 0.25], [-1.55, 1.4, 1.4, 'dark']], { both: false, seg: 24, stand: [0, 0] });
      k.drum([0, 0], [[-1.75, 0.01, 0.01, 'dark'], [-1.7, 0.3, 0.3, 'dark'], [-1.1, 0.4, 0.4, 'dark']], { both: false, seg: 10, stand: [0, 0] });
      sum(10, (j) => { const a = (j / 10) * 6.283; k.box([0.26, 1.5, 0.5], [Math.sin(a) * 2.02, -0.2, -Math.cos(a) * 2.02], { paint: j % 2 ? 'dark' : 'patch', both: false, rot: [0, -a, 0] }); });
      sum(6, (j) => k.box([2.3 - Math.abs(j - 2.5) * 0.4, 0.1, 0.18], [0, 1.6, -0.9 + j * 0.36], { paint: 'metal', both: false, cut: 0 }));
    }, m);
    e.position.set(x, 0, z); e.scale.setScalar(LIFT); body.add(e);
    if (!dead) { const f = flare(new THREE.Vector3(x, -1.5, z), 4.6, 0xff8a40, 0.55); body.add(f); }
  });
  for (const [x, y, z, r] of [[0, 1.0, -5.0, 0.2], [2.9, 0.95, -1.2, 0.9], [-2.9, 0.95, -1.2, -0.6], [2.9, 0.98, 6.2, 2.2], [-2.9, 0.98, 6.2, -2.0]]) { const t = kit(gunhouse(0.95, x ? 2 : 3, 1.8)); t.position.set(x, y, z); t.rotation.y = r; body.add(t); }
  const heart = kit(furnace(1.1, 1.7)); heart.position.set(0, -7.0, 0.4); heart.visible = open > 0.05; body.add(heart);
  if (open > 0.05) body.add(flare(new THREE.Vector3(0, -6.2, 0.4), 8, 0xff8a3c, 1));
  sum(4, (i) => { const a = (i / 4) * 6.283 + 0.785, d = kit((k) => k.hull([[0, 1.0, 0.14, 0.1], [1.4, 0.85, 0.16, 0.1, 0, -0.2], [2.4, 0.3, 0.12, 0.1, 0, -0.85]], { section: 'block', paint: (z) => (z > 1.4 ? 'accent' : 'body'), rot: [Math.PI / 2, 0, 0], pivot: [0, 0, 0] })); d.position.set(Math.sin(a) * 1.3, -4.9, 0.4 - Math.cos(a) * 1.3); d.rotation.y = -a; d.rotateX(1.7 * open); body.add(d); });
  if (down.length) { const [x, z] = down.reduce((s, i) => [s[0] + LIFTS[i][0], s[1] + LIFTS[i][1]], [0, 0]); body.rotation.set(0.009 * z, 0, -0.013 * x); }
  g.add(body); g.scale.setScalar(12);
  g.userData.lifts = LIFTS;
  return g;
}
