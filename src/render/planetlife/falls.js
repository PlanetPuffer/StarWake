// Water down the cliffs of a rocky planet: a stream from a spring with higher ground behind it, on as water runs over that ground (runs.js), over one great drop
// at least, and into a river or a pool of its own. Never by a target, over a road or through a rock; where no such run is found there is none.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { createHomes, createSlots, drawnGround } from './land.js';
import { letGo, slowNoise } from './living.js';
import { createPuffs } from './puffs.js';
import { runOf } from './runs.js';

/** One in a square of `apart` at most, `near` shown; how high its drop is, within how much of its way; how wide it is; how far its foot is from a target's ground, and the rest of it; how much higher the land behind its spring is, within how far; how deep its pool, of how many of the ground's corners at most; how far from its foot all of it lies. */
export const FALLS = Object.freeze({ apart: 900, near: 2, drop: [38, 105], within: 45, wide: [5, 8.5], off: 120, along: 70, behind: 14, back: 45, pool: 3.5, corners: 110, reach: 240 });
const SEEN = { reach: 1100, fade: 250 }, SPRINGS = 12, OVER = 0.5; // …springs tried in a square, and how far over the drawn ground it runs
const SLOW = 7, FAST = 34;                                      // how fast it goes on the level and falling
const VERTEX = /* glsl */ `
attribute vec4 run; varying vec4 vRun;
#include <fog_pars_vertex>
void main() { vRun = run; vec4 mvPosition = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uSlow; uniform float uLifeTime, uShare; uniform vec3 uLit; varying vec4 vRun; // across it; how long the water has run to here; how steeply it falls; its depth in a pool, or -1
#include <fog_pars_fragment>
void main() {
  float gone = vRun.y - uLifeTime, a = texture2D(uSlow, vec2(vRun.x * 0.11, gone * 0.23)).g, b = texture2D(uSlow, vec2(vRun.x * 0.31 + 0.4, gone * 0.61)).g, still = step(0.0, vRun.w), falls = vRun.z * (1.0 - still);
  vec3 deep = vec3(0.05, 0.15, 0.19); float white = mix(smoothstep(0.62, 0.86, b) * 0.6, 0.45 + 0.55 * smoothstep(0.3, 0.7, 0.5 * (a + b)), falls);
  float edge = 1.0 - smoothstep(0.55, 1.0, abs(vRun.x) + 0.7 * (b - 0.5) * (0.35 + 0.65 * falls)), solid = edge * mix(0.8, 0.45 + 0.6 * a, falls);
  float rim = smoothstep(0.0, 1.2, vRun.w); solid = mix(solid, rim * 0.82, still); white = mix(white, (1.0 - smoothstep(0.1, 0.9, vRun.w)) * 0.5 * b, still);
  gl_FragColor = vec4(uLit * mix(deep, vec3(0.96), white), solid * uShare);
  if (gl_FragColor.a < 0.004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** `points` with their corners cut, twice. */
function rounded(points) {
  let way = points;
  for (let k = 0; k < 2; k++) way = [way[0], ...way.slice(1).flatMap((q, i) => { const p = way[i]; return [0.25, 0.75].map((t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t })); }), way[way.length - 1]];
  return way;
}
/** The highest drop on `points` within `within` of its way: `{ drop, top, foot }`, the last two its ends. */
export function dropOf(points, within = FALLS.within) {
  let best = { drop: 0, top: 0, foot: 0 };
  for (let i = 0; i < points.length; i++) for (let j = i + 1, far = 0; j < points.length; j++) {
    far += Math.hypot(points[j].x - points[j - 1].x, points[j].z - points[j - 1].z);
    if (far > within) break;
    if (points[i].y - points[j].y > best.drop) best = { drop: points[i].y - points[j].y, top: i, foot: j };
  }
  return best;
}

/** The stream from the spring at (x, z), `wide` across: `{ points: [{ x, z, y, bed }], fall, pool, ends, wide }`, or null. A generator that yields as it reads the land. */
export function* layFall(terrain, x, z, wide, { fought, barsNear, thingsNear, cut }) {
  const spring = terrain.heightAt(x, z);
  let behind = -Infinity;
  for (let k = 0; k < 8; k++) behind = Math.max(behind, terrain.heightAt(x + Math.cos(k * 0.785) * FALLS.back, z + Math.sin(k * 0.785) * FALLS.back));
  yield 9;
  if (behind < spring + FALLS.behind) return null;
  const { ends, points: raw, pool } = yield* runOf(terrain, x, z, { level: terrain.plan.liquid?.level, fill: FALLS.pool });
  if (ends === 'far' || raw.length < 6 || (pool && pool.corners.length > FALLS.corners)) return null;
  const ground = drawnGround(terrain), points = rounded(raw);
  for (const p of points) { const { reads } = ground; p.bed = ground.at(p.x, p.z); yield ground.reads - reads; }
  let y = pool ? pool.level : -Infinity;
  for (let i = points.length - 1; i >= 0; i--) { y = Math.max(y, points[i].bed + OVER); points[i].y = y; if (y - points[i].bed > FALLS.pool + 4) return null; } // (the rounded way must not cut through a wall)
  const fall = dropOf(points);
  if (fall.drop < FALLS.drop[0] || fall.drop > FALLS.drop[1] || fall.top < 3) return null;
  const mid = points[fall.foot];
  if (fought(mid.x, mid.z, FALLS.off)) return null;
  const all = pool ? [...points, ...pool.corners.filter((c) => c.bed < pool.level).map((c) => ({ ...c, y: pool.level }))] : points, far = Math.max(...all.map((p) => Math.hypot(p.x - mid.x, p.z - mid.z)));
  if (far > FALLS.reach || all.some((p) => Math.floor(p.x / FALLS.apart) !== Math.floor(x / FALLS.apart) || Math.floor(p.z / FALLS.apart) !== Math.floor(z / FALLS.apart))) return null; // (its square is its own: land.js around)
  const bars = barsNear(mid.x, mid.z, far + wide, 1);
  if (all.some((p) => fought(p.x, p.z, FALLS.along) || (cut && cut(p.x, p.z, p.bed) < p.bed - 0.02) || bars.some((b) => !(b.from > p.y) && !(b.to < p.y - 1) && Math.hypot(b.x - p.x, b.z - p.z) < b.r + wide / 2))) return null;
  const things = yield* thingsNear(mid.x, mid.z, far + wide, true);
  return all.some((p) => things.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r + wide / 2)) ? null : { points, fall, pool, ends, wide };
}

/** One stream's skin, `{ pos, run, index }`: a strip laid along its way, three across, and its pool, between the ground's own corners. A generator that yields as it reads the land. */
function* skin({ points, pool, wide }, ground) {
  const pos = [], run = [], index = [];
  let time = 0;
  for (const [i, p] of points.entries()) {
    const { reads } = ground, a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], flat = Math.hypot(b.x - a.x, b.z - a.z) || 1, slope = (a.y - b.y) / flat, steep = Math.min(1, Math.max(0, (slope - 0.5) / 0.9));
    if (i) time += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y, p.z - points[i - 1].z) / (SLOW + (FAST - SLOW) * steep);
    const w = (wide / 2) * Math.min(1, 0.25 + i / 7);
    for (const s of [-1, 0, 1]) {
      const x = p.x - ((b.z - a.z) / flat) * s * w, z = p.z + ((b.x - a.x) / flat) * s * w;
      pos.push(x, Math.min(p.y + 1.6, Math.max(p.y - 2 * steep, ground.at(x, z) + OVER)) + (s ? 0 : 0.5 * steep), z);
      run.push(s, time, steep, -1);
    }
    if (i) for (const s of [0, 1]) { const q = (i - 1) * 3 + s; index.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
    yield ground.reads - reads;
  }
  if (pool) {
    const from = pos.length / 3, at = new Map(pool.corners.map((c, i) => [`${c.x},${c.z}`, from + i]));
    for (const c of pool.corners) { pos.push(c.x, pool.level, c.z); run.push(0, c.x * 0.05 + c.z * 0.03, 0, Math.max(0, pool.level - c.bed)); }
    for (const c of pool.corners) { const four = [[0, 0], [10, 0], [0, 10], [10, 10]].map(([i, j]) => at.get(`${c.x + i},${c.z + j}`)); if (four.every((k) => k !== undefined)) index.push(four[0], four[2], four[1], four[1], four[2], four[3]); }
  }
  return { pos, run, index };
}
function geometryOf({ pos, run, index }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('run', new THREE.Float32BufferAttribute(run, 4));
  g.setIndex(index);
  return g;
}

export function createFalls({ terrain, seed, shared, cut, fought, barsNear, thingsNear, takes }) {
  const group = new THREE.Group(), puffs = createPuffs(shared, FALLS.near, { colour: 0xf4f9fc, rise: 3.5, life: 3.2, size: [3, 12] }), none = new THREE.BufferGeometry();
  none.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  none.setAttribute('run', new THREE.Float32BufferAttribute(new Float32Array(12), 4));
  const meshes = Array.from({ length: FALLS.near }, () => {
    const mesh = new THREE.Mesh(none, radialFog(new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSlow: { value: slowNoise() }, uLifeTime: shared.uLifeTime, uLit: shared.uLit, uShare: { value: 0 } },
    })));
    mesh.frustumCulled = false;
    mesh.renderOrder = -3.4; // on the ground, over the shadows there
    return mesh;
  });
  group.name = 'falls';
  group.add(...meshes, puffs.mesh);
  const homes = createHomes(terrain, seed, 'falls', {
    cell: FALLS.apart, round: 60, tries: 20, fought: (x, z) => fought(x, z, FALLS.off),
    likely: (x, z, y, rough) => (y > terrain.mean + 40 && rough > FALLS.drop[0] ? Math.abs(rough - 90) : null),
    *settle({ x, z, rng }) {
      for (let t = 0; t < SPRINGS; t++) {
        const run = yield* layFall(terrain, x + (t ? rng.range(-90, 90) : 0), z + (t ? rng.range(-90, 90) : 0), rng.range(...FALLS.wide), { fought, barsNear, thingsNear, cut });
        if (!run) continue;
        const foot = run.points[run.fall.foot], wet = [...run.points.filter((_, i) => i % 3 === 0).map((p) => ({ x: p.x, z: p.z, r: run.wide / 2 + 5, to: p.y })), ...(run.pool?.corners.filter((c) => c.bed < run.pool.level).map((c) => ({ x: c.x, z: c.z, r: 9, to: run.pool.level })) ?? [])];
        return { x: foot.x, z: foot.z, foot, run, bars: wet, made: yield* skin(run, drawnGround(terrain)) };
      }
      return null;
    },
  });
  takes(homes);
  const shown = new Array(FALLS.near).fill(null);
  group.userData.shown = shown; // (for the films)
  const slots = createSlots(homes, FALLS.near, SEEN, (i, home) => { shown[i] = home; home.skin ??= geometryOf(home.made); home.made = null; meshes[i].geometry = home.skin; }, (i) => { shown[i] = null; meshes[i].geometry = none; puffs.off(i); });
  const skins = new Set();
  return {
    object: group, shown,
    update(dt, ship, budget) {
      slots.follow(dt, ship, budget);
      shown.forEach((home, i) => {
        meshes[i].visible = Boolean(home);
        if (!home) return;
        skins.add(home.skin);
        meshes[i].material.uniforms.uShare.value = slots.size[i];
        puffs.set(i, home.foot.x, home.foot.y + 1, home.foot.z, 5, 0.42 * slots.size[i]);
      });
      puffs.show();
    },
    dispose() { none.dispose(); for (const s of skins) s.dispose(); for (const m of meshes) letGo(m.material); puffs.dispose(); },
  };
}
