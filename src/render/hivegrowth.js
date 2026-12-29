// What the Hive-ark shows of its improvements (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §7): more sacs, hung
// between its bays and then on the shoulders of its waist; more bladders, gas bags on the sterns of its three hulls; lights
// along its back; feelers round its mouth. New growth: dark red flesh that swells out between plates of the ship's own, bone at its tips, lit
// yellow-green. They are pieces of the ship's own meshes (see capital.js capitalMeshSteps), so they add no draw; nothing
// solid, and each keeps clear of the ways out of its sacs, of the way into its maw and of every working part.
// Geometries in the ship's own frame, its nose along -Z, painted by vertex as the rest of it is (see hivekit.js).
import * as THREE from 'three';
import { HULLS, MAW_Z, MOUTH_Y } from '../gen/hivehull.js';
import { HIVE } from '../gen/hiveplan.js';
import { beam, blend, cable, grid, hash, mix, shade } from './hivekit.js';
import { PAINT, lit } from './hivefittings.js';

/** New flesh, the red of the stripe the old ships still wear, dark where it is rooted; and its light. */
const FLESH = 0x74332f, FLESH_DARK = 0x24121a, GLOW = 0xa9cc4a;

const V = (p) => new THREE.Vector3(...p);
/** Where on hull `name` at `z`, `u` round it, `off` out: the place, and its way out. */
const on = (name, z, u, off = 0) => ({ at: V(HULLS[name].point(z, u, off)), out: HULLS[name].normal(z, u) });

/** A sac's girth along it, from its neck to its tip, and a gas bag's from end to end. */
const SAC = [[0, 0.34], [0.12, 0.52], [0.3, 0.88], [0.52, 1], [0.74, 0.86], [0.9, 0.5], [1, 0.12]];
const BAG = [[0, 0.16], [0.08, 0.5], [0.24, 0.88], [0.5, 1], [0.76, 0.88], [0.92, 0.5], [1, 0.16]];

/**
 * A swollen body along `line` (a curve), `r` across its half where its `shape` is 1: `point(t, a, off)` on its skin, `a`
 * round it, and its `skin`, red, its folds dark, in `sides`.
 */
function body(line, r, shape, sides, seed) {
  const up = new THREE.Vector3(), way = new THREE.Vector3(), p = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3();
  const girth = (t) => { let i = 1; while (i < shape.length - 1 && shape[i][0] < t) i++; const [a, ra] = shape[i - 1], [b, rb] = shape[i]; return mix(ra, rb, (t - a) / (b - a)); };
  const point = (t, a, off = 0) => {
    line.getPoint(t, p); line.getTangent(t, way);
    up.set(0, 1, 0).addScaledVector(way, -way.y);
    if (up.lengthSq() < 0.05) up.set(0, 0, 1).addScaledVector(way, -way.z);
    x.crossVectors(up.normalize(), way); y.copy(up);
    const d = girth(t) * r + off;
    return [p.x + (x.x * Math.cos(a) + y.x * Math.sin(a)) * d, p.y + (x.y * Math.cos(a) + y.y * Math.sin(a)) * d, p.z + (x.z * Math.cos(a) + y.z * Math.sin(a)) * d];
  };
  const lump = (i, j) => (0.05 + 0.05 * hash(seed + 7 * i, j % sides)) * girth(shape[i][0]) * r * (j % 2 ? -1 : 1); // folds along it, no two as deep
  const rows = shape.map(([t], i) => Array.from({ length: sides + 1 }, (_, j) => point(t, (j / sides) * Math.PI * 2, lump(i, j))));
  const skin = grid(rows, (i, j) => blend(FLESH_DARK, FLESH, Math.min(1, 0.25 + 0.75 * shape[i][1])).multiplyScalar((j % 2 ? 0.55 : 1.1) * (0.8 + 0.4 * hash(seed + i, j % sides))), false, 0.9);
  return { point, skin };
}

/** A cable along the body `of` it from `from` to `to`, `a` round it, `off` out of it. */
const along = (of, from, to, a, off, wide, tip, color, n = 5) => cable(Array.from({ length: n }, (_, i) => of.point(mix(from, to, i / (n - 1)), a, off)), wide, tip, color, 4, 2);

/** Roots of a growth at `at` on a hull whose way out there is `out`: cords that run out over the plates and go in under them. */
function roots({ at, out }, r, count, seed) {
  const a = new THREE.Vector3(0, 0, 1).addScaledVector(out, -out.z).normalize(), b = new THREE.Vector3().crossVectors(out, a);
  return Array.from({ length: count }, (_, k) => {
    const t = (k / count) * Math.PI * 2 + 0.7 * hash(k, seed), long = 1.7 + 0.8 * hash(seed, k), w = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
    const p = (d, h) => at.clone().addScaledVector(w, d * r).addScaledVector(out, h).toArray();
    return cable([p(0.3, 4), p(0.8, 5), p(0.6 * long + 0.3, 3), p(long, -5)], 0.3 * r, 0.12 * r, shade(FLESH, 0.62), 5, 2);
  });
}

/** The ship's own plates risen round a growth, `n` of them from `at` along `reach`: each a blade over the body `of` it, `wide` at its foot and to a point, no two as long. */
const ruff = (of, n, reach, wide, seed) => Array.from({ length: n }, (_, k) => k).flatMap((k) => {
  const a = (k / n) * Math.PI * 2 + seed, to = reach * (0.8 + 0.4 * hash(k, seed));
  const [p, q] = [of.point(0.3, a, 0), of.point(0.3, a + 0.2, 0)], side = V(q).sub(V(p)).normalize();
  return beam([of.point(0, a, 0.5 * wide), of.point(to * 0.4, a, 2.6), of.point(to * 0.75, a, 2.2), of.point(to, a, 0.4)], (t) => wide * (1 - 0.8 * t ** 1.6), (t) => 5 - 3.4 * t, PAINT.root, k % 3 ? PAINT.lip : PAINT.bone, { side: side.toArray(), n: 5, ridge: 0.6 });
});

/** A sac grown out of a hull at `from`, `long` and `r` across its half, sagging: a dark red pod that swells out between plates of the ship's own, light deep in its folds. */
function sac(from, r, long, high, seed) {
  const { at, out } = from, sag = (t) => at.clone().addScaledVector(out, long * t).add(new THREE.Vector3(0, -0.34 * long * t * t, 0));
  const pod = body(new THREE.CatmullRomCurve3([at.clone().addScaledVector(out, -4), sag(0.35), sag(0.7), sag(1)]), r, SAC, high ? 12 : 8, seed), n = high ? 5 : 4;
  return {
    grown: [pod.skin, ...ruff(pod, n, 0.78, 1.15 * r, seed), ...roots(from, r * 0.62, high ? 4 : 2, seed)],
    lights: Array.from({ length: n }, (_, k) => along(pod, 0.42, 0.74, seed + ((k + 0.5) / n) * Math.PI * 2, -0.5, 0.085 * r, 0.03 * r, lit(0.32, GLOW), 4)),
  };
}

/** Where sacs grow first: between the bays of the two lower hulls, a great one and two small ones below it. */
const HUNG = [-150, 0, 150].flatMap((z) => [[0, 0.26, 19, 40], [-25, 0.335, 12, 27], [24, 0.34, 13, 30]].flatMap(([dz, u, r, long]) => [['starboard', z + dz, u, r, long], ['port', z + dz, 1 - u, r, long]]));
/** …and then, larger, a row on each shoulder of the waist. */
const SHOULDERS = [[58, 0.2, 24, 44], [116, 0.215, 29, 52], [172, 0.2, 22, 42]].flatMap(([z, u, r, long]) => [['core', z, u, r, long], ['core', z, 1 - u, r, long]]);
/** Whether `d` round `at` is clear of every part that works. */
const free = (at, d) => HIVE.partMounts.every((m) => at.distanceTo(V(m.pos)) > d);
/** `make(it, i)` of each of `list`, made as it is asked for. */
function* lazily(list, make) {
  for (const [i, it] of list.entries()) yield make(it, i);
}
/** Those of `places` with room for them beside its guns. */
const sacs = (places) => (high) => lazily(places.map(([name, z, u, r, long], i) => ({ from: on(name, z, u, name === 'core' ? 6 : 2), r, long, seed: i + z * 0.01 }))
  .filter(({ from, r }) => free(from.at, r + 18)), ({ from, r, long, seed }) => sac(from, r, long, high, seed));

/** A gas bag along a hull's flank from `z0` to `z1`, half sunk in it, clamped by bands of the ship's own plate, light in its folds; a gullet runs aft to the engine. */
function bag(name, u, z0, z1, r, high, seed) {
  const sit = (z, off) => on(name, z, u, off).at, mid = (z0 + z1) / 2;
  const line = new THREE.CatmullRomCurve3([sit(z0, 0.1 * r), sit(mix(z0, z1, 0.3), 0.5 * r), sit(mid, 0.62 * r), sit(mix(z0, z1, 0.7), 0.5 * r), sit(z1, 0.1 * r)]);
  const sack = body(line, r, BAG, high ? 16 : 8, seed), grown = [sack.skin], lights = [];
  const round = (t, off, m) => Array.from({ length: m + 1 }, (_, i) => sack.point(t, (i / m) * Math.PI * 2, off));
  for (const [t, wide] of [[0.2, 17], [0.48, 13], [0.78, 17]]) grown.push(...beam(round(t, 1.5, high ? 12 : 8), wide, 5, PAINT.plate, PAINT.lip, { n: high ? 18 : 10 }));
  for (const [from, to] of [[0.28, 0.42], [0.55, 0.7]]) for (const a of [0.5, 1.9, 3.3, 4.7]) lights.push(along(sack, from, to, a + from, -0.3, 1.9, 1.2, lit(0.3, GLOW), 3));
  grown.push(cable([sit(z1 - 10, 0.4 * r), sit(z1 + 6, 9), sit(z1 + 16, 6), sit(z1 + 26, -4)], 13, 8, PAINT.root, 6, 2), ...roots(on(name, z0 + 4, u), 9, high ? 4 : 2, seed));
  return { grown, lights };
}
const bags = (high) => lazily([['over', 0.27], ['over', 0.73], ['starboard', 0.22], ['starboard', 0.95], ['port', 0.78], ['port', 0.05]], ([name, u], i) => bag(name, u, 294, 376, 21, high, i));

/** Nothing grows on its back this near a working part of it. */
const APART = 27;
/** What stands on its back besides those, `[from, to]` along it: the clamps of its waist, its dead gun and its old bridge. */
const TAKEN = [[-176, -124], [-26, 26], [40, 164]];
/** Lights along its back, in two rows: beads in bone sockets on a cord under its plates' edge. */
function back(high) {
  return [0.075, 0.925].map((u, row) => {
    const grown = [], lights = [], places = [];
    for (let z = -330; z <= 372; z += 23) {
      const { at, out } = on('over', z, u, 1.5);
      if (TAKEN.some(([a, b]) => z > a && z < b) || !free(at, APART)) continue;
      places.push({ z, at });
      const p = (dz, h, s = 0) => at.clone().addScaledVector(out, h).add(new THREE.Vector3(s, 0, dz)).toArray(), k = 0.85 + 0.4 * hash(z, row);
      for (const e of [-1, 1]) grown.push(cable([p(e * 3 * k, -2, e * 5 * k), p(e * 3 * k, 3.4 * k, e * 4 * k), p(e * 2 * k, 5 * k, -e * 0.6 * k)], 3.2 * k, 1.2, PAINT.bone, 4, 2));
      lights.push(cable([p(-6.5 * k, 0.4), p(0, 2 * k), p(6.5 * k, 0.4)], 3.6 * k, 2 * k, lit(0.42, GLOW), high ? 6 : 4, 1));
    }
    places.slice(1).forEach(({ z, at }, i) => { if (z - places[i].z < 24) grown.push(cable([places[i].at.toArray(), at.toArray()], 3, 3, shade(FLESH, 0.7), 4, 1)); });
    return { grown, lights };
  });
}

/** Feelers round its mouth, two between each two of its prow plates: rooted on its housing, they reach out past the lips and curl away. */
function feelers(high) {
  return Array.from({ length: 12 }, (_, i) => {
    const k = Math.floor(i / 2), s = i % 2 ? 1 : -1, long = 0.72 + 0.34 * hash(i, 5), a0 = Math.PI / 6 + (k / 6) * Math.PI * 2 + s * 0.13;
    const at = (r, dz, turn = 0) => [Math.cos(a0 + turn) * r, MOUTH_Y + Math.sin(a0 + turn) * r, MAW_Z + dz];
    const path = [at(74, 34), at(91, 12), at(98, -28 * long, s * 0.02), at(90, -66 * long, s * 0.1), at(92, -96 * long, s * 0.24), at(108, -112 * long, s * 0.4)];
    const line = new THREE.CatmullRomCurve3(path.map(V)), steps = high ? 9 : 6;
    const arm = body(line, 7.5, [[0, 0.7], [0.12, 1.1], [0.35, 0.82], [0.55, 0.62], [0.75, 0.42], [0.9, 0.26], [1, 0.1]], high ? 8 : 5, i);
    const spots = [0.3, 0.44, 0.58, 0.71, 0.83].map((t) => { const [x, y, z] = line.getPoint(t).toArray(), d = Math.hypot(x, y - MOUTH_Y), wide = mix(6, 1.6, t); const p = (dz) => [x - (x / d) * wide, y - ((y - MOUTH_Y) / d) * wide, z + dz]; return cable([p(-1.8), p(0), p(1.8)], mix(2.8, 1.5, t), mix(2.8, 1.5, t), lit(0.42, GLOW), 4, 1); });
    return { grown: [arm.skin, cable(Array.from({ length: steps }, (_, n) => arm.point(mix(0.02, 0.6, n / (steps - 1)), Math.atan2(Math.sin(a0), Math.cos(a0)) + Math.PI / 2, 0.4)), 4, 1.2, PAINT.bone, 4, 1)], lights: spots };
  });
}

/** What each part's levels grew, one after the other. */
const GROWS = Object.freeze({ sacs: [sacs(HUNG), sacs(SHOULDERS)], bladders: [bags], gut: [back, feelers] });

/** What the Hive-ark improved to `levels` (`{ [part]: 1 to 2 }`: capitalstate.js) has grown, at High (`high`) or not: painted geometries, `grown` and `lights`, each `{ of (its part), piece }`: in steps (see core/steps.js). */
export function* growthOf(levels, high) {
  const out = { grown: [], lights: [] };
  for (const [of, steps] of Object.entries(GROWS)) for (const make of steps.slice(0, levels[of] ?? 0)) for (const thing of make(high)) {
    for (const kind of Object.keys(out)) out[kind].push(...thing[kind].map((piece) => ({ of, piece })));
    yield;
  }
  return out;
}
