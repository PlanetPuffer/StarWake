// The ships in the pictures: yours and the rogues', drawn by the game's own kit, and what they fire.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { DEFENCE_PAINTS, pickPalette } from '../../../src/gen/palettes.js';
import { get, raiderSpec } from '../../../src/render/kitbuild.js';
import { assembleKitShip } from '../../../src/render/kitship.js';
import { restState } from '../../../src/gen/shipkit/motion.js';
import { wayfarer } from '../planet-fights/yours.js';

export const yours = () => wayfarer();
/** A rogue ship: near black (`body`), lit by itself as much as `fill`, its hazard yellow, `scale` the size it is drawn at. */
export function rogue(role, seed = 1, scale = 1, body = 0x44454b, fill = 1.1) {
  const paint = DEFENCE_PAINTS.rogue, built = get(raiderSpec(role, 'rogue'), true), palette = { ...pickPalette(createRng(seed), 'raider', role), accent: paint.accent, patch: paint.patch, body, fill, rim: 0x8fa8c8, engine: 0xff8a3a };
  const v = assembleKitShip(built, { palette, radius: 3, flame: built.flame ?? 1, wounds: [0, 1, 2].map(() => new THREE.Vector3(0, 99, 0)) });
  v.pose({ ...restState(), speed: 0.8 }, 3.4);
  v.object.scale.setScalar(scale);
  return v.object;
}

let soft = null;
function glow() {
  if (soft) return soft;
  const n = 128, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = n;
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [t, a] of [[0, 1], [0.1, 0.72], [0.3, 0.22], [0.65, 0.05], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a})`);
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  return (soft = new THREE.CanvasTexture(c));
}
export function flare(size, color, k) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); s.scale.setScalar(size); s.renderOrder = 8; return s; }

/** Streaks of light, all in one draw: `set([{ a, b, r, color, k }])`, a and b vectors. */
export function streaks(most) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 6), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), most), M = new THREE.Matrix4(), q = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), c = new THREE.Color();
  m.frustumCulled = false; m.renderOrder = 7; m.count = 0; m.setColorAt(0, c);
  m.userData.set = (list) => { m.count = Math.min(most, list.length); list.slice(0, most).forEach(({ a, b, r, color, k }, i) => { d.subVectors(b, a); const l = d.length() || 1; q.setFromUnitVectors(y, d.divideScalar(l)); m.setMatrixAt(i, M.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(r, l, r))); m.setColorAt(i, c.set(color).multiplyScalar(k)); }); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; };
  return m;
}
/** A cutting torch's fire at `at` (its sparks thrown `reach` times as far, for one seen from far off): a white-blue point, its glare, and sparks thrown along \`way\`; flickers and dies with the time. */
export function torch(at, way, seed, size = 1, reach = 1) {
  const group = new THREE.Group(), r = createRng(seed), core = flare(7 * size, 0xffffff, 4), halo = flare(24 * size, 0x6fb0ff, 0.55), burns = (t) => Math.sin(t * 0.7 + seed * 2.1) > -0.55, sparks = Array.from({ length: 26 }, () => ({ t: r.next(), v: new THREE.Vector3(r.range(-1, 1), r.range(-0.4, 1), r.range(-1, 1)).multiplyScalar(0.5).add(way).multiplyScalar(r.range(16, 40) * size * reach), l: r.range(0.5, 1.1) }));
  core.position.copy(at); halo.position.copy(at); group.add(core, halo);
  return { group, at, burns, /** Its sparks at time `t`, falling by `fall`; how bright it burns is `userData.k`. */
    set(t, out, fall = 30) {
      const spell = burns(t) ? 1 : 0, k = spell * (0.65 + 0.35 * Math.sin(t * 61 + seed) * Math.sin(t * 37 + seed * 3));
      core.visible = halo.visible = spell > 0; core.scale.setScalar(7 * size * (0.7 + 0.5 * k)); halo.scale.setScalar(24 * size * (0.6 + 0.6 * k));
      if (spell) for (const s of sparks) { const u = ((t / s.l + s.t) % 1) * s.l, p = (x) => new THREE.Vector3().copy(at).addScaledVector(s.v, x).add(new THREE.Vector3(0, -fall * x * x, 0)); out.push({ a: p(u), b: p(u + 0.05 * reach), r: 0.16 * size * reach, color: 0xffd8a8, k: 3.2 * (1 - u / s.l) }); }
    } };
}
/** One of the gang at work on `at`, `off` away from it: a beam from its nose, sparks thrown far where it bites. `move(t, bits)` has it hang there; the caller sets the torch. */
export function cutter(at, off, seed, role = 'reaver', scale = 2.7) {
  const ship = rogue(role, seed, scale), from = at.clone().add(off), way = at.clone().sub(from).normalize(), fire = torch(at, way.clone().multiplyScalar(-0.6), seed, 1, 1.8);
  ship.position.copy(from); ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(from, at, new THREE.Vector3(0.1, 1, 0)));
  const move = (t, bits) => { ship.position.set(from.x + Math.sin(t * 0.7 + seed), from.y + Math.sin(t * 0.9 + seed * 2) * 1.4, from.z + Math.cos(t * 0.6 + seed)); if (fire.burns(t)) bits.push({ a: ship.position.clone().addScaledVector(way, 9), b: at, r: 0.22, color: 0x9fd4ff, k: 2.2 }); };
  return { ship, torch: fire, move };
}
