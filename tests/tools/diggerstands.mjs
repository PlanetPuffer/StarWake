// Where the Bloom's digger stands to drill each thing of a base, found from the drawing: src/sim/diggerstands.js, written anew. The sim may not read a drawing, and its solids are not where the drawn faces are; so for each
// thing the places are looked for once, here: those where the most of the ring's blades have a face before them at once, and where the sim's solids leave it open to your shots (isShot, tests/diggerkit.js: no place
// where any weapon misses). Beside them it keeps what each thing's were made from (`madeFrom`): run it when the look of a building, a gun, the town or the wall has changed (tests/diggerstands.test.js then fails):
//   node tests/tools/diggerstands.mjs [--dry]   (--dry: only what it found, thing by thing)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { drawPiece, piecesOf } from '../../src/render/base/build.js';
import { buildShipMesh } from '../../src/render/ships.js';
import { LOTS, SECTIONS, WALL } from '../../src/gen/baseplan.js';
import { GARAGE, GARAGE_GATE } from '../../src/gen/garageplan.js';
import { sceneOf } from '../../src/sim/base.js';
import { DIGGER } from '../../src/sim/digger.js';
import { BASES, baseSim, withLoad } from '../basefightkit.js';
import { MEETS, isShot, shotsIn } from '../diggerkit.js';

const R = DIGGER.radius, CELL = 0.25, HIGH = 2 * R, STEP = 0.5, LEAST = 1.2; // (what is lower than LEAST over the ground, a kerb or a pad, is no face)
const APART = 2 * R + 1;  // units between two places of one thing: one digger beside another
const FAIR = 0.7, SOME = 0.45; // of the best place's share of blades that meet something, what another must have to be kept: any; the best of its side, or along the wall, so that there is a way from everywhere
const TOWN = 138;         // units: the tower's foot as the sim has it. No shot of yours goes through that, so nothing may stand in it

/** The triangles of `parts` (each [x, y, z, ...] three points at a time), seen by one who comes along (dx, dz): the nearest face by cell, as how far out it lies (against the way). */
function seen(pos, dx, dz) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pos.length; i += 3) { const u = pos[i] * -dz + pos[i + 2] * dx; if (u < lo) lo = u; if (u > hi) hi = u; }
  const wide = Math.ceil((hi - lo) / CELL) + 1, tall = Math.ceil(HIGH / CELL), map = new Float32Array(wide * tall).fill(-Infinity), p = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < pos.length; i += 9) {
    for (let k = 0; k < 3; k++) { const x = pos[i + 3 * k], z = pos[i + 3 * k + 2]; p[k][0] = (x * -dz + z * dx - lo) / CELL; p[k][1] = pos[i + 3 * k + 1] / CELL; p[k][2] = -(x * dx + z * dz); }
    const [a, b, c] = p, area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-6) continue;
    const u0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), u1 = Math.min(wide - 1, Math.floor(Math.max(a[0], b[0], c[0]))), v0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), v1 = Math.min(tall - 1, Math.floor(Math.max(a[1], b[1], c[1])));
    for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) {
      const k1 = ((u - a[0]) * (c[1] - a[1]) - (v - a[1]) * (c[0] - a[0])) / area, k2 = ((b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0])) / area;
      if (k1 < -1e-6 || k2 < -1e-6 || k1 + k2 > 1 + 1e-6) continue;
      const out = a[2] + k1 * (b[2] - a[2]) + k2 * (c[2] - a[2]), at = v * wide + u;
      if (out > map[at]) map[at] = out;
    }
  }
  return { lo, hi, at(u, v) { const i = Math.round((u - lo) / CELL); return i < 0 || i >= wide ? -Infinity : map[Math.min(tall - 1, Math.round(v / CELL)) * wide + i]; } };
}

const RING = [], DISC = [];
for (let v = LEAST; v < HIGH; v += CELL) for (let u = -5; u <= 5; u += CELL) if (Math.hypot(u, v - R) <= 4.9) DISC.push([u, v]);
for (const r of [2.86, 4.4]) for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12, v = R + r * Math.cos(a); if (v >= LEAST) RING.push([r * Math.sin(a), v]); }
/** How far out its middle stands at `u` across the way, and what share of its blades then meet a face; `out` given: at that place. */
function stood(view, u, out = null) {
  let first = -Infinity, met = 0;
  for (const [a, v] of DISC) first = Math.max(first, view.at(u + a, v));
  if (first === -Infinity) return null;
  const far = out ?? first + DIGGER.close;
  for (const [a, v] of RING) if (far - view.at(u + a, v) <= MEETS) met++;
  return { out: far, share: met / RING.length, close: far - first };
}

const tenth = (v) => +v.toFixed(1);
/** Place `p` as the table has it: to a tenth of a unit and a whole degree. */
const rowOf = ({ x, z, a }) => [tenth(x), tenth(z), Math.round((a * 180) / Math.PI)];
/** The best places at a thing drawn as any of `drawn`, come at along `ways` (radians): `[{ x, z, a, share }]`, the best of each side and what else is good and stands clear of those; along a `line` only such. `fits(x, z)`: whether one may stand there; `open(row)`: whether it can be shot there, at the place as the table has it. */
function places(drawn, ways, { fits = () => true, open = () => true, line = false } = {}) {
  const all = [], known = new Map(), isOpen = (p) => { if (!known.has(p)) known.set(p, open(rowOf(p))); return known.get(p); };
  for (const a of ways) {
    const dx = Math.cos(a), dz = Math.sin(a), views = drawn.map((pos) => seen(pos, dx, dz));
    for (let u = Math.ceil(views[0].lo / STEP) * STEP; u <= views[0].hi; u += STEP) {
      const at = stood(views[0], u);
      if (!at) continue;
      let { share } = at;
      for (const view of views.slice(1)) { const also = stood(view, u, at.out); share = also && Math.abs(also.close - DIGGER.close) < 0.4 ? Math.min(share, also.share) : 0; }
      const x = -dz * u - dx * at.out, z = dx * u - dz * at.out;
      if (share > 0 && fits(x, z)) all.push({ x, z, a, share });
    }
  }
  all.sort((p, q) => q.share - p.share || p.a - q.a || p.x - q.x);
  const kept = [], sides = new Set(), most = all.find(isOpen)?.share ?? 0;
  if (!line) for (const p of all) { const side = Math.round((p.a * 4) / Math.PI) % 8; if (p.share >= SOME * most && !sides.has(side) && isOpen(p)) { sides.add(side); kept.push(p); } }
  for (const p of all) if (p.share >= (line ? SOME : FAIR) * most && kept.length < (line ? 40 : 12) && kept.every((q) => Math.hypot(p.x - q.x, p.z - q.z) >= APART) && isOpen(p)) kept.push(p);
  return { kept, best: most };
}

const AROUND = Array.from({ length: 24 }, (_, k) => (k * Math.PI) / 12);
const LEVELS = [1, 2, 3], LEVEL = 200, full = withLoad(BASES.full, 'light');
const pieces = (base) => piecesOf({ ...sceneOf(base), fight: true });
/** Pieces `names` of `base` as triangles, about (x, z) and turned back by `yaw`, their heights over the ground. */
function soup(parts, names, { x = 0, z = 0, yaw = 0 } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), out = [];
  for (const name of names) {
    if (!parts[name]) continue;
    const site = drawPiece(name, parts[name], () => true), { pos } = site.s;
    for (let i = 0; i < pos.length; i += 3) { const px = pos[i] - x, pz = pos[i + 2] - z; out.push(px * c - pz * s, pos[i + 1] - LEVEL, px * s + pz * c); }
  }
  return out;
}

const IDS = [...new Set(Object.values(full.lots).map(({ id }) => id))].filter((id) => id !== 'garage'), lot = LOTS[0];
const only = (thing) => ({ ...pieces({ ...full, lots: { [lot.id]: thing } }), yard: { lots: LOTS.map(({ id }) => (id === lot.id ? thing : null)), inside: [] } });
/** The yard of one lot: what of it lies near that. */
const near = (pos, far) => { const out = []; for (let i = 0; i < pos.length; i += 9) if (Math.max(Math.abs(pos[i]), Math.abs(pos[i + 2]), Math.abs(pos[i + 3]), Math.abs(pos[i + 5]), Math.abs(pos[i + 6]), Math.abs(pos[i + 8])) < far) for (let k = 0; k < 9; k++) out.push(pos[i + k]); return out; };
const high = Object.fromEntries(SECTIONS.map(({ id }) => [id, { level: 3 }])); // (what the wall beside it hides at any level it hides at this)
/**
 * What it drills, thing by thing: `{ name (its key in the table), drawn (its triangles, each way it may be drawn), ways (to come at it by), fits, line }` as `places` takes them; and what stands there in a fight: `base`,
 * the thing's place in that (`at`) and the frame its places are in (none: the base's own). A gun is no solid: shots are only stopped by what stands.
 */
export function* things() {
  for (const id of IDS) for (const level of LEVELS) yield { name: `${id}${level}`, drawn: [near(soup(only({ id, level }), ['yard'], lot), 40)], ways: AROUND, base: { ...full, lots: { [lot.id]: { id, level } } }, at: lot.id, frame: lot };
  for (const level of LEVELS) {
    const bays = LEVELS.map((bay) => soup(pieces({ ...full, lots: { ...full.lots, [GARAGE.id]: { id: 'garage', level, bay } } }), ['garage'], GARAGE));
    yield { name: `garage${level}`, drawn: bays, ways: AROUND, base: { ...full, lots: { [GARAGE.id]: { id: 'garage', level } }, walls: high }, at: GARAGE.id, frame: GARAGE };
  }

  // The guns, each in its own frame.
  {
    const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base: full }), had = new Set();
    for (const { ship } of sim.baseFight.guns.guns) {
      const p = ship.flight.position;
      if (p.y - sim.terrain.surfaceAt(p.x, p.z) > 12 || had.has(ship.role) || ship.role === 'beamtower' || ship.role === 'rocketcarrier' || ship.role === 'repairrig') continue;
      had.add(ship.role);
      const mesh = buildShipMesh(ship.plan, ship.palette, { ground: true }), pos = [], v = new THREE.Vector3(), high = p.y - sim.terrain.surfaceAt(p.x, p.z);
      mesh.updateMatrixWorld(true);
      mesh.traverse((m) => { if (!m.isMesh || !m.visible) return; const at = m.geometry.attributes.position, { index } = m.geometry; for (let i = 0; i < (index?.count ?? at.count); i++) { v.fromBufferAttribute(at, index ? index.getX(i) : i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y + high, v.z); } });
      yield { name: ship.role, drawn: [0, 0.5, -0.5].map((by) => pos.map((n, i) => (i % 3 === 1 ? n + by : n))), ways: AROUND }; // (the ground before it may lie so much lower or higher than under it)
    }
  }
  { // The town under the tower, however much of it is lived in, with its bridges and without.
    const towns = []; for (const homes of [0, ...LEVELS]) for (const over of [false, true]) towns.push(soup({ town: { homes, reach: SECTIONS.map(() => over) } }, ['town']));
    const round = Array.from({ length: 72 }, (_, k) => (k * Math.PI) / 36);
    yield { name: 'tower', drawn: towns, ways: round, fits: (x, z) => Math.hypot(x, z) >= TOWN, base: { ...full, lots: {}, walls: high }, at: 'tower' };
  }
  for (const { id, sides } of SECTIONS) for (const level of LEVELS) {
    const base = { ...full, walls: { ...full.walls, [id]: { level } } }, bare = { ...base, lots: {} };
    const drawn = [base, ...(id === GARAGE_GATE.section ? [bare] : [])].map((b) => soup(pieces(b), [`wall${id}`, ...(id === GARAGE_GATE.section ? ['gateleft', 'gateright'] : [])]));
    const ways = sides.map((i) => { const [[ax, az], [bx, bz]] = [WALL[i], WALL[(i + 1) % WALL.length]], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l, s = nx * ax + nz * az > 0 ? -1 : 1; return Math.atan2(nz * s, nx * s); });
    yield { name: `wall${id}.${level}`, drawn, ways, line: true, base: { ...full, lots: {}, walls: { ...high, [id]: { level } } }, at: `wall${id}` };
  }
}

/** What the places `rows` of a thing were made from: its triangles as they are `drawn`, the digger's own measures, and the rows themselves, so that neither can change without the other. */
export function madeFrom(drawn, rows) {
  let h = 0x811c9dc5;
  const put = (v) => { h = Math.imul(h ^ (Math.round(v * 100 + 0.137) | 0), 0x01000193) >>> 0; }; // (to a hundredth, and no even hundredth on the edge between two: a last bit of a sine is no new drawing)
  [DIGGER.radius, DIGGER.close, MEETS].forEach(put);
  for (const pos of drawn) for (const v of pos) put(v);
  for (const row of rows) row.forEach(put);
  return h;
}

/** Whether a digger at place `[x, z, way]` of a thing can be shot, in a fight at its base. */
function openAt({ base, at, frame: { x: mx, z: mz, yaw } = { x: 0, z: 0, yaw: 0 } }) {
  const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base }), landed = shotsIn(sim), on = sim.standing.find(({ stand }) => stand.at === at), c = Math.cos(yaw), s = Math.sin(yaw);
  return ([x, z, way]) => { const a = (way * Math.PI) / 180, dx = Math.cos(a) * c + Math.sin(a) * s, dz = Math.sin(a) * c - Math.cos(a) * s; return isShot(landed({ on, x: mx + x * c + z * s, z: mz + z * c - x * s, yaw: Math.atan2(-dx, -dz) }, true)); };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const table = [], made = [];
  for (const thing of things()) {
    const { name, drawn, ways, fits, line, base } = thing, { kept, best } = places(drawn, ways, { fits, line, open: base && openAt(thing) }), rows = kept.map(rowOf);
    console.log(name.padEnd(16), String(kept.length).padStart(2), 'best', best.toFixed(2), 'least kept', (kept.at(-1)?.share ?? 0).toFixed(2));
    table.push(`  '${name}': [${rows.map((row) => `[${row.join(', ')}]`).join(', ')}],`);
    made.push(`  '${name}': ${madeFrom(drawn, rows)},`);
  }
  if (!process.argv.includes('--dry')) writeFileSync(new URL('../../src/sim/diggerstands.js', import.meta.url), `// Made by tests/tools/diggerstands.mjs from the drawing: do not change it by hand.
/** Where the digger's middle stands as it drills each thing, and which way it faces then (degrees): \`[x, z, way]\`, the best first. A building's by its level and a gun's by its role, each in its own frame; the tower's and the wall's by section and level as the base lies. */
export const DIGGER_STANDS = Object.freeze({
${table.join('\n')}
});
/** What each thing's places were made from, the drawing and themselves (madeFrom, there): the game reads none of it and is built without it, tests/diggerstands.test.js does. */
export const DIGGER_MADE = /* @__PURE__ */ Object.freeze({
${made.join('\n')}
});
`);
  process.exit(0);
}
