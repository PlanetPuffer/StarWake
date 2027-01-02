// The base's land and where everything on it stands (src/gen/baseplan.js): level where a thing stands or an enemy lands and
// drives, nothing on top of another, and no other planet's surface touched by there being a fixed one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import * as B from '../src/gen/baseplan.js';
import { BIOMES, WILDS, createTerrain, groundPalettes, planSurface } from '../src/gen/terrain.js';

const DEG = Math.PI / 180, MOST = 25; // degrees: what a thing stands on, and a vehicle drives, at most
const steep = (x, z) => Math.atan(Math.hypot(B.topAt(x + 1, z) - B.topAt(x - 1, z), B.topAt(x, z + 1) - B.topAt(x, z - 1)) / 2) / DEG;
const along = (a, b, each) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3); for (let i = 0; i <= n; i++) each(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n); };
const zone = (name) => B.SPOTS.filter((s) => s.zone === name);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether two boxes ({ x, z, yaw, w, l }: halves across and along) stand clear of each other: some side of one has all of the other beyond it. */
function apart(a, b) {
  const axes = (o) => [[Math.cos(o.yaw), -Math.sin(o.yaw), o.w], [Math.sin(o.yaw), Math.cos(o.yaw), o.l]];
  return [[a, b], [b, a]].some(([p, q]) => axes(p).some(([u, v, half]) => Math.abs((q.x - p.x) * u + (q.z - p.z) * v) > half + axes(q).reduce((n, [s, t, h]) => n + Math.abs(s * u + t * v) * h, 0)));
}

test('26 spots by zone and nine lots, each with an id of its own', () => {
  assert.deepEqual(['inside', 'wall', 'outside', 'strip'].map((z) => zone(z).length), [8, 8, 6, 4]);
  assert.equal(new Set(B.SPOTS.map((s) => s.id)).size, 26);
  assert.deepEqual(B.LOTS.map((l) => l.id), ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9']);
  for (const s of zone('inside')) assert.ok(B.inWall(s.x, s.z, s.r), s.id);
  for (const l of B.LOTS) assert.ok(B.inWall(l.x, l.z, 31), l.id);
  for (const s of zone('outside')) { const off = B.offWall(s.x, s.z); assert.ok(!B.inWall(s.x, s.z) && off >= 30 && off <= 80, `${s.id}: ${off} past the wall`); }
  for (const s of zone('strip')) assert.ok(B.offStrip(s.x, s.z) - s.r > B.STRIP.half + 9, s.id); // clear of the cutting
  zone('wall').forEach((s, i) => { assert.equal(s.id, `w${i + 1}`); assert.ok(B.SECTIONS[i].sides.some((k) => B.sideOf(k).some(([x, z]) => x === s.x && z === s.z)), s.id); });
});

test('the wall is eight sections of its twelve sides, each side in one', () => {
  assert.deepEqual(B.SECTIONS.map((s) => s.id), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(B.SECTIONS.flatMap((s) => s.sides).sort((a, b) => a - b), Array.from({ length: 12 }, (_, i) => i));
  for (let d = 0; d < 360; d++) { const r = B.wallAt(d * DEG); assert.ok(r > 210 && r < 310, `${r} out at ${d}`); }
});

test('everything stands on level ground, on the plateau, and nothing on another', () => {
  const box = (id, { x, z, yaw = 0 }, w, l) => ({ id, x, z, yaw, w, l, r: Math.hypot(w, l) });
  const at = [...B.SPOTS.filter((s) => s.zone !== 'wall').map((s) => box(s.id, s, s.r * 0.9, s.r * 0.9)), ...B.LOTS.map((l) => box(l.id, l, ...B.LOT_HALF)), ...B.FILL.map((f, i) => box(`${f.what} ${i}`, f, ...B.FILL_HALF[f.what])), ...B.PADS.map(([x, z], i) => box(`pad ${i}`, { x, z }, 10.5, 9.5))];
  for (const a of at) {
    assert.ok(Math.hypot(a.x, a.z) + a.r < B.brink(Math.atan2(a.z, a.x)), `${a.id} hangs over the brink`);
    for (let k = 0; k < 8; k++) { const d = steep(a.x + Math.cos(k) * a.r, a.z + Math.sin(k) * a.r); assert.ok(d < MOST, `${a.id}: ${d} degrees`); }
    for (const b of at) if (a !== b) assert.ok(apart(a, b), `${a.id} on ${b.id}`);
    for (const l of B.LANDINGS) assert.ok(dist(a, l) > a.r + l.r, `${a.id} on the ${l.id} landing ground`);
  }
});

test('no angle has the plateau\'s edge nearer than BRINK_LEAST says', () => {
  for (let i = 0; i < 14400; i++) { const r = B.brink((i / 40) * DEG); assert.ok(r >= B.BRINK_LEAST, `${i / 40} degrees: ${r}`); }
});

test('the top is some 1,190 across, four fifths of it outside the wall, and no wider by the strip', () => {
  let all = 0, yard = 0;
  for (let i = 0; i < 1440; i++) { all += (Math.PI / 1440) * B.brink((i / 4) * DEG) ** 2; yard += (Math.PI / 1440) * B.wallAt((i / 4) * DEG) ** 2; }
  const across = 2 * Math.sqrt(all / Math.PI);
  assert.ok(across > 1170 && across < 1210, `${across} across`);
  assert.ok((all - yard) / all > 0.78, `${(all - yard) / all} of it outside the wall`);
  assert.equal(B.STRIP_END, 356); // the drop is as near past your ship as the take-off and the view from the strip need it
});

test('three landing grounds near and two far out, bare and level, well clear of the wall, with the top going on round them, none on another', () => {
  assert.deepEqual(B.LANDINGS.map((l) => [l.id, l.far]), [['east', false], ['north', false], ['west', false], ['north-east', true], ['north-west', true]]);
  for (const a of B.LANDINGS) for (const b of B.LANDINGS) if (a !== b) assert.ok(dist(a, b) > a.r + b.r + 60, `${a.id} by ${b.id}`);
  for (const l of B.LANDINGS) {
    const mid = Math.atan2(l.z, l.x) / DEG, deep = B.offWall(l.x, l.z) - l.r;
    assert.ok(deep >= 170, `${l.id}: ${deep} of open ground before the wall`);
    for (let d = mid - 20; d <= mid + 20; d += 2) {
      const u = Math.cos(d * DEG), v = Math.sin(d * DEG), out = B.brink(d * DEG) - 4;
      assert.ok(B.offWall(u * out, v * out) >= 290, `${l.id} at ${d}`);
      for (let r = B.wallAt(d * DEG) + 14; r < out; r += 6) assert.ok(steep(u * r, v * r) < MOST, `${l.id} at ${d}, ${r} out`);
    }
    for (let k = 0; k < 24; k++) for (const r of [15, 30, 45]) assert.ok(steep(l.x + Math.cos(k) * r, l.z + Math.sin(k) * r) < 3, `${l.id} is not level`);
    for (let d = 0; d < 360; d += 5) { const x = l.x + Math.cos(d * DEG) * (l.r + 20), z = l.z + Math.sin(d * DEG) * (l.r + 20); assert.ok(Math.hypot(x, z) < B.brink(Math.atan2(z, x)), `${l.id} hangs over the brink`); }
    assert.ok(l.far ? l.faces.length === 1 : l.faces.length === 2 || l.faces.length === 3);
  }
});

test('the lower table lies all round the foot of the top, and no hill stands in it', () => {
  for (let d = 0; d < 360; d += 3) {
    const u = Math.cos(d * DEG), v = Math.sin(d * DEG), e = B.lowerBrink(d * DEG);
    assert.ok(e > B.brink(d * DEG) + 40, `${d}`);
    for (let r = e + 20; r < e + 140; r += 10) assert.ok(B.BASE_PLAN.land(u * r, v * r) < B.LOWER - 20, `a hill at ${d}, ${r} out`);
  }
});

test('the four hills for the outposts: where the owner agreed to them, level over the whole of one, clear of the lower table, and nothing high along the line of any strip', () => {
  assert.deepEqual(B.OUTPOSTS.map((o) => [o.id, o.x, o.z, o.top]), [['west', -1020, 220, 250], ['north', 100, -1140, 170], ['east', 1120, 140, 250], ['south', -220, 1000, 230]]);
  const land = createTerrain(B.BASE_PLAN), high = (p) => land.surfaceAt(...p);
  for (const o of B.OUTPOSTS) {
    for (let a = -92; a <= 92; a += 4) for (let b = -51; b <= 51; b += 3) assert.ok(Math.abs(high(B.onPost(o, a, b)) - o.top) < 4 && high(B.onPost(o, a, b)) < o.top + B.POST_FLOOR, `${o.id} ${a} ${b}`);
    for (let d = 0; d < 360; d += 2) {
      const x = o.x + 175 * Math.cos(d * DEG), z = o.z + 175 * Math.sin(d * DEG);
      assert.ok(Math.hypot(x, z) - B.lowerBrink(Math.atan2(z, x)) > 90, `${o.id}'s foot`);
    }
    for (let a = 60; a < 700; a += 5) for (const e of [-1, 1]) for (const w of [-20, 0, 20]) assert.ok(high(B.onPost(o, e * a, w + B.POST_STRIP.off)) < 265, `${o.id}, ${e * a} along its strip`);
  }
  assert.deepEqual([...new Set(B.OUTPOSTS.flatMap((o) => o.sees))].sort(), B.LANDINGS.map(({ id }) => id).sort(), 'every landing ground is looked over by one at least');
});

test('a way from every landing ground to each section it faces, and on to the tower, over level ground and round what stands there', () => {
  for (const ways of [B.WAYS, B.WAYS_BY_GARAGE]) assert.deepEqual(ways.map((w) => `${w.from} ${w.section}`), B.LANDINGS.flatMap((l) => l.faces.map((f) => `${l.id} ${f}`)));
  for (const w of [...B.WAYS, ...B.WAYS_BY_GARAGE]) {
    const name = `${w.from} ${w.section}${w.garage ? ' by the Garage' : ''}`, from = B.LANDINGS.find((l) => l.id === w.from), last = w.points.at(-1), gap = w.points[w.breach];
    assert.deepEqual(w.points[0], [from.x, from.z], name);
    assert.ok(Math.hypot(...last) <= B.TOWN_FOOT + 10, `${name} ends ${Math.hypot(...last)} out`);
    assert.ok(B.offWall(...gap) < 1.5, `${name} meets the wall ${B.offWall(...gap)} off`);
    const own = Math.min(...B.SECTIONS[w.section - 1].sides.map((i) => { const [[ax, az], [bx, bz]] = B.sideOf(i); return Math.abs((bx - ax) * (gap[1] - az) - (bz - az) * (gap[0] - ax)) / Math.hypot(bx - ax, bz - az); }));
    assert.ok(own < 1.5, `${name} goes through another's wall`);
    for (let i = 1; i < w.points.length; i++) along(w.points[i - 1], w.points[i], (x, z) => {
      assert.ok(steep(x, z) < MOST, `${name}: ${steep(x, z)} degrees at ${x}, ${z}`);
      assert.ok(Math.hypot(x, z) > B.TOWN_FOOT - 5, `${name} runs into the town`);
      assert.ok(B.offStrip(x, z) > 60, `${name} runs into the strip`);
      if (i <= w.breach) assert.ok(!B.inWall(x, z, 1.5), `${name} is inside before the breach`); else assert.ok(B.inWall(x, z, -1.5), `${name} is outside past the breach`);
      for (const s of [...B.SPOTS, ...B.LOTS.map((l) => ({ ...l, r: 27 })), ...B.FILL.map((f) => ({ ...f, r: 14 }))]) assert.ok(Math.hypot(x - s.x, z - s.z) > s.r + 5, `${name} runs into ${s.id ?? s.what}`);
    });
  }
});

test('a vehicle has far to go to the wall, by open ground as wide as it is, where no tree grows', () => {
  for (const w of [...B.WAYS, ...B.WAYS_BY_GARAGE]) {
    const name = `${w.from} ${w.section}`, before = w.points.slice(0, w.breach + 1);
    let long = 0;
    for (let i = 1; i < before.length; i++) {
      long += Math.hypot(before[i][0] - before[i - 1][0], before[i][1] - before[i - 1][1]);
      along(before[i - 1], before[i], (x, z) => {
        if (B.offWall(x, z) < 24) return; // its breach
        assert.ok(B.drivable(x, z, 7), `${name} is shut at ${x}, ${z}`);
        for (const [u, v] of [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]]) assert.ok(!B.bare(x + u, z + v, 7), `${name}: a tree may grow at ${x}, ${z}`);
      });
    }
    assert.ok(long >= 230, `${name} is ${long} long`);
  }
});

test('the strip runs from the yard out over the drop', () => {
  assert.ok(B.STRIP_END - B.STRIP.from > 500);
  const land = createTerrain(B.BASE_PLAN);
  for (const past of [30, 60]) assert.ok(land.heightAt(B.STRIP_END - B.STRIP.past + past, B.STRIP.z) < B.STRIP_DECK - 60, `${past} past the brink`);
  assert.ok(land.heightAt(B.STRIP_END + 120, B.STRIP.z) < 90);
});

test('no place for a gun or a building lies on the strip, its aprons and their slopes, or before the halls, nor may anything drive there', () => {
  const paved = (x, z, by) => B.onApron(x, z, by) || (x < B.STRIP_END && B.offStrip(x, z) < B.STRIP.half + 4 + by) || (z > B.HALLS.mouth - by && z < B.STRIP.z && x > B.HALLS.lane - 6 - by && x < B.HALLS.from + B.HALLS.apart * B.HALLS.many + by);
  for (const s of B.SPOTS) assert.ok(!paved(s.x, s.z, s.r), `${s.id} stands on the paving`);
  for (const l of B.LOTS) assert.ok(!paved(l.x, l.z, Math.hypot(...B.LOT_HALF)), `${l.id} stands on the paving`);
  for (const [x, z] of B.PADS) for (let q = B.STRIP.z; q < B.TAXI_SOUTH; q += 2) assert.ok(!B.drivable(x, q, 0), `something may drive over the way from the pad at ${x}`);
  for (const { from, to } of B.APRONS) for (let x = from + 1; x < to; x += 2) assert.ok(!B.drivable(x, B.TAXI_BACK, 0) && B.drivable(x, B.TAXI_SOUTH + 8, 5), `${x}: shut on the way behind the pads, open to a rig behind that`);
});

test('the fixed plan is a surface like any other, and is never drawn as one', () => {
  const t = createTerrain(B.BASE_PLAN);
  assert.equal(t.heightAt(900, -300), B.BASE_PLAN.land(900, -300));
  assert.equal(t.mean, B.BASE_PLAN.mean);
  assert.ok(Math.abs(t.normalAt(0, 0, new Vector3()).length() - 1) < 1e-9);
  for (let a = 0; a < 6.28; a += 0.05) for (const k of [0.3, 0.6, 0.9]) { const r = k * (B.brink(a) - 14), x = Math.cos(a) * r, z = Math.sin(a) * r; assert.ok(t.heightAt(x, z) < B.topAt(x, z), `the land shows through the base's ground at ${x}, ${z}`); }
  assert.ok(!BIOMES.includes('base') && !WILDS.includes('base'));
  assert.throws(() => planSurface(1, 'base'));
});

test('every other surface is the same to the last bit', () => {
  const hash = createHash('sha256');
  for (const biome of BIOMES.filter((b) => b !== 'forest' && b !== 'lava')) for (const seed of [1, 7, 42]) { // (the forest came after; the lava's land is a country of its own now)
    const plan = planSurface(seed, biome), t = createTerrain(plan, seed === 7 ? [{ x: 90, z: 60, radius: 40, rim: 30, level: 70 }] : []);
    hash.update(JSON.stringify([biome, plan, t.mean, t.ceiling, groundPalettes(biome)]));
    for (let i = 0; i < 400; i++) hash.update(new Uint8Array(new Float64Array([t.surfaceAt((i % 20) * 97 - 900, Math.floor(i / 20) * 91 - 900)]).buffer));
  }
  assert.equal(hash.digest('hex').slice(0, 24), '92a627b0a998d7d358c12f61');
});

test('the sides of the wall by a line are all that any point of it is near to', () => {
  let by = 0;
  for (let i = 0; i < 4000; i++) {
    const at = (k) => Math.sin(i * 12.9898 + k * 78.233) * 430, [ax, az, bx, bz] = [at(1), at(2), at(3), at(4)], sides = B.sidesBy(ax, az, bx, bz, 7, []);
    for (let t = 0; t <= 1; t += 0.05) {
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, off = B.offWall(x, z);
      if (off < 7) { by++; assert.equal(B.offWall(x, z, sides), off, `${x}, ${z}`); } else assert.ok(B.offWall(x, z, sides) >= off);
    }
  }
  assert.ok(by > 1000, `${by} points by the wall`);
  assert.deepEqual(B.sidesBy(0, 0, 20, 20, 7, [3]), [], 'in the middle of the town: none, and nothing left of the last asked for');
});
