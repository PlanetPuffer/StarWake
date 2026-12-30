// The rogues' space (src/gen/roguespace.js) as data, over many seeds: its lanes, its thick places, what is solid of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ARENA_RADIUS, ENVIRONMENTS, ROGUE_SPACE, environmentOf, planSector } from '../src/gen/scene.js';
import { ENTRY_OPEN, LANE_OPEN, SCRAP_MOST, THROUGH, layoutFaults, offLine, planRogueSpace } from '../src/gen/roguespace.js';
import { HULLS, framesOf, ledge, middleOf, onHull } from '../src/gen/roguehull.js';
import { LOOSE, pieceSpheres } from '../src/gen/roguesolids.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { LITTER } from '../src/gen/shipkit/litter.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';

const SEEDS = 150;
const layouts = Array.from({ length: SEEDS }, (_, seed) => planSector(seed, ROGUE_SPACE).litter);
const spheresOf = (ship) => ship.pieces.flatMap((p) => p.spheres);
const gap = (a, b) => Math.hypot(...[0, 1, 2].map((k) => a.pos[k] - b.pos[k])) - a.radius - b.radius;

test('five ships come apart, two of them thick, one great wreck and six far hulks, in every layout', () => {
  for (const { ships, far } of layouts) {
    assert.deepEqual(ships.map((s) => s.kind).sort(), ['thick', 'thick', 'thin', 'thin', 'thin', 'wreck']);
    assert.equal(far.length, 6);
    assert.equal(new Set(ships.map((s) => s.tint)).size, 6, 'each ship its one paint, no two alike');
    for (const s of ships) if (s.kind !== 'wreck') assert.ok(s.pieces.length >= 4, 'no great piece lies alone');
    for (const f of far) assert.ok(Math.hypot(...f.pos) > 2 * ARENA_RADIUS, 'the far hulks are sky');
  }
});

test('250 open between any two ships, and one lane right through from where you come in', () => {
  for (const [seed, { ships, lane, arena }] of layouts.entries()) {
    assert.deepEqual(layoutFaults({ ships, lane, arena }), [], `seed ${seed}`);
    assert.ok(offLine([0, 0, 0], ...lane) < 1e-6 && Math.hypot(...lane[0]) >= arena - 1 && Math.hypot(...lane[1]) >= arena - 1, 'through where you come in, edge to edge');
    for (const s of ships.flatMap(spheresOf)) {
      assert.ok(offLine(s.pos, ...lane) - s.radius >= LANE_OPEN / 2);
      assert.ok(Math.hypot(...s.pos) - s.radius >= ENTRY_OPEN && Math.hypot(...s.pos) + s.radius < arena);
    }
  }
  // Told apart from layoutFaults, on a few: sphere by sphere.
  for (const { ships } of layouts.slice(0, 5)) ships.forEach((a, i) => ships.slice(i + 1).forEach((b) => {
    for (const s of spheresOf(a)) for (const o of spheresOf(b)) assert.ok(gap(s, o) >= LANE_OPEN - 1e-6);
  }));
});

test('the widest ship you can fly goes right through both thick places, scrap and all', () => {
  const widest = Math.max(...Object.keys(SHIPS).map((id) => createSim({ seed: 1, ship: shipStats(startingProgress(0), id) }).player.radius));
  assert.ok(widest * 2 < THROUGH, `radius ${widest}`);
  for (const { ships } of layouts) {
    const solids = ships.flatMap(spheresOf), loose = ships.flatMap((s) => s.scrap);
    for (const s of ships.filter((x) => x.kind === 'thick')) {
      assert.ok(s.through.length >= 5, 'an end, three rings, an end');
      for (let i = 1; i < s.through.length; i++) for (const o of [...solids, ...loose]) assert.ok(offLine(o.pos, s.through[i - 1], s.through[i]) - o.radius >= THROUGH - 1e-6);
    }
  }
});

test('loose things lie at a cut, five at most, touching nothing', () => {
  for (const { ships } of layouts) {
    const solids = ships.flatMap(spheresOf), loose = ships.flatMap((s) => s.scrap);
    assert.ok(loose.length >= 15 && loose.length <= 80, `${loose.length}`);
    for (const s of ships) assert.ok(s.scrap.length <= SCRAP_MOST * s.pieces.filter((p) => /slice|bow/.test(p.name)).length);
    loose.forEach((a, i) => {
      assert.ok(LOOSE[a.kind]);
      for (const o of [...solids, ...loose.slice(i + 1)]) assert.ok(gap(a, o) > 0);
    });
  }
});

test('each sector is its own, and comes again from its seed', () => {
  assert.deepEqual(planRogueSpace(createRng(7).fork('rogue space'), ARENA_RADIUS), planRogueSpace(createRng(7).fork('rogue space'), ARENA_RADIUS));
  const marks = new Set(layouts.map(({ ships }) => JSON.stringify(ships.map((s) => [s.tint, s.pieces.map((p) => p.name)]))));
  assert.ok(marks.size > SEEDS * 0.9, `${marks.size}`);
});

test('no seed deals it: the environments are the five there were', () => {
  assert.deepEqual(ENVIRONMENTS, ['belt', 'ringed', 'corona', 'nebula', 'wrecks']);
  for (let seed = 0; seed < 5000; seed++) assert.notEqual(environmentOf(seed), ROGUE_SPACE);
});

// Where hull `name` is drawn, as points in world units about its middle: its plates, frames and ledges.
function drawn(name) {
  const h = HULLS[name], [, my, mz] = middleOf(h), out = [], put = ([x, y, z]) => out.push([x * h.unit, (y - my) * h.unit, (z - mz) * h.unit]);
  for (let i = 0; i <= 60; i++) { const z = h.from + ((h.to - h.from) * i) / 60; for (let j = 0; j < 120; j++) if (h.skin(j / 120, z)) put(onHull(h, j / 120, z)); }
  for (const z of framesOf(h)) for (let j = 0; j < 120; j++) if (h.rib(j / 120, z)) { put(onHull(h, j / 120, z, 0.4)); put(onHull(h, j / 120, z, 1.4)); }
  for (let i = 0; i <= 40; i++) { const z = h.from + ((h.to - h.from) * i) / 40; for (const share of h.deck(z)) for (const s of [-1, 1]) { const l = ledge(h, share, z, 0, s); for (const k of [0, 0.5, 1]) put([s * (l.reach - l.wide * k), h.high * share, z * h.long]); } }
  return out;
}

test('what you see is what you hit: the solids lie along what is drawn, and what is drawn lies in them', () => {
  for (const [name, most, size] of [['slice', 14, 1], ['cage', 14, 1], ['flank', 14, 1], ['bow', 22, 1], ['half', 22, 0.63]]) {
    const points = drawn(name), solids = pieceSpheres(name);
    const off = points.map((p) => Math.min(...solids.map((s) => Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) - s[3])) * size).sort((a, b) => a - b);
    assert.ok(off[Math.floor(off.length * 0.98)] < 6, `${name}: a shot flies ${off[Math.floor(off.length * 0.98)].toFixed(1)} into its plates before it is stopped`);
    assert.ok(off.at(-1) < 26, `${name}: ${off.at(-1).toFixed(1)} at the worst`);
    // None of it reaches past what is drawn: each solid's own surface, away from the piece, stays by the skin.
    const reach = [0, 1, 2].map((k) => Math.max(...points.map((p) => Math.abs(p[k]))));
    for (const s of solids) for (const k of [0, 1, 2]) assert.ok((Math.abs(s[k]) + s[3] - reach[k]) * size < most, `${name}: ${((Math.abs(s[k]) + s[3] - reach[k]) * size).toFixed(1)} past it along ${'xyz'[k]}`);
  }
});

test('and what the kit draws of each lies in its solids: the hulls, the engine block, and every loose thing in its box', () => {
  for (const [name, most, worst] of [['slice', 14, 26], ['cage', 14, 26], ['flank', 14, 26], ['bow', 14, 26], ['engines', 6, 9], ['half', 16, 46], ['whole', 16, 54], ['ribs', 14, 26], ['nave', 14, 26]]) { // (at worst a whole one's mast, too thin to meet)
    const k = createKit(), solids = pieceSpheres(name), { draw, unit } = LITTER[name];
    draw(k);
    const { array } = k.finish({ shade: false, flat: true }).attributes.position, off = [];
    for (let i = 0; i < array.length; i += 27) off.push(Math.min(...solids.map((s) => Math.hypot(array[i] * unit - s[0], array[i + 1] * unit - s[1], array[i + 2] * unit - s[2]) - s[3])));
    off.sort((a, b) => a - b);
    assert.ok(off[Math.floor(off.length * 0.97)] < most && off.at(-1) < worst, `${name}: ${off[Math.floor(off.length * 0.97)].toFixed(1)}, ${off.at(-1).toFixed(1)} at the worst`);
  }
  for (const [name, { mid, half }] of Object.entries(LOOSE)) {
    const k = createKit(), { draw, unit } = LITTER[name], reach = [0, 0, 0];
    draw(k);
    const { array } = k.finish({ shade: false, flat: true }).attributes.position;
    for (let i = 0; i < array.length; i++) reach[i % 3] = Math.max(reach[i % 3], Math.abs(array[i] * unit - mid[i % 3]));
    for (const c of [0, 1, 2]) assert.ok(Math.abs(reach[c] - half[c]) < 3.5, `${name} reaches ${reach[c].toFixed(1)} along ${'xyz'[c]}, its box ${half[c]}`);
  }
});

const CONE = Array.from({ length: 11 }, (_, i) => (i - 5) / 10);
/** Of the six sides of a place, how many no shot comes from: none of a few lines within a cone of it is clear for `far`. */
function hiddenSides(at, turn, solids, far = 400) {
  const near = solids.filter((s) => Math.hypot(...[0, 1, 2].map((k) => s.pos[k] - at[k])) < far + s.radius), rays = [];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const side = [];
    for (const u of CONE) for (const v of CONE) { const d = [0, 0, 0]; d[a] = s; d[(a + 1) % 3] = u; d[(a + 2) % 3] = v; const n = Math.hypot(...d); side.push(new Vector3(...d).multiplyScalar(far / n).applyQuaternion(turn).toArray()); }
    rays.push(side);
  }
  return rays.filter((side) => side.every((d) => near.some((s) => offLine(s.pos, at, [0, 1, 2].map((k) => at[k] + d[k])) < s.radius))).length;
}

test('no place is hidden from more than two sides, the middle of every ring among them', () => {
  for (const { ships } of layouts.slice(0, 12)) {
    const solids = ships.flatMap(spheresOf);
    for (const s of ships) for (const p of s.pieces) {
      const places = /slice|cage/.test(p.name) ? [p.pos] : [];
      for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) places.push([p.pos[0] + x * p.reach * 1.1, p.pos[1] + y * p.reach * 1.1, p.pos[2] + z * p.reach * 1.1]);
      for (const at of places) {
        if (solids.some((o) => Math.hypot(...[0, 1, 2].map((k) => o.pos[k] - at[k])) < o.radius + 10)) continue;
        assert.ok(hiddenSides(at, new Quaternion(...p.turn), solids) <= 2, `${p.name}: ${hiddenSides(at, new Quaternion(...p.turn), solids)}`);
      }
    }
  }
});
