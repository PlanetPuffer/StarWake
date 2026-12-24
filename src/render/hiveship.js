// The Hive-ark's hull as it is seen (see gen/hiveplan.js and docs/superpowers/specs/2026-12-23-ark-look-design.md): three
// old warships on the hulls of gen/hivehull.js, one with its stripe and bridge, one darker, one with its prow broken
// off; between them what grew, a waist of armour plates that laps over them and clamps each; the maw deep between the
// prows, struts from it to them; and the places its working parts stand in. Every piece is of one of its four hulls
// (`userData.piece`): what it comes apart into.
import { HIVE, SACS } from '../gen/hiveplan.js';
import { HULLS, MAW_Z, NOZZLES } from '../gen/hivehull.js';
import { beam, blend, box, cable, carapace, clamp, hash, mix, oldSkin, shade, skin } from './hivekit.js';
import { GROWN, PAINT, bridge, deadGun, kit, knotSeat, lit, maw, mount, nozzle, oldPaint, sacBay, veilSeat } from './hivefittings.js';

/** The lights along a hull, in short lengths, not one neon line. */
const dash = (k, line, wide, share, salt) => {
  for (let i = 0; i + 2 < line.length; i += 3) if (hash(i, salt) < 0.7) k.add('lights', cable(line.slice(i, i + 3), wide, wide * 0.7, lit(share), 4, 2));
};

/** The hull a working part at (x, y) stands on. */
const pieceOf = ([x, y]) => (y > 60 ? 'over' : Math.abs(x) < 100 ? 'core' : x > 0 ? 'starboard' : 'port');

/**
 * The whole ship at High or not, in steps (see core/steps.js: it takes too long for one frame), giving `{ old (the
 * warships'), grown, lights }`, painted geometries in the ship's frame.
 */
export function* hiveSteps(high) {
  const k = kit(), { add } = k, { core, starboard, port } = HULLS;
  const plated = { long: 46, strips: 20, inside: PAINT.inside, frame: PAINT.frame };
  const torn = (z0, len, some) => (z, u, seed) => hash(seed, 3) < clamp(1 - (z - z0) / len) * 0.8 || hash(seed, 6) < some;
  const band = (at) => (u, z) => Math.abs(Math.abs(u - 0.5) - at) < 0.026 && z < -170;
  // Three ships of three times: one kept its stripe, one is darker, one lost its prow. Each its own tone, few plates out.
  const looks = {
    over: [{ gone: torn(-420, 50, 0.015), paint: oldPaint(band(0.32)) }, 0.5],
    starboard: [{ gone: torn(-450, 40, 0.015), paint: (z, u, s) => oldPaint(band(0.2))(z, u, s).multiplyScalar(0.88) }, 0.4],
    port: [{ gone: torn(-392, 110, 0.05), paint: (z, u, s) => blend(oldPaint()(z, u, s), 0x62666a, 0.45) }, 0.6],
  };
  for (const name of Object.keys(looks)) {
    const h = HULLS[name], [look, lap] = looks[name];
    k.piece = name;
    add('old', ...oldSkin(h, { ...plated, ...look }));
    // Where the growth has it: plates lapping up round `lap` (its underside; the lower two's turned outward, about their
    // sacs), ragged at their ends, and three clamps over the opposite side, into the waist.
    const reach = name === 'over' ? [-120, 236] : [-128, 214];
    for (const [layer, span, inset] of [[0, 0.17, 0], [1, 0.31, 34]]) add('grown', carapace(h, {
      z0: reach[0] + inset + 24 * layer, z1: reach[1] - inset, rows: (high ? 7 : 4) - layer, count: layer ? 6 : 4, arc: [lap - span, lap + span], ...GROWN, lift: 5,
      keep: (z, u) => layer === 0 || (![-70, 70, 230].some((b) => name !== 'over' && Math.abs(z - b) < 46 && Math.abs(u - lap) > 0.2) && hash(Math.floor(z / 30) + 7 * Math.round(u * 40), name.length) < 0.74),
    }));
    for (const z of [-150, 0, 150]) add('grown', beam([-0.37, -0.25, -0.12, 0, 0.12, 0.25, 0.37].map((d) => h.point(z, lap + 0.5 + d, 4)), (t) => 42 - 16 * Math.sin(t * Math.PI), 11, PAINT.lip, PAINT.root, { n: 7 }));
    yield;
  }
  // The port one's prow, broken off: its frames and decks standing out of it.
  k.piece = 'port';
  for (let i = 0; i < 14; i++) {
    const a = i * 0.45, r = 8 + 16 * hash(i, 1);
    add('old', box([2 + 5 * hash(i, 2), 2 + 3 * hash(i, 3), 22 + 38 * hash(i, 4)], [port.at(-390).x + 1 + Math.cos(a) * r, port.at(-390).y - 4 + Math.sin(a) * r, -390 - 8 * hash(i, 5)], i % 3 ? PAINT.gun : PAINT.frame, [0.5 * (hash(i, 6) - 0.5), 0.5 * (hash(i, 7) - 0.5), a]));
  }

  k.piece = 'core';
  add('grown', ...skin(core, () => shade(PAINT.root, 0.7)));
  add('grown', carapace(core, { z0: -256, z1: -96, rows: high ? 5 : 3, count: 8, ...GROWN, lift: 7, grafts: 0 }), carapace(core, { z0: -96, z1: 250, rows: high ? 6 : 4, count: 14, ...GROWN, lift: 10, grafts: 0.05 }), carapace(core, { z0: 236, z1: 350, rows: 3, count: 6, ...GROWN, lift: 5, grafts: 0 }));
  yield;
  // Stays from the maw to the prows, sky between them.
  const stays = [[[0, 40, -270], [0, 100, -330]], [[62, -50, -280], [105, -74, -345]], [[-62, -50, -280], [-105, -74, -336]], [[30, 18, -196], [16, 86, -236]], [[-30, 18, -196], [-16, 86, -236]], [[48, -40, -196], [94, -72, -236]], [[-48, -40, -196], [-94, -72, -236]]];
  for (const [a, b] of stays) add('grown', beam([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3, (a[2] + b[2]) / 2 + 8], b], 15, (t) => mix(20, 12, t), PAINT.boneDark, PAINT.bone, { n: 6 }));
  for (const s of [1, -1]) dash(k, core.line(-70, 220, s > 0 ? 0.25 : 0.75, 12, 16), 2.2, 0.42, s);
  maw(k, MAW_Z, (a, i) => (i % 2 ? 0.35 : 1.25));

  // The old ships' own: a bridge, dead guns, a few windows.
  k.piece = 'over';
  bridge(k, [0, 138, 130], { k: 0.8, lean: -0.05 });
  deadGun(k, [0, 162, -326], 0.3);
  deadGun(k, [0, 143, 66], -0.5);
  for (const s of [1, -1]) for (const i of [0, 1, 3]) add('lights', box([0.6, 1.6, 9], [s * 47, 116, -300 + i * 40], lit(0.2, PAINT.warm)));

  yield;
  // The working parts' places.
  for (const m of HIVE.mounts) {
    k.piece = pieceOf(m.pos);
    mount(k, m.pos, m.up);
  }
  for (const { pos, side } of SACS) {
    k.piece = pieceOf(pos);
    sacBay(k, pos, side);
  }
  for (const m of HIVE.partMounts) {
    if (m.kind !== 'emitter' && m.kind !== 'firenode') continue;
    k.piece = pieceOf(m.pos);
    (m.kind === 'emitter' ? veilSeat : knotSeat)(k, m.pos, m.normal);
  }
  for (const [i, pos] of NOZZLES.entries()) {
    k.piece = ['port', 'over', 'starboard'][i];
    nozzle(k, pos, 30, 54);
  }
  return k.by;
}
