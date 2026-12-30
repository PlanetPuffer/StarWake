// The rogues' space (docs/superpowers/specs/2026-12-29-rogue-sector-design.md, sections 2 and 3) as plain data: big ships
// come apart, adrift. The lanes come first and the ships are laid beside them: one lane right through from where you come
// in, and LANE_OPEN between any two ships. No great piece lies alone: each stands in line with the others of its own ship, a
// little turned and out of true, in that ship's one paint, and small scrap is only at a fresh cut.
import { Quaternion, Vector3 } from 'three';
import { LOOSE, PIECES, pieceSpheres } from './roguesolids.js';

/** Open space at least between one ship's pieces and the next's, and across the lane you come in by. */
export const LANE_OPEN = 250;
/** Open either side of the middle of a thick place's rings, all the way through. */
export const THROUGH = 54;
/** Nothing stands this near where you come in, nor this near the arena's edge. */
export const ENTRY_OPEN = 220;
const EDGE = 90;
/** Most loose pieces at one cut. */
export const SCRAP_MOST = 5;
const TRIES = 60, LAYOUTS = 400;
const CORE = 0.7; // a piece reaches at least so much of its half width to every side of its middle line

/** Old paints: one a ship. */
export const PAINTS = Object.freeze({ navy: 0x234a86, white: 0xe6e6e0, red: 0xb8332e, green: 0x2f8f7c, sky: 0x6fa6cc, teal: 0x17707e, rose: 0xb86a6e, grey: 0xc3cacf });

// What a ship came apart into, bow first or stern first.
const THIN = [
  ['bow', 'cage', 'slice', 'flank', 'slice', 'cage', 'engines'], ['bow', 'cage', 'slice', 'slice', 'cage', 'engines'], ['bow', 'cage', 'slice', 'cage', 'flank', 'engines'],
  ['engines', 'cage', 'slice', 'slice', 'cage', 'bow'], ['engines', 'cage', 'flank', 'slice', 'cage', 'bow'],
];
/** For where there is less room. */
const SHORT = [['bow', 'cage', 'slice', 'cage', 'engines'], ['engines', 'cage', 'flank', 'cage', 'bow'], ['bow', 'cage', 'slice', 'flank', 'engines'], ['engines', 'flank', 'slice', 'cage', 'bow']];
const THICK = [['bow', 'slice', 'cage', 'slice', 'cage'], ['bow', 'cage', 'slice', 'cage', 'slice'], ['slice', 'cage', 'slice', 'cage', 'engines'], ['cage', 'slice', 'cage', 'slice', 'engines']];

/** What is shut stands far off a plated ring, so that nobody in the ring is hidden from that side too, and one flying through has room to turn out; nearer to frames, which hide nobody. */
const SHUT = /bow|engines/, OPEN = /cage|flank/;
const gapAt = (r, a, b, thick) => (!SHUT.test(a) && !SHUT.test(b) ? r.range(30, 42) : !thick && (OPEN.test(a) || OPEN.test(b)) ? r.range(44, 56) : r.range(120, 150));

const V = (a) => new Vector3(...a), UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, -1);
/** Turned by `yaw`, then `pitch`, then `roll`. */
const turned = (yaw, pitch, roll) => new Quaternion().setFromAxisAngle(UP, yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll));

/** A piece as data: its spheres where it lies, all within `reach` of its middle. */
function piece(name, at, turn, size) {
  const reach = Math.max(...pieceSpheres(name).map(([x, y, z, r]) => Math.hypot(x, y, z) + r)) * size;
  return { name, reach, pos: at.toArray(), turn: turn.toArray(), size, spheres: pieceSpheres(name).map(([x, y, z, r]) => ({ pos: new Vector3(x, y, z).multiplyScalar(size).applyQuaternion(turn).add(at).toArray(), radius: r * size })) };
}

/** A ship of `names` in line about `middle`, its bow toward `lie`'s ahead: thick, its rings close to true and their way through (`through`, its two ends) kept open. Null, before its many spheres are made, if a few that lie well within them are not `clear`. */
function shipOf(r, names, middle, lie, thick, clear) {
  const parts = [], sizes = names.map((n) => (n === 'engines' ? r.range(2.9, 3.2) : thick ? r.range(1.27, 1.32) : r.range(1.1, 1.2)));
  let along = 0;
  names.forEach((name, i) => {
    const half = (PIECES[name].long * sizes[i]) / 2, ring = thick && /slice|cage/.test(name), off = ring ? 5 : thick ? 60 : 20, tilt = ring ? 0.05 : 0.1;
    along += half;
    parts.push({ name, along, size: sizes[i], x: r.range(-off, off), y: r.range(-off, off), turn: [r.range(-tilt, tilt), r.range(-tilt, tilt), r.range(-0.3, 0.3)] });
    along += half + (names[i + 1] ? gapAt(r, name, names[i + 1], thick) : 0);
  });
  const middles = parts.map((p) => new Vector3(p.x, p.y, p.along - along / 2).applyQuaternion(lie).add(middle));
  if (clear && !clear(parts.flatMap((p, i) => [-0.5, 0, 0.5].map((share) => ({ pos: new Vector3(0, 0, share * PIECES[p.name].long * p.size).applyQuaternion(lie).add(middles[i]).toArray(), radius: CORE * PIECES[p.name].wide * p.size }))))) return null;
  const pieces = parts.map((p, i) => piece(p.name, middles[i], lie.clone().multiply(turned(p.turn[1] + (names[0] === 'engines' ? Math.PI : 0), p.turn[0], p.turn[2])), p.size));
  let through = null;
  if (thick) {
    const rings = parts.flatMap((p, i) => (/slice|cage/.test(p.name) ? [i] : [])), first = rings[0], last = rings.at(-1);
    const out = (i, way) => middles[i].clone().addScaledVector(new Vector3(0, 0, way).applyQuaternion(lie), (PIECES[parts[i].name].long * parts[i].size) / 2 + 40).toArray();
    through = [out(first, -1), ...rings.map((i) => middles[i].toArray()), out(last, 1)];
  }
  return { pieces, through };
}

const apart2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
/** How far `p` is from the line from `a` to `b`. */
export function offLine(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], n = x * x + y * y + z * z;
  const t = n ? Math.max(0, Math.min(1, (px * x + py * y + pz * z) / n)) : 0, dx = px - x * t, dy = py - y * t, dz = pz - z * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
/** Whether pieces `a` and `b` have less than `room` open between them: by the ball round each first, for each is some hundred spheres. */
function near(a, b, room) {
  if (apart2(a.pos, b.pos) >= (a.reach + b.reach + room) ** 2) return false;
  const by = a.spheres.filter((s) => apart2(s.pos, b.pos) < (s.radius + b.reach + room) ** 2);
  return by.length > 0 && b.spheres.some((o) => by.some((s) => apart2(s.pos, o.pos) < (s.radius + o.radius + room) ** 2));
}
const spheresOf = (ship) => ship.pieces.flatMap((p) => p.spheres);
/** The clear way round the middle line of a thick place, the least of it. */
const wayThrough = (ship) => Math.min(...ship.through.slice(1).flatMap((b, i) => spheresOf(ship).map((s) => offLine(s.pos, ship.through[i], b) - s.radius)));

/** Whether `balls` are where no ship may lie: past the arena's edge, on the way in or in the lane; null if none is. */
function inTheWay(balls, arena, lane) {
  if (balls.some((s) => Math.hypot(...s.pos) + s.radius > arena - EDGE)) return 'outside';
  if (balls.some((s) => Math.hypot(...s.pos) - s.radius < ENTRY_OPEN)) return 'on the way in';
  if (balls.some((s) => offLine(s.pos, ...lane) - s.radius < LANE_OPEN / 2)) return 'in the lane';
  return null;
}
/** What is wrong with where `ship` lies, in a sector `arena` in radius with `lane` ([from, to]) and `others` already in it: null if nothing is. */
function amiss(ship, arena, lane, others) {
  const misplaced = inTheWay(spheresOf(ship), arena, lane);
  if (misplaced) return misplaced;
  if (ship.pieces.some((p, i) => ship.pieces.slice(i + 1).some((o) => near(p, o, 12)))) return 'its own pieces touch';
  if (ship.through && wayThrough(ship) < THROUGH) return 'no way through';
  if (others.some((o) => o.pieces.some((q) => ship.pieces.some((p) => near(p, q, LANE_OPEN))))) return 'too near another';
  return null;
}
/** Everything wrong with a whole layout, in words: none, or it was thrown away. */
export const layoutFaults = ({ arena, lane, ships }) => ships.flatMap((s, i) => amiss(s, arena, lane, ships.slice(0, i)) ?? []);

// Where each ship lies, before the sector is turned over (its left and right, and which is over and which under, are drawn):
// `at` the middle's ranges, `yaw` and `pitch` its line's. Yours to pass beside, the great wreck, the thick one across and
// ahead, the other thick one far out on the first one's side, one high on the other, going away, and one behind you.
const PLACES = [
  { kind: 'thin', at: [[-440, -330], [-60, 70], [-300, -120]], yaw: [-0.2, 0.2], pitch: [-0.08, 0.08] },
  { kind: 'wreck', at: [[350, 480], [-190, -60], [-620, -440]], yaw: [-0.9, 0.9], pitch: [-0.1, 0.1] },
  { kind: 'thick', at: [[-100, 250], [290, 420], [-1200, -1020]], yaw: [1.1, 1.9], pitch: [-0.1, 0.1] },
  { kind: 'thick', at: [[-1050, -850], [-330, 200], [-800, -200]], yaw: [-0.7, 0.7], pitch: [-0.25, 0.25] },
  { kind: 'thin', short: true, at: [[720, 980], [180, 420], [-520, 0]], yaw: [-0.6, 0.6], pitch: [-0.15, 0.15] },
  { kind: 'thin', short: true, at: [[-650, -350], [-300, 300], [600, 950]], yaw: [0.6, 2.5], pitch: [-0.2, 0.2] },
];
/** The six far off, over the edge of the world: which, where (a way out and how far), before each is drawn a little aside. Sky: never reached. */
const FAR = [['whole', -0.4, 0.09, 3800], ['ribs', 0.46, 0.13, 3700], ['half', 0.17, -0.09, 3950], ['nave', -0.81, -0.02, 3600], ['whole', 0.9, 0.01, 3700], ['half', -0.07, 0.16, 4750]];

function layShip(r, place, arena, lane, others) {
  const stood = others.flatMap((o) => o.pieces), clear = (balls) => !inTheWay(balls, arena, lane) && !balls.some((b) => stood.some((p) => apart2(b.pos, p.pos) < (b.radius + CORE * PIECES[p.name].wide * p.size + LANE_OPEN) ** 2));
  for (let t = 0; t < TRIES; t++) {
    const middle = V(place.at.map(([a, b]) => r.range(a, b))), lie = turned(r.range(...place.yaw) + (r.chance(0.5) ? Math.PI : 0), r.range(...place.pitch), 0);
    let ship;
    if (place.kind === 'wreck') ship = { pieces: [piece('half', middle, lie.multiply(turned(0, 0, r.range(-0.15, 0.15))), r.range(0.6, 0.66))], through: null };
    else ship = shipOf(r, r.pick(place.kind === 'thick' ? THICK : place.short ? SHORT : THIN), middle, lie, place.kind === 'thick', clear);
    if (ship && !amiss(ship, arena, lane, others)) return { kind: place.kind, ...ship };
  }
  return null;
}

/** Up to SCRAP_MOST loose things off each fresh cut of `ship` (the open ends of its bow and rings), clear of all that stands and of the way through it. */
function scrapOf(r, ship, solids, placed) {
  const out = [];
  for (const p of ship.pieces) {
    if (!/slice|bow/.test(p.name)) continue;
    const turn = new Quaternion(...p.turn), at = V(p.pos), { long, wide } = PIECES[p.name], most = r.int(3, SCRAP_MOST);
    for (let i = 0; i < most; i++) for (let t = 0; t < 12; t++) {
      const kind = r.pick(['plate', 'plate', 'plate', 'girder', 'tank']), size = r.range(0.5, 0.95), a = r.range(0, Math.PI * 2), off = r.range(0.75, 1.3) * wide * p.size;
      const pos = new Vector3(Math.cos(a) * off, Math.sin(a) * off, (long * p.size) / 2 + r.range(8, 60)).applyQuaternion(turn).add(at);
      const { mid, half } = LOOSE[kind], radius = Math.hypot(...half) * size, lies = turn.clone().multiply(turned(r.range(-0.7, 0.7), r.range(-0.7, 0.7), a));
      const middle = V(mid).multiplyScalar(size).applyQuaternion(lies).add(pos).toArray();
      if (Math.hypot(...middle) < ENTRY_OPEN || solids.some((s) => apart2(s.pos, middle) < (s.radius + radius + 2) ** 2) || placed.some((s) => apart2(s.pos, middle) < (s.radius + radius + 2) ** 2)) continue;
      if (ship.through?.slice(1).some((b, k) => offLine(middle, ship.through[k], b) - radius < THROUGH)) continue;
      const thing = { kind, pos: middle, radius, turn: lies.toArray(), size, half: half.map((h) => h * size) };
      placed.push(thing);
      out.push(thing);
      break;
    }
  }
  return out;
}

/** Where the gangs will be at work (PR 2 of the spec; nothing stands there yet): cutters at a fresh cut of each ship, a tug's way along the lane's side, and a hauler's berth beside the great wreck. */
function workOf(ships, side) {
  const cuts = ships.filter((s) => s.kind !== 'wreck').map((s) => {
    const p = s.pieces.find((q) => /slice|bow/.test(q.name)), turn = new Quaternion(...p.turn), { long, wide } = PIECES[p.name];
    return { ship: ships.indexOf(s), at: new Vector3(-side * wide, 0, long / 2).multiplyScalar(p.size).applyQuaternion(turn).add(V(p.pos)).toArray() };
  });
  const wreck = ships.find((s) => s.kind === 'wreck').pieces[0], beside = V(wreck.pos);
  return { cuts, berth: beside.clone().add(new Vector3(-side * 150, -60, 0)).toArray() };
}

/**
 * The rogues' space of rng `r` in an arena `arena` in radius: `lane` ([from, to], through where you come in), `ships`
 * (`{ kind, tint, pieces: [{ name, pos, turn, size, spheres }], through, scrap }`, `through` the way through a thick one's
 * rings), `far` (`[{ name, pos, turn, size, tint }]`) and `work` (see workOf). A layout with a fault is thrown away.
 */
export function planRogueSpace(r, arena) {
  for (let n = 0; n < LAYOUTS; n++) {
    const side = r.chance(0.5) ? 1 : -1, high = r.chance(0.5) ? 1 : -1;
    const way = AHEAD.clone().applyQuaternion(turned(r.range(-0.08, 0.08), r.range(-0.06, 0.06), 0)), lane = [way.clone().multiplyScalar(-arena).toArray(), way.clone().multiplyScalar(arena).toArray()];
    const ships = [];
    for (const [i, place] of PLACES.entries()) {
      const flip = i > 1 ? high : 1; // the great wreck stays under your way, over the world
      const laid = layShip(r, { ...place, at: [place.at[0].map((x) => x * side), place.at[1].map((y) => y * flip), place.at[2]] }, arena, lane, ships);
      if (!laid) break;
      ships.push(laid);
    }
    if (ships.length < PLACES.length) continue;
    const paints = Object.values(PAINTS).map((p) => [r.next(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    const solids = ships.flatMap(spheresOf), placed = [];
    ships.forEach((s, i) => { s.tint = paints[i]; });
    for (const s of ships) s.scrap = scrapOf(r, s, solids, placed);
    const far = FAR.map(([name, yaw, pitch, away], i) => ({
      name, pos: AHEAD.clone().applyQuaternion(turned((yaw + r.range(-0.1, 0.1)) * side, pitch + r.range(-0.03, 0.03), 0)).multiplyScalar(away).toArray(),
      turn: turned(r.range(0, Math.PI * 2), r.range(-0.2, 0.2), r.range(-0.25, 0.25)).toArray(), size: r.range(1.1, 1.25), tint: paints[(i + 3) % paints.length],
    }));
    return { arena, lane, ships, far, work: workOf(ships, side), tries: n + 1 };
  }
  throw new Error('no layout of the rogues\' space has its lanes clear');
}
