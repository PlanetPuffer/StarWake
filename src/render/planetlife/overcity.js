// What a city has over its streets, beside its traffic (citylife.js): freight liners and airships that go round and round for good between and over the towers, and
// banners on the roofs. A round is looked along whole before anything flies it: clear of every building, dome and target's ground.
import * as THREE from 'three';
import { CITY_BLOCK } from '../../gen/city.js';
import { PROP_CHUNK } from '../../gen/props.js';
import { createRng, hashSeed } from '../../core/rng.js';
import { landMaterial } from './landbodies.js';
import { crowd, lamplight, letGo } from './living.js';
import { createStrewn } from './strewn.js';
import { AIRSHIP, LINER, airship, banner, liner } from './worldbodies.js';

/** How many go round; how high over the city's mean ground; how many blocks a side of its round is; how fast; how far it keeps from all that is solid, beyond its own size; how far from a target's ground. */
export const ROUNDS = Object.freeze({
  liners: { of: 5, high: [95, 210], blocks: [3, 8], speed: 11, clear: 5, off: 60 },
  airships: { of: 3, high: [70, 150], blocks: [2, 4], speed: 5, clear: 5, off: 60 },
});
/** On roofs `over` the ground (higher ones carry masts of their own, citydetail.js), `share` of them, `size` of what is drawn (12 high, 10 long), out to `reach`. */
export const BANNERS = Object.freeze({ over: [38, 100], share: 0.42, size: [1.1, 1.6], reach: 640, off: 20 });
const TURN = 70, ARC = (Math.PI / 2) * TURN, STEP = 12, MIDDLE = 900, TRIES = 120; // a round's corners; how finely it is looked along; how far out its middle may be; how many are tried for all of them
const HUES = [0x9cd4de, 0xf4f0e2, 0xb4c6f0, 0xd2e4b8, 0xd6c8f2, 0xa6dcd0].map((c) => new THREE.Color(c));
const LEE = 0.62, NARROW = 10; // a banner's mast on a round roof: how far out, of its radius (the cap goes to 0.8), and the narrowest that has room beside a board 6 either way of its middle
const ROOFS = new Set(['tower', 'twin tower', 'stilt tower', 'slab block', 'stepped tower']); // (flat, and lived under)

/** Where `s` along the round `{ x, z, w, d, way }` is (half its sides, 1 or -1 round it), and which way it goes there, in `out`. */
export function along(round, s, out) {
  const { x, z, w, d, way } = round, long = lengthOf(round);
  let q = ((s % long) + long) % long;
  for (let k = 0; k < 4; k++) {
    const c = k === 0 ? 1 : k === 2 ? -1 : 0, e = k === 1 ? 1 : k === 3 ? -1 : 0, straight = 2 * ((k % 2 ? w : d) - TURN); // out from the middle on this side; it runs a quarter turn on from there
    if (q <= straight) { const t = q - straight / 2; out.x = x + c * w - e * t; out.z = z + e * d + c * t; out.fx = -e * way; out.fz = c * way; break; }
    q -= straight;
    if (q <= ARC || k === 3) { const u = Math.min(q, ARC) / TURN, co = Math.cos(u), si = Math.sin(u), ox = c * co - e * si, oz = e * co + c * si; out.x = x + (c - e) * (w - TURN) + ox * TURN; out.z = z + (c + e) * (d - TURN) + oz * TURN; out.fx = -oz * way; out.fz = ox * way; break; }
    q -= ARC;
  }
  return out;
}
export const lengthOf = ({ w, d }) => 4 * (w + d) - 8 * TURN + 2 * Math.PI * TURN;

export function createOverCity({ terrain, seed, shared, sun, fill, fought, barsNear, domes }) {
  const uLamps = { value: 0 }, material = landMaterial(shared, fill, uLamps), group = new THREE.Group(), rng = createRng(seed).fork('over the city'), at = {}, rounds = [];
  group.name = 'over the city';
  group.userData.rounds = rounds; // (for the films)
  const fleets = Object.entries({ liners: liner(), airships: airship() }).map(([name, geometry]) => { const { of } = ROUNDS[name], mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.visible = false; group.add(mesh); return { name, mesh, geometry, told: crowd(geometry, of), on: [] }; });
  /** The rounds, found one after another: a generator that yields as it looks. */
  function* find() {
    for (let t = 0; t < TRIES; t++) {
      const fleet = fleets.reduce((p, q) => (q.on.length / ROUNDS[q.name].of < p.on.length / ROUNDS[p.name].of ? q : p)), kind = ROUNDS[fleet.name], size = fleet.name === 'liners' ? LINER : AIRSHIP;
      if (fleet.on.length === kind.of) return;
      const [w, d] = [0, 1].map(() => (rng.int(...kind.blocks) * CITY_BLOCK) / 2), line = (half) => { const lane = Math.round(rng.range(-MIDDLE, MIDDLE) / CITY_BLOCK) * CITY_BLOCK; return lane + half; }; // (its sides over the avenues)
      const round = { x: line(w), z: line(d), w, d, way: rng.next() < 0.5 ? 1 : -1, y: terrain.mean + rng.range(...kind.high), speed: kind.speed * rng.range(0.85, 1.15), kind: fleet.name };
      const wide = Math.max(size.wide, size.up, size.down) + kind.clear, long = lengthOf(round);
      let clear = rounds.every((o) => Math.abs(o.y - round.y) > 22 || Math.abs(o.x - round.x) > o.w + w + 30 || Math.abs(o.z - round.z) > o.d + d + 30);
      for (let s = 0; clear && s < long; s += STEP) {
        along(round, s, at);
        clear = !fought(at.x, at.z, kind.off) && !barsNear(at.x, at.z, wide, 0).some((b) => b.to > round.y - wide && b.from < round.y + wide && Math.hypot(b.x - at.x, b.z - at.z, (b.to + b.from) / 2 - round.y) < b.r + wide)
          && !domes.some((o) => Math.hypot(o.center.x - at.x, o.center.y - round.y, o.center.z - at.z) < o.radius + wide);
        yield 2;
      }
      if (!clear) continue;
      Object.assign(round, { from: rng.range(0, long), hue: HUES[rounds.length % HUES.length] });
      fleet.on.push(round);
      rounds.push(round);
    }
  }
  const search = find();
  let done = false;
  return {
    object: group,
    update(dt, ship, budget) {
      while (!done && budget.left > 0) { done = search.next().done; budget.left -= 2; }
      uLamps.value = lamplight(sun);
      const time = shared.uLifeTime.value;
      for (const { mesh, told, on } of fleets) {
        mesh.visible = on.length > 0;
        mesh.geometry.instanceCount = on.length;
        on.forEach((r, i) => { along(r, r.from + r.way * r.speed * time, at); told.set(i, at.x, r.y + 1.2 * Math.sin(time * 0.25 + i * 2), at.z, 1, at.fx, 0, at.fz, 1, r.hue.r, r.hue.g, r.hue.b, 0); });
        if (on.length) told.send();
      }
    },
    dispose() { for (const { geometry } of fleets) geometry.dispose(); letGo(material); },
  };
}

/** Banners in the wind on roofs: in the middle of a flat one, towards the lee of a round one, for its own light and its board stand in its middle. `chunk(i, j)`: what stands in a chunk of the city (gen/props.js). */
export function createBanners({ terrain, seed, shared, fill, fought, chunk }) {
  const { over, share, size, reach, off } = BANNERS, { wind } = terrain.plan;
  function grow(i, j) {
    const r = createRng(hashSeed(seed, 'banners', i, j)), out = [];
    for (const p of chunk(i, j)) {
      if (!ROOFS.has(p.kind) || p.height < over[0] || p.height > over[1]) continue;
      const mine = r.next(), big = r.next(), hue = HUES[r.int(0, HUES.length - 1)];
      if (mine >= share || fought(p.x, p.z, off)) continue;
      const wide = p.tiers?.at(-1)[0] ?? 0, lee = wide * LEE; // (a round roof is a cap)
      if (p.tiers && wide < NARROW) continue;
      out.push({ x: p.x + Math.cos(wind) * lee, y: p.y + p.height - wide + Math.sqrt(wide * wide - lee * lee), z: p.z + Math.sin(wind) * lee, size: size[0] + (size[1] - size[0]) * big, turn: wind + Math.PI / 2, how: [hue.r, hue.g, hue.b, 0] });
    }
    return out;
  }
  return createStrewn({ name: 'banners', geometry: banner(), material: landMaterial(shared, fill), cell: PROP_CHUNK, reach, most: 90, squares: 1, grow });
}
