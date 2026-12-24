// The dead ship's hull (see src/render/deadship.js), drawn from its plan (gen/deadshipplan.js): every box the sim collides
// with is plated, ribbed and torn at its open edges, and nothing else that looks solid stands more than a few units off
// one, so what looks open is open. Cold grey; a few pale lamps still lit, one amber mark on the dead reactor.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { WAY } from '../gen/deadshipplan.js';
import { createKit } from './meshkit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const OUT = 0x7d858e, IN = 0x6d747d, DECK = 0x5c636c, DARK = 0x3e434b, FRAME = 0x565d67, RUST = 0x625950, PIPE = 0x6a7077, PALE = 0x9ba3ab, SOOT = 0x1a1d21;
const LAMP = 0xcfe0ea, AMBER = 0xffa63c;
/** Its plating's thickness, and half a piece's length. */
const WALL = 12, HALF = 42;
/** The parts lofted whole over their boxes, not plated. */
const LOFTED = ['tower', 'pod', 'prow'];
/** Its eight long edges round, from the top right: which of the sides between each two are open, by the kind of piece. */
const OPEN = { roofless: (f) => (f > 0 ? [2, 1] : [0, 1]), heart: () => [1], sideless: (f) => (f > 0 ? [3] : [7]) };

/** Nothing torn or hung comes this near the line through it. */
const LINE = 18;
const STRETCH = new THREE.Line3(), NEAREST = new THREE.Vector3();

/** How far its lamps' light goes. */
const REACH = 66, MARK = 110;

/** The lamps of `plan` still lit: where each hangs, the two half edges of its glass, how far its light goes, and whether it is the amber mark. */
export function lampsOf(plan) {
  const lamps = [];
  plan.pieces.forEach(({ kind, flip, center, turn, size: [x], middles }, i) => {
    const q = turn ?? new THREE.Quaternion(), way = (a, b, c) => V(a, b, c).applyQuaternion(q), at = (a, b, c) => way(a, b, c).add(center);
    const put = (p, u, v) => lamps.push({ piece: i, at: p, u, v, reach: REACH });
    if (['hall', 'heart', 'roofless', 'sideless'].includes(kind)) {
      const side = kind === 'sideless' ? flip : -flip; // on a wall that stands, and is not behind the reactor
      for (const z of [-21, 21]) put(at(side * (x - WALL - 2), 14, z), way(0, 0, 3.4), way(0, 0.7, 0));
    }
    const under = { way: WAY.high / 2, twin: 30 }[kind];
    if (under) for (const m of middles) for (const z of [-30, 0, 30]) put(m.clone().add(way(0, under - 2, z)), way(2.6, 0, 0), way(0, 0, 0.7));
  });
  const { center, half, piece } = plan.solids.find((s) => s.part === 'reactor'), top = V(center[0], center[1] + half[1], center[2]);
  lamps.push({ piece, at: top.clone().add(V(0, 12, 0)), reach: MARK, amber: true });
  return lamps;
}

/**
 * Piece `i` of `plan`, drawn in steps (a generator, as buildView's), as two kits: `hull`, and `fine`, what is lost at a
 * distance and on Low (pipes, cables, torn struts). `sight` (see deadshiplight.js) says what is buried and need not be drawn; `lamps` is lampsOf the plan.
 */
export function* drawPiece(plan, i, sight, lamps) {
  const { kind, flip, center, turn, size: [X, Y, C] } = plan.pieces[i], q = turn ?? new THREE.Quaternion();
  const seed = createRng(plan.seed).fork(`dead ship piece ${i}`), k = createKit(seed.int(0, 1e9)), fine = createKit(seed.int(0, 1e9)), { rng } = k;
  const way = (x, y, z) => V(x, y, z).applyQuaternion(q), at = (x, y, z) => way(x, y, z).add(center), Z = way(0, 0, 1);

  const inLine = (p) => plan.line.some((a, j) => j > 0 && STRETCH.set(plan.line[j - 1], a).closestPointToPoint(p, true, NEAREST).distanceTo(p) < LINE);
  const buried = (p) => sight.within(p.x, p.y, p.z);

  for (const s of plan.solids) {
    if (s.piece !== i || LOFTED.includes(s.part)) continue;
    plated(s);
    yield;
  }

  /** Box `s` with its faces plated, what is seen of them. */
  function plated(s) {
    const own = s.turn ?? new THREE.Quaternion(), c = V(...s.center), h = s.half, ax = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map((a) => a.applyQuaternion(own));
    const beam = ['rib', 'girder', 'keel'].includes(s.part), core = s.part === 'reactor';
    k.box(c, h, core ? DARK : IN, s.turn, { lo: 0.55, hi: 0.75 });
    const inward = center.clone().sub(c);
    for (let a = 0; a < 3; a++) {
      for (const sg of [1, -1]) {
        const u = ax[(a + 1) % 3], v = ax[(a + 2) % 3], hu = h[(a + 1) % 3], hv = h[(a + 2) % 3], out = ax[a].clone().multiplyScalar(sg);
        if (Math.min(hu, hv) < 4) continue;
        const face = c.clone().addScaledVector(ax[a], sg * h[a]), corner = face.clone().addScaledVector(u, -hu).addScaledVector(v, -sg * hv), across = v.clone().multiplyScalar(sg);
        const keep = (p) => !sight.within(p.x, p.y, p.z, s);
        if (beam) {
          k.plates(corner, u, across, 2 * hu, 2 * hv, { hex: OUT, du: 15, dv: 15, rise: 0.7, gap: 0.5, miss: 0.08, lo: 0.72, hi: 1.12, keep });
          continue;
        }
        if (Math.min(hu, hv) < 5.5) { // a wall's own edge: bare where it is torn, but for its skin's ends
          k.plates(corner, u, across, 2 * hu, 2 * hv, { hex: DARK, du: 12, dv: 12, rise: 0.6, gap: 0.8, miss: 0.35, lo: 0.7, hi: 1.1, keep });
          continue;
        }
        const from = face.clone().addScaledVector(out, 1), inside = inward.dot(out) > h[a] || sight.first(from.x, from.y, from.z, out.x, out.y, out.z) < 230;
        if (core) k.plates(corner, u, across, 2 * hu, 2 * hv, { hex: OUT, du: 17, dv: 13, rise: 0.8, gap: 0.6, miss: 0, lo: 0.82, hi: 0.98, keep });
        else {
          k.plates(corner, u, across, 2 * hu, 2 * hv, { hex: s.part === 'decks' ? DECK : inside ? IN : OUT, du: inside ? 13 : 19, dv: inside ? 10 : 13, rise: inside ? 0.8 : 1.3, miss: 0.1, lo: 0.7, hi: 1.2, run: 0.35, keep });
          if (rng.chance(0.4)) { // older plates patched over it
            const patch = corner.clone().addScaledVector(u, hu * rng.range(0.2, 1.3)).addScaledVector(across, hv * rng.range(0.2, 1.4));
            k.plates(patch, u, across, hu * 0.6, hv * 0.5, { hex: RUST, du: 9, dv: 7, rise: 1.7, miss: 0.6, lo: 0.6, hi: 0.85, keep });
          }
          if (inside) framed(face, a === 0 ? v : u, a === 0 ? u : v, a === 0 ? hv : hu, a === 0 ? hu : hv, out, keep);
        }
      }
    }
    if (['roof', 'side', 'corner'].includes(s.part)) torn(s, c, h, ax);
  }

  /** Frames up an inner wall at `face`, a quarter of its length `z` apart, and a run of pipes along it. */
  function framed(face, z, w, hz, hw, out, keep) {
    const on = (a, b, e) => face.clone().addScaledVector(z, a * hz).addScaledVector(w, b * hw).addScaledVector(out, e);
    for (const f of [-0.75, -0.25, 0.25, 0.75]) {
      if ([-0.9, -0.45, 0, 0.45, 0.9].some((b) => keep(on(f, b, 2)))) k.bar(on(f, -1, 1.1), on(f, 1, 1.1), 3.6, 3, FRAME, { up: out });
    }
    for (let j = 0; j < 3; j++) {
      const b = rng.range(-0.8, 0.8), sag = rng.range(0.4, 2) / hw, r = rng.range(0.5, 1.1);
      if ([-0.9, -0.4, 0.2, 0.9].some((a) => keep(on(a, b, 2)))) fine.pipe([-1, -0.4, 0.2, 1].map((a, e) => on(a, b + (e % 2) * sag, 2.2)), r, PIPE, 2);
    }
  }

  /** Struts and strips of skin standing out of each edge of box `s` with nothing beyond it. */
  function torn(s, c, h, ax) {
    for (let e = 0; e < 3; e++) {
      for (const sg of [1, -1]) {
        if (h[e] < 10 || buried(c.clone().addScaledVector(ax[e], sg * (h[e] + 1.5)))) continue;
        const a = (e + 1) % 3, b = (e + 2) % 3, [long, thin] = h[a] > h[b] ? [a, b] : [b, a];
        for (let j = 0; j < h[long] / 5; j++) {
          const foot = c.clone().addScaledVector(ax[e], sg * (h[e] - 1)).addScaledVector(ax[long], rng.range(-1, 1) * h[long]).addScaledVector(ax[thin], rng.range(-0.8, 0.8) * h[thin]);
          const tip = foot.clone().addScaledVector(ax[e], sg * rng.range(3, 13)).addScaledVector(ax[thin], rng.range(-3, 3)).addScaledVector(ax[long], rng.range(-3, 3));
          if (buried(tip) || inLine(tip)) continue;
          if (rng.chance(0.86)) fine.bar(foot, tip, rng.range(0.7, 1.6), rng.range(0.7, 1.6), DARK, { up: ax[long] });
          else {
            const w = ax[long].clone().multiplyScalar(rng.range(2, 5));
            fine.quad(foot.clone().sub(w), foot.clone().add(w), tip.clone().addScaledVector(w, 0.3), tip, fine.shade(OUT, 0.6, 1));
          }
        }
      }
    }
  }

  if (kind !== 'ribs') { // a heavy frame round each end, where its sides stand
    const g = 0.8, open = OPEN[kind]?.(flip) ?? [];
    const round = [[X + g, Y - C], [X - C, Y + g], [-X + C, Y + g], [-X - g, Y - C], [-X - g, -Y + C], [-X + C, -Y - g], [X - C, -Y - g], [X + g, -Y + C]];
    const tight = plan.pieces[i].middles.map((m) => m.clone().sub(center).applyQuaternion(q.clone().invert()).y)[0], reach = { way: WAY.high / 2, twin: 30 }[kind];
    for (const z of [-HALF + 1.5, HALF - 1.5]) {
      const bar = (a, b, split = 3) => k.bar(at(...a, z), at(...b, z), 7, 5, DARK, { up: Z, split });
      for (let j = 0; j < 8; j++) {
        if (open.includes(j)) continue;
        if (!reach || (j !== 3 && j !== 7)) { bar(round[j], round[(j + 1) % 8]); continue; }
        const s = j === 7 ? 1 : -1; // the flank of a piece of decks: out to the side beside its ways, WALL in above and below them
        bar([s * (X + g), tight - reach], [s * (X + g), tight + reach]);
        for (const e of [1, -1]) bar([s * (X - WALL + g), tight + e * reach], [s * (X - WALL + g), e * (Y - C)], 1);
      }
    }
    for (const s of [1, -1]) { // belts of armour down its flanks, an old pale stripe along them
      if (kind === 'way' || kind === 'twin' || (kind === 'sideless' && s !== flip)) continue; // its decks end short of the others' sides
      k.plates(at(s * (X + 0.6), s > 0 ? 8 : -24, -37), Z, way(0, -s, 0), 74, 32, { hex: OUT, du: 37, dv: 16, rise: 2.4, gap: 0.6, miss: 0.2, lo: 0.85, hi: 1.05 });
      k.plates(at(s * (X + 3.6), s > 0 ? 3 : -2, -37), Z, way(0, -s, 0), 74, 5, { hex: PALE, du: 19, dv: 5, rise: 0.9, miss: 0.35, lo: 0.8, hi: 1.05 });
    }
    if (kind === 'hall' || kind === 'way' || kind === 'twin' || kind === 'sideless') { // low housings on its back
      for (let j = 0; j < 18; j++) {
        const w = rng.range(2, 9), d = rng.range(2, 10), high = rng.range(0.9, 2.3), x = rng.range(-X + C + 8, X - C - 8), z = rng.range(-30, 30);
        if (kind !== 'hall' || Math.abs(x) > 33) k.box(at(x, Y + high, z), [w, high, d], rng.chance(0.3) ? DARK : OUT, turn, { lo: 0.7, hi: 1.1 });
      }
    }
  }
  if (kind === 'way' || kind === 'twin') { // a collar round each mouth of its ways, on the face of its decks
    const [w, h] = kind === 'way' ? [WAY.wide / 2, WAY.high / 2] : [(X - WALL - 8 - 16) / 2, 30];
    for (const m of plan.pieces[i].middles) {
      const mid = m.clone().sub(center).applyQuaternion(q.clone().invert());
      if (kind === 'twin') mid.x = Math.sign(mid.x) * (16 + w);
      const e = 1.9, ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [mid.x + a * (w + e), mid.y + b * (h + e)]);
      for (const z of [-HALF - 0.6, HALF + 0.6]) for (let j = 0; j < 4; j++) k.bar(at(...ring[j], z), at(...ring[(j + 1) % 4], z), 3.6, 3.6, PALE, { up: Z, split: 4, lo: 0.6, hi: 0.95 });
    }
  }
  if (kind === 'hall') tower();
  if (i === 0) prow();
  if (i === plan.pieces.length - 1) for (const s of [1, -1]) pod(s);
  if (kind === 'heart') reactor();

  /** Its bridge: stepped, one band of dead windows, its mast bent. */
  function tower() {
    k.loft([{ p: at(0, Y - 1, 2), w: 47, h: 59, c: 10 }, { p: at(0, Y + 24, 2), w: 46, h: 58, c: 10 }, { p: at(0, Y + 35, 2), w: 41, h: 52, c: 9 }], OUT, { up: Z, split: 3 });
    k.loft([{ p: at(0, Y + 33, 8), w: 31, h: 33, c: 7 }, { p: at(0, Y + 52, 8), w: 33, h: 35, c: 8 }, { p: at(0, Y + 63, 8), w: 27, h: 28, c: 7 }], OUT, { up: Z, split: 2 });
    k.loft([{ p: at(0, Y + 21, 2), w: 48.5, h: 60.5, c: 10.5 }, { p: at(0, Y + 24, 2), w: 48.5, h: 60.5, c: 10.5 }], DARK, { up: Z });
    k.loft([{ p: at(0, Y + 55, 8), w: 34.5, h: 36.5, c: 8.5 }, { p: at(0, Y + 57, 8), w: 34, h: 36, c: 8.5 }], DARK, { up: Z });
    for (const s of [1, -1]) {
      k.plates(at(s * 23.4, Y + (s > 0 ? 18 : 2), -14), Z, way(0, -s, 0), 32, 16, { hex: IN, du: 11, dv: 8, rise: 0.9, miss: 0.25 });
      k.box(at(s * 17, Y + 39, 8), [3, 4, 9], IN, turn);
      k.box(at(s * 9, Y + 36.5, -14), [4, 1.6, 5], IN, turn);
    }
    k.box(at(0, Y + 51, -9), [11, 1.7, 0.7], SOOT, turn, { lo: 0.9, hi: 1 });
    fine.bar(at(8, Y + 60, 14), at(11, Y + 90, 16), 1.5, 1.5, DARK, { up: Z });
    fine.bar(at(11, Y + 90, 16), at(22, Y + 101, 11), 1.1, 1.1, DARK, { up: Z });
    fine.bar(at(4, Y + 80, 15), at(18, Y + 82, 16), 1, 1, DARK);
  }

  /** The long lower jaw under its open mouth. */
  function prow() {
    const y = -Y + 13;
    k.loft([{ p: at(0, y, -HALF + 2), w: 70, h: 28, c: 7 }, { p: at(0, y, -104), w: 63, h: 27, c: 7 }, { p: at(0, y - 0.5, -138), w: 57, h: 25, c: 7 }, { p: at(0, -Y + 9, -149), w: 43, h: 18, c: 6 }, { p: at(0, -Y + 8, -172), w: 36, h: 16, c: 5 }, { p: at(0, -Y + 7, -194), w: 17, h: 9, c: 3 }], IN, { split: 5, lo: 0.7, hi: 1.05 });
    for (const s of [1, -1]) k.loft([{ p: at(s * 27, y + 13.5, -HALF), w: 6, h: 5 }, { p: at(s * 24, y + 13, -104), w: 5, h: 4 }, { p: at(s * 19, y + 12, -138), w: 4, h: 4 }, { p: at(s * 14, -Y + 18, -149), w: 4, h: 4 }, { p: at(s * 10, -Y + 15, -172), w: 3, h: 3 }], DARK, { split: 3 });
    k.plates(at(20, y + 13.4, -HALF), way(0, 0, -1), way(-1, 0, 0), 92, 40, { hex: OUT, du: 23, dv: 13, rise: 0.9, miss: 0.2, lo: 0.75, hi: 1.05 });
  }

  /** One of its engines, cold, on the side `s`. */
  function pod(s) {
    const x = s * (X + 24), ring = (z, w, h, c) => ({ p: at(x, -8, z), w, h, c });
    k.loft([ring(-52, 38, 50, 9), ring(-43, 49, 63, 10), ring(40, 51, 65, 11), ring(84, 50, 64, 11), ring(94, 42, 55, 10)], OUT, { split: 3 });
    for (const z of [-28, 8, 56]) k.loft([ring(z, 54, 68, 13), ring(z + 6, 54, 68, 13)], DARK);
    for (const y of [-22, 6]) {
      const bell = (z, w) => ({ p: at(x, y, z), w, h: w, c: w * 0.3 });
      k.loft([bell(90, 19), bell(94, 21), bell(101, 27)], DARK, { cap: false, split: 2 });
      k.loft([bell(92, 15), bell(100.5, 24)], SOOT, { cap: false });
      k.loft([bell(92, 15), bell(94.5, 15)], SOOT);
    }
  }

  /** The dead reactor's bands, and the amber mark round its head: the one thing in here that is not grey. */
  function reactor() {
    const { center: c, half: [hx, hy, hz] } = plan.solids.find((s) => s.part === 'reactor'), on = (x, y, z) => way(x, y + hy, z).add(V(...c));
    const band = (y0, y1, out0, out1, hex, more) => k.loft([[y0, out0], [y1, out1]].map(([y, e]) => ({ p: on(0, y, 0), w: 2 * hx + e, h: 2 * hz + e, c: 5 })), hex, { up: Z, ...more });
    for (let j = 0; j < 5; j++) band(-20 - j * 17, -14 - j * 17, 3.4, 3.4, FRAME);
    band(-9.5, 1.2, 3.8, 2, PALE, { lo: 0.8, hi: 1 });
    for (const s of [1, -1]) {
      k.lamp(on(0, -4, s * (hz + 2)), way(8, 0, 0), V(0, 1.1, 0), AMBER, 3);
      k.lamp(on(s * (hx + 2), -4, 0), way(0, 0, 8), V(0, 1.1, 0), AMBER, 3);
    }
  }

  // cables torn loose from what is left of its roofs
  const roofs = plan.solids.filter((s) => s.piece === i && s.part === 'roof');
  if (['hall', 'heart', 'roofless', 'sideless'].includes(kind)) {
    for (let j = 0; j < 3; j++) {
      const { center: c, half: h } = rng.pick(roofs), foot = V(...c).add(way(rng.range(-0.9, 0.9) * h[0], -h[1] - 0.2, rng.range(-34, 26)));
      const drop = rng.range(14, 26), lean = rng.range(-9, 9);
      const hung = [foot, foot.clone().add(way(lean * 0.3, -drop * 0.45, 4)), foot.clone().add(way(lean, -drop, 8))];
      if (!hung.some(inLine)) fine.pipe(hung, 0.45, DARK, 3);
    }
  }
  for (const lamp of lamps) if (lamp.piece === i && !lamp.amber) k.lamp(lamp.at, lamp.u, lamp.v, LAMP, 1.5);
  return { hull: k, fine };
}
