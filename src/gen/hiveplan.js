// The Hive-ark, the Bloom's capital ship (see docs/superpowers/specs/2026-12-23-ark-look-design.md): three old warships
// of three wars, bound into one by the hull that would not stop mending itself. The same fields as the other capitals'
// plans (see capitalplan.js MERIDIAN): solids it collides as, each naming the hull it belongs to (`piece`: what it comes
// apart into, see sim/capitalbreak.js), and part mounts for what breaks: spitters (its point defence), sacs (its bays,
// each a pair that bursts together), veil glands (its sections' shields), nerve knots (their fire control) and
// propulsion bladders (its engines). Its maw, deep between the prows, is where its hurt skimmers go to mend. It is drawn
// on the same hulls (see hivehull.js and render/hiveship.js).
import { Quaternion, Vector3 } from 'three';
import { ROLE_RADIUS } from './shipplan.js';
import { HULLS, MAW_Z, MOUTH_Y, NOZZLES } from './hivehull.js';

const LENGTH = 880;
/** Each sac's place (the ship's flank there is its bay's back), and the way its mouth opens: ±x. */
export const SACS = Object.freeze([[172, -68, -230], [169, -64, -70], [169, -64, 70], [170, -65, 230]].flatMap(([x, y, z]) => [1, -1].map((s) => Object.freeze({ pos: Object.freeze([s * x, y, z]), side: s }))));
/** A sac's slot: its half-size, and its middle this far out from where the sac stands. */
const SLOT = 18;
const SECTION_Z = Object.freeze([-230, 0, 230]);
const PD_CONE = Math.sin(15 * (Math.PI / 180));
/** An engine mouth's radius. */
const NOZZLE_RADIUS = 27;

/** The maw: the slot, inside the ring of an old hangar's mouth, that a skimmer mends in. */
export const MAW = Object.freeze({ center: Object.freeze([0, MOUTH_Y, MAW_Z + 10]), half: Object.freeze([28, 28, 25]), open: Object.freeze([0, 0, -1]) });
/** Where its heart shows down the throat, for its finisher (see sim/finisher.js). */
export const HEART = Object.freeze([0, MOUTH_Y, MAW_Z + 39]);
/** The maw's breath leaves from here (see sim/finisher.js). */
export const BREATH_FROM = MAW_Z - 30;

const sectionOf = (z) => (z < -135 ? 0 : z > 135 ? 2 : 1);
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
/** A place on hull `name` at `z`, `u` round it, `off` out, and its way out. */
const on = (name, z, u, off = 0) => ({ pos: HULLS[name].point(z, u, off).map((v) => Math.round(v * 10) / 10), normal: unit(HULLS[name].normal(z, u).toArray()) });

/** Its twelve spitters, two a place: high on one flank and low on the other, turn and turn about. */
const MOUNTS = [-300, -175, -55, 55, 175, 300]
  .flatMap((z, i) => (i % 2 ? [on('over', z, 0.885, 5), on('starboard', z, 0.375)] : [on('over', z, 0.115, 5), on('port', Math.max(z, -250), 0.625)]))
  .map(({ pos, normal }, i) => ({ name: `pd-${i + 1}`, kind: 'pd', pos, up: normal, aim: [0, 0, -1], size: ROLE_RADIUS.pdturret[1] }));
/** Two veil glands a section: fore and aft on the upper hull, two on the waist. */
const GLANDS = [on('over', -230, 0.2, 4), on('over', -230, 0.8, 4), on('core', 0, 0.14, 8), on('core', 0, 0.86, 8), on('over', 230, 0.2, 4), on('over', 230, 0.8, 4)]
  .map((at, i) => ({ kind: 'emitter', shields: Math.floor(i / 2), ...at }));
/** A nerve knot a section: on the upper hull's back fore and aft, under the waist midship. */
const KNOTS = [on('over', -230, 0, 2), on('core', 0, 0.5, 12), on('over', 270, 0, 2)].map((at, section) => ({ kind: 'firenode', section, ...at }));

const partMounts = () => [
  ...MOUNTS.map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: sectionOf(m.pos[2]), cone: PD_CONE })),
  ...SACS.map(({ pos, side }, bay) => ({ kind: 'bay', bay, pos: [...pos], normal: [side, 0, 0], section: sectionOf(pos[2]), twin: `sacs ${Math.floor(bay / 2)}` })),
  ...NOZZLES.map((pos) => ({ kind: 'engine', pos: [...pos], normal: [0, 0, 1] })),
  ...GLANDS,
  ...KNOTS,
].map((m) => ({ ...m, variant: 'hiveark' }));

const box = (piece, center, half, turn = null) => ({ type: 'box', part: 'ark', piece, center, half, turn });
const tube = (piece, center, radius, half) => ({ type: 'cylinder', part: 'ark', piece, center, radius, half, turn: null });
const ring = (piece, center, inner, outer, half) => ({ type: 'ring', part: 'arklips', piece, center, inner, outer, half, turn: null });

/**
 * Boxes that fill old hull `name` between the stations `zs`: its corners are cut, so two a length, the one wide and the
 * other tall (one where it is short).
 */
const boxes = (name, zs, proud = 3) => zs.slice(1).flatMap((b, i) => {
  const a = zs[i], z = (a + b) / 2, s = HULLS[name].at(z), of = (w, t, k) => box(name, [s.x, s.y + (t - k) / 2, z], [w, (t + k) / 2, (b - a) / 2]);
  return b - a < 60 ? [of(s.w * 0.92 + proud, s.t * 0.9 + proud, s.b * 0.9 + proud)] : [of(s.w + proud, s.t * 0.62, s.b * 0.62), of(s.w * 0.9, s.t + proud, s.b + proud)];
});
/** Drums that fill the growth between the stations `zs`. */
const drums = (zs, fit) => zs.slice(1).map((b, i) => {
  const a = zs[i], s = HULLS.core.at((a + b) / 2);
  return tube('core', [s.x, s.y + (s.t - s.b) / 2, (a + b) / 2], ((s.w * 2 + s.t + s.b) / 4) * fit, (b - a) / 2);
});
/** A flat box `out` from the mouth's axis at the `i`th of six places round it, its middle at `z`. */
const plate = (i, out, z, half) => {
  const a = Math.PI / 2 + ((i + 0.5) / 6) * Math.PI * 2;
  return box('core', [Math.cos(a) * out, MOUTH_Y + Math.sin(a) * out, z], half, new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), a));
};
/** The three long prow plates round the mouth, from its housing forward, and the short jaw plates between them. */
const plates = () => [...[0, 2, 4].map((i) => plate(i, 93, MAW_Z - 16, [6, 22, 50])), ...[1, 3, 5].map((i) => plate(i, 93, MAW_Z + 5, [6, 24, 34]))];

/** Each sac's cage, over and under its slot. */
const lids = () => SACS.flatMap(({ pos: [x, y, z], side }) => {
  const piece = side > 0 ? 'starboard' : 'port';
  return [box(piece, [x + side * 6, y + 28, z], [11, 3, 34]), box(piece, [x + side * 3, y - 27, z - 2], [9, 3, 26])];
});
const solids = () => [
  ...boxes('over', [-392, -346, -240, -60, 180, 388]),
  ...boxes('starboard', [-424, -385, -330, -240, -60, 180, 392]),
  ...boxes('port', [-390, -330, -240, -60, 180, 392]),
  ...drums([-257, -205, -130, -100, -75, -48, -15, 40, 120, 160, 190, 220, 250, 300, 350], 1.03),
  ...NOZZLES.map(([x, y, z], i) => tube(['port', 'over', 'starboard'][i], [x, y, z - 30], 43, 30)),
  ...lids(),
  box('over', [0, 166, 122], [16, 28, 26]), // the old bridge
  ...plates(),
  ring('core', [0, MOUTH_Y, MAW_Z], 40, 82, 20),
  // Its throat's wall, from the lips back to the waist: with it open, ships slip in behind the lips and are held there.
  ring('core', [0, MOUTH_Y, MAW_Z + 34], 40, 66, 15),
];

const freeze = (o) => {
  if (o && typeof o === 'object' && !o.isQuaternion) {
    Object.values(o).forEach(freeze);
    Object.freeze(o);
  }
  return o;
};

/**
 * The Hive-ark, in the fields of the other capitals' plans; besides them: `living` (no crew, craft, traffic, pods or
 * running lamps), `maw` (the slot its hurt skimmers mend in) and `shield` (its sections' membrane, a living `skin`: its radii and how far
 * along the ship each section's reaches, see render/shield.js).
 */
export const HIVE = freeze({
  design: 'hiveark', side: 'bloom', name: 'Hive-ark', length: LENGTH, living: true,
  solids: solids(),
  bays: SACS.map(({ pos: [x, y, z], side }) => ({ center: [x + side * SLOT, y, z], half: [SLOT, SLOT, SLOT], open: [side, 0, 0] })),
  maw: { center: [...MAW.center], half: [...MAW.half], open: [...MAW.open] },
  doors: [],
  engines: NOZZLES.map(([x, y, z]) => ({ pos: [x, y, z - 3], radius: NOZZLE_RADIUS })),
  mounts: MOUNTS,
  partMounts: partMounts(),
  sections: [['FORE BROOD', SECTION_Z[0]], ['MIDSHIP', SECTION_Z[1]], ['AFT BROOD', SECTION_Z[2]]].map(([name, z]) => ({ name, z })),
  shield: { radii: [208, 208, 208], spans: [[-395, -141], [-138, 138], [141, 415]], skin: true },
  fireEvery: { pdturret: 1.15 },
  guns: [[45, 120, -200], [48, 104, -60], [46, 100, 180], [42, 108, 320]], // on the upper hull's flanks
  core: [0, MOUTH_Y, 0],
  colors: {
    hull: 0x8b887f, stripe: 0x7c4038, engine: 0x2f6b59, bay: 0x1c1424, bayGlow: 0x1c3a30, trim: 0x5c5850,
    gun: 0x8a7c6a, panel: 0x3a3830, window: 0xc8c0a0, port: 0xff4636, starboard: 0x3cff78, marker: 0x58c8a0,
    breath: 0x2c9c86,
  },
  fill: 0.42,
  partColors: { body: 0xcbbfb0, accent: 0x6b4048, horn: 0xe8dcc2, dark: 0x1a1720, glow: 0x5fe0b0, rim: 0x6a9c8c }, // pale, dull red and ivory: what you shoot stands out of the grey
});
