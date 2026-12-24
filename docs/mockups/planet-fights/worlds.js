// New landmarks for two of today's planets, and the two new worlds: a gas giant, and a forest.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../../src/core/rng.js';
import { radialFog } from '../../../src/render/fog.js';
import { fbm, newSky } from './air.js';
import { flare, puffs as puffMap, streak } from './fx.js';
import { machinePaint, made, rail, slits } from './parts.js';
import { gunhouse } from './giants.js';
import { walker } from './walkers.js';

const sum = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const old = (mesh, k = 0.12) => { mesh.traverse?.((o) => { if (o.material?.userData?.u) { o.material.userData.u.uLamp.value = 0; o.material.userData.u.uFire.value = 0; o.material.userData.u.uFill.value = k; } }); return mesh; };

export const LANDMARKS = {
  /** Desert: a piece of a great ring that fell from orbit, standing out of the sand, its ribs showing where it broke. */
  ring(s, { at, yaw = 0 }) {
    const g = new THREE.Group(), R = 21, paint = machinePaint('compact', { lamp: 0, fire: 0, fill: 0.14 });
    g.add(made((k) => {
      const N = 26, span = 2.55, from = 0.12, P = (a, r, x = 0) => [x, Math.sin(a) * r, -Math.cos(a) * r];
      sum(N, (i) => {
        const a = from + (i / N) * span, b = from + ((i + 1) / N) * span, m = (a + b) / 2, l = ((b - a) * R) * 1.03, bare = i > N - 5 || i === 9 || i === 10;
        const seg = (w, h, r, tone, x = 0, len = l) => k.box([w, h, len], [x, Math.sin(m) * r, -Math.cos(m) * r], { paint: tone, both: x > 0, cut: 0.1, rot: [m - Math.PI / 2, 0, 0] });
        if (!bare) { seg(4.2, 1.1, R, i % 6 === 2 ? 'patch' : 'body'); seg(3.2, 0.7, R - 0.8, 'dark'); seg(0.5, 1.7, R - 0.2, i % 5 === 0 ? 'accent' : 'body', 2.0); seg(0.7, 0.5, R + 0.7, 'dark', 1.0); }
        else { seg(0.3, 0.3, R + 0.3, 'dark', 1.8, l * 1.05); seg(0.3, 0.3, R - 0.7, 'metal', 1.5, l * 1.05); }
        k.box([4.0, 1.5, 0.22], P(a, R - 0.2), { paint: 'dark', both: false, rot: [a - Math.PI / 2, 0, 0] });
      });
      // Its broken end: beams torn out past the last rib.
      const e = from + span; for (const [x, r, d] of [[1.7, R + 0.3, 0.12], [-1.1, R - 0.4, 0.2], [0.3, R + 0.1, 0.08], [-1.8, R + 0.2, 0.15]]) k.rod(P(e, r, x), P(e + d, r - d * 4, x * 1.15), 0.16, { r1: 0.07, seg: 6, paint: 'metal' });
      // A spoke, fallen across its foot.
      k.box([1.3, 1.1, 13], [3.4, 0.5, -15], { paint: 'body', both: false, rot: [0.1, 0.75, 0.2] }); k.box([1.5, 1.3, 1.0], [3.4, 0.5, -15], { paint: 'accent', both: false, rot: [0.1, 0.75, 0.2] });
    }, paint));
    g.position.set(at[0], s.terrain.surfaceAt(...at) - 26, at[1]); g.rotation.set(0, yaw, 0.12); g.scale.setScalar(10);
    return g;
  },
  /** Desert: a siege walker that never got up again, the sand to its deck. */
  dead(s, { at, yaw = 0 }) {
    const w = walker('siege', s.terrain, { side: 'rogue' });
    w.pose({ at, yaw, kneel: 1, broken: [0, 1, 2, 3, 4, 5], still: true, open: 1, pitch: -0.16, lean: -0.09 });
    w.group.position.y = -12;
    return old(w.group);
  },
  /** Ocean: a warship run onto the shallows and broken in two. */
  beached(s, { at, yaw = 0 }) {
    const g = new THREE.Group(), y = s.terrain.surfaceAt(...at), paint = machinePaint('rogue', { lamp: 0, fire: 0, fill: 0.16 });
    const hull = (z0, z1) => made((k) => {
      const keys = [[-20, 0.2, 2.6, 2.6, 0, 1.2], [-16, 1.7, 2.1, 2.6, 0, 0.8], [-9, 3.1, 1.8, 2.8, 0, 0.3], [4, 3.5, 1.7, 2.9], [14, 3.0, 1.8, 2.6, 0, 0.1], [18, 2.2, 1.9, 1.8, 0, 0.3]].filter((q) => q[0] >= z0 && q[0] <= z1);
      const h = k.hull(keys, { section: 'block', paint: (z, q) => (Math.abs(q) > 2.6 ? 'accent' : Math.abs(q) > 1.2 ? 'body' : 'dark'), ends: ['soot', 'soot'] });
      for (let z = z0 + 1; z < z1 - 2; z += 2.3) k.plate(h, [z, z + 1.9], [1.25, 2.5], { rise: 0.07, lift: 0.12, both: true, paint: (z * 7) % 3 > 2 ? 'patch' : 'body' });
      if (z0 > -5) { // the after part: its house, a raked tower, a mast
        for (const [a, b, w, yy, t] of [[2, 11, 2.3, 1.6, 1.4], [3, 9, 1.8, 2.9, 1.4], [3.5, 7, 1.3, 4.2, 1.3]]) { k.hull([[a, w * 0.9, t, 0.1, 0, yy], [b, w * 0.9, t, 0.1, 0, yy]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] }); slits(k, [w * 0.9, yy + t * 0.55, a + 0.6], [w * 0.9, yy + t * 0.55, b - 0.6], 8, { w: 0.34, h: 0.2, both: true, paint: 'soot' }); }
        k.hull([[7.4, 0.9, 3.4, 0.1, 0, 5.4], [8.6, 1.15, 4.4, 0.1, 0, 4.2], [10.6, 1.0, 2.2, 0.1, 0, 2.9], [11.6, 0.6, 1.2, 0.1, 0, 2.9]], { section: 'block', paint: (z) => (z < 8 ? 'dark' : 'body'), ends: ['dark', 'dark'] }); k.box([2.6, 0.35, 0.7], [0, 8.2, 8.1], { paint: 'accent', both: false }); k.drum([0, 0], [[8.4, 0.7, 0.7, 'dark'], [9.2, 0.9, 0.9, 'patch'], [9.6, 0.3, 0.3, 'dark']], { both: false, seg: 14, stand: [0, 8.4] });
        k.rod([0, 5.4, 4.6], [0.3, 10.5, 5.2], 0.16, { seg: 8, paint: 'metal' }); k.rod([-1.3, 8.4, 4.9], [1.7, 8.7, 4.9], 0.09, { seg: 6, paint: 'metal' }); k.rod([-0.8, 9.6, 5], [1.2, 9.8, 5], 0.07, { seg: 6, paint: 'metal' });
      } else { k.rod([0, 2.6, -15], [0, 5.0, -15.4], 0.1, { seg: 6, paint: 'metal' }); rail(k, [[2.4, 2.35, -12.5], [2.95, 2.1, -9.5]], { both: true, h: 0.5, r: 0.04 }); }
      const z = z0 > -5 ? z0 : z1, d = z0 > -5 ? -1 : 1; // torn ribs at the break
      sum(9, (i) => { const a = (i / 8) * Math.PI - Math.PI / 2, x = Math.sin(a) * 2.9; k.rod([x, i % 2 ? 1.3 : -1.5, z], [x * 1.06, (i % 2 ? 1.2 : -1.7), z + d * (0.7 + (i * 7 % 4) * 0.4)], 0.13, { r1: 0.05, seg: 6, paint: 'metal' }); });
    }, paint);
    const bow = hull(-20, -9), stern = hull(4, 18);
    bow.position.set(-2.5, -3.4, 2.5); bow.rotation.set(0.2, 0.32, 0.26, 'YXZ'); stern.position.set(0, -0.4, -1); stern.rotation.set(0.07, -0.12, -0.16, 'YXZ');
    g.add(bow, stern);
    for (const [on, y_, z, r] of [[bow, 2.15, -11.4, 0.5], [stern, 1.75, 13.6, 2.6]]) { const t = made(gunhouse(1.5, 2, 2.0), paint); t.position.set(0, y_, z); t.rotation.y = r; on.add(t); }
    g.position.set(at[0], y + 8, at[1]); g.rotation.y = yaw; g.scale.setScalar(10);
    return g;
  },
  /** Ocean: needles of rock standing out of deep water, a dead beacon mast chained to the tallest. */
  needles(s, { at, yaw = 0 }) {
    const g = new THREE.Group(), parts = [], A = new THREE.Color(0x5d5a55), B = new THREE.Color(0x8f887a), WET = new THREE.Color(0x23302e), MOSS = new THREE.Color(0x55643c);
    const stack = (x, z, w, h, seed, lean) => {
      const geo = new THREE.CylinderGeometry(w * 0.3, w, h, 40, 44); geo.translate(0, h / 2 - 16, 0);
      const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), t = (Y + 16) / h, crag = fbm(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2 + Y * 0.012 + 5, 5), cut = fbm(a * 3 + seed, Y * 0.05, 3), k = 0.62 + crag * 0.75 + (Math.floor(t * 9 + crag * 2) % 2) * 0.07 - Math.max(0, cut - 0.55) * 0.7 + (Y < 6 ? -0.12 : 0), top = Math.max(0, t - 0.86) * 7;
        p.setXYZ(i, X * k * (1 - top * 0.35) + lean * t * h, Y + top * (fbm(X * 0.12 + seed, Z * 0.12, 3) - 0.4) * 26, Z * k * (1 - top * 0.35));
        col.copy(A).lerp(B, fbm(Y * 0.07 + crag * 3, seed, 3)).multiplyScalar(0.65 + crag * 0.7); if (Y < 9) col.lerp(WET, Math.min(1, (9 - Y) / 6)); if (t > 0.8 || (crag > 0.6 && t > 0.3)) col.lerp(MOSS, 0.55);
        c.set([col.r, col.g, col.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.translate(x, 0, z); geo.computeVertexNormals(); parts.push(geo);
    };
    stack(0, 0, 62, 270, 3, 0.05); stack(96, 26, 38, 170, 8, -0.06); stack(-92, 44, 32, 118, 14, 0.08); stack(150, -46, 22, 74, 21, 0); stack(-40, 96, 20, 58, 27, 0.1);
    g.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const mast = made((k) => {
      const legs = [[0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]];
      legs.forEach(([x, z], i) => { const [u, v] = legs[(i + 1) % 4]; k.rod([x, -2, z], [x * 0.2, 7, z * 0.2], 0.09, { seg: 6, paint: 'dark' }); sum(5, (j) => { const q = 1 - j * 0.15, w = 1 - (j + 1) * 0.15; k.rod([x * q, j * 1.35, z * q], [u * w, (j + 1) * 1.35, v * w], 0.045, { seg: 4, paint: 'metal' }); }); });
      k.drum([0, 0], [[4.6, 1.1, 1.1, 'dark'], [4.8, 1.2, 1.2, 'accent'], [5.0, 1.2, 1.2, 'dark'], [5.0, 0.2, 0.2, 'dark']], { both: false, seg: 14, stand: [0, 0] });
      k.drum([0, 0], [[6.9, 0.5, 0.5, 'dark'], [7.3, 0.62, 0.62, 'glass'], [8.1, 0.5, 0.5, 'accent'], [8.5, 0.1, 0.1, 'dark']], { both: false, seg: 12, stand: [0, 0] });
      k.box([2.4, 1.6, 0.1], [0.9, 3.4, 0], { paint: 'metal', both: false, rot: [0.2, 0.5, 0.3] });
    }, machinePaint('rogue', { lamp: 0.4, fill: 0.2 }));
    mast.scale.setScalar(8); mast.position.set(13, 238, 0); mast.rotation.z = 0.07; g.add(mast);
    g.position.set(at[0], s.terrain.surfaceAt(...at), at[1]); g.rotation.y = yaw;
    return g;
  },
};

/** The gas giant: every solid thing of the borrowed world put away, its own sky, sea of cloud and floating works. */
const BANDS = [0xe9d3ae, 0xd3a877, 0xb98560, 0xe2c59c, 0x9c6a50, 0xdcb68a];
export function gasGiant(s, { storm = 0.6, rigs = [] } = {}) {
  const g = new THREE.Group(), T = s.terrain, base = T.mean, r = createRng(5);
  s.view.scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh || o.isPoints || o.isLine) && !within(o, s.yours) && !within(o, s.extra) && !(o.material?.uniforms?.uZenith)) { o.userData.kept ??= o.layers.mask; o.layers.set(5); } });
  const sky = []; s.view.scene.traverse((o) => { if (o.material?.uniforms?.uZenith) sky.push(o); });
  sky[0].visible = false;
  const zenith = new THREE.Color(0x5b4a58), horizon = new THREE.Color(0xd8b48a), sun = new THREE.Vector3(-0.5, 0.42, -0.75).normalize();
  s.view.scene.fog.color.copy(horizon).multiplyScalar(0.62); s.view.scene.fog.near = 500; s.view.scene.fog.far = 2500;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: zenith }, b: { value: horizon }, sun: { value: sun } },
    vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 a, b, sun;
      void main() { vec3 v = normalize(d); float h = pow(1. - clamp(v.y, 0., 1.), 3.2); vec3 c = mix(a * 0.42, b * 0.62, h); float k = max(dot(v, sun), 0.); c += vec3(1., 0.8, 0.55) * (0.25 * pow(k, 12.) + 1.6 * smoothstep(0.9993, 0.9997, k));
        // One moon.
        vec3 m = normalize(vec3(0.42, 0.34, -0.84)); float mk = dot(v, m); if (mk > 0.9975) { vec3 l = v - m * mk; float lit = clamp(dot(normalize(l + m * -0.045), sun) * 0.9 + 0.35, 0.05, 1.); c = mix(c, c * 0.7 + vec3(0.72, 0.68, 0.64) * lit * 0.6, smoothstep(0.9975, 0.9977, mk)); }
        gl_FragColor = vec4(c, 1.); }` }));
  dome.frustumCulled = false; dome.renderOrder = -1; dome.onBeforeRender = (_, __, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); };
  g.add(dome);
  // The sea of cloud: billows in belts, one draw, its light worked out once from its own shape.
  const N = 340, W = 5200, geo = new THREE.PlaneGeometry(W, W, N, N).rotateX(-Math.PI / 2), p = geo.attributes.position, bump = (x, z, n) => Math.abs(fbm(x, z, n) * 2 - 0.96);
  const H = (x, z) => { const w = fbm(x * 0.0016 + 3, z * 0.0016 + 8, 3) * 420, f = fbm((x + w) * 0.0022, (z + w) * 0.0034, 4); return (f - 0.44) * 330 + bump((x + w) * 0.0052 + 40, (z - w) * 0.0068 + 9, 4) * 150 + bump(x * 0.02, z * 0.022, 3) * 34; };
  const col = new Float32Array(p.count * 3), C = new THREE.Color(), D = new THREE.Color(), n = new THREE.Vector3(), tone = (x, z, h) => { const b = (z * 0.0026 + fbm(x * 0.0011, z * 0.002, 4) * 2.4 + 60) % BANDS.length; C.set(BANDS[Math.floor(b)]).lerp(D.set(BANDS[(Math.floor(b) + 1) % BANDS.length]), b % 1); const e = 34; n.set(H(x - e, z) - H(x + e, z), 2.6 * e, H(x, z - e) - H(x, z + e)).normalize(); C.multiplyScalar(0.34 + Math.max(0, n.dot(sun)) * 0.52 + Math.max(0, Math.min(0.34, (h + 40) / 420))); if (h < 30) C.lerp(D.set(0x5a3630), Math.min(0.7, (30 - h) / 190)); return C; };
  for (let i = 0; i < p.count; i++) { const wide = (v) => v * (0.3 + 0.7 * Math.abs(2 * v / W)), x = wide(p.getX(i)), z = wide(p.getZ(i)), h = H(x, z); p.setXYZ(i, x, h, z); tone(x, z, h); col.set([C.r, C.g, C.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sea = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); sea.position.y = base - 40; g.add(sea);
  // Loose vapour lying on it, so it reads as cloud and never as ground: one instanced draw in the game.
  const soft = puffMap(); for (let i = 0; i < 620; i++) { const a = r.range(0, 6.283), d = 60 + 1500 * Math.sqrt(r.next()), x = Math.cos(a) * d, z = Math.sin(a) * d - 300, h = H(x, z); if (h < 0) continue; const w = r.range(120, 300), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: tone(x, z, h).clone().multiplyScalar(1.12), transparent: true, depthWrite: false, opacity: r.range(0.3, 0.62), rotation: r.range(-0.4, 0.4) })); m.position.set(x, base - 40 + h + w * 0.05, z); m.scale.set(w * 1.5, w * 0.7, 1); g.add(m); }
  // Loose cloud over the crests, so its edge is never a hard one, and the great storm heads.
  s.sim.player.flight.position.y ||= base + 200;
  const near = newSky(s, 'gas', { seed: 12 }); near.children[0].visible = false; g.add(near);
  const heads = newSky({ ...s, terrain: { ...T, mean: base + 130 } }, 'gas', { seed: 31 }); heads.children.slice(1).forEach((m, i) => { if (i > 11) m.visible = false; else { m.scale.multiplyScalar(1.5); m.scale.y *= 1.5; } }); heads.children[0].visible = false; g.add(heads);
  const at = [[-520, 90, -1050], [760, 60, -1250]];
  for (const [x, y, z] of at) { const R = createRng(x + 900); g.add(flare(new THREE.Vector3(x, base + y, z), 620, 0xbfc8ff, 0.55 * storm)); let a = new THREE.Vector3(x, base + 360, z); sum(11, () => { const b = a.clone().add(new THREE.Vector3(R.range(-34, 34), -34, R.range(-20, 20))); g.add(streak(a, b, 1.5, 0xaab8ff, 1.8)); if (R.chance(0.35)) g.add(streak(b, b.clone().add(new THREE.Vector3(R.range(-60, 60), -40, 0)), 0.7, 0xaab8ff, 1.2)); a = b; }); }
  for (const [i, [x, z, k]] of rigs.entries()) { const f = rig(); f.position.set(x, base + 175, z); f.rotation.y = 1.3 + i * 1.3; f.scale.setScalar(10 * k); g.add(f); }
  return g;
}
const within = (o, top) => { for (let q = o; q; q = q.parent) if (q === top) return true; return false; };
/** Puts the borrowed world back. */
export function endGas(s) { s.view.scene.traverse((o) => { if (o.userData.kept !== undefined) o.layers.mask = o.userData.kept; if (o.material?.uniforms?.uZenith) o.visible = true; }); }
/** A floating works, ten to the unit: a deck slung under four gas cells, its derrick, tanks and a long pipe down into the cloud. */
export function rig({ side = 'hegemony' } = {}) {
  const paint = machinePaint(side, { fill: 0.24, lamp: 1.5, fire: 1.2 }), g = new THREE.Group();
  g.add(made((k) => {
    const oct = (w, l, c) => [[-w + c, -l], [w - c, -l], [w, -l + c], [w, l - c], [w - c, l], [-w + c, l], [-w, l - c], [-w, -l + c]];
    k.sheet(oct(6.4, 5.0, 1.6), 0, 0.9, { paint: 'body', edge: 'dark', cut: 0.2 });
    k.sheet(oct(5.6, 4.2, 1.6), -0.9, 1.0, { paint: 'dark', cut: 0.2 });
    k.sheet(oct(3.0, 2.4, 1.0), -2.0, 1.4, { paint: 'dark', cut: 0.3 });
    sum(9, (i) => k.box([0.2, 0.12, 9.4], [-5 + i * 1.25, 0.48, 0], { paint: 'dark', both: false, cut: 0 }));
    // Its cells: four long bags in a net of girders, under the deck's corners.
    for (const z of [-4.6, 4.6]) { k.hull([[-4.4, 0.2, 0.2, 0.2, 7.0, -0.3], [-3.6, 1.05, 1.05, 1.05, 7.0, -0.3], [-1.6, 1.6, 1.6, 1.6, 7.0, -0.3], [1.6, 1.6, 1.6, 1.6, 7.0, -0.3], [3.6, 1.05, 1.05, 1.05, 7.0, -0.3], [4.4, 0.2, 0.2, 0.2, 7.0, -0.3]].map((q) => [q[0] + z, ...q.slice(1)]), { section: 'round', smooth: true, both: true, paint: (zz) => (Math.abs(zz - z) < 0.9 ? 'accent' : 'patch'), cuts: [z - 0.9, z + 0.9] }); for (const d of [-2.4, 0, 2.4]) { k.drum([7.0, -0.3], [[z + d - 0.14, 1.5, 1.5, 'dark'], [z + d - 0.14, 1.72, 1.72, 'dark'], [z + d + 0.14, 1.72, 1.72, 'dark'], [z + d + 0.14, 1.5, 1.5, 'dark']], { seg: 20 }); k.box([2.0, 0.3, 0.4], [5.6, 0.2, z * 0.86 + d * 0.6], { paint: 'dark' }); } }
    // The derrick over the pipe, and the pipe.
    const legs = [[1.3, 1.3], [-1.3, 1.3], [-1.3, -1.3], [1.3, -1.3]];
    legs.forEach(([x, z], i) => { const [u, v] = legs[(i + 1) % 4]; k.rod([x, 0.4, z], [x * 0.3, 7.4, z * 0.3], 0.13, { seg: 6, paint: 'accent' }); sum(5, (j) => { const a = 1 - j * 0.14, b = 1 - (j + 1) * 0.14, y = 0.5 + j * 1.38; k.rod([x * a, y, z * a], [u * b, y + 1.38, v * b], 0.06, { seg: 5, paint: 'dark' }); k.rod([x * a, y, z * a], [u * a, y, v * a], 0.07, { seg: 5, paint: 'dark' }); }); });
    k.box([1.1, 0.7, 1.1], [0, 7.6, 0], { paint: 'dark', both: false }); k.rod([0, 8, 0], [0, 10, 0], 0.06, { seg: 6, paint: 'metal' }); k.box([0.18, 0.18, 0.18], [0, 10, 0], { paint: 'lamp', cut: 0, both: false });
    k.rod([0, 1, 0], [0, -30, 0], 0.42, { seg: 12, paint: 'metal' }); sum(9, (i) => k.drum([0, 0], [[-4 - i * 3, 0.42, 0.42, 'dark'], [-4 - i * 3, 0.7, 0.7, 'dark'], [-3.5 - i * 3, 0.7, 0.7, 'dark'], [-3.5 - i * 3, 0.42, 0.42, 'dark']], { both: false, seg: 12, stand: [0, 0] }));
    // Tanks, a house, a landing pad.
    for (const [x, z] of [[-3.6, -2.2], [-3.6, -0.1], [-3.6, 2.0]]) k.drum([x, 0], [[0.4, 0.92, 0.92, 'body'], [2.0, 0.92, 0.92, 'accent'], [2.3, 0.92, 0.92, 'body'], [2.6, 0.6, 0.6, 'dark'], [2.6, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [0, z] });
    k.box([2.4, 1.5, 3.2], [3.7, 1.2, 1.8], { paint: 'body', both: false }); k.box([1.8, 0.9, 2.2], [3.8, 2.3, 2.0], { paint: 'patch', both: false }); k.box([2.0, 0.15, 2.4], [3.8, 2.8, 2.0], { paint: 'accent', both: false });
    for (const x of [2.49, 4.92]) slits(k, [x, 1.3, 0.6], [x, 1.3, 3.0], 6, { w: 0.26, h: 0.18 });
    k.drum([3.5, 0], [[0.3, 1.5, 1.5, 'dark'], [0.62, 1.5, 1.5, 'accent'], [0.62, 1.2, 1.2, 'dark'], [0.62, 0.01, 0.01, 'dark']], { both: false, seg: 24, stand: [0, -2.7] });
    rail(k, [[-6.3, 0.45, 3.2], [-6.3, 0.45, -3.2]], { h: 0.4, r: 0.03 }); rail(k, [[6.3, 0.45, 3.2], [6.3, 0.45, -3.2]], { h: 0.4, r: 0.03 });
    sum(6, (i) => k.box([0.16, 0.16, 0.16], [-5 + i * 2, 0.5, -4.95], { paint: 'lamp', cut: 0, both: false }));
    k.rod([-5.6, 0.4, -3.6], [-7.4, 5.6, -4.8], 0.14, { seg: 8, paint: 'metal' }); // its flare stack
  }, paint));
  for (const [x, z, r] of [[1.6, -3.6, 0.3], [-1.4, 3.7, 2.8]]) { const t = made(gunhouse(0.75, 2, 1.7), paint); t.position.set(x, 0.55, z); t.rotation.y = r; g.add(t); }
  g.add(flare(new THREE.Vector3(-7.45, 6.1, -4.85), 3.2, 0xff8a40, 1.2));
  return g;
}

/**
 * The forest: one instanced draw of crowns (42 triangles each) and nothing under them, no trunk and no shadow of its own; bare rock shows on
 * the steeps and in the `clearings` ([x, z, radius]), where whatever stands on the ground stands.
 */
export function forest(s, { spot, near = 1150, step = 15, clearings = [] } = {}) {
  const g = new THREE.Group(), T = s.terrain, r = createRng(8), [cx, cz] = spot;
  const cone = (rows, seg) => { const parts = rows.map(([y, h, w, dark]) => { const c = new THREE.ConeGeometry(w, h, seg, 1, true).translate(0, y + h / 2, 0), n = c.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = (c.attributes.position.getY(i) - y) / h, v = (0.42 + 0.58 * t) * dark; k.set([v, v, v], i * 3); } c.setAttribute('color', new THREE.BufferAttribute(k, 3)); return c; }); return mergeGeometries(parts); };
  const fir = cone([[0.05, 0.5, 0.36, 0.62], [0.28, 0.45, 0.28, 0.85], [0.52, 0.48, 0.19, 1]], 7);
  const open = (x, z) => clearings.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + (fbm(x * 0.03, z * 0.03, 2) - 0.5) * 30), n3 = new THREE.Vector3();
  const spots = [];
  for (let x = cx - near; x < cx + near; x += step) for (let z = cz - near; z < cz + near; z += step) {
    const X = x + r.range(-0.5, 0.5) * step, Z = z + r.range(-0.5, 0.5) * step, d = Math.hypot(X - cx, Z - cz);
    if (d > near || open(X, Z)) continue;
    T.normalAt(X, Z, n3);
    if (n3.y < 0.74) continue; // bare rock shows on the steeps
    const f = fbm(X * 0.006, Z * 0.006, 3); if (f < 0.3) continue;
    spots.push([X, T.surfaceAt(X, Z), Z, r.range(14, 24) + f * 14, r.next(), r.range(0, 6)]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const trees = new THREE.InstancedMesh(fir, radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0a120a })), spots.length), tones = [0x3f6a4a, 0x4b7850, 0x5d8558, 0x7a9054];
  spots.forEach(([x, y, z, h, t, a], j) => { const w = h * (0.72 + 0.4 * ((t * 13) % 1)); trees.setMatrixAt(j, m4.compose(new THREE.Vector3(x, y - 1, z), q.setFromAxisAngle(up, a), new THREE.Vector3(w, h * 1.25, w))); trees.setColorAt(j, c.set(tones[Math.floor(t * 4)]).multiplyScalar(0.85 + 0.5 * ((t * 7) % 1))); });
  trees.frustumCulled = false; g.add(trees);
  s.view.scene.traverse((o) => { if (o.isMesh && o.material.isMeshLambertMaterial && o.material.vertexColors && !within(o, s.extra) && !within(o, s.yours) && !o.material.flatShading) o.material.color.set(0xc4dca4); }); // the ground under it
  g.userData.count = spots.length;
  return g;
}
