// The people who live there: small places of steep-roofed houses, on stilts over the shallows by the sea, with pale lamps and a banner
// each, and craft of their own that go round and round: sailing boats and their wakes, or a city's slow liners overhead. Never armed, never lit red.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { body, each, homes, living, slowNoise } from './living.js';

const LOOKS = {
  ocean: { roofs: [0xc9a35c, 0xb88a4a, 0xd8bc7c], wall: 0x8a6a4a, trim: 0xe8dcc0, flag: 0x3aa0c8, places: 5 }, rocky: { roofs: [0x5c7084, 0x6c8296, 0x4c6072], wall: 0xb8a888, trim: 0xe8e0cc, flag: 0x3a7ac8, places: 4 },
  ice: { roofs: [0x3c4a60, 0x4a5c74, 0x33415a], wall: 0x7a5a44, trim: 0xd8e4ee, flag: 0x2a8ac0, places: 4 }, desert: { roofs: [0xf0e4c8, 0xe4d2ae, 0xd8c49c], wall: 0xb07a4e, trim: 0xf4ead4, flag: 0x2a7a9a, places: 4 },
};
const LAMP = [0, 0, 0, 1];
/** One place laid on its ground: houses round a long hall, joined by walks; `wet`: on stilts at `deck`. */
function build(b, terrain, home, look, deck) {
  const r = createRng(Math.round(home.x * 7 + home.z)).fork('folk'), put = [];
  const spot = (x, z) => (deck === null ? terrain.heightAt(x, z) : deck), tau = Math.PI * 2;
  const house = (x, z, turn, w, l, tall, roof) => {
    const y = spot(x, z), c = Math.cos(turn), s = Math.sin(turn), at = (a, h, q) => [x + a * c + q * s, y + h, z - a * s + q * c], low = deck === null ? -5 : 0;
    const box = (hw, hl, y0, y1, tint, top = tint) => { for (const [A, B] of [[[-hw, -hl], [hw, -hl]], [[hw, -hl], [hw, hl]], [[hw, hl], [-hw, hl]], [[-hw, hl], [-hw, -hl]]]) b.sheet([at(A[0], y1, A[1]), at(B[0], y1, B[1])], [at(A[0], y0, A[1]), at(B[0], y0, B[1])], { back: top, edge: tint }); };
    if (deck !== null) { b.sheet([at(-w - 3, 0, -l - 3), at(-w - 3, 0, l + 3)], [at(w + 3, 0, -l - 3), at(w + 3, 0, l + 3)], { back: look.trim, under: look.wall, edge: look.trim }); for (const [p, q] of [[-w, -l], [w, -l], [-w, l], [w, l], [-w, 0], [w, 0]]) b.tube([at(p * 1.15, 0.6, q * 1.15), [at(p * 1.3, 0, q * 1.3)[0], Math.min(deck - 8, terrain.heightAt(at(p, 0, q)[0], at(p, 0, q)[2]) - 1), at(p * 1.3, 0, q * 1.3)[2]]], [0.55, 0.6], { sides: 5, back: look.wall }); }
    box(w, l, low, tall * 0.42, look.wall, look.trim);
    // A roof steep at the ridge and flaring at the eaves, its ridge rising to both ends.
    for (const e of [-1, 1]) { const q = [-1, -0.5, 0, 0.5, 1], ridge = q.map((v) => at(0, tall * (1 + 0.16 * v * v), v * l * 1.22)), mid = q.map((v) => at(e * w * 0.52, tall * 0.64, v * l * 1.2)), eave = q.map((v) => at(e * w * 1.42, tall * 0.36, v * l * 1.2)); const o = e > 0 ? [ridge, mid, eave] : [mid, ridge, mid]; if (e > 0) { b.sheet(mid, ridge, { back: roof, edge: roof, under: look.wall }); b.sheet(eave, mid, { back: look.trim, edge: roof, under: look.wall }); } else { b.sheet(ridge, mid, { back: roof, edge: roof, under: look.wall }); b.sheet(mid, eave, { back: roof, edge: look.trim, under: look.wall }); } void o; }
    for (const q of [-1, 1]) b.sheet([at(-w * 0.95, tall * 0.42, q * l), at(0, tall * 0.42, q * l), at(w * 0.95, tall * 0.42, q * l)], [at(-w * 0.95, tall * 0.42, q * l), at(0, tall * 0.98, q * l), at(w * 0.95, tall * 0.42, q * l)], { back: look.wall, edge: look.trim });
    for (const [a, q] of [[w + 0.12, 0], [w + 0.12, -l * 0.55], [w + 0.12, l * 0.55], [-w - 0.12, 0], [-w - 0.12, -l * 0.55], [-w - 0.12, l * 0.55]]) b.sheet([at(a, tall * 0.3, q - 0.8), at(a, tall * 0.3, q + 0.8)], [at(a, tall * 0.12, q - 0.8), at(a, tall * 0.12, q + 0.8)], { back: 0xfff6dc, move: () => LAMP });
    put.push([x, y, z]);
  };
  house(home.x, home.z, home.luck * 6.28, 7, 15, 19, look.roofs[0]);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996 + home.luck * 9, d = 27 + 15 * Math.sqrt(i) + r.range(-3, 3), x = home.x + Math.cos(a) * d, z = home.z + Math.sin(a) * d;
    if (deck === null && Math.abs(terrain.heightAt(x, z) - home.y) > 16) continue;
    if (deck !== null && terrain.heightAt(x, z) > deck - 2) continue;
    house(x, z, a + r.range(-0.3, 0.3), r.range(3.8, 5), r.range(5.4, 8.5), r.range(10.5, 14.5), look.roofs[i % 3]);
  }
  for (let i = 1; i < put.length; i++) { // each to the nearest before it, by a walk or a path
    const [x, y, z] = put[i]; let to = put[0]; for (let k = 0; k < i; k++) if (Math.hypot(put[k][0] - x, put[k][2] - z) < Math.hypot(to[0] - x, to[2] - z)) to = put[k];
    const l = Math.hypot(to[0] - x, to[2] - z), nx = (-(to[2] - z) / l) * 1.5, nz = ((to[0] - x) / l) * 1.5, q = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const px = x + (to[0] - x) * t, pz = z + (to[2] - z) * t; return [px, deck === null ? terrain.heightAt(px, pz) + 0.8 : deck - 0.2, pz]; });
    b.sheet(q.map(([a, h, c]) => [a - nx, h, c - nz]), q.map(([a, h, c]) => [a + nx, h, c + nz]), { back: look.wall, under: look.wall });
    if (i % 3 === 0) { const [a, h, c] = q[2]; b.tube([[a + nx, h - 1, c + nz], [a + nx, h + 6, c + nz]], [0.22, 0.16], { sides: 4, back: look.wall }); b.tube([[a + nx, h + 5.6, c + nz], [a + nx, h + 7, c + nz]], [0.8, 0.8], { sides: 6, back: 0xfff6dc, move: () => LAMP }); }
  }
  const [mx, my, mz] = [home.x + 14, spot(home.x + 14, home.z + 10), home.z + 10], fly = (p) => [0, 0, Math.max(0, (p.x - mx) / 16), 0];
  b.tube([[mx, my - 3, mz], [mx, my + 40, mz]], [0.7, 0.3], { sides: 6, back: look.trim });
  const xs = [0, 4, 8, 12, 16]; b.sheet(xs.map((x) => [mx + x, my + 39, mz]), xs.map((x) => [mx + x, my + 39 - 8 + x * 0.42, mz]), { back: look.flag, move: fly });
}
const boat = () => {
  const b = body(), z = [-6, -4.6, -1, 3, 6, 8.2];
  b.tube(z.map((v, i) => [0, [1.2, 0.9, 0.7, 0.8, 1.3, 2.4][i], v]), [[1, 0.6], [1.7, 1.1], [2.2, 1.3], [1.8, 1.2], [0.9, 0.8], [0.15, 0.2]], { sides: 8, back: 0xb88a58, belly: 0x5a3a26 });
  b.tube([[0, 1, 0.8], [0, 19, 0.2]], [0.24, 0.12], { sides: 5, back: 0x6a4a34 });
  const h = [2.6, 7, 12, 18]; b.sheet(h.map((y) => [0, y, 0.7]), h.map((y, i) => [[2.4, 3, 2.2, 0.2][i], y - 0.4, [-7.6, -6.6, -4, -0.4][i]]), { back: 0xfcf8ec, edge: 0xf0e2c4 }); b.sheet([[0, 16.5, 0.9], [0.9, 9, 1.6], [0.5, 2.8, 1.4]], [[0, 16.4, 1], [1.4, 8, 4.4], [0.2, 2.8, 7.8]], { back: 0xfcf8ec, edge: 0x58b0d0 });
  return b.finish();
};
/** A slow freight liner, 1 long, for a city's upper air. */
const liner = () => {
  const b = body(), z = [-0.5, -0.46, -0.3, 0.1, 0.34, 0.46, 0.5];
  b.tube(z.map((v, i) => [0, [0, 0, 0, 0, 0.004, 0.008, 0.01][i], v]), [[0.03, 0.02], [0.06, 0.05], [0.085, 0.066], [0.09, 0.07], [0.075, 0.056], [0.036, 0.026], [0.006, 0.006]], { sides: 14, back: 0xe4e8ec, belly: 0x6a7684 });
  for (const s of [-1, 1]) { b.sheet([[s * 0.07, 0, 0.12], [s * 0.26, 0.012, -0.12]], [[s * 0.07, 0, -0.22], [s * 0.26, 0.012, -0.22]], { back: 0xb8c4d0, under: 0x5a6674 }); b.tube([[s * 0.17, -0.016, -0.26], [s * 0.17, -0.016, -0.16], [s * 0.17, -0.016, -0.04]], [0.02, 0.027, 0.012], { sides: 8, back: 0x8a96a4 }); for (let i = 0; i < 9; i++) { const q = 0.3 - i * 0.07; b.sheet([[s * 0.0905, 0.02, q], [s * 0.0905, 0.02, q - 0.03]], [[s * 0.091, 0.008, q], [s * 0.091, 0.008, q - 0.03]], { back: 0xeaf4ff, move: () => LAMP }); } }
  b.sheet([[0, 0.06, -0.28], [0, 0.18, -0.46]], [[0, 0.06, -0.46], [0, 0.17, -0.52]], { back: 0x3a7ac8 });
  return b.finish();
};
const LIT = 'varying float vLamp;', LIT_GLOW = 'totalEmissiveRadiance += vec3(0.62, 0.6, 0.48) * vLamp;';
const GOING = `attribute vec4 aRound; attribute vec4 aGo; void goAt(float lag, out vec3 at, out vec3 way) { float a = aGo.x + aGo.y * uTime - lag * sign(aGo.y) / aRound.w; vec2 o = vec2(cos(a), sin(a)); at = vec3(aRound.x + o.x * aRound.w, aRound.y, aRound.z + o.y * aRound.w); way = vec3(-o.y, 0.0, o.x) * sign(aGo.y); }`;
export function createFolk({ terrain, seed, shared }) {
  const { biome, liquid } = terrain.plan, look = LOOKS[biome], group = new THREE.Group(), gone = [], city = biome === 'city';
  if (!look && !city) return null;
  const r = createRng(seed).fork('folk'), places = [];
  if (look) {
    const level = liquid?.level ?? 0;
    const spots = homes(terrain, seed, 'folk', { cell: 900, off: 170, tries: 60, round: 56, fits: (x, z, y, rough) => (biome === 'ocean' ? y < level - 1.5 && y > level - 24 && rough < 26 : rough < 20) }).near(0, 0, look.places, 2300);
    const b = body();
    for (const h of spots) { build(b, terrain, h, look, biome === 'ocean' ? level + 5 : null); places.push({ ...h, radius: 95 }); }
    if (spots.length) {
      const geometry = b.finish(); geometry.instanceCount = 1;
      const material = living(shared, { name: 'folk', options: { side: THREE.DoubleSide }, pars: LIT, place: 'vLamp = limb.w; vec3 objectNormal = normal; vec3 transformed = position; transformed.z += limb.z * 1.6 * sin(uTime * 3.0 - limb.z * 6.0);', glowPars: LIT, glow: LIT_GLOW });
      const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.receiveShadow = mesh.castShadow = true; group.add(mesh); gone.push(geometry, material);
    }
  }
  const rounds = [];
  if (biome === 'ocean') for (const h of places) for (let i = 0, t = 0; i < 7 && t < 60; t++) {
    const R = r.range(70, 260), x = h.x + r.range(-160, 160), z = h.z + r.range(-160, 160);
    if (![...Array(12).keys()].every((k) => terrain.heightAt(x + Math.cos(k * 0.524) * R, z + Math.sin(k * 0.524) * R) < liquid.level - 2)) continue;
    rounds.push([x, liquid.level, z, R, r.range(0, 6.28), (r.range(0, 1) > 0.5 ? 1 : -1) * (r.range(8, 12) / R), r.range(1, 1.5), i]); i++;
  }
  if (city) for (let i = 0; i < 12; i++) { const R = r.range(420, 1200); rounds.push([r.range(-600, 600), terrain.mean + 250 + i * 22, r.range(-500, 500), R, r.range(0, 6.28), (i % 2 ? 1 : -1) * (30 / R), r.range(90, 170), i]); }
  if (rounds.length) {
    const going = (g) => { each(g, 'aRound', rounds.length, 4, (i) => rounds[i]); each(g, 'aGo', rounds.length, 4, (i) => rounds[i].slice(4)); return g; };
    const geometry = going(city ? liner() : boat());
    const material = living(shared, { name: `craft ${city}`, options: { side: THREE.DoubleSide }, pars: `${LIT} ${GOING}`, glowPars: LIT, glow: LIT_GLOW,
      place: `vLamp = limb.w; vec3 at, way; goAt(0.0, at, way); vec3 s = normalize(cross(vec3(0.0, 1.0, 0.0), way)), u = vec3(0.0, 1.0, 0.0); ${city ? '' : 'float rock = 0.07 * sin(uTime * 1.3 + aGo.w * 2.0) + 0.1; u = normalize(u + s * rock); s = normalize(cross(u, way)); at.y += 0.5 * sin(uTime * 1.1 + aGo.w);'} mat3 turn = mat3(s, u, way); vec3 objectNormal = turn * normal; vec3 transformed = at + turn * position * aGo.z;` });
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; group.add(mesh); gone.push(geometry, material);
    if (!city) { // their wakes, curving behind them
      const w = body(), n = 14, zs = Array.from({ length: n }, (_, i) => i / (n - 1)); w.sheet(zs.map((t) => [-1, 0, t]), zs.map((t) => [1, 0, t]), { back: 0xffffff }); const wake = going(w.finish());
      const foam = living(shared, { name: 'wakes', options: { transparent: true, depthWrite: false }, uniforms: { uSlow: { value: slowNoise() } }, pars: `varying vec2 vFoam; ${GOING}`, glowPars: 'varying vec2 vFoam; uniform sampler2D uSlow;',
        place: 'vec3 at, way; goAt(position.z * 95.0 * aGo.z - 5.0 * aGo.z, at, way); vec3 s = normalize(cross(vec3(0.0, 1.0, 0.0), way)); vec3 objectNormal = vec3(0.0, 1.0, 0.0); vec3 transformed = at + s * position.x * (2.0 + 15.0 * position.z) * aGo.z + vec3(0.0, 0.4, 0.0); vFoam = vec2(position.x, position.z);',
        glow: 'float f = texture2D(uSlow, vec2(vFoam.x * 0.2, vFoam.y * 0.9 + uTime * 0.05)).g, arm = smoothstep(0.55, 0.85, abs(vFoam.x)) * (1.0 - smoothstep(0.88, 1.0, abs(vFoam.x))), mid = 1.0 - smoothstep(0.0, 0.35, abs(vFoam.x)); diffuseColor.a = (arm * 0.85 + mid * 0.5 * (1.0 - vFoam.y)) * pow(max(1.0 - vFoam.y, 0.0), 0.8) * smoothstep(0.2, 0.6, f + 0.3); totalEmissiveRadiance = vec3(0.3);' });
      const m = new THREE.Mesh(wake, foam); m.frustumCulled = false; m.renderOrder = -3.4; group.add(m); gone.push(wake, foam);
    }
  }
  return { group, places, rounds, dispose() { for (const g of gone) g.dispose(); } };
}
