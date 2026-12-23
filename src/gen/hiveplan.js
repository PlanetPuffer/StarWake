// The Hive-ark, the Bloom's capital ship (see docs/superpowers/specs/2026-12-07-hive-ark-design.md): an old human
// capital, a long blunt hull with its bridge tower, two-thirds buried in the Bloom's flesh. The same fields as the
// other capitals' plans (see capitalplan.js MERIDIAN): solids it is drawn from and collides as (the flesh drawn
// lumpy over its cylinders, see render/hiveark.js), and part mounts for what breaks: spitters (its point defence),
// sacs (its bays, each a pair that bursts together), veil glands (its sections' shields), nerve knots (their fire
// control) and propulsion bladders (its engines). Its maw, at the bow, is where its hurt skimmers go to mend.
import { ROLE_RADIUS } from './shipplan.js';

const LENGTH = 900;
/** Its sacs stand out of its flanks here (the lobes' outer face), at this height. */
export const SAC_X = 167, SAC_Y = -30;
/** A sac's slot: its half-size, and its middle this far out from where the sac stands. */
const SLOT = 18;
/** The sac pairs' places along the ship: one fore, two midship, one aft. */
const SAC_Z = Object.freeze([-230, -70, 70, 230]);
const SECTION_Z = Object.freeze([-230, 0, 230]);
const PD_CONE = Math.sin(15 * (Math.PI / 180));

/** The maw: a ring of lips round a throat at the bow, and the slot inside it that a skimmer mends in. */
export const MAW = Object.freeze({ center: Object.freeze([0, -30, -395]), half: Object.freeze([28, 28, 25]), open: Object.freeze([0, 0, -1]) });
/** Where its heart shows down the throat, for its finisher (see sim/finisher.js). */
export const HEART = Object.freeze([0, -30, -366]);

/** The flesh: cylinders along the ship, each its middle's height, radius and ends. */
// `ends`: the share of its radius each end (fore, aft) is drawn in to: less where it shows, near whole where another
// takes over, so that what you see stays what you hit.
const FLESH = Object.freeze([
  { x: 0, y: -30, from: -360, to: -140, radius: 105, ends: [0.7, 0.9] },
  { x: 0, y: -40, from: -150, to: 150, radius: 125, ends: [0.9, 0.9] },
  { x: 0, y: -28, from: 135, to: 345, radius: 108, ends: [0.9, 0.9] },
  { x: 0, y: -10, from: 330, to: 412, radius: 70, ends: [0.9, 0.7] },
  { x: 105, y: SAC_Y, from: -260, to: 260, radius: 62, ends: [0.7, 0.7] },
  { x: -105, y: SAC_Y, from: -260, to: 260, radius: 62, ends: [0.7, 0.7] },
]);

const sectionOf = (z) => (z < -135 ? 0 : z > 135 ? 2 : 1);

/** A point on the flesh at `z` along the ship, `angle` radians round it from starboard toward the top, and its way out. */
function onFlesh(z, angle) {
  const c = FLESH.find((f) => f.x === 0 && z >= f.from && z <= f.to);
  const normal = [Math.cos(angle), Math.sin(angle), 0];
  return { pos: [c.x + normal[0] * c.radius, c.y + normal[1] * c.radius, z], normal };
}

/** Its twelve spitters, two a place: up one flank and down the other, turn and turn about. */
function spitterMounts() {
  const high = (60 * Math.PI) / 180, low = (-45 * Math.PI) / 180;
  const at = [-300, -175, -55, 55, 175, 300].flatMap((z, k) => {
    const [a, b] = k % 2 ? [Math.PI - high, low] : [high, Math.PI - low];
    return [onFlesh(z, a), onFlesh(z, b)];
  });
  return at.map(({ pos, normal }, i) => ({ name: `pd-${i + 1}`, kind: 'pd', pos, up: normal, aim: [0, 0, -1], size: ROLE_RADIUS.pdturret[1] }));
}

const BAYS = SAC_Z.flatMap((z) => [1, -1].map((s) => ({ center: [s * (SAC_X + SLOT), SAC_Y, z], half: [SLOT, SLOT, SLOT], open: [s, 0, 0] })));
const MOUNTS = spitterMounts();

/** Two veil glands a section, high on each flank. */
const GLANDS = SECTION_Z.flatMap((z, shields) => [Math.PI / 4, (3 * Math.PI) / 4].map((angle) => ({ kind: 'emitter', shields, ...onFlesh(z, angle) })));
/** A nerve knot a section: on the old hull's back fore and aft, under its belly midship. */
const KNOTS = [
  { section: 0, pos: [0, 88, -230], normal: [0, 1, 0] },
  { section: 1, pos: [0, -165, 0], normal: [0, -1, 0] },
  { section: 2, pos: [0, 88, 290], normal: [0, 1, 0] },
].map((n) => ({ kind: 'firenode', ...n }));
const BLADDERS = [-45, 0, 45].map((x) => ({ kind: 'engine', pos: [x, -10, 412], normal: [0, 0, 1] }));

function partMounts() {
  return [
    ...MOUNTS.map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: sectionOf(m.pos[2]), cone: PD_CONE })),
    ...BAYS.map((b, bay) => ({ kind: 'bay', bay, pos: [b.open[0] * SAC_X, SAC_Y, b.center[2]], normal: b.open, section: sectionOf(b.center[2]), twin: `sacs ${b.center[2]}` })),
    ...BLADDERS,
    ...GLANDS,
    ...KNOTS,
  ].map((m) => ({ ...m, variant: 'hiveark' }));
}

const box = (part, center, half) => ({ type: 'box', part, center, half, turn: null });
const tube = (part, center, radius, half) => ({ type: 'cylinder', part, center, radius, half, turn: null });

function solids() {
  return [
    box('oldhull', [0, 40, 20], [48, 48, 380]),
    box('bridge', [0, 118, 170], [18, 30, 28]),
    ...FLESH.map((f) => ({ ...tube('flesh', [f.x, f.y, (f.from + f.to) / 2], f.radius, (f.to - f.from) / 2), ends: f.ends })),
    { type: 'ring', part: 'lips', center: [0, -30, -405], inner: 40, outer: 80, half: 20, turn: null },
  ];
}

const freeze = (o) => {
  if (o && typeof o === 'object') {
    Object.values(o).forEach(freeze);
    Object.freeze(o);
  }
  return o;
};

/**
 * The Hive-ark, in the fields of the other capitals' plans; besides them: `living` (no crew, craft, traffic, pods or
 * running lamps), `maw` (the slot its hurt skimmers mend in) and `veil` (its sections' membrane: its radius and how far
 * along the ship each section's reaches, see render/shield.js).
 */
export const HIVE = freeze({
  design: 'hiveark', side: 'bloom', name: 'Hive-ark', length: LENGTH, living: true,
  solids: solids(),
  bays: BAYS,
  maw: { center: [...MAW.center], half: [...MAW.half], open: [...MAW.open] },
  doors: [],
  rings: [],
  engines: [],
  mounts: MOUNTS,
  partMounts: partMounts(),
  sections: [['FORE BROOD', SECTION_Z[0]], ['MIDSHIP', SECTION_Z[1]], ['AFT BROOD', SECTION_Z[2]]].map(([name, z]) => ({ name, z })),
  veil: { radius: 208, spans: [[-395, -141], [-138, 138], [141, 415]] },
  fireEvery: { pdturret: 1.15 },
  guns: [[49, 70, -300], [49, 70, -200], [49, 70, 250], [49, 70, 330]],
  core: [0, -30, 0],
  colors: {
    hull: 0x928e82, stripe: 0x80463c, engine: 0x58c8a0, bay: 0x1c1424, bayGlow: 0x1c3a30, trim: 0x5c5850,
    gun: 0x8a7c6a, panel: 0x3a3830, window: 0xc8c0a0, port: 0xff4636, starboard: 0x3cff78, marker: 0x58c8a0,
    flesh: 0xa8899a, fleshDeep: 0x4a3044, moss: 0x748064, raw: 0x9c5650, lip: 0xa85a66, throat: 0x2e1018, blister: 0x9c8478,
    socket: 0x5c3444, horn: 0xa8967c, bone: 0xd2c29c, root: 0x6a4a34, inside: 0x1c1618, vein: 0x2c9c86,
  },
  fill: 0.34,
  partColors: { body: 0xe0b8a0, accent: 0x86303c, horn: 0xe8d8ac, dark: 0x1e1018, glow: 0x50d0a0, rim: 0x6a9c8c }, // pale skin, raw red and ivory: what you shoot stands out of the violet
});
