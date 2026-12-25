// Parts-based ship designs as plain data, built from a kit of parts: bevelled hulls, outline plates (wings,
// fins), tapered fuselages, gun barrels with shrouds and cooling rings, engine nacelles with glowing nozzles.
// The player's ships are worn and lopsided (a radiator on one side, an antenna on the other, patch
// panels, bolt-on boxes); the enemies are clean and mirrored, with glowing sensor eyes, and most enemy roles
// have several designs. The raider roles have none here: each side builds them in its own look (sidekits.js),
// finished by finishPlan. Proportions come from the rng, then the whole design is scaled so its bounding
// radius lands inside the role's range.
// Axes: forward = -Z, up = +Y, right = +X. Mirrored parts are listed once (x > 0).

import { SINK, cannon, pair, part, shell, tube } from './parts.js';
import { hardwareParts } from './hardware.js';
import { KIT_DESIGNS, fittedOf } from './shipkit/fit.js';
import { mouthAt } from './shipkit/switchblade.js';
import { planThrusters } from './thrusters.js';

/**
 * How big the ovarch is, over its first size (30 across its reach, where a carrier's is 65): one dial for its body,
 * its plates and its glands, and for the distances its attacks are tuned to (OVARCH_GROWN).
 */
export const OVARCH_SIZE = 2.1;
/** How far the dial has pushed its skin out past where it stood: what is measured from its middle grows by this. */
export const OVARCH_GROWN = 30 * (OVARCH_SIZE - 1);
const dialled = (range, share = 1) => range.map((v) => v * OVARCH_SIZE * share);

export const ROLE_RADIUS = {
  wayfarer: [2.6, 3.2], interceptor: [2.3, 2.8], gunship: [3.3, 3.9], tendership: [2.8, 3.4], nightjar: [2.2, 2.6], mattock: [3.6, 4.2], shepherd: [3, 3.6], ironclad: [3.8, 4.4], grafter: [2.8, 3.4], switchblade: [3.8, 4.3], dart: [1.5, 2.5], strafer: [3, 4.5], rammer: [2, 3],
  sniper: [2.5, 3.2], minelayer: [3, 3.8], courier: [3.8, 4.4], frigate: [4, 5], shielder: [1.8, 2.4], gunboat: [5, 6],
  pulsedrone: [2.4, 3], scavenger: [3.6, 4.4], // the small machines: an escort smaller than a strafer, bigger than a shield drone; a squat hauler…
  buzzsaw: [2.8, 3.4], buzzblade: [1.5, 1.9], // …and a rammer's size with a saw across its nose (planned at its share: BUZZ_SAW)
  aegis: [4.6, 5.4], aegisring: [1.5, 1.7], // the Compact's own frigate (sidekits.js), a frigate's size; its ring planned at its share (AEGIS_RING)
  reaver: [7.5, 8.7], scrap: [2.2, 2.5], // the rogues' frigate (sidekits.js), half as big again as a gunboat; its plates planned at their share (SCRAP_PLATE)
  tether: [5, 5.8], tetherarm: [1.7, 2.1], // the Hegemony's own frigate (sidekits.js), a gunboat's size; its arms planned at their share (TETHER_ARM)
  // The carrier and the dreadnought, and their bays, vents and batteries, stand about 1.6 times what they first came
  // at, so they read as command ships beside the later bosses. A turret is a ringfort ring's; a carrier's or a
  // dreadnought's is planned at its share of its host's radius (TURRET_SHARE).
  carrier: [61, 70], turret: [3.4, 3.9], hangar: [8, 9.6], dreadnought: [70, 80], vent: [6.4, 7.4], broadside: [6.1, 6.9],
  // A capital ship's parts (see gen/capitalplan.js, whose gun mounts take their size from here): a point-defence turret,
  // a bay at the back of a hangar slot 36 tall, an engine in a nozzle 52 across, a shield emitter on a ring 30 thick,
  // the Bastion's terrace battery on a sponson roof 64 across, a fire-control node and a coolant line. Its guns are few
  // and big (the capital raid design, §2). Its guns, and a ringfort's, a leviathan's, a maelstrom's and
  // a dreadnought's small parts, are sized to be seen and hit from attack range (tests/tools/partkill.mjs) and to fit
  // (tests/partsfit.test.js).
  pdturret: [6.4, 7.2], bay: [12, 13], engine: [16, 18], emitter: [7, 8], terracegun: [15, 16.5], firenode: [11, 12], coolant: [12, 13], coupling: [15, 16], forge: [22, 24],
  lampgun: [6.4, 7.2], breech: [11, 12], recoilram: [9, 10], // a cruiser's parts (gen/cruiserplan.js), as big to a shot as they are drawn
  leech: [1.4, 1.8], jelly: [3.5, 4.5], spore: [0.7, 0.9], mimic: [6, 8], needlefin: [1.1, 1.4], veilwing: [3.6, 4.4], skimmer: [2, 2.5], rider: [1.8, 2.2],
  husk: [1.5, 3], // the Bloom's growth on a wreck, planned at the wreck's size (see gen/fusion.js growthPlan)
  barbshell: [3.2, 4], leviathan: [13.5, 15], coil: [4, 9], node: [3.3, 4],
  ringfort: [55, 65], ring: [36, 65], pylon: [5, 6.2], // a ring is planned at its share of its fort's radius
  // The ovarch and its parts by the one dial; its plates and glands a little under it, so a bared gland stays clear of
  // the other plates.
  ovarch: dialled([28, 32]), plate: dialled([6.5, 7.5], 0.8), gland: dialled([3.6, 4], 0.85),
  ironmaw: [115, 125], capacitor: [6, 7], pulser: [3.6, 4.2], saw: [30, 36], gear: [5, 6], // the biggest boss, twice the ringfort; a saw is planned at its share of its host's radius
  maelstrom: [95, 105], clamp: [6, 7], // its turrets are planned at their share of its radius (MAEL_TURRET)
  reflector: [18, 22], // a mirror plate; on a boss, planned at its mount's share of the host's radius
  prism: [74, 82], shard: [32, 38], // a prism's shard: broken off it, flying free (see shatter.js)
  // The ground targets stand well over the raiders' sizes (about 1.6 times what they were), so they read as
  // installations rather than ships parked on the ground.
  generator: [11, 14], flak: [7, 8.5], hive: [13, 16],
  root: [8, 9], // the Hive-ark's (see hiveparts.js)
  spitter: [7, 8.5], eggsac: [13, 16], // an alien world's flak gun and hive, the size of what they stand for
  battery: [7, 8.5], beamtower: [8, 9.5], mortar: [6.5, 8], pointdef: [5.5, 6.5], radar: [8, 9.5],
  // A convoy's vehicles (see gen/convoys.js): an armoured truck, a train's rail car, an alien brood's crawling sac.
  truck: [7, 8.5], railcar: [8, 9], crawler: [7, 8.5],
  // The hostile satellites, anchored in space (twice the size they first came at).
  relay: [16, 19], tender: [14, 17],
  freighter: [9.5, 10.5], // the distress call's allied freighter
  dropship: [21, 23], burner: [8, 9.5], // the landing force on a Bloom pilot's own ground: the freighter's hull grown and armoured; the rig it sets down
  station: [44, 48], // your side's station in a defend sector (see sim/defend.js): about four freighters across
};

/** Half width and half height of a box, chamfer or cylinder part at ship z, after its taper. */
export function halfAt(p, z) {
  const t = Math.min(1, Math.max(0, (z - p.pos[2]) / p.size[2] + 0.5));
  const [fx, fy] = p.taper ?? [1, 1];
  return [(p.size[0] / 2) * (fx + (1 - fx) * t), (p.size[1] / 2) * (fy + (1 - fy) * t)];
}

/** The height of part `p`'s top at ship (x, z): flat across a box or chamfer, round over a cylinder. */
export function topAt(p, x, z) {
  const [hw, hh] = halfAt(p, z);
  if (p.shape !== 'cylinder') return p.pos[1] + hh;
  const u = Math.min(1, Math.abs(x - p.pos[0]) / hw);
  return p.pos[1] + hh * Math.sqrt(1 - u * u);
}

/** The z where the line from a to b ([x, z] points) crosses x. */
const zAt = (a, b, x) => a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);

/** A flank hardpoint on the +x side of tapered part `p` at (y, z): a plate `h` high and `d` long lies along the taper. */
function flankAt(p, z, y, h, d) {
  const slope = (halfAt(p, z + d / 2)[0] - halfAt(p, z - d / 2)[0]) / d;
  return { at: [halfAt(p, z)[0] - 0.01, y, z], h, d, yaw: Math.atan(slope) };
}

/** A hull collar hardpoint round tapered part `p` at z. */
const collarAt = (p, z) => ({ at: [p.pos[0], p.pos[1], z], hw: halfAt(p, z)[0], hh: halfAt(p, z)[1] });

/** A panel `d` long on side `side` (±1) of tapered part `p`, centred at (y, z), turned to lie along the taper. */
export function sidePanel(kind, p, side, y, z, h, d, opts) {
  const slope = (halfAt(p, z + d / 2)[0] - halfAt(p, z - d / 2)[0]) / d;
  return part(kind, 'chamfer', [0.05, h, d], [side * (halfAt(p, z)[0] - 0.01), y, z], { ...opts, rot: [0, side * Math.atan(slope), 0] });
}

/** A panel `w` by `d` on top of tapered part `p` at (x, z), tilted to lie along the taper. */
function topPanel(kind, p, x, z, w, d, opts) {
  const slope = (topAt(p, x, z + d / 2) - topAt(p, x, z - d / 2)) / d;
  return part(kind, 'chamfer', [w, 0.05, d], [x, topAt(p, x, z) - 0.01, z], { ...opts, rot: [-Math.atan(slope), 0, 0] });
}

/**
 * A fin standing on `root` [x, y, z], leaning out from upright by `cant` (radians; a mirrored fin leans away
 * from the centre line). Its outline is [height, z] points: height up the fin from the root, z back from it.
 */
function fin(kind, outline, t, [x, y, z], cant, opts = {}) {
  const p = plate(kind, outline, t, 0, opts);
  const [hc, , zc] = p.pos;
  p.pos = [x + hc * Math.sin(cant), y + hc * Math.cos(cant), z + zc];
  p.rot = [0, 0, Math.PI / 2 - cant];
  return p;
}

/** A plate from an outline of [x, z] points (x right, z back) at height `y`, `t` thick; its centre is the outline's. */
export function plate(kind, points, t, y, opts = {}) {
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return part(kind, 'plate', [x1 - x0, t, z1 - z0], [cx, y, cz], { ...opts, outline: points.map(([x, z]) => [x - cx, z - cz]) });
}

/** A strip of paint or armour `w` wide along the line from (x0, z0) to (x1, z1) at height `y`. */
function strip(kind, [x0, z0], [x1, z1], y, w, opts) {
  const dx = x1 - x0, dz = z1 - z0;
  return part(kind, 'chamfer', [Math.hypot(dx, dz), 0.03, w], [(x0 + x1) / 2, y, (z0 + z1) / 2], { ...opts, rot: [0, -Math.atan2(dz, dx), 0] });
}

/** An engine nacelle: a tapered can, an intake ring, a dark nozzle and a glowing face. Returns the exhaust point and the nozzle's width, [x, y, z, width]. */
export function nacelle(parts, [x, y, z], rad, len, { mirror = x > 0, material = 'body', ring = 'accent', glow = true } = {}) {
  parts.push(part('engine', 'cylinder', [rad * 2, rad * 2, len], [x, y, z], { mirror, material, taper: [0.82, 0.82] }));
  parts.push(part('engine', 'ring', [rad * 1.95, rad * 1.95, rad * 0.28], [x, y, z - len * 0.45], { mirror, material: ring }));
  parts.push(part('engine', 'cylinder', [rad * 1.8, rad * 1.8, len * 0.12], [x, y, z + len * 0.52], { mirror, material: 'dark' }));
  if (glow) parts.push(part('nozzle', 'disc', [rad * 1.4, rad * 1.4, 0.01], [x, y, z + len * 0.585], { mirror, material: 'glow' }));
  return [x, y, z + len * 0.6, rad * 2];
}

/**
 * `n` bolt-on boxes and cans ("greebles"), each placed by `place(r)` → [x, z] and set on `on`'s top; on one
 * side only unless `mirror`.
 */
function greebles(r, parts, n, on, place, { material = 'dark', mirror = false } = {}) {
  for (let i = 0; i < n; i++) {
    const [x, z] = place(r), y = topAt(on, x, z) - SINK;
    const w = r.range(0.06, 0.22), h = r.range(0.04, 0.12), d = r.range(0.1, 0.45);
    const can = r.chance(0.25);
    parts.push(part('greeble', can ? 'cylinder' : 'chamfer', can ? [w, w, d] : [w, h, d], [x, y + (can ? w : h) * 0.5, z], { material, mirror }));
  }
}

/**
 * A worn ship's one-sided kit on `hull`: a radiator fin leaning out on side `s` at [x, z], an antenna on the
 * other side at [x, z], and the patch panels `patches` (from sidePanel and topPanel).
 */
function lopsided(r, parts, hull, s, { finAt: [fx, fz], antennaAt: [ax, az], patches }) {
  const tall = r.range(0.55, 0.85), lean = 0.28, fy = topAt(hull, fx, fz) - SINK;
  parts.push(part('fin', 'chamfer', [0.06, tall, r.range(1.1, 1.6)], [s * (fx + (tall / 2) * Math.sin(lean)), fy + (tall / 2) * Math.cos(lean), fz], { rot: [0, 0, -s * lean], material: 'accent' }));
  const ay = topAt(hull, ax, az) - SINK, mast = r.range(0.6, 1.0);
  parts.push(part('antenna', 'cylinder', [0.05, 0.05, mast], [-s * ax, ay + mast / 2, az], { rot: [Math.PI / 2, 0, 0], material: 'dark' }));
  parts.push(part('antenna', 'sphere', [0.1, 0.1, 0.1], [-s * ax, ay + mast, az], { material: 'dark' }));
  parts.push(...patches);
}

// ---------- your ships ----------

/** The starter ship: a bevelled wedge with intakes, a low swept wing with wingtip cannons, twin nacelles. */
function wayfarerDesign(r) {
  const len = r.range(5.6, 6.6), w = r.range(1.25, 1.5), h = r.range(0.85, 1.05);
  const span = r.range(2.5, 3.1), sweep = r.range(0.35, 0.6);
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.32, 0.45] });
  const keel = part('keel', 'chamfer', [w * 0.65, h * 0.36, len * 0.7], [0, -h * 0.55, len * 0.1], { material: 'dark', taper: [0.4, 0.4] });
  const parts = [
    hull,
    keel,
    part('cockpit', 'sphere', [w * 0.7, h * 0.72, len * 0.34], [0, h * 0.42, -len * 0.2], { material: 'glass' }),
    part('cockpit', 'chamfer', [0.05, 0.05, len * 0.3], [0, h * 0.78, -len * 0.2], { material: 'dark' }),
    part('cockpit', 'chamfer', [0.05, 0.05, len * 0.28], [w * 0.17, h * 0.68, -len * 0.2], { mirror: true, material: 'dark' }),
    part('intake', 'chamfer', [0.38, 0.46, 1.2], [w * 0.6, h * 0.08, -len * 0.06], { mirror: true, material: 'accent' }),
    part('intake', 'box', [0.26, 0.32, 0.05], [w * 0.6, h * 0.08, -len * 0.06 - 0.61], { mirror: true, material: 'dark' }),
  ];
  const root = w * 0.4, lead = [root, -0.4], tipLead = [root + span * 0.92, -0.4 + span * sweep];
  const tipTrail = [root + span, tipLead[1] + 0.7], trail = [root, len * 0.33];
  parts.push(plate('wing', [lead, tipLead, tipTrail, trail], 0.12, -h * 0.22, { mirror: true }));
  parts.push(part('fin', 'chamfer', [0.08, 0.6, 0.75], [tipTrail[0] - 0.06, -h * 0.45, (tipLead[1] + tipTrail[1]) / 2], { rot: [0, 0, 0.35], mirror: true, material: 'accent' }));
  if (r.chance(0.7)) parts.push(strip('wing', [lead[0] + 0.15, lead[1] + 0.1], [tipLead[0] - 0.1, tipLead[1] + 0.1], -h * 0.22 + 0.08, 0.18, { mirror: true, material: 'accent' }));
  const gun = { at: [tipLead[0] - 0.25, -h * 0.12, tipLead[1] - 0.5], len: 1.9, r: 0.065, rings: 3 };
  const ex = w * 0.8, ez = len * 0.3;
  parts.push(part('pylon', 'chamfer', [0.5, 0.18, 1.4], [w * 0.55, 0.02, ez], { mirror: true }));
  const canAt = parts.length, engine = nacelle(parts, [ex, 0.06, ez], 0.44, 2.4), can = parts[canAt];
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.3, len * 0.27],
    antennaAt: [w * 0.26, len * 0.16],
    patches: [
      sidePanel('patch', hull, -s, h * 0.05, r.range(0, len * 0.22), h * 0.5, r.range(0.7, 1.1), { material: 'patch' }),
      topPanel('patch', hull, r.range(-0.2, 0.2), r.range(len * 0.26, len * 0.38), r.range(0.4, 0.6), 0.6, { material: 'patch' }),
    ],
  });
  greebles(r, parts, r.int(10, 16), hull, (q) => [q.range(-w * 0.28, w * 0.28), q.range(len * 0.1, len * 0.45)]);
  greebles(r, parts, r.int(3, 6), can, (q) => [(q.chance(0.5) ? 1 : -1) * q.range(ex - 0.2, ex + 0.2), q.range(ez - 0.8, ez + 0.9)], { material: 'body' });
  const wingY = -h * 0.22, under = wingY - 0.06 + SINK, over = wingY + 0.06 - SINK; // the wing plate is 0.12 thick
  const mid = (x) => (zAt(lead, tipLead, x) + zAt(trail, tipTrail, x)) / 2;
  const edge = (t) => { const x = root + span * t; return [x, over, zAt(lead, tipLead, x) + 0.12]; };
  const s1 = root + span * 0.5, tipX = root + span * 0.7, spineZ = len * 0.06, bellyZ = len * 0.3, modZ = ez + 0.2;
  const hardpoints = {
    guns: [gun], unit: 1,
    secondary: [
      { at: [s1, under, mid(s1)], mirror: true, dir: -1 },
      { at: [0, topAt(hull, 0, spineZ) - SINK, spineZ], dir: 1 },
      { at: [0, keel.pos[1] - halfAt(keel, bellyZ)[1] + SINK, bellyZ], dir: -1 },
    ],
    shield: { tip: [tipX, over, mid(tipX)], edge: [edge(0.2), edge(0.75)], flank: flankAt(hull, len * 0.11, h * 0.05, h * 0.5, len * 0.12), collar: collarAt(hull, len * 0.15) },
    module: [-1, 1].map((side) => ({ at: [side * ex, topAt(can, ex, modZ) - SINK, modZ], dir: 1 })),
  };
  return { design: 'wayfarer', parts, engines: pair(...engine), hardpoints };
}

/** Long and narrow: a needle fuselage, a long low canopy, steep delta wings, one big engine, twin chin guns, canted fins. */
function interceptorDesign(r) {
  const len = r.range(6.8, 7.8), w = r.range(0.85, 1.05), h = r.range(0.62, 0.78);
  const span = r.range(2.1, 2.7), sweep = r.range(1.1, 1.5);
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.18, 0.3] });
  const spine = part('spine', 'chamfer', [w * 0.4, h * 0.3, len * 0.42], [0, h * 0.55, len * 0.18], { material: 'accent', taper: [0.5, 0.6] });
  const parts = [
    hull,
    part('cockpit', 'sphere', [w * 0.62, h * 0.7, len * 0.3], [0, h * 0.4, -len * 0.18], { material: 'glass' }),
    part('cockpit', 'chamfer', [0.05, 0.05, len * 0.26], [0, h * 0.74, -len * 0.18], { material: 'dark' }),
    spine,
  ];
  const root = w * 0.42, lead = [root, -len * 0.06], tip = [root + span, lead[1] + span * sweep];
  parts.push(plate('wing', [lead, tip, [tip[0], tip[1] + 0.45], [root, len * 0.42]], 0.09, -h * 0.1, { mirror: true }));
  const finX = w * 0.24, finZ = len * 0.3;
  parts.push(fin('fin', [[0, 0], [0.6, 0.55], [0.6, 0.85], [0, 1.15]], 0.05, [finX, topAt(hull, finX, finZ) - SINK, finZ], 0.45, { mirror: true, material: 'accent' }));
  if (r.chance(0.6)) {
    const cr = halfAt(hull, -len * 0.32)[0] * 0.8; // the canard's root, inside the narrow nose
    parts.push(plate('canard', [[cr, -len * 0.32], [cr + 0.55, -len * 0.26], [cr + 0.55, -len * 0.22], [cr, -len * 0.2]], 0.05, 0, { mirror: true, material: 'accent' }));
  }
  const gunZ = -len * 0.2, [chinW, chinH] = halfAt(hull, gunZ + 1.5 * 0.3); // the guns hang under the nose by their shrouds
  const gun = { at: [chinW * 0.55, -chinH + 0.03, gunZ], len: 1.5, r: 0.055, rings: 2 };
  const engine = nacelle(parts, [0, 0, len * 0.47], 0.52, 1.4, { material: 'dark' });
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.12, len * 0.12],
    antennaAt: [w * 0.22, -len * 0.02],
    patches: [part('patch', 'chamfer', [r.range(0.35, 0.6), 0.04, r.range(0.4, 0.7)], [s * r.range(root + 0.5, root + span * 0.6), -h * 0.1 + 0.06, r.range(len * 0.1, len * 0.28)], { material: 'patch' })],
  });
  parts.push(part('pod', 'cylinder', [0.22, 0.22, 1.1], [-s * (root + span * 0.55), -h * 0.1 - 0.12, len * 0.18], { material: 'dark' }));
  greebles(r, parts, r.int(8, 12), hull, (q) => [q.range(-w * 0.3, w * 0.3), q.range(len * 0.0, len * 0.4)]);
  const wingY = -h * 0.1, under = wingY - 0.045 + SINK, over = wingY + 0.045 - SINK; // the wing plate is 0.09 thick
  const rootTrail = [root, len * 0.42], tipTrail = [tip[0], tip[1] + 0.45];
  const mid = (x) => (zAt(lead, tip, x) + zAt(rootTrail, tipTrail, x)) / 2;
  const edge = (t) => { const x = root + span * t; return [x, over, zAt(lead, tip, x) + 0.1]; };
  const s1 = root + span * 0.3, tipX = root + span * 0.75, spineZ = len * 0.12, bellyZ = len * 0.22;
  const modX = 0.85, modZ = zAt(rootTrail, tipTrail, modX) - 0.35; // on the wing, beside the one engine
  const hardpoints = {
    guns: [gun], unit: 0.85,
    secondary: [
      { at: [s1, under, mid(s1)], mirror: true, dir: -1 },
      { at: [0, topAt(spine, 0, spineZ) - SINK, spineZ], dir: 1 },
      { at: [0, -halfAt(hull, bellyZ)[1] + SINK, bellyZ], dir: -1 },
    ],
    shield: { tip: [tipX, over, mid(tipX)], edge: [edge(0.15), edge(0.8)], flank: flankAt(hull, len * 0.02, 0, h * 0.5, len * 0.14), collar: collarAt(hull, len * 0.05) },
    module: [-1, 1].map((side) => ({ at: [side * modX, over, modZ], dir: 1 })),
  };
  return { design: 'interceptor', parts, engines: [engine], hardpoints };
}

/** Broad and bulky: an armoured box hull, a framed canopy, stub wings carrying engine pods with guns, chin guns, twin rear engines. */
function gunshipDesign(r) {
  const len = r.range(4.6, 5.4), w = r.range(2.2, 2.7), h = r.range(1.1, 1.4);
  const podR = r.range(0.5, 0.62), podL = r.range(2.8, 3.4), podX = w * 0.5 + podR + r.range(0.6, 0.9);
  const podY = -h * 0.1, podZ = len * 0.08;
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.7, 0.75] });
  const glass = part('cockpit', 'chamfer', [w * 0.46, h * 0.36, len * 0.24], [0, h * 0.56, -len * 0.24], { material: 'glass', taper: [0.8, 0.6] });
  const armour = part('armour', 'chamfer', [w * 1.04, 0.14, len * 0.55], [0, h * 0.5, len * 0.12], { material: 'accent' });
  const postZ = -len * 0.3, postX = halfAt(glass, postZ)[0] - 0.01; // the frame's posts stand on the hull at the glass's edges
  const postLo = topAt(hull, postX, postZ) - SINK, postHi = topAt(glass, postX, postZ);
  const wing = part('wing', 'chamfer', [podX - w * 0.45, 0.28, r.range(1.3, 1.7)], [(podX + w * 0.45) / 2, podY, podZ], { mirror: true });
  const parts = [
    hull,
    glass,
    part('cockpit', 'chamfer', [w * 0.5, 0.06, 0.06], [0, topAt(glass, 0, -len * 0.18) - 0.01, -len * 0.18], { material: 'dark' }),
    part('cockpit', 'chamfer', [0.06, postHi - postLo, 0.06], [postX, (postLo + postHi) / 2, postZ], { mirror: true, material: 'dark' }),
    armour,
    wing,
  ];
  const podAt = parts.length, pod = nacelle(parts, [podX, podY, podZ], podR, podL, { material: 'accent', ring: 'dark' }), podCan = parts[podAt];
  const podGun = { at: [podX, podY - podR * 0.3, podZ - podL * 0.5 - 0.45], len: 1.3, r: 0.09, rings: 2 };
  const chin = { at: [w * 0.3, -h * 0.48, -len * 0.48], len: 1.2, r: 0.08, rings: 2 };
  const rear = nacelle(parts, [w * 0.28, 0, len * 0.5], 0.42, 0.9, { material: 'dark', ring: 'accent' });
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, armour, s, {
    finAt: [w * 0.36, len * 0.26],
    antennaAt: [w * 0.3, -len * 0.04],
    patches: [
      sidePanel('patch', hull, -s, r.range(-h * 0.2, h * 0.15), r.range(-len * 0.2, len * 0.2), h * 0.45, r.range(0.8, 1.3), { material: 'patch' }),
      topPanel('patch', armour, s * r.range(w * 0.1, w * 0.35), r.range(len * 0.05, len * 0.3), r.range(0.4, 0.7), r.range(0.5, 0.8), { material: 'patch' }),
    ],
  });
  if (r.chance(0.5)) {
    const rx = podX - 0.2, rz = podZ + 0.4;
    parts.push(part('radiator', 'chamfer', [0.05, 0.5, 1.0], [-s * rx, topAt(podCan, rx, rz) - SINK + 0.25, rz], { material: 'dark' }));
  }
  greebles(r, parts, r.int(12, 18), armour, (q) => [q.range(-w * 0.4, w * 0.4), q.range(-len * 0.1, len * 0.4)]);
  return {
    design: 'gunship', parts,
    engines: [...pair(...rear), ...pair(...pod)],
    hardpoints: {
      guns: [podGun, chin], unit: 1.3,
      secondary: [
        { at: [(w * 0.5 + podX - podR) / 2, podY - 0.14 + SINK, podZ], mirror: true, dir: -1 }, // under the stub wings (0.28 thick)
        { at: [0, topAt(armour, 0, len * 0.02) - SINK, len * 0.02], dir: 1 },
        { at: [0, -halfAt(hull, len * 0.08)[1] + SINK, len * 0.08], dir: -1 }, // ahead of the nova collar, even a lance
      ],
      shield: {
        tip: [podX, podCan.pos[1] + halfAt(podCan, podZ - podL * 0.25)[1] - SINK, podZ - podL * 0.25],
        edge: [[w * 0.55, podY + 0.14 - SINK, podZ - wing.size[2] / 2 + 0.12], [podX - podR - 0.05, podY + 0.14 - SINK, podZ - wing.size[2] / 2 + 0.12]],
        flank: flankAt(hull, len * 0.08, h * 0.15, h * 0.35, len * 0.3),
        collar: collarAt(hull, len * 0.32),
      },
      module: [-1, 1].map((side) => { // on the pods' tops toward the back, outboard of any radiator
        const x = podX + 0.14, z = podZ + podL * 0.3;
        return { at: [side * x, topAt(podCan, x, z) - SINK, z], dir: 1 };
      }),
    },
  };
}

/**
 * The Tender: a tall, blunt work hull with a crane boom on its deck, a fuel tank on a strut either side, twin rear
 * engines, and housings for three modules: one on each tank and one on the deck.
 */
function tendershipDesign(r) {
  const len = r.range(4.8, 5.6), w = r.range(1.7, 2.0), h = r.range(1.5, 1.8);
  const tankR = r.range(0.42, 0.52), tankL = r.range(2.4, 2.9), tankX = w * 0.5 + tankR + r.range(0.6, 0.8);
  const tankY = -h * 0.15, tankZ = len * 0.05;
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.85, 0.7] });
  const deck = part('deck', 'chamfer', [w * 0.86, 0.14, len * 0.56], [0, h * 0.5, len * 0.14], { material: 'accent' });
  const strut = part('wing', 'chamfer', [tankX - w * 0.45, 0.28, r.range(1.1, 1.4)], [(tankX + w * 0.45) / 2, tankY, tankZ], { mirror: true });
  const tank = part('tank', 'cylinder', [tankR * 2, tankR * 2, tankL], [tankX, tankY, tankZ], { mirror: true, taper: [0.9, 0.9] });
  const parts = [
    hull,
    deck,
    part('cockpit', 'chamfer', [w * 0.5, h * 0.26, len * 0.2], [0, h * 0.5, -len * 0.3], { material: 'glass', taper: [0.8, 0.6] }),
    part('cockpit', 'chamfer', [w * 0.54, 0.06, 0.06], [0, h * 0.5 + h * 0.13, -len * 0.26], { material: 'dark' }),
    strut,
    tank,
    part('tank', 'sphere', [tankR * 1.8, tankR * 1.8, tankR * 1.2], [tankX, tankY, tankZ - tankL / 2], { mirror: true }),
    part('tank', 'ring', [tankR * 2.06, tankR * 2.06, tankR * 0.25], [tankX, tankY, tankZ], { mirror: true, material: 'dark' }),
  ];
  // The crane on one side of the deck: a mast and its boom reaching forward and out.
  const s = r.chance(0.5) ? 1 : -1;
  const craneX = s * w * 0.32, craneZ = len * 0.02, mast = r.range(0.6, 0.8), deckTop = topAt(deck, 0, craneZ) - SINK;
  parts.push(part('boom', 'chamfer', [0.12, mast, 0.12], [craneX, deckTop + mast / 2, craneZ], { material: 'dark' }));
  const boom = r.range(1.1, 1.4), lift = 0.35;
  parts.push(part('boom', 'chamfer', [0.09, 0.09, boom], [craneX, deckTop + mast - 0.04 + (boom / 2) * Math.sin(lift), craneZ - (boom / 2) * Math.cos(lift)], { rot: [lift, 0, 0], material: 'accent' })); // its back end on the mast's top
  const rear = nacelle(parts, [w * 0.3, 0, len * 0.5], 0.46, 1.0, { material: 'dark', ring: 'accent' });
  const chin = { at: [w * 0.3, -h * 0.3, -len * 0.48], len: 1.1, r: 0.075, rings: 2 }; // under the nose, its shroud on the hull
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.38, len * 0.36],
    antennaAt: [w * 0.3, -len * 0.14],
    patches: [
      sidePanel('patch', hull, -s, r.range(-h * 0.2, h * 0.1), r.range(-len * 0.2, len * 0.2), h * 0.45, r.range(0.8, 1.2), { material: 'patch' }),
      part('patch', 'chamfer', [tankR * 0.9, 0.04, r.range(0.6, 0.9)], [s * tankX, topAt(tank, tankX, tankZ - tankL * 0.1) - 0.01, tankZ - tankL * 0.1], { material: 'patch' }),
    ],
  });
  greebles(r, parts, r.int(8, 13), hull, (q) => [q.range(-w * 0.38, w * 0.38), q.range(-len * 0.45, -len * 0.16)]);
  const modZ = tankZ + tankL * 0.28, modX = tankX + 0.1;
  return {
    design: 'tendership', parts,
    engines: pair(...rear),
    hardpoints: {
      guns: [chin], unit: 1.15,
      secondary: [
        { at: [(w * 0.5 + tankX - tankR) / 2, tankY - 0.14 + SINK, tankZ], mirror: true, dir: -1 }, // under the struts
        { at: [0, topAt(deck, 0, -len * 0.06) - SINK, -len * 0.06], dir: 1 },
      ],
      shield: {
        tip: [tankX, topAt(tank, tankX, tankZ - tankL * 0.3) - SINK, tankZ - tankL * 0.3],
        edge: [[w * 0.55, tankY + 0.14 - SINK, tankZ - strut.size[2] / 2 + 0.12], [tankX - tankR - 0.05, tankY + 0.14 - SINK, tankZ - strut.size[2] / 2 + 0.12]],
        flank: flankAt(hull, -len * 0.18, h * 0.05, h * 0.4, len * 0.24),
        collar: collarAt(hull, len * 0.42),
      },
      module: [
        ...[-1, 1].map((side) => ({ at: [side * modX, topAt(tank, modX, modZ) - SINK, modZ], dir: 1 })),
        { at: [0, topAt(deck, 0, len * 0.25) - SINK, len * 0.25], dir: 1 }, // the third, on the deck
      ],
    },
  };
}

/** The Nightjar: a flat flying wing with a serrated trailing edge, engines buried in the wing and a slit canopy. */
function nightjarDesign(r) {
  const len = r.range(4.2, 4.8), w = r.range(1.1, 1.3), h = r.range(0.45, 0.55);
  const span = r.range(2.6, 3.0), sweep = r.range(0.55, 0.75), teeth = r.int(3, 4);
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.3, 0.5] });
  const parts = [
    hull,
    part('cockpit', 'chamfer', [w * 0.42, 0.07, len * 0.24], [0, topAt(hull, 0, -len * 0.16) - SINK + 0.035, -len * 0.16], { material: 'glass', taper: [0.5, 1] }), // a slit on the hull's top
  ];
  const root = w * 0.42, lead = [root, -len * 0.3], tip = [root + span, lead[1] + span * sweep];
  const tipTrail = [tip[0], tip[1] + 0.45], rootTrail = [root, len * 0.46];
  // The trailing edge runs from the tip back to the root in a saw of `teeth` notches.
  const saw = [];
  for (let k = 1; k < teeth * 2; k++) {
    const t = k / (teeth * 2), x = tipTrail[0] + (rootTrail[0] - tipTrail[0]) * t, z = tipTrail[1] + (rootTrail[1] - tipTrail[1]) * t;
    saw.push([x, k % 2 ? z - 0.3 : z]);
  }
  const wingY = -h * 0.05;
  parts.push(plate('wing', [lead, tip, tipTrail, ...saw, rootTrail], 0.14, wingY, { mirror: true }));
  parts.push(fin('fin', [[0, 0], [0.4, 0.3], [0.4, 0.55], [0, 0.7]], 0.05, [tip[0] - 0.12, wingY + 0.07 - SINK, tip[1] - 0.05], 0.2, { mirror: true, material: 'accent' }));
  const engineX = root + 0.42, engineZ = len * 0.3;
  const engine = nacelle(parts, [engineX, wingY, engineZ], 0.26, 1.3, { material: 'dark' });
  const gunZ = zAt(lead, tip, root + 0.7) - 0.35;
  const gun = { at: [root + 0.7, wingY - 0.02, gunZ], len: 1.3, r: 0.055, rings: 2 };
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.1, len * 0.2],
    antennaAt: [w * 0.12, len * 0.05],
    patches: [part('patch', 'chamfer', [r.range(0.35, 0.55), 0.04, r.range(0.4, 0.6)], [s * r.range(root + span * 0.45, root + span * 0.65), wingY + 0.07, r.range(len * 0.05, len * 0.2)], { material: 'patch' })],
  });
  greebles(r, parts, r.int(6, 10), hull, (q) => [q.range(-w * 0.12, w * 0.12), q.range(len * 0.05, len * 0.4)]);
  const under = wingY - 0.07 + SINK, over = wingY + 0.07 - SINK; // the wing plate is 0.14 thick
  const mid = (x) => (zAt(lead, tip, x) + zAt(rootTrail, tipTrail, x)) / 2;
  const edge = (t) => { const x = root + span * t; return [x, over, zAt(lead, tip, x) + 0.12]; };
  const s1 = root + span * 0.62, tipX = root + span * 0.82, modX = root + span * 0.4, modZ = mid(modX) + 0.1;
  return {
    design: 'nightjar', parts,
    engines: pair(...engine),
    hardpoints: {
      guns: [gun], unit: 0.85,
      secondary: [
        { at: [s1, under, mid(s1)], mirror: true, dir: -1 },
        { at: [0, topAt(hull, 0, len * 0.12) - SINK, len * 0.12], dir: 1 },
      ],
      shield: { tip: [tipX, over, mid(tipX)], edge: [edge(0.2), edge(0.7)], flank: flankAt(hull, -len * 0.05, 0, h * 0.5, len * 0.14), collar: collarAt(hull, len * 0.34) },
      module: [-1, 1].map((side) => ({ at: [side * modX, over, modZ], dir: 1 })),
    },
  };
}

/**
 * The Mattock: a long blunt-nosed hull with box missile racks down both flanks, two heavy engines, chin guns, and
 * four secondary hardpoints (two on its back, the racks' undersides and its belly) and one module.
 */
function mattockDesign(r) {
  const len = r.range(7.2, 8.2), w = r.range(1.5, 1.8), h = r.range(1.1, 1.3);
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.75, 0.7] });
  const rackW = r.range(0.5, 0.6), rackX = w * 0.5 + rackW * 0.5 - 0.04, rackZ = -len * 0.02;
  const rack = part('rack', 'chamfer', [rackW, h * 0.6, len * 0.52], [rackX, -h * 0.05, rackZ], { mirror: true, material: 'accent' });
  const parts = [
    hull,
    rack,
    part('cockpit', 'sphere', [w * 0.56, h * 0.5, len * 0.18], [0, h * 0.44, -len * 0.33], { material: 'glass' }),
    part('cockpit', 'chamfer', [0.05, 0.05, len * 0.16], [0, h * 0.68, -len * 0.33], { material: 'dark' }),
    part('nose', 'chamfer', [w * 0.8, h * 0.5, 0.3], [0, -h * 0.08, -len * 0.5], { material: 'dark' }),
  ];
  // The racks' tube mouths, a row of dark discs on each rack's front.
  const mouths = r.int(3, 4), front = rackZ - rack.size[2] / 2;
  for (let k = 0; k < mouths; k++) {
    const y = rack.pos[1] - rack.size[1] * 0.3 + (k * rack.size[1] * 0.6) / Math.max(1, mouths - 1);
    parts.push(part('rack', 'cylinder', [rackW * 0.36, rackW * 0.36, 0.08], [rackX, y, front - 0.02], { mirror: true, material: 'dark' }));
  }
  const engine = nacelle(parts, [w * 0.32, 0, len * 0.5], 0.55, 1.5, { material: 'dark', ring: 'accent' });
  const chin = { at: [w * 0.28, -h * 0.3, -len * 0.47], len: 1.3, r: 0.085, rings: 2 }; // under the nose, its shroud on the hull
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.3, len * 0.36],
    antennaAt: [w * 0.25, -len * 0.22],
    patches: [
      sidePanel('patch', rack, -s, r.range(-h * 0.1, h * 0.1), r.range(-len * 0.1, len * 0.1), h * 0.35, r.range(0.8, 1.3), { material: 'patch' }),
      topPanel('patch', hull, r.range(-0.2, 0.2), r.range(len * 0.3, len * 0.4), r.range(0.4, 0.6), 0.6, { material: 'patch' }),
    ],
  });
  greebles(r, parts, r.int(10, 15), hull, (q) => [q.range(-w * 0.32, w * 0.32), q.range(len * 0.3, len * 0.45)]);
  const rackBottom = rack.pos[1] - rack.size[1] / 2, modZ = len * 0.16;
  return {
    design: 'mattock', parts,
    engines: pair(...engine),
    hardpoints: {
      guns: [chin], unit: 1.2,
      secondary: [
        { at: [rackX, rackBottom + SINK, -len * 0.08], mirror: true, dir: -1 }, // under the racks
        { at: [0, topAt(hull, 0, -len * 0.14) - SINK, -len * 0.14], dir: 1 },
        { at: [0, -halfAt(hull, len * 0.1)[1] + SINK, len * 0.1], dir: -1 },
        { at: [0, topAt(hull, 0, len * 0.18) - SINK, len * 0.18], dir: 1 },
      ],
      shield: {
        tip: [rackX, topAt(rack, rackX, -len * 0.17) - SINK, -len * 0.17],
        edge: [[rackX, topAt(rack, rackX, -len * 0.22) - SINK, -len * 0.22], [rackX, topAt(rack, rackX, len * 0.04) - SINK, len * 0.04]],
        flank: { ...flankAt(rack, len * 0.05, -h * 0.05, h * 0.4, len * 0.2), at: [rackX + halfAt(rack, len * 0.05)[0] - 0.01, -h * 0.05, len * 0.05] }, // on the rack's outer face
        collar: collarAt(hull, len * 0.38),
      },
      module: [{ at: [-rackX, topAt(rack, rackX, modZ) - SINK, modZ], dir: 1 }], // on the left rack
    },
  };
}

// ---------- the enemies' ships ----------

/** A sensor eye: a glowing slit `w` wide. */
export const eye = (w, pos, opts = {}) => part('eye', 'box', [w, w * 0.2, 0.04], pos, { material: 'glow', ...opts });

// ---------- the carrier and its parts ----------

/** The parts that make a carrier's shape: its hulls and what stands out of them (not windows, greebles, masts or engines). */
const STRUCTURE = new Set(['hull', 'spike', 'keel', 'tower', 'deck', 'sponson', 'outrigger', 'boom', 'spine', 'barrel', 'fin', 'prong']);
const TAPER_CUTS = 6; // a tapered part's hit box is cut this many times along its length
/** The share of its host's radius a carrier's or a dreadnought's turret is planned at: what it stood at before they grew, as big as their decks have room for (tests/partsfit.test.js). */
export const TURRET_SHARE = Object.freeze({ carrier: 0.0625, dreadnought: 0.055 });

/**
 * Hit boxes [x, y, z, hx, hy, hz] (a centre and half-sizes, in the ship's frame) holding its structural parts as
 * drawn, mirrored ones on both sides. A tapered part is cut along its length, each cut as wide as its wide end.
 */
export function hitBoxes(parts) {
  const boxes = [];
  for (const p of parts) {
    if (!STRUCTURE.has(p.kind)) continue;
    const cuts = p.taper ? TAPER_CUTS : 1, step = p.size[2] / cuts, [x, y] = p.pos;
    for (let i = 0; i < cuts; i++) {
      const z0 = p.pos[2] - p.size[2] / 2 + i * step, a = halfAt(p, z0), b = halfAt(p, z0 + step);
      const box = [x, y, z0 + step / 2, Math.max(a[0], b[0]), Math.max(a[1], b[1]), step / 2];
      boxes.push(box);
      if (p.mirror) boxes.push([-x, ...box.slice(1)]);
    }
  }
  return boxes;
}

/**
 * The Shepherd: a broad, flat drone carrier. A raised spine runs down its back with the drones' cradles either side of
 * it, and two open bay mouths face aft, one each side, where the drones leave and land; a small canopy at the spine's
 * head, and an engine under the back of each flank.
 */
function shepherdDesign(r) {
  const len = r.range(5.0, 5.7), w = r.range(2.5, 2.9), h = r.range(0.72, 0.9);
  const spineH = h * 0.55, spineW = w * 0.24, bayW = w * 0.25, bayH = h * 0.5, bayL = len * 0.3;
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.5, 0.55] });
  const spine = part('deck', 'chamfer', [spineW, spineH, len * 0.66], [0, h * 0.5 + spineH * 0.5 - SINK, len * 0.08], { taper: [0.7, 0.7] });
  const sponson = plate('wing', [[w * 0.36, -len * 0.14], [w * 0.68, len * 0.12], [w * 0.68, len * 0.4], [w * 0.36, len * 0.44]], 0.26, -h * 0.08, { mirror: true });
  const glassZ = -len * 0.24;
  const parts = [
    hull,
    spine,
    sponson,
    part('cockpit', 'chamfer', [spineW * 0.8, h * 0.3, len * 0.16], [0, topAt(hull, 0, glassZ) + h * 0.1, glassZ], { material: 'glass', taper: [0.75, 0.55] }),
    part('cockpit', 'chamfer', [spineW * 0.88, 0.05, 0.05], [0, topAt(hull, 0, glassZ) + h * 0.25, glassZ], { material: 'dark' }),
    strip('wing', [w * 0.4, -len * 0.1], [w * 0.66, len * 0.13], -h * 0.08 + 0.14, 0.14, { mirror: true, material: 'accent' }),
    strip('hull', [w * 0.12, -len * 0.45], [w * 0.2, -len * 0.14], topAt(hull, w * 0.16, -len * 0.3), 0.12, { mirror: true, material: 'accent' }),
    part('keel', 'chamfer', [w * 0.5, h * 0.3, len * 0.6], [0, -h * 0.52, len * 0.08], { material: 'dark', taper: [0.5, 0.5] }),
  ];
  // The bays: a housing each side of the spine at the back, its mouth open aft (a dark throat inside an azure lip).
  const bayX = w * 0.3, bayZ = len * 0.5 - bayL * 0.5, bayY = topAt(hull, bayX, bayZ - bayL * 0.2) + bayH * 0.5 - SINK;
  const housing = part('bay', 'chamfer', [bayW, bayH, bayL], [bayX, bayY, bayZ], { mirror: true, taper: [0.8, 0.7] });
  const aft = bayZ + bayL * 0.5;
  parts.push(
    housing,
    part('bay', 'box', [bayW * 0.74, bayH * 0.62, 0.05], [bayX, bayY, aft + 0.01], { mirror: true, material: 'dark' }),
    part('bay', 'box', [bayW * 0.9, 0.07, 0.22], [bayX, bayY + bayH * 0.4, aft + 0.06], { mirror: true, material: 'accent' }),
    part('bay', 'box', [bayW * 0.9, 0.07, 0.34], [bayX, bayY - bayH * 0.4, aft + 0.12], { mirror: true, material: 'dark' }),
  );
  // The drones' cradles along the spine.
  for (const k of [-0.12, 0.04, 0.2]) {
    const z = len * k, x = halfAt(spine, z)[0] + 0.11, y = topAt(hull, x, z) - SINK;
    parts.push(part('cradle', 'chamfer', [0.24, 0.07, 0.3], [x, y + 0.035, z], { mirror: true, material: 'dark' }));
    parts.push(part('cradle', 'chamfer', [0.05, 0.14, 0.3], [x + 0.11, y + 0.07, z], { mirror: true, material: 'accent' }));
  }
  const engine = nacelle(parts, [w * 0.45, -h * 0.22, len * 0.42], 0.4, 1.6, { ring: 'accent' }), can = parts[parts.length - 4];
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.43, len * 0.14],
    antennaAt: [w * 0.34, -len * 0.04],
    patches: [
      sidePanel('patch', hull, -s, 0, r.range(-len * 0.15, len * 0.18), h * 0.5, r.range(0.8, 1.2), { material: 'patch' }),
      topPanel('patch', hull, -s * w * 0.27, r.range(-len * 0.14, len * 0.02), r.range(0.4, 0.65), r.range(0.55, 0.85), { material: 'patch' }),
    ],
  });
  greebles(r, parts, r.int(7, 11), hull, (q) => [q.range(-w * 0.34, w * 0.34), q.range(-len * 0.34, -len * 0.02)]);
  const chin = { at: [w * 0.26, -h * 0.34, -len * 0.45], len: 1.4, r: 0.07, rings: 3 };
  return {
    design: 'shepherd', parts,
    engines: pair(...engine),
    hardpoints: {
      guns: [chin], unit: 1.25,
      secondary: [
        { at: [w * 0.6, -h * 0.08 - 0.13 + SINK, len * 0.2], mirror: true, dir: -1 }, // under the sponsons, clear of the shield's collar
        { at: [0, topAt(spine, 0, -len * 0.06) - SINK, -len * 0.06], dir: 1 },
        { at: [0, -halfAt(hull, -len * 0.12)[1] + SINK, -len * 0.16], dir: -1 },
      ],
      shield: {
        tip: [w * 0.6, -h * 0.08 + 0.13 - SINK, len * 0.14],
        edge: [[w * 0.46, -h * 0.08 + 0.13 - SINK, len * 0.02], [w * 0.62, -h * 0.08 + 0.13 - SINK, len * 0.16]],
        flank: flankAt(hull, -len * 0.14, h * 0.08, h * 0.45, len * 0.2),
        collar: collarAt(hull, len * 0.28),
      },
      module: [-1, 1].map((side) => ({ at: [side * bayX, topAt(housing, bayX, bayZ) - SINK, bayZ], dir: 1 })),
    },
  };
}

/**
 * The Ironclad: a long slab-sided battleship, accent trim along its flanks and a squat bridge aft, with a sponson on
 * each flank carrying a dome turret with twin short barrels (two sponsons a flank with Twin mounts). Each turret is a
 * gun mount of its own that carries none of your guns: its yaw and pitch limits are its arc and its rate its traverse
 * (sim/batteries.js fires from it), facing straight out from its flank at rest, fore mounts first, left before right.
 * `turrets` (shipStats's record, in the loadout) sets how many, their arc and how fast they turn.
 */
function ironcladDesign(r, loadout) {
  const { count = 2, arc = 20, traverse = 120 } = loadout?.turrets ?? {};
  const len = r.range(6.4, 7.0), w = r.range(1.6, 1.85), h = r.range(0.95, 1.1);
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.55, 0.62] });
  const citadel = part('deck', 'chamfer', [w * 0.66, h * 0.32, len * 0.56], [0, h * 0.5 + h * 0.16 - SINK, len * 0.07], { taper: [0.8, 0.8] });
  const bridgeZ = len * 0.2;
  const bridge = part('cockpit', 'chamfer', [w * 0.42, h * 0.34, len * 0.14], [0, topAt(citadel, 0, bridgeZ) + h * 0.16, bridgeZ], { taper: [0.8, 0.85] });
  const parts = [
    hull,
    citadel,
    bridge,
    part('cockpit', 'chamfer', [w * 0.34, h * 0.14, 0.05], [0, bridge.pos[1] + h * 0.04, bridgeZ - len * 0.07 + 0.02], { material: 'glass' }),
    part('keel', 'chamfer', [w * 0.56, h * 0.26, len * 0.66], [0, -h * 0.55, len * 0.06], { material: 'dark', taper: [0.55, 0.55] }),
    part('prow', 'chamfer', [w * 0.34, h * 0.5, len * 0.1], [0, -h * 0.06, -len * 0.5], { material: 'accent', taper: [0.4, 0.5] }),
    strip('hull', [w * 0.2, -len * 0.42], [w * 0.3, -len * 0.1], topAt(hull, w * 0.24, -len * 0.26), 0.12, { mirror: true, material: 'accent' }),
    sidePanel('armour', hull, 1, h * 0.2, len * 0.02, 0.09, len * 0.84, { mirror: true, material: 'accent' }),
    sidePanel('armour', hull, 1, -h * 0.22, len * 0.02, 0.09, len * 0.84, { mirror: true, material: 'accent' }),
    part('plate', 'chamfer', [w * 0.5, 0.06, len * 0.16], [0, topAt(hull, 0, -len * 0.3) - 0.01, -len * 0.3], { material: 'dark' }),
  ];
  // The sponsons and their turrets: a shelf out of each flank, a ring on it, and the head that turns.
  const stations = count > 2 ? [-len * 0.17, len * 0.19] : [len * 0.01];
  const DEG = Math.PI / 180, yaw = (90 - arc) * DEG, rate = traverse * DEG;
  const pivots = [];
  for (const z of stations) {
    for (const side of [-1, 1]) {
      const k = pivots.length, hw = halfAt(hull, z)[0];
      const x = side * (hw + 0.3), y = h * 0.08;
      parts.push(
        part('sponson', 'chamfer', [0.62, h * 0.4, 1.15], [side * (hw + 0.24), -h * 0.18, z], { taper: [0.85, 0.7] }),
        part('sponson', 'ring', [0.82, 0.82, 0.12], [x, y - 0.01, z], { rot: [Math.PI / 2, 0, 0], material: 'accent' }),
        part('turret', 'sphere', [0.76, 0.56, 0.76], [x, y + 0.08, z], { pivot: k }),
        part('turret', 'chamfer', [0.22, 0.24, 0.42], [x + side * 0.26, y + 0.14, z], { pivot: k, elevates: true, material: 'accent' }),
      );
      for (const dz of [-0.11, 0.11]) {
        const barrel = { pivot: k, elevates: true, rot: [0, side * Math.PI / 2, 0] };
        parts.push(
          part('turret', 'cylinder', [0.11, 0.11, 0.66], [x + side * 0.62, y + 0.14, z + dz], { ...barrel, material: 'dark' }),
          part('turret', 'cylinder', [0.15, 0.15, 0.12], [x + side * 0.9, y + 0.14, z + dz], { ...barrel, material: 'accent' }),
          part('turret', 'cylinder', [0.08, 0.08, 0.04], [x + side * 0.97, y + 0.14, z + dz], { ...barrel, material: 'glow' }),
        );
      }
      pivots.push({ at: [x, y + 0.14, z], face: [side, 0, 0], guns: [], yaw: [-yaw, yaw], pitch: [-60 * DEG, 60 * DEG], rate: [rate, rate], kick: 0.12, lit: true });
    }
  }
  const engine = nacelle(parts, [w * 0.36, -h * 0.08, len * 0.45], 0.42, 1.5, { ring: 'accent' }), can = parts[parts.length - 4];
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.36, len * 0.33],
    antennaAt: [w * 0.2, len * 0.28],
    patches: [
      sidePanel('patch', hull, -s, 0, r.range(-len * 0.34, -len * 0.3), h * 0.3, r.range(0.6, 0.9), { material: 'patch' }),
      topPanel('patch', hull, -s * w * 0.22, r.range(-len * 0.4, -len * 0.36), r.range(0.3, 0.45), r.range(0.4, 0.6), { material: 'patch' }),
    ],
  });
  greebles(r, parts, r.int(8, 12), citadel, (q) => [q.range(-w * 0.26, w * 0.26), q.range(-len * 0.2, len * 0.08)]);
  const chin = { at: [w * 0.24, -h * 0.4, -len * 0.45], len: 1.5, r: 0.08, rings: 3 };
  return {
    design: 'ironclad', parts,
    lifted: true, // its graphite is lit to be seen in shade, as a ground target's paint is (render/ships.js lightGround)
    engines: pair(...engine),
    pivots,
    hardpoints: {
      guns: [chin], unit: 1.35,
      secondary: [
        { at: [w * 0.25, -halfAt(hull, -len * 0.3)[1] + SINK, -len * 0.3], mirror: true, dir: -1 }, // under the fore hull, clear of the turrets
        { at: [0, topAt(citadel, 0, -len * 0.14) - SINK, -len * 0.14], dir: 1 },
        { at: [0, -halfAt(hull, len * 0.12)[1] - h * 0.13 + SINK, len * 0.12], dir: -1 }, // under the keel
      ],
      shield: {
        tip: [w * 0.34, topAt(hull, w * 0.34, len * 0.36), len * 0.36],
        edge: [[w * 0.36, topAt(hull, w * 0.34, len * 0.3), len * 0.28], [w * 0.34, topAt(hull, w * 0.34, len * 0.42), len * 0.42]],
        flank: flankAt(hull, -len * 0.3, 0, h * 0.36, len * 0.14),
        collar: collarAt(hull, len * 0.34),
      },
      module: [-1, 1].map((side) => ({ at: [side * w * 0.22, topAt(citadel, w * 0.22, len * 0.07) - SINK, len * 0.07], dir: 1 })),
    },
  };
}

/**
 * The Grafter: an old hull half grown over and lopsided with it, broad at the shoulders, with a knot of flesh on each
 * shoulder and one on the spine where the guns it steals grow. Each knot is a gun mount of its own that carries none of
 * your guns (sim/rack.js fires from it), left shoulder, right, spine; the shoulders' lean out, so between them they bear
 * on every way round, two of the three on nearly all of it, and none turns its barrel into the ship. All of them stand
 * on top: your own guns are in the bow, and what you fit goes low on the flanks and below. With Fourth slot (`rack`,
 * shipStats's record, in the loadout, says how many) a fourth stands on the tail, arched up over the stern: clear of the modules, and of the bow gun, as you see them from behind.
 */
function grafterDesign(r, loadout) {
  const len = r.range(4.9, 5.4), w = r.range(1.7, 1.95), h = r.range(0.9, 1.05);
  const DEG = Math.PI / 180;
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, 0], { taper: [0.42, 0.6] });
  const shoulder = [w * 0.5, h * 0.14, len * 0.04];
  const parts = [
    hull,
    part('cockpit', 'sphere', [w * 0.34, h * 0.4, len * 0.2], [0, topAt(hull, 0, -len * 0.2) + h * 0.02, -len * 0.2], { material: 'glass' }),
    part('wing', 'sphere', [w * 0.62, h * 0.62, len * 0.5], shoulder, { mirror: true }),
    part('keel', 'chamfer', [w * 0.5, h * 0.26, len * 0.6], [0, -h * 0.52, len * 0.06], { material: 'dark', taper: [0.5, 0.5] }),
    part('prow', 'chamfer', [w * 0.36, h * 0.44, len * 0.16], [0, -h * 0.04, -len * 0.5], { material: 'accent', taper: [0.5, 0.6] }),
  ];
  const knots = [[-w * 0.62, h * 0.6, len * -0.04], [w * 0.62, h * 0.6, len * -0.04], [-w * 0.29, topAt(hull, 0, len * 0.16) + h * 0.32, len * 0.16], [w * 0.33, h * 1.27, len * 0.42]]
    .slice(0, loadout?.rack?.count ?? 3);
  const pivots = knots.map(([x, y, z]) => {
    parts.push(part('knot', 'sphere', [w * 0.32, h * 0.4, w * 0.36], [x, y - h * 0.16, z], { material: 'patch' }));
    const shoulder = Math.abs(x) > w * 0.5, lean = shoulder ? Math.sign(x) * 74 * DEG : 0;
    return { at: [x, y, z], up: [Math.sin(lean), Math.cos(lean), 0], guns: [], yaw: null, pitch: [(shoulder ? -16 : -5) * DEG, 90 * DEG], rate: [300 * DEG, 300 * DEG], kick: 0.12 };
  });
  const engine = nacelle(parts, [w * 0.3, -h * 0.02, len * 0.44], 0.4, 1.3, { ring: 'accent' });
  const chin = { at: [w * 0.13, -h * 0.02, -len * 0.5], len: 1.3, r: 0.07, rings: 3 };
  return {
    design: 'grafter', parts,
    engines: pair(...engine),
    pivots,
    hardpoints: {
      guns: [chin], unit: 1.2,
      secondary: [
        { at: [w * 0.5, -h * 0.16 + SINK, len * 0.06], mirror: true, dir: -1 }, // low on the flanks
        { at: [0, -h * 0.62 + SINK, len * 0.02], dir: -1 }, // under the belly
      ],
      shield: {
        tip: [w * 0.7, h * 0.1, len * 0.24],
        edge: [[w * 0.62, h * 0.12, len * 0.16], [w * 0.64, h * 0.12, len * 0.27]],
        flank: flankAt(hull, -len * 0.3, 0, h * 0.4, len * 0.14),
        collar: collarAt(hull, -len * 0.3),
      },
      module: [-1, 1].map((side) => ({ at: [side * w * 0.2, topAt(hull, w * 0.2, len * 0.36) - SINK, len * 0.36], dir: 1 })),
    },
  };
}

/**
 * The Switchblade (its kit drawing: shipkit/switchblade.js), wings open: a long knife of a hull with a blade each side.
 * Its guns stand where the drawing's do, wings open; `sweep` is how far folding carries the right one (see pivots.js
 * gunLocal). Its reach is the drawing's, so a plan of any radius is that drawing at its scale.
 */
function switchbladeDesign(r) {
  const len = 5.9, w = r.range(1.05, 1.15), h = r.range(0.78, 0.86), [lo, hi] = ROLE_RADIUS.switchblade;
  const hull = part('hull', 'chamfer', [w, h, len], [0, 0, -0.6], { taper: [0.2, 0.5] });
  const lead = [0.2, -0.7], tip = [3.85, -0.97], tipTrail = [3.85, -0.76], rootTrail = [0.2, -0.12];
  const parts = [
    hull,
    part('cockpit', 'chamfer', [w * 0.4, 0.2, 1.4], [0, h * 0.42, -1.4], { material: 'glass', taper: [0.4, 0.7] }),
    plate('wing', [lead, tip, tipTrail, rootTrail], 0.15, 0, { mirror: true }),
    fin('fin', [[0, 0], [0.82, 0.82], [0.82, 1.08], [0, 0.92]], 0.06, [0.38, h * 0.45, 1.15], 0.32, { mirror: true, material: 'accent' }),
  ];
  const engine = nacelle(parts, [0.27, 0, 2.2], 0.25, 1.1, { material: 'dark' });
  const s = r.chance(0.5) ? 1 : -1;
  lopsided(r, parts, hull, s, {
    finAt: [w * 0.1, 0.5],
    antennaAt: [w * 0.12, 0.2],
    patches: [part('patch', 'chamfer', [r.range(0.35, 0.55), 0.04, r.range(0.2, 0.3)], [s * r.range(2.2, 2.8), 0.08, -0.8], { material: 'patch' })],
  });
  greebles(r, parts, r.int(6, 10), hull, (q) => [q.range(-w * 0.12, w * 0.12), q.range(-0.4, 0.3)]);
  const [open, folded] = [mouthAt(1), mouthAt(0)];
  return {
    design: 'switchblade', parts, engines: pair(...engine), reach: (lo + hi) / 2,
    sweep: folded.map((v, i) => v - open[i]),
    hardpoints: {
      guns: [{ at: [open[0], open[1], open[2] + 0.45], len: 0.9, r: 0.06, rings: 2 }], unit: 0.85,
      secondary: [
        { at: [1.86, -0.07 + SINK, -0.6], mirror: true, dir: -1 },
        { at: [0, topAt(hull, 0, 0.8) - SINK, 0.8], dir: 1 },
      ],
      shield: { tip: [2.6, 0.07 - SINK, -0.8], edge: [[1.2, 0.07 - SINK, -0.7], [2.4, 0.07 - SINK, -0.85]], flank: flankAt(hull, 0.6, 0, h * 0.4, 0.8), collar: collarAt(hull, 1.9) },
      module: [-1, 1].map((side) => ({ at: [side * 0.28, -h * 0.5 + SINK, 0.8], dir: -1 })),
    },
  };
}

/**
 * A carrier mothership: a long armoured hull with a prow, an armour collar round its nose, a belt of armour plates down
 * each flank under two rows of lit windows, a stepped command island (a tower with a visor of eyes and lit window
 * bands, a bridge with a lit visor, a mast with crossbars, a dish and beacons), heat sinks and an engine housing at
 * its stern over a bank of engines, and mounts for its parts (separate ships the world pins on): four turrets (two on
 * the top, fore and aft, two on the belly) and a hangar bay on each flank, facing out. A bulwark is broad, with a
 * flight deck (landing stripes, chevrons, edge lights) and ribbed sponsons for its bays; a spindle is slim, with a
 * dorsal spine and outrigger hulls on braced booms, banded, carrying the bays on their outer faces. Its hit shape is
 * boxes holding its hulls and what stands out of them (hitBoxes). Its detail is drawn from its own stream (`detail`),
 * so its shape's draws, and its radius, are what they were before the detail came.
 */
function carrierDesign(r) {
  const L = r.range(15, 17);
  const bulwark = r.chance(0.5);
  const W = bulwark ? r.range(4.2, 4.6) : r.range(2.6, 3.0), H = bulwark ? 2.0 : 1.8;
  const hull = part('hull', 'chamfer', [W, H, L], [0, 0, 0], { taper: [0.55, 0.7] });
  const top = H / 2;
  const isle = L * 0.22, foot = topAt(hull, 0, isle) - SINK; // the island stands on the hull's top there
  const tower = part('tower', 'chamfer', [1.2, 1.6, 2.2], [0, foot + 0.8, isle], { taper: [0.8, 0.9] });
  const parts = [
    hull,
    part('spike', 'chamfer', [W * 0.4, H * 0.4, 1.2], [0, -0.2, -L / 2 - 0.4], { material: 'accent', taper: [0.5, 0.6] }),
    part('keel', 'chamfer', [W * 0.4, 0.5, L * 0.6], [0, -top - 0.15, 0.4], { material: 'dark' }),
    tower,
    eye(0.3, [0.32, foot + 1.25, isle - 1.11], { mirror: true }),
    eye(0.3, [0, foot + 1.25, isle - 1.11]),
  ];
  // Two rows of lit windows down each flank, so the hull reads even on its shadowed side.
  for (let i = 0; i < 7; i++) {
    const z = -L * 0.36 + i * L * 0.11;
    parts.push(part('eye', 'box', [0.05, 0.1, 0.32], [halfAt(hull, z)[0] + 0.01, top - 0.22, z], { mirror: true, material: 'glow' }));
  }
  for (let i = 0; i < 9; i++) {
    const z = -L * 0.38 + i * L * 0.085;
    parts.push(part('eye', 'box', [0.05, 0.07, 0.2], [halfAt(hull, z)[0] + 0.01, top - 0.5, z], { mirror: true, material: 'glow' }));
  }
  let deckTop = top, hangarX, hangarZ, engines;
  if (bulwark) {
    const deckZ = -L * 0.12, deckL = L * 0.62, deckY = topAt(hull, 0, deckZ - deckL / 2) + 0.125 - SINK; // seated at its front on the sloping hull
    const deck = part('deck', 'chamfer', [W * 0.82, 0.25, deckL], [0, deckY, deckZ], { material: 'accent' });
    parts.push(deck);
    deckTop = deckY + 0.125;
    parts.push(strip('stripe', [0, -L * 0.42], [0, L * 0.18], deckTop + 0.02, 0.18, { material: 'dark' }));
    parts.push(part('sponson', 'chamfer', [0.6, H * 0.7, 4.4], [W / 2 + 0.2, 0, 0], { mirror: true, material: 'dark' }));
    greebles(r, parts, 6, deck, (q) => [q.range(0.5, W * 0.35), q.range(-L * 0.38, L * 0.12)], { mirror: true });
    hangarX = W / 2 + 0.5;
    hangarZ = 0;
    const engine = nacelle(parts, [W * 0.3, 0, L / 2 + 0.5], 0.6, 1.4, { material: 'dark' });
    const centre = nacelle(parts, [0, 0.1, L / 2 + 0.6], 0.75, 1.6, { material: 'dark' });
    engines = [...pair(...engine), centre];
  } else {
    const ox = W / 2 + 1.8, oz = L * 0.1, oL = L * 0.55;
    parts.push(part('outrigger', 'chamfer', [1.0, 1.0, oL], [ox, 0, oz], { mirror: true, taper: [0.6, 0.6] }));
    for (const dz of [-2, 2]) parts.push(part('boom', 'chamfer', [1.9, 0.3, 0.7], [W / 2 + 0.85, 0, oz + dz], { mirror: true, material: 'dark' }));
    parts.push(part('stripe', 'chamfer', [0.04, 0.3, oL * 0.8], [ox + 0.5, 0, oz], { mirror: true, material: 'accent' }));
    greebles(r, parts, 5, hull, (q) => [q.range(0.3, W * 0.3), q.range(-L * 0.35, L * 0.1)], { mirror: true });
    hangarX = ox + 0.5;
    hangarZ = oz;
    const centre = nacelle(parts, [0, 0, L / 2 + 0.6], 0.7, 1.6, { material: 'dark' });
    const outer = nacelle(parts, [ox, 0, oz + oL / 2 + 0.4], 0.4, 0.9, { material: 'dark' });
    engines = [centre, ...pair(...outer)];
  }
  carrierDetail(r.fork('detail'), parts, { hull, tower, L, W, H, isle, foot, deckTop, bulwark });
  const flak = carrierFlak(parts, hull, L);
  const launchers = carrierLaunchers(parts, hull, parts.find((p) => p.kind === 'outrigger') ?? hull, L);
  const hatches = carrierHatches(parts, hull, L, W);
  const belly = -top - 0.4;
  const mounts = [
    { kind: 'turret', pos: [0, deckTop, -L * 0.3], normal: [0, 1, 0], size: TURRET_SHARE.carrier },
    { kind: 'turret', pos: [0, deckTop, L * 0.05], normal: [0, 1, 0], size: TURRET_SHARE.carrier },
    { kind: 'turret', pos: [W * 0.25, belly, -L * 0.15], normal: [0, -1, 0], size: TURRET_SHARE.carrier },
    { kind: 'turret', pos: [-W * 0.25, belly, -L * 0.15], normal: [0, -1, 0], size: TURRET_SHARE.carrier },
    { kind: 'hangar', pos: [hangarX, 0, hangarZ], normal: [1, 0, 0] },
    { kind: 'hangar', pos: [-hangarX, 0, hangarZ], normal: [-1, 0, 0] },
  ];
  return { design: bulwark ? 'bulwark' : 'spindle', parts, engines, guns: flak.guns, boxes: hitBoxes(parts), mounts, pivots: flak.pivots, launchers, hatches };
}

/**
 * A carrier's hull flak: four guns standing out of its hull's corners, two over its stern quarter and two under its
 * bow, each an armoured drum with a wide barrel on its own gun mount (HULL_FLAK_MOUNT), so whichever way a target lies
 * one bears on it. Pushed onto `parts`; returns `{ guns, pivots }`, its muzzles and its mounts. Its sizes take no draws.
 */
function carrierFlak(parts, hull, L) {
  const D = 0.34, bore = 0.2, length = 1.05;
  const guns = [], pivots = [];
  for (const [z, s] of [[L * 0.3, 1], [-L * 0.27, -1]]) for (const side of [1, -1]) {
    const [hw, hh] = halfAt(hull, z), up = unit([side, s, 0]), pivot = pivots.length;
    const at = [side * hw + up[0] * D, s * hh + up[1] * D, z], ahead = (d) => [at[0], at[1], at[2] - d];
    parts.push(
      strut('barbette', [side * hw * 0.8, s * hh * 0.8, z], [at[0], at[1], z], D * 2.3, { material: 'dark' }),
      part('drum', 'sphere', [D * 2, D * 2, D * 2], at, { pivot }),
      part('bore', 'cylinder', [bore, bore, length], ahead(D * 0.6 + length / 2), { material: 'dark', pivot, elevates: true }),
      part('muzzle', 'cylinder', [bore * 1.5, bore * 1.5, 0.22], ahead(D * 0.6 + length), { material: 'accent', pivot, elevates: true }),
    );
    guns.push(ahead(D * 0.6 + length + 0.11));
    pivots.push({ ...HULL_FLAK_MOUNT, at, up, kick: D * 0.5, guns: [pivot] });
  }
  return { guns, pivots };
}

/**
 * A carrier's flare launchers, four along each flank (`side`: a spindle's outriggers, else its hull), clear of its
 * bays: dark boxes with a lit mouth. Pushed onto `parts`; returns their mouths, the right flank's then the left's.
 */
function carrierLaunchers(parts, hull, side, L) {
  const spots = [[hull, -0.33], [hull, -0.25], [side, 0.27], [side, 0.33]].map(([on, k]) => [on.pos[0] + halfAt(on, k * L)[0], k * L]);
  for (const [x, z] of spots) {
    parts.push(part('launcher', 'chamfer', [0.24, 0.26, 0.62], [x + 0.06, 0.1, z], { mirror: true, material: 'dark' }));
    parts.push(part('eye', 'box', [0.04, 0.12, 0.44], [x + 0.18, 0.1, z], { mirror: true, material: 'glow' }));
  }
  return [1, -1].flatMap((way) => spots.map(([x, z]) => [way * (x + 0.22), 0.1, z]));
}

/** A carrier's reserve hatches, two pairs in its belly either side of its keel, abaft its lower turrets: dark doors framed in accent. Pushed onto `parts`; returns their places. */
function carrierHatches(parts, hull, L, W) {
  const out = [];
  for (const k of [0.1, 0.27]) {
    const z = k * L, [hw, hh] = halfAt(hull, z), x = hw * 0.62;
    parts.push(part('hatchframe', 'chamfer', [W * 0.24, 0.1, 1.5], [x, -hh, z], { mirror: true, material: 'accent' }));
    parts.push(part('hatchdoor', 'chamfer', [W * 0.18, 0.14, 1.26], [x, -hh, z], { mirror: true, material: 'dark' }));
    for (const way of [1, -1]) out.push([way * x, -hh - 0.1, z]);
  }
  return out;
}

/** A beacon: a small glowing light on a mast's tip or a hull's corner. */
const beacon = (d, pos, opts = {}) => part('beacon', 'sphere', [d, d, d], pos, { material: 'glow', ...opts });

/**
 * A carrier's detail, onto `parts` (see carrierDesign), its few draws from `d`: the plating, the island's bridge and
 * mast, the stern's heat sinks and housing, the lights, and each design's own (a bulwark's flight deck markings and
 * ribbed sponsons; a spindle's spine, banded outriggers and braced booms).
 */
function carrierDetail(d, parts, { hull, tower, L, W, H, isle, foot, deckTop, bulwark }) {
  const top = H / 2;
  // The nose's armour collar, standing proud of the hull's flanks, and a running light on the prow's tip.
  parts.push(part('armour', 'chamfer', [W * 0.62, H * 0.5, L * 0.12], [0, -H * 0.12, -L * 0.44], { taper: [0.85, 0.85], material: 'accent' }));
  parts.push(beacon(0.18, [0, -0.2, -L / 2 - 1.0]));
  // A belt of armour plates down each flank, under the windows, dark and accent by turns; the gaps between are its seams.
  for (let i = 0; i < 6; i++) {
    const z = -L * 0.31 + i * L * 0.115;
    parts.push(sidePanel('plate', hull, 1, -H * 0.2, z, H * 0.36, L * 0.1, { mirror: true, material: i % 2 ? 'accent' : 'dark' }));
  }
  // Seams across the top: aft of the island on a bulwark (its deck is marked), from the nose to the stern on a spindle.
  const seams = bulwark ? [L * 0.3, L * 0.36, L * 0.42] : [-L * 0.38, -L * 0.26, -L * 0.14, L * 0.02, L * 0.3, L * 0.38];
  for (const z of seams) {
    const hw = halfAt(hull, z)[0] * 0.92;
    parts.push(strip('seam', [-hw, z], [hw, z], topAt(hull, 0, z) + 0.005, 0.05, { material: 'dark' }));
  }

  // The island: a lit window band round the tower, a bridge with its visor forward on its roof, a step aft carrying the mast.
  const roof = foot + 1.6 - SINK;
  for (const y of [foot + 0.55, foot + 0.85]) for (const k of [-0.6, 0, 0.6]) {
    const z = isle + k;
    parts.push(part('eye', 'box', [0.04, 0.08, 0.3], [halfAt(tower, z)[0] + 0.01, y, z], { mirror: true, material: 'glow' }));
  }
  parts.push(part('tower', 'chamfer', [1.5, 0.5, 1.1], [0, roof + 0.25, isle - 0.35], { taper: [0.85, 1] }));
  parts.push(part('eye', 'box', [1.1, 0.12, 0.04], [0, roof + 0.3, isle - 0.92], { material: 'glow' }));
  parts.push(part('tower', 'chamfer', [0.8, 0.6, 0.9], [0, roof + 0.3, isle + 0.6]));
  const step = roof + 0.6 - SINK, mastTop = step + 1.6;
  parts.push(part('mast', 'cylinder', [0.12, 0.12, 1.6], [0, step + 0.8, isle + 0.6], { rot: UPRIGHT, material: 'dark' }));
  for (const [y, w] of [[step + 0.9, 1.3], [step + 1.3, 0.8]]) {
    parts.push(part('antenna', 'cylinder', [0.05, 0.05, w], [0, y, isle + 0.6], { rot: [0, Math.PI / 2, 0], material: 'dark' }));
    parts.push(beacon(0.1, [w / 2, y, isle + 0.6], { mirror: true }));
  }
  parts.push(beacon(0.16, [0, mastTop, isle + 0.6]));
  parts.push(part('antenna', 'cylinder', [0.05, 0.05, 0.5], [0.3, roof + 0.75, isle - 0.1], { rot: UPRIGHT, mirror: true, material: 'dark' }));
  parts.push(part('antenna', 'cylinder', [0.06, 0.06, 0.4], [0, step + 0.2, isle + 1.0], { rot: UPRIGHT, material: 'dark' }));
  parts.push(part('dish', 'sphere', [0.8, 0.18, 0.8], [0, step + 0.45, isle + 1.0], { rot: [0.5, 0, 0], material: 'accent' }));

  // The stern: radiator fins standing on its top, and a housing round the engines' roots.
  for (const x of [0.12, 0.3]) for (const z of [L * 0.36, L * 0.42]) {
    parts.push(part('radiator', 'chamfer', [0.07, 0.45, 0.8], [x * W, topAt(hull, x * W, z) + 0.22 - SINK, z], { mirror: true, material: 'dark' }));
  }
  parts.push(part('housing', 'chamfer', [W * 0.5, H * 0.6, 0.6], [0, 0, L / 2], { material: 'dark' }));
  parts.push(beacon(0.16, [halfAt(hull, L / 2)[0], top * 0.6, L / 2 - 0.1], { mirror: true }));
  greebles(d, parts, 6, hull, (q) => [q.range(0.4, W * 0.32), q.range(L * 0.24, L * 0.46)], { mirror: true });

  if (bulwark) {
    // The flight deck: chevrons at its front, dark landing panels down its middle, lights along both its edges.
    for (const z of [-L * 0.4, -L * 0.36]) parts.push(strip('stripe', [0, z], [W * 0.28, z + 0.6], deckTop + 0.02, 0.12, { mirror: true, material: 'dark' }));
    for (const z of [-L * 0.2, -L * 0.08]) parts.push(part('plate', 'chamfer', [W * 0.32, 0.04, L * 0.08], [0, deckTop + 0.01, z], { material: 'dark' }));
    for (let i = 0; i < 9; i++) parts.push(part('light', 'box', [0.08, 0.04, 0.14], [W * 0.41 - 0.06, deckTop + 0.01, -L * 0.41 + i * L * 0.07], { mirror: true, material: 'glow' }));
    // Ribs framing each sponson's bay, and a light at each of its ends.
    for (const z of [-2.0, -1.5, 1.5, 2.0]) parts.push(part('rib', 'chamfer', [0.12, H * 0.78, 0.14], [W / 2 + 0.5, 0, z], { mirror: true, material: 'accent' }));
    for (const z of [-2.15, 2.15]) parts.push(beacon(0.14, [W / 2 + 0.5, H * 0.3, z], { mirror: true }));
  } else {
    // A dorsal spine down the hull, seated at its front; bands round the outriggers; struts bracing the booms; lights on their noses.
    const sz = -L * 0.08, sl = L * 0.5;
    parts.push(part('spine', 'chamfer', [W * 0.28, 0.35, sl], [0, topAt(hull, 0, sz - sl / 2) + 0.175 - SINK, sz], { material: 'accent' }));
    const ox = W / 2 + 1.8, oz = L * 0.1, oL = L * 0.55;
    const rig = { size: [1.0, 1.0, oL], pos: [ox, 0, oz], taper: [0.6, 0.6] };
    for (const k of [-0.3, -0.1, 0.1, 0.3]) {
      const z = oz + k * oL, [hw] = halfAt(rig, z);
      parts.push(part('band', 'ring', [hw * 2 + 0.08, hw * 2 + 0.08, 0.14], [ox, 0, z], { mirror: true, material: 'dark' }));
    }
    for (const dz of [-2, 2]) parts.push(strut('strut', [W * 0.3, topAt(hull, W * 0.3, oz + dz) - SINK, oz + dz * 0.6], [ox, 0.45, oz + dz], 0.1, { mirror: true, material: 'dark' }));
    parts.push(beacon(0.16, [ox, 0, oz - oL / 2 - 0.1], { mirror: true }));
  }
}

/**
 * A carrier's (or a ringfort's) turret: a dome on a ring with twin barrels (a twin), or a squat block with four (a
 * quad). Up is +Y. The dome or block and its eye turn on its one gun mount, which yaws all the way round, the barrels
 * elevating from just under level to nearly straight up (TURRET_MOUNT); the ring stays on the hull.
 */
function turretDesign(r) {
  const parts = [part('base', 'ring', [2.2, 2.2, 0.25], [0, 0, 0], { rot: [Math.PI / 2, 0, 0], material: 'dark' })];
  const twin = r.chance(0.5);
  const guns = [];
  const on = { pivot: 0 };
  if (twin) {
    parts.push(part('turret', 'sphere', [1.8, 1.2, 1.8], [0, 0.3, 0], on));
    parts.push(eye(0.3, [0, 0.62, -0.78], on));
    guns.push(cannon(parts, [0.35, 0.4, -0.6], 1.6, 0.11, { rings: 2, ...on }));
  } else {
    parts.push(part('turret', 'chamfer', [1.8, 0.9, 1.6], [0, 0.35, 0.1], { taper: [0.8, 0.8], ...on }));
    parts.push(eye(0.3, [0, 0.62, -0.68], on));
    guns.push(cannon(parts, [0.3, 0.3, -0.6], 1.2, 0.09, { rings: 1, ...on }), cannon(parts, [0.7, 0.3, -0.6], 1.2, 0.09, { rings: 1, ...on }));
  }
  const all = guns.flatMap((g) => pair(...g));
  return { design: twin ? 'twin' : 'quad', parts, engines: [], guns: all, pivots: [{ ...TURRET_MOUNT, at: [0, twin ? 0.4 : 0.3, 0], guns: all.map((_, k) => k) }] };
}

/**
 * A capital ship's gun (a point-defence turret, a terrace battery): a turret with glowing tips, so it is found on its
 * hull from attack range: a light at each muzzle, elevating with its barrel, and one on its crown. They lie inside the
 * turret's reach, so they size nothing.
 */
function capitalGunDesign(r) {
  const built = turretDesign(r), twin = built.design === 'twin', on = { pivot: 0, material: 'glow' };
  const width = twin ? 0.4 : 0.3;
  for (const [x, y, z] of built.guns.filter(([gx]) => gx > 0)) built.parts.push(part('tip', 'cylinder', [width, width, 0.2], [x, y, z + 0.18], { ...on, mirror: true, elevates: true }));
  built.parts.push(part('tip', 'sphere', [0.8, 0.5, 0.8], [0, twin ? 0.86 : 0.78, 0.15], on));
  return built;
}

/**
 * A carrier's hangar bay, facing -Z: a hood over a glowing mouth (a clam), or a wide slot crossed by ribs (a slot). Each
 * has ribs across its frame's top, an apron out under its mouth with a guide rail down each side, and a row of landing
 * lights along the mouth's sill.
 */
function hangarDesign(r) {
  const clam = r.chance(0.5);
  const W = clam ? 3.2 : 3.6, H = clam ? 2.0 : 1.4;
  const frame = part('frame', 'chamfer', [W, H, 1.6], [0, 0, 0.2], { taper: [0.9, 0.85] });
  const parts = [
    frame,
    part('core', 'disc', [W * 0.75, clam ? H * 0.55 : H * 0.35, 0.01], [0, -0.1, -0.61], { rot: [0, Math.PI, 0], material: 'glow' }),
    part('lip', 'chamfer', [W * 0.95, 0.3, 0.5], [0, H / 2 - 0.05, -0.5], { material: 'accent' }),
    eye(0.18, [W * 0.36, H / 2 - 0.25, -0.8], { mirror: true }),
  ];
  if (clam) parts.push(part('lip', 'chamfer', [0.3, H * 0.8, 0.5], [W / 2 - 0.1, 0, -0.5], { mirror: true, material: 'accent' }));
  else {
    parts.push(part('rib', 'chamfer', [0.14, H * 0.5, 0.2], [0, -0.1, -0.62], { material: 'dark' }));
    parts.push(part('rib', 'chamfer', [0.14, H * 0.5, 0.2], [W * 0.25, -0.1, -0.62], { mirror: true, material: 'dark' }));
  }
  for (const z of [0.15, 0.5]) parts.push(part('rib', 'chamfer', [W * 0.92, 0.1, 0.16], [0, topAt(frame, 0, z) + 0.03, z], { material: 'dark' })); // inside its lip's reach
  parts.push(part('apron', 'chamfer', [W * 0.7, 0.1, 0.6], [0, -H / 2 + 0.05, -0.85], { material: 'dark' }));
  parts.push(part('rail', 'chamfer', [0.1, 0.08, 0.6], [W * 0.33, -H / 2 + 0.12, -0.85], { mirror: true, material: 'accent' }));
  parts.push(part('light', 'box', [0.12, 0.05, 0.04], [0, -H / 2 + 0.16, -0.62], { material: 'glow' }));
  for (const x of [0.1, 0.2, 0.3]) parts.push(part('light', 'box', [0.12, 0.05, 0.04], [x * W, -H / 2 + 0.16, -0.62], { mirror: true, material: 'glow' }));
  return { design: clam ? 'clam' : 'slot', parts, engines: [], guns: [] };
}

/**
 * A dreadnought: a long hull whose prow carries a beam emitter (`emitter`, the glowing muzzle's centre), with a
 * keel, a row of lit windows down each flank, a bank of engines, and mounts for its parts: four turrets (two on
 * the top, two on the belly), a heat vent on each flank aft, facing out, and two broadside batteries low on each
 * flank forward of it, facing out and firing within BROADSIDE_CONE of straight out (listed last, so the other parts'
 * looks are drawn as they were before the batteries came). Its `guns` are three missile tubes along its spine, each
 * under a hatch: it fires no bolts, and a salvo leaves one missile from each. A monitor is a slab with a raised
 * spine, a long barrel down the prow, radiator fins and a small tower aft; a trident's prow splits into three prongs, the
 * emitter in the middle one, with a command tower aft. Its plating, superstructure and prow detail are dreadnoughtDetail's,
 * drawn from its own stream (`detail`), so its shape's draws, and its radius, are what they were before the detail came.
 */
const DEG = Math.PI / 180;
// Gun mounts (see sim/pivots.js): how far each turns and how fast (radians a second), and its kick (plan units).
const TURRET_MOUNT = Object.freeze({ yaw: null, pitch: [-5 * DEG, 90 * DEG], rate: [1.5, 1], kick: 0.25 }); // up to straight overhead: no blind spot above it
const BROADSIDE_MOUNT = Object.freeze({ yaw: [-60 * DEG, 60 * DEG], pitch: [-60 * DEG, 60 * DEG], rate: [1, 1], kick: 0.3 }); // its cone, BROADSIDE_CONE
const FORT_CANNON_MOUNT = Object.freeze({ yaw: null, rate: [1.2, 0.8], lit: true }); // its pitch from its droop, its kick from its drum
const HULL_FLAK_MOUNT = Object.freeze({ yaw: null, pitch: [0, 90 * DEG], rate: [3, 2.5] }); // a carrier's, stood out of its hull's corners: a quarter of the sky and more each, all of it between them
const FLAK_MOUNT = Object.freeze({ yaw: null, pitch: [15 * DEG, 90 * DEG], rate: [1.6, 1.2], kick: 0.3 }); // it fires within 70° of straight up, overhead included
const LAUNCHER_MOUNT = Object.freeze({ yaw: null, pitch: [20 * DEG, 60 * DEG], rate: [0.9, 0.6], kick: 0.35 }); // stowed at its rails' tilt
const TOWER_MOUNT = Object.freeze({ yaw: null, pitch: [-30 * DEG, 90 * DEG], rate: [3, 2.5], kick: 0 }); // round in about a second, inside its aim
const PD_MOUNT = Object.freeze({ yaw: null, pitch: [-10 * DEG, 90 * DEG], rate: [5, 4], kick: 0.2 }); // quick: it turns to each shot it brings down
export const GUNBOAT_MOUNT = Object.freeze({ yaw: null, pitch: [-20 * DEG, 90 * DEG], rate: [3, 2.5], kick: 0.2 }); // a deck dome, overhead included: round in about a second
export const BELLY_MOUNT = Object.freeze({ ...GUNBOAT_MOUNT, up: [0, -1, 0], pitch: [0, 90 * DEG] }); // turned over: level with the belly to straight down
export const POD_MOUNT = Object.freeze({ yaw: [0, 0], pitch: [0, 0], rate: [0, 0], kick: 0.15 }); // a frigate's pods: they only kick
const HATCH_MOUNT = Object.freeze({ face: [0, 1, 0], up: [0, 0, 1], yaw: [0, 0], pitch: [0, 0], rate: [0, 0], kick: -0.3 }); // a dreadnought's hatches pop out
const TUBE_MOUNT = Object.freeze({ face: [0, 1, 0], up: [0, 0, 1], yaw: [0, 0], pitch: [0, 0], rate: [0, 0], kick: 0.4 }); // a mortar's: it stands, and only kicks
export const KICKS = Object.freeze({ pivot: 0, elevates: true }); // a part that slides on its ship's one fixed launch mount as it fires
const BROADSIDE_AT = [0.26, 0.482]; // a dreadnought's batteries sit these shares of the way down its hull from the prow (clear of its turrets on every hull)…
const BROADSIDE_LOW = -0.2;      // …this far under its flank's middle, clear of the windows…
const BROADSIDE_CONE = 0.5;      // …and fire at a player within acos(0.5), 60°, of straight out from their flank
const TUBES_AT = [-0.22, -0.17, -0.12]; // its missile tubes (its `guns`) along its spine, these shares of its length from the middle

function dreadnoughtDesign(r) {
  const L = r.range(17, 19);
  const monitor = r.chance(0.5);
  const W = monitor ? r.range(3.4, 3.8) : r.range(3.8, 4.2), H = 1.8;
  const top = H / 2, belly = -top - 0.4;
  const hullZ = monitor ? 0 : L * 0.1, hullL = monitor ? L : L * 0.8;
  const hull = part('hull', 'chamfer', [W, H, hullL], [0, 0, hullZ], { taper: monitor ? [0.6, 0.75] : [0.8, 0.8] });
  const front = hullZ - hullL / 2;
  const parts = [hull, part('keel', 'chamfer', [W * 0.4, 0.5, L * 0.6], [0, -top - 0.15, 0.4], { material: 'dark' })];
  for (let i = 0; i < 8; i++) {
    const z = front + hullL * (0.12 + i * 0.1);
    parts.push(part('eye', 'box', [0.05, 0.1, 0.32], [halfAt(hull, z)[0] + 0.01, top - 0.22, z], { mirror: true, material: 'glow' }));
  }
  let tip, tower, deck = hull; // deck: the part its missile tubes lie along the top of
  if (monitor) {
    deck = part('spine', 'chamfer', [W * 0.35, 0.8, L * 0.7], [0, top + 0.35, L * 0.1], { material: 'accent', taper: [0.5, 0.8] });
    parts.push(deck);
    parts.push(part('barrel', 'chamfer', [0.7, 0.7, 4], [0, 0, front - 2], { material: 'dark' }));
    for (const z of [L * 0.28, L * 0.38]) parts.push(part('fin', 'chamfer', [0.12, 1.6, 2.2], [W * 0.3, top + 0.6, z], { mirror: true, material: 'dark' }));
    greebles(r, parts, 6, hull, (q) => [q.range(W * 0.2, W * 0.4), q.range(-L * 0.4, L * 0.1)], { mirror: true });
    const z = L * 0.36;
    tower = part('tower', 'chamfer', [1.0, 1.0, 1.6], [0, topAt(hull, 0, z) - SINK + 0.5, z], { taper: [0.8, 0.9] });
    parts.push(tower);
    tip = front - 4;
  } else {
    const prong = L * 0.35, z = L * 0.32, foot = topAt(hull, 0, z) - SINK;
    parts.push(part('prong', 'chamfer', [W * 0.3, H * 0.55, prong], [0, 0, front - prong / 2], { taper: [0.6, 0.8] }));
    parts.push(part('prong', 'chamfer', [W * 0.22, H * 0.45, prong * 0.8], [W * 0.38, 0, front - prong * 0.4], { mirror: true, taper: [0.5, 0.7], material: 'accent' }));
    tower = part('tower', 'chamfer', [1.4, 1.8, 2.6], [0, foot + 0.9, z], { taper: [0.8, 0.9] });
    parts.push(tower);
    parts.push(eye(0.3, [0.36, foot + 1.5, z - 1.31], { mirror: true }), eye(0.3, [0, foot + 1.5, z - 1.31]));
    greebles(r, parts, 6, hull, (q) => [q.range(W * 0.15, W * 0.38), q.range(-L * 0.25, L * 0.2)], { mirror: true });
    tip = front - prong;
  }
  parts.push(part('muzzle', 'disc', [0.55, 0.55, 0.01], [0, 0, tip - 0.01], { rot: [0, Math.PI, 0], material: 'glow' }));

  const back = hullZ + hullL / 2;
  const centre = nacelle(parts, [0, 0, back + 0.6], 0.75, 1.6, { material: 'dark' });
  const side = nacelle(parts, [W * 0.3, 0, back + 0.5], 0.55, 1.3, { material: 'dark' });
  const ventZ = back - hullL * 0.22;
  const mounts = [
    { kind: 'turret', pos: [W * 0.3, top, -L * 0.15], normal: [0, 1, 0], size: TURRET_SHARE.dreadnought },
    { kind: 'turret', pos: [-W * 0.3, top, -L * 0.15], normal: [0, 1, 0], size: TURRET_SHARE.dreadnought },
    { kind: 'turret', pos: [W * 0.25, belly, L * 0.05], normal: [0, -1, 0], size: TURRET_SHARE.dreadnought },
    { kind: 'turret', pos: [-W * 0.25, belly, L * 0.05], normal: [0, -1, 0], size: TURRET_SHARE.dreadnought },
    { kind: 'vent', pos: [halfAt(hull, ventZ)[0], 0, ventZ], normal: [1, 0, 0] },
    { kind: 'vent', pos: [-halfAt(hull, ventZ)[0], 0, ventZ], normal: [-1, 0, 0] },
  ];
  const guns = TUBES_AT.map((at) => [0, topAt(deck, 0, L * at) + 0.1, L * at]);
  for (const [x, y, z] of guns) parts.push(part('hatch', 'chamfer', [0.45, 0.14, 0.5], [x, y - 0.05, z], { material: 'dark', ...KICKS }));
  const pivots = [{ ...HATCH_MOUNT, at: guns[1], guns: guns.map((_, k) => k) }]; // its tubes launch straight up, the hatches popping out
  for (const at of BROADSIDE_AT) {
    const z = front + hullL * at, x = halfAt(hull, z)[0];
    for (const side of [1, -1]) mounts.push({ kind: 'broadside', pos: [side * x, BROADSIDE_LOW, z], normal: [side, 0, 0], cone: BROADSIDE_CONE });
  }
  dreadnoughtDetail(r.fork('detail'), parts, { hull, deck, tower, L, W, H, front, back, tip, ventZ, monitor });
  return { design: monitor ? 'monitor' : 'trident', parts, engines: [centre, ...pair(...side)], guns, boxes: hitBoxes(parts), mounts, emitter: [0, 0, tip], pivots };
}

/**
 * A dreadnought's detail, onto `parts` (see dreadnoughtDesign), its few draws from `d`: a second row of windows, an
 * armour belt down each flank under the batteries, seams and access panels across its top (clear of its missile
 * hatches), its superstructure (a bridge on its tower with a lit visor and window bands, a mast with crossbars and
 * beacons, whips and a dish), radiators and an engine housing aft, and its prow: a monitor's spinal gun banded with
 * accelerator rings between shroud plates, under a breech block; a trident's prongs ribbed and plated, glowing conduits
 * running down between them.
 */
function dreadnoughtDetail(d, parts, { hull, deck, tower, L, W, H, front, back, tip, ventZ, monitor }) {
  const top = H / 2;
  for (let i = 0; i < 10; i++) {
    const z = front + (back - front) * (0.1 + i * 0.085);
    if (Math.abs(z - ventZ) < 1.1) continue; // the vent's frame stands there
    parts.push(part('eye', 'box', [0.05, 0.07, 0.2], [halfAt(hull, z)[0] + 0.01, top - 0.45, z], { mirror: true, material: 'glow' }));
  }
  for (let i = 0; i < 7; i++) {
    const z = front + (back - front) * (0.08 + i * 0.125);
    parts.push(sidePanel('plate', hull, 1, -H * 0.32, z, H * 0.3, (back - front) * 0.11, { mirror: true, material: i % 2 ? 'accent' : 'dark' }));
  }
  for (const k of [0.06, 0.5, 0.62, 0.9]) {
    const z = front + (back - front) * k, hw = halfAt(hull, z)[0] * 0.9;
    parts.push(strip('seam', [-hw, z], [hw, z], topAt(hull, 0, z) + 0.005, 0.05, { material: 'dark' }));
  }
  for (const k of [0.12, 0.2, 0.28]) parts.push(topPanel('access', hull, W * 0.36, front + (back - front) * k, 0.4, 0.4, { mirror: true, material: 'dark' }));

  // The superstructure: a bridge on its tower, a lit visor and window bands, a mast with crossbars and beacons, whips and a dish.
  const [, , tz] = tower.pos, roof = tower.pos[1] + tower.size[1] / 2 - SINK, tl = tower.size[2];
  for (const y of [tower.pos[1] - tower.size[1] * 0.15, tower.pos[1] + tower.size[1] * 0.15]) for (const k of [-0.25, 0, 0.25]) {
    const z = tz + k * tl;
    parts.push(part('eye', 'box', [0.04, 0.08, 0.26], [halfAt(tower, z)[0] + 0.01, y, z], { mirror: true, material: 'glow' }));
  }
  const bw = tower.size[0] * 1.15, bl = tl * 0.5;
  parts.push(part('tower', 'chamfer', [bw, 0.45, bl], [0, roof + 0.22, tz - tl * 0.15], { taper: [0.85, 1] }));
  parts.push(part('eye', 'box', [bw * 0.75, 0.1, 0.04], [0, roof + 0.27, tz - tl * 0.15 - bl / 2 - 0.01], { material: 'glow' }));
  const mastAt = tz + tl * 0.25, foot = roof, mast = 1.5;
  parts.push(part('mast', 'cylinder', [0.11, 0.11, mast], [0, foot + mast / 2, mastAt], { rot: UPRIGHT, material: 'dark' }));
  for (const [y, w] of [[foot + mast * 0.6, 1.2], [foot + mast * 0.85, 0.7]]) {
    parts.push(part('antenna', 'cylinder', [0.05, 0.05, w], [0, y, mastAt], { rot: [0, Math.PI / 2, 0], material: 'dark' }));
    parts.push(beacon(0.1, [w / 2, y, mastAt], { mirror: true }));
  }
  parts.push(beacon(0.15, [0, foot + mast, mastAt]));
  parts.push(part('antenna', 'cylinder', [0.05, 0.05, 0.55], [bw * 0.4, roof + 0.7, tz - tl * 0.15], { rot: UPRIGHT, mirror: true, material: 'dark' }));
  parts.push(part('dish', 'sphere', [0.7, 0.16, 0.7], [0, roof + 0.55, tz + tl * 0.1], { rot: [-0.45, 0, 0], material: 'accent' }));

  // Aft: radiators standing on the hull, a housing round the engines' roots, and its corner lights.
  for (const x of [0.2, 0.36]) for (const k of [0.84, 0.9]) {
    const z = front + (back - front) * k;
    parts.push(part('radiator', 'chamfer', [0.07, 0.5, 0.7], [x * W, topAt(hull, x * W, z) + 0.25 - SINK, z], { mirror: true, material: 'dark' }));
  }
  parts.push(part('housing', 'chamfer', [W * 0.5, H * 0.55, 0.6], [0, 0, back], { material: 'dark' }));
  parts.push(beacon(0.15, [halfAt(hull, back)[0], top * 0.6, back - 0.1], { mirror: true }));
  greebles(d, parts, 6, hull, (q) => [q.range(W * 0.12, W * 0.4), q.range(L * 0.15, L * 0.3)], { mirror: true });

  if (monitor) {
    // The spinal gun: accelerator rings down its barrel between shroud plates, a breech block where it meets the hull.
    for (let k = 0; k < 5; k++) parts.push(part('band', 'ring', [0.98, 0.98, 0.16], [0, 0, front - 0.45 - k * 0.72], { material: 'accent' }));
    parts.push(part('band', 'ring', [1.0, 1.0, 0.22], [0, 0, tip + 0.5], { material: 'glow' }));
    parts.push(part('plate', 'chamfer', [0.06, 0.45, 3.2], [0.37, 0, front - 2], { mirror: true, material: 'dark' }));
    parts.push(part('armour', 'chamfer', [1.4, 1.1, 0.9], [0, 0, front + 0.45], { material: 'dark' })); // flush with the prow
    for (const k of [0.4, 0.55, 0.7]) parts.push(topPanel('plate', deck, 0, deck.pos[2] + deck.size[2] * (k - 0.5), deck.size[0] * 0.6, deck.size[2] * 0.12, { material: 'dark' }));
  } else {
    // The prongs: ribs round each, armour along the middle one, and a glowing conduit down each gap to the emitter.
    const [mid, outer] = parts.filter((p) => p.kind === 'prong');
    for (const p of [mid, outer]) for (const k of [-0.3, 0, 0.3]) {
      const z = p.pos[2] + k * p.size[2], [hw, hh] = halfAt(p, z);
      parts.push(part('rib', 'chamfer', [hw * 2 + 0.08, hh * 2 + 0.08, 0.14], [p.pos[0], 0, z], { mirror: p.mirror, material: 'dark' }));
    }
    for (const k of [-0.2, 0.15]) parts.push(topPanel('plate', mid, 0, mid.pos[2] + k * mid.size[2], halfAt(mid, mid.pos[2] + k * mid.size[2])[0] * 1.5, mid.size[2] * 0.2, { material: 'accent' }));
    const gap = (mid.size[0] / 2 + outer.pos[0] - outer.size[0] / 2) / 2; // midway between the middle prong and an outer one
    parts.push(part('conduit', 'box', [0.08, 0.08, outer.size[2] * 0.9], [gap, 0, outer.pos[2]], { mirror: true, material: 'glow' }));
  }
}

/**
 * A dreadnought's broadside battery, facing -Z out of the hull, its back (+Z) on a mounting plate against the hull: a
 * casemate (a wedge-fronted block with three barrels abreast, plated across its top) or a sponson (a drum in a collar
 * with two long barrels, one over the other, behind a mantlet ring). The block or drum, its plating or mantlet, its eye
 * and its barrels turn on its one gun mount, across its cone (BROADSIDE_MOUNT), the barrels elevating; the plate or
 * collar, and the bolts round it, stay on the hull.
 */
function broadsideDesign(r) {
  const casemate = r.chance(0.5);
  const parts = [];
  const guns = [];
  const on = { pivot: 0 };
  if (casemate) {
    parts.push(part('base', 'chamfer', [2.4, 2.0, 0.3], [0, 0, 0.75], { material: 'dark' }));
    const block = part('turret', 'chamfer', [2.2, 1.4, 1.2], [0, 0, 0], { taper: [0.75, 0.7], ...on });
    parts.push(block);
    parts.push(eye(0.3, [0, 0.3, -0.62], on));
    for (const x of [-0.55, 0, 0.55]) guns.push(cannon(parts, [x, -0.15, -1.3], 1.4, 0.1, { mirror: false, rings: 1, ...on }));
    parts.push(topPanel('plate', block, 0, 0.2, 1.5, 0.6, { material: 'accent', ...on }));
    parts.push(sidePanel('plate', block, 1, 0, 0.1, 0.9, 0.8, { mirror: true, material: 'accent', ...on }));
  } else {
    parts.push(part('collar', 'ring', [2.0, 2.0, 0.3], [0, 0, 0.7], { material: 'accent' }));
    parts.push(part('turret', 'sphere', [1.8, 1.8, 1.3], [0, 0, 0.1], on));
    parts.push(eye(0.3, [0, 0.55, -0.43], on));
    for (const y of [0.2, -0.2]) guns.push(cannon(parts, [0, y, -1.45], 1.9, 0.1, { mirror: false, rings: 2, ...on }));
    parts.push(part('mantlet', 'ring', [1.1, 1.1, 0.2], [0, 0, -0.42], { material: 'dark', ...on }));
    parts.push(part('base', 'chamfer', [2.2, 2.2, 0.2], [0, 0, 0.88], { material: 'dark' }));
  }
  for (const [x, y] of [[0.85, 0.75], [0.85, -0.75]]) parts.push(part('bolt', 'cylinder', [0.18, 0.18, 0.12], [x, y, 0.62], { mirror: true, material: 'dark' }));
  const pivots = [{ ...BROADSIDE_MOUNT, at: [0, 0, casemate ? 0 : 0.1], guns: guns.map((_, k) => k) }];
  return { design: casemate ? 'casemate' : 'sponson', parts, engines: [], guns, pivots };
}

/**
 * A dreadnought's heat vent, facing -Z: a frame round a glowing radiator crossed by slats, across (a grille) or upright
 * (a louvre), heat fins standing along the frame's top and bottom, and a bolt at each corner of its face.
 */
function ventDesign(r) {
  const grille = r.chance(0.5);
  const W = 2.6, H = 1.8;
  const parts = [
    part('frame', 'chamfer', [W, H, 1.0], [0, 0, 0.2], { taper: [0.9, 0.9] }),
    part('core', 'disc', [W * 0.8, H * 0.7, 0.01], [0, 0, -0.31], { rot: [0, Math.PI, 0], material: 'glow' }),
  ];
  if (grille) for (let i = -1; i <= 1; i++) parts.push(part('rib', 'chamfer', [W * 0.85, 0.12, 0.16], [0, i * H * 0.22, -0.34], { material: 'dark' }));
  else {
    parts.push(part('rib', 'chamfer', [0.12, H * 0.75, 0.16], [0, 0, -0.34], { material: 'dark' }));
    parts.push(part('rib', 'chamfer', [0.12, H * 0.75, 0.16], [W * 0.26, 0, -0.34], { mirror: true, material: 'dark' }));
  }
  for (const y of [1, -1]) for (const x of [0.25, 0.6]) parts.push(part('heatfin', 'chamfer', [0.06, 0.3, 0.6], [x, y * (H / 2 + 0.1), 0.25], { mirror: true, material: 'dark' }));
  for (const y of [1, -1]) parts.push(part('bolt', 'cylinder', [0.14, 0.14, 0.08], [W * 0.43, y * H * 0.41, -0.29], { mirror: true, material: 'accent' }));
  return { design: grille ? 'grille' : 'louvre', parts, engines: [], guns: [] };
}

// ---------- the creatures: soft round bodies with glowing spots, no guns or engines ----------

/** A glowing spot (a photophore, or a maw's light). */
const spot = (d, pos, opts = {}) => part('core', 'sphere', [d, d, d], pos, { material: 'glow', ...opts });

/**
 * A leech: a lamprey (tapering segments behind a glowing ring mouth, barbs swept back, a row of lights down its
 * back) or a tick (a round body on three pairs of legs, a small head with mandibles and a glowing eye).
 */
function leechDesign(r) {
  const parts = [];
  const lamprey = r.chance(0.5);
  if (lamprey) {
    const segs = [[0.9, 0.8, 1.0, -0.6], [0.8, 0.7, 0.9, 0.1], [0.65, 0.56, 0.8, 0.7], [0.45, 0.4, 0.7, 1.2]];
    for (const [w, h, d, z] of segs) parts.push(part('hull', 'sphere', [w, h, d], [0, 0, z]));
    parts.push(part('mouth', 'ring', [0.72, 0.72, 0.12], [0, 0, -1.04], { material: 'accent' }));
    parts.push(spot(0.34, [0, 0, -0.98]));
    parts.push(part('barb', 'cone', [0.12, 0.12, 0.5], [0.36, 0, 0.2], { rot: [0, Math.PI, 0], mirror: true, material: 'accent' }));
    for (const [, h, , z] of segs.slice(0, 3)) parts.push(spot(0.1, [0.14, h / 2 - 0.06, z], { mirror: true }));
  } else {
    parts.push(part('hull', 'sphere', [1.3, 0.9, 1.4], [0, 0, 0.2]));
    parts.push(part('head', 'sphere', [0.6, 0.5, 0.6], [0, 0, -0.65], { material: 'accent' }));
    parts.push(spot(0.2, [0, 0.08, -0.92]));
    parts.push(part('mandible', 'cone', [0.1, 0.1, 0.4], [0.16, -0.08, -1.0], { mirror: true, material: 'dark' }));
    for (const z of [-0.2, 0.2, 0.6]) parts.push(part('leg', 'cylinder', [0.1, 0.1, 0.8], [0.7, -0.25, z], { rot: [0, Math.PI / 2 - 0.3, 0.4], mirror: true, material: 'dark' }));
    parts.push(spot(0.12, [0.3, 0.38, 0.3], { mirror: true }));
  }
  return { design: lamprey ? 'lamprey' : 'tick', parts, engines: [], guns: [] };
}

/** How many lumps the Bloom's growth on a wreck has (see growthDesign). */
export const GROWTH_LUMPS = Object.freeze([4, 6]);

/**
 * The Bloom's growth on a wreck it has claimed (the creature expansion, §1: the world's husk, planned at the wreck's
 * size): a knot of flesh lumps round a core, each lump crossed by a glowing vein. Nothing of a hull: the wreck is its
 * chunks or its hulk.
 */
function growthDesign(rng) {
  const parts = [part('core', 'sphere', [1.1, 0.8, 1.2], [0, 0, 0], { material: 'flesh' })];
  for (let n = rng.int(...GROWTH_LUMPS); n > 0; n--) {
    const a = rng.range(0, Math.PI * 2), y = rng.range(-0.5, 0.5), r = rng.range(0.25, 0.45), out = 1 - r, flat = Math.sqrt(1 - y * y);
    const at = [Math.cos(a) * out * flat, y * out, Math.sin(a) * out * flat];
    parts.push(part('flesh', 'sphere', [r * 2, r * 1.4, r * 2.2], at, { material: 'flesh' }));
    parts.push(part('vein', 'box', [r * 0.14, r * 0.12, r * 2.4], [at[0], at[1] + r * 0.6, at[2]], { rot: [0, rng.range(-1.2, 1.2), 0], material: 'vein' }));
  }
  return { design: 'growth', parts, engines: [], guns: [] };
}

/**
 * A rider (the creature expansion, §2): a flat, sprawled body that grips a hull, under a hooded head with one
 * glowing eye; two pairs of hooked claws reach forward and down to hold on (mirrored), the Bloom's veins run down its
 * back, a short tail trails behind. One design: what it does is in its claws.
 */
function riderDesign() {
  const parts = [
    part('hull', 'sphere', [1.5, 0.55, 1.9], [0, 0, 0.15]),
    part('head', 'sphere', [0.75, 0.5, 0.7], [0, 0.12, -0.85], { material: 'accent' }),
    spot(0.24, [0, 0.24, -1.15]),
    part('claw', 'cone', [0.12, 0.12, 0.85], [0.55, -0.2, -0.75], { rot: [0.5, 0.35, 0], mirror: true, material: 'dark' }),
    part('claw', 'cone', [0.1, 0.1, 0.75], [0.7, -0.24, 0.35], { rot: [0.6, 1.1, 0], mirror: true, material: 'dark' }),
    part('tail', 'cone', [0.28, 0.2, 0.9], [0, 0, 1.4], { rot: [0, Math.PI, 0], material: 'accent' }),
  ];
  for (const x of [0.22, 0.48]) parts.push(part('vein', 'box', [0.05, 0.03, 1.3], [x, 0.26, 0.15], { mirror: true, material: 'vein' }));
  return { design: 'rider', parts, engines: [], guns: [] };
}

/**
 * A spore jelly: a bell (a domed bell facing forward round a glowing core, a rim, tentacles trailing behind) or a
 * lantern (a taller bell ringed with glowing nodes, longer tentacles and a frilled arm).
 */
function jellyDesign(r) {
  const parts = [];
  const bell = r.chance(0.5);
  const len = bell ? 2.2 : 2.8;
  const tentacle = (x, y, opts = {}) => part('tentacle', 'cylinder', [0.1, 0.1, len], [x, y, 0.1 + len / 2], { rot: [0, Math.PI, 0], taper: [0.35, 0.35], material: 'accent', ...opts });
  if (bell) {
    parts.push(part('hull', 'sphere', [2.4, 2.4, 1.6], [0, 0, -0.4]));
    parts.push(spot(1.0, [0, 0, -0.25]));
    parts.push(part('rim', 'ring', [2.42, 2.42, 0.18], [0, 0, -0.35], { material: 'accent' }));
    parts.push(tentacle(0.7, 0, { mirror: true }), tentacle(0.45, 0.55, { mirror: true }), tentacle(0.45, -0.55, { mirror: true }), tentacle(0, 0.75), tentacle(0, -0.75));
  } else {
    parts.push(part('hull', 'sphere', [2.0, 2.0, 2.4], [0, 0, -0.6]));
    parts.push(spot(0.8, [0, 0, -0.5]));
    for (const [x, y] of [[0.85, 0], [0.6, 0.6], [0.6, -0.6]]) parts.push(spot(0.26, [x, y, -0.3], { mirror: true }));
    parts.push(spot(0.26, [0, 0.85, -0.3]), spot(0.26, [0, -0.85, -0.3]));
    parts.push(tentacle(0.5, 0.3, { mirror: true }), tentacle(0.5, -0.3, { mirror: true }));
    parts.push(part('arm', 'cone', [0.35, 0.35, 1.4], [0, 0, 1.1], { rot: [0, Math.PI, 0] }));
  }
  return { design: bell ? 'bell' : 'lantern', parts, engines: [], guns: [] };
}

/** A spore: a pod (a round body bristling with spikes round a glowing core) or a burr (a banded seed with a lit tip). */
function sporeDesign(r) {
  const parts = [];
  const pod = r.chance(0.5);
  if (pod) {
    parts.push(part('hull', 'sphere', [1, 1, 1], [0, 0, 0]));
    parts.push(spot(0.5, [0, 0, -0.3]));
    parts.push(part('spike', 'cone', [0.16, 0.16, 0.5], [0.55, 0, 0], { rot: [0, Math.PI / 2, 0], mirror: true, material: 'accent' }));
    parts.push(part('spike', 'cone', [0.16, 0.16, 0.5], [0, 0.55, 0], { rot: [Math.PI / 2, 0, 0], material: 'accent' }));
    parts.push(part('spike', 'cone', [0.16, 0.16, 0.5], [0, -0.55, 0], { rot: [-Math.PI / 2, 0, 0], material: 'accent' }));
  } else {
    parts.push(part('hull', 'sphere', [0.8, 0.8, 1.2], [0, 0, 0]));
    parts.push(part('band', 'ring', [0.84, 0.84, 0.14], [0, 0, 0.1], { material: 'accent' }));
    parts.push(spot(0.36, [0, 0, -0.5]));
    parts.push(part('tail', 'cone', [0.3, 0.3, 0.6], [0, 0, 0.75], { rot: [0, Math.PI, 0], material: 'accent' }));
  }
  return { design: pod ? 'pod' : 'burr', parts, engines: [], guns: [] };
}

/**
 * A mimic rock: a boulder (rock shards packed round a glowing core, an eye in the gap at the front) or a split
 * rock (two halves closed on a glowing seam, two eyes). Its shards are `rock` material, drawn as the field's rocks.
 */
function mimicDesign(r) {
  const parts = [];
  const shard = (size, pos, opts = {}) => part('shard', 'rock', size, pos, { material: 'rock', seed: r.int(0, 0x7fffffff), ...opts });
  const boulder = r.chance(0.5);
  if (boulder) {
    parts.push(spot(1.4, [0, 0, 0]));
    parts.push(shard([1.5, 1.4, 1.5], [0.55, 0.2, -0.2], { mirror: true }));
    parts.push(shard([1.6, 1.3, 1.4], [0, -0.5, 0.3]), shard([1.3, 1.2, 1.3], [0, 0.55, 0.45]));
    parts.push(spot(0.36, [0, -0.05, -0.85]));
  } else {
    parts.push(part('core', 'sphere', [0.8, 1.6, 1.8], [0, 0, 0], { material: 'glow' }));
    parts.push(shard([1.4, 2.0, 2.2], [0.62, 0, 0], { mirror: true }));
    parts.push(spot(0.24, [0.12, 0.15, -0.78], { mirror: true }));
  }
  return { design: boulder ? 'boulder' : 'split', parts, engines: [], guns: [] };
}

const DOWNRIGHT = [-Math.PI / 2, 0, 0]; // a cone turned to point down (UPRIGHT points it up)

/** The turn that points a cone (its tip along -Z) along `d`. */
const pointing = ([x, y, z]) => [Math.atan2(y, -z), -Math.asin(x / Math.hypot(x, y, z)), 0];

/** How high an ellipsoid hull's top stands at `x`, `z` (its half-sizes `a`, `b`, `c`). */
const skin = ([a, b, c], x, z) => b * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (z / c) ** 2));

/**
 * A leviathan's maw, onto `parts`: fangs down from its upper jaw and up from its lower, two pairs at each of two
 * places along each jaw, and a dark scale down each jaw's flank, laid along its taper.
 */
function maw(parts, upper, lower) {
  for (const [jaw, down] of [[upper, true], [lower, false]]) {
    const [w, h, l] = jaw.size, [, y, z] = jaw.pos, base = z + l / 2;
    for (const k of [0.38, 0.58]) { // clear of its skull
      const at = base - k * l, hw = (w / 2) * (1 - k), hh = (h / 2) * (1 - k);
      for (const x of [hw * 0.75, hw * 0.35]) {
        parts.push(part('tooth', 'cone', [0.08, 0.08, 0.22], [x, down ? y - hh * 0.8 - 0.06 : y + hh * 0.8 + 0.06, at], { rot: down ? DOWNRIGHT : UPRIGHT, mirror: true }));
      }
    }
    parts.push(part('jawplate', 'sphere', [0.06, h * 0.45, l * 0.55], [w * 0.35 + 0.02, y, base - l * 0.3], { rot: [0, Math.atan2(w / 2, l), 0], mirror: true, material: 'dark' }));
  }
}

/**
 * A leviathan's head: a serpent (a long skull with a crest and a ridge, scutes along its brow, swept-back horns, fins
 * swept back from its neck over glowing gill slits, two eyes under heavy brows) or an eel (a rounder head with a frill
 * at its neck fanned with spines, a dorsal spine and ridge, scutes, barbels trailing from its jaws, four eyes and a
 * lit line down each flank). Both have toothed, plated jaws parted on a glowing maw that runs deep. Its body is
 * `body` (12 segments, each a share of the head's radius, tapering to half as wide at the tail) and `nodes` (the
 * segments a glowing node rides), which the world lays out behind it.
 */
function leviathanDesign(r) {
  const parts = [];
  const serpent = r.chance(0.5);
  const back = [0, Math.PI, 0];
  if (serpent) {
    const hull = part('hull', 'sphere', [1.8, 1.5, 2.6], [0, 0, 0]), head = hull.size.map((v) => v / 2);
    parts.push(hull);
    const upper = part('jaw', 'cone', [1.1, 0.45, 1.4], [0, 0.25, -1.6], { material: 'accent' });
    const lower = part('jaw', 'cone', [1.0, 0.4, 1.3], [0, -0.35, -1.5], { material: 'accent' });
    parts.push(upper, lower);
    parts.push(spot(0.6, [0, -0.05, -1.25]));
    parts.push(spot(0.3, [0.55, 0.45, -0.7], { mirror: true }));
    parts.push(part('horn', 'cone', [0.25, 0.25, 1.2], [0.5, 0.55, 0.9], { rot: back, mirror: true, material: 'accent' }));
    for (const z of [-0.3, 0.3]) parts.push(part('crest', 'cone', [0.3, 0.3, 0.7], [0, 0.85, z], { rot: UPRIGHT, material: 'accent' }));

    maw(parts, upper, lower);
    parts.push(spot(0.35, [0, -0.05, -1.65])); // the maw's glow, deep between its jaws
    parts.push(part('nostril', 'sphere', [0.08, 0.05, 0.1], [0.08, 0.3, -1.95], { mirror: true, material: 'dark' }));
    parts.push(spot(0.1, [0.22, -0.53, -1.0], { mirror: true })); // lights under its chin
    parts.push(part('brow', 'sphere', [0.42, 0.12, 0.5], [0.52, 0.52, -0.74], { rot: [0, 0, -0.35], mirror: true, material: 'dark' }));
    for (const z of [-0.75, 0.8, 1.1]) parts.push(part('ridge', 'cone', [0.14, 0.14, 0.4], [0, skin(head, 0, z) + 0.12, z], { rot: UPRIGHT, material: 'accent' }));
    for (const z of [-0.35, 0.15, 0.65]) parts.push(part('scute', 'sphere', [0.42, 0.1, 0.4], [0.45, skin(head, 0.45, z) - 0.02, z], { rot: [0, 0, -0.5], mirror: true, material: 'accent' }));
    parts.push(part('frill', 'cone', [0.05, 0.5, 0.9], [0.62, 0.15, 0.95], { rot: back, mirror: true, material: 'accent' }));
    parts.push(part('frill', 'cone', [0.05, 0.32, 0.6], [0.55, -0.3, 0.9], { rot: back, mirror: true, material: 'accent' }));
    for (const z of [0.2, 0.42, 0.64]) parts.push(part('gill', 'sphere', [0.05, 0.3, 0.06], [head[0] * Math.sqrt(1 - (z / head[2]) ** 2) - 0.03, -0.1, z], { mirror: true, material: 'glow' }));
  } else {
    const hull = part('hull', 'sphere', [1.6, 1.6, 2.2], [0, 0, 0]), head = hull.size.map((v) => v / 2);
    parts.push(hull);
    const upper = part('jaw', 'cone', [1.0, 0.4, 1.2], [0, 0.2, -1.4], { material: 'accent' });
    const lower = part('jaw', 'cone', [0.9, 0.35, 1.1], [0, -0.3, -1.3], { material: 'accent' });
    parts.push(upper, lower);
    parts.push(spot(0.5, [0, -0.05, -1.05]));
    parts.push(spot(0.22, [0.5, 0.4, -0.6], { mirror: true }), spot(0.22, [0.62, 0.2, -0.3], { mirror: true }));
    parts.push(part('frill', 'ring', [1.7, 1.7, 0.25], [0, 0, 0.4], { material: 'accent' }));
    parts.push(part('spine', 'cone', [0.3, 0.3, 1.0], [0, 0.95, 0.2], { rot: UPRIGHT, material: 'accent' }));

    maw(parts, upper, lower);
    parts.push(spot(0.3, [0, -0.06, -1.4])); // the maw's glow, deep between its jaws
    parts.push(part('brow', 'sphere', [0.34, 0.1, 0.4], [0.47, 0.56, -0.62], { rot: [0, 0, -0.4], mirror: true, material: 'dark' }));
    for (const z of [0.7, 0.95]) parts.push(part('ridge', 'cone', [0.16, 0.16, 0.4], [0, skin(head, 0, z) + 0.14, z], { rot: UPRIGHT, material: 'accent' }));
    for (const z of [-0.4, -0.1, 0.15]) parts.push(part('scute', 'sphere', [0.38, 0.1, 0.3], [0.4, skin(head, 0.4, z) - 0.02, z], { rot: [0, 0, -0.5], mirror: true, material: 'accent' }));
    // Spines fanned out and back round its frill: one up, one down, and five down each side.
    for (const deg of [90, -90, 0, 35, 70, -35, -70]) {
      const a = (deg * Math.PI) / 180, dir = [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.6];
      const pos = [Math.cos(a) * 0.85 + dir[0] * 0.35, Math.sin(a) * 0.85 + dir[1] * 0.35, 0.4 + dir[2] * 0.35];
      parts.push(part('frillspine', 'cone', [0.12, 0.12, 0.7], pos, { rot: pointing(dir), mirror: Math.abs(deg) !== 90, material: 'accent' }));
    }
    parts.push(part('barbel', 'cone', [0.05, 0.05, 0.7], [0.42, -0.42, -0.75], { rot: pointing([0.35, -0.45, 0.82]), mirror: true, material: 'accent' }));
    parts.push(part('barbel', 'cone', [0.05, 0.05, 0.55], [0.5, 0.05, -0.85], { rot: pointing([0.6, -0.2, 0.77]), mirror: true, material: 'accent' }));
    for (const z of [-0.05, 0.15]) parts.push(spot(0.09, [0.77, -0.15, z], { mirror: true })); // its lit flank line
  }
  const body = Array.from({ length: 12 }, (_, i) => ({ size: 0.6 - (0.3 * i) / 11 }));
  return { design: serpent ? 'serpent' : 'eel', parts, engines: [], guns: [], body, nodes: [2, 5, 8, 11] };
}

/**
 * One of a leviathan's body segments, its length along Z: ridged (fins out to each side, a row of lights along each
 * flank, scutes in three rows down each flank) or banded (a ring of armour round it, studded and lit down its sides,
 * lights along its belly). Both are lit along the belly, and their detail sits inside their skin's old reach, so a
 * segment fills its radius as it did. Its back is clear for a node.
 */
function coilDesign(r) {
  const hull = part('hull', 'sphere', [2, 1.8, 2], [0, 0, 0]), [a, b, c] = hull.size.map((v) => v / 2);
  const parts = [hull];
  const ridged = r.chance(0.5);
  if (ridged) {
    parts.push(part('fin', 'cone', [0.25, 0.25, 0.4], [0.95, 0, 0.2], { rot: [0, Math.PI / 2, 0], mirror: true, material: 'accent' }));
    parts.push(spot(0.16, [0.85, -0.35, -0.3], { mirror: true }), spot(0.16, [0.85, -0.35, 0.3], { mirror: true }));
    // Scutes: overlapping plates in three rows down each flank (none on its back), laid on its skin.
    for (const deg of [65, 90, 115]) for (const z of [-0.45, 0.45]) {
      const t = deg * DEG, w = Math.sqrt(1 - (z / c) ** 2), n = Math.atan2(Math.cos(t) / b, Math.sin(t) / a);
      const pos = [Math.sin(t) * a * w - Math.cos(n) * 0.02, Math.cos(t) * b * w - Math.sin(n) * 0.02, z];
      parts.push(part('scute', 'sphere', [0.1, 0.34, 0.32], pos, { rot: [0, 0, n], mirror: true, material: 'accent' }));
    }
  } else {
    const band = part('band', 'ring', [2.05, 1.85, 0.3], [0, 0, 0], { material: 'accent' }), [bx, by] = band.size.map((v) => v / 2 * 0.98);
    parts.push(band, spot(0.2, [0, -0.85, -0.4]), spot(0.2, [0, -0.85, 0.4]));
    const onBand = (deg) => [Math.sin(deg * DEG) * bx * 0.9, Math.cos(deg * DEG) * by * 0.9, 0];
    for (const deg of [65, 115]) parts.push(part('stud', 'sphere', [0.1, 0.1, 0.1], onBand(deg), { mirror: true, material: 'dark' }));
    for (const deg of [140, 165]) parts.push(spot(0.1, onBand(deg), { mirror: true }));
    parts.push(spot(0.1, onBand(180)));
  }
  for (const z of [-0.3, 0.3]) parts.push(spot(0.12, [0.3, -b * Math.sqrt(1 - (0.3 / a) ** 2 - (z / c) ** 2) + 0.02, z], { mirror: true })); // its belly's lights
  return { design: ridged ? 'ridged' : 'banded', parts, engines: [], guns: [] };
}

/**
 * A leviathan's weak spot: a glowing bulb in a ring of flesh, petals of flesh round it and glowing veins up it, on a
 * root; or a cluster of lights (five, and four small between them) on stalks, on a mound.
 */
export function nodeDesign(r) {
  const bulb = r.chance(0.5);
  const parts = bulb
    ? [spot(1.0, [0, 0, 0]), part('lip', 'ring', [1.15, 1.15, 0.2], [0, -0.3, 0], { rot: [Math.PI / 2, 0, 0], material: 'accent' })]
    : [spot(0.8, [0, 0, 0]), spot(0.45, [0.45, -0.1, 0], { mirror: true }), spot(0.45, [0, -0.1, 0.45]), spot(0.45, [0, -0.1, -0.45])];
  if (bulb) {
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3, v = a + Math.PI / 6;
      parts.push(part('petal', 'sphere', [0.34, 0.08, 0.22], [0.5 * Math.cos(a), -0.22, 0.5 * Math.sin(a)], { rot: [0, -a, 0.35], material: 'accent' }));
      parts.push(part('vein', 'cylinder', [0.04, 0.04, 0.3], [0.49 * Math.cos(v), -0.12, 0.49 * Math.sin(v)], { rot: UPRIGHT, material: 'glow' }));
    }
    parts.push(part('root', 'sphere', [0.9, 0.28, 0.9], [0, -0.4, 0], { material: 'accent' }));
  } else {
    parts.push(spot(0.2, [0.26, -0.18, 0.26], { mirror: true }), spot(0.2, [0.26, -0.18, -0.26], { mirror: true })); // against its middle light
    for (const [x, z, mirror] of [[0.45, 0, true], [0, 0.45, false], [0, -0.45, false]]) parts.push(part('stalk', 'cylinder', [0.06, 0.06, 0.25], [x, -0.3, z], { rot: UPRIGHT, mirror, material: 'dark' }));
    parts.push(part('root', 'sphere', [0.75, 0.24, 0.75], [0, -0.3, 0], { material: 'accent' }));
  }
  return { design: bulb ? 'bulb' : 'cluster', parts, engines: [], guns: [] };
}

/** A Hive-ark sac's root, laid bare, standing out toward -Z: a knotted stalk in the torn socket, its tip glowing. */
export function rootDesign(r) {
  const parts = [
    part('lip', 'ring', [2.8, 2.8, 0.5], [0, 0, 0.8], { material: 'dark' }),
    part('stalk', 'cylinder', [0.9, 0.9, 2.2], [0, 0, -0.1], { taper: [0.6, 0.6], material: 'accent' }),
    spot(0.85, [0, 0, -1.3]),
  ];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + r.range(-0.2, 0.2);
    parts.push(tube('cord', [[0, 0, -0.9], [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0], [Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0.8]], 0.18, 0.5, { material: 'chitin' }));
  }
  return { design: 'root', parts, engines: [], guns: [] };
}

// ---------- ground targets: they stand on a planet's surface, up (+Y) along the ground's normal ----------

/** Lowers a ground target's parts and guns by `foot` so its base sits that far under its centre; returns `foot`. */
function sink(parts, guns, foot) {
  for (const p of parts) p.pos = [p.pos[0], p.pos[1] - foot, p.pos[2]];
  for (const g of guns) g[1] -= foot;
  return foot;
}

/** How far `parts` reach from their centre: what a design is sized by (see finishPlan). */
export const reachOf = (parts) => Math.max(...parts.map((p) => Math.hypot(...p.pos) + Math.max(...p.size) / 2));

/**
 * A vehicle `built` of `parts` with `trims` on it, which draw its shape and size nothing: its size is its parts' reach
 * alone, so its hit area and its deck (`deck` over its foot's ground) stand as they would bare.
 */
function trimmed(built, parts, trims, footing, deck) {
  const foot = sink(parts, [], footing);
  sink(trims, [], footing);
  return { ...built, parts: [...parts, ...trims], reach: reachOf(parts), foot, deck: deck - foot };
}

/**
 * A shield generator: a pylon (a tapering tower wound with coils under a glowing core, on a buttressed plinth) or a
 * dish (a drum under a wide bowl, a core held over it on a mast in a ring).
 */
function generatorDesign(r) {
  const pylon = r.chance(0.5);
  const up = [Math.PI / 2, 0, 0]; // a cylinder, cone or ring stood upright
  const parts = [];
  if (pylon) {
    const tall = r.range(4.2, 5);
    parts.push(part('base', 'chamfer', [4, 0.8, 4], [0, 0.4, 0], { material: 'dark' }));
    for (const z of [-1.5, 1.5]) parts.push(part('buttress', 'chamfer', [0.35, 1.4, 1.1], [0, 1.2, z]));
    parts.push(part('buttress', 'chamfer', [1.1, 1.4, 0.35], [1.5, 1.2, 0], { mirror: true }));
    parts.push(part('tower', 'cylinder', [1.5, 1.5, tall], [0, 0.8 + tall / 2, 0], { rot: up, taper: [0.55, 0.55] }));
    for (let k = 0; k < 3; k++) parts.push(part('coil', 'ring', [1.9 - k * 0.3, 1.9 - k * 0.3, 0.22], [0, 1.6 + k * tall * 0.24, 0], { rot: up, material: 'accent' }));
    parts.push(spot(1.3, [0, 1.3 + tall, 0]));
    parts.push(part('halo', 'ring', [2.1, 2.1, 0.14], [0, 1.3 + tall, 0], { rot: up, material: 'dark' }));
  } else {
    parts.push(part('base', 'cylinder', [3.8, 3.8, 1.2], [0, 0.6, 0], { rot: up, material: 'dark' }));
    parts.push(part('bowl', 'ring', [4.6, 4.6, 0.55], [0, 1.5, 0], { rot: up }));
    parts.push(part('bowl', 'disc', [3.6, 3.6, 0.01], [0, 1.3, 0], { rot: [-Math.PI / 2, 0, 0], material: 'accent' }));
    parts.push(part('mast', 'cylinder', [0.35, 0.35, 2.2], [0, 2.4, 0], { rot: up, material: 'dark' }));
    parts.push(spot(1.4, [0, 3.9, 0]));
    parts.push(part('halo', 'ring', [2.3, 2.3, 0.16], [0, 3.9, 0], { rot: up, material: 'accent' }));
    parts.push(eye(0.5, [0, 1.0, -1.92]));
  }
  const foot = sink(parts, [], pylon ? 2.2 : 1.6);
  return { design: pylon ? 'pylon' : 'dish', parts, engines: [], guns: [], foot };
}

/**
 * A flak gun: a plinth on a ring under a turret with two barrels (a twin) or four (a quad), and a sensor eye. The
 * turret and its eye turn on its one gun mount (FLAK_MOUNT), which yaws all the way round, the barrels elevating from
 * 15° to straight up; the plinth stays on the ground.
 */
function flakDesign(r) {
  const twin = r.chance(0.5);
  const on = { pivot: 0 };
  const parts = [
    part('base', 'ring', [3.2, 3.2, 0.35], [0, 0.18, 0], { rot: [Math.PI / 2, 0, 0], material: 'dark' }),
    part('plinth', 'chamfer', [2.4, 1.1, 2.4], [0, 0.55, 0], { taper: [0.85, 0.85] }),
    part('turret', twin ? 'sphere' : 'chamfer', [1.9, 1.1, 1.9], [0, 1.55, 0.1], twin ? on : { taper: [0.8, 0.8], ...on }),
    eye(0.36, [0, 1.95, -0.85], on),
  ];
  const len = r.range(1.6, 2), y = twin ? 1.7 : 1.6;
  const guns = twin
    ? [cannon(parts, [0.4, y, -0.7], len, 0.12, { rings: 2, ...on })]
    : [cannon(parts, [0.35, y, -0.7], len * 0.8, 0.1, { rings: 1, ...on }), cannon(parts, [0.8, y, -0.7], len * 0.8, 0.1, { rings: 1, ...on })];
  parts.push(part('box', 'chamfer', [0.5, 0.5, 0.7], [1.05, 0.9, 0.5], { mirror: true, material: 'dark' }));
  const all = guns.flatMap((g) => pair(...g));
  const foot = sink(parts, all, 0.9);
  const pivots = [{ ...FLAK_MOUNT, at: [0, y - foot, 0], guns: all.map((_, k) => k) }]; // on its barrels' axis
  return { design: twin ? 'twin' : 'quad', parts, engines: [], guns: all, foot, pivots };
}

/**
 * A creature hive: a mound (two lobes of flesh dotted with glowing pores round a lit mouth, ringed by spines) or a
 * spire (a tall tapering stalk over a swollen root, lit along its length, a mouth at its tip).
 */
function hiveDesign(r) {
  const mound = r.chance(0.5);
  const up = [Math.PI / 2, 0, 0];
  const parts = [];
  if (mound) {
    parts.push(part('hull', 'sphere', [5.4, 2.8, 5.4], [0, 0.9, 0]));
    parts.push(part('hull', 'sphere', [3.2, 2.4, 3.2], [0, 2.2, 0.2]));
    parts.push(part('mouth', 'ring', [1.5, 1.5, 0.3], [0, 3.35, 0.2], { rot: up, material: 'accent' }));
    parts.push(spot(0.9, [0, 3.25, 0.2]));
    const pores = r.int(3, 5);
    for (let k = 0; k < pores; k++) {
      const a = 0.4 + (k / pores) * Math.PI * 0.9;
      parts.push(spot(0.45, [Math.sin(a) * 2.45, 1.0 + 0.3 * (k % 2), Math.cos(a) * 2.45], { mirror: true }));
    }
    for (const z of [-2.4, 2.4]) parts.push(part('spine', 'cone', [0.35, 0.35, 1.4], [0, 2.0, z], { rot: up, material: 'accent' }));
    parts.push(part('spine', 'cone', [0.35, 0.35, 1.4], [2.4, 2.0, 0], { rot: up, mirror: true, material: 'accent' }));
  } else {
    const tall = r.range(5, 6);
    parts.push(part('hull', 'sphere', [4.6, 2, 4.6], [0, 0.7, 0]));
    parts.push(part('stalk', 'cylinder', [1.8, 1.8, tall], [0, 1.2 + tall / 2, 0], { rot: up, taper: [0.35, 0.35] }));
    for (let k = 0; k < 3; k++) parts.push(spot(0.42, [0.62 - k * 0.12, 2.2 + k * tall * 0.25, 0], { mirror: true }));
    parts.push(part('mouth', 'ring', [0.9, 0.9, 0.2], [0, 1.25 + tall, 0], { rot: up, material: 'accent' }));
    parts.push(spot(0.6, [0, 1.3 + tall, 0]));
    parts.push(part('root', 'cone', [0.5, 0.5, 1.6], [1.9, 0.7, 0], { rot: [0, Math.PI / 2, 0], mirror: true, material: 'accent' }));
  }
  const foot = sink(parts, [], mound ? 1.0 : 1.8);
  return { design: mound ? 'mound' : 'spire', parts, engines: [], guns: [], foot };
}

/**
 * A rooted spitter (an alien world's flak gun): a fleshy stalk rising from a mat of roots, under a swollen head whose
 * lit gullet is its one gun. The head turns on its gun mount (FLAK_MOUNT, as a flak gun's turret does), the gullet
 * craning up with it; the stalk and roots stay rooted.
 */
export function spitterDesign(r) {
  const tall = r.range(1.8, 2.6), y = 1.1 + tall + 0.7, up = [Math.PI / 2, 0, 0];
  const head = { pivot: 0 }, gullet = { pivot: 0, elevates: true };
  const parts = [
    part('hull', 'sphere', [3.8, 0.7, 3.8], [0, 0.25, 0]),
    part('stalk', 'cylinder', [1.3, 1.3, tall], [0, 0.6 + tall / 2, 0], { rot: up, taper: [0.7, 0.7] }),
    part('head', 'sphere', [2.1, 1.7, 2.3], [0, y, 0], head),
    part('mouth', 'ring', [0.9, 0.9, 0.25], [0, y, -1.05], { material: 'accent', ...gullet }),
    spot(0.6, [0, y, -1.0], gullet),
  ];
  const roots = r.int(3, 4);
  for (let k = 0; k < roots; k++) {
    const a = (k / roots) * Math.PI * 2 + r.range(-0.3, 0.3);
    parts.push(part('root', 'cone', [0.45, 0.45, 1.6], [Math.sin(a) * 1.7, 0.3, Math.cos(a) * 1.7], { rot: [0, a, 0], material: 'accent' }));
  }
  for (let k = 0; k < 2; k++) parts.push(spot(0.32, [0.7, y + 0.35 - k * 0.55, -0.75], { mirror: true, ...head })); // its eyes of light
  const guns = [[0, y, -1.15]];
  const foot = sink(parts, guns, 0.5);
  const pivots = [{ ...FLAK_MOUNT, at: [0, y - foot, 0], guns: [0] }];
  return { design: 'stalk', parts, engines: [], guns, foot, pivots };
}

/**
 * A hatching sac (an alien world's hive): a cluster of swollen egg sacs on a mat of roots, each lit from within by
 * what grows in it, round a tall central sac with a lit vent at its crown where the spores leave.
 */
function eggsacDesign(r) {
  const up = [Math.PI / 2, 0, 0];
  const tall = r.range(3.4, 4.2);
  const parts = [
    part('hull', 'sphere', [6, 0.8, 6], [0, 0.3, 0]),
    part('hull', 'sphere', [2.8, tall, 2.8], [0, tall / 2 + 0.3, 0]),
    part('mouth', 'ring', [1.1, 1.1, 0.25], [0, tall + 0.2, 0], { rot: up, material: 'accent' }),
    spot(0.75, [0, tall + 0.1, 0]),
  ];
  const eggs = r.int(4, 6);
  for (let k = 0; k < eggs; k++) {
    const a = (k / eggs) * Math.PI * 2 + r.range(-0.25, 0.25), d = r.range(2, 2.5), s = r.range(1.4, 1.9);
    const at = [Math.sin(a) * d, s * 0.45 + 0.2, Math.cos(a) * d];
    parts.push(part('egg', 'sphere', [s, s * 1.15, s], at));
    parts.push(spot(s * 0.45, [at[0] + Math.sin(a) * s * 0.42, at[1], at[2] + Math.cos(a) * s * 0.42])); // the brood lit within, its light breaking the shell's outer side
  }
  const foot = sink(parts, [], 0.6);
  return { design: 'clutch', parts, engines: [], guns: [], foot };
}

export const UPRIGHT = [Math.PI / 2, 0, 0]; // a cylinder, cone, ring or disc stood upright
const ACROSS = [0, Math.PI / 2, 0]; // a cylinder laid across (a wheel's axle)

/**
 * An armoured truck (a convoy's, see gen/convoys.js): a cab over a chassis on three pairs of wheels, its load behind
 * under armour plate (a box) or in a tank, a lit windscreen. Its `deck` is the top of its load, where a flak gun rides.
 */
function truckDesign(r) {
  const tanker = r.chance(0.5);
  const parts = [
    part('chassis', 'box', [3, 0.6, 8.4], [0, 0.9, 0], { material: 'dark' }),
    part('cab', 'chamfer', [2.9, 1.8, 2.2], [0, 2.1, -3], { taper: [0.85, 0.8] }),
    part('screen', 'box', [2.2, 0.35, 0.05], [0, 2.5, -4.12], { material: 'glow' }),
  ];
  for (const z of [-2.8, 0.2, 2.8]) parts.push(part('wheel', 'cylinder', [1.5, 1.5, 0.6], [1.45, 0.75, z], { rot: ACROSS, mirror: true, material: 'dark' }));
  if (tanker) {
    parts.push(part('load', 'cylinder', [2.6, 2.6, 4.8], [0, 2.5, 1.4]));
    for (const z of [0, 2.8]) parts.push(part('band', 'ring', [2.7, 2.7, 0.25], [0, 2.5, z], { material: 'accent' }));
  } else {
    parts.push(part('load', 'chamfer', [3.1, 1.6, 5.2], [0, 2, 1.3], { taper: [0.9, 0.9] }));
    parts.push(part('band', 'box', [3.15, 0.25, 5], [0, 2.2, 1.3], { material: 'accent' }));
  }
  const lamp = { material: 'glow' }, trim = { material: 'accent' };
  const trims = [
    part('window', 'box', [0.05, 0.42, 0.9], [1.27, 2.45, -3.1], { mirror: true, ...lamp }), // the cab's side windows
    part('lamp', 'box', [0.36, 0.22, 0.08], [1.05, 1.55, -4.14], { mirror: true, ...lamp }), // headlamps
    part('lamp', 'box', [0.26, 0.18, 0.08], [1.2, 1.25, 4.22], { mirror: true, ...lamp }), // tail lamps
    part('roof', 'box', [2.7, 0.14, 2], [0, 3.02, -3], { taper: [0.85, 0.8], ...trim }), // the cab's pale roof
    part('skirt', 'box', [3.08, 0.12, 8.45], [0, 1.22, 0], trim), // a pale line the length of the chassis
  ];
  if (tanker) trims.push(part('lamp', 'box', [0.05, 0.2, 0.8], [1.3, 2.5, 1.4], { mirror: true, ...lamp }));
  else {
    for (const x of [-1.38, 1.38]) trims.push(part('edge', 'box', [0.16, 0.16, 5.1], [x, 2.84, 1.3], trim)); // the load's top edges
    for (const z of [-1.2, 3.8]) trims.push(part('edge', 'box', [2.9, 0.16, 0.16], [0, 2.84, z], trim));
    for (const z of [0.2, 2.4]) trims.push(part('lamp', 'box', [0.05, 0.2, 0.7], [1.54, 1.72, z], { mirror: true, ...lamp })); // lit cargo slits
  }
  return trimmed({ design: tanker ? 'tanker' : 'hauler', engines: [], guns: [] }, parts, trims, 1.2, tanker ? 3.8 : 2.8);
}

/**
 * A train's armoured rail car (a convoy's, see gen/convoys.js): a long body on two bogies, a ridge along its roof and
 * couplers at its ends; a box car or a tank car. Its `deck` is its roof, where a flak gun rides.
 */
function railcarDesign(r) {
  const tank = r.chance(0.4);
  const parts = [];
  for (const z of [-3.3, 3.3]) {
    parts.push(part('bogie', 'box', [2.6, 0.7, 2.4], [0, 0.7, z], { material: 'dark' }));
    for (const dz of [-0.7, 0.7]) parts.push(part('wheel', 'cylinder', [1, 1, 0.4], [1.1, 0.5, z + dz], { rot: ACROSS, mirror: true, material: 'dark' }));
  }
  for (const z of [-5.2, 5.2]) parts.push(part('coupler', 'box', [0.6, 0.4, 0.6], [0, 1, z], { material: 'dark' }));
  if (tank) {
    parts.push(part('body', 'cylinder', [2.9, 2.9, 9.4], [0, 2.5, 0]));
    parts.push(part('walk', 'box', [1.2, 0.2, 9], [0, 4, 0], { material: 'dark' }));
  } else {
    parts.push(part('body', 'chamfer', [3, 2.6, 10], [0, 2.3, 0], { taper: [0.92, 0.9] }));
    parts.push(part('ridge', 'box', [1.4, 0.4, 9], [0, 3.75, 0], { material: 'dark' }));
  }
  parts.push(part('band', 'box', [3.05, 0.3, 9.6], [0, 1.6, 0], { material: 'accent' }));
  parts.push(part('lamp', 'box', [0.05, 0.3, 6], [1.53, 2.7, 0], { mirror: true, material: 'glow' }));
  const trim = { material: 'accent' };
  const trims = [-4.9, 4.9].map((z) => part('edge', 'box', [2.9, 0.18, 0.18], [0, 3.62, z], trim)); // pale roof edges
  if (!tank) for (const x of [-1.35, 1.35]) trims.push(part('edge', 'box', [0.18, 0.18, 9.8], [x, 3.6, 0], trim));
  for (const z of [-5.03, 5.03]) trims.push(part('window', 'box', [1.1, 0.3, 0.06], [0, 2.9, z], { material: 'glow' })); // lit end windows
  return trimmed({ design: tank ? 'tank car' : 'box car', engines: [], guns: [] }, parts, trims, 1, 4.1);
}

/**
 * A crawling sac (an alien world's convoy, its migrating brood: see gen/convoys.js): a long swollen sac and a hump on
 * four pairs of jointed legs, lit from within along its back, a blunt head with a glowing eye. Its `deck` is its back.
 */
function crawlerDesign(r) {
  const humped = r.chance(0.5);
  const parts = [
    part('hull', 'sphere', [3.4, 2.4, 7], [0, 1.7, 0.2]),
    part('head', 'sphere', [1.8, 1.4, 1.8], [0, 1.4, -3.4]),
    eye(0.5, [0, 1.6, -4.25]),
  ];
  if (humped) parts.push(part('hull', 'sphere', [2.6, 2, 3], [0, 2.6, 1.2]));
  for (const z of [-2.2, -0.7, 0.8, 2.3]) parts.push(part('leg', 'box', [0.25, 1.4, 0.25], [1.7, 0.6, z], { rot: [0, 0, -0.5], mirror: true, material: 'accent' }));
  for (const z of [-1.6, 0.2, 2]) parts.push(spot(0.5, [0, humped && z > 1 ? 3.5 : 2.85, z]));
  const foot = sink(parts, [], 0.8);
  return { design: humped ? 'humped' : 'long', parts, engines: [], guns: [], foot, deck: (humped ? 3.4 : 2.8) - foot };
}

/**
 * A missile battery: a squat housing on a ring, its launcher (three rails side by side, each with a glowing strip
 * that lights before a salvo) on struts. Its guns are the rails' mouths. The housing, its eye and the struts turn on
 * its one gun mount (LAUNCHER_MOUNT), which yaws all the way round, the rails (planned level) elevating from 20° to
 * 60°; they stand at `tilt` until it first turns. The ring stays on the ground.
 */
function batteryDesign(r) {
  const tilt = r.range(0.45, 0.7), y = 1.9;
  const on = { pivot: 0 }, rails = { pivot: 0, elevates: true };
  const parts = [
    part('base', 'ring', [3.4, 3.4, 0.35], [0, 0.18, 0], { rot: UPRIGHT, material: 'dark' }),
    part('housing', 'chamfer', [2.8, 1.2, 2.6], [0, 0.7, 0.2], { taper: [0.9, 0.9], ...on }),
    eye(0.4, [0, 1.1, -1.12], on),
  ];
  const guns = [];
  for (const x of [-0.75, 0, 0.75]) {
    const z = -0.2;
    parts.push(part('rail', 'box', [0.55, 0.4, 2.8], [x, y, z], { material: 'dark', ...rails }));
    parts.push(part('rail', 'box', [0.2, 0.06, 2.4], [x, y + 0.24, z], { material: 'glow', ...rails }));
    guns.push([x, y, z - 1.4]);
  }
  parts.push(part('strut', 'chamfer', [0.4, 1.2, 0.4], [1.2, 1.4, 0.3], { mirror: true, material: 'dark', ...on }));
  const foot = sink(parts, guns, 0.9);
  const pivots = [{ ...LAUNCHER_MOUNT, at: [0, y - foot, 0], stow: tilt, guns: guns.map((_, k) => k) }];
  return { design: 'battery', parts, engines: [], guns, foot, pivots };
}

/**
 * A beam tower: a tall tapering mast on a buttressed plinth, collars up it, and at its top a lens in a ring (the
 * beam's emitter, its one gun) on a head. The head turns on its one gun mount (TOWER_MOUNT), the lens elevating on it
 * from 30° under level to straight up, turning after the tower's aim; the mast stays on the ground.
 */
function beamTowerDesign(r) {
  const tall = r.range(7, 8.5);
  const parts = [
    part('base', 'chamfer', [3, 0.9, 3], [0, 0.45, 0], { material: 'dark' }),
    part('buttress', 'chamfer', [0.35, 1.6, 1.2], [1.2, 1.3, 0], { mirror: true }),
    part('mast', 'cylinder', [1.1, 1.1, tall], [0, 0.9 + tall / 2, 0], { rot: UPRIGHT, taper: [0.5, 0.5] }),
  ];
  for (let k = 0; k < 3; k++) parts.push(part('collar', 'ring', [1.2 - k * 0.15, 1.2 - k * 0.15, 0.18], [0, 2 + k * tall * 0.25, 0], { rot: UPRIGHT, material: 'dark' }));
  const top = 0.9 + tall;
  const lens = { pivot: 0, elevates: true };
  parts.push(part('head', 'sphere', [1.4, 1.2, 1.4], [0, top + 0.4, 0], { pivot: 0 }));
  parts.push(part('lens', 'ring', [1.1, 1.1, 0.2], [0, top + 0.4, -0.62], { material: 'accent', ...lens }));
  parts.push(spot(0.6, [0, top + 0.4, -0.66], lens));
  const guns = [[0, top + 0.4, -0.8]];
  const foot = sink(parts, guns, 0.9);
  const pivots = [{ ...TOWER_MOUNT, at: [0, top + 0.4 - foot, 0], guns: [0] }];
  return { design: 'tower', parts, engines: [], guns, foot, pivots };
}

/**
 * A mine mortar: a low drum on a ring with a wide tube standing up out of it, a glowing band round its mouth. Its tube
 * stands on a gun mount that never turns (TUBE_MOUNT): it only kicks down into the drum as a mine leaves.
 */
function mortarDesign(r) {
  const tube = r.range(1.9, 2.4);
  const kicks = { pivot: 0, elevates: true };
  const parts = [
    part('base', 'ring', [3.6, 3.6, 0.35], [0, 0.18, 0], { rot: UPRIGHT, material: 'dark' }),
    part('drum', 'cylinder', [3, 3, 1.2], [0, 0.6, 0], { rot: UPRIGHT, pivot: 0 }),
    part('tube', 'cylinder', [1.4, 1.4, tube], [0, 1.2 + tube / 2, 0], { rot: UPRIGHT, material: 'dark', ...kicks }),
    part('mouth', 'ring', [1.6, 1.6, 0.22], [0, 1.2 + tube, 0], { rot: UPRIGHT, material: 'glow', ...kicks }),
    part('box', 'chamfer', [0.7, 0.6, 0.9], [1.5, 0.9, 0.4], { mirror: true, material: 'dark' }),
    eye(0.36, [0, 0.9, -1.5]),
  ];
  const guns = [[0, 1.3 + tube, 0]];
  const foot = sink(parts, guns, 0.6);
  const pivots = [{ ...TUBE_MOUNT, at: [0, 1.2 - foot, 0], guns: [0] }]; // at the tube's foot, in the drum's top
  return { design: 'mortar', parts, engines: [], guns, foot, pivots };
}

/**
 * Point defense: a small round turret on a post, one long thin barrel and a wide sensor eye. The turret and its eye
 * turn on its one gun mount (PD_MOUNT), quickly and all the way round, the barrel elevating from 10° under level to
 * straight up; the post stays on the ground.
 */
function pointDefenseDesign(r) {
  const len = r.range(2.2, 2.8);
  const on = { pivot: 0 };
  const parts = [
    part('base', 'ring', [2.4, 2.4, 0.3], [0, 0.15, 0], { rot: UPRIGHT, material: 'dark' }),
    part('post', 'cylinder', [0.9, 0.9, 1.4], [0, 0.85, 0], { rot: UPRIGHT, material: 'dark' }),
    part('turret', 'sphere', [1.6, 1.1, 1.6], [0, 1.75, 0], on),
    eye(0.6, [0, 1.95, -0.72], on),
  ];
  const guns = [cannon(parts, [0, 1.65, -0.9], len, 0.08, { mirror: false, rings: 2, ...on })];
  const foot = sink(parts, guns, 0.8);
  const pivots = [{ ...PD_MOUNT, at: [0, 1.65 - foot, 0], guns: [0] }]; // on its barrel's axis
  return { design: 'pointdef', parts, engines: [], guns, foot, pivots };
}

/** A radar dish: a wide dish on a yoke over a mast, a feed horn on struts before it, on a plinth. No guns. The yoke and all above it turn. */
function radarDesign(r) {
  const dish = r.range(4.2, 5);
  const parts = [
    part('base', 'chamfer', [2.6, 0.8, 2.6], [0, 0.4, 0], { material: 'dark' }),
    part('mast', 'cylinder', [0.6, 0.6, 2.4], [0, 2, 0], { rot: UPRIGHT, material: 'dark' }),
    part('yoke', 'box', [1.6, 0.3, 0.3], [0, 3.2, 0], { material: 'dark', turns: true }),
    part('dish', 'ring', [dish, dish, 0.3], [0, 4.6, 0], { rot: [0.35, 0, 0], turns: true }),
    part('dish', 'disc', [dish * 0.85, dish * 0.85, 0.01], [0, 4.6, 0.05], { rot: [0.35, 0, 0], material: 'accent', turns: true }),
    part('strut', 'box', [0.08, 0.08, 1.8], [0.5, 4.9, -0.9], { mirror: true, rot: [0.35, 0, 0], material: 'dark', turns: true }),
    spot(0.45, [0, 5.2, -1.7], { turns: true }),
  ];
  const foot = sink(parts, [], 1.0);
  return { design: 'dish', parts, engines: [], guns: [], foot };
}

/**
 * A relay: a dish on a yoke at the head of a long mast, a ring of emitters round the mast's middle and an equipment
 * block at its foot. No guns. The yoke and the dish turn.
 */
function relayDesign(r) {
  const dish = r.range(3.2, 3.8);
  const parts = [
    part('mast', 'cylinder', [0.5, 0.5, 5.6], [0, 0, 0], { rot: UPRIGHT, material: 'dark' }),
    part('collar', 'ring', [2.6, 2.6, 0.3], [0, -0.4, 0], { rot: UPRIGHT }),
    part('foot', 'chamfer', [1.8, 1.2, 1.8], [0, -3.1, 0], { material: 'dark' }),
    part('yoke', 'box', [1.4, 0.3, 0.3], [0, 2.8, 0], { material: 'dark', turns: true }),
    part('dish', 'ring', [dish, dish, 0.3], [0, 3.8, 0], { rot: [0.35, 0, 0], turns: true }),
    part('dish', 'disc', [dish * 0.85, dish * 0.85, 0.01], [0, 3.8, 0.05], { rot: [0.35, 0, 0], material: 'accent', turns: true }),
    spot(0.4, [0, 4.2, -1.3], { turns: true }),
  ];
  for (let k = 0; k < 6; k++) { // the emitters, flashing as it calls
    const a = (k / 6) * Math.PI * 2;
    parts.push(spot(0.42, [Math.cos(a) * 1.3, -0.4, Math.sin(a) * 1.3]));
  }
  return { design: 'relay', parts, engines: [], guns: [] };
}

/** A mine tender: a squat drum between two rims, a mine rack down each side, and a rack light on top. No guns. */
function tenderDesign(r) {
  const W = r.range(3, 3.4);
  const parts = [
    part('drum', 'cylinder', [W, W, 2.2], [0, 0, 0], { rot: UPRIGHT }),
    part('rim', 'ring', [W * 1.05, W * 1.05, 0.3], [0, 1.1, 0], { rot: UPRIGHT, material: 'dark' }),
    part('rim', 'ring', [W * 1.05, W * 1.05, 0.3], [0, -1.1, 0], { rot: UPRIGHT, material: 'dark' }),
    part('rack', 'box', [0.4, 1.8, 2.4], [W / 2 + 0.2, 0, 0], { mirror: true, material: 'dark' }),
    spot(0.5, [0, 1.4, 0]),
  ];
  for (const z of [-0.8, 0, 0.8]) parts.push(part('mine', 'sphere', [0.5, 0.5, 0.5], [W / 2 + 0.6, 0.3, z], { mirror: true, material: 'accent' }));
  return { design: 'tender', parts, engines: [], guns: [] };
}

// ---------- the allied freighter (see sim/distress.js) ----------

/**
 * An allied freighter: a long cargo spine with a bridge at its nose, rows of cargo pods clamped down both flanks (and,
 * stacked, along its back too), and a block of four heavy engines at its tail. Worn like your ships, with a patched
 * pod or two. No guns.
 */
function freighterDesign(r) {
  const L = r.range(15, 17), W = 1.2, H = 1.1;
  const spine = part('spine', 'chamfer', [W, H, L], [0, 0, 0], { taper: [0.85, 0.85] });
  const bridgeZ = -L / 2 + 0.9;
  const parts = [
    spine,
    part('bridge', 'chamfer', [W * 2, H * 1.4, 2.4], [0, H * 0.45, bridgeZ], { taper: [0.65, 0.7] }),
    part('cockpit', 'box', [W * 1.5, 0.2, 0.06], [0, H * 0.85, bridgeZ - 1.12], { material: 'glass' }),
    part('bridge', 'chamfer', [W * 2.3, 0.18, 0.5], [0, H * 1.18, bridgeZ + 0.4], { material: 'dark' }),
  ];
  const rows = r.int(3, 4), podLen = r.range(2.2, 2.6), gap = 0.35;
  const first = bridgeZ + 1.9 + podLen / 2, stacked = r.chance(0.5);
  const patched = r.int(0, rows - 1);
  for (let i = 0; i < rows; i++) {
    const z = first + i * (podLen + gap), x = W / 2 + 0.85;
    const material = i === patched ? 'patch' : i % 2 ? 'accent' : 'body';
    parts.push(part('pod', 'chamfer', [1.55, 1.55, podLen], [x, 0, z], { mirror: true, material }));
    for (const dz of [-podLen * 0.3, podLen * 0.3]) {
      parts.push(part('clamp', 'box', [0.55, 0.22, 0.28], [W / 2 + 0.1, 0.45, z + dz], { mirror: true, material: 'dark' }));
      parts.push(part('clamp', 'box', [0.55, 0.22, 0.28], [W / 2 + 0.1, -0.45, z + dz], { mirror: true, material: 'dark' }));
    }
    if (stacked && i > 0) parts.push(part('pod', 'chamfer', [1.3, 0.9, podLen], [0, H / 2 + 0.45, z], { material: i === patched ? 'body' : 'patch' }));
  }
  const tail = first + rows * (podLen + gap) - gap / 2 - podLen / 2; // the last pod's aft end
  const blockZ = Math.max(L / 2, tail) + 0.6;
  parts.push(part('engine', 'chamfer', [W * 2.8, H * 1.9, 1.6], [0, 0, blockZ], { material: 'dark' }));
  const engines = [];
  for (const y of [0.55, -0.55]) engines.push(...pair(...nacelle(parts, [0.85, y, blockZ + 1.5], 0.5, 1.6)));
  greebles(r, parts, r.int(6, 10), spine, (q) => [q.range(-W * 0.3, W * 0.3), q.range(bridgeZ + 1.4, L * 0.45)]);
  const mast = r.range(0.9, 1.3), side = r.chance(0.5) ? 1 : -1;
  parts.push(part('antenna', 'cylinder', [0.06, 0.06, mast], [side * W * 0.5, H * 1.15 + mast / 2, bridgeZ + 0.5], { rot: [Math.PI / 2, 0, 0], material: 'dark' }));
  parts.push(part('lamp', 'sphere', [0.22, 0.22, 0.22], [side * W * 0.5, H * 1.15 + mast, bridgeZ + 0.5], { material: 'glow' }));
  return { design: stacked ? 'stacked' : 'flat', parts, engines, guns: [] };
}

// ---------- a navy's landing force (see sim/landingforce.js) ----------

/**
 * A dropship: the freighter's long spine, bridge and heavy engines in armour, its cargo rows a troop bay each side
 * under sloped plates, with a belly hatch, a skid at each corner it lands on, and a gun dome on its back and one under
 * its chin.
 */
function dropshipDesign(r) {
  const L = r.range(14, 15.5), W = 2.6, H = 1.9, on = (k) => ({ pivot: k });
  const spine = part('spine', 'chamfer', [W, H, L], [0, 0, 0], { taper: [0.8, 0.8] });
  const bridgeZ = -L / 2 + 0.8, bayL = L * 0.6, bayZ = 0.7;
  const parts = [
    spine,
    part('bridge', 'chamfer', [W * 1.15, H * 0.8, 2.6], [0, H * 0.35, bridgeZ], { taper: [0.6, 0.6] }),
    part('cockpit', 'box', [W * 0.75, 0.24, 0.06], [0, H * 0.62, bridgeZ - 1.2], { material: 'glass' }),
    part('bay', 'chamfer', [1.9, 1.9, bayL], [W / 2 + 0.75, -0.25, bayZ], { mirror: true, taper: [0.85, 0.85] }),
    part('door', 'chamfer', [0.16, 1.2, bayL * 0.42], [W / 2 + 1.68, -0.25, bayZ - bayL * 0.2], { mirror: true, material: 'accent' }),
    part('door', 'chamfer', [0.16, 1.2, bayL * 0.42], [W / 2 + 1.68, -0.25, bayZ + bayL * 0.25], { mirror: true, material: 'dark' }),
    part('hatch', 'chamfer', [W * 0.7, 0.2, bayL * 0.6], [0, -H / 2 - 0.05, bayZ], { material: 'dark' }),
    part('lamp', 'box', [W * 0.55, 0.06, 0.12], [0, -H / 2 - 0.12, bayZ - bayL * 0.33], { material: 'glow' }),
  ];
  // Its armour: sloped plates over each bay, in its paint and trim by turns.
  const plates = 4, pl = bayL / plates;
  for (let i = 0; i < plates; i++) {
    const z = bayZ - bayL / 2 + pl * (i + 0.5);
    parts.push(part('plate', 'chamfer', [2.3, 0.22, pl * 0.92], [W / 2 + 0.85, 0.82, z], { rot: [0, 0, -0.3], mirror: true, material: i % 2 ? 'accent' : 'body' }));
  }
  for (const z of [bayZ - bayL * 0.42, bayZ + bayL * 0.42]) {
    parts.push(part('leg', 'box', [0.24, 1.3, 0.3], [W / 2 + 0.95, -1.6, z], { mirror: true, material: 'dark' }));
    parts.push(part('skid', 'chamfer', [0.7, 0.2, 1.7], [W / 2 + 0.95, -2.25, z], { mirror: true, material: 'dark' }));
  }
  const blockZ = L / 2 + 0.5;
  parts.push(part('engine', 'chamfer', [W * 1.7, H * 1.15, 1.6], [0, 0.1, blockZ], { material: 'dark' }));
  const engines = [];
  for (const y of [0.62, -0.42]) engines.push(...pair(...nacelle(parts, [1.25, y, blockZ + 1.4], 0.55, 1.6)));
  const guns = [], pivots = [];
  for (const [z, out, mount] of [[-L * 0.12, 1, GUNBOAT_MOUNT], [-L * 0.36, -1, BELLY_MOUNT]]) {
    const k = pivots.length, y = out > 0 ? topAt(spine, 0, z) : spine.pos[1] - halfAt(spine, z)[1], axis = y + 0.4 * out;
    parts.push(
      part('turret', 'ring', [1.3, 1.3, 0.16], [0, y + 0.03 * out, z], { rot: [Math.PI / 2, 0, 0], material: 'dark' }),
      part('turret', 'sphere', [1.15, 1.15, 1.15], [0, y + 0.12 * out, z], { material: 'accent', ...on(k) }),
      part('eye', 'box', [0.42, 0.09, 0.05], [0, y + 0.25 * out, z - 0.55], { material: 'glow', ...on(k) }),
    );
    for (const dx of [-0.2, 0.2]) guns.push(cannon(parts, [dx, axis, z - 0.45], 0.9, 0.08, { mirror: false, rings: 1, pivot: k }));
    pivots.push({ ...mount, at: [0, axis, z], guns: [guns.length - 2, guns.length - 1] });
  }
  greebles(r, parts, r.int(5, 8), spine, (q) => [q.range(-W * 0.3, W * 0.3), q.range(-L * 0.02, L * 0.42)]);
  // It stands on its skids: `foot`, how far they are under its middle (it flies, so nothing is sunk).
  return { design: 'dropship', parts, engines, guns, pivots, foot: 2.35 };
}

/**
 * A burner: a tracked rig with two fuel drums on its back and a stubby stack, a ring of nozzles low round its hull
 * that its fire leaves by (`sears`, each its place and the way it points), a pilot light glowing in each.
 */
function burnerDesign(r) {
  const W = 2.7, L = 3.1, parts = [], sears = [];
  parts.push(
    part('track', 'chamfer', [0.75, 0.9, L * 1.12], [W / 2 + 0.1, 0.45, 0], { mirror: true, material: 'dark' }),
    part('hull', 'chamfer', [W, 1.0, L], [0, 0.95, 0], { taper: [0.8, 0.8] }),
    part('deck', 'chamfer', [W * 0.72, 0.5, L * 0.5], [0, 1.6, -L * 0.2], { taper: [0.8, 0.8], material: 'accent' }),
    eye(0.32, [0, 1.65, -L * 0.46]),
  );
  const drum = r.range(0.5, 0.6);
  parts.push(
    part('drum', 'cylinder', [drum * 2, drum * 2, L * 0.62], [drum + 0.06, 1.75, L * 0.22], { mirror: true, material: 'accent' }),
    part('band', 'ring', [drum * 2.12, drum * 2.12, 0.12], [drum + 0.06, 1.75, L * 0.08], { mirror: true, material: 'dark' }),
    part('band', 'ring', [drum * 2.12, drum * 2.12, 0.12], [drum + 0.06, 1.75, L * 0.36], { mirror: true, material: 'dark' }),
    part('stack', 'cylinder', [0.4, 0.4, 1.4], [0, 2.5, L * 0.02], { rot: UPRIGHT, material: 'dark' }),
    part('cap', 'ring', [0.56, 0.56, 0.16], [0, 3.15, L * 0.02], { rot: UPRIGHT, material: 'accent' }),
  );
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.5) / 6) * Math.PI * 2, d = [Math.sin(a), 0, -Math.cos(a)], reach = 1.95;
    parts.push(part('nozzle', 'cone', [0.62, 0.62, 0.8], [d[0] * reach, 0.8, d[2] * reach], { rot: [0, Math.PI - a, 0], material: 'dark' }));
    parts.push(part('pilot', 'sphere', [0.26, 0.26, 0.26], [d[0] * (reach + 0.42), 0.8, d[2] * (reach + 0.42)], { material: 'glow' }));
    sears.push({ at: [d[0] * (reach + 0.45), 0.8, d[2] * (reach + 0.45)], out: d });
  }
  const foot = sink(parts, [], 1.1);
  return { design: 'burner', parts, engines: [], guns: [], foot, sears: sears.map((s) => ({ ...s, at: [s.at[0], s.at[1] - foot, s.at[2]] })) };
}

// ---------- your side's station (see sim/defend.js) ----------

/**
 * A light turret of a station at `at`, facing out along unit `n`: a dark dome on its mount, a short barrel along `n`
 * and a glowing eye. Pushed onto `parts`; returns its mount (`{ kind: 'turret', pos, up }`), which the world fires from.
 */
function stationTurret(parts, at, n) {
  parts.push(part('turret', 'sphere', [0.11, 0.11, 0.11], at, { material: 'dark' }));
  parts.push(strut('gun', at, at.map((v, i) => v + n[i] * 0.12), 0.025, { material: 'dark' }));
  parts.push(part('eye', 'sphere', [0.03, 0.03, 0.03], at.map((v, i) => v + n[i] * 0.05), { material: 'glow' }));
  return { kind: 'turret', pos: at, up: n };
}

/** The unit vector from `v`. */
const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
};

/**
 * The Compact's station, in its kit's shape language (long, round and symmetrical, azure stripes, ring emitters): a
 * tall round hub domed top and bottom, a habitat ring about it on four spokes, a docking spine out of each dome with a
 * lit collar, ring emitters on the ring and a pair of solar wings on booms. Its six light turrets sit round the ring,
 * by turns over and under it, each facing out and up or down. Hit by its boxes: the hub, the ring's eight sections,
 * the spokes and the spines (a ship flies through between hub and ring).
 */
function compactStationDesign(r) {
  const R = 0.85, tube = r.range(0.06, 0.075), H = r.range(1, 1.15);
  const parts = [
    part('hull', 'cylinder', [0.36, 0.36, H], [0, 0, 0], { rot: UPRIGHT, sides: 20 }),
    part('dome', 'sphere', [0.36, 0.22, 0.36], [0, H / 2, 0]),
    part('dome', 'sphere', [0.36, 0.22, 0.36], [0, -H / 2, 0]),
    part('stripe', 'ring', [0.4, 0.4, 0.05], [0, H * 0.18, 0], { rot: UPRIGHT, material: 'accent' }),
    part('stripe', 'ring', [0.4, 0.4, 0.05], [0, -H * 0.18, 0], { rot: UPRIGHT, material: 'accent' }),
    part('belt', 'ring', [0.42, 0.42, 0.03], [0, 0, 0], { rot: UPRIGHT, material: 'glow' }),
    part('ring', 'ring', [2 * R + 2 * tube, 2 * R + 2 * tube, 2 * tube], [0, 0, 0], { rot: UPRIGHT }),
    part('stripe', 'ring', [2 * R, 2 * R, tube * 0.5], [0, tube * 0.75, 0], { rot: UPRIGHT, material: 'accent' }),
    part('spoke', 'box', [R - 0.18, 0.05, 0.07], [(R + 0.18) / 2, 0, 0], { mirror: true }),
    part('spoke', 'box', [0.07, 0.05, R - 0.18], [0, 0, (R + 0.18) / 2]),
    part('spoke', 'box', [0.07, 0.05, R - 0.18], [0, 0, -(R + 0.18) / 2]),
  ];
  const spine = r.range(0.22, 0.3);
  for (const s of [1, -1]) {
    const y = s * (H / 2 + 0.08 + spine / 2);
    parts.push(part('spine', 'cylinder', [0.1, 0.1, spine], [0, y, 0], { rot: UPRIGHT, material: 'dark' }));
    parts.push(part('collar', 'ring', [0.2, 0.2, 0.04], [0, y + s * spine / 2, 0], { rot: UPRIGHT, material: 'accent' }));
    parts.push(part('lamp', 'sphere', [0.05, 0.05, 0.05], [0, y + s * (spine / 2 + 0.03), 0], { material: 'glow' }));
  }
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4]) { // ring emitters on the ring's diagonals, standing across it
    for (const s of [1, -1]) parts.push(part('emitter', 'ring', [0.16, 0.16, 0.03], [s * R * Math.cos(a), tube + 0.05, R * Math.sin(a)], { rot: UPRIGHT, material: 'glow' }));
  }
  const boom = r.range(0.12, 0.18), wing = r.range(0.26, 0.32), along = r.chance(0.5); // solar wings out past the ring, on one axis
  const [bx, bz] = along ? [0, 1] : [1, 0];
  for (const s of [1, -1]) {
    const root = R + tube, mid = root + boom / 2, tip = root + boom;
    parts.push(part('boom', 'box', [bx ? boom : 0.03, 0.03, bz ? boom : 0.03], [s * bx * mid, 0, s * bz * mid], { material: 'dark' }));
    const c = tip + wing / 2, w = wing / 2, d = 0.13;
    parts.push(plate('panel', bx
      ? [[s * (c - w), -d], [s * (c + w), -d], [s * (c + w), d], [s * (c - w), d]]
      : [[-d, s * (c - w)], [d, s * (c - w)], [d, s * (c + w)], [-d, s * (c + w)]], 0.015, 0, { material: 'glass' }));
  }
  const mounts = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6, side = k % 2 ? -1 : 1, out = [Math.cos(a), 0, Math.sin(a)];
    mounts.push(stationTurret(parts, [R * out[0], side * (tube + 0.04), R * out[2]], unit([out[0] * 0.55, side, out[2] * 0.55])));
  }
  const boxes = [[0, 0, 0, 0.18, H / 2 + 0.1, 0.18]];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    boxes.push([R * Math.cos(a), 0, R * Math.sin(a), R * Math.tan(Math.PI / 8) + 0.02, tube, tube, Math.PI / 2 - a]);
  }
  boxes.push([(R + 0.18) / 2, 0, 0, (R - 0.18) / 2, 0.03, 0.04], [-(R + 0.18) / 2, 0, 0, (R - 0.18) / 2, 0.03, 0.04]);
  boxes.push([0, 0, (R + 0.18) / 2, 0.04, 0.03, (R - 0.18) / 2], [0, 0, -(R + 0.18) / 2, 0.04, 0.03, (R - 0.18) / 2]);
  for (const s of [1, -1]) boxes.push([0, s * (H / 2 + 0.08 + spine / 2), 0, 0.05, spine / 2 + 0.04, 0.05]);
  return { design: along ? 'compact-long' : 'compact-wide', parts, engines: [], guns: [], boxes, mounts };
}

/**
 * The Hegemony's station, in its kit's shape language (angular, layered armour, terraced decks trimmed in its accent,
 * forward prongs): a square armoured keep under two terraced decks, four armoured arms out from it in a cross, each
 * ending in a blockhouse with an accent lip and a square frame emitter, and a spire of prongs on top. Its eight light
 * turrets sit on the blockhouses, over and under each, facing out and up or down. Hit by its boxes: the keep, the decks,
 * the arms and the blockhouses.
 */
function hegemonyStationDesign(r) {
  const C = r.range(0.28, 0.32), K = r.range(0.42, 0.5), A = 0.86, T = 0.12;
  const parts = [
    part('hull', 'chamfer', [2 * C, 2 * K, 2 * C], [0, 0, 0]),
    part('deck', 'chamfer', [2 * C + 0.3, 0.14, 2 * C + 0.3], [0, K * 0.45, 0]),
    part('panel', 'box', [2 * C + 0.32, 0.03, 2 * C + 0.32], [0, K * 0.45 + 0.07, 0], { material: 'accent' }),
    part('deck', 'chamfer', [2 * C + 0.16, 0.12, 2 * C + 0.16], [0, -K * 0.5, 0]),
    part('panel', 'box', [2 * C + 0.18, 0.03, 2 * C + 0.18], [0, -K * 0.5 - 0.06, 0], { material: 'accent' }),
    part('tower', 'chamfer', [C * 1.1, 0.22, C * 1.1], [0, K + 0.11 - SINK, 0], { taper: [0.8, 1] }),
    part('arm', 'chamfer', [2 * A, T, 0.2], [0, 0, 0]),
    part('arm', 'chamfer', [0.2, T, 2 * A], [0, 0, 0]),
    part('armour', 'chamfer', [2 * A - 0.3, T * 0.6, 0.26], [0, T * 0.6, 0], { material: 'dark' }),
    part('armour', 'chamfer', [0.26, T * 0.6, 2 * A - 0.3], [0, T * 0.6, 0], { material: 'dark' }),
  ];
  const prongs = r.int(2, 3), spire = r.range(0.3, 0.42);
  for (let k = 0; k < prongs; k++) {
    const a = (k * 2 * Math.PI) / prongs, x = prongs === 1 ? 0 : 0.08 * Math.cos(a), z = 0.08 * Math.sin(a);
    parts.push(part('prong', 'chamfer', [0.06, spire, 0.06], [x, K + 0.22 + spire / 2, z], { taper: [0.4, 0.4], material: k === 0 ? 'accent' : 'body' }));
  }
  const mounts = [], ends = [[A, 0], [-A, 0], [0, A], [0, -A]], B = r.range(0.13, 0.16);
  for (const [x, z] of ends) {
    const out = unit([x, 0, z]);
    parts.push(part('block', 'chamfer', [2 * B, 2.2 * B, 2 * B], [x, 0, z]));
    parts.push(part('panel', 'box', [2 * B + 0.04, 0.03, 2 * B + 0.04], [x, 1.1 * B, z], { material: 'accent' }));
    const face = [x + out[0] * (B + 0.005), 0, z + out[2] * (B + 0.005)], d = B * 1.3, bar = 0.025;
    const across = out[0] !== 0 ? [0.01, d, d] : [d, d, 0.01]; // a square frame emitter on its outer face, lit inside
    parts.push(part('emitter', 'box', across, face, { material: 'accent' }));
    parts.push(part('emitter', 'box', across.map((v) => (v === d ? d - 2 * bar : v * 1.5)), face, { material: 'glow' }));
    for (const s of [1, -1]) mounts.push(stationTurret(parts, [x, s * (1.1 * B + 0.05), z], unit([out[0] * 0.6, s, out[2] * 0.6])));
  }
  const boxes = [
    [0, 0, 0, C, K, C],
    [0, K * 0.45, 0, C + 0.15, 0.07, C + 0.15], [0, -K * 0.5, 0, C + 0.08, 0.06, C + 0.08],
    [0, 0, 0, A, T, 0.13], [0, 0, 0, 0.13, T, A],
    ...ends.map(([x, z]) => [x, 0, z, B, 1.1 * B, B]),
  ];
  return { design: prongs === 3 ? 'hegemony-spired' : 'hegemony-twin', parts, engines: [], guns: [], boxes, mounts };
}

/** Your side's station (see sim/defend.js): `side`'s design (the Compact's or the Hegemony's), sized as a station. */
export const planStation = (rng, side) => finishPlan(rng, 'station', (side === 'hegemony' ? hegemonyStationDesign : compactStationDesign)(rng));

// ---------- the ringfort and its parts ----------

const RING_SECTIONS = 20;            // a ring's band is this many straight sections round it…
const RING_GAP = Math.PI / 4;        // …those within this of its own -Z (a quarter of its round) its gap, drawn dark
const RING_TILT = Math.PI / 4;       // its turrets face out from the band, tipped this far toward one face or the other…
const RING_CONE = Math.cos(Math.PI / 3); // …and fire only at a player within 60° of that (see createMount's `cone`)
const FORT_RINGS = [0.66, 1];        // a ringfort's inner and outer rings' radii, as shares of its own
const FORT_PYLON = 0.68;             // its pylons stand this far out (between the rings' bands)…
const FORT_PYLON_TILT = (40 * Math.PI) / 180; // …tipped this far out of its middle plane, up and down by turns
const CANNON_DRUM = 0.3;    // its core's flak cannons: the drum's radius, as a share of the core's half-width…
const CANNON_SEAT = 0.8;    // …its centre this many of its radii above its cap's face…
const CANNON_BORE = 0.14;   // …the barrel's width…
const CANNON_LENGTH = 0.7;  // …and its length out of the drum, reaching past the cap's corners

/** A cylinder part along the line from `a` to `b` ([x, y, z] points), `d` across. */
function strut(kind, a, b, d, opts) {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...v);
  const rot = [Math.atan2(-v[1], v[2]), Math.asin(v[0] / len), 0]; // turns the cylinder's Z onto the line
  return part(kind, 'cylinder', [d, d, len], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], { ...opts, rot });
}

/**
 * A ringfort's core: an armoured block under a glowing belt, a cap above and below, sensor eyes on its faces, and a
 * spoke out to each of its three pylons. Its mounts are its two rings round it (`size`: a share of its radius; the
 * inner turning one way, the outer the other, each started a quarter turn off its gap so the two gaps line up 9 s in)
 * and its pylons, between the rings, tipped up and down out of its middle plane by turns. Flat, both rings lie in that
 * plane; crossed, the outer one stands across it. Its rings, pylons and turrets are parts, so it is sized by its outer
 * ring (`reach`), not by its own parts.
 */
function ringfortDesign(r) {
  const crossed = r.chance(0.5);
  const C = r.range(0.28, 0.32), H = C * 0.8;
  const parts = [
    part('hull', 'chamfer', [C * 2, H * 2, C * 2], [0, 0, 0]),
    part('tower', 'chamfer', [C * 1.1, H * 0.45, C * 1.1], [0, H * 1.2, 0], { material: 'accent' }),
    part('tower', 'chamfer', [C * 1.1, H * 0.45, C * 1.1], [0, -H * 1.2, 0], { material: 'accent' }),
    part('belt', 'box', [C * 2 + 0.02, H * 0.16, C * 2 + 0.02], [0, 0, 0], { material: 'glow' }),
    part('band', 'chamfer', [C * 2 + 0.03, H * 0.4, C * 2 + 0.03], [0, H * 0.6, 0], { material: 'dark' }),
    part('band', 'chamfer', [C * 2 + 0.03, H * 0.4, C * 2 + 0.03], [0, -H * 0.6, 0], { material: 'dark' }),
  ];
  for (const [x, z] of [[0, -1], [0, 1], [1, 0]]) parts.push(eye(0.08, [x * (C + 0.012), H * 0.45, z * (C + 0.012)], { rot: [0, x === 0 ? 0 : Math.PI / 2, 0], mirror: x > 0 }));
  const cannons = fortCannons(parts, C, H);
  const mounts = [
    { kind: 'ring', normal: [0, 1, 0], size: FORT_RINGS[0], turn: 1, spin: Math.PI / 2 },
    { kind: 'ring', normal: crossed ? [1, 0, 0] : [0, 1, 0], size: FORT_RINGS[1], turn: -1, spin: -Math.PI / 2 },
  ];
  for (let k = 0; k < 3; k++) { // round at 60°, 180° and 300°: the two up out of its plane a mirrored pair, the one down on its centre line
    const a = ((k + 0.5) / 3) * Math.PI * 2, e = FORT_PYLON_TILT * (k === 1 ? -1 : 1);
    const n = [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)];
    const at = n.map((v) => v * FORT_PYLON), from = n.map((v) => v * C);
    if (k < 2) parts.push(strut('spoke', from, at, 0.03, { material: 'dark', mirror: k === 0 }));
    mounts.push({ kind: 'pylon', pos: at, normal: n });
  }
  const drums = cannons.pivots.map(({ at }) => [...at, C * CANNON_DRUM, C * CANNON_DRUM, C * CANNON_DRUM]); // a hit on a drum is a hit on the core
  return { design: crossed ? 'crossed' : 'flat', parts, engines: [], guns: cannons.guns, boxes: [...hitBoxes(parts), ...drums], mounts, reach: 1, pivots: cannons.pivots };
}

/**
 * A ringfort core's flak cannon, one in each of its caps (the core's `C` and `H` as in ringfortDesign): an armoured
 * drum seated into the cap's face, banded dark as the core is, a wide barrel out of it along -Z reaching past the
 * cap's corners, and a glowing muzzle ring at the barrel's end. Each is a gun mount (FORT_CANNON_MOUNT; 0 the upper,
 * yawing about +Y, 1 the lower, about -Y) centred on its drum, which turns with it, its barrel and muzzle elevating:
 * no lower than its droop under its cap's face (the most whose barrel, its muzzle ring the widest of it, clears the
 * cap's corners). Pushed onto `parts`; returns `{ guns, pivots }`, its muzzles and its mounts. Its sizes are shares
 * of the core's, so it takes no draws.
 */
function fortCannons(parts, C, H) {
  const D = C * CANNON_DRUM, bore = C * CANNON_BORE, length = C * CANNON_LENGTH, barrel = D * 0.6 + length;
  const face = H * 1.425, corner = C * 0.55 * Math.SQRT2; // the cap's face (its centre H * 1.2 out, and half its height) and its corners' reach
  const droop = Math.atan((D * CANNON_SEAT - bore * 0.65) / corner);
  const guns = [], pivots = [];
  [1, -1].forEach((side, pivot) => {
    const centre = [0, side * (face + D * CANNON_SEAT), 0];
    const at = (dz) => [0, centre[1], -dz];
    parts.push(
      part('drum', 'sphere', [D * 2, D * 2, D * 2], centre, { pivot }),
      part('drumband', 'ring', [D * 2.04, D * 2.04, D * 0.2], centre, { rot: [Math.PI / 2, 0, 0], material: 'dark', pivot }),
      part('bore', 'cylinder', [bore, bore, length], at(D * 0.6 + length / 2), { material: 'dark', pivot, elevates: true }),
      part('muzzle', 'ring', [bore * 1.3, bore * 1.3, bore * 0.3], at(barrel), { material: 'glow', pivot, elevates: true }),
    );
    guns.push(at(barrel));
    pivots.push({ ...FORT_CANNON_MOUNT, at: centre, up: [0, side, 0], pitch: [-droop, 90 * DEG], kick: D * 0.3, guns: [pivot] });
  });
  return { guns, pivots };
}

/**
 * A ringfort's ring: a band of straight sections round its axis (+Y), its gap (the quarter round its own -Z) dark and
 * the rest lit along their outer faces; ribbed, a rib of accent stands at each joint from its gap's edges round. Its
 * hit shape is the sections' boxes, each turned to lie along the band. Its mounts are four turrets spread along the
 * lit three quarters, facing out and tipped toward one face or the other by turns, each firing within RING_CONE of
 * that. The sections round one side are the other side's, mirrored.
 */
function ringDesign(r) {
  const H = r.range(0.2, 0.24), T = 0.045, ribbed = r.chance(0.5);
  const step = (Math.PI * 2) / RING_SECTIONS, chord = 2 * Math.sin(step / 2) * 1.02;
  const parts = [], boxes = [];
  const round = (a, out) => [Math.sin(a) * out, 0, -Math.cos(a) * out];
  for (let k = 0; k <= RING_SECTIONS / 2; k++) { // from the gap's middle round to the far side, the rest mirrored
    const a = k * step, gap = a < RING_GAP, rot = [0, -a, 0], mirror = k > 0 && k < RING_SECTIONS / 2;
    parts.push(part('band', 'chamfer', [chord, H, T], round(a, 1), { rot, mirror, material: gap ? 'dark' : 'body' }));
    for (const s of mirror ? [1, -1] : [1]) boxes.push([...round(s * a, 1), chord / 2, H / 2, T / 2, -s * a]);
    if (!gap) parts.push(part('eye', 'box', [chord * 0.6, H * 0.12, 0.01], round(a, 1 + T / 2), { rot, mirror, material: 'glow' }));
    const joint = a + step / 2;
    if (ribbed && joint > RING_GAP && joint < Math.PI) parts.push(part('rib', 'chamfer', [0.015, H * 1.12, T * 1.5], round(joint, 1), { rot: [0, -joint, 0], mirror: true, material: 'accent' }));
  }
  const mounts = [];
  for (let j = 0; j < 4; j++) {
    const a = RING_GAP + (2 * Math.PI - 2 * RING_GAP) * ((j + 0.5) / 4), side = j % 2 === 0 ? 1 : -1;
    const out = round(a, 1 + T / 2);
    mounts.push({
      kind: 'turret', pos: [out[0], side * H * 0.25, out[2]], cone: RING_CONE,
      normal: [Math.sin(a) * Math.cos(RING_TILT), side * Math.sin(RING_TILT), -Math.cos(a) * Math.cos(RING_TILT)],
    });
  }
  return { design: ribbed ? 'ribbed' : 'plated', parts, engines: [], guns: [], boxes, mounts };
}

/**
 * A ringfort's shield pylon, its top (+Y) out along its spoke, on a foot: a mast wound with coils under a glowing
 * emitter (a coil), or a cage of four posts round a glowing core under a cap (a lantern).
 */
function pylonDesign(r) {
  const tall = r.range(1.5, 1.8), coil = r.chance(0.5);
  const parts = [part('foot', 'chamfer', [1.1, 0.35, 1.1], [0, -tall / 2, 0], { material: 'dark' })];
  if (coil) {
    parts.push(part('mast', 'cylinder', [0.4, 0.4, tall], [0, 0, 0], { rot: UPRIGHT }), spot(0.7, [0, tall / 2 + 0.25, 0]));
    for (let k = 0; k < 3; k++) parts.push(part('coil', 'ring', [0.95 - k * 0.15, 0.95 - k * 0.15, 0.14], [0, -tall * 0.25 + k * tall * 0.22, 0], { rot: UPRIGHT, material: 'accent' }));
  } else {
    parts.push(spot(0.8, [0, 0.1, 0]), part('cap', 'chamfer', [1, 0.25, 1], [0, tall / 2, 0], { material: 'accent' }));
    for (const z of [-0.38, 0.38]) parts.push(part('post', 'cylinder', [0.14, 0.14, tall], [0.38, 0, z], { rot: UPRIGHT, mirror: true }));
  }
  return { design: coil ? 'coil' : 'lantern', parts, engines: [], guns: [] };
}

// ---------- the ovarch and its parts ----------

const OVARCH_PLATES = [[0, 1, -0.6], [0, 1, 0.6], [1, 0.15, 0], [-1, 0.15, 0]]; // its plates: on its back fore and aft, and on each flank
/** The distinct orderings of a triple. */
const permutations = ([x, y, z]) => [...new Map([[x, y, z], [x, z, y], [y, x, z], [y, z, x], [z, x, y], [z, y, x]].map((p) => [p.join(), p])).values()];
/**
 * An ovarch's body boxes, as shares of an ellipsoid's half-axes: each shape's corner lies on its skin or just off it,
 * and each is taken in every ordering of its axes (22 boxes), then grown by BODY_FILL, so together they fill it, reaching
 * a little past its skin where they meet it, as a box hull does over any curved hull.
 */
const BODY_BOXES = [[0.85, 0.37, 0.37], [0.69, 0.69, 0.2], [Math.sqrt(1 / 3), Math.sqrt(1 / 3), Math.sqrt(1 / 3)], [0.78, 0.5, 0.3], [0.93, 0.26, 0.26], [0.64, 0.57, 0.5]];
const BODY_FILL = 1.08;
const ellipsoidBoxes = (at, [a, b, c]) => BODY_BOXES.flatMap(permutations).map(([x, y, z]) => [...at, a * x * BODY_FILL, b * y * BODY_FILL, c * z * BODY_FILL]);

/** The point `lift` times out on the ellipsoid `half` at `at`, `roll` round its length (0: its right, PI / 2: its top) and `along` it (-1: its nose end, 1: its rear). */
const onSkin = (at, [a, b, c], roll, along, lift = 1) => {
  const out = Math.sqrt(Math.max(0, 1 - along * along));
  return [at[0] + Math.cos(roll) * a * out * lift, at[1] + Math.sin(roll) * b * out * lift, at[2] + along * c * lift];
};

/**
 * An ovarch: a queen. A small head low at the front, jaws parted on a glowing maw (its gun point; its lower jaw
 * `hinged`, to gape), brow eyes and mandibles; a thorax in overlapping bands of carapace with a ridge of spines, six
 * legs folded under it; and behind, its egg sac, the bulk of it: a see-through skin over a lit core and its eggs, veined
 * in four arcs that `swells`. Each arc is fed by a duct from one of its glands (`feed`: the fore one on its back the
 * sac's top, the aft one its underside, the flanks its sides). Egg clusters under its tail, where it lays from, and
 * tendrils that sway. Its sac is slung low, or trails behind it.
 *
 * Its mounts are four carapace plates, on its back fore and aft and on each flank, each where the line out from its
 * middle meets its thorax and facing out of it there, then a gland `under` each plate at the same place. Its hit shape
 * is boxes filling its thorax and its sac (ellipsoidBoxes) and one in its head; its plates and glands stand out of them.
 */
function ovarchDesign(r) {
  const slung = r.chance(0.5);
  const thorax = [r.range(1.1, 1.2), r.range(0.9, 1.0), r.range(1.3, 1.4)], [a, b, c] = thorax;
  const sacHalf = slung ? [1.3, 1.17, 1.34] : [1.16, 1.04, 1.55]; // the biggest thing about it
  const sac = slung ? [0, -b * 0.34, c * 0.5 + 1.17] : [0, -b * 0.06, c * 0.5 + 1.42];
  const reach = Math.hypot(Math.abs(sac[1]) + sacHalf[1] * 0.6, sac[2] + sacHalf[2]); // its size: its tail (its tendrils trail past it)
  const head = [0, -0.14, -c - 0.12], headHalf = [0.62, 0.48, 0.62];
  const maw = [0, -0.2, head[2] - headHalf[2] * 0.9];
  const hinge = [0, -0.42, head[2] - 0.1];
  const horn = { material: 'chitin' }, seam = { material: 'dark' }, limb = { material: 'accent' };
  const skin = { material: 'membrane', swells: true }, rib = { material: 'accent', swells: true };

  const parts = [
    part('hull', 'sphere', [a * 2, b * 2, c * 2], [0, 0, 0]),
    part('hull', 'sphere', headHalf.map((h) => h * 2), head),
    part('crown', 'sphere', [1.02, 0.5, 0.92], [0, head[1] + 0.3, head[2] + 0.05], horn),
    spot(0.34, [0, -0.18, head[2] - headHalf[2] + 0.12]), // the throat's light, deep in its jaws
    part('gullet', 'ring', [0.7, 0.55, 0.16], [0, -0.18, head[2] - headHalf[2] + 0.02], seam),
  ];
  // Brow eyes in two rows, the mandibles over its maw, and the upper jaw's teeth.
  for (const [x, y, z, d] of [[0.26, 0.14, -0.53, 0.15], [0.44, 0.08, -0.4, 0.11], [0.54, -0.04, -0.24, 0.08]]) parts.push(spot(d, [x, head[1] + y, head[2] + z], { mirror: true }));
  parts.push(tube('mandible', [[0.46, -0.28, head[2] - 0.2], [0.66, -0.3, head[2] - 0.68], [0.45, -0.3, head[2] - 1.0], [0.14, -0.28, head[2] - 1.12]], 0.2, 0.15, { ...horn, mirror: true }));
  parts.push(part('jaw', 'cone', [0.62, 0.24, 0.5], [0, -0.02, maw[2] + 0.12], horn));
  for (const x of [0.1, 0.24]) parts.push(part('tooth', 'cone', [0.07, 0.07, 0.24], [x, -0.14, maw[2] + 0.02], { rot: [-1.2, 0, 0], mirror: true, ...horn }));
  // The lower jaw and its own two fangs, on the hinge.
  parts.push(part('jaw', 'sphere', [0.66, 0.2, 0.74], [0, -0.46, head[2] - 0.42], { hinged: true, ...horn }));
  parts.push(tube('fang', [[0.3, -0.46, head[2] - 0.45], [0.34, -0.4, head[2] - 0.85], [0.14, -0.3, head[2] - 0.98]], 0.12, 0.1, { hinged: true, mirror: true, ...horn }));
  for (const x of [0.08, 0.2]) parts.push(part('tooth', 'cone', [0.06, 0.06, 0.2], [x, -0.33, head[2] - 0.66], { rot: [1.2, 0, 0], mirror: true, hinged: true, ...horn }));

  // The carapace: bands over its back, each lifting a little over the one behind it, a dark seam along its rear edge.
  const bands = [[-0.96, -0.55], [-0.62, -0.18], [-0.26, 0.22], [0.14, 0.62], [0.54, 0.93]];
  bands.forEach(([from, to], k) => {
    const lift = 1.085 - k * 0.012;
    parts.push(shell('carapace', [a * 2 * lift, b * 2 * lift, c * 2 * lift], [0, 0.03, 0], [Math.PI - 0.12, Math.PI + 0.24, Math.acos(to), Math.acos(from) - Math.acos(to)], horn));
    const edge = [-0.1, 0.25, 0.5, 0.75, 1.1].map((t) => onSkin([0, 0.03, 0], thorax, Math.PI * t, to, lift + 0.01));
    parts.push(tube('seam', edge, 0.07, 1, seam));
  });
  for (const [along, tall] of [[-0.72, 0.34], [-0.38, 0.46], [0, 0.52], [0.38, 0.46], [0.72, 0.34]]) {
    const [, y, z] = onSkin([0, 0.03, 0], thorax, Math.PI / 2, along, 1.1);
    parts.push(part('spine', 'cone', [0.15, 0.2, tall], [0, y + tall * 0.32, z + tall * 0.2], { rot: [Math.PI * 0.68, 0, 0], ...horn }));
  }
  // Three pairs of legs folded under it, jointed, ending in claws.
  for (const [along, sweep] of [[-0.55, -0.55], [-0.05, 0.05], [0.45, 0.6]]) {
    const hip = onSkin([0, 0, 0], thorax, -0.85, along, 0.92);
    const knee = [hip[0] + 0.52, hip[1] - 0.2, hip[2] + sweep * 0.5];
    parts.push(tube('leg', [hip, knee, [knee[0] - 0.02, knee[1] - 0.55, knee[2] + sweep * 0.3], [knee[0] - 0.2, knee[1] - 0.86, knee[2] + sweep * 0.55]], 0.2, 0.2, { ...limb, mirror: true }));
    parts.push(part('joint', 'sphere', [0.24, 0.24, 0.24], knee, { mirror: true, ...horn }));
  }

  // The sac: a lit core and its clutch of eggs inside a see-through skin, ringed where it joins and where it ends.
  parts.push(part('sac', 'sphere', sacHalf.map((h) => h * 2), sac, skin));
  parts.push(part('core', 'sphere', sacHalf.map((h) => h * 0.78), sac, { material: 'glow', swells: true }));
  for (let k = 0; k < 9; k++) {
    const roll = -1.35 + ((k * 2.4) % 2.7), along = -0.55 + (k / 8) * 1.3, size = r.range(0.2, 0.3);
    parts.push(part('egg', 'sphere', [size, size * 0.9, size * 1.25], onSkin(sac, sacHalf, roll, along, r.range(0.55, 0.72)), { material: 'chitin', swells: true, mirror: true }));
  }
  for (const along of [-0.45, 0.62]) {
    const hoop = Array.from({ length: 13 }, (_, k) => onSkin(sac, sacHalf, (k / 12) * Math.PI * 2, along, 1.012));
    parts.push(tube('rib', hoop, 0.07, 1, rib));
  }
  // Its four arcs of veins: top, underside, right and left, the fore and aft glands' and each flank's.
  for (const [k, roll] of [Math.PI / 2, -Math.PI / 2, 0, Math.PI].entries()) {
    const lit = { material: 'glow', feed: k, swells: true };
    const run = (off, from, to) => Array.from({ length: 6 }, (_, i) => {
      const t = i / 5;
      return onSkin(sac, sacHalf, roll + off * Math.sin(Math.PI * Math.min(1, t * 1.3)), from + (to - from) * t, 1.025);
    });
    parts.push(tube('vein', run(0, -0.55, 0.93), 0.17, 0.35, lit));
    for (const side of [-1, 1]) parts.push(tube('vein', run(side * 0.55, -0.45, 0.62), 0.11, 0.3, lit));
  }
  // Each gland's duct, over the skin from its mount back to its arc's root.
  const root = (roll) => onSkin(sac, sacHalf, roll, -0.55, 1.03);
  const back = (x, along) => { // a point over its carapace, `x` to the side
    const lift = 1.13, z = along * c;
    return [x, b * lift * Math.sqrt(Math.max(0.05, 1 - (x / (a * lift)) ** 2 - (along / lift) ** 2)) + 0.03, z];
  };
  for (const side of [-1, 1]) {
    parts.push(tube('duct', [back(side * 0.16, -0.45), back(side * 0.56, -0.05), back(side * 0.6, 0.45), back(side * 0.34, 0.85), root(Math.PI / 2 - side * 0.25)], 0.13, 0.8, { material: 'glow', feed: 0 }));
    parts.push(tube('duct', [back(side * 0.14, 0.45), back(side * 0.14, 0.78), [side * 0.3, b * 0.35, c * 1.05], root(-Math.PI / 2 - side * 1.1)], 0.11, 0.8, { material: 'glow', feed: 1 }));
  }
  for (const [k, side] of [[2, 1], [3, -1]]) {
    const flank = (roll, along) => onSkin([0, 0, 0], thorax, roll, along, 1.07);
    const roll = side > 0 ? 0 : Math.PI;
    for (const off of [-0.26, 0.3].map((v) => v * side)) parts.push(tube('duct', [flank(roll + off * 0.5, 0), flank(roll + off, 0.45), flank(roll + off, 0.8), root(roll + off)], 0.13, 0.8, { material: 'glow', feed: k }));
  }

  // Egg clusters under its tail, where it lays from, their light showing through.
  for (let k = 0; k < 6; k++) {
    const size = r.range(0.22, 0.34), at = onSkin(sac, sacHalf, -Math.PI / 2 + r.range(0.12, 0.85), r.range(0.3, 0.75), 1.03);
    parts.push(part('clutch', 'sphere', [size, size, size * 1.2], at, { mirror: true, swells: true, ...horn }));
    if (k % 3 === 0) parts.push(spot(size * 0.45, [at[0], at[1] - size * 0.5, at[2]], { mirror: true, swells: true }));
  }
  // Tendrils trailing from the tail, each swaying about its root.
  const tendrils = [[0.62, -0.5], [-0.62, -0.5], [0.34, 0.45], [-0.34, 0.45]].map(([x, y]) => onSkin(sac, sacHalf, Math.atan2(y, x), 0.66, 0.96));
  const lengths = [r.range(1.5, 1.9), r.range(1.5, 1.9)]; // the lower pair's, the upper's
  tendrils.forEach(([x, y, z], k) => {
    const out = Math.sign(x), drop = k < 2 ? -0.7 : 0.3, length = lengths[k >> 1];
    parts.push(tube('tendril', [[x, y, z], [x + out * 0.34, y + drop * 0.3, z + length * 0.4], [x + out * 0.2, y + drop * 0.85, z + length * 0.7], [x + out * 0.42, y + drop, z + length]], 0.2, 0.12, { ...limb, tendril: k }));
    parts.push(spot(0.09, [x + out * 0.42, y + drop, z + length], { tendril: k }));
  });

  const mounts = OVARCH_PLATES.map((dir) => {
    const k = 1 / Math.hypot(dir[0] / a, dir[1] / b, dir[2] / c), pos = dir.map((v) => v * k);
    const n = [pos[0] / (a * a), pos[1] / (b * b), pos[2] / (c * c)], len = Math.hypot(...n);
    return { kind: 'plate', pos, normal: n.map((v) => v / len) };
  });
  mounts.push(...mounts.map((m, k) => ({ kind: 'gland', pos: m.pos, normal: m.normal, under: k })));
  const boxes = [...ellipsoidBoxes([0, 0, 0], thorax), ...ellipsoidBoxes(sac, sacHalf), [...head, ...headHalf.map((h) => h * Math.sqrt(1 / 3) * BODY_FILL)]];
  return { design: slung ? 'slung' : 'trailing', parts, engines: [], guns: [maw], boxes, mounts, sac, hinge, tendrils, reach };
}

/**
 * An ovarch's carapace plate, its top (+Y) facing out of the body: a heavy scute in three overlapping leaves, seamed,
 * scarred, ridged or studded, on a rim, the glow of the gland under it showing round its edge.
 */
function plateDesign(r) {
  const ridged = r.chance(0.5);
  const horn = { material: 'chitin' }, seam = { material: 'dark' }, rim = { material: 'accent' };
  const parts = [
    part('shell', 'sphere', [1.9, 0.6, 2], [0, -0.02, 0], horn),
    part('leaf', 'sphere', [1.55, 0.5, 1.05], [0, 0.14, 0.42], horn), // overlapping toward its rear…
    part('leaf', 'sphere', [1.3, 0.42, 0.72], [0, 0.16, -0.55], horn), // …and a lip at its front
    part('rim', 'ring', [2, 2, 0.16], [0, -0.1, 0], { rot: UPRIGHT, ...rim }),
    part('core', 'disc', [2.2, 2.2, 0.01], [0, -0.22, 0], { rot: UPRIGHT, material: 'glow' }),
    tube('seam', [[-0.72, 0.21, 0.05], [-0.3, 0.33, -0.06], [0.3, 0.33, -0.06], [0.72, 0.21, 0.05]], 0.06, 1, seam),
    tube('seam', [[-0.55, 0.19, -0.42], [0, 0.34, -0.3], [0.55, 0.19, -0.42]], 0.06, 1, seam),
  ];
  // Its scars: short gouges, no two alike.
  for (let k = 0; k < 2; k++) {
    const x = r.range(0.12, 0.55), z = r.range(-0.1, 0.75), turn = r.range(-1, 1); // mirrored, as an enemy's every part is
    parts.push(part('scar', 'box', [0.05, 0.05, r.range(0.2, 0.42)], [x, 0.37 - 0.12 * x * x, z], { rot: [0, turn, 0], mirror: true, ...seam }));
  }
  if (ridged) for (const x of [0, 0.44]) parts.push(tube('ridge', [[x, 0.14, -0.72], [x * 1.15, 0.45 - x * 0.2, 0.05], [x, 0.2, 0.86]], 0.15, 0.5, { mirror: x > 0, ...rim }));
  else for (const [x, z] of [[0, 0.1], [0.46, 0.38], [0.46, -0.24], [0, 0.62]]) parts.push(part('stud', 'cone', [0.2, 0.2, 0.34], [x, 0.38 - x * 0.2, z], { rot: [Math.PI * 0.62, 0, 0], mirror: x > 0, ...rim }));
  return { design: ridged ? 'ridged' : 'studded', parts, engines: [], guns: [] };
}

/**
 * A Reaver's scrap plate, its top (+Y) facing out of the hull it is bolted to: a slab of Hegemony graphite torn from a
 * wreck, its edge bent or cut square, bolted down at its corners, a hazard bar across it.
 */
function scrapDesign(r) {
  const bent = r.chance(0.5);
  const parts = [
    part('slab', 'chamfer', [2, 0.24, 1.5], [0, 0, 0], { material: 'scrap', taper: bent ? [0.8, 1] : [1, 1] }),
    part('bar', 'box', [1.6, 0.04, 0.16], [0, 0.13, 0], { material: 'accent' }),
  ];
  for (const z of [-0.55, 0.55]) parts.push(part('bolt', 'sphere', [0.14, 0.1, 0.14], [0.8, 0.13, z], { mirror: true, material: 'dark' }));
  return { design: bent ? 'bent' : 'square', parts, engines: [], guns: [] };
}

/**
 * An ovarch's gland, its top facing out: an organ in a collar of flesh, its light under a see-through cap, held down by
 * four cords: one swollen bulb with three small lights round it, or a cluster of four lobes round a smaller one.
 */
export function glandDesign(r) {
  const bulb = r.chance(0.5);
  const parts = [
    part('lip', 'ring', [1.7, 1.7, 0.36], [0, -0.28, 0], { rot: UPRIGHT, material: 'accent' }),
    part('cap', 'sphere', [1.45, 1.1, 1.45], [0, 0.02, 0], { material: 'membrane' }),
  ];
  for (const turn of [0.79, -0.79, 2.36, -2.36]) {
    const at = (d, y) => [Math.sin(turn) * d, y, Math.cos(turn) * d];
    parts.push(tube('cord', [at(1, -0.3), at(0.72, 0.32), at(0.2, 0.55)], 0.13, 0.4, { material: 'chitin' }));
  }
  if (bulb) {
    parts.push(spot(0.92, [0, 0, 0]), spot(0.28, [0, -0.2, 0.9]));
    parts.push(spot(0.28, [Math.sin((2 * Math.PI) / 3) * 0.9, -0.2, Math.cos((2 * Math.PI) / 3) * 0.9], { mirror: true }));
  } else {
    parts.push(spot(0.52, [0, 0.1, 0]), spot(0.44, [0, -0.05, 0.42]), spot(0.44, [0, -0.05, -0.42]), spot(0.44, [0.42, -0.05, 0], { mirror: true }));
  }
  return { design: bulb ? 'bulb' : 'cluster', parts, engines: [], guns: [] };
}

// ---------- the maelstrom and its parts ----------

const MAEL_ARCS = 3;                        // a maelstrom's hull: this many arcs round its core…
const MAEL_ARC = (80 * Math.PI) / 180;      // …each this long, the gaps between them the rest…
const MAEL_SECTIONS = 8;                    // …in this many straight sections…
const MAEL_RING = 0.85;                     // …at this share of its radius
const MAEL_GUN = (28 * Math.PI) / 180;      // its turrets stand this far either side of an arc's middle…
export const MAEL_TURRET = 0.056;           // …this big, as a share of its radius (they are turrets of a ship this size)
const MAEL_DISC = [0.17, 0.23, 0.29, 0.35, 0.42]; // its accretion disc's rings, out from the core

/** A point at angle `a` round the upright axis from -Z (toward +X), `r` out, `y` up. */
const roundAt = (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r];

/**
 * A maelstrom: a captive black hole (a black sphere in a thin glowing photon ring) at the heart of an accretion disc
 * of glowing and dark rings lying in its middle plane, turning (`turns`), knots of light riding it; round it three
 * hull arcs (MAEL_ARCS, each MAEL_ARC long) joined to the disc by dark spokes ending in glowing containment emitters.
 * A crown's arcs are each one broad band lined with lit windows; a rail's two narrower bands one over the other,
 * ribbed between. Its mounts: on each arc a turret on its top face and one on its bottom, MAEL_GUN either side of its
 * middle, each firing at a player on its side of the ring's plane, and a containment clamp (its guard) on its outer
 * face at its middle, facing out. Its hit shape is the arcs' sections, each turned along its arc, and a box round the
 * core; its spokes and disc are not hit. Sized by its ring (`reach`).
 */
function maelstromDesign(r) {
  const crown = r.chance(0.5);
  const T = 0.07, H = crown ? 0.12 : 0.14, top = H / 2; // an arc's thickness and height
  const parts = [
    part('core', 'sphere', [0.2, 0.2, 0.2], [0, 0, 0], { material: 'dark' }),
    part('halo', 'ring', [0.27, 0.27, 0.012], [0, 0, 0], { rot: UPRIGHT, material: 'glow' }),
    part('halo', 'ring', [0.25, 0.25, 0.008], [0, 0, 0], { material: 'glow' }),
  ];
  MAEL_DISC.forEach((d, k) => parts.push(part('disc', 'ring', [d * 2, d * 2, 0.03 - k * 0.003], [0, 0, 0], { rot: UPRIGHT, material: k % 2 ? 'accent' : 'glow', turns: true })));
  for (let k = 0; k < 7; k++) parts.push(part('knot', 'sphere', [0.03, 0.015, 0.05], roundAt((k / 7) * Math.PI * 2, 0.2 + (k % 3) * 0.08), { rot: [0, -(k / 7) * Math.PI * 2, 0], material: 'glow', turns: true }));
  const boxes = [[0, 0, 0, 0.12, 0.12, 0.12]];
  const mounts = [];
  const step = MAEL_ARC / MAEL_SECTIONS, chord = 2 * Math.sin(step / 2) * MAEL_RING * 1.02;
  for (let k = 0; k < MAEL_ARCS; k++) {
    const mid = (k / MAEL_ARCS) * Math.PI * 2;
    for (let j = 0; j < MAEL_SECTIONS; j++) {
      const a = mid - MAEL_ARC / 2 + (j + 0.5) * step, rot = [0, -a, 0];
      if (crown) {
        parts.push(part('hull', 'chamfer', [chord, H, T], roundAt(a, MAEL_RING), { rot }));
        parts.push(part('eye', 'box', [chord * 0.55, H * 0.14, 0.006], roundAt(a, MAEL_RING + T / 2), { rot, material: 'glow' }));
      } else {
        for (const y of [-0.045, 0.045]) parts.push(part('hull', 'chamfer', [chord, 0.05, T], roundAt(a, MAEL_RING, y), { rot }));
        parts.push(part('rib', 'chamfer', [0.015, 0.06, T * 0.7], roundAt(a - step / 2, MAEL_RING), { rot, material: 'accent' }));
        parts.push(part('eye', 'box', [chord * 0.7, 0.012, 0.006], roundAt(a, MAEL_RING + T * 0.3), { rot, material: 'glow' }));
      }
      boxes.push([...roundAt(a, MAEL_RING), chord / 2, top, T / 2, -a]);
    }
    for (const end of [-1, 1]) parts.push(part('cap', 'chamfer', [0.03, H * 1.15, T * 1.3], roundAt(mid + end * MAEL_ARC / 2, MAEL_RING), { rot: [0, -mid - end * MAEL_ARC / 2, 0], material: 'accent' }));
    parts.push(strut('spoke', roundAt(mid, 0.44), roundAt(mid, MAEL_RING - T / 2), 0.025, { material: 'dark' }));
    parts.push(spot(0.045, roundAt(mid, 0.45)));
    mounts.push(
      { kind: 'turret', pos: roundAt(mid - MAEL_GUN, MAEL_RING, top), normal: [0, 1, 0], size: MAEL_TURRET },
      { kind: 'turret', pos: roundAt(mid + MAEL_GUN, MAEL_RING, -top), normal: [0, -1, 0], size: MAEL_TURRET },
      { kind: 'clamp', pos: roundAt(mid, MAEL_RING + T / 2), normal: roundAt(mid, 1) },
    );
  }
  return { design: crown ? 'crown' : 'rail', parts, engines: [], guns: [], boxes, mounts, reach: 1 };
}

/**
 * A maelstrom's containment clamp, its top (+Y) facing out from its arc: a heavy block clamping a glowing coil
 * between two jaws (a vice), or three prongs leaning in round a glowing lens on a collar (a lattice).
 */
function clampDesign(r) {
  const vice = r.chance(0.5);
  const parts = [part('base', 'chamfer', [1.6, 0.35, 1.3], [0, -0.5, 0], { material: 'dark' })];
  if (vice) {
    parts.push(part('jaw', 'chamfer', [0.35, 1.0, 1.1], [0.55, 0, 0], { mirror: true, taper: [0.8, 0.8] }));
    parts.push(part('coil', 'cylinder', [0.5, 0.5, 0.9], [0, 0, 0], { material: 'glow' }));
    for (const z of [-0.3, 0, 0.3]) parts.push(part('band', 'ring', [0.6, 0.6, 0.08], [0, 0, z], { material: 'accent' }));
  } else {
    parts.push(part('collar', 'ring', [1.3, 1.3, 0.25], [0, -0.3, 0], { rot: UPRIGHT, material: 'accent' }), spot(0.6, [0, 0.05, 0]));
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      parts.push(part('prong', 'cone', [0.22, 0.22, 1.0], [Math.sin(a) * 0.5, 0.1, -Math.cos(a) * 0.5], { rot: [-Math.PI / 2 + 0.35 * Math.cos(a), 0, 0.35 * Math.sin(a)], material: 'body' }));
    }
  }
  return { design: vice ? 'vice' : 'lattice', parts, engines: [], guns: [] };
}

/**
 * A reflector (a mirror plate), its face (+Y) out from what it is mounted on, its width along X and its height along Z:
 * a tall pane, twice as high as it is wide. A pale mirror on a dark backing, its top and bottom edges lit (a pane),
 * or a mirror set in a frame with a light at each corner (framed). Its hit shape is one flat box round it, and its
 * radius is its half-diagonal (its `reach`), so its mount's share sizes the mirror itself.
 */
function reflectorDesign(r) {
  const framed = r.chance(0.5);
  const W = PLATE_W, H = 2 * PLATE_W;
  const parts = [part('backing', 'chamfer', [W * 0.92, 0.14, H * 0.92], [0, -0.08, 0], { material: 'dark' })];
  if (framed) {
    parts.push(part('mirror', 'box', [W * 0.9, 0.08, H * 0.9], [0, 0, 0], { material: 'accent' }));
    parts.push(part('frame', 'chamfer', [0.16, 0.18, H], [W / 2 - 0.08, 0.02, 0], { mirror: true }));
    for (const z of [-1, 1]) parts.push(part('frame', 'chamfer', [W, 0.18, 0.16], [0, 0.02, z * (H / 2 - 0.08)]));
    for (const z of [-1, 1]) parts.push(spot(0.14, [W / 2 - 0.08, 0.12, z * (H / 2 - 0.08)], { mirror: true }));
  } else {
    parts.push(part('mirror', 'chamfer', [W, 0.1, H], [0, 0, 0], { material: 'accent' }));
    for (const z of [-1, 1]) parts.push(part('edge', 'box', [W * 0.94, 0.03, 0.06], [0, 0.06, z * (H / 2 - 0.04)], { material: 'glow' }));
  }
  return { design: framed ? 'framed' : 'pane', parts, engines: [], guns: [], boxes: [[0, -0.02, 0, W / 2 + 0.02, 0.12, H / 2 + 0.02]], reach: Math.hypot(W / 2, H / 2) };
}

// ---------- the prism ----------

const PLATE_W = 2;                   // a reflector's width in its own units (its height twice that)
const PRISM_APOTHEM = Math.sqrt(3) / 2; // its hexagonal column's centre to a facet (its corners 1 out, a facet 1 wide)
const PRISM_HALF = 1.2;              // its column's half height
const PRISM_TOP = 1.4, PRISM_FOOT = 1.1; // the heights of its points above and below the column
const PRISM_REACH = PRISM_HALF + PRISM_TOP; // its top point's tip, the farthest of it from its centre
const PRISM_FACETS = [0, Math.PI / 3, -Math.PI / 3]; // its front facets: -Z, turned this far about its upright axis
const PRISM_MIRROR = 0.85;           // a mirror plate covers this much of its facet's width (and, twice as tall, 71% of the column's height)
const HEX = Math.PI / 6;             // a six-sided part turned this far about its axis has a facet facing -Z
const hexPoint = (down) => [down ? -Math.PI / 2 : Math.PI / 2, 0, HEX]; // a six-sided cone stood up (or down), a facet to the front

/** A point's hit shape: three stacked boxes, each inside the slab of the point it covers. */
function pointBoxes(from, height, sign) {
  return [0, 1, 2].map((k) => {
    const ring = 1 - (k + 0.5) / 3, half = ring * 0.7; // its corner radius at the slab's middle, a square inside it
    return [0, sign * (from + (height * (k + 0.5)) / 3), 0, half, height / 6, half];
  });
}

/**
 * A hexagonal crystal standing upright, drawn faceted: a six-sided column `half` high either side of its middle, a
 * six-sided point `top` high above it and one `foot` high below, and a glowing core band round its middle. Its hit
 * shape: its column as three boxes turned 0° and 60° either way (their union is the hexagon), and its points as
 * stacked boxes. A prism's body, and its shards'.
 */
function crystal(half, top, foot) {
  return {
    parts: [
      part('hull', 'cylinder', [2, 2, 2 * half], [0, 0, 0], { sides: 6, rot: [-Math.PI / 2, 0, HEX] }),
      part('hull', 'cone', [2, 2, top], [0, half + top / 2, 0], { sides: 6, rot: hexPoint(false) }),
      part('hull', 'cone', [2, 2, foot], [0, -half - foot / 2, 0], { sides: 6, rot: hexPoint(true) }),
      part('core', 'cylinder', [2.06, 2.06, 0.22], [0, 0, 0], { sides: 6, rot: [-Math.PI / 2, 0, HEX], material: 'glow' }),
    ],
    boxes: [
      ...PRISM_FACETS.map((a) => [0, 0, 0, 0.5, half, PRISM_APOTHEM, a]),
      ...pointBoxes(half, top, 1),
      ...pointBoxes(half, foot, -1),
    ],
  };
}

/**
 * A prism: a tall hexagonal crystal standing upright (see crystal, which gives its hit shape), and a belt of crystal
 * spurs: at the six edges below its middle (spurred), or a crown of three round its top point over its back facets
 * (crowned). Its emitter (its lance's) is on its front facet, on its upright axis. Its mounts are three mirror plates,
 * one at the middle of each front facet (-Z, and 60° to either side), facing out and turned (`spin`) so each stands
 * up the column, sized (`size`) to cover PRISM_MIRROR of the facet's width.
 */
function prismDesign(r) {
  const crowned = r.chance(0.5);
  const { parts, boxes } = crystal(PRISM_HALF, PRISM_TOP, PRISM_FOOT);
  if (crowned) {
    for (const a of [Math.PI, (2 * Math.PI) / 3]) { // round its top point's base, over its three back facets
      parts.push(part('spur', 'cone', [0.3, 0.3, 0.9], [Math.sin(a) * 0.6, PRISM_HALF + 0.35, -Math.cos(a) * 0.6], { sides: 6, rot: [0, -a, 0], mirror: a !== Math.PI, material: 'dark' }));
    }
  } else {
    for (const a of [Math.PI / 6, Math.PI / 2, (5 * Math.PI) / 6]) { // at its edges (its corners), under its mirrors
      parts.push(part('spur', 'cone', [0.28, 0.28, 0.8], [Math.sin(a) * 1.15, -PRISM_HALF * 0.85, -Math.cos(a) * 1.15], { sides: 6, rot: [0, -a, 0], mirror: true, material: 'dark' }));
    }
  }
  const plate = (PRISM_MIRROR / PLATE_W) * Math.hypot(PLATE_W / 2, PLATE_W) / PRISM_REACH; // a plate's radius, as a share of the prism's
  const mounts = PRISM_FACETS.map((a) => {
    const normal = [-Math.sin(a), 0, -Math.cos(a)];
    return { kind: 'reflector', pos: normal.map((v) => v * PRISM_APOTHEM), normal, spin: a, size: plate };
  });
  return { design: crowned ? 'crowned' : 'spurred', parts, engines: [], guns: [], boxes, mounts, emitter: [0, 0, -PRISM_APOTHEM], reach: PRISM_REACH };
}

const SHARD_HALF = 0.7, SHARD_TOP = 1.1, SHARD_FOOT = 0.8; // a shard's column's half height and its points' heights

/**
 * A prism's shard: a squat hexagonal crystal (see crystal) with no mirrors, a spur jutting from its broken top on one
 * side or a second, smaller crystal grown from its foot. Its emitter is on its front facet, on its upright axis.
 */
function shardDesign(r) {
  const spur = r.chance(0.5);
  const { parts, boxes } = crystal(SHARD_HALF, SHARD_TOP, SHARD_FOOT);
  if (spur) parts.push(part('spur', 'cone', [0.5, 0.5, 1.2], [0.55, SHARD_HALF + 0.3, 0.2], { sides: 6, rot: [0, 0, -0.5], material: 'dark' }));
  else parts.push(part('spur', 'cone', [0.7, 0.7, 1.0], [-0.5, -SHARD_HALF - 0.2, 0.3], { sides: 6, rot: [Math.PI, 0, 0.6], material: 'dark' }));
  return { design: spur ? 'spur' : 'twin', parts, engines: [], guns: [], boxes, emitter: [0, 0, -PRISM_APOTHEM], reach: SHARD_HALF + SHARD_TOP };
}

/** A needlefin: a slim silver body, a tall dorsal fin and two swept side fins. (A shoal's fins draw instanced from it; see render/needlefins.js.) */
function needlefinDesign(r) {
  const L = r.range(2.6, 3.0);
  const parts = [
    part('body', 'chamfer', [0.45, 0.5, L], [0, 0, 0], { taper: [0.3, 0.4] }),
    part('fin', 'box', [0.04, 0.7, L * 0.45], [0, 0.45, 0.1], { material: 'accent' }),
    part('fin', 'box', [0.7, 0.04, L * 0.35], [0.4, -0.05, 0.25], { mirror: true, rot: [0, 0.5, 0], material: 'accent' }),
    eye(0.12, [0, 0.08, -L / 2 - 0.01]),
  ];
  return { design: 'needlefin', parts, engines: [], guns: [] };
}

/**
 * A barbshell: two smooth valves closed over glowing flesh, a row of lit eyes along the lips between them and spines
 * round the lower lip. The upper valve is `hinged` at the back, where tufts of byssus thread trail to whatever it
 * clamps to; its mouth (the gun point, where its barbs leave) is the front of the lips.
 */
function barbshellDesign(r) {
  const L = r.range(2.3, 2.7), W = L * r.range(0.85, 1), H = L * 0.3;
  const parts = [
    part('valve', 'sphere', [W, H, L], [0, -H * 0.3, 0]),
    part('valve', 'sphere', [W, H, L], [0, H * 0.3, 0], { hinged: true }),
    part('flesh', 'sphere', [W * 0.8, H * 0.7, L * 0.8], [0, 0, -L * 0.05], { material: 'glow' }),
  ];
  for (const a of [0.35, 0.8, 1.25]) {
    parts.push(part('spine', 'cone', [0.12, 0.12, 0.45], [(W / 2) * Math.sin(a), -H * 0.15, (-L / 2) * Math.cos(a)], { rot: [0, -a, 0], mirror: true, material: 'accent' }));
    parts.push(spot(0.1, [(W / 2 - 0.12) * Math.sin(a * 0.7), 0, (-L / 2 + 0.12) * Math.cos(a * 0.7)], { mirror: true }));
  }
  for (const x of [0, 0.2]) parts.push(part('byssus', 'cylinder', [0.1, 0.1, 0.8], [x * W, -H * 0.2, L * 0.55], { mirror: x > 0, material: 'dark' }));
  return { design: 'barbshell', parts, engines: [], guns: [[0, 0, -L / 2]], hinge: [0, H * 0.3, L * 0.45] };
}

/**
 * A veilwing: a broad glider, a slim body under swept wings spanning twice its length or more, a trailing tail, and
 * rows of markings along the wings (they flare before it rakes).
 */
function veilwingDesign(r) {
  const L = r.range(2.2, 2.6);
  const tip = (L * r.range(2.1, 2.4)) / 2; // half the span
  const parts = [
    part('body', 'chamfer', [0.5, 0.35, L], [0, 0, 0], { taper: [0.35, 0.5] }),
    plate('wing', [[0.2, -L * 0.3], [tip, L * 0.2], [tip - 0.25, L * 0.38], [0.2, L * 0.3]], 0.06, 0, { mirror: true }),
    part('tail', 'cone', [0.3, 0.12, L * 0.7], [0, 0, L * 0.8], { rot: [0, Math.PI, 0], material: 'accent' }),
    eye(0.2, [0, 0.12, -L / 2 - 0.01]),
  ];
  for (const k of [0.35, 0.6, 0.85]) parts.push(spot(0.14, [tip * k, 0.05, -L * 0.3 + (L * 0.5) * k], { mirror: true }));
  return { design: 'veilwing', parts, engines: [], guns: [] };
}

/**
 * A skimmer: a manta of flesh, a flat body under broad wings swept to their tips, two horn-like fins at its mouth, a
 * whip of a tail, eyes either side of the mouth (where its acid leaves) and glowing aqua veins (`vein`) branching out
 * along each wing: the Bloom's own look, whatever its type colour (its eyes').
 */
function skimmerDesign(r) {
  const L = r.range(1.9, 2.2), H = L * 0.22;
  const tip = (L * r.range(1.15, 1.35)) / 2 + 0.4; // half the span
  const sweep = r.range(0.15, 0.3); // how far back the tips sit, as a share of the length
  const parts = [
    part('body', 'sphere', [0.9, H, L], [0, 0, 0]),
    plate('wing', [[0.25, -L * 0.38], [tip, L * sweep], [tip - 0.2, L * (sweep + 0.12)], [0.25, L * 0.36]], 0.06, 0, { mirror: true }),
    part('horn', 'cone', [0.14, 0.1, L * 0.3], [0.3, 0, -L * 0.55], { mirror: true, rot: [0, 0.25, 0], material: 'accent' }),
    part('tail', 'cone', [0.1, 0.08, L * 0.9], [0, 0, L * 0.9], { rot: [0, Math.PI, 0], material: 'accent' }),
    eye(0.14, [0.22, H * 0.25, -L / 2 + 0.05], { mirror: true }),
  ];
  // The veins: from the wing's root out toward its tip, each a thin glowing line over the flesh.
  for (const k of [0.2, 0.5, 0.8]) {
    const z0 = -L * 0.2 + L * 0.15 * k, x1 = 0.3 + (tip - 0.45) * (0.55 + 0.4 * k), z1 = L * sweep * (0.4 + 0.6 * k);
    const len = Math.hypot(x1 - 0.3, z1 - z0);
    parts.push(part('vein', 'box', [0.04, 0.03, len], [(0.3 + x1) / 2, 0.05, (z0 + z1) / 2], { mirror: true, rot: [0, -Math.atan2(x1 - 0.3, z1 - z0), 0], material: 'vein' }));
  }
  parts.push(part('vein', 'box', [0.05, 0.03, L * 0.7], [0, H / 2, 0], { material: 'vein' })); // and one down its back
  return { design: 'skimmer', parts, engines: [], guns: [[0, -H * 0.1, -L / 2 - 0.05]] };
}

/** The designs a role picks from (for tests). */
export const designsOf = (role) => DESIGNS[role];

// ---------- the Ironmaw: a mining engine with a railgun on its back ----------

const RAIL_MOUNT = Object.freeze({ yaw: null, pitch: [-20 * DEG, 90 * DEG], rate: [0.8, 0.6], kick: 0.4, lit: true }); // all the way round, up to overhead
const BANKS_AT = [7, 4, 1];        // its capacitor banks: pairs across its spine at these z (it is 20 long), stern first…
const BANK_OUT = 1.25;             // …this far out from its middle, on its back's top…
const BANK_LEAN = 0.5;             // …leaning out by this much of their up (their normal's x to y)
const SAW_SIZE = 0.28;             // its saw rings' share of its radius

/**
 * The Ironmaw: a long, heavy chassis (its nose -Z) under a wider head, the Thresher's mouth glowing with its furnace,
 * with a raised spine down its back carrying the railgun's turning mount (its one gun mount, RAIL_MOUNT: a drum and a
 * long barrel whose muzzle lights as it locks), stacks and piston rams along its flanks, a furnace glowing orange in
 * its belly (`heat` parts) and a bank of engines astern. Its mounts: two vents set in its belly (its guards, the
 * furnace's grates), six capacitor banks along its spine, a pair across it at each of BANKS_AT from the stern forward
 * (their `order`, the way they light), and three sockets for its shock machines (`detach`: they ride there until
 * it launches them), on its flanks and its back aft; then its Thresher's front: two saw rings standing either side of its
 * prow (SAW_SIZE of its radius, their axes out across it, counter-spinning by their `turn`), and three gears on its
 * flanks, two driving the saws (by their indices) and one its jaws' `slam`. Its upper jaw, the top lip and its fangs, is
 * `hinged` behind the lip (its plan's `hinge`), and its `maw` is the point just before its mouth. Two designs, alike but
 * for the head: the thresher's wide, tapering head, its stacks aft, or the crusher's blunt, tall one under a heavy
 * brow, its stacks forward of the engines and taller; its mounts are the same on both.
 */
function ironmawDesign(r) {
  const crusher = r.chance(0.5);
  const W = 6, H = 3, L = 15, top = H / 2;
  const hull = part('hull', 'chamfer', [W, H, L], [0, 0, 2], { taper: [0.92, 0.9] });
  const [hw, hh, hl, hz] = crusher ? [8.4, 4.6, 4.4, -7.3] : [8, 4, 5, -7.5], front = hz - hl / 2;
  const [upper, lower] = crusher ? [1.9, -1.7] : [1.6, -1.4]; // its jaws' lips
  const head = part('deck', 'chamfer', [hw, hh, hl], [0, 0.2, hz], { taper: crusher ? [0.75, 0.95] : [0.9, 0.85], material: 'accent' });
  const spine = part('spine', 'chamfer', [2, 1.2, 12], [0, top + 0.55, 2.5], { taper: [0.8, 1] });
  const parts = [
    hull, head, spine,
    part('keel', 'chamfer', [3.4, 0.6, 11], [0, -top - 0.25, 2.5], { material: 'dark' }),
    part('maw', 'disc', crusher ? [6.4, 3.2, 0.01] : [6, 2.6, 0.01], [0, 0.1, front - 0.01], { rot: [0, Math.PI, 0], material: 'heat' }), // the mouth's furnace glow
    part('lip', 'chamfer', [7, 0.5, 0.8], [0, upper, front + 0.1], { material: 'dark', hinged: true }), // the upper jaw, on its hinge
    part('lip', 'chamfer', [7, 0.5, 0.8], [0, lower, front + 0.1], { material: 'dark' }),
    part('furnace', 'box', [2.4, 0.06, 7], [0, -top - 0.56, 2.5], { material: 'heat' }), // the belly's glow along the keel
  ];
  if (crusher) parts.push(part('brow', 'chamfer', [8.6, 0.8, 1.6], [0, 2.5, front + 0.9], { material: 'dark' }));
  for (const x of [0.7, 1.9, 3.1]) parts.push(part('fang', 'cone', [0.4, 0.4, 0.7], [x, upper - 0.55, front + 0.1], { rot: [Math.PI / 2, 0, 0], mirror: true, material: 'accent', hinged: true }));
  for (const x of [1.3, 2.5]) parts.push(part('fang', 'cone', [0.4, 0.4, 0.6], [x, lower + 0.5, front + 0.1], { rot: [-Math.PI / 2, 0, 0], mirror: true, material: 'accent' }));
  const grate = crusher ? 3.4 : 2.8; // dark bars across the maw, its furnace glowing between them
  parts.push(part('grate', 'box', [0.35, grate, 0.2], [0, 0.1, front - 0.1], { material: 'dark' }));
  for (const x of [1.1, 2.2]) parts.push(part('grate', 'box', [0.35, grate * (x > 2 ? 0.7 : 0.92), 0.2], [x, 0.1, front - 0.1], { mirror: true, material: 'dark' }));
  for (const z of [front + 1, front + 3.5]) parts.push(part('eye', 'box', [0.06, 0.18, 0.9], [hw / 2 + 0.02, 1.3, z], { mirror: true, material: 'glow' }));
  for (const z of [-2, 2, 6]) { // piston rams along each flank: a cylinder and its rod
    parts.push(part('piston', 'cylinder', [0.7, 0.7, 2.4], [3.15, -0.3, z], { mirror: true, material: 'dark' }));
    parts.push(part('rod', 'cylinder', [0.3, 0.3, 1.6], [3.15, -0.3, z - 1.9], { mirror: true, material: 'accent' }));
  }
  const [sz, sh] = crusher ? [5.6, 2.6] : [7.8, 1.8];
  parts.push(part('stack', 'cylinder', [0.8, 0.8, sh], [1.9, top + sh / 2, sz], { rot: UPRIGHT, mirror: true, material: 'dark' })); // exhaust stacks…
  parts.push(part('stack', 'disc', [0.6, 0.6, 0.01], [1.9, top + sh + 0.01, sz], { rot: [-Math.PI / 2, 0, 0], mirror: true, material: 'heat' })); // …glowing at their mouths
  // The railgun: a drum on the spine, its long barrel railed down both sides along -Z, the muzzle lit as it locks.
  const at = [0, top + 1.75, 0], on = { pivot: 0 }, barrel = 7.5;
  parts.push(part('drum', 'sphere', [2, 1.4, 2.4], at, on));
  parts.push(part('gun', 'chamfer', [0.9, 0.9, barrel], [0, at[1], at[2] - barrel / 2 - 0.6], { ...on, elevates: true, material: 'dark' }));
  parts.push(part('gun', 'chamfer', [0.16, 1.0, barrel * 0.9], [0.38, at[1], at[2] - barrel / 2 - 0.8], { ...on, elevates: true, mirror: true, material: 'accent' }));
  parts.push(part('muzzle', 'ring', [1.1, 1.1, 0.3], [0, at[1], at[2] - barrel - 0.6], { ...on, elevates: true, material: 'glow' }));
  const guns = [[0, at[1], at[2] - barrel - 0.8]];
  const back = 2 + L / 2;
  const engines = pair(...nacelle(parts, [1.6, -0.2, back + 0.6], 0.9, 1.6, { material: 'dark' }));
  const mounts = [
    { kind: 'vent', pos: [1.2, -top - 0.55, 0.5], normal: [0, -1, 0] },
    { kind: 'vent', pos: [-1.2, -top - 0.55, 4.5], normal: [0, -1, 0] },
  ];
  const lean = Math.hypot(1, BANK_LEAN);
  BANKS_AT.forEach((z, k) => {
    for (const side of [1, -1]) mounts.push({ kind: 'capacitor', pos: [side * BANK_OUT, top, z], normal: [(side * BANK_LEAN) / lean, 1 / lean, 0], order: k * 2 + (side > 0 ? 0 : 1) });
  });
  mounts.push(
    { kind: 'pulser', pos: [W / 2, 0.6, -3.6], normal: [1, 0, 0], detach: true },
    { kind: 'pulser', pos: [-W / 2, 0.6, -3.6], normal: [-1, 0, 0], detach: true },
    { kind: 'pulser', pos: [0, top, 9], normal: [0, 1, 0], detach: true },
  );
  const saws = mounts.length;
  for (const side of [1, -1]) mounts.push({ kind: 'saw', size: SAW_SIZE, pos: [side * (hw / 2 + 0.35), 0.2, front + 0.8], normal: [side, 0, 0], turn: side });
  mounts.push(
    { kind: 'gear', pos: [W / 2 + 0.05, 0.55, 0], normal: [1, 0, 0], drives: saws },
    { kind: 'gear', pos: [-W / 2 - 0.05, 0.55, 0], normal: [-1, 0, 0], drives: saws + 1 },
    { kind: 'gear', pos: [W / 2 + 0.05, 0.55, 4], normal: [1, 0, 0], drives: 'slam' },
  );
  return {
    design: crusher ? 'crusher' : 'thresher', parts, engines, guns, boxes: hitBoxes(parts), mounts, pivots: [{ ...RAIL_MOUNT, at, guns: [0] }],
    maw: [0, 0.1, front - 0.5], hinge: [0, upper, front + 1.5],
  };
}

/**
 * An Ironmaw's capacitor bank, its top facing out, its glow (its `core`) lit as its turn in the charge comes (see the
 * view): a squat can on a dark collar ringed by three glowing coils under an insulator cap, or a square cell, a
 * glowing strip down each face under a flat cap.
 */
function capacitorDesign(r) {
  if (r.chance(0.5)) {
    const parts = [
      part('collar', 'cylinder', [1.8, 1.8, 0.3], [0, -0.75, 0], { rot: UPRIGHT, material: 'dark' }),
      part('can', 'cylinder', [1.4, 1.4, 1.5], [0, 0, 0], { rot: UPRIGHT }),
      part('cap', 'cone', [1.0, 1.0, 0.6], [0, 1.05, 0], { rot: [-Math.PI / 2, 0, 0], material: 'accent' }),
    ];
    for (const y of [-0.4, 0, 0.4]) parts.push(part('core', 'ring', [1.55, 1.55, 0.16], [0, y, 0], { rot: UPRIGHT, material: 'glow' }));
    return { design: 'can', parts, engines: [], guns: [] };
  }
  const parts = [
    part('collar', 'box', [1.8, 0.3, 1.8], [0, -0.75, 0], { material: 'dark' }),
    part('cell', 'chamfer', [1.3, 1.5, 1.3], [0, 0, 0]),
    part('cap', 'chamfer', [1.1, 0.3, 1.1], [0, 0.9, 0], { material: 'accent' }),
    part('core', 'box', [0.06, 1.2, 0.3], [0.66, 0, 0], { mirror: true, material: 'glow' }),
    part('core', 'box', [0.3, 1.2, 0.06], [0, 0, 0.66], { material: 'glow' }),
    part('core', 'box', [0.3, 1.2, 0.06], [0, 0, -0.66], { material: 'glow' }),
  ];
  return { design: 'cell', parts, engines: [], guns: [] };
}

/**
 * A shockwave emitter (the part a shock machine and a pulse drone carry; see the world's emitWave), facing -Z, set at
 * the same place on either body: a wide dish or a long horn, its glowing core and ring (lit before each pulse; see the
 * view's emitterGlow).
 */
export const shockEmitter = (horn) => [
  horn
    ? part('horn', 'cone', [1.2, 1.2, 1.4], [0, 0, -1.4], { rot: [0, Math.PI, 0], material: 'accent' })
    : part('dish', 'cone', [1.7, 1.7, 0.5], [0, 0, -0.95], { rot: [0, Math.PI, 0], material: 'accent' }),
  part('core', 'sphere', horn ? [0.45, 0.45, 0.45] : [0.6, 0.6, 0.6], [0, 0, horn ? -2.1 : -1.15], { material: 'glow' }),
  part('ring', 'ring', horn ? [1.4, 1.4, 0.14] : [1.9, 1.9, 0.14], [0, 0, horn ? -0.75 : -0.8], { material: 'glow' }),
];

/**
 * An Ironmaw's shock machine, facing -Z: a squat armoured body with its emitter at its front, a wide dish or a long
 * horn, clamps where it rides its socket and a small engine astern for when it flies free.
 */
function pulserDesign(r) {
  const horn = r.chance(0.5);
  const parts = [
    part('body', 'chamfer', [1.8, 1.1, 1.8], [0, 0, 0.1], { taper: [0.85, 0.85] }),
    ...shockEmitter(horn),
    part('clamp', 'chamfer', [0.3, 0.5, 0.9], [1.0, -0.2, 0.3], { mirror: true, material: 'dark' }),
  ];
  const engine = nacelle(parts, [0, 0, 1.2], 0.35, 0.6, { material: 'dark' });
  return { design: horn ? 'horn' : 'dish', parts, engines: [engine], guns: [] };
}

export const BUZZ_SAW = 0.55; // a buzzsaw's saw ring's share of its radius

/**
 * A saw ring, its axis (+Y) along its mount's normal: a dark steel disc ringed by an accent rim and teeth, round a
 * glowing hub (the world turns it on its mount; see the saw's role). A ripper's teeth are long and pointed on a thin
 * disc; a grinder's are short and blunt, its disc thick and ribbed across both faces. Its hit shape is two squares
 * across it, one turned an eighth: a flat octagon.
 */
function sawDesign(r) {
  const grinder = r.chance(0.5);
  const T = grinder ? 0.14 : 0.08, N = grinder ? 16 : 12, [len, w] = grinder ? [0.16, 0.14] : [0.32, 0.12];
  const parts = [
    part('disc', 'cylinder', [2, 2, T], [0, 0, 0], { rot: UPRIGHT, material: 'dark' }),
    part('rim', 'ring', [2.04, 2.04, T * 1.4], [0, 0, 0], { rot: UPRIGHT, material: 'accent' }),
    part('hub', 'cylinder', [0.8, 0.8, T * 2.2], [0, 0, 0], { rot: UPRIGHT }),
    part('core', 'sphere', [0.5, T * 3, 0.5], [0, 0, 0], { material: 'glow' }),
  ];
  const step = (2 * Math.PI) / N, round = (a, out) => [Math.sin(a) * out, 0, -Math.cos(a) * out];
  for (let k = 0; k <= N / 2; k++) { // from its -Z round to its +Z, the rest mirrored
    const a = k * step, mirror = k > 0 && k < N / 2;
    parts.push(part('tooth', 'chamfer', [w, T * 0.9, len], round(a, 1 + len / 2), { rot: [0, -a, 0], mirror, taper: grinder ? null : [0.2, 1] }));
    if (grinder && k % 2 === 1) for (const y of [T / 2, -T / 2]) parts.push(part('rib', 'chamfer', [0.07, T * 0.5, 0.55], [...round(a, 0.65)].map((v, i) => (i === 1 ? y : v)), { rot: [0, -a, 0], mirror, material: 'accent' }));
  }
  const H = 0.85;
  return { design: grinder ? 'grinder' : 'ripper', parts, engines: [], guns: [], boxes: [[0, 0, 0, H, T / 2, H], [0, 0, 0, H, T / 2, H, Math.PI / 4]] };
}

/**
 * An Aegis's shield ring, its axis (+Y) along its mount's normal (the Aegis's spine): an accent band lit inside by a
 * glowing one, with four emitter nodes glowing round it. The world turns it slowly on its mount.
 */
function aegisRingDesign() {
  const parts = [
    part('ring', 'ring', [2, 2, 0.14], [0, 0, 0], { rot: UPRIGHT, material: 'accent' }),
    part('ring', 'ring', [1.8, 1.8, 0.06], [0, 0, 0], { rot: UPRIGHT, material: 'glow' }),
    part('node', 'box', [0.22, 0.2, 0.22], [1, 0, 0], { mirror: true, material: 'glow' }),
    part('node', 'box', [0.22, 0.2, 0.22], [0, 0, 1], { material: 'glow' }),
    part('node', 'box', [0.22, 0.2, 0.22], [0, 0, -1], { material: 'glow' }),
  ];
  return { design: 'halo', parts, engines: [], guns: [] };
}

/**
 * A Tether's clamp arm, reaching out (+Y) along its mount's normal: a boom from a bronze collar at its root, a
 * knuckle, and a claw of two curved jaws round a glowing tractor pad at its tip.
 */
function tetherArmDesign() {
  const parts = [
    part('collar', 'chamfer', [0.5, 0.18, 0.5], [0, -0.88, 0], { material: 'accent' }),
    part('boom', 'chamfer', [0.3, 1.3, 0.34], [0, -0.2, 0], { taper: [0.8, 0.8] }),
    part('knuckle', 'box', [0.46, 0.2, 0.42], [0, 0.45, 0], { material: 'dark' }),
    part('jaw', 'chamfer', [0.12, 0.5, 0.26], [0.22, 0.72, 0], { rot: [0, 0, -0.3], mirror: true, material: 'dark' }),
    part('jaw', 'chamfer', [0.1, 0.24, 0.22], [0.15, 0.98, 0], { rot: [0, 0, 0.5], mirror: true, material: 'accent' }),
    part('pad', 'box', [0.24, 0.05, 0.24], [0, 0.6, 0], { material: 'glow' }),
  ];
  return { design: 'claw', parts, engines: [], guns: [] };
}

/**
 * A jammable gear, its axis (+Y) out along its mount's normal: a toothed wheel of dark iron on a collar, its hub
 * glowing (sparking as it jams; see the view). A spur gear is a solid wheel with square teeth; a spoked one is a rim on
 * four spokes, its teeth longer.
 */
function gearDesign(r) {
  const spoked = r.chance(0.5), N = 12, T = 0.3, [len, w] = spoked ? [0.26, 0.2] : [0.18, 0.24];
  const parts = [
    part('collar', 'cylinder', [1.3, 1.3, 0.2], [0, -T / 2 - 0.1, 0], { rot: UPRIGHT, material: 'accent' }),
    part('hub', 'cylinder', [0.6, 0.6, T * 1.4], [0, 0, 0], { rot: UPRIGHT }),
    part('core', 'sphere', [0.34, T * 1.8, 0.34], [0, 0.05, 0], { material: 'glow' }),
  ];
  if (spoked) {
    parts.push(part('wheel', 'ring', [2, 2, 0.24], [0, 0, 0], { rot: UPRIGHT, material: 'dark' }));
    parts.push(part('spoke', 'chamfer', [0.16, T * 0.8, 1.8], [0, 0, 0], { material: 'dark' }), part('spoke', 'chamfer', [1.8, T * 0.8, 0.16], [0, 0, 0], { material: 'dark' }));
  } else parts.push(part('wheel', 'cylinder', [2, 2, T], [0, 0, 0], { rot: UPRIGHT, material: 'dark' }));
  const step = (2 * Math.PI) / N, round = (a, out) => [Math.sin(a) * out, 0, -Math.cos(a) * out];
  for (let k = 0; k <= N / 2; k++) parts.push(part('tooth', 'box', [w, T, len], round(k * step, 1 + len / 2 - 0.02), { rot: [0, -k * step, 0], mirror: k > 0 && k < N / 2, material: 'dark' }));
  return { design: spoked ? 'spoked' : 'spur', parts, engines: [], guns: [] };
}

const DESIGNS = {
  wayfarer: [wayfarerDesign], interceptor: [interceptorDesign], gunship: [gunshipDesign],
  tendership: [tendershipDesign], nightjar: [nightjarDesign], mattock: [mattockDesign], shepherd: [shepherdDesign], ironclad: [ironcladDesign], grafter: [grafterDesign], switchblade: [switchbladeDesign],
  // The shared raider roles (dart to buzzsaw) and the side-unique ones have no designs here: only a side builds them (see sidekits.js).
  buzzblade: [sawDesign], aegisring: [aegisRingDesign], tetherarm: [tetherArmDesign],
  carrier: [carrierDesign], turret: [turretDesign], hangar: [hangarDesign],
  pdturret: [capitalGunDesign], terracegun: [capitalGunDesign], bay: [hangarDesign], engine: [ventDesign], emitter: [pylonDesign], firenode: [nodeDesign], coolant: [capacitorDesign], coupling: [capacitorDesign], forge: [nodeDesign], root: [rootDesign], // a capital ship's parts, in its bosses' parts' designs
  lampgun: [nodeDesign], breech: [capacitorDesign], recoilram: [capacitorDesign], // a cruiser's: sized here, drawn by its own mesh (render/cruiser.js)
  dreadnought: [dreadnoughtDesign], vent: [ventDesign], broadside: [broadsideDesign],
  leech: [leechDesign], rider: [riderDesign], husk: [growthDesign], jelly: [jellyDesign], spore: [sporeDesign], mimic: [mimicDesign], needlefin: [needlefinDesign], veilwing: [veilwingDesign], barbshell: [barbshellDesign], skimmer: [skimmerDesign],
  leviathan: [leviathanDesign], coil: [coilDesign], node: [nodeDesign],
  generator: [generatorDesign], flak: [flakDesign], hive: [hiveDesign],
  spitter: [spitterDesign], eggsac: [eggsacDesign],
  battery: [batteryDesign], beamtower: [beamTowerDesign], mortar: [mortarDesign], pointdef: [pointDefenseDesign], radar: [radarDesign],
  truck: [truckDesign], railcar: [railcarDesign], crawler: [crawlerDesign],
  relay: [relayDesign], tender: [tenderDesign], freighter: [freighterDesign], dropship: [dropshipDesign], burner: [burnerDesign],
  station: [compactStationDesign, hegemonyStationDesign], // a side's own: planStation picks its side's
  ringfort: [ringfortDesign], ring: [ringDesign], pylon: [pylonDesign],
  ovarch: [ovarchDesign], plate: [plateDesign], gland: [glandDesign],
  scrap: [scrapDesign], // a Reaver's plate (the Reaver itself only a side builds: see sidekits.js)
  ironmaw: [ironmawDesign], capacitor: [capacitorDesign], pulser: [pulserDesign], saw: [sawDesign], gear: [gearDesign],
  maelstrom: [maelstromDesign], clamp: [clampDesign],
  reflector: [reflectorDesign], prism: [prismDesign], shard: [shardDesign],
};

const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];

/**
 * A role's ship, scaled to its radius. A boss's plan also has `boxes` (its hit shape, [x, y, z, hx, hy, hz], and a yaw
 * about its upright axis when turned) and `mounts` (`{ kind, pos, normal }`: where its parts sit, and which way each
 * faces, with whatever else the mount carries; see createMount); a Reaver's, `slots` (mounts it fills as it goes: its
 * plates, see the world's stepStrips); a dreadnought's or a prism's,
 * `emitter` (where its beam starts); a leviathan's, `body` and `nodes` (see leviathanDesign); a ground target's, `foot` (how
 * far its base sits under its centre); a convoy vehicle's, `deck` (how far over its centre what it carries rides); an ovarch's, `sac` (where its sac swells from) and `tendrils` (where each of its tendrils is rooted); an Ironmaw's, `maw` (the point between its
 * jaws, where its intake pulls, its shrapnel leaves and its jaws slam); a burner's, `sears` (where its fire leaves, and which way); a hinged one's, `hinge`; a plan with gun mounts, `pivots`
 * (see sim/pivots.js); a ship drawn from the kit, `fitted` (what it carries: gen/shipkit/fit.js). `radius`, if given, is the ship's radius in place of one from the role's range (a leviathan's segments
 * taper). `grow` scales the radius drawn from the role's range (a surface's required ground targets stand bigger than
 * its guards: see sim/world.js spawnGround), from the same draws, so a grown plan is its ungrown one scaled. `loadout` (armed; the player's ships only) adds the hardware for what is equipped, and null gives the
 * stock guns alone; the ship is never sized by it, so neither its hull nor its radius depends on what you fit. A
 * design is sized by how far its parts reach, or by its own `reach` (a ringfort, whose rings are parts of their own; a
 * vehicle, whose trims size nothing).
 * A raider role has no design here (a side builds it: see sidekits.js), so planning one throws.
 */
export function planShip(rng, role, radius = null, loadout = null, grow = 1) {
  if (!DESIGNS[role]) throw new Error(`a ${role} has no design of its own`);
  return finishPlan(rng, role, rng.pick(DESIGNS[role])(rng, loadout), radius, loadout, grow);
}

/**
 * `built` (what one of `role`'s designs returns) as its plan, sized and scaled as planShip says. A side's frames
 * (sidekits.js) finish their designs here too.
 */
export function finishPlan(rng, role, built, radius = null, loadout = null, grow = 1) {
  const { design, engines, boxes, mounts, slots, emitter, body, nodes, foot, deck, sears, hardpoints, hinge, reach, sac, sweep, maw, pivots, launchers, hatches, tendrils, lifted } = built;
  let { parts, guns } = built;
  let sized = parts; // what the ship is measured over
  if (hardpoints) {
    // A player ship is sized as if it carried the stock guns, whatever it has on: nothing equipped changes the
    // hull. Then its hardware goes on, the guns first, and its muzzles are the fitted barrels'.
    const stock = [];
    for (const g of hardpoints.guns) cannon(stock, g.at, g.len, g.r, { rings: g.rings });
    sized = [...parts, ...stock];
    const hardware = hardwareParts(hardpoints, loadout);
    parts = [...parts, ...hardware.parts];
    guns = hardware.guns;
  }
  const natural = reach ?? reachOf(sized);
  const [lo, hi] = ROLE_RADIUS[role];
  radius ??= rng.range(lo, hi) * grow;
  const s = radius / natural;
  const scale = (p) => {
    const scaled = { ...p, size: scale3(p.size, s), pos: scale3(p.pos, s) };
    if (p.outline) scaled.outline = p.outline.map(([x, z]) => [x * s, z * s]);
    if (p.path) {
      scaled.path = p.path.map((v) => scale3(v, s));
      scaled.girth = p.girth * s;
    }
    return scaled;
  };
  return {
    role,
    design,
    radius,
    parts: parts.map(scale),
    ...(KIT_DESIGNS.includes(design) && { fitted: fittedOf(loadout) }),
    ...(lifted && { lifted }),
    engines: engines.map(([x, y, z, nozzle]) => [x * s, y * s, z * s, nozzle * s]),
    // An engined ship's manoeuvring jets, placed on what it is sized by, so nothing fitted moves them.
    thrusters: engines.length > 0 ? planThrusters(sized.map(scale), radius) : [],
    guns: guns.map((g) => scale3(g, s)),
    ...(sweep && { swept: guns.map(([x, y, z]) => scale3([x + Math.sign(x) * sweep[0], y + sweep[1], z + sweep[2]], s)) }), // where its folded wings have them
    ...(boxes && { boxes: boxes.map((b) => b.map((v, i) => (i < 6 ? v * s : v))) }), // a box's yaw stays
    ...(mounts && { mounts: mounts.map((m) => ({ ...m, pos: scale3(m.pos ?? [0, 0, 0], s) })) }),
    ...(slots && { slots: slots.map((m) => ({ ...m, pos: scale3(m.pos, s) })) }),
    ...(emitter && { emitter: scale3(emitter, s) }),
    ...(body && { body, nodes }),
    ...(foot !== undefined && { foot: foot * s }),
    ...(deck !== undefined && { deck: deck * s }),
    ...(sears && { sears: sears.map(({ at, out }) => ({ at: scale3(at, s), out })) }),
    ...(hinge && { hinge: scale3(hinge, s) }),
    ...(sac && { sac: scale3(sac, s) }),
    ...(tendrils && { tendrils: tendrils.map((p) => scale3(p, s)) }),
    ...(maw && { maw: scale3(maw, s) }),
    ...(launchers && { launchers: launchers.map((p) => scale3(p, s)) }),
    ...(hatches && { hatches: hatches.map((p) => scale3(p, s)) }),
    ...(pivots && { pivots: pivots.map((p) => ({ ...p, at: scale3(p.at, s), kick: p.kick * s })) }),
  };
}
