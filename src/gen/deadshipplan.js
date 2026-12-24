// The dead ship's plan (see docs/superpowers/specs/2026-12-23-dead-ship-design.md): a huge old capital adrift, its back
// broken, that a ship can fly through. Nine pieces along its spine in an order drawn from its seed; its solids (what ships
// crash into and shots stop on), its picture (render/deadship.js), the line through it and its ways in all come from
// here. In its own frame its bow is at -z and its torn roof up (+y).
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';

/** A piece's length, the hull's breadth and height outside, and how thick its plating is. */
const PIECE = 84, WIDE = 210, HIGH = 150, WALL = 12;
/** The tightest way through. */
export const WAY = Object.freeze({ wide: 58, high: 52 });
/** The room left where its back broke, and how far its after part has sunk there. */
const BREAK = 46, SUNK = 10;
/** Its after part hangs off to one side by this many degrees. */
const BENT = Object.freeze([9, 15]);
/** How big across each place in the line is, bow to stern (a piece with a tight way is always whole: its decks fill it). */
const TAPER = Object.freeze([0.74, 0.86, 0.96, 1, 1, 1, 1, 0.98, 0.94]);
/** How far off its spine, across and up, the points round its outside lie. */
const ROUND = Object.freeze([185, 160]);
const DEG = Math.PI / 180, HALF = PIECE / 2;
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

/** `list` in a drawn order. */
function mixed(rng, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * What seed `seed` draws: the pieces bow to stern, each its `kind`, `flip` (which side of it is torn: 1 or -1) and
 * `way` (where its tight way lies, [x, y]); `breakAt`, the first piece past the break; `yaw`, how far the after part
 * hangs off. Two tight pieces (a way, a twin) never touch, and neither opens on the middle hall, the heart.
 */
function layout(seed) {
  const rng = createRng(seed).fork('dead ship');
  const fore = mixed(rng, ['roofless', 'way', 'hall']), aft = mixed(rng, ['sideless', 'twin', 'ribs']);
  if (fore[2] === 'way') [fore[1], fore[2]] = [fore[2], fore[1]];
  if (aft[0] === 'twin') [aft[0], aft[1]] = [aft[1], aft[0]];
  const kinds = ['ribs', ...fore, 'heart', ...aft, 'roofless'];
  return {
    breakAt: rng.chance(0.5) ? 4 : 5,
    yaw: (rng.chance(0.5) ? 1 : -1) * rng.range(...BENT) * DEG,
    pieces: kinds.map((kind) => ({ kind, flip: rng.chance(0.5) ? 1 : -1, way: [rng.range(-34, 34), rng.range(-18, 18)] })),
  };
}

/**
 * Each kind of piece: its solids put on `b` (see builder), and `{ middles, ways }`: the middle of each way through it, and
 * its ways in from outside, each `[kind, inside, outside]`, all in the piece's own frame.
 */
const KINDS = {
  /** Whole, a girder across it, a tower on its back. */
  hall(b, { flip }) {
    b.floor();
    b.roof();
    b.side(1);
    b.side(-1);
    b.add('girder', [-b.x + WALL, b.x - WALL], [flip * 30 - 5, flip * 30 + 5], [-6, 6]);
    b.add('tower', [-22, 22], [b.y, b.y + 34], [-26, 30]);
    b.add('tower', [-15, 15], [b.y + 34, b.y + 62], [-8, 24]);
    return { middles: [[0, -flip * 18, 0]], ways: [] };
  },
  /** Its roof torn off but for a strip down one side. */
  roofless(b, { flip }) {
    b.floor();
    b.side(1);
    b.side(-1);
    b.corner(flip, 1);
    b.add('roof', flip > 0 ? [34, b.x - b.cut] : [-b.x + b.cut, -34], [b.y - WALL, b.y]);
    return { middles: [[0, 0, 0]], ways: [['roof', [-flip * 30, 0, 0], [-flip * 30, b.y + 60, 0]]] };
  },
  /** One side open from floor to roof. */
  sideless(b, { flip }) {
    b.floor();
    b.roof();
    b.side(flip);
    return { middles: [[flip * 10, 6, 0]], ways: [['side', [-flip * 30, 0, 0], [-flip * (b.x + 60), 0, 0]]] };
  },
  /** Stripped to three ribs and a keel, the middle rib open at the top. */
  ribs(b) {
    for (const z of [-30, 0, 30]) {
      const across = [-b.x + b.cut, b.x - b.cut], thick = [z - 5, z + 5];
      b.add('rib', across, [-b.y, -b.y + 10], thick);
      if (z) b.add('rib', across, [b.y - 10, b.y], thick);
      for (const sx of [1, -1]) {
        b.add('rib', sx > 0 ? [b.x - 10, b.x] : [-b.x, -b.x + 10], [-b.y + b.cut, b.y - b.cut], thick);
        for (const sy of z ? [1, -1] : [-1]) {
          b.slant('rib', [sx * (b.x - b.cut / 2 - 3.5), sy * (b.y - b.cut / 2 - 3.5), z], [b.cut * Math.SQRT1_2 + 2, 5, 5], sx, sy);
        }
      }
    }
    b.add('keel', [-14, 14], [-b.y, -b.y + 14], [-HALF, HALF]);
    return { middles: [[0, 0, 0]], ways: [['ribs', [0, 0, 0], [0, b.y + 60, 0]]] };
  },
  /** Solid decks round one tight way. */
  way(b, { way: [wx, wy] }) {
    const w = WAY.wide / 2, h = WAY.high / 2;
    b.floor();
    b.roof();
    b.decks(wy - h, wy + h);
    b.add('decks', [-b.x, wx - w], [wy - h, wy + h]);
    b.add('decks', [wx + w, b.x], [wy - h, wy + h]);
    return { middles: [[wx, wy, 0]], ways: [] };
  },
  /** Solid decks round two ways, a pillar between them. */
  twin(b, { flip, way: [, wy] }) {
    const h = 30;
    b.floor();
    b.roof();
    b.decks(wy - h, wy + h);
    b.add('decks', [-16, 16], [wy - h, wy + h]);
    b.add('side', [-b.x, -b.x + WALL + 8], [wy - h, wy + h]);
    b.add('side', [b.x - WALL - 8, b.x], [wy - h, wy + h]);
    return { middles: [[flip * 50, wy, 0], [-flip * 50, wy, 0]], ways: [] };
  },
  /** The middle hall: the dead reactor standing in it, the roof torn open over it. */
  heart(b, { flip }) {
    b.floor();
    b.side(1);
    b.side(-1);
    b.corner(1, 1);
    b.corner(-1, 1);
    b.add('roof', [-b.x + b.cut, -40], [b.y - WALL, b.y]);
    b.add('roof', [40, b.x - b.cut], [b.y - WALL, b.y]);
    b.add('reactor', [flip * 48 - 17, flip * 48 + 17], [-b.y + WALL, 22], [-17, 17]);
    return { middles: [[-flip * 28, 4, 0]], ways: [['roof', [-flip * 10, 0, 0], [-flip * 10, b.y + 60, 0]]] };
  },
};

/**
 * What a piece `scale` across is built with: its half breadth `x`, half height `y` and corners' cut `cut`, and its
 * walls, each handed to `put(part, centre, half, turn)` in the piece's own frame.
 */
function builder(scale, put) {
  const x = (WIDE / 2) * scale, y = (HIGH / 2) * scale, cut = 34 * scale;
  const b = {
    x, y, cut,
    /** A box from its span on each axis. */
    add(part, [x0, x1], [y0, y1], [z0, z1] = [-HALF, HALF]) {
      put(part, new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]);
    },
    /** A box across the corner on the side `sx`, `sy`, facing out of it. */
    slant(part, centre, half, sx, sy) {
      put(part, new Vector3(...centre), half, new Quaternion().setFromAxisAngle(Z, (-sx * sy * Math.PI) / 4));
    },
    corner(sx, sy) {
      const in2 = cut / 2 + (WALL / 2) * Math.SQRT1_2;
      b.slant('corner', [sx * (x - in2), sy * (y - in2), 0], [cut * Math.SQRT1_2 + 1, WALL / 2, HALF], sx, sy);
    },
    floor() {
      b.add('floor', [-x + cut, x - cut], [-y, -y + WALL]);
      b.corner(1, -1);
      b.corner(-1, -1);
    },
    roof() {
      b.add('roof', [-x + cut, x - cut], [y - WALL, y]);
      b.corner(1, 1);
      b.corner(-1, 1);
    },
    side: (s) => b.add('side', s > 0 ? [x - WALL, x] : [-x, -x + WALL], [-y + cut, y - cut]),
    /** Solid decks above `top` and below `bottom`. */
    decks(bottom, top) {
      b.add('decks', [-x + 12, x - 12], [top, y - WALL]);
      b.add('decks', [-x + 12, x - 12], [-y + WALL, bottom]);
    },
  };
  return b;
}

/**
 * The dead ship of `seed`, in its own frame, its middle near the origin:
 * - `solids`: its boxes (see sim/solids.js), each with the `part` it is and the `piece` it is of;
 * - `pieces`: bow to stern, each its `kind`, `flip` and `middles`, the middle of each way through it; its own `center`, `turn`
 *   (null if none) and `size` ([half breadth, half height, corners' cut]);
 * - `line`: the points of a way through all of it, from outside its bow to outside its stern;
 * - `ways`: its ways in, each its `kind` (bow, stern, break, roof, side or ribs), a point `inside` and one `outside`;
 * - `points`: where a pilot can fly from one to the next, in its ways, at its holes and round its outside (see sim/wreckguide.js);
 * - `breakAt`, the first piece past the break.
 */
export function deadShip(seed) {
  const { pieces: drawn, breakAt, yaw } = layout(seed);
  const length = drawn.length * PIECE + BREAK, bow = -length / 2, turn = new Quaternion().setFromAxisAngle(Y, yaw);
  const hinge = new Vector3(0, 0, bow + breakAt * PIECE);
  /** Point `v` of piece `i`'s own frame, in the ship's: past the break, sunk and swung about the hinge. */
  const place = (i, [x, y, z]) => (i < breakAt
    ? new Vector3(x, y, z + bow + i * PIECE + HALF)
    : new Vector3(x, y - SUNK, z + BREAK + (i - breakAt) * PIECE + HALF).applyQuaternion(turn).add(hinge));
  const solids = [], pieces = [], ways = [], line = [], points = [];
  drawn.forEach((piece, i) => {
    const { kind, flip } = piece, tight = kind === 'way' || kind === 'twin', q = i < breakAt ? null : turn;
    const put = (part, centre, half, own = null) => solids.push({
      type: 'box', part, piece: i, center: place(i, centre.toArray()).toArray(), half, turn: own && q ? q.clone().multiply(own) : own ?? q,
    });
    const b = builder(tight ? 1 : TAPER[i], put);
    if (i === 0) { // a long lower jaw under its open mouth
      put('prow', new Vector3(0, -b.y + 13, -HALF - 52), [30, 13, 52]);
      put('prow', new Vector3(0, -b.y + 8, -HALF - 124), [18, 8, 26]);
    }
    if (i === drawn.length - 1) for (const s of [1, -1]) put('pod', new Vector3(s * (b.x + 24), -8, 24), [25, 32, 72]); // its engines
    const { middles, ways: own } = KINDS[kind](b, piece);
    pieces.push({ kind, flip, middles: middles.map((m) => place(i, m)), center: place(i, [0, 0, 0]), turn: q, size: [b.x, b.y, b.cut] });
    for (const [way, inside, outside] of own) ways.push({ kind: way, inside: place(i, inside), outside: place(i, outside) });
    const [mx, my] = middles[0];
    const along = tight ? [-HALF - 4, 0, HALF + 4] : [0];
    for (const z of along) line.push(place(i, [mx, my, z]));
    for (const [x, y] of middles) for (const z of along) points.push(place(i, [x, y, z]));
    if (i % 2 === 0) for (const x of [-ROUND[0], ROUND[0]]) for (const y of [-ROUND[1], ROUND[1]]) points.push(place(i, [x, y, 0]));
  });
  const last = drawn.length - 1, ends = [place(0, [0, 0, -HALF - 170]), place(last, [0, 0, 160])]; // past the jaw's tip and the engines
  ways.push({ kind: 'bow', inside: pieces[0].middles[0], outside: ends[0] }, { kind: 'stern', inside: pieces[last].middles[0], outside: ends[1] });
  // The break gapes on the side its after part swung away from.
  const gape = -Math.sign(yaw), inside = hinge.clone().add(new Vector3(0, -SUNK / 2, BREAK / 2));
  ways.push({ kind: 'break', inside, outside: inside.clone().add(new Vector3(gape * (WIDE / 2 + 60), 0, 14)) });
  for (const { inside: a, outside } of ways) points.push(...(points.some((p) => p.distanceTo(a) < 1) ? [] : [a]), outside); // some open on a piece's middle
  return { seed, breakAt, solids, pieces, ways, line: [ends[0], ...line, ends[1]], points };
}
