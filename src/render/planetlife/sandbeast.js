// The great beast under the desert: now and then, some way off, a broad finned back breaks the sand, goes along through it a while with the dust streaming off, and is
// gone. Its whole way is looked along before it comes: sand level enough all along it, and no cliff, rock, standing stone, village, herd or target.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { REST } from './land.js';
import { sandBeast } from './landbodies.js';
import { crowd, living } from './living.js';
import { createPuffs } from './puffs.js';

/** How long it is; seconds from one time to the next; how far off it comes; how far from a target's ground, and from a village or the middle of a herd's land. */
export const BEAST = Object.freeze({ long: [52, 60], every: [22, 38], far: [230, 480], off: 170, home: 60 });
/** Its way: half of it, how fast it goes, how long it takes to come up or go down, how far under the sand it comes from; how wide its way must be clear of all that is solid to either side, and of the stones that stand there; how steep the sand may be under it, along and across; how far a dune may stand over the line of its back. */
export const TRACK = Object.freeze({ half: 78, speed: 15, rise: 3.2, under: 23, room: 16, wide: 9, steep: 0.42, across: 0.4, dune: 4.5 });
const STEP = 6, TRIES = 5, AGAIN = 0.5, SEEN = 450, FOES = 220, SPOUT = 260, SAND = 0xdcc29c, LIE = 1; // …how far its middle lies under the sand while its back is out
const PLACE = /* glsl */ `mat3 turn = standing(); vec3 local = position; local.x += limb.x * 0.05 * sin(aWay.w - position.z * 5.0); vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * local * aAt.w;`;
const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };

export function createSandBeast({ terrain, seed, shared, fill, cut, fought, barsNear, thingsNear, foesFly, spoutNear, settled }) {
  const geometry = sandBeast(), told = crowd(geometry, 1), material = living(shared, { name: 'sand beast', fill, place: PLACE }), mesh = new THREE.Mesh(geometry, material), puffs = createPuffs(shared, 4, { colour: SAND, rise: 3, life: 2.6, size: [3, 13] }), group = new THREE.Group(), rng = createRng(seed).fork('sand beast');
  mesh.frustumCulled = false;
  group.name = 'sand beast';
  group.add(mesh, puffs.mesh);
  const N = Math.ceil(TRACK.half / STEP);
  let now = null, next = 6, seeking = null;

  /** The sand along the way through (x, z) by `dir`, a height each STEP of it, smoothed to what its back can follow; or null where it could not go. A generator that yields as it reads the land. */
  function* lookAlong(x, z, dir) {
    if (fought(x, z, BEAST.off) || foesFly({ x, z }, FOES) || spoutNear(x, z, SPOUT)) return null;
    const c = Math.cos(dir), s = Math.sin(dir), reach = TRACK.half + BEAST.long[1] / 2, more = Math.ceil(BEAST.long[1] / 2 / STEP) + 2, raw = [], floor = (terrain.plan.liquid?.level ?? -Infinity) + 6;
    if (settled.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + reach + BEAST.home)) return null;
    const bars = barsNear(x, z, reach + TRACK.room, 20), stones = yield* thingsNear(x, z, reach);
    for (let i = -N - more; i <= N + more; i++) {
      const px = x + c * i * STEP, pz = z + s * i * STEP, y = terrain.heightAt(px, pz);
      if (y < floor || fought(px, pz, BEAST.off / 2) || (raw.length && Math.abs(y - raw[raw.length - 1]) > STEP * TRACK.steep) || (cut && cut(px, pz, y) < y - 0.02)) return null;
      for (const side of [-1, 1]) { const q = terrain.heightAt(px - s * side * TRACK.room, pz + c * side * TRACK.room); if (Math.abs(q - y) > TRACK.room * TRACK.across) return null; }
      if (bars.some((b) => !(b.from > y) && !(b.to < y - 20) && Math.hypot(b.x - px, b.z - pz) < b.r + TRACK.room)) return null;
      if (stones.some((t) => Math.hypot(t.x - px, t.z - pz) < t.r + TRACK.wide)) return null;
      raw.push(y);
      yield 3;
    }
    const line = raw.map((_, i) => { let sum = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(raw.length - 1, i + 3); k++) { sum += raw[k]; n++; } return sum / n; });
    return line.every((y, i) => Math.abs(y - raw[i]) < TRACK.dune) ? { line, from: -(N + more) * STEP } : null;
  }
  /** The height of its line `d` along its way. */
  const at = ({ line, from }, d) => { const t = Math.min(line.length - 1.001, Math.max(0, (d - from) / STEP)), i = Math.floor(t); return line[i] + (line[i + 1] - line[i]) * (t - i); };
  /** The next to come, before you and going across your way. */
  function* call(ship) {
    for (let t = 0; t < TRIES; t++) {
      const ahead = Math.atan2(ship.vz, ship.vx) + rng.range(-0.6, 0.6), far = rng.range(...BEAST.far), x = ship.x + ship.vx * 1.5 + Math.cos(ahead) * far, z = ship.z + ship.vz * 1.5 + Math.sin(ahead) * far, dir = ahead + (rng.next() < 0.5 ? 1 : -1) * rng.range(1, 2), sand = yield* lookAlong(x, z, dir);
      if (!sand) continue;
      now = { x, z, dir, sand, long: rng.range(...BEAST.long), s: -TRACK.half, t: 0, up: false, down: false };
      return true;
    }
    return false;
  }
  const lasts = (2 * TRACK.half) / TRACK.speed, burst = (i, x, y, z, solid) => puffs.burst(i, x, y, z, { spread: 7, fan: 9, up: 11, fall: 7, life: 2.8, size: [3, 15], solid });
  function go(dt) {
    const { x, z, dir, sand, long } = now, c = Math.cos(dir), s = Math.sin(dir);
    now.t += dt;
    now.s = -TRACK.half + TRACK.speed * now.t;
    const up = Math.min(smooth(now.t / TRACK.rise), smooth((lasts - now.t) / TRACK.rise)), rising = up < 1 ? (now.t < lasts / 2 ? 1 : -1) * 0.35 * up * (1 - up) * 4 : 0;
    const y = at(sand, now.s), slope = (at(sand, now.s + long * 0.35) - at(sand, now.s - long * 0.35)) / (long * 0.7) + rising, px = x + c * now.s, pz = z + s * now.s;
    Object.assign(now, { px, py: y - TRACK.under + (TRACK.under - LIE) * up, pz, share: up, slope });
    told.set(0, px, now.py, pz, long, c, slope, s, now.t * 2.2, 0, 0, 0, 0);
    told.send();
    const nose = now.s + long * 0.3, ny = at(sand, nose);
    if (!now.up && up > 0.25) { now.up = true; burst(2, x + c * nose, ny, z + s * nose, 0.75); }
    if (!now.down && now.t > lasts / 2 && up < 0.75) { now.down = true; burst(3, x + c * nose, ny, z + s * nose, 0.6); }
    const out = Math.max(0, up - 0.35) / 0.65;
    puffs.set(0, x + c * nose, ny + 0.5, z + s * nose, 8, 0.6 * out); // the sand it throws up before it, and what streams off behind
    puffs.set(1, x + c * (now.s - long * 0.3), at(sand, now.s - long * 0.3) + 0.5, z + s * (now.s - long * 0.3), 6, 0.45 * out);
    return now.t < lasts;
  }
  const part = {
    object: group,
    get beast() { return now; },
    update(dt, ship, budget) {
      if (!now && !seeking && (next -= dt) < 0) { next = AGAIN; if (ship.y - terrain.mean < SEEN) seeking = call({ ...ship }); }
      while (seeking && budget.left > 0) {
        const step = seeking.next();
        if (step.done) { seeking = null; if (step.value) next = rng.range(...BEAST.every); }
        if (step.done || step.value === REST) break;
        budget.left -= step.value;
      }
      if (now && !go(dt)) { now = null; told.hide(0); told.send(); puffs.off(0); puffs.off(1); } // (its last dust settles by itself)
      mesh.visible = Boolean(now);
      puffs.show();
    },
    dispose() { geometry.dispose(); material.dispose(); puffs.dispose(); },
  };
  group.userData.part = part; // (for the films)
  return part;
}
