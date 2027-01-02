// Formations: the big scenery on a wild surface, in designed groups placed by the ground (a city's are its buildings: city.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WILDS, SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { PROP_CHUNK, createProps, fieldChunks } from '../src/gen/props.js';
import { FORMATIONS, FORMATION_REACH, groundSuit } from '../src/gen/formations.js';
import { createRng } from '../src/core/rng.js';

const terrain = (biome, seed = 7) => createTerrain(planSurface(seed, biome));
const all = (props) => fieldChunks(SURFACE.half).flatMap(([i, j]) => props.chunk(i, j));
const inArena = (p) => Math.abs(p.x) < SURFACE.half && Math.abs(p.z) < SURFACE.half;

/** The map's formations: { id → { anchor, pieces, rubble } }, grouped on each prop's `formation`. */
function formationsOf(props) {
  const out = new Map();
  for (const p of props) {
    if (!p.formation) continue;
    if (!out.has(p.formation)) out.set(p.formation, { anchor: null, pieces: [], rubble: [] });
    const f = out.get(p.formation);
    if (!p.big) f.rubble.push(p);
    else {
      f.pieces.push(p);
      if (p.role === 'anchor') { assert.equal(f.anchor, null, `formation ${p.formation} has two anchors`); f.anchor = p; }
    }
  }
  return [...out.values()];
}

/** The wild worlds with loose rock on them: a lava planet's land is a country of its own with none (see props.test.js). */
const STREWN = WILDS.filter((b) => b !== 'lava');

/** Each group's satellite count range (a pressure ridge's and a sea-stack line's count their whole row less the anchor). */
const SATELLITES = {
  'spire cluster': [2, 5], 'slab stack': [2, 4], 'blade crown': [3, 5], 'pressure ridge': [2, 4], 'hoodoo group': [2, 4],
  'leaning slabs': [2, 3], 'great arch': [0, 2], 'sea-stack line': [2, 5],
  'coastal rocks': [2, 4],
};

test('every biome lands 15 to 35 formations per map', () => {
  for (const biome of STREWN) {
    for (const seed of [7, 8, 9]) {
      const n = formationsOf(all(createProps(terrain(biome, seed), seed, []))).filter((f) => inArena(f.anchor)).length;
      assert.ok(n >= 15 && n <= 35, `${biome} seed ${seed}: ${n} formations`);
    }
  }
});

test('formations leave open ground: at least a third of 600-unit windows hold no big prop', () => {
  for (const biome of STREWN) {
    for (const seed of [7, 8]) {
      const bigs = all(createProps(terrain(biome, seed), seed, [])).filter((p) => p.big);
      let open = 0, windows = 0;
      for (let x = -1800; x < 1800; x += 600) {
        for (let z = -1800; z < 1800; z += 600) {
          windows++;
          if (!bigs.some((p) => p.x >= x && p.x < x + 600 && p.z >= z && p.z < z + 600)) open++;
        }
      }
      assert.ok(open / windows >= 1 / 3, `${biome} seed ${seed}: ${open} of ${windows} windows open`);
    }
  }
});

test('a formation is one anchor, satellites lower than it, and rubble at its foot', () => {
  for (const biome of STREWN) {
    for (const f of formationsOf(all(createProps(terrain(biome), 7, [])))) {
      assert.ok(f.anchor, `${biome}: a formation with no anchor`);
      assert.ok(FORMATIONS[biome].includes(f.anchor.group) || f.anchor.group === 'great arch', `${biome}: group ${f.anchor.group}`);
      const sats = f.pieces.filter((p) => p !== f.anchor);
      const [lo, hi] = SATELLITES[f.anchor.group];
      assert.ok(sats.length >= lo && sats.length <= hi, `${biome}: a ${f.anchor.group} with ${sats.length} satellites`);
      for (const s of sats) assert.ok(s.height < f.anchor.height, `${biome}: a ${s.kind} as tall as its ${f.anchor.kind}`);
      const least = f.anchor.group === 'sea-stack line' ? 0 : 6; // rubble deeper than a reef head stands would be unseen: a line in deep water has little
      assert.ok(f.rubble.length >= least && f.rubble.length <= 14, `${biome}: a ${f.anchor.group} with ${f.rubble.length} pieces of rubble`);
      for (const r of f.rubble) assert.ok(Math.hypot(r.x - f.anchor.x, r.z - f.anchor.z) <= 1.3 * FORMATION_REACH, `${biome}: rubble far from its anchor`);
    }
  }
});

test("a formation's pieces stay within its reach of the anchor", () => {
  assert.ok(FORMATION_REACH < PROP_CHUNK / 2);
  for (const biome of STREWN) {
    for (const f of formationsOf(all(createProps(terrain(biome), 8, [])))) {
      for (const p of f.pieces) assert.ok(Math.hypot(p.x - f.anchor.x, p.z - f.anchor.z) <= FORMATION_REACH, `${biome}: a ${p.kind} out of reach`);
    }
  }
});

test('formations stand where the ground suggests', () => {
  for (const biome of STREWN.filter((b) => b !== 'ocean')) {
    const t = terrain(biome);
    const anchors = formationsOf(all(createProps(t, 7, []))).map((f) => f.anchor).filter(inArena);
    const rng = createRng(99);
    const random = [];
    while (random.length < 200) {
      const x = rng.range(-1900, 1900), z = rng.range(-1900, 1900);
      if (!t.liquidAt(x, z)) random.push(groundSuit(t, x, z));
    }
    const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    const a = mean(anchors.map((p) => groundSuit(t, p.x, p.z))), r = mean(random);
    assert.ok(a >= r + 0.15, `${biome}: anchors suit ${a.toFixed(2)}, random ground ${r.toFixed(2)}`);
  }
  for (const seed of [7, 8]) {
    const t = terrain('ocean', seed);
    for (const f of formationsOf(all(createProps(t, seed, []))).filter((g) => g.anchor.group === 'sea-stack line')) {
      for (const p of f.pieces) assert.ok(t.liquidAt(p.x, p.z), 'a sea stack on dry ground');
      let dry = false;
      for (let k = 0; k < 32 && !dry; k++) {
        const a = (k / 32) * Math.PI * 2;
        for (const d of [20, 40, 60]) if (!t.liquidAt(f.anchor.x + Math.cos(a) * d, f.anchor.z + Math.sin(a) * d)) dry = true;
      }
      assert.ok(dry, `seed ${seed}: a sea-stack line out of sight of the coast`);
    }
  }
});

test("a sea-stack line's stacks stand 35 to 40 apart along it (or a whole number of steps, past a spot no stack could take)", () => {
  let lines = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    for (const f of formationsOf(all(createProps(terrain('ocean', seed), seed, []))).filter((g) => g.anchor.group === 'sea-stack line')) {
      lines++;
      const far = f.pieces.reduce((a, b) => (Math.hypot(b.x - f.anchor.x, b.z - f.anchor.z) > Math.hypot(a.x - f.anchor.x, a.z - f.anchor.z) ? b : a));
      const d = Math.hypot(far.x - f.anchor.x, far.z - f.anchor.z), ux = (far.x - f.anchor.x) / d, uz = (far.z - f.anchor.z) / d;
      const along = f.pieces.map((p) => (p.x - f.anchor.x) * ux + (p.z - f.anchor.z) * uz).sort((a, b) => a - b);
      for (let k = 1; k < along.length; k++) {
        const gap = along[k] - along[k - 1], steps = Math.max(1, Math.round(gap / 37.5));
        assert.ok(gap >= 35 * steps - 1e-6 && gap <= 40 * steps + 1e-6, `seed ${seed}: neighbours ${gap.toFixed(1)} apart along the line`);
      }
    }
  }
  assert.ok(lines >= 10, `only ${lines} lines`);
});

test('the great arch: at most two a map, often none, thick-legged', () => {
  const counts = [];
  for (let seed = 1; seed <= 20; seed++) {
    const arches = all(createProps(terrain('desert', seed), seed, [])).filter((p) => p.shape === 'arch');
    counts.push(arches.length);
    for (const a of arches) for (const s of a.spheres) assert.ok(s.radius >= (2 * a.size) / 8, `seed ${seed}: an arch's legs ${s.radius.toFixed(1)} for a span ${(2 * a.size).toFixed(0)}`);
  }
  assert.ok(counts.every((n) => n <= 2), counts.join(' '));
  assert.ok(counts.includes(0) && counts.some((n) => n >= 1), counts.join(' '));
  for (const biome of STREWN.filter((b) => b !== 'desert')) assert.ok(!all(createProps(terrain(biome), 7, [])).some((p) => p.shape === 'arch'), biome);
});

test("no piece of a formation stands inside another's footprint", () => {
  for (const biome of STREWN) {
    for (const seed of [1, 2, 3, 4]) {
      for (const f of formationsOf(all(createProps(terrain(biome, seed), seed, [])))) {
        f.pieces.forEach((a, k) => f.pieces.slice(k + 1).forEach((b) => {
          const d = Math.hypot(a.x - b.x, a.z - b.z);
          assert.ok(d >= Math.max(a.size, b.size), `${biome} seed ${seed}: a ${a.kind} and a ${b.kind} of a ${f.anchor.group} ${d.toFixed(1)} apart`);
        }));
      }
    }
  }
});

test('every piece draws its own proportions: each kind ranges widely over a map, and no formation is scaled copies', () => {
  const aspect = (p) => p.height / p.size;
  for (const biome of STREWN) {
    for (const seed of [7, 8]) {
      const fs = formationsOf(all(createProps(terrain(biome, seed), seed, [])));
      const kinds = Map.groupBy(fs.flatMap((f) => f.pieces), (p) => p.kind);
      for (const [kind, pieces] of kinds) {
        if (pieces.length < 6) continue;
        const a = pieces.map(aspect), mean = a.reduce((s, v) => s + v, 0) / a.length;
        const cv = Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / a.length) / mean;
        assert.ok(cv >= 0.1, `${biome} seed ${seed}: ${pieces.length} ${kind}s keep one height for their size (spread ${(cv * 100).toFixed(1)}%)`);
      }
      for (const f of fs) {
        const a = f.pieces.filter((p) => p.role === 'satellite').map(aspect);
        if (a.length < 3) continue;
        assert.ok(Math.max(...a) / Math.min(...a) >= 1.01, `${biome} seed ${seed}: a ${f.anchor.group}'s ${a.length} satellites are scaled copies`);
      }
    }
  }
});

test("a map's solid spheres stay within budget", () => {
  for (const biome of STREWN) {
    for (const seed of [7, 8]) {
      const n = all(createProps(terrain(biome, seed), seed, [])).filter((p) => p.big).reduce((s, p) => s + p.spheres.length, 0);
      assert.ok(n <= 5000, `${biome} seed ${seed}: ${n} spheres`);
    }
  }
});
