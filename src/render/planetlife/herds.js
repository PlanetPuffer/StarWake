// Herds: beasts that graze in a drift, or walk in a long line, and run from you as you come low. A herd is one point walked by the
// processor (where it heads, how afraid it is); every beast of it is placed, turned to the slope and stepped by the shader, over the
// ground's own heights round its home. Their long shadows are the same beasts laid flat along the sun: one more draw.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { body, each, homes, living, slots, slowNoise } from './living.js';

const SIDE = 65, CELL = 10; // a home's heights: this many a side, as far apart as the drawn ground's own corners
const HALF = ((SIDE - 1) * CELL) / 2;

/** A grazing beast, head to +z, `H` high at the shoulder: `leg` how long its legs, `neck` how long and `rise` how high it holds it. */
function beast({ L, H, leg, girth, hump = 0, neck, rise, coat, belly, face, horns, sail = 0, shag = 0, rump = coat }) {
  const b = body(), hip = H * leg, mid = hip + girth * 0.8, still = () => [0, 0, 0, 0], nod = (p) => [0, 0, Math.max(0, p.z - L * 0.3) / L, 0];
  b.tube([[0, mid - girth * 0.1, -L * 0.5], [0, mid + girth * 0.1, -L * 0.42], [0, mid, -L * 0.2], [0, mid + hump * 0.3, L * 0.08], [0, mid + hump * 0.5, L * 0.28], [0, mid + hump * 0.2, L * 0.42]],
    [[girth * 0.2, girth * 0.25], [girth * 0.62, girth * 0.75], [girth * 0.8, girth * 0.88], [girth * 0.88, girth + hump * 0.4], [girth * 0.78, girth + hump * 0.55], [girth * 0.45, girth * 0.6]], { sides: 10, back: [rump, rump, coat, coat, coat, coat], belly, move: still });
  if (shag) for (const s of [-1, 1]) b.sheet([-0.42, -0.2, 0.1, 0.36].map((z) => [s * girth * 0.84, mid, z * L]), [-0.42, -0.2, 0.1, 0.36].map((z, i) => [s * girth * 0.95, mid - girth - shag * (i % 2 ? 1 : 0.75), z * L]), { back: coat, edge: belly });
  const n0 = [0, mid + hump * 0.35, L * 0.36], n1 = [0, mid + rise * 0.55, L * 0.36 + neck * 0.55], n2 = [0, mid + rise, L * 0.36 + neck], k = girth;
  b.tube([n0, n1, n2], [[k * 0.5, k * 0.66], [k * 0.34, k * 0.46], [k * 0.27, k * 0.36]], { back: coat, belly, move: nod });
  const hd = [0, n2[1] - k * 0.05, n2[2]];
  b.tube([[0, hd[1] + k * 0.12, hd[2] - k * 0.3], [0, hd[1] + k * 0.1, hd[2] + k * 0.15], [0, hd[1] - k * 0.2, hd[2] + k * 0.75], [0, hd[1] - k * 0.38, hd[2] + k * 1.15]], [[k * 0.24, k * 0.24], [k * 0.36, k * 0.4], [k * 0.26, k * 0.28], [k * 0.14, k * 0.15]], { back: face, belly: face, move: nod });
  if (horns) for (const s of [-1, 1]) b.tube(horns.map(([x, y, z]) => [s * x * k, hd[1] + y * k, hd[2] + z * k]), horns.map((_, i) => k * 0.15 * (1 - i / horns.length) + 0.03), { sides: 5, back: 0xe6dcc4, belly: 0xb8a888, move: nod });
  if (sail) { const zs = [-0.38, -0.2, 0, 0.2, 0.36]; b.sheet(zs.map((z) => [0, mid + girth * 0.7, z * L]), zs.map((z, i) => [0, mid + girth * 0.8 + sail * [0.25, 0.8, 1, 0.85, 0.3][i], z * L - 0.6]), { back: coat, edge: face }); }
  b.tube([[0, mid + girth * 0.2, -L * 0.48], [0, mid - girth * 0.2, -L * 0.58], [0, mid - girth * 1.1, -L * 0.62]], [k * 0.12, k * 0.08, k * 0.03], { sides: 5, back: coat });
  // Legs, in a gallop's order; a corner's limb: its turn, how far down the leg it is.
  for (const [x, z, turn] of [[-1, 0.3, 0], [1, 0.3, 0.9], [-1, -0.36, 3.4], [1, -0.36, 4.2]]) {
    const X = x * girth * 0.5, Z = z * L, fore = z > 0 ? 1 : -1, move = (p) => [turn, Math.min(1, Math.max(0, 1 - p.y / hip)), 0, 0];
    b.tube([[X * 0.9, hip + girth * 0.35, Z], [X, hip * 0.98, Z], [X, hip * 0.5, Z + 0.05 * hip * fore], [X, hip * 0.12, Z - 0.03 * hip], [X, 0, Z + 0.04 * hip]], [[girth * 0.3, girth * 0.42], [girth * 0.24, girth * 0.34], [girth * 0.13, girth * 0.16], girth * 0.1, girth * 0.14], { sides: 6, back: coat, belly: face, move });
  }
  return b.finish();
}
/** The giant of the alien world: a great shelled back on six long legs, its feelers down in the growth. */
function giant() {
  const b = body(), feel = (p) => [0, 0, Math.max(0, 9 - p.y) / 9, 0];
  b.tube([[0, 11.4, -8.5], [0, 12.4, -7], [0, 13.4, -3], [0, 13.8, 1], [0, 13, 5], [0, 11.6, 7.4], [0, 11, 8.4]], [[0.5, 0.3], [3.2, 1.6], [4.9, 2.9], [5.3, 3.3], [4.4, 2.7], [2.2, 1.6], [0.8, 0.8]], { sides: 14, back: 0x3f7f74, belly: 0x6a3f78 });
  for (let i = 0; i < 6; i++) { const z = -5.5 + i * 2.1, h = 16.2 + 0.9 * Math.sin(i * 1.1); b.tube([[0, h - 1.2, z], [0, h + 1.1, z - 0.7], [0, h + 1.9, z - 1.8]], [[0.8, 0.9], [0.4, 0.5], [0.08, 0.1]], { sides: 6, back: 0x9adcc4, belly: 0x3f7f74 }); }
  b.tube([[0, 11.6, 7], [0, 11.2, 9.6], [0, 9.8, 11.8], [0, 8.6, 12.8]], [[1.5, 1.4], [1.2, 1.2], [1.0, 0.9], [0.4, 0.4]], { back: 0x5a4a7c, belly: 0x8a6a9c, move: feel });
  for (const [x, z] of [[-0.6, 12.4], [0, 13], [0.6, 12.4]]) b.tube([[x, 9, z], [x * 1.8, 5, z + 1], [x * 2.6, 0.8, z + 0.6]], [0.3, 0.2, 0.06], { sides: 5, back: 0x9adcc4, move: feel });
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) {
    const Z = -5 + i * 4.8, move = (p) => [i * 2.1 + (x > 0 ? Math.PI : 0), Math.min(1, Math.max(0, 1 - p.y / 11)), 0, 0];
    b.tube([[x * 3.4, 11.6, Z], [x * 6.2, 13, Z + 0.4], [x * 7, 6.4, Z + 0.2], [x * 6.6, 1, Z], [x * 6.7, 0, Z + 0.3]], [[0.9, 0.9], [0.66, 0.7], [0.4, 0.44], [0.3, 0.3], [0.7, 0.5]], { sides: 7, back: 0x4a6a7c, belly: 0x3a2a4c, move });
  }
  return b.finish();
}
const SWEPT = [[0.16, 0.3, 0], [0.75, 0.75, -0.3], [1.15, 1.45, -0.1], [1.05, 2.2, 0.35]], CURLED = [[0.2, 0.25, 0], [0.95, 0.2, -0.1], [1.35, 0.55, 0.4], [1.2, 1.05, 0.8]];
/** Per planet: the beast; how many herds near you and of how many; how far apart they stand; how fast they walk and run (`line`: round a wide ring, one behind another). */
const HERDS = {
  rocky: { draw: () => beast({ L: 11, H: 9, leg: 0.52, girth: 2.3, hump: 1.7, neck: 3.4, rise: 1.6, coat: 0x7d5c3e, belly: 0xd8c49c, face: 0x3a281e, rump: 0xf4ecd8, horns: SWEPT }), herds: 6, of: 38, wide: 46, walk: 1.4, run: 36, step: 9, size: [1.0, 1.5], rough: 44, dust: 0xb0a488 },
  ocean: null,
  ice: { draw: () => beast({ L: 12, H: 9, leg: 0.42, girth: 3.0, hump: 2.2, neck: 2.4, rise: -0.2, coat: 0x86644a, belly: 0x3a2820, face: 0x2a1e1a, rump: 0xc8b8a4, horns: CURLED, shag: 1.6 }), herds: 5, of: 44, line: 200, gap: 21, walk: 7, run: 30, step: 9, size: [1.0, 1.45], rough: 60, dust: 0xf4f8ff },
  desert: { draw: () => beast({ L: 13, H: 17, leg: 0.66, girth: 2.5, hump: 0.6, neck: 5.5, rise: 9, coat: 0x8a4e30, belly: 0xe8cfa4, face: 0x5a3020, sail: 4.6 }), herds: 3, of: 24, line: 190, gap: 32, walk: 8, run: 26, step: 15, size: [1.1, 1.7], rough: 40, dust: 0xe4c08c },
  alien: { draw: giant, herds: 4, of: 2, line: 150, gap: 190, walk: 7, run: 9, step: 42, size: [5.0, 6.4], rough: 90, dust: 0x9a7ab0, big: true },
  lava: { draw: () => beast({ L: 12, H: 6, leg: 0.4, girth: 2.4, hump: 0.4, neck: 2.6, rise: -0.4, coat: 0xcabcae, belly: 0x7a6860, face: 0x4a3c38, rump: 0xe4d8cc, sail: 3.2 }), herds: 5, of: 26, wide: 50, walk: 1.2, run: 24, step: 8, size: [1.2, 1.8], rough: 50, dust: 0x6a5c58 },
};
const PLACE = (N) => /* glsl */ `
attribute vec4 aSeat; attribute vec2 aWho; // where it stands in its herd, its turn, its size; which herd, its own luck
uniform vec4 uHerd[${N}], uGait[${N}], uHome[${N}]; uniform highp sampler2D uLand; uniform float uLine; uniform vec4 uStep;
float landAt(vec2 p, int k) {
  vec2 q = clamp((p - uHome[k].xy) / ${CELL}.0, vec2(0.0), vec2(${SIDE - 2}.99)); ivec2 i = ivec2(q), o = ivec2(0, k * ${SIDE}); vec2 f = q - vec2(i);
  float b = texelFetch(uLand, o + i + ivec2(1, 0), 0).r, c = texelFetch(uLand, o + i + ivec2(0, 1), 0).r;
  if (f.x + f.y < 1.0) { float a = texelFetch(uLand, o + i, 0).r; return a + f.x * (b - a) + f.y * (c - a); }
  float d = texelFetch(uLand, o + i + ivec2(1, 1), 0).r; return d + (1.0 - f.x) * (c - d) + (1.0 - f.y) * (b - d);
}
void beastAt(out vec3 at, out mat3 turn, out float size, out float beat, out float haste) {
  int k = int(aWho.x + 0.5); vec4 h = uHerd[k], g = uGait[k]; vec2 p, way = h.zw; haste = g.y;
  if (uLine > 0.0) { float a = (g.x - aSeat.x) / uLine; vec2 o = vec2(cos(a), sin(a)); p = h.xy + o * (uLine + aSeat.y * (0.5 + haste) + 34.0 * sin(a * 3.0 + g.w)); way = normalize(vec2(-o.y, o.x) + o * (0.54 * cos(a * 3.0 + g.w))); }
  else { p = h.xy + aSeat.xy * (1.0 + 0.35 * haste) + (1.0 - haste) * 5.0 * vec2(sin(uTime * 0.11 + aSeat.z * 6.3), cos(uTime * 0.09 + aSeat.z * 9.1)) + haste * 3.0 * vec2(sin(uTime * 0.9 + aSeat.z * 6.3), cos(uTime * 0.7 + aSeat.z * 9.0));
    float a = (aSeat.z - 0.5) * mix(5.0, 0.35, smoothstep(0.05, 0.4, haste)) + 0.4 * sin(uTime * 0.13 + aSeat.z * 20.0) * (1.0 - haste); way = mat2(cos(a), sin(a), -sin(a), cos(a)) * way; }
  vec2 off = p - uShip.xz; float d = length(off), low = 1.0 - smoothstep(60.0, 150.0, uShip.y - landAt(p, k)); // they part before you
  p += off / max(d, 1.0) * uStep.y * low * (1.0 - smoothstep(20.0, 130.0, d));
  for (int n = 0; n < 2; n++) { vec2 g2 = vec2(landAt(p + vec2(8.0, 0.0), k) - landAt(p - vec2(8.0, 0.0), k), landAt(p + vec2(0.0, 8.0), k) - landAt(p - vec2(0.0, 8.0), k)) / 16.0; float s2 = length(g2); p -= g2 / max(s2, 0.01) * clamp(s2 - 0.45, 0.0, 0.8) * 34.0; } // off the steep
  size = aSeat.w * uHome[k].z; float r = uStep.z * aSeat.w, y = landAt(p, k), rise = (landAt(p + way * r, k) - landAt(p - way * r, k)) / (2.0 * r);
  vec3 f = normalize(vec3(way.x, clamp(rise, -0.8, 0.8), way.y)), s = normalize(cross(vec3(0.0, 1.0, 0.0), f)); turn = mat3(s, cross(f, s), f);
  at = vec3(p.x, y, p.y); beat = g.x / (uStep.x * aSeat.w) * 6.2832 + aSeat.z * 40.0;
}
vec3 stepped(vec3 p, float beat, float haste, float walks) {
  float swing = mix(0.24, 0.62, haste) * walks, a = beat + limb.x;
  p.z += sin(a) * swing * limb.y * uStep.w; p.y += max(0.0, cos(a)) * swing * 0.45 * limb.y * uStep.w; p.y += haste * 0.12 * uStep.w * sin(beat);
  p.y -= limb.z * (1.0 - walks) * uStep.w * (0.9 + 0.5 * sin(uTime * 0.8 + aSeat.z * 30.0)); // it grazes
  return p;
}`;
export function createHerds({ terrain, seed, shared, puffs, sunDir, places: folk }) {
  const kind = HERDS[terrain.plan.biome];
  if (!kind) return null;
  const N = kind.herds, count = N * kind.of, geometry = kind.draw(), { liquid } = terrain.plan, group = new THREE.Group();
  geometry.computeBoundingBox(); const tall = geometry.boundingBox.max.y;
  const heights = new Float32Array(SIDE * SIDE * N), land = new THREE.DataTexture(heights, SIDE, SIDE * N, THREE.RedFormat, THREE.FloatType);
  const vec = () => Array.from({ length: N }, () => new THREE.Vector4());
  const uniforms = { uHerd: { value: vec() }, uGait: { value: vec() }, uHome: { value: vec() }, uLand: { value: land }, uLine: { value: kind.line ?? 0 }, uStep: { value: new THREE.Vector4(kind.step * 1.6, kind.big ? 0 : 46, tall * 0.3, kind.big ? 5 : tall * 0.45) } };
  const h = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  each(geometry, 'aSeat', count, 4, (i) => {
    const m = i % kind.of, size = kind.size[0] + (kind.size[1] - kind.size[0]) * h(i, 3), young = !kind.big && h(i, 4) > 0.84 ? 0.55 : 1;
    if (kind.line) return [m * kind.gap * (0.86 + 0.2 * h(i, 5)), (h(i, 1) - 0.5) * 16, h(i, 2), size * young];
    const a = m * 2.39996, d = kind.wide * Math.sqrt((m + 0.6) / kind.of) * (0.8 + 0.4 * h(i, 1)); return [Math.cos(a) * d * 1.35, Math.sin(a) * d * 0.9, h(i, 2), size * young];
  });
  each(geometry, 'aWho', count, 2, (i) => [Math.floor(i / kind.of), h(i, 6)]);
  const pars = PLACE(N), place = 'vec3 at; mat3 turn; float size, beat, haste; beastAt(at, turn, size, beat, haste); vec3 local = stepped(position, beat, haste, uLine > 0.0 ? 1.0 : smoothstep(0.03, 0.2, haste));';
  const material = living(shared, { name: `herd ${N}`, pars: kind.big ? `${pars} varying vec3 vSkin;` : pars, uniforms: { ...uniforms, uSlow: { value: slowNoise() } }, place: `${place} ${kind.big ? 'vSkin = position;' : ''} vec3 objectNormal = turn * normal; vec3 transformed = at + turn * local * size;`, options: { side: THREE.DoubleSide },
    glowPars: kind.big ? 'varying vec3 vSkin; uniform sampler2D uSlow;' : '',
    glow: kind.big ? `vec2 q = vSkin.xz + vSkin.y * 0.4; float plate = texture2D(uSlow, q / 34.0).g, spot = smoothstep(0.62, 0.7, texture2D(uSlow, q / 52.0 + 0.4).g) * smoothstep(9.0, 12.0, vSkin.y);
      diffuseColor.rgb *= 0.55 + 0.9 * plate; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.12, 0.34), 0.55 * smoothstep(0.5, 0.75, texture2D(uSlow, q / 90.0).r)); totalEmissiveRadiance += vec3(0.16, 0.62, 0.5) * spot * (0.65 + 0.35 * sin(uTime * 0.9 + vSkin.z * 0.4)) + vColor.rgb * vColor.g * smoothstep(0.35, 0.6, vColor.g) * 0.8;` : '' });
  const beasts = new THREE.Mesh(geometry, material); beasts.frustumCulled = false;
  // The same laid flat, away from the sun (never longer than four times its height).
  const lean = Math.min(3.2, Math.hypot(sunDir.x, sunDir.z) / Math.max(0.05, sunDir.y)), flat = Math.hypot(sunDir.x, sunDir.z) || 1;
  const dark = radialFog(new THREE.MeshBasicMaterial({ color: 0x06080c, transparent: true, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), fogged = dark.onBeforeCompile;
  dark.onBeforeCompile = (s) => { fogged(s); Object.assign(s.uniforms, uniforms, shared, { uLay: { value: new THREE.Vector2((-sunDir.x / flat) * lean, (-sunDir.z / flat) * lean) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec4 uShip; uniform vec2 uLay; attribute vec4 limb;\n${pars}`).replace('#include <begin_vertex>', `${place} vec3 w = turn * local * size; vec2 q = at.xz + w.xz + uLay * max(0.0, w.y); vec3 transformed = vec3(q.x, landAt(q, int(aWho.x + 0.5)) + 0.35, q.y);`); };
  dark.customProgramCacheKey = () => `herd shade ${N}`;
  const shades = new THREE.Mesh(geometry, dark); shades.frustumCulled = false; shades.renderOrder = -3.5;
  group.add(beasts, shades);
  const wet = (x, z) => liquid && terrain.heightAt(x, z) < liquid.level + 2;
  const places = homes(terrain, seed, 'herd', { avoid: folk, cell: 620, off: 200, tries: 14, round: kind.line ?? 100, fits: (x, z, y, rough) => rough < kind.rough && !wet(x, z) && !(kind.line && Array.from({ length: 24 }, (_, a) => terrain.heightAt(x + Math.cos(a * 0.262) * (kind.line + (a % 3 - 1) * 34), z + Math.sin(a * 0.262) * (kind.line + (a % 3 - 1) * 34)) - y).some((h) => Math.abs(h) > kind.rough)) && !(kind.line && [0, 1, 2, 3, 4, 5].some((a) => wet(x + Math.cos(a) * kind.line, z + Math.sin(a) * kind.line))) });
  const held = slots(N), herds = Array.from({ length: N }, () => ({ x: 0, z: 0, dir: 0, speed: 0, gone: 0, fear: 0, size: 0 })), dust = kind.big ? [] : herds.map(() => puffs.slot());
  function settle(i, home, first) {
    const x0 = Math.round(home.x / CELL) * CELL - HALF, z0 = Math.round(home.z / CELL) * CELL - HALF;
    for (let b = 0; b < SIDE; b++) for (let a = 0; a < SIDE; a++) heights[(i * SIDE + b) * SIDE + a] = terrain.heightAt(x0 + a * CELL, z0 + b * CELL);
    land.needsUpdate = true;
    uniforms.uHome.value[i].set(x0, z0, 0, 0);
    Object.assign(herds[i], { x: home.x, z: home.z, dir: home.luck * 6.28, speed: 0, gone: home.luck * 900, fear: 0, size: first ? 1 : 0 });
  }
  return {
    group, herds, held,
    update(time, dt, ship) {
      held.turn(places.near(ship.x, ship.z, N, 1500), settle);
      herds.forEach((o, i) => {
        const home = held.held[i], g = uniforms.uGait.value[i];
        o.size = Math.min(1, Math.max(0, o.size + (home ? dt : -dt) * 1.5));
        uniforms.uHome.value[i].z = o.size;
        if (!home) { dust[i]?.off(); return; }
        const dx = o.x - ship.x, dz = o.z - ship.z, far = Math.hypot(dx, dz) - (kind.line ? kind.line * 0.7 : 0), over = ship.y - home.y;
        const scared = !kind.big && far < 330 && over < 260;
        o.fear = scared ? Math.min(1, o.fear + dt * 1.6) : Math.max(0, o.fear - dt * 0.12);
        o.speed += (kind.walk + (kind.run - kind.walk) * Math.min(1, o.fear * 1.4) - o.speed) * Math.min(1, dt * 1.4);
        o.gone += o.speed * dt;
        if (!kind.line) {
          const out = Math.hypot(o.x - home.x, o.z - home.z), back = Math.atan2(home.z - o.z, home.x - o.x);
          let to = o.fear > 0.1 ? Math.atan2(dz, dx) : o.dir + Math.sin(time * 0.05 + i) * 0.1;
          if (out > 130) to = back;
          const step = terrain.heightAt(o.x + Math.cos(to) * 50, o.z + Math.sin(to) * 50), here = terrain.heightAt(o.x, o.z);
          if (Math.abs(step - here) > 34 || (liquid && step < liquid.level + 3)) to = o.dir + 1.2;
          const turn = Math.atan2(Math.sin(to - o.dir), Math.cos(to - o.dir)); o.dir += Math.max(-1.7 * dt, Math.min(1.7 * dt, turn));
          o.x += Math.cos(o.dir) * o.speed * dt; o.z += Math.sin(o.dir) * o.speed * dt;
        }
        const haste = Math.min(1, Math.max(0, (o.speed - kind.walk) / (kind.run - kind.walk)));
        uniforms.uHerd.value[i].set(o.x, o.z, Math.cos(o.dir), Math.sin(o.dir));
        g.set(o.gone, haste, 0, home.luck * 6.28);
        if (kind.big) return;
        if (haste > 0.12) { const a = (o.gone - 180) / (kind.line || 1) , r = kind.line; dust[i].set({ at: r ? [o.x + Math.cos(a) * r, terrain.heightAt(o.x + Math.cos(a) * r, o.z + Math.sin(a) * r) + 3, o.z + Math.sin(a) * r] : [o.x - Math.cos(o.dir) * 26, terrain.heightAt(o.x, o.z) + 4, o.z - Math.sin(o.dir) * 26], spread: r ? 60 : 44, go: [-Math.cos(o.dir) * 5, 4, -Math.sin(o.dir) * 5], life: 2.6, solid: 0.3 * haste, size: [9, 30], colour: kind.dust }); }
        else dust[i].off();
      });
    },
    dispose() { geometry.dispose(); material.dispose(); dark.dispose(); land.dispose(); },
  };
}
