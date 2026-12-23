// What the Hive-ark grew on, drawn (see hiveark.js): an old human warship of an older era than either navy's, half
// swallowed. Its long hull is frames and longerons skinned in plates, some torn away to the dark inside, its bow broken
// open on its decks, turret rings and a dead gun on its back, and its bridge tower listing. All of it stands on the
// faces of the solids it collides as (see gen/hiveplan.js): what is torn out of it shows its frames at those faces, so
// what you hit is still what you see. Show only.
import * as THREE from 'three';

/** A fixed scatter in [0, 1) at (a, b): no stream, the same every build. */
export const hash = (a, b) => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** A geometry of flat-coloured vertices as capital.js's pieces are: position, normal, colour and index. */
export function painted(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) c.toArray(a, 3 * i);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  if (!g.index) g.setIndex([...Array(n).keys()]);
  return g;
}

/** A frame every this far along the hull, and the plates across a face. */
const BAY = 30, STRIPS = 5;
/** Its lit and dark windows' rows along its upper flanks (see capitallife.js): [z, length]; plated, never torn. */
export const WINDOW_RUNS = Object.freeze([[-214, 46], [-96, 36], [104, 52], [292, 40]].map(Object.freeze));
/** A window row stands this far under the hull's top. */
export const WINDOW_DROP = 8;

const box = (w, h, d, x, y, z, color) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

/** Where a face was blown open: its plates' places (bays from the bow, strip across) as a share gone. */
function torn(face, bay, strip, bays) {
  if (bay === 0) return hash(strip + face * 7, 3) < 0.5; // the bow, broken open
  if (bay === 1) return hash(strip + face * 7, 4) < 0.3;
  const wound = (at, across) => (bay - at * bays) ** 2 / 3 + (strip - across) ** 2 < 1.6;
  if (face === 0 ? wound(0.34, 1) || wound(0.71, 3.5) : wound(0.52, face === 1 ? 4 : 3)) return true;
  return hash(bay + face * 31, strip * 5 + 1) < 0.05;
}

/**
 * One plate, a flat many-cornered skin from (u0, v0) to (u1, v1) on a face, its sides toward a gap torn ragged
 * (`ragged`: before u, after u, before v, after v). `at(u, v)` places it.
 */
function plate(at, u0, u1, v0, v1, ragged, seed, color) {
  const rim = [], cut = (k, on) => (on ? (k === 2 ? 0.25 : 0.7 + 0.3 * hash(seed, k)) * 11 * hash(seed + 3, k) : 0);
  const along = [0, 0.25, 0.5, 0.75];
  for (const [k, t] of along.entries()) rim.push([u0 + (u1 - u0) * t, v0 + cut(k, ragged[2])]);
  for (const [k, t] of along.entries()) rim.push([u1 - cut(k + 4, ragged[1]), v0 + (v1 - v0) * t]);
  for (const [k, t] of along.entries()) rim.push([u1 - (u1 - u0) * t, v1 - cut(k + 8, ragged[3])]);
  for (const [k, t] of along.entries()) rim.push([u0 + cut(k + 12, ragged[0]), v1 - (v1 - v0) * t]);
  const mid = [(u0 + u1) / 2, (v0 + v1) / 2];
  const points = [mid, ...rim].map(([u, v]) => at(u, v));
  const idx = [];
  for (let i = 0; i < rim.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % rim.length));
  const g = new THREE.BufferGeometry().setFromPoints(points);
  g.setIndex(idx);
  g.computeVertexNormals();
  return painted(g, color);
}

/** The hull of solid `spec` (a box along the ship), as the wreck it is. */
export function oldHullPieces(spec, colors, high = true) {
  const [cx, cy, cz] = spec.center, [hx, hy, hz] = spec.half, out = [];
  const front = cz - hz, top = cy + hy, bays = Math.max(1, Math.round((2 * hz) / BAY)), long = (2 * hz) / bays;
  const inside = colors.inside ?? colors.panel, frame = colors.trim, c0 = new THREE.Color();
  // The dark inside it, set back from every face, and further back behind the broken bow.
  const set = Math.min(8, hx / 3), back = Math.min(36, hz / 2);
  out.push(box(2 * (hx - set), 2 * (hy - set), 2 * hz - back - 14, cx, cy, cz + (back - 14) / 2, inside));
  // Its frames, out to its faces, and the longerons along them.
  for (let k = 0; k <= bays; k++) {
    const z = Math.min(cz + hz - 1.4, Math.max(front + 1.4, front + k * long));
    if (k === 0) { // the foremost broken off: stumps standing up from the deck below and a beam hanging
      for (const s of [1, -1]) out.push(box(2.4, hy * (0.6 + 0.6 * hash(s, 13)), 2.8, cx + s * (hx - 1.4), cy - hy / 2, z, frame));
      out.push(painted(new THREE.BoxGeometry(hx * 1.1, 2.4, 2.8).rotateZ(-0.22).translate(cx - hx * 0.4, top - 10, z), frame));
      continue;
    }
    if (k === 1) { // and the next one bent and broken, not a clean hoop
      out.push(painted(new THREE.BoxGeometry(hx * 0.8, 2.4, 2.8).rotateZ(0.14).translate(cx + hx * 0.55, top - 5, z), frame));
      out.push(box(2.4, 2 * hy, 2.8, cx + hx - 1.4, cy - 4, z, frame), box(2.4, hy, 2.8, cx - hx + 1.4, cy - hy / 2, z, frame));
      continue;
    }
    out.push(box(2 * hx, 2.4, 2.8, cx, top - 1.4, z, frame));
    for (const s of [1, -1]) out.push(box(2.4, 2 * hy, 2.8, cx + s * (hx - 1.4), cy, z, frame));
  }
  for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, 1], [-1, 0], [1, 0]]) {
    const short = BAY * (0.5 + 1.3 * hash(x + 3, y + 5)); // each snapped off where it broke at the bow
    out.push(box(2.2, 2.2, 2 * hz - short, cx + x * (hx - 1.3), cy + y * (hy - 1.3), cz + short / 2, frame));
  }
  // The decks seen into at its broken bow, and the bulkheads between them.
  for (let k = 1; k < 4; k++) {
    const y = cy - hy + (k * 2 * hy) / 4, reach = back * (0.55 + 0.4 * hash(k, 14));
    out.push(box(2 * hx - 5, 1.6, reach + 6, cx, y, front + back - reach / 2 + 3, colors.gun));
    out.push(box(1.8, (2 * hy) / 4 - 2, reach * 0.7, cx + (hash(k, 15) - 0.5) * hx * 1.3, y - hy / 4, front + back - reach * 0.35, frame));
  }
  // Its stern, torn open too: scraps of plating hung on its frames, a little inside its face.
  const stern = cz + hz, bulk = stern - 5;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    if (hash(i + 51, j + 3) < 0.45) continue;
    const wide = (2 * hx) / 5, tall = (2 * hy) / 5, u0 = cx - hx + i * wide, v0 = cy - hy + j * tall, seed = i * 11 + j;
    c0.set(colors.hull).multiplyScalar(0.55 + 0.4 * hash(seed, 75));
    const g = plate((u, v) => new THREE.Vector3(u, v, bulk + 3 * hash(seed, 76)), u0 + 0.7, u0 + wide - 0.7, v0 + 0.7, v0 + tall - 0.7, [true, true, hash(seed, 72) < 0.5, true], seed, c0);
    flipIfNeeded(g, 0, 0, 1);
    out.push(g);
  }
  for (let k = 1; k < 4; k++) out.push(box(2 * hx - 5, 1.6, 14, cx, cy - hy + (k * 2 * hy) / 4, stern - 7, colors.gun));
  // The skin: top and both flanks.
  const hullColor = new THREE.Color(colors.hull), stripe = new THREE.Color(colors.stripe), c = new THREE.Color();
  const faces = [
    { half: hx, at: (u, v, lift) => new THREE.Vector3(cx + u, top + lift, v), flip: false },
    { half: hy, at: (u, v, lift) => new THREE.Vector3(cx + hx + lift, cy + u, v), flip: true },
    { half: hy, at: (u, v, lift) => new THREE.Vector3(cx - hx - lift, cy - u, v), flip: true },
  ];
  faces.forEach((face, f) => {
    const wide = (2 * face.half) / STRIPS;
    const windowed = (bay, strip) => f > 0 && strip === (f === 1 ? STRIPS - 1 : 0) && WINDOW_RUNS.some(([z, l]) => Math.abs(front + (bay + 0.5) * long - z) < (l + long) / 2);
    const gone = (bay, strip) => !windowed(bay, strip) && torn(f, bay, strip, bays);
    for (let bay = 0; bay < bays; bay++) for (let strip = 0; strip < STRIPS; strip++) {
      if (gone(bay, strip)) continue;
      const seed = f * 997 + bay * 13 + strip;
      const u0 = -face.half + strip * wide, v0 = front + bay * long;
      const ragged = [strip > 0 && gone(bay, strip - 1), strip < STRIPS - 1 && gone(bay, strip + 1), bay === 0 || gone(bay - 1, strip), bay < bays - 1 && gone(bay + 1, strip)];
      const sprung = hash(seed, 17) < 0.07 && !windowed(bay, strip) ? 2.5 : 0; // nothing loose over a window
      c.copy(hullColor).multiplyScalar(0.62 + 0.5 * hash(seed, 8));
      if (f > 0 && (f === 1 ? strip : STRIPS - 1 - strip) === 3 && hash(seed, 9) < 0.85) c.copy(stripe).multiplyScalar(0.8 + 0.3 * hash(seed, 10)); // its old red band, flaking
      else if (hash(seed, 12) < 0.12) c.set(colors.panel);
      const seam = 0.7;
      // Over a flank the plate's across runs up (starboard) or down (port), so its face points out.
      const g = plate((u, v) => face.at(u, v, 0.2 + sprung * ((u - u0) / wide)), u0 + seam, u0 + wide - seam, v0 + seam, v0 + long - seam, ragged, seed, c);
      if (f === 0) flipIfNeeded(g, 0, 1, 0);
      else flipIfNeeded(g, f === 1 ? 1 : -1, 0, 0);
      out.push(g);
      if (high && hash(seed, 19) < 0.3 && !windowed(bay, strip)) { // a hatch, a vent or a patch on it
        const w = 3 + 6 * hash(seed, 20), p = face.at(u0 + wide / 2, v0 + long * (0.25 + 0.5 * hash(seed, 21)), 0.9);
        out.push(box(f === 0 ? w : 1.2, f === 0 ? 1.2 : w * 0.6, w * 1.3, p.x, p.y, p.z, hash(seed, 22) < 0.5 ? frame : colors.gun));
      }
    }
  });
  return out;
}

/** Turn a flat plate's winding and normals to face (x, y, z). */
function flipIfNeeded(g, x, y, z) {
  const n = g.attributes.normal;
  let dot = 0;
  for (let i = 0; i < n.count; i++) dot += n.getX(i) * x + n.getY(i) * y + n.getZ(i) * z;
  if (dot >= 0) return;
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  for (let i = 0; i < n.array.length; i++) n.array[i] = -n.array[i];
}

/** Its turret rings, a dead gun across one and hatch trunks, on its back: none standing over a step off it. */
export function deckPieces(hull, colors) {
  const top = hull.center[1] + hull.half[1], out = [];
  for (const [k, z] of [-262, -118, 44, 340].entries()) {
    out.push(painted(new THREE.CylinderGeometry(19, 21, 2, 20).translate(0, top + 1, z), colors.trim));
    out.push(painted(new THREE.CylinderGeometry(14, 14, 0.6, 20).translate(0, top + 2.2, z), k === 1 ? colors.inside : colors.hull));
    if (k === 1) continue; // its turret torn out
    const turn = (hash(k, 31) - 0.5) * 2.4;
    out.push(painted(new THREE.BoxGeometry(17, 2.6, 21).rotateY(turn).translate(0, top + 3.6, z), colors.hull));
    for (const side of [-4, 4]) {
      if (k === 2 && side > 0) continue; // a barrel gone
      const long = 20 + 14 * hash(k, side + 40);
      out.push(painted(new THREE.CylinderGeometry(1.3, 1.6, long, 7).rotateX(Math.PI / 2 - 0.04).translate(side, 0, -10 - long / 2).rotateY(turn).translate(0, top + 3.6, z), colors.gun));
    }
  }
  return out;
}

/** The tiers of the listing bridge: width, height, depth, and how far along from the last's middle. */
const TIERS = [[36, 25, 56, 0], [32, 22, 50, 1], [34, 13, 52, -1]];
/** How far it lists (radians), about its middle: so its faces stay by those of the box it collides as. */
const LIST = 0.07;

/** The bridge tower on solid `spec`: tiers leaning over, their windows dark, one face torn to its frame, its mast snapped. */
export function bridgePieces(spec, colors) {
  const [cx, cy, cz] = spec.center, base = cy - spec.half[1], out = [], lit = [];
  let y = 0, z = 0;
  TIERS.forEach(([w, h, d, on], k) => {
    z += on;
    if (k === 1) { // its middle torn open to its frame: a dark trunk, the posts still at its faces and a floor hanging on
      out.push(box(w * 0.55, h - 1.6, d * 0.7, 0, y + h / 2 - 0.8, z, colors.inside));
      for (const sx of [-1, 1]) for (const sz of [-1, -0.3, 0.45, 1]) out.push(box(2.2, h, 2.2, sx * (w / 2 - 1.1), y + h / 2, z + sz * (d / 2 - 1.1), colors.trim));
      out.push(box(w * 0.7, 1.4, d * 0.8, -w * 0.15, y + h * 0.3, z, colors.gun), box(w * 0.34, h * 0.5, 1.6, w * 0.26, y + h / 2, z - d / 2 + 0.8, colors.hull));
    }
    else out.push(box(w, h - 1.6, d, 0, y + h / 2 - 0.8, z, k ? colors.hull : colors.trim));
    out.push(box(w + 1.5, 1.6, d, 0, y + h - 0.8, z, colors.trim)); // its ledge
    // A band of dead windows round it, a few with something still burning in them.
    const wy = y + h * 0.56, tall = k === 2 ? 3.4 : 2;
    if (k !== 1) out.push(box(w + 0.4, tall, d - 4, 0, wy, z, colors.inside), box(w - 4, tall, d + 0.4, 0, wy, z, colors.inside));
    if (k === 2) for (let n = -3; n <= 3; n++) out.push(box(w + 0.8, tall, 1, 0, wy, z + (n * d) / 8, colors.hull), box(1, tall, d + 0.8, (n * w) / 8, wy, z, colors.hull)); // its window frames
    for (let n = 0; n < (k === 1 ? 0 : 9); n++) {
      if (hash(k, n + 50) > 0.22) continue;
      const side = n % 2 ? 1 : -1;
      lit.push(box(0.5, tall * 0.6, 2.2, side * (w / 2 + 0.3), wy, z - d / 2 + 4 + ((d - 8) * n) / 9, colors.window));
    }
    y += h;
  });
  for (let k = 0; k < 7; k++) { // the top torn: shards standing and hanging
    const g = new THREE.ConeGeometry(1.6 + 2 * hash(k, 60), 4 + 7 * hash(k, 61), 4).rotateZ((hash(k, 62) - 0.5) * 1.4);
    out.push(painted(g.translate((hash(k, 63) - 0.5) * 24, y + 1, z + (hash(k, 64) - 0.5) * 22), k % 2 ? colors.trim : colors.hull));
  }
  const spar = (a, b, girth) => painted(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, girth, 5), colors.trim);
  out.push(spar([0, y, z], [0, y + 24, z + 2], 1.4), spar([0, y + 24, z + 2], [20, y + 13, z + 8], 1), spar([-7, y + 12, z + 1], [8, y + 12, z + 1], 0.6));
  const list = new THREE.Matrix4().makeTranslation(cx, cy, cz).multiply(new THREE.Matrix4().makeRotationZ(LIST)).multiply(new THREE.Matrix4().makeTranslation(0, base - cy, 0));
  for (const g of [...out, ...lit]) g.applyMatrix4(list);
  return { pieces: out, lit, mast: new THREE.Vector3(0, y + 25, z + 2).applyMatrix4(list) };
}
