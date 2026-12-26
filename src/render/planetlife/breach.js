// Great beasts that come up out of the sea, the sand or the lava and go down again: each corner of the body is laid on the arc it swims,
// so it curves over the top as it goes. One draw; where the next comes up is chosen before you, never near a site.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { body, each, living } from './living.js';

/** A long swimmer, head to +z, `L` long: slate over a pale grooved belly, long fins, a ridge, wide flukes. */
function swimmer({ L, girth, back, belly, fin, ridge = 1, plates = 0 }) {
  const b = body(), z = [-0.5, -0.42, -0.3, -0.12, 0.08, 0.24, 0.36, 0.45, 0.5], r = [0.1, 0.17, 0.4, 0.78, 1, 0.96, 0.74, 0.42, 0.1];
  b.tube(z.map((v, i) => [0, girth * [0.1, 0.1, 0.05, 0, 0, 0, -0.04, -0.12, -0.18][i], v * L]), r.map((v, i) => [v * girth * (i > 5 ? 0.92 : 1), v * girth * (i < 2 ? 1.3 : 1.02)]), { sides: 16, back, belly });
  for (const s of [-1, 1]) {
    const lead = [[0.7, -0.35, 0.2], [2.0, -0.75, 0.13], [3.3, -0.85, -0.01], [4.0, -0.7, -0.12]], trail = [[0.7, -0.35, 0.06], [1.8, -0.75, 0.0], [2.9, -0.85, -0.1], [3.95, -0.7, -0.14]], on = (p) => [s * p[0] * girth, p[1] * girth, p[2] * L];
    b.sheet((s > 0 ? lead : trail).map(on), (s > 0 ? trail : lead).map(on), { back: fin, under: belly, edge: fin });
    const l2 = [[0, 0.1, -0.44], [1.1, 0.16, -0.5], [2.1, 0.2, -0.575]], t2 = [[0, 0.1, -0.52], [1.0, 0.16, -0.555], [2.1, 0.2, -0.6]]; b.sheet((s > 0 ? l2 : t2).map(on), (s > 0 ? t2 : l2).map(on), { back, under: belly, edge: fin });
    b.tube([[s * girth * 0.86, -girth * 0.1, L * 0.29], [s * girth * 0.88, -girth * 0.1, L * 0.31]], [girth * 0.09, girth * 0.05], { sides: 6, back: 0x101418 });
  }
  const zs = [-0.32, -0.24, -0.16, -0.08, 0.02]; b.sheet(zs.map((v, i) => [0, girth * [0.35, 0.55, 0.72, 0.85, 0.98][i], v * L]), zs.map((v, i) => [0, girth * ([0.35, 0.55, 0.72, 0.85, 0.98][i] + ridge * [0.1, 0.5, 0.75, 0.5, 0.05][i]), (v - 0.03) * L]), { back: fin, edge: fin });
  for (let i = 0; i < plates; i++) { const v = 0.36 - i * (0.62 / plates), w = girth * (1 - 1.6 * Math.max(0, v - 0.2) - 1.3 * Math.max(0, -0.05 - v)); b.tube([[0, w * 0.86, (v + 0.035) * L], [0, w * 1.16, v * L], [0, w * 1.04, (v - 0.05) * L]], [[w * 0.4, w * 0.12], [w * 0.72, w * 0.16], [w * 0.3, w * 0.05]], { sides: 7, back: fin, belly: back }); }
  return b.finish();
}
/** Per planet: the beast; its size; how high and how far it leaps; how fast; how many go together; seconds between; how far off; what it throws up. */
const KINDS = {
  ocean: { draw: () => swimmer({ L: 62, girth: 7.5, back: 0x22384a, belly: 0xe4ecec, fin: 0x16242f }), leaps: [[36, 42, 1.0], [2.6, 40, 0.8], [30, 38, 0.8], [3.2, 42, 0.9]], pods: 3, speed: 25, every: 4.2, far: [220, 620], throws: 0xf6fbff, spray: 1, deep: 14 },
  desert: { draw: () => swimmer({ L: 190, girth: 19, back: 0xa06a3e, belly: 0xe2c090, fin: 0x6a3c22, ridge: 1.7, plates: 11 }), leaps: [[34, 110, 1], [22, 120, 0.8]], pods: 1, speed: 38, every: 9, far: [480, 900], throws: 0xe2ba84, spray: 2.6 },
  lava: { draw: () => swimmer({ L: 84, girth: 11, back: 0x3a302e, belly: 0xffa040, fin: 0x1c1616, ridge: 1.3, plates: 8 }), leaps: [[17, 46, 1], [13, 50, 0.8]], pods: 1, speed: 17, every: 4.5, far: [240, 700], throws: 0xffb060, spray: 1, deep: 4, glow: true },
};
export function createBreach({ terrain, seed, shared, puffs }) {
  const kind = KINDS[terrain.plan.biome];
  if (!kind) return null;
  const N = 4, count = N * kind.pods, geometry = kind.draw(), { liquid } = terrain.plan, L = geometry.attributes.position.array.reduce((m, v, i) => (i % 3 === 2 ? Math.max(m, v) : m), 0) * 2, vec = () => Array.from({ length: N }, () => new THREE.Vector4());
  const uniforms = { uGo: { value: vec() }, uArc: { value: vec() } };
  each(geometry, 'aPod', count, 4, (i) => { const m = Math.floor(i / N), s = Math.sin(i * 91.7) * 43758.5; return [m * (m % 2 ? 30 : -27), m * 26, 1 - 0.18 * m + 0.1 * (s - Math.floor(s)), i % N]; });
  const material = living(shared, { name: `breach ${kind.glow ? 'glow' : ''}`, uniforms, options: { side: THREE.DoubleSide },
    pars: `attribute vec4 aPod; uniform vec4 uGo[${N}], uArc[${N}];`,
    place: `int k = int(aPod.w + 0.5); vec4 go = uGo[k], arc = uArc[k]; float big = arc.w * aPod.z, s = go.w - aPod.y + position.z * big, lone = aPod.y > 0.0 && arc.y > arc.z * 0.5 ? 0.0 : 1.0;
      float top = arc.y * mix(1.0, 0.85, fract(aPod.z * 7.0)), y = top * (1.0 - s * s / (arc.z * arc.z)), slope = -2.0 * top * s / (arc.z * arc.z); float roll = arc.y > arc.z * 0.5 ? 0.9 * smoothstep(-0.3, 1.0, (go.w - aPod.y) / arc.z) : 0.0;
      vec3 way = vec3(cos(go.z), 0.0, sin(go.z)), f = normalize(way + vec3(0.0, slope, 0.0)), sd = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, sd); float c = cos(roll), r = sin(roll); vec3 s2 = sd * c + u * r; u = u * c - sd * r; mat3 turn = mat3(s2, u, f);
      vec3 objectNormal = turn * normal; vec3 transformed = vec3(go.x, arc.x + y, go.y) + way * s + normalize(cross(vec3(0.0, 1.0, 0.0), way)) * aPod.x + (s2 * position.x + u * position.y) * big * lone;`,
    glow: kind.glow ? 'totalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * smoothstep(0.3, 0.8, vColor.r) * 0.9;' : '' });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false;
  const whales = Array.from({ length: N }, () => ({ s: 1e9, end: 0 })), rise = whales.map(() => puffs.slot()), fall = whales.map(() => puffs.slot());
  let next = 1.5, n = 0;
  const level = liquid?.level;
  const good = (x, z) => terrain.pads.every((p) => Math.hypot(p.x - x, p.z - z) > p.radius + 90) && (liquid ? terrain.heightAt(x, z) < level - kind.deep : true);
  /** The next to come up: before you, to one side or the other, going across your way. */
  function call(k, ship) {
    const r = createRng(seed).fork(`breach ${n++}`), [high, half, size] = kind.leaps[(n - 1) % kind.leaps.length];
    for (let t = 0; t < 14; t++) {
      const a = Math.atan2(ship.vz, ship.vx) + (n % 2 ? 1 : -1) * r.range(0.04, 0.75), d = r.range(...kind.far), x = ship.x + ship.vx * 1.5 + Math.cos(a) * d, z = ship.z + ship.vz * 1.5 + Math.sin(a) * d, way = a + (r.range(0, 1) > 0.5 ? 1 : -1) * r.range(1.1, 1.9), c = Math.cos(way) * half, s = Math.sin(way) * half;
      if (![-1.2, 0, 1.2].every((q) => good(x + c * q, z + s * q))) continue;
      const y = liquid ? level : terrain.heightAt(x, z); // (over sand it must be near level)
      if (!liquid && [-1, 1].some((q) => Math.abs(terrain.heightAt(x + c * q, z + s * q) - y) > 16)) continue;
      const from = -half - (L / 2) * size;
      Object.assign(whales[k], { x, z, way, y, high, half, size, s: from, end: half + (L / 2) * size + kind.pods * 28, up: false, down: false });
      uniforms.uArc.value[k].set(y, high, half, size);
      return true;
    }
    return false;
  }
  return {
    mesh, whales, call,
    update(time, dt, ship) {
      next -= dt;
      if (next < 0) { const k = whales.findIndex((w) => w.s > w.end); next = k >= 0 && call(k, ship) ? kind.every : 0.5; }
      whales.forEach((w, k) => {
        if (w.s > w.end) { uniforms.uArc.value[k].w = 0; if (w.s < 1e8 && w.s > w.end + 90) { rise[k].off(); fall[k].off(); w.s = 1e9; } else w.s += kind.speed * dt; return; }
        w.s += kind.speed * w.size ** 0.3 * dt;
        uniforms.uGo.value[k].set(w.x, w.z, w.way, w.s);
        const c = Math.cos(w.way), s = Math.sin(w.way), big = kind.spray * w.size, far = (L / 2) * w.size, leap = w.high > w.half * 0.5;
        const at = (q) => { const x = w.x + c * q, z = w.z + s * q; return [x, liquid ? w.y : terrain.heightAt(x, z), z]; };
        if (!w.up && w.s + far > -w.half) { w.up = true; rise[k].set({ at: at(-w.half), spread: 9 * big, go: [c * 5, leap ? 26 : 13, s * 5], fall: 20, fan: 9 * big, born: time, life: liquid ? 2.6 : 4.2, solid: 0.85, size: [6 * big, 24 * big], glow: kind.glow ? 0.9 : 0, colour: kind.throws }); }
        if (!w.down && w.s + far > w.half * 0.98) { w.down = true; fall[k].set({ at: at(w.half + 4), spread: 14 * big, go: [0, leap ? 34 : 15, 0], fall: 23, fan: 13 * big, born: time + 0.1, life: liquid ? 3.2 : 4.6, solid: 0.95, size: [8 * big, 34 * big], glow: kind.glow ? 0.9 : 0, colour: kind.throws }); }
      });
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
