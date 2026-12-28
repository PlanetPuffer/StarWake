// Flocks: wings in the air round a slow ring, or down on open ground until you come low, then up all at once and away. The alien world's drift instead:
// bells that open and close. A flock keeps above the highest thing under its ring, and parts round your ship, and is not there at all where foes fly; each bird's wingbeat is its shader's.
import * as THREE from 'three';
import { FLIERS } from './beasts.js';
import { REST, createHomes, createSlots, surveyLand } from './land.js';
import { crowd, letGo, living } from './living.js';

/** Per planet: flocks near you, of how many; how wide a bird is; its ring; how high over all that stands under it, least and most; its speed; `down`: the share of flocks that sit until you come, where there is open ground. */
export const FLOCKS = Object.freeze({
  rocky: { flocks: 3, of: 16, wide: [3, 4.6], ring: 45, high: [25, 90], speed: 20, down: 0.6 },
  forest: { flocks: 3, of: 14, wide: [3, 4], ring: 45, high: [30, 90], speed: 20, down: 0.7 },
  ocean: { flocks: 3, of: 18, wide: [3, 4.6], ring: 45, high: [8, 40], speed: 20, down: 0 },
  desert: { flocks: 3, of: 7, wide: [4, 5], ring: 60, high: [50, 120], speed: 16, down: 0.35 },
  ice: { flocks: 3, of: 16, wide: [3, 4.8], ring: 45, high: [25, 90], speed: 21, down: 0.6 },
  lava: { flocks: 3, of: 7, wide: [4, 5], ring: 60, high: [35, 90], speed: 17, down: 0.15 },
  city: { flocks: 3, of: 18, wide: [3, 4.6], ring: 40, high: [15, 60], speed: 19, down: 0 },
  alien: { flocks: 3, of: 5, wide: [9, 24], ring: 70, high: [45, 110], speed: 2.5, down: 0, bells: true },
});
const SEEN = { reach: 650, fade: 120 }, SEEN_BELLS = { reach: 1000, fade: 200 }, APART = 900, APART_BELLS = 1300, OFF = 160, SHIFT = 40;      // as the herds' (herds.js); and how far a flock may move to sit better
const DRIFT = 14, LOOSE = 10;      // how far a ring's middle wanders, and a bird from the ring
const SIT = 15, BURST = 16;        // how wide a flock sits, and how far apart it bursts as it rises
const GIVE = 20, WITHIN = 70;      // how far a bird gives way to your ship, and from how near
const AFRAID = { near: 210, over: 160, for: 22 }; // when a flock goes up, and how long it stays there
const FOES = 220, BACK = 5;        // a foe flying this near a flock and it is gone, until so many seconds after
const RISE = 0.42, SETTLE = 0.1;   // how much of the way up, or down again, in a second
const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
/** How far out from where it sat towards its ring a bird is, by how far up: up first, then out. */
const outOf = (up) => up * up;

/** The furthest a bird of `kind` is ever from its home, your ship's push left out. */
export const flockReach = (kind) => kind.ring * 1.3 + DRIFT * 1.5 + LOOSE;

/** A flock of `kind` over `land` at its `mid`, by `rng`: `at(k, time, ship, out)` puts bird `k` in `out` ([x, y, z]), `step(dt, ship)` sends it up or lets it settle. */
export function createFlock(land, tops, kind, rng) {
  const { mid } = land, reach = flockReach(kind), turn = rng.range(0, 2 * Math.PI);
  const birds = Array.from({ length: kind.of }, (_, k) => { const a = k * 2.39996, d = Math.sqrt((k + 0.5) / kind.of), x = mid.x + Math.cos(a) * d * SIT, z = mid.z + Math.sin(a) * d * SIT; return { ox: Math.cos(a) * d, oz: Math.sin(a) * d, x, z, y: land.heightAt(x, z) + 0.3, luck: rng.next(), wide: kind.wide[0] + (kind.wide[1] - kind.wide[0]) * rng.next() ** 2 }; });
  let top = mid.y; // the highest thing under its ring
  for (const [x, z, y] of tops) if (Math.hypot(x - mid.x, z - mid.z) < reach + 12) top = Math.max(top, y);
  const alt = top + rng.range(...kind.high) + (kind.bells ? kind.wide[1] * 1.6 : LOOSE);
  // It sits only on open ground, and where the way up is clear too.
  const down = rng.next() < kind.down && land.openAt(mid.x, mid.z) && land.roomAt(mid.x, mid.z) > SIT - land.keep + 4
    && tops.every(([x, z, y]) => { const d = Math.max(0, Math.hypot(x - mid.x, z - mid.z) - SIT - BURST - 8); return d > reach || y + 6 < mid.y + (alt - mid.y) * Math.sqrt(d / reach) || (d === 0 && y < mid.y + 5); });
  const flock = {
    mid, alt, top, down, birds, lift: down ? 0 : 1, rate: 0, fear: 0,
    step(dt, ship) {
      const scared = Math.hypot(mid.x - ship.x, mid.z - ship.z) < AFRAID.near && ship.y - mid.y < AFRAID.over;
      flock.fear = scared ? AFRAID.for : Math.max(0, flock.fear - dt);
      const want = !down || flock.fear > 0 ? 1 : 0;
      flock.rate = want > flock.lift ? RISE : want < flock.lift ? -SETTLE : 0;
      flock.lift = Math.min(1, Math.max(0, flock.lift + flock.rate * dt));
    },
    /** How far up bird `k` is, 0 to 1: they go one after another. */
    up: (k, ahead = 0) => smooth(Math.min(1, Math.max(0, flock.lift + flock.rate * ahead)) * 1.7 - birds[k].luck * 0.7),
    at(k, time, ship, out, ahead = 0) {
      const b = birds[k], up = flock.up(k, ahead), t = time + ahead, r = kind.ring * (0.55 + 0.75 * b.luck), a = b.luck * 3 + (t * kind.speed * 0.75) / r + turn, u = outOf(up), burst = BURST * Math.sin(up * Math.PI) * (1 - 0.5 * up);
      const mx = mid.x + DRIFT * Math.sin(t * 0.13 + turn), mz = mid.z + DRIFT * Math.cos(t * 0.1 + turn * 2);
      out[0] = b.x + (mx + Math.cos(a) * r + b.ox * LOOSE - b.x) * u + b.ox * burst;
      out[1] = b.y + (alt + b.oz * LOOSE * 0.6 + LOOSE * 0.4 * Math.sin(t * 0.5 + b.luck * 9) - b.y) * up;
      out[2] = b.z + (mz + Math.sin(a) * r + b.oz * LOOSE - b.z) * u + b.oz * burst;
      const dx = out[0] - ship.x, dy = out[1] - ship.y, dz = out[2] - ship.z, d = Math.hypot(dx, dy, dz) || 1, push = GIVE * (1 - smooth((d - 10) / (WITHIN - 10))) * up / d;
      out[0] += dx * push; out[1] += Math.max(0, dy) * push; out[2] += dz * push; // never down into what is under it
      return out;
    },
  };
  return flock;
}

const WINGS = /* glsl */ `mat3 turn = standing(); float up = aHow.x, busy = aHow.y, beat = sin(uLifeTime * (9.0 + 3.0 * aHow.w) + aHow.w * 60.0 - limb.x * 0.9);
  float bank = 0.55 * up; turn = mat3(normalize(turn[0] - turn[1] * bank), normalize(turn[1] + turn[0] * bank), turn[2]);
  vec3 local = position; local.x *= mix(0.3, 1.0, smoothstep(0.0, 0.12, up)); local.y += abs(position.x) * (0.12 + 0.75 * beat * busy) * smoothstep(0.0, 0.1, up);
  vec3 objectNormal = turn * normalize(normal + vec3(-sign(position.x) * 0.5 * beat * busy, 0.0, 0.0) * step(0.02, limb.x)); vec3 transformed = aAt.xyz + turn * local * aAt.w;`;
const BELLS = /* glsl */ `float luck = aHow.w, pulse = sin(uLifeTime * (1.1 + 0.5 * luck) + luck * 40.0); vec3 local = position; local.xz *= 1.0 - 0.2 * limb.y * pulse; local.y += 0.05 * pulse;
  local.xz += limb.z * 0.16 * vec2(sin(uLifeTime * 0.9 + limb.z * 3.0 + luck * 20.0), cos(uLifeTime * 0.7 + limb.z * 2.5 + luck * 9.0)); vec3 objectNormal = normal; vec3 transformed = aAt.xyz + local * aAt.w;`;

/** A flock that sits, sat in the tops of the trees there instead ([x, y, z] each, the nearest first), so many of it as there are: the rest stay down. */
function perch(flock, tops) { if (flock.down) flock.birds.forEach((b, k) => { if (tops[k]) [b.x, b.y, b.z] = tops[k]; }); return flock; }

export function createFlocks({ terrain, seed, shared, fill, fought, barsNear, topsNear, takenNear, foesFly, woods }) {
  const { biome } = terrain.plan, kind = FLOCKS[biome], geometry = FLIERS[biome](), told = crowd(geometry, kind.flocks * kind.of), half = Math.ceil((flockReach(kind) + SHIFT + 12) / 10) * 10, level = terrain.plan.liquid?.level ?? -Infinity;
  const material = living(shared, { name: kind.bells ? 'bells' : 'birds', fill, place: kind.bells ? BELLS : WINGS, glow: kind.bells ? 'totalEmissiveRadiance += vColor.rgb * 0.2;' : '' });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'flocks';
  mesh.frustumCulled = false; // they are all round you
  const homes = createHomes(terrain, seed, 'flock', {
    cell: kind.bells ? APART_BELLS : APART, fought: (x, z) => fought(x, z, OFF), round: 70, tries: 8, likely: (x, z, y, rough) => rough,
    *settle({ x, z, rng }) {
      const taken = yield* takenNear(x, z, half * Math.SQRT2), land = yield* surveyLand(terrain, x, z, { half, bars: [...barsNear(x, z, half * Math.SQRT2, 12), ...taken], steep: 0.45, dry: 1.5, keep: 10, shift: SHIFT });
      const tops = [...topsNear(x, z, half * Math.SQRT2), ...taken.map((b) => [b.x, b.z, b.to])];
      if (fought(land.mid.x, land.mid.z, OFF)) return null;
      for (let k = 0; k < land.heights.length; k++) tops.push([land.x0 + (k % land.n) * 10, land.z0 + Math.floor(k / land.n) * 10, Math.max(level, land.heights[k])]);
      if (woods) yield REST; // (its trees are found in a frame of their own)
      const crowns = woods?.tops(land.mid.x, land.mid.z, flockReach(kind)).slice(0, 60) ?? [];
      for (const [tx, ty, tz] of crowns) tops.push([tx, tz, Math.max(ty, land.mid.y)]);
      const flock = createFlock(land, tops, kind, rng);
      return { x: land.mid.x, z: land.mid.z, flock: perch(flock, crowns.filter(([tx, , tz]) => Math.hypot(tx - land.mid.x, tz - land.mid.z) < 2 * SIT)) };
    },
  });
  const flocks = new Array(kind.flocks).fill(null), size = flocks.map(() => 1), away = flocks.map(() => 0), now = [0, 0, 0], next = [0, 0, 0];
  const slots = createSlots(homes, kind.flocks, kind.bells ? SEEN_BELLS : SEEN, (i, home) => { flocks[i] = home.flock; size[i] = 1; away[i] = 0; }, (i) => { flocks[i] = null; for (let k = 0; k < kind.of; k++) told.hide(i * kind.of + k); });
  return {
    object: mesh, flocks,
    update(dt, ship, budget) {
      const time = shared.uLifeTime.value;
      slots.follow(dt, ship, budget);
      mesh.visible = flocks.some(Boolean);
      if (!mesh.visible) return;
      flocks.forEach((flock, i) => {
        if (!flock) return;
        away[i] = foesFly(flock.mid, FOES) ? BACK : Math.max(0, away[i] - dt); // where foes fly there is nothing else to take for one
        size[i] = Math.min(1, Math.max(0, size[i] + (away[i] > 0 ? -dt : dt) * 1.5));
        flock.step(dt, ship);
        for (let k = 0; k < kind.of; k++) {
          const b = flock.birds[k], up = flock.up(k);
          flock.at(k, time, ship, now);
          flock.at(k, time, ship, next, 0.09);
          let x = next[0] - now[0], y = next[1] - now[1], z = next[2] - now[2];
          const flat = Math.hypot(x, z);
          if (flat < 1e-4) { x = Math.cos(b.luck * 40); z = Math.sin(b.luck * 40); y = 0; } else y = Math.min(0.9 * flat, Math.max(-0.7 * flat, y)); // (sitting, each looks its own way)
          told.set(i * kind.of + k, now[0], now[1], now[2], b.wide * size[i] * slots.size[i], x, y, z, 0, up, Math.max(0.55 + 0.45 * Math.sin(time * 0.7 + b.luck * 30), smooth(y * 5)), 0, b.luck); // (busy while it climbs)
        }
      });
      told.send();
    },
    dispose() { geometry.dispose(); letGo(material); },
  };
}
