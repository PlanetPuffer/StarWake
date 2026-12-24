// Scratch: a dead ship's plan: modules along a broken spine, drawn from a seed. Its solids (boxes) and its picture come from
// the one list. The bow is at -Z. A run of modules, never two tight ones together, never more than one in a row without a
// way to the sky; the back broken once, the after part bent off it.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';

export const MODULE = 84, WIDE = 210, HIGH = 150, WALL = 12; // the hull's outside, and its plating
export const WAY = { w: 58, h: 52 };                          // the narrowest way through
const Z = MODULE / 2;

/** The modules by seed: `{ kind, flip, way: [x, y] }` each. */
export function layout(seed) {
  const rng = createRng(seed).fork('dead ship');
  const mixed = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = rng.int(0, i); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const fore = mixed(['roofless', 'way', 'hall']), aft = mixed(['sideless', 'twin', 'ribs']);
  if (fore[2] === 'way') [fore[1], fore[2]] = [fore[2], fore[1]];      // nothing tight at the heart's door
  if (aft[0] === 'twin') [aft[0], aft[1]] = [aft[1], aft[0]];
  const kinds = ['ribs', ...fore, 'heart', ...aft, 'roofless'];
  const bent = rng.chance(0.5) ? 4 : 5; // the break is just before or just after the heart
  return { bent, bend: [rng.range(-0.16, 0.16), rng.chance(0.5) ? 1 : -1], modules: kinds.map((kind) => ({ kind, flip: rng.chance(0.5) ? 1 : -1, way: [rng.range(-34, 34), rng.range(-18, 18)] })) };
}

export function deadShip(seed) {
  const { modules, bent, bend } = layout(seed), n = modules.length, solids = [], rooms = [];
  const yaw = (bend[1] * (9 + 6 * Math.abs(bend[0] / 0.16)) * Math.PI) / 180, turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  const GAP = 46, z0 = -(n * MODULE + GAP) / 2, hinge = new Vector3(0, 0, z0 + bent * MODULE);
  const place = (i, v) => (i < bent ? v.clone().add(new Vector3(0, 0, z0 + i * MODULE + Z)) : v.clone().add(new Vector3(0, -10, (i - bent) * MODULE + Z + GAP)).applyQuaternion(turn).add(hinge));
  const SIZE = [0.74, 0.86, 0.96, 1, 1, 1, 1, 0.98, 0.94];
  modules.forEach((m, i) => {
    const q = i < bent ? null : turn, tight = m.kind === 'way' || m.kind === 'twin', k = tight ? 1 : SIZE[i] ?? 0.94, X = (WIDE / 2) * k, Y = (HIGH / 2) * k, CUT = 34 * k; // tight ones are full size: their ways are
    const put = (part, c, half, own = null) => solids.push({ type: 'box', part, module: i, center: place(i, c).toArray(), half, turn: own ? (q ? q.clone().multiply(own) : own) : q });
    const add = (part, x0, x1, y0, y1, z00 = -Z, z1 = Z) => put(part, new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z00 + z1) / 2), [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z00) / 2]);
    // the hull's section: a box with its corners cut
    const corner = (sx, sy) => { const d = CUT / 2, t = (WALL / 2) * Math.SQRT1_2; put('corner', new Vector3(sx * (X - d - t), sy * (Y - d - t), 0), [CUT * Math.SQRT1_2 + 1, WALL / 2, Z], new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (-sx * sy * Math.PI) / 4)); };
    const floor = () => { add('floor', -X + CUT, X - CUT, -Y, -Y + WALL); corner(1, -1); corner(-1, -1); };
    const roof = () => { add('roof', -X + CUT, X - CUT, Y - WALL, Y); corner(1, 1); corner(-1, 1); };
    const side = (s) => (s > 0 ? add('side', X - WALL, X, -Y + CUT, Y - CUT) : add('side', -X, -X + WALL, -Y + CUT, Y - CUT));
    const f = m.flip, nodes = [];
    if (i === 0) { put('prow', new Vector3(0, -Y + 13, -Z - 52), [30, 13, 52]); put('prow', new Vector3(0, -Y + 8, -Z - 124), [18, 8, 26]); }
    if (i === n - 1) for (const sx of [1, -1]) put('pod', new Vector3(sx * (X + 24), -8, 24), [25, 32, 72]);
    if (m.kind === 'hall') { floor(); roof(); side(1); side(-1); add('girder', -X + WALL, X - WALL, f * 30 - 5, f * 30 + 5, -6, 6); nodes.push([0, -f * 18, 0]);
      add('tower', -22, 22, Y, Y + 34, -26, 30); add('tower', -15, 15, Y + 34, Y + 62, -8, 24); }
    if (m.kind === 'roofless') { floor(); side(1); side(-1); corner(f, 1); add('roof', f > 0 ? 34 : -X + CUT, f > 0 ? X - CUT : -34, Y - WALL, Y); nodes.push([0, 0, 0]); }
    if (m.kind === 'sideless') { floor(); roof(); side(f); nodes.push([f * 10, 6, 0]); }
    if (m.kind === 'ribs') {
      for (const z of [-30, 0, 30]) { const t = 5; add('rib', -X + CUT, X - CUT, -Y, -Y + 10, z - t, z + t); if (z) add('rib', -X + CUT, X - CUT, Y - 10, Y, z - t, z + t); for (const sx of [1, -1]) { add('rib', sx > 0 ? X - 10 : -X, sx > 0 ? X : -X + 10, -Y + CUT, Y - CUT, z - t, z + t);
        for (const sy of z ? [1, -1] : [-1]) put('rib', new Vector3(sx * (X - CUT / 2 - 3.5), sy * (Y - CUT / 2 - 3.5), z), [CUT * Math.SQRT1_2 + 2, 5, t], new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (-sx * sy * Math.PI) / 4)); } }
      add('keel', -14, 14, -Y, -Y + 14); nodes.push([0, 0, 0]);
    }
    if (m.kind === 'way') { // solid decks round one way through
      const [wx, wy] = m.way, w = WAY.w / 2, h = WAY.h / 2;
      floor(); roof(); add('decks', -X + 12, X - 12, wy + h, Y - WALL); add('decks', -X + 12, X - 12, -Y + WALL, wy - h); add('decks', -X, wx - w, wy - h, wy + h); add('decks', wx + w, X, wy - h, wy + h); nodes.push([wx, wy, 0]);
    }
    if (m.kind === 'twin') { // two ways, one over a pillar's either side
      const [, wy] = m.way, h = 30;
      floor(); roof(); add('decks', -X + 12, X - 12, wy + h, Y - WALL); add('decks', -X + 12, X - 12, -Y + WALL, wy - h); add('decks', -16, 16, wy - h, wy + h); add('side', -X, -X + WALL + 8, wy - h, wy + h); add('side', X - WALL - 8, X, wy - h, wy + h);
      nodes.push([f * 50, wy, 0], [-f * 50, wy, 0]);
    }
    if (m.kind === 'heart') { floor(); side(1); side(-1); corner(1, 1); corner(-1, 1); add('roof', -X + CUT, -40, Y - WALL, Y); add('roof', 40, X - CUT, Y - WALL, Y); add('reactor', f * 48 - 17, f * 48 + 17, -Y + WALL, 22, -17, 17); nodes.push([-f * 28, 4, 0]); }
    rooms.push({ size: [X, Y, CUT], kind: m.kind, flip: f, turn: q, center: place(i, new Vector3()), nodes: nodes.map((v) => place(i, new Vector3(...v))), through: (m.kind === 'way' || m.kind === 'twin' ? [-Z - 4, 0, Z + 4] : [0]).map((z) => place(i, new Vector3(nodes[0][0], nodes[0][1], z))), find: m.kind === 'heart' ? place(i, new Vector3(f * 48, 40, 0)) : null });
  });
  const length = n * MODULE + GAP;
  return {
    design: 'deadship', side: null, name: 'Dead ship', length, solids, rooms, bent, seed, bays: [], doors: [], rings: [], terraces: [], engines: [], mounts: [], partMounts: [], sections: [], guns: [], core: [0, 0, 0],
    // the line through it, bow to stern, a point past each end
    line: [place(0, new Vector3(0, 0, -160)), ...rooms.flatMap((r) => r.through), place(n - 1, new Vector3(0, 0, 160))],
    colors: {}, partColors: {},
  };
}
