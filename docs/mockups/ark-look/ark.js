// The Hive-ark: three wrecks of three wars bound into one ship by the hull that would not stop growing (C, the owner's
// choice of three, 2026-12-23). PLAN is what the sim is told: the solids, each of one `piece` of the ship (what it comes
// apart into), and where the working parts stand. draw() is what is seen. The ship's own frame: +x starboard, +y up, its
// bow toward -z. Lengths are the game's units: 880 long, inside 209 of its axis (its veil's radius is 208).
import * as THREE from 'three';
import { beam, blend, box, carapace, clamp, hash, hull, mix, cable, oldSkin, shade } from './kit.js';
import { GROWN, PAINT, bridge, deadGun, knotSeat, lit, maw, mount, nozzle, oldPaint, sacBay, veilSeat } from './fittings.js';

/** How much further aft its maw stands than today's: deep between the prows. */
export const SHIFT = 100;
const MAW_Z = -405 + SHIFT;

// The three hulls ([z, half width, top, bottom, x, y]): one over, two under, splayed at the bow like a claw.
const over = hull([[-398, 6, 10, 14, 0, 142], [-346, 30, 26, 34, 0, 137], [-240, 44, 36, 40, 0, 123], [-60, 48, 42, 42, 0, 104], [180, 46, 42, 42, 0, 100], [330, 42, 38, 40, 0, 108], [388, 36, 32, 34, 0, 112]], 'slab', { steps: 40 });
const under = (z0, tip, s) => hull([[z0, ...tip], [z0 + 70, 27, 24, 32, s * 143, -84], [-250, 41, 36, 40, s * 131, -74], [-60, 46, 42, 42, s * 122, -65], [180, 46, 42, 42, s * 122, -64], [330, 42, 38, 38, s * 128, -69], [392, 36, 32, 32, s * 130, -71]], 'slab', { steps: 42 });
const HULLS = { over, starboard: under(-430, [5, 9, 14, 151, -91], 1), port: under(-392, [24, 22, 30, -146, -87], -1) };
/** What grew between them: a narrow throat behind the maw, a great waist, a tail between the sterns. */
const core = hull([[-257, 62, 60, 60, 0, -30], [-226, 58, 56, 56, 0, -26], [-160, 44, 44, 44, 0, -16], [-90, 78, 78, 66, 0, -4], [0, 118, 122, 94, 0, 0], [80, 124, 130, 100, 0, 0], [160, 112, 116, 90, 0, 0], [240, 74, 76, 64, 0, 0], [310, 46, 46, 42, 0, 0], [346, 24, 24, 24, 0, 0], [374, 3, 3, 3, 0, 0]], 'round', { steps: 50 });

const box3 = (piece, center, half) => ({ type: 'box', part: 'ark', piece, center, half, turn: null });
const tube = (piece, center, radius, half) => ({ type: 'cylinder', part: 'ark', piece, center, radius, half, turn: null });
/** Boxes that fill hull `h` between the stations `zs`, two a length, the one wide and the other tall: its corners are cut. */
const boxes = (piece, h, zs, proud = 3) => zs.slice(1).flatMap((b, i) => {
  const a = zs[i], z = (a + b) / 2, s = h.at(z), of = (w, t, k) => box3(piece, [s.x, s.y + (t - k) / 2, z], [w, (t + k) / 2, (b - a) / 2]);
  return b - a < 60 ? [of(s.w * 0.92 + proud, s.t * 0.9 + proud, s.b * 0.9 + proud)] : [of(s.w + proud, s.t * 0.62, s.b * 0.5), of(s.w * 0.8, s.t + proud, s.b + proud)];
});
const tubes = (piece, h, zs, fit) => zs.slice(1).map((b, i) => { const a = zs[i], s = h.at((a + b) / 2); return tube(piece, [s.x, s.y + (s.t - s.b) / 2, (a + b) / 2], ((s.w * 2 + s.t + s.b) / 4) * fit, (b - a) / 2); });

const SACS = [[172, -68, -230], [169, -64, -70], [169, -64, 70], [170, -65, 230]].flatMap(([x, y, z]) => [1, -1].map((s) => [[s * x, y, z], s]));
const NOZZLES = [[-130, -71, 440], [0, 110, 436], [130, -71, 440]];
/** A place on hull `h` at `z`, `u` round it, `off` out: `[pos, its way out]`. */
const on = (h, z, u, off = 0) => [h.point(z, u, off).map((v) => Math.round(v * 10) / 10), h.normal(z, u).toArray()];
const { starboard, port } = HULLS;

export const PLAN = {
  sacs: SACS,
  // Two a place as today's: high on one flank and low on the other, turn and turn about.
  spitters: [-300, -175, -55, 55, 175, 300].flatMap((z, i) => (i % 2 ? [on(over, z, 0.885, 5), on(starboard, z, 0.375, 0)] : [on(over, z, 0.115, 5), on(port, Math.max(z, -250), 0.625, 0)])),
  glands: [on(over, -230, 0.2, 4), on(over, -230, 0.8, 4), on(core, 0, 0.14, 8), on(core, 0, 0.86, 8), on(over, 230, 0.2, 4), on(over, 230, 0.8, 4)],
  knots: [on(over, -230, 0, 2), on(core, 0, 0.5, 12), on(over, 270, 0, 2)],
  bladders: NOZZLES,
  nozzle: 27,
  solids: [
    ...boxes('over', over, [-392, -346, -240, -60, 180, 388]),
    ...boxes('starboard', starboard, [-424, -385, -330, -240, -60, 180, 392]), ...boxes('port', port, [-390, -330, -240, -60, 180, 392]),
    ...tubes('core', core, [-257, -205, -130, -100, -75, -48, -15, 40, 120, 160, 190, 220, 250, 300, 350], 1.03),
    ...NOZZLES.map(([x, y, z], i) => tube(['port', 'over', 'starboard'][i], [x, y, z - 26], 38, 24)),
    box3('over', [0, 166, 122], [16, 28, 26]),
    // The three long prow plates round the mouth, each a flat box from its housing forward.
    ...[0, 2, 4].map((i) => { const a = Math.PI / 2 + ((i + 0.5) / 6) * Math.PI * 2; return { ...box3('core', [Math.cos(a) * 93, -30 + Math.sin(a) * 93, MAW_Z - 16], [6, 22, 50]), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a) }; }),
    { type: 'ring', part: 'arklips', piece: 'core', center: [0, -30, MAW_Z], inner: 40, outer: 82, half: 20, turn: null },
    // Its throat's wall, from the lips back to the waist: with it open, ships slip in behind the lips and are held there.
    { type: 'ring', part: 'arklips', piece: 'core', center: [0, -30, MAW_Z + 34], inner: 40, outer: 66, half: 15, turn: null },
  ],
};

/** The lights along a hull, in short lengths, not one neon line. */
const dash = (k, line, wide, share, salt = 1) => {
  for (let i = 0; i + 2 < line.length; i += 3) if (hash(i, salt) < 0.7) k.add('lights', cable(line.slice(i, i + 3), wide, wide * 0.7, lit(share), 4, 2));
};

/** The whole ship into `k`; `improved`: what the capital tab's improvements add (see the spec). */
export function draw(k, high, improved = false) {
  const { add } = k, skin = { long: 46, strips: 20, inside: PAINT.inside, frame: PAINT.frame };
  const torn = (z0, len, some) => (z, u, seed) => hash(seed, 3) < clamp(1 - (z - z0) / len) * 0.8 || hash(seed, 6) < some;
  const band = (at) => (u, z) => Math.abs(Math.abs(u - 0.5) - at) < 0.026 && z < -170;
  // Three ships of three times: one kept its stripe, one is darker, one lost its prow. Each its own tone, few plates out.
  const LOOKS = { over: [{ gone: torn(-420, 50, 0.015), paint: oldPaint(band(0.32)) }, 0.5], starboard: [{ gone: torn(-450, 40, 0.015), paint: (z, u, s) => oldPaint(band(0.2))(z, u, s).multiplyScalar(0.88) }, 0.4], port: [{ gone: torn(-392, 110, 0.05), paint: (z, u, s) => blend(oldPaint()(z, u, s), 0x62666a, 0.45) }, 0.6] };
  for (const [name, h] of Object.entries(HULLS)) {
    const [look, lap] = LOOKS[name];
    k.piece = name;
    add('old', ...oldSkin(h, { ...skin, ...look }));
    // Where the growth has it: plates lapping up round `lap` (its underside; the lower two's turned outward, about their
    // sacs), ragged at their ends, and three clamps over the opposite side, into the waist.
    const reach = name === 'over' ? [-120, 236] : [-128, 214];
    for (const [k0, span, over_] of [[0, 0.17, 0], [1, 0.31, 34]]) add('grown', carapace(h, { z0: reach[0] + over_ + 24 * k0, z1: reach[1] - over_, rows: (high ? 7 : 4) - k0, count: k0 ? 6 : 4, arc: [lap - span, lap + span], ...GROWN, lift: 5, keep: (z, u) => k0 === 0 || (![-70, 70, 230].some((b) => name !== 'over' && Math.abs(z - b) < 46 && Math.abs(u - lap) > 0.2) && hash(Math.floor(z / 30) + 7 * Math.round(u * 40), name.length) < 0.74) }));
    for (const z of [-150, 0, 150]) add('grown', beam([-0.37, -0.25, -0.12, 0, 0.12, 0.25, 0.37].map((d) => h.point(z, lap + 0.5 + d, 4)), (t) => 42 - 16 * Math.sin(t * Math.PI), 11, PAINT.lip, PAINT.root, { n: 7 }));
  }
  // The port one's prow, broken off: its frames and decks standing out of it.
  k.piece = 'port';
  for (let i = 0; i < 14; i++) { const a = i * 0.45, r = 8 + 16 * hash(i, 1); add('old', box([2 + 5 * hash(i, 2), 2 + 3 * hash(i, 3), 22 + 38 * hash(i, 4)], [-145 + Math.cos(a) * r, -91 + Math.sin(a) * r, -390 - 8 * hash(i, 5)], i % 3 ? PAINT.gun : PAINT.frame, [0.5 * (hash(i, 6) - 0.5), 0.5 * (hash(i, 7) - 0.5), a])); }

  k.piece = 'core';
  add('grown', ...core.skin(() => shade(PAINT.root, 0.7)));
  add('grown', carapace(core, { z0: -256, z1: -96, rows: high ? 5 : 3, count: 8, ...GROWN, lift: 7, grafts: 0 }), carapace(core, { z0: -96, z1: 250, rows: high ? 6 : 4, count: 14, ...GROWN, lift: 10, grafts: 0.05 }), carapace(core, { z0: 236, z1: 350, rows: 3, count: 6, ...GROWN, lift: 5, grafts: 0 }));
  // Stays from the maw to the prows, sky between them.
  const stays = [[[0, 40, -270], [0, 100, -330]], [[62, -50, -280], [105, -74, -345]], [[-62, -50, -280], [-105, -74, -336]], [[30, 18, -196], [16, 86, -236]], [[-30, 18, -196], [-16, 86, -236]], [[48, -40, -196], [94, -72, -236]], [[-48, -40, -196], [-94, -72, -236]]];
  for (const [a, b] of stays) add('grown', beam([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3, (a[2] + b[2]) / 2 + 8], b], 15, (t) => mix(20, 12, t), PAINT.boneDark, PAINT.bone, { n: 6 }));
  for (const s of [1, -1]) dash(k, core.line(-70, 220, s > 0 ? 0.25 : 0.75, 12, 16), 2.2, improved ? 0.6 : 0.42, s);
  maw(k, MAW_Z, (a, i) => (i % 2 ? 0.35 : improved ? 1.5 : 1.25));

  // The old ships' own: a bridge, dead guns, a few windows.
  k.piece = 'over';
  bridge(k, [0, 138, 130], { k: 0.8, lean: -0.05 });
  deadGun(k, [0, 162, -326], 0.3); deadGun(k, [0, 143, 66], -0.5);
  for (const s of [1, -1]) for (const i of [0, 1, 3]) add('lights', box([0.6, 1.6, 9], [s * 47, 116, -300 + i * 40], lit(0.2, PAINT.warm)));

  // The working parts' places.
  const pieceOf = ([x, y]) => (y > 60 ? 'over' : Math.abs(x) < 100 ? 'core' : x > 0 ? 'starboard' : 'port');
  for (const [pos, up] of PLAN.spitters) { k.piece = pieceOf(pos); mount(k, pos, up); }
  for (const [pos, side] of PLAN.sacs) { k.piece = pieceOf(pos); sacBay(k, pos, side); }
  for (const [i, [pos, up]] of PLAN.glands.entries()) { k.piece = i === 2 || i === 3 ? 'core' : 'over'; veilSeat(k, pos, up); }
  for (const [i, [pos, up]] of PLAN.knots.entries()) { k.piece = i === 1 ? 'core' : 'over'; knotSeat(k, pos, up); }
  for (const [i, pos] of NOZZLES.entries()) { k.piece = ['port', 'over', 'starboard'][i]; nozzle(k, pos, 30, 54); }
  if (!improved) return;
  // Sacs: a second row of bays, on the upper hull's flanks. Bladders: a fourth engine at the growth's tail. Gut: lights
  // down the waist's back and longer claws round the mouth (above).
  for (const z of [-90, 90]) for (const s of [1, -1]) { k.piece = 'over'; sacBay(k, [s * 52, 104, z], s, { size: 15, deep: 7 }); add('lights', new THREE.SphereGeometry(7, 10, 8).translate(s * 58, 104, z)); lamp(k, 'lights'); }
  k.piece = 'core';
  nozzle(k, [0, 0, 360], 22, 44);
  add('lights', new THREE.CircleGeometry(20, 20).translate(0, 0, 354)); lamp(k, 'lights');
  for (const u of [0.13, 0.87, 0.38, 0.62]) dash(k, core.line(-70, 220, u, 12, 20), 2.2, 0.5, u * 10);
}
/** The last piece added painted in the hull's own light. */
function lamp({ by }, key) {
  const g = by[key].at(-1), c = lit(0.4), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat()), 3));
}
