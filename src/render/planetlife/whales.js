// Whales: one that leaps, or two or three lying at the surface with their breath over them, now and then and somewhere before you. The way each will
// swim is looked along before it comes: deep water all along it, and no island, rock, wreck, village or boat. The processor swims them; their shader bends them.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { afloat } from './land.js';
import { crowd, letGo, living } from './living.js';
import { createPuffs } from './puffs.js';
import { whale } from './seabodies.js';

/** How long they are; seconds from one whale, or group, to the next; how far off; how far from a target's ground. */
export const WHALES = Object.freeze({ long: [22, 27], calf: 0.6, every: [8, 12], far: [120, 330], off: 160 });
/** A leap: how high the middle of it comes, half of its way over the water, its speed, how far under it comes from and goes to, how deep the sea must be and how far to either side it must be clear. */
export const LEAP = Object.freeze({ high: [8, 11], half: [18, 21], speed: 21, under: 17, deep: 32, room: 15 });
/** Lying there: how many, how fast, for how long, how much of that they take to come up or go down, how far under they come from, how low they lie, and the sea they need, fin to fin of the outermost. */
export const REST = Object.freeze({ of: [2, 3], speed: 3.5, lasts: 14, rise: 3.5, under: 11, lie: 1.3, deep: 17, room: 23 });
const GROUPS = 2, EACH = 3;             // at most so many at once, of so many
const FOES = 220, SPOUT = 160;          // none comes up this near a flying foe, or a waterspout
const TRIES = 3, AGAIN = 0.4;           // places looked at at once, and how soon again when none will do
const SEEN = 500;                       // and none from higher up than this
const HIDDEN = 9;                       // so far under the sea has taken all its colour
const SPLASH = { spread: 3.5, fan: 9, up: 15, fall: 20, life: 2, size: [2.5, 9], solid: 0.9 }, BREATH = { spread: 0.5, fan: 1.6, up: 8, fall: 6, life: 1.7, size: [0.8, 4.5], solid: 0.55 };
const SPLASHES = 2 * GROUPS, FOAM = 0xf6fbff;
const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };

/** The middle of a leaping whale `s` along its way: its height over the sea, how steeply it climbs, and how it bends. */
export const arc = ({ high, half }, s) => { const slope = (-2 * high * s) / half ** 2; return { y: high * (1 - (s / half) ** 2), slope, bend: (2 * high) / half ** 2 / (1 + slope * slope) ** 1.5 }; };

const PLACE = /* glsl */ `float big = aAt.w, bend = aHow.x * big, z = position.z; vec3 local = vec3(position.x, position.y - 0.5 * bend * z * z + 0.05 * sin(aWay.w) * limb.x * limb.x, z);
  float c = cos(aHow.y), s = sin(aHow.y); mat3 turn = standing(); turn = mat3(turn[0] * c + turn[1] * s, turn[1] * c - turn[0] * s, turn[2]); vec3 bent = normalize(vec3(normal.x, normal.y, normal.z + bend * z * normal.y));
  vec3 objectNormal = turn * bent; vec3 transformed = aAt.xyz + turn * local * big; vUnder = aHow.z - transformed.y;`;

export function createWhales({ terrain, seed, shared, fill, fought, barsNear, foesFly, spoutNear, settled }) {
  const { level } = terrain.plan.liquid, geometry = whale(), told = crowd(geometry, GROUPS * EACH), rng = createRng(seed).fork('whales'), group = new THREE.Group();
  const material = living(shared, { name: 'whale', fill, both: 'varying float vUnder;', place: PLACE, glow: `float sunk = 1.0 - smoothstep(0.0, ${HIDDEN.toFixed(1)}, vUnder); diffuseColor.rgb *= sunk; totalEmissiveRadiance *= sunk;` });
  const mesh = new THREE.Mesh(geometry, material), puffs = createPuffs(shared, SPLASHES + EACH, { colour: FOAM }), ends = new Array(SPLASHES + EACH).fill(0);
  mesh.frustumCulled = false;
  group.name = 'whales';
  group.add(mesh, puffs.mesh);
  /** At most `GROUPS` at once: a way `x, z, dir`, how far along it each has gone. Null where there is none. */
  const groups = new Array(GROUPS).fill(null);
  group.userData.groups = groups; // (for the films)
  let next = 3, leaps = rng.next() < 0.5;

  /** Whether all of the way through (x, z) along `dir`, `half` each way, is open sea `deep` down and `room` to either side, far from the fight and from all else there. */
  function clear(x, z, dir, half, { deep, room }) {
    if (fought(x, z, WHALES.off) || foesFly({ x, z }, FOES) || spoutNear(x, z, SPOUT)) return false;
    const reach = half + room;
    if (settled.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + reach) || groups.some((g) => g && Math.hypot(g.x - x, g.z - z) < g.reach + reach + 30)) return false;
    const bars = barsNear(x, z, reach, 40), c = Math.cos(dir), s = Math.sin(dir);
    for (let d = -half; d <= half; d += 8) if (!afloat(terrain, x + c * d, z + s * d, { wide: room, deep, bars })) return false;
    return true;
  }
  /** The next to come up, before you to one side or the other and going across your way. */
  function call(ship) {
    const i = groups.indexOf(null);
    if (i < 0) return false;
    for (let t = 0; t < TRIES; t++) {
      const ahead = Math.atan2(ship.vz, ship.vx) + rng.range(-0.75, 0.75), far = rng.range(...WHALES.far), x = ship.x + ship.vx * 1.5 + Math.cos(ahead) * far, z = ship.z + ship.vz * 1.5 + Math.sin(ahead) * far;
      const dir = ahead + (rng.next() < 0.5 ? 1 : -1) * rng.range(1.1, 1.9), high = rng.range(...LEAP.high), half = rng.range(...LEAP.half), long = rng.range(...WHALES.long);
      const goes = leaps ? half * Math.sqrt(1 + LEAP.under / high) : (REST.speed * REST.lasts) / 2, reach = goes + long / 2 + (leaps ? 0 : 12);
      if (!clear(x, z, dir, reach, leaps ? LEAP : REST)) continue;
      const of = leaps ? 1 : rng.int(...REST.of);
      groups[i] = { leaps, x, z, dir, reach, high, half, goes, s: -goes, t: 0, up: false, down: false, whales: Array.from({ length: of }, (_, k) => ({
        long: long * (k === 0 ? 1 : k === 2 ? WHALES.calf : rng.range(0.85, 1)), side: k === 0 ? 0 : (k === 1 ? 1 : -1) * rng.range(8, 9.5), back: k * rng.range(3, 6), luck: rng.next(), breath: rng.range(REST.rise, REST.rise + 3), beat: rng.range(0, 6) })) };
      leaps = rng.next() < 0.55 ? !leaps : leaps;
      return true;
    }
    return false;
  }
  function burst(i, x, z, kind, big) {
    puffs.burst(i, x, level, z, { ...kind, spread: kind.spread * big, up: kind.up * big ** 0.5 });
    ends[i] = shared.uLifeTime.value + kind.life * 1.3;
  }
  function swim(g, i, dt) {
    const c = Math.cos(g.dir), s = Math.sin(g.dir);
    g.t += dt;
    if (g.leaps) {
      const [w] = g.whales, { slope } = arc(g, g.s);
      g.s += (LEAP.speed / Math.hypot(1, slope)) * dt;
      const now = arc(g, g.s), nose = g.s + (w.long * 0.45) / Math.hypot(1, now.slope);
      if (!g.up && nose > -g.half) { g.up = true; burst(i * 2, g.x - c * g.half, g.z - s * g.half, SPLASH, 0.8); }
      if (!g.down && nose > g.half) { g.down = true; burst(i * 2 + 1, g.x + c * g.half, g.z + s * g.half, SPLASH, 1.3); }
      Object.assign(w, { x: g.x + c * g.s, y: level + now.y, z: g.z + s * g.s });
      told.set(i * EACH, w.x, w.y, w.z, w.long, c, now.slope, s, g.t * 4, now.bend, 0.8 * smooth((g.s / g.half + 0.3) / 1.3), level, 0);
      return g.s < g.goes;
    }
    g.s += REST.speed * dt;
    const up = Math.min(smooth(g.t / REST.rise), smooth((REST.lasts - g.t) / REST.rise)), climb = (g.t < REST.lasts / 2 ? 1.2 : -1.2) * up * (1 - up);
    g.whales.forEach((w, k) => {
      const d = g.s - w.back, bob = 0.35 * Math.sin(g.t * 0.9 + w.luck * 6);
      Object.assign(w, { x: g.x + c * d - s * w.side, z: g.z + s * d + c * w.side, y: level - REST.under + (REST.under - REST.lie * (w.long / WHALES.long[1])) * up + bob * up });
      told.set(i * EACH + k, w.x, w.y, w.z, w.long, c, climb, s, g.t * 1.6 + w.beat, 0.012, 0.05 * Math.sin(g.t * 0.7 + w.luck * 9), level, 0);
      if (g.t > w.breath && up === 1) { w.breath += 5 + 3 * w.luck; burst(SPLASHES + k, w.x + c * w.long * 0.32, w.z + s * w.long * 0.32, BREATH, w.long / WHALES.long[1]); }
    });
    return g.t < REST.lasts;
  }
  return {
    object: group, groups,
    update(dt, ship) {
      if ((next -= dt) < 0) next = ship.y - level < SEEN && call(ship) ? rng.range(...WHALES.every) : AGAIN;
      groups.forEach((g, i) => { if (g && !swim(g, i, dt)) { groups[i] = null; for (let k = 0; k < EACH; k++) told.hide(i * EACH + k); } });
      ends.forEach((end, i) => { if (end < shared.uLifeTime.value) puffs.off(i); });
      mesh.visible = groups.some(Boolean);
      if (mesh.visible) told.send();
      puffs.show();
    },
    dispose() { geometry.dispose(); letGo(material); puffs.dispose(); },
  };
}
