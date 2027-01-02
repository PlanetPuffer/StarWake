// Parts-based ship designs as plain data, built from a kit of parts: bevelled hulls, outline plates (wings,
// fins), tapered fuselages, gun barrels with shrouds and cooling rings, engine nacelles with glowing nozzles.
// The player's ships are worn and lopsided (a radiator on one side, an antenna on the other, patch
// panels, bolt-on boxes); the enemies are clean and mirrored, with glowing sensor eyes, and most enemy roles
// have several designs. The raider roles have none here: each side builds them in its own look (sidekits.js),
// finished by finishPlan. Proportions come from the rng, then the whole design is scaled so its bounding
// radius lands inside the role's range.
// Axes: forward = -Z, up = +Y, right = +X. Mirrored parts are listed once (x > 0).

import { TENDER_REACH, beaconTenderDesign } from './beaconplan.js';
import { HULL_REACH, livingHullDesign } from './hullplan.js';
import { SINK, cannon, pair, part, shell, tube } from './parts.js';
import { hardwareParts } from './hardware.js';
import { DROPSHIPS } from './shipkit/dropships.js';
import { FREIGHTER_LOOKS } from './shipkit/freighters.js';
import { KIT_DESIGNS, fittedOf } from './shipkit/fit.js';
import { AIRFIELD_REACH, GROUND } from './shipkit/ground.js';
import { ATTACKERS } from './shipkit/vehicles.js';
import { SMOKE_PITCH } from './shipkit/smokegun.js';
import { GUN as STARWAKE_GUN } from './shipkit/starwake.js';
import { mouthAt } from './shipkit/switchblade.js';
import { GUNNER_GUNS, STRIKER_MOUTH } from './shipkit/bloomflyers.js';
import { MOUTH as OLD_GUARD_GUN } from './shipkit/oldguard.js';
import { planThrusters } from './thrusters.js';
import { arsenalPlan } from './warships/arsenal.js';
import { carrierPlan } from './warships/carrier.js';
import { dreadnoughtPlan } from './warships/dreadnought.js';
import { WARSHIP_PARTS } from './warships/parts.js';
import { devilfishPlan } from './warships/devilfish.js';
import { gatePart, gatePlan } from './warships/gate/body.js';
import { ghostPlan } from './warships/ghost.js';
import { ironmawPlan, launcherPlan } from './warships/ironmaw.js';
import { stormfortPlan } from './warships/stormfort.js';
import { RADII as BARGE_RADII, REACHES as BARGE_REACHES, bargePlan } from './warships/bargelayout.js';
import { GUN as ORGAN_GUN, REACHES as ORGAN_REACHES, BAY_RADIUS, SAT_RADIUS, organPlan } from './warships/organ.js';
import { GUARD_RADIUS, anvilPlan, forkPlan } from './warships/organguards.js';
import { GLAND_R, PLATE_R, REACH, ovarchPlan } from './warships/ovarch.js';
import { CLAMP, RADIUS, maelstromPlan } from './warships/maelstrom.js';
import { MIRROR_R, PRISM_REACH, SHIP_REACH, prismPlan, prismShipPlan } from './warships/prism.js';

/**
 * How much further the Ovarch's attacks reach from its middle than they did at its first size (30 across its reach,
 * where a carrier's is 65): what they are tuned to.
 */
export const OVARCH_GROWN = 33;

/** How far a cruiser's marker reaches (cruiserabove.js): big, so that any gun meets it. */
export const MARKER_R = 14;

export const POD_REACH = 9;
const BULWARK_REACH = 6.8; // units: the Bloom's shield walker's, as it is hit
const DIGGER_REACH = 4.8; // units: its digger's, as it is hit
const SKYGUARD_REACH = 8.2; // units: its sky guard's, as it is hit
const BELL_REACH = 3.7; // units: a shell pod's and a soldier's, as they are hit
export const ROLE_RADIUS = {
  wayfarer: [2.6, 3.2], interceptor: [2.3, 2.8], gunship: [3.3, 3.9], tendership: [2.8, 3.4], nightjar: [2.2, 2.6], mattock: [3.6, 4.2], shepherd: [3, 3.6], ironclad: [3.8, 4.4], grafter: [2.8, 3.4], switchblade: [3.8, 4.3], starwake: [9.8, 9.8], // there is one
  dart: [1.5, 2.5], strafer: [3, 4.5], grazer: [3.2, 3.8], rammer: [2, 3],
  sniper: [2.5, 3.2], minelayer: [3, 3.8], courier: [3.8, 4.4], frigate: [4, 5], shielder: [1.8, 2.4], gunboat: [5, 6], warden: [9.6, 10.4],
  pulsedrone: [2.4, 3], scavenger: [3.6, 4.4], // the small machines: an escort smaller than a strafer, bigger than a shield drone; a squat hauler…
  buzzsaw: [2.8, 3.4], buzzblade: [1.5, 1.9], // …and a rammer's size with a saw across its nose (planned at its share: BUZZ_SAW)
  destroyercompact: [58, 58],
  destroyerhegemony: [58, 58], // as it is drawn (sim/destroyer.js REACH)
  aegis: [4.6, 5.4], aegisring: [1.5, 1.7], // the Compact's own frigate (sidekits.js), a frigate's size; its ring planned at its share (AEGIS_RING)
  reaver: [7.5, 8.7], scrap: [2.2, 2.5], // the rogues' frigate (sidekits.js), half as big again as a gunboat; its plates planned at their share (SCRAP_PLATE)
  tether: [5, 5.8], tetherarm: [1.7, 2.1], // the Hegemony's own frigate (sidekits.js), a gunboat's size; its arms planned at their share (TETHER_ARM)
  turret: [3.4, 3.9], hangar: [8, 9.6], carrier: [222, 222], deckgun: [12, 12], vent: [6.4, 7.4],
  dreadnought: [235, 235], broadside: [16, 16], slab: [24, 24], rack: [13, 13], core: [14, 14], bridge: [12, 12], // one size, as they are drawn (gen/warships)…
  arsenal: [141, 141], frame: [20, 20], hatch: [14, 14], rockets: [12, 12], // …the Arsenal's…
  droneswarm: [8, 8], commanddrone: [9, 9], flagdrone: [14, 14], deckdrone: [4.5, 4.5], marker: [MARKER_R, MARKER_R], // the Swarm, never drawn as one ship, and its command drones (drawn by render/droneswarmview.js); what a cruiser lets down over your base (render/cruiserabove.js)
  stormfort: [224, 224], stormcoil: [38, 38], speargun: [16, 16], stormrod: [53, 53], // …the Storm Fort's…
  barge: [BARGE_REACHES, BARGE_REACHES], ...Object.fromEntries(Object.entries(BARGE_RADII).map(([part, r]) => [part, [r, r]])), // …the prison barge's…
  organ: [ORGAN_REACHES, ORGAN_REACHES], organgun: [ORGAN_GUN.radius, ORGAN_GUN.radius], organsat: [SAT_RADIUS, SAT_RADIUS], organbay: [BAY_RADIUS, BAY_RADIUS], fork: [GUARD_RADIUS.fork, GUARD_RADIUS.fork], anvil: [GUARD_RADIUS.anvil, GUARD_RADIUS.anvil], // …the Organ's…
  devilfish: [125, 125], rayhorn: [60, 60], raywing: [60, 60], raytail: [60, 60], // …the Devilfish's, its parts sized by the rig that bends them…
  greatgate: [820, 820], gatebow: [120, 120], gategun: [120, 120], gatehood: [120, 120], gatehorn: [120, 120], gatepetal: [120, 120], gateeye: [60, 60], gateheart: [120, 120], // …the Gate's, asleep, and what can be shot off it (gen/warships/gate/body.js)…
  ghost: [27, 27], falseghost: [27, 27], nose: [2.9, 3], drive: [4.5, 5.1], veilmast: [2.2, 2.3], tailgun: [4, 4.1], // …and the Ghost's, a fighter
  // A capital ship's parts (see gen/capitalplan.js, whose gun mounts take their size from here): a point-defence turret,
  // a bay at the back of a hangar slot 36 tall, an engine in a nozzle 52 across, a shield emitter on a ring 30 thick,
  // the Bastion's terrace battery on a shelf over its bays, a fire-control node and a coolant line. Its guns are few
  // and big (the capital raid design, §2). Its guns, and a maelstrom's and
  // a dreadnought's small parts, are sized to be seen and hit from attack range (tests/tools/partkill.mjs) and to fit
  // (tests/partsfit.test.js).
  pdturret: [6.4, 7.2], bay: [12, 13], engine: [16, 18], emitter: [7, 8], terracegun: [15, 16.5], firenode: [11, 12], coolant: [12, 13], coupling: [15, 16], forge: [22, 24],
  crawlerrack: [6, 7], crawlergun: [5, 9.5], // …and a command crawler's, whose size its own drawing gives (shipkit/crawlers.js)
  lampgun: [6.4, 7.2], breech: [11, 12], recoilram: [9, 10], keellens: [10, 11], satdish: [16, 17], satheart: [15, 16], linewinch: [13, 14], sterngate: [20, 21], hornpeak: [12, 13], sterndrive: [15, 16], sheathfin: [24, 25], sheathgun: [11, 12], sheathpoint: [16, 17], sheathpeak: [9, 10], sheathengine: [25, 26], // a cruiser's parts (gen/cruiserplan.js), as big to a shot as they are drawn
  leech: [1.4, 1.8], jelly: [3.5, 4.5], spore: [0.7, 0.9], mimic: [6, 8], needlefin: [1.1, 1.4], veilwing: [3.6, 4.4], skimmer: [2, 2.5], rider: [1.8, 2.2],
  husk: [1.5, 3], // the Bloom's growth on a wreck, planned at the wreck's size (see gen/fusion.js growthPlan)
  barbshell: [3.2, 4],
  striker: [6, 6], gunner: [6, 6], shutter: [5, 5], // the Bloom's flyers, one size each, as they are drawn (shipkit/bloomflyers.js)
  // The ovarch and its parts by the one dial; its plates and glands a little under it, so a bared gland stays clear of
  // the other plates.
  ovarch: [REACH, REACH], plate: [PLATE_R, PLATE_R], gland: [GLAND_R, GLAND_R], // as its hull is drawn (gen/warships/ovarch.js)
  ironmaw: [115, 125], capacitor: [6, 7], pulser: [3.6, 4.2], launcher: [38, 42], gear: [5, 6], // as wide as a maelstrom and more; a launcher is planned at its share of its host's radius
  maelstrom: [RADIUS, RADIUS], clamp: [CLAMP.half[0], CLAMP.half[0]], // as its hull is drawn (gen/warships/maelstrom.js)
  prism: [PRISM_REACH, PRISM_REACH], reflector: [MIRROR_R, MIRROR_R], lancer: [SHIP_REACH.lancer, SHIP_REACH.lancer], guard: [SHIP_REACH.guard, SHIP_REACH.guard], splinter: [SHIP_REACH.splinter, SHIP_REACH.splinter], // the Prism, its mirrors, and the ships it comes apart into (gen/warships/prism.js)
  // The ground targets stand well over the raiders' sizes (about 1.6 times what they were), so they read as
  // installations rather than ships parked on the ground.
  generator: [11, 14], flak: [7, 8.5], hive: [13, 16],
  reactor: [15, 15], // a yard's (shipkit/reactor.js)
  airfield: [AIRFIELD_REACH, AIRFIELD_REACH], // as big as it is drawn (shipkit/airfield.js)
  root: [8, 9], // the Hive-ark's (see hiveparts.js)
  spitter: [7, 8.5], eggsac: [13, 16], // an alien world's flak gun and hive, the size of what they stand for
  battery: [7, 8.5], beamtower: [8, 9.5], mortar: [6.5, 8], pointdef: [5.5, 6.5], radar: [8, 9.5],
  fieldgun: [6, 7],
  popup: [7.5, 8.5], flakbattery: [9, 9.5], rocketcarrier: [9, 9.5], repairrig: [8.5, 9.2], smokegun: [9, 9.5], // a guard's most: under the smallest of the targets it stands among
  shellpod: [POD_REACH, POD_REACH], bell: [BELL_REACH, BELL_REACH], bulwark: [BULWARK_REACH, BULWARK_REACH], digger: [DIGGER_REACH, DIGGER_REACH], skyguard: [SKYGUARD_REACH, SKYGUARD_REACH], // what the Bloom lands on your base (sim/basepods.js, sim/packs.js), as big as it is drawn
  // A convoy's vehicles (see gen/convoys.js): an armoured truck, a train's rail car, an alien brood's crawling sac.
  vehicle: [8.6, 8.6], // an attacker's on your base's ground, as big as it is drawn (shipkit/vehicles.js)
  truck: [7, 8.5], railcar: [8, 9], crawler: [7, 8.5],
  // The hostile satellites, anchored in space (twice the size they first came at).
  relay: [16, 19], tender: [14, 17],
  beacontender: [TENDER_REACH, TENDER_REACH], // the story's (sim/beacon.js)
  oldguard: [3.4, 3.4], // and its old guard's (sim/oldguard.js)
  livinghull: [HULL_REACH, HULL_REACH], // and its second (sim/wound.js)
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

// ---------- a turret and a bay ----------

/** The parts that make a hull's shape: its hulls and what stands out of them (not windows, greebles, masts or engines). */
const STRUCTURE = new Set(['hull', 'spike', 'keel', 'tower', 'deck', 'sponson', 'outrigger', 'boom', 'spine', 'barrel', 'fin', 'prong']);
const TAPER_CUTS = 6; // a tapered part's hit box is cut this many times along its length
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
 * The Starwake (its kit drawing: shipkit/starwake.js): a broad heavy fighter, two engines through its wing. There is one,
 * clean on both sides, so the seed gives it nothing; its size is its drawing's, unit for unit, and its guns stand where the drawing's do.
 */
function starwakeDesign() {
  const hull = part('hull', 'chamfer', [2.2, 1.35, 12.6], [0, 0.05, -0.4], { taper: [0.12, 0.6] });
  const parts = [
    hull,
    part('cockpit', 'chamfer', [0.8, 0.5, 3.6], [0, 0.75, -2.8], { material: 'glass', taper: [0.4, 0.7] }),
    plate('wing', [[0.6, -4.2], [1.7, -1.9], [4.3, 0], [7.3, 3], [7.3, 5], [0.6, 4.6]], 0.45, -0.1, { mirror: true }),
    part('rail', 'chamfer', [0.64, 0.5, 4.4], [7.4, -0.1, 3.8], { mirror: true, taper: [0.3, 0.7] }),
    fin('fin', [[0, 0], [2.25, 1.8], [2.25, 2.9], [0, 2.3]], 0.17, [3.01, 0.42, 2.7], 0.62, { mirror: true, material: 'accent' }),
  ];
  const engine = nacelle(parts, [2.55, 0.02, 1.9], 0.84, 7.6, { material: 'dark' }), [x, y, z] = STARWAKE_GUN;
  return {
    design: 'starwake', jetsFor: 4.5, parts, // its jets those of a fighter of this size: it is broad, not a big ship
    engines: pair(...engine), reach: ROLE_RADIUS.starwake[0],
    hardpoints: {
      guns: [{ at: [x, y, z + 1.1], len: 1.1, r: 0.09, rings: 2 }], unit: 2,
      secondary: [
        { at: [5.78, 0.17, 2], mirror: true, dir: 1 }, { at: [7.4, 0.14, 3.55], mirror: true, dir: 1 },
        { at: [0, 0.44, 4.72], dir: 1 }, { at: [2.55, 0.78, 0.85], mirror: true, dir: 1 },
      ],
      shield: { tip: [6.7, 0.1, 3], edge: [[3.4, 0.12, -0.3], [3.4, 0.12, 0.6]], flank: { at: [7.72, -0.1, 3.7], h: 0.5, d: 1.5, yaw: 0 }, collar: collarAt(hull, 5) },
      module: [-1.6, 0.4, 2.4].map((d) => ({ at: [0, -0.52, d], dir: -1 })),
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
 * A turret: a dome on a ring with twin barrels (a twin), or a squat block with four (a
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
 * A hangar bay, facing -Z: a hood over a glowing mouth (a clam), or a wide slot crossed by ribs (a slot). Each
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

const DEG = Math.PI / 180;
// Gun mounts (see sim/pivots.js): how far each turns and how fast (radians a second), and its kick (plan units).
const TURRET_MOUNT = Object.freeze({ yaw: null, pitch: [-5 * DEG, 90 * DEG], rate: [1.5, 1], kick: 0.25 }); // up to straight overhead: no blind spot above it
export const FLAK_MOUNT = Object.freeze({ yaw: null, pitch: [15 * DEG, 90 * DEG], rate: [1.6, 1.2], kick: 0.3 }); // it fires within 70° of straight up, overhead included
const BASE_FLAK_PITCH = Object.freeze([-11 * DEG, 90 * DEG]); // as low as its model is looked at (scripts/studio/check.js turretPitch)
const LAUNCHER_MOUNT = Object.freeze({ yaw: null, pitch: [20 * DEG, 60 * DEG], rate: [0.9, 0.6], kick: 0.35 }); // stowed at its rails' tilt
const TOWER_MOUNT = Object.freeze({ yaw: null, pitch: [-30 * DEG, 90 * DEG], rate: [3, 2.5], kick: 0 }); // round in about a second, inside its aim
const POPUP_MOUNT = Object.freeze({ yaw: null, pitch: [0, 80 * DEG], rate: [2, 1.6], kick: 1 }); // round to anywhere as it rises
const FLAK_BATTERY_MOUNT = Object.freeze({ yaw: null, pitch: [5 * DEG, 80 * DEG], rate: [1.1, 0.9], kick: 1 }); // big and slow: round in three seconds
const CARRIER_MOUNT = Object.freeze({ yaw: null, pitch: [6 * DEG, 75 * DEG], rate: [3.2, 1.6], kick: 1 }); // a rocket carrier's spine: round to anywhere as it sets
const SMOKE_MOUNT = Object.freeze({ yaw: null, pitch: [SMOKE_PITCH, SMOKE_PITCH], stow: SMOKE_PITCH, rate: [1.4, 0], kick: 1 }); // a smoke gun's: one angle, as a mortar's
const PD_MOUNT = Object.freeze({ yaw: null, pitch: [-10 * DEG, 90 * DEG], rate: [5, 4], kick: 0.2 }); // quick: it turns to each shot it brings down
export const CRADLE_MOUNT = Object.freeze({ yaw: [-19 * DEG, 19 * DEG], pitch: [-38 * DEG, 65 * DEG], rate: [1.5, 2.4], kick: 0.2 }); // a grazer's two guns, one on either cheek, tipping up together at whoever flies over it
export const WARDEN_MOUNT = Object.freeze({ yaw: null, pitch: [-8 * DEG, 80 * DEG], rate: [1.6, 1.4], kick: 0.2 }); // a warden's long guns, laid over its plough
export const GUNBOAT_MOUNT = Object.freeze({ yaw: null, pitch: [-20 * DEG, 90 * DEG], rate: [3, 2.5], kick: 0.2 }); // a deck dome, overhead included: round in about a second
export const BELLY_MOUNT = Object.freeze({ ...GUNBOAT_MOUNT, up: [0, -1, 0], pitch: [0, 90 * DEG] }); // turned over: level with the belly to straight down
export const POD_MOUNT = Object.freeze({ yaw: [0, 0], pitch: [0, 0], rate: [0, 0], kick: 0.15 }); // a frigate's pods: they only kick
const FIELD_MOUNT = Object.freeze({ yaw: null, pitch: [-25 * DEG, 25 * DEG], rate: [1.6, 0.8], kick: 0.4 }); // flat shots, and from a wall down to its foot
const TUBE_MOUNT = Object.freeze({ yaw: null, pitch: [58 * DEG, 58 * DEG], stow: 58 * DEG, rate: [1.5, 0], kick: 0.4 }); // a mortar's: its tube stands at one angle and lays itself round after you
export const KICKS = Object.freeze({ pivot: 0, elevates: true }); // a part that slides on its ship's one fixed launch mount as it fires

/**
 * A heat vent, facing -Z: a frame round a glowing radiator crossed by slats, across (a grille) or upright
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
export const spot = (d, pos, opts = {}) => part('core', 'sphere', [d, d, d], pos, { material: 'glow', ...opts });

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
 * rock (two halves closed on a glowing seam, two eyes): its bulk, by which it comes apart. A wild one is drawn as one of the
 * field's own stones with a geode in it (render/geodestone.js), yours as an animal.
 */
function mimicDesign(r) {
  const parts = [];
  const shard = (size, pos, opts = {}) => { r.int(0, 0x7fffffff); return part('shard', 'sphere', size, pos, { material: 'dark', ...opts }); };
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

/**
 * A weak spot on a cruiser or a capital ship: a glowing bulb in a ring of flesh, petals of flesh round it and glowing veins up it, on a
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
export function sink(parts, guns, foot) {
  for (const p of parts) p.pos = [p.pos[0], p.pos[1] - foot, p.pos[2]];
  for (const g of guns) g[1] -= foot;
  return foot;
}

/** How far `parts` reach from their centre: what a design is sized by (see finishPlan). */
export const reachOf = (parts) => Math.max(...parts.map((p) => Math.hypot(...p.pos) + Math.max(...p.size) / 2));

// ---------- the ground defences ----------

// Each is drawn from the kit (shipkit/ground.js, its pieces and its motion); its plan says where it stands, turns and
// fires from, and its bulk as a few boxes (what its smoke and its wreck go by). Boxes are [w, h, l], [x, y, z] up from
// the ground, and a paint; then what it turns with, and its eye or core (which every enemy's plan has).
const TURNS = { pivot: 0 }, LIFTS = { pivot: 0, elevates: true }; // on its mount's house, or on what lifts in it
const beadAt = (y, z, on) => [[0.3, 0.3, 0.3], [0, y, z], 'glow', on, 'eye']; // (the lamp or lens it is drawn with)
const lampAt = (y, z) => [[0.5, 0.1, 0.1], [-0.88, y, z], 'glow', undefined, 'eye']; // (the slit a vehicle sees by)
const BULK = Object.freeze({
  flak: [[[3.4, 1, 3.4], [0, 0.4, 0], 'dark'], [[2, 1.1, 2.3], [0, 1.45, 0], 'body', TURNS], [[0.8, 0.3, 1.2], [0, 1.62, -1.55], 'dark', LIFTS], beadAt(1.9, -0.9, TURNS)],
  quad: [[[3, 0.6, 3], [0, 0.35, 0], 'dark'], [[1.9, 1.5, 1.7], [0, 1.5, 0], 'body', TURNS], [[1.7, 0.6, 1.6], [0, 1.62, -1.2], 'dark', LIFTS], beadAt(2, -0.8, TURNS)],
  battery: [[[3.4, 0.6, 3.4], [0, 0.3, 0], 'dark'], [[2.8, 1.1, 2.8], [0, 1, 0.3], 'body', TURNS], [[2.3, 0.8, 2.9], [0, 1.9, -0.2], 'dark', LIFTS], beadAt(1.4, -1.3, TURNS)],
  beamtower: [[[3.4, 1, 3.4], [0, 0.5, 0], 'dark'], [[2, 5, 2], [0, 3.3, 0], 'body'], [[1.4, 2.6, 1.4], [0, 7, 0], 'body'], [[2.3, 1.8, 2], [0, 8.6, 0], 'body', TURNS], [[1.3, 1.2, 1.2], [0, 9.08, -0.6], 'dark', LIFTS], beadAt(9.08, -1.2, LIFTS)],
  mortar: [[[3.8, 1, 3.8], [0, 0.4, 0], 'dark'], [[2, 0.6, 2], [0, 0.8, 0], 'body', TURNS], [[1.4, 1.4, 2], [0, 0.95, -1.1], 'body', LIFTS], beadAt(0.95, -2, LIFTS)],
  fieldgun: [[[2.8, 0.4, 2.8], [0, 0.2, 0], 'dark'], [[2, 1, 1.4], [0, 1, 0], 'body', TURNS], [[0.3, 0.3, 3], [0, 1.15, -2], 'dark', LIFTS], beadAt(1.6, -0.4, TURNS)],
  popup: [[[8, 1, 8], [0, 0, 0], 'dark'], [[2.6, 2.4, 1.6], [0, 1.75, 0], 'dark', TURNS], [[1.7, 1.7, 3.2], [0, 4.5, 0], 'body', LIFTS], [[1, 1, 3.8], [0, 4.5, -3.5], 'dark', LIFTS], beadAt(4.5, -5.4, LIFTS)],
  flakbattery: [[[12, 1, 12], [0, 0.4, 0], 'dark'], [[9.4, 1.2, 9], [0, 1.5, 0], 'dark', TURNS], [[9.4, 3.6, 4], [0, 3.35, 0.7], 'body', TURNS], [[7.8, 2.6, 8.6], [0, 5.35, -4.1], 'dark', LIFTS], beadAt(5.35, -8.2, LIFTS)],
  rocketcarrier: [[[10.4, 1.7, 9.6], [0, 0.1, 0], 'dark'], [[5, 1.4, 10.4], [0, 0.95, 0], 'body'], [[2.4, 1.2, 2], [0, 2.7, 3], 'dark', TURNS], [[4.4, 1.6, 7.2], [0, 3.2, -0.2], 'body', LIFTS], [[1, 0.1, 0.1], [0, 1.6, -5.4], 'glow', undefined, 'eye']],
  repairrig: [[[8.2, 1.4, 8.2], [0, 0.1, 0], 'dark'], [[8.6, 1.5, 8.6], [0, 0.5, 0], 'body'], [[5, 1.2, 5], [0, 2, 0], 'body'], [[1.6, 0.1, 0.1], [0, 1.58, -4.1], 'glow', undefined, 'eye']],
  smokegun: [[[11.6, 1, 11.6], [0, 0.4, 0], 'dark'], [[8.4, 0.8, 8.4], [0, 1.35, 0], 'body', TURNS], [[1.9, 3.8, 4.6], [1.85, 3.2, 0.2], 'body', TURNS], [[2.6, 3.4, 2.6], [5, 6.8, 1.6], 'dark', TURNS], [[3.2, 3.2, 9.4], [-1.15, 3.85, -2.5], 'dark', LIFTS], [[0.7, 0.1, 0.1], [2.3, 1.8, -3.7], 'glow', TURNS, 'eye']],
  pointdef: [[[2.6, 0.5, 2.6], [0, 0.2, 0], 'dark'], [[1.2, 1.2, 1.2], [0, 1.7, 0.2], 'body', TURNS], [[0.3, 0.3, 1.4], [0, 1.45, -1.6], 'dark', LIFTS], beadAt(2.1, -0.4, TURNS)],
  radar: [[[2.6, 1.2, 2.4], [0, 0.6, 0], 'dark'], [[0.8, 1.6, 0.8], [0, 1.9, 0], 'dark'], [[4.6, 3.8, 1.4], [0, 4.4, 0], 'body'], beadAt(1, -1.2)],
  reactor: [[[8.6, 0.6, 3.8], [0, 0, 0], 'dark'], [[3, 3.4, 3.4], [-2.6, 2.55, 0], 'body'], [[3, 3.4, 3.4], [2.6, 2.55, 0], 'body'], [[2, 2.3, 2.3], [0, 2.55, 0], 'glow', undefined, 'core']],
  generator: [[[4, 1, 4], [0, 0.5, 0], 'dark'], [[2.4, 4, 2.4], [0, 2.8, 0], 'body'], [[2, 1.8, 2], [0, 5.7, 0], 'glow', undefined, 'core']],
  spitter: [[[3.2, 1.1, 3.2], [0, 0.3, 0], 'accent'], [[1, 2.2, 1], [0, 1.7, 0], 'dark'], [[1.5, 1.5, 2], [0, 3, 0], 'body', TURNS], [[1.3, 1.3, 1.8], [0, 3, -1.7], 'body', LIFTS], beadAt(3, -1.9, LIFTS)],
  eggsac: [[[5.6, 0.9, 5.6], [0, 0.2, 0], 'accent'], [[3, 3.4, 3], [0, 2.2, 0], 'body'], beadAt(3.9, 0)],
  hive: [[[5.1, 1.6, 5.1], [0, 0.3, 0], 'accent'], [[4.4, 1.8, 4.4], [0, 1.9, 0], 'body'], [[2.4, 2, 2.4], [0, 3, 0], 'dark'], beadAt(4, 0)],
  tallhive: [[[4.4, 1.6, 4.4], [0, 0.1, 0], 'accent'], [[1.8, 3.4, 1.8], [0, 2.6, 0], 'body'], [[2.4, 2.4, 2.4], [0, 5.6, -1.6], 'body'], beadAt(6.4, -2.1)],
  crawler: [[[2.4, 1.6, 6.8], [0, 1.9, 0], 'body'], [[1.6, 1.2, 1.8], [0, 1.4, -3.6], 'body'], beadAt(1.6, -4.3)],
  laden: [[[2.4, 1.6, 6.8], [0, 1.9, 0], 'body'], [[1.6, 1.2, 1.8], [0, 1.4, -3.6], 'body'], [[2, 2, 2.6], [0, 3.6, 1.6], 'accent'], beadAt(1.6, -4.3)],
  bowl: [[[4.2, 1.6, 4.2], [0, 0.8, 0], 'dark'], [[3.6, 2.4, 3.6], [0, 2.4, 0], 'body'], [[1.8, 1.8, 1.8], [0, 3.1, 0], 'glow', undefined, 'core']],
  hauler: [[[3, 0.8, 8.2], [0, 0.8, 0], 'dark'], [[3, 1.1, 2.7], [0, 1.5, -2.85], 'body'], [[2.7, 1.5, 5.2], [0, 2.05, 1.4], 'body'], lampAt(1.47, -4.05)],
  tanker: [[[3, 0.8, 8.2], [0, 0.8, 0], 'dark'], [[3, 1.1, 2.7], [0, 1.5, -2.85], 'body'], [[2.5, 2.5, 5.2], [0, 2.5, 1.4], 'body'], lampAt(1.47, -4.05)],
  'box car': [[[3, 0.8, 10], [0, 0.8, 0], 'dark'], [[3, 1.1, 0.9], [0, 1.7, -4.75], 'body'], [[2.7, 2.6, 8.8], [0, 2.6, 0.3], 'body'], lampAt(1.72, -5.05)],
  'hegemony stalker': [[[4.2, 2.4, 10.2], [0, 4.4, -0.3], 'body'], [[13, 3, 11], [0, 2.4, 0], 'dark'], [[7.2, 2.4, 7.8], [0, 8.6, 0.6], 'patch', TURNS], beadAt(8.7, -3.2, TURNS)],
  'compact stalker': [[[4.2, 1.6, 13], [0, 4.7, 0], 'body'], [[14, 4, 10], [0, 4.4, 0], 'dark'], [[2.8, 2.6, 5.6], [0, 7, 2.6], 'patch', TURNS], beadAt(8.4, 0.6, TURNS)],
  'tank car': [[[3, 0.8, 10], [0, 0.8, 0], 'dark'], [[3, 1.1, 0.9], [0, 1.7, -4.75], 'body'], [[2.8, 2.8, 8.6], [0, 2.6, 0.15], 'body'], lampAt(1.72, -5.05)],
});

/** An attacker's vehicle's bulk (shipkit/vehicles.js): its hull and what stands on it. */
const ATTACKER_BULK = [[[9.6, 2.6, 14], [0, 2.1, -0.6], 'body'], [[5, 2.4, 6.4], [0, 5, 1.4], 'patch', TURNS], beadAt(5, -2, TURNS)];
/** …and of one on the heavy hull. */
const HEAVY_BULK = [[[13, 3.6, 25], [0, 3, -0.6], 'body'], [[6.4, 5.6, 6.4], [0, 8, 1.2], 'patch']];

/** `bulk` as long and as wide as a battle's own form of a kind (`long`, `wide`: half its hull's; vehicles.js `fielded`), which its wreck is broken by. */
function fitted(bulk, long, wide) {
  const [[[x, , z]]] = bulk, by = [(2 * wide) / x, 1, (2 * long) / z], fit = (p) => p.map((v, i) => v * by[i]);
  return bulk.map(([size, at, ...rest]) => [fit(size), fit(at), ...rest]);
}

/** Defence `id` (ground.js GROUND) as `design`, with its one gun mount `mount` if it has guns, turning about its drawn hinge. */
function defence(id, design, mount = null) {
  const { foot, reach, guns = [], hinge, turnsAt = 0, long, wide } = GROUND[id], bulk = BULK[id] ?? (GROUND[id].reach > 12 && GROUND[id].vehicle ? HEAVY_BULK : ATTACKER_BULK);
  const shape = GROUND[id].bloom ? 'sphere' : 'box'; // a creature's bulk is round, a machine's square
  const parts = (long ? fitted(bulk, long, wide) : bulk).map(([size, [x, y, z], material, on, kind = 'mass']) => part(kind, shape, size, [x, y - foot, z], { material, ...on }));
  const built = { design, parts, engines: [], guns: guns.map(([x, y, z]) => [x, y - foot, z]), foot, reach };
  if (mount) built.pivots = [{ ...mount, at: [hinge[0], hinge[1] - foot, turnsAt], trunnion: turnsAt - hinge[2], guns: guns.map((_, k) => k) }];
  return built;
}

export const DESIGNS_OF_AIRFIELD = ['hegemony', 'compact', 'rogue'];
/** An airfield as `side` builds one (rogues', where it is nobody's). */
const airfieldDesign = (side, falls = false) => () => {
  const id = `${side} airfield${falls ? ' falls' : ''}`, { foot, reach } = GROUND[id];
  const parts = AIRFIELD_BULK.map(([size, [x, y, z], material, kind = 'mass']) => part(kind, 'box', size, [x, y - foot, z], { material }));
  return { design: id, parts, engines: [], guns: [], foot, reach };
};
const AIRFIELD_BULK = [[[13, 1, 27], [2, 0.5, -1], 'dark'], [[5, 3, 20], [-2, 2.5, 0], 'body'], [[0.3, 0.3, 0.3], [2, 4, 0], 'glow', 'eye']];
/** An airfield's plan as `side` builds it; `falls`: as it goes and what is left of it. */
export const planAirfieldFor = (side, falls = false) => finishPlan(null, 'airfield', airfieldDesign(DESIGNS_OF_AIRFIELD.includes(side) ? side : 'rogue', falls)(), AIRFIELD_REACH);

/** The shield generator: coils and a lit core in armoured claws, on pylons or low in its bowl. */
function generatorDesign(r) {
  if (!r.chance(0.5)) return defence('bowl', 'dish');
  r.next(); // (kept: the draws after it, the radius among them, fall as they always have)
  return defence('generator', 'pylon');
}

/** A flak gun: two long barrels in an armoured house behind its blast wall, or four on an open carriage. */
function flakDesign(r) {
  const twin = r.chance(0.5);
  r.next();
  return twin ? defence('flak', 'twin', FLAK_MOUNT) : defence('quad', 'quad', FLAK_MOUNT);
}

/** The flak gun of your own base's: its barrels come down below level too, for what is on the ground. */
export function planBaseFlak(rng) {
  const plan = planShip(rng, 'flak');
  return { ...plan, pivots: [{ ...plan.pivots[0], pitch: BASE_FLAK_PITCH, stow: FLAK_MOUNT.pitch[0] }] };
}

// The Bloom's creatures are drawn from the kit too (shipkit/bloomground.js). Each design's draws are kept, so the
// ones after them, the radius among them, fall as they always have.

/** A creature hive: a mound of armour over its brood, or a throat standing tall on buttresses and leaning out. */
function hiveDesign(r) {
  const mound = r.chance(0.5);
  r.next();
  return mound ? defence('hive', 'mound') : defence('tallhive', 'spire');
}

/**
 * A rooted spitter (an alien world's flak gun): a neck of sinew and bone over clawed roots, under a breech with three
 * long jaws round the gullet that is its one gun. It turns and cranes on its gun mount (FLAK_MOUNT, as a flak gun's
 * turret does); its foot stays rooted.
 */
function spitterDesign(r) {
  r.next();
  for (let k = r.int(3, 4); k > 0; k--) r.next();
  return defence('spitter', 'stalk', FLAK_MOUNT);
}

/** A hatching sac (an alien world's hive): a brood in its water under four leaves of armour, eggs still shut round it. */
function eggsacDesign(r) {
  r.next();
  for (let k = 3 * r.int(4, 6); k > 0; k--) r.next();
  return defence('eggsac', 'clutch');
}

export const UPRIGHT = [Math.PI / 2, 0, 0]; // a cylinder, cone, ring or disc stood upright
/** A convoy's vehicle (see gen/convoys.js) as `design`: drawn from the kit as a defence is (shipkit/convoy.js), its plan its bulk; a flak gun rides on its `deck`. */
function vehicle(design) {
  return { ...defence(design, design), deck: GROUND[design].deck - GROUND[design].foot };
}
/** What a vehicle's main gun and its light gun turn at (radians a second); a siege gun's hull does its turning. */
const LAYS = Object.freeze({ bunker: [1.6, 1.6], tank: [2.4, 1.6], siegegun: [0, 0], flaktank: [2.8, 2.2], rack: [2.2, 1.4], shield: [0, 0], greatrockets: [0, 0], arcgun: [1.8, 1.4], stalker: [2.4, 1.6], light: [5, 4] });
/**
 * An attacker's vehicle of `kind` as `side` builds it (shipkit/vehicles.js), as big as it is drawn: its main guns on their
 * turret, the light one, if it has one, riding that or on the hull itself. `size`: so many times as large as Cairn's (a front line's: sim/groundwar.js).
 */
export function planVehicle(rng, side, kind, size = 1) {
  const id = `${side} ${kind}`, { foot, main, light, fast, laid, reach, turrets, boxes, kind: of } = ATTACKERS[id];
  if (turrets) return finishPlan(rng, 'vehicle', crawlerBuilt(id), reach * size);
  const fixed = LAYS[of][0] === 0;
  const built = defence(id, id, { yaw: fixed ? [0, 0] : kind === 'bunker' ? [-1.15, 1.15] : null, pitch: laid, rate: LAYS[of], kick: 1 }), up = ([x, y, z]) => [x, y - foot, z];
  built.pivots[0].guns = built.pivots[0].guns.slice(0, main);
  if (boxes) built.boxes = grounded(boxes, foot);
  if (light) built.pivots.push({ ...(!fast && { on: 0 }), at: up(light.at), trunnion: light.hinge, yaw: null, pitch: [-0.1, 1.4], rate: LAYS.light, kick: 1, guns: light.muzzles.map((_, i) => main + i) });
  return finishPlan(rng, 'vehicle', built, reach * size);
}
/** `boxes` of a drawing whose ground is 0, about a middle `foot` over it. */
const grounded = (boxes, foot) => boxes.map(([x, y, z, ...half]) => [x, y - foot, z, ...half]);
/** A command crawler as drawn (shipkit/crawlers.js): its hull boxes, and each of its turrets on a mount of its own. */
function crawlerBuilt(id) {
  const { foot, turrets, boxes } = ATTACKERS[id], built = defence(id, id);
  built.boxes = grounded(boxes, foot);
  let n = 0;
  built.pivots = turrets.map(({ at: [x, y, z], muzzles, face, trunnion, yaw = null, pitch, rate }) => ({ ...(face && { face }), at: [x, y - foot, z], trunnion, yaw, pitch, rate, kick: 1, guns: muzzles.map(() => n++) }));
  return built;
}
const truckDesign = (r) => vehicle(r.chance(0.5) ? 'tanker' : 'hauler');
const railcarDesign = (r) => vehicle(r.chance(0.4) ? 'tank car' : 'box car');

/**
 * A crawler (an alien world's convoy, its migrating brood: see gen/convoys.js): an armoured beast on six legs behind a
 * ram of bone, its brood lit between its ribs; a laden one carries three great eggs open on its back. Its `deck` is its
 * back.
 */
function crawlerDesign(r) {
  const [id, design, deck] = r.chance(0.5) ? ['laden', 'humped', 4.1] : ['crawler', 'long', 2.8]; // (a laden one's rider roots in its first egg)
  return { ...defence(id, design), deck: deck - GROUND[id].foot };
}

/** A missile battery: three canisters that lift on their arms, their lids opening before a salvo. It is stowed at the tilt drawn. */
function batteryDesign(r) {
  const stow = r.range(0.45, 0.7);
  return defence('battery', 'battery', { ...LAUNCHER_MOUNT, stow });
}

/** A beam tower: an emitter in a fork at the head of a mast, the charge climbing the mast as it gathers. */
function beamTowerDesign(r) {
  r.next();
  return defence('beamtower', 'tower', TOWER_MOUNT);
}

/** A mine mortar: a short fat tube in a pit, its mines racked behind it. */
function mortarDesign(r) {
  r.next();
  return defence('mortar', 'mortar', TUBE_MOUNT);
}

/** A pop-up gun: sunk under two armoured lids till it rises on its column. */
function popupDesign(r) {
  r.next();
  return defence('popup', 'popup', POPUP_MOUNT);
}

/** A flak battery: ten barrels, five pairs side by side, in one cradle between two frames. */
function flakBatteryDesign(r) {
  r.next();
  return defence('flakbattery', 'tenfold', FLAK_BATTERY_MOUNT);
}

/** A rocket carrier: a split hull on four track pods, twelve rockets in three pods along its spine. */
function rocketCarrierDesign(r) {
  r.next();
  return defence('rocketcarrier', 'crawler', CARRIER_MOUNT);
}

/** A repair rig: a round crawler whose shell opens like a hand, three arms and five charges. No guns. */
function repairRigDesign(r) {
  r.next();
  return defence('repairrig', 'hand');
}

/** A smoke gun: one long fat mortar barrel off to one side, its bombs on an open chute on the other. */
function smokeGunDesign(r) {
  r.next();
  return defence('smokegun', 'smoke', SMOKE_MOUNT);
}

/** Point defence: a five-barrelled gun on three legs, a search panel behind it. */
function pointDefenseDesign(r) {
  r.next();
  return defence('pointdef', 'pointdef', PD_MOUNT);
}

/** A field gun: one long barrel on a wheeled carriage, for your base's wall and the ground past it. */
function fieldGunDesign(r) {
  r.next();
  return defence('fieldgun', 'fieldgun', FIELD_MOUNT);
}

/** A radar: a dish in a turning fork on its equipment cabin. No guns. */
function radarDesign(r) {
  r.next();
  return defence('radar', 'dish');
}

/**
 * A relay of `side`'s as the sim has it and as it breaks: a dish on a yoke at the head of a long mast, a ring of emitters
 * round the mast's middle and an equipment block at its foot. No guns. It is drawn by shipkit/relays.js.
 */
function relayDesign(r, _, side = 'hegemony') {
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
  return { design: `${side} relay`, parts, engines: [], guns: [] };
}

/** The old guard's ship, as the sim has it and as it breaks; it is drawn by shipkit/oldguard.js. `form` 2: the living hull has let go of it. */
function oldGuardDesign(r, loadout, form = 1) {
  const parts = [
    part('hull', 'chamfer', [1, 0.72, 4.6], [0, 0, -0.9], { taper: [0.2, 0.4] }),
    part('engine', 'cylinder', [1.1, 1.1, 1.3], [0, 0, 1.6], { material: 'dark' }),
    ...[0.42, -0.25].map((a) => part('wing', 'box', [2.3, 0.1, 1.1], [1.6 * Math.cos(a), 1.6 * Math.sin(a), 0.9], { mirror: true, rot: [0, -0.65, a], material: 'accent' })),
  ];
  return { design: `oldguard-${form === 1 ? 'held' : 'free'}`, parts, engines: [[0, 0, 2.2, 0.45]], guns: [[...OLD_GUARD_GUN]], reach: ROLE_RADIUS.oldguard[0] };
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
 * An allied freighter as the sim has it and as it breaks: a long cargo spine, pods down both flanks (and, stacked, along its back
 * too), a block of engines at its tail. No guns. It is drawn by shipkit/freighters.js as `look`, one of FREIGHTER_LOOKS, or as its
 * seed has it, from a stream of its own: what this draws from `r` comes before its radius and its paint, so it stays as it is.
 */
function freighterDesign(r, _, look = r.fork('look').pick(FREIGHTER_LOOKS)) {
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
  return { design: look, parts, engines, guns: [] };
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

/** How big the dropship of an attack on your base is (a battle on the ground has a larger one: sim/wardrops.js), and how fast its guns turn and lift (radians a second). */
export const LANDER_RADIUS = 45;
const LANDER_LAYS = Object.freeze([1.8, 1.4]);
/** The dropship of an attack on your base as `side` builds it, `size` times as big as it is drawn (shipkit/dropships.js): its guns turn as far as they are drawn to. What is hit of it, as it flies and as it stands open: sim/lander.js. */
export function planLander(rng, side, size = 1) {
  const { foot, guns, solids, breaks } = DROPSHIPS[side];
  return { ...finishPlan(rng, 'dropship', {
    design: `${side}-lander`, foot, reach: LANDER_RADIUS, engines: [],
    parts: solids.hull.map(([x, y, z, ...half]) => part('hull', 'box', half.map((v) => 2 * v), [x, y, z])),
    guns: guns.flatMap((g) => g.muzzles),
    pivots: guns.map(({ at, hinge, yaw, pitch }, n) => ({ at: [at[0], hinge[1], at[2]], trunnion: at[2] - hinge[2], yaw, pitch, rate: LANDER_LAYS, kick: 1, guns: [2 * n, 2 * n + 1] })),
  }, LANDER_RADIUS * size), cuts: breaks.map((z) => z * size) };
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

/** A cylinder part along the line from `a` to `b` ([x, y, z] points), `d` across. */
function strut(kind, a, b, d, opts) {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...v);
  const rot = [Math.atan2(-v[1], v[2]), Math.asin(v[0] / len), 0]; // turns the cylinder's Z onto the line
  return part(kind, 'cylinder', [d, d, len], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], { ...opts, rot });
}

// ---------- a capital ship's shield emitter ----------

/**
 * A capital ship's shield emitter, its top (+Y) out from the hull, on a foot: a mast wound with coils under a glowing
 * emitter (a coil), or a cage of four posts round a glowing core under a cap (a lantern).
 */
function emitterDesign(r) {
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

/** A drone of the Swarm's: a block with a gun out ahead and a pod at each corner, at `at`, `k` times its size. */
const droneParts = (at, k) => {
  const put = (x, y, z) => [at[0] + x * k, at[1] + y * k, at[2] + z * k], size = (...v) => v.map((n) => n * k);
  return [
    part('body', 'box', size(1.15, 1.15, 1.9), put(0, 0, 0.1)),
    part('gun', 'box', size(0.4, 0.4, 2.2), put(0, 0, -1.7), { material: 'dark' }),
    part('pod', 'box', size(0.74, 0.74, 1.7), put(1.55, 1.2, 0.25), { mirror: true }),
    part('pod', 'box', size(0.74, 0.74, 1.7), put(1.55, -1.2, 0.25), { mirror: true }),
  ];
};

/** The Swarm as its entry pictures it: drones in straight ranks. */
function droneSwarmDesign() {
  const parts = [];
  for (let row = -1; row <= 1; row++) for (const x of [0, 6]) parts.push(...droneParts([x, row * 5, Math.abs(row) * 1.5], 1).filter((p) => x > 0 || !p.mirror), ...(x > 0 ? droneParts([-x, row * 5, Math.abs(row) * 1.5], 1).filter((p) => !p.mirror) : []));
  return { design: 'ranks', parts, engines: [], guns: [] };
}

/** A cruiser's marker, as it is hit: its drum or lens, with the claws or the ring round it (its drawing: gen/shipkit/marker.js). */
function markerDesign() {
  return { design: 'marker', parts: [part('body', 'box', [12, 15, 12], [0, 0, 0]), part('claws', 'box', [24, 8, 24], [0, 1.5, 0], { material: 'metal' })], engines: [], guns: [] };
}

/** The Bloom's shell pod as it is hit, its foot down, half as wide as it is high (its drawing, and the soldier's: gen/shipkit/bloomarmy.js). */
function shellpodDesign() {
  return { design: 'shellpod', reach: POD_REACH, foot: 6.5, parts: [part('foot', 'box', [11, 7, 11], [0, -3, 0]), part('shell', 'box', [8, 12, 8], [0, 6, 0])], engines: [], guns: [] };
}
/** A soldier of its: the bell above, the ring below it; it hangs over the ground, touching nothing. */
function bellDesign() {
  return { design: 'bell', reach: BELL_REACH, foot: 3.2, parts: [part('bell', 'box', [3.6, 3.4, 3.6], [0, 1.4, 0]), part('ring', 'box', [6, 1, 6], [0, -1, 0], { material: 'accent' })], engines: [], guns: [] };
}
/** What goes ahead of some of them (sim/bulwark.js): its gate before, the rest of it behind, hung low (drawn in gen/shipkit/bulwark.js). */
function bulwarkDesign() {
  return { design: 'bulwark', reach: BULWARK_REACH, foot: 5.46, ground: 13.5, parts: [part('gate', 'box', [11.6, 6.2, 2.4], [0, 0.9, -4.4]), part('body', 'box', [10.6, 5.2, 10], [0, 0, 2.4], { material: 'accent' })], engines: [], guns: [] };
}

/** A command drone: a lantern between two plates, a big pod at each corner and a mast above and below. */
function commandDroneDesign() {
  const parts = [
    part('lantern', 'sphere', [2.9, 2.9, 2.9], [0, 0, 0], { material: 'glow' }),
    ...[-2.1, 2.1].map((z) => part('plate', 'box', [3.7, 3.7, 1], [0, 0, z])),
    ...[3.5, -3.5].map((y) => part('pod', 'box', [2.1, 2.1, 5.2], [4.5, y, 0.4], { mirror: true })),
    ...[3.5, -3.5].map((y) => part('band', 'box', [2.3, 2.3, 0.8], [4.5, y, -0.6], { mirror: true, material: 'accent' })),
    ...[6, -6].map((y) => part('mast', 'box', [0.4, 8, 0.4], [0, y, 0], { material: 'metal' })),
  ];
  return { design: 'lantern', parts, engines: [], guns: [] };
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
 * The Bloom's flyers (sim/bloomflyers.js), told in a few solids at their true size (`reach`: nothing scales them); they are drawn in
 * shipkit/bloomflyers.js. A striker: collars of shell in line round one bore, whose mouth is its muzzle.
 */
function strikerDesign() {
  const parts = [
    part('stern', 'cylinder', [3.4, 3.4, 3.4], [0, 0, 3.2]), part('collar', 'cylinder', [3.4, 3.4, 2.4], [0, 0, 0]), part('mouth', 'cylinder', [3.4, 3.4, 3], [0, 0, -3.2]),
    part('fin', 'chamfer', [1.2, 0.4, 9.6], [-1.1, -1.7, 0.4], { material: 'accent' }), eye(0.5, [-0.85, 1.2, -2.6]),
  ];
  return { design: 'striker', parts, engines: [[0, 0, 5.2]], guns: [[...STRIKER_MOUTH]], reach: ROLE_RADIUS.striker[0] };
}
/** A gunner: two unlike hulls side by side under one back, its guns on them. */
function gunnerDesign() {
  const parts = [
    part('hull', 'chamfer', [2.8, 2.6, 7.6], [-1.55, 0, -0.3]), part('hull', 'chamfer', [3, 2.8, 7], [1.55, -0.3, 0.8]), part('back', 'chamfer', [6.4, 0.8, 4.4], [0, 1.4, 0.4], { material: 'accent' }),
  ], guns = [], pivots = [];
  GUNNER_GUNS.forEach(({ at, out, apart, ...arc }, k) => {
    parts.push(part('gun', 'sphere', [1.2, 1.1, 1.2], at, { pivot: k }));
    const face = arc.face ?? [0, 0, -1], right = [-face[2], 0, face[0]];
    for (const s of [-1, 1]) {
      const off = (d) => at.map((v, i) => v + face[i] * d + right[i] * s * apart);
      parts.push(part('gun', 'cylinder', [0.3, 0.3, out * 0.8], off(out * 0.6), { pivot: k, elevates: true, material: 'dark', rot: [0, Math.atan2(-face[0], -face[2]), 0] }));
      guns.push(off(out));
    }
    pivots.push({ at, ...arc, rate: [1.7, 1.5], kick: 0.22, guns: [k * 2, k * 2 + 1] });
  });
  return { design: 'gunner', parts, engines: [[-1.55, 0, 3.4], [1.55, -0.3, 4.3]], guns, pivots, reach: ROLE_RADIUS.gunner[0] };
}
/** A shutter: great curved plates about an eye, which looks out ahead once they part. */
function shutterDesign() {
  const parts = [
    part('body', 'cylinder', [2.2, 2.2, 3], [0, 0, 2.6]), part('eye', 'sphere', [2.6, 2.6, 2.6], [0, 0, 0], { material: 'glow' }),
    part('plate', 'chamfer', [6.4, 4.4, 1], [0, 0.4, -2.8]), part('plate', 'chamfer', [1, 4.6, 5], [3.1, 0.2, -0.6], { mirror: true }), part('plate', 'chamfer', [5, 0.9, 5], [0, 2.6, -0.4], { material: 'accent' }),
  ];
  return { design: 'shutter', parts, engines: [[0, 0, 4.2]], guns: [[0, 0, -2]], reach: ROLE_RADIUS.shutter[0] };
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
 * A buzzsaw's saw ring, its axis (+Y) along its mount's normal: a dark steel disc ringed by an accent rim and teeth, round a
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
/** What goes under the wall (sim/digger.js): a ring on its rim, its middle 4.76 over the ground. */
function diggerDesign() {
  return { design: 'digger', reach: DIGGER_REACH, foot: 4.76, parts: [part('ring', 'box', [2.6, 8.2, 8.2], [0, 0, 0]), part('heart', 'box', [3.2, 3.2, 3.2], [0, 0, 0], { material: 'accent' })], engines: [], guns: [] };
}
/** What plants itself and shoots at the sky (sim/skyguard.js): 12.05 wide, 13.9 high and 20.2 long, its middle 6.95 over the ground: the drum it rolls on, the cradle on that, and its gun, level, on an axle 9.6 up, right over the drum's. Under its barrel there is nothing. */
function skyguardDesign() {
  const boxes = [[0, -4.25, 0, 6.025, 2.7, 2.7], [0, 2.7, 0, 4, 4.25, 3], [0, 2.65, -3.8, 2.2, 2.2, 10.1]]; // drum, cradle, gun: hit as they stand, not as one ball
  return { design: 'skyguard', reach: SKYGUARD_REACH, foot: 6.95, boxes, parts: boxes.map(([x, y, z, a, b, c], i) => part(['drum', 'cradle', 'gun'][i], 'box', [2 * a, 2 * b, 2 * c], [x, y, z], i === 1 ? { material: 'accent' } : {})), engines: [], guns: [] };
}

const DESIGNS = {
  droneswarm: [droneSwarmDesign], commanddrone: [commandDroneDesign], flagdrone: [commandDroneDesign], deckdrone: [commandDroneDesign], marker: [markerDesign], shellpod: [shellpodDesign], bell: [bellDesign], bulwark: [bulwarkDesign], digger: [diggerDesign], skyguard: [skyguardDesign],
  wayfarer: [wayfarerDesign], interceptor: [interceptorDesign], gunship: [gunshipDesign],
  tendership: [tendershipDesign], nightjar: [nightjarDesign], mattock: [mattockDesign], shepherd: [shepherdDesign], ironclad: [ironcladDesign], grafter: [grafterDesign], switchblade: [switchbladeDesign], starwake: [starwakeDesign],
  // The shared raider roles (dart to buzzsaw) and the side-unique ones have no designs here: only a side builds them (see sidekits.js).
  buzzblade: [sawDesign], aegisring: [aegisRingDesign], tetherarm: [tetherArmDesign],
  carrier: [(r, loadout, form = 3) => carrierPlan(form)], turret: [turretDesign], hangar: [hangarDesign],
  deckgun: [WARSHIP_PARTS.deckgun],
  pdturret: [turretDesign], terracegun: [turretDesign], bay: [hangarDesign], engine: [ventDesign], emitter: [emitterDesign], firenode: [nodeDesign], coolant: [capacitorDesign], coupling: [capacitorDesign], forge: [nodeDesign], root: [rootDesign], // a capital ship's parts, in its bosses' parts' designs
  crawlerrack: [nodeDesign], crawlergun: [nodeDesign], lampgun: [nodeDesign], breech: [capacitorDesign], recoilram: [capacitorDesign], keellens: [capacitorDesign], satdish: [capacitorDesign], satheart: [capacitorDesign], linewinch: [capacitorDesign], sterngate: [capacitorDesign], hornpeak: [capacitorDesign], sterndrive: [capacitorDesign], sheathfin: [capacitorDesign], sheathgun: [nodeDesign], sheathpoint: [capacitorDesign], sheathpeak: [nodeDesign], sheathengine: [capacitorDesign], // a cruiser's: sized here, drawn by its own mesh (render/cruiser.js)
  dreadnought: [(r, loadout, form = 3) => dreadnoughtPlan(form)], vent: [ventDesign],
  broadside: [WARSHIP_PARTS.broadside], slab: [WARSHIP_PARTS.slab], rack: [WARSHIP_PARTS.rack], core: [WARSHIP_PARTS.core], // the Dreadnought's (gen/warships)
  bridge: [WARSHIP_PARTS.bridge], // the Carrier's
  arsenal: [() => arsenalPlan()], frame: [WARSHIP_PARTS.frame], hatch: [WARSHIP_PARTS.hatch], rockets: [WARSHIP_PARTS.rockets], // the Arsenal's
  greatgate: [() => gatePlan()], gatebow: [gatePart(0)], gategun: [gatePart(3)], gatehood: [gatePart(6)], gatehorn: [gatePart(9)], gatepetal: [gatePart(12)], gateeye: [gatePart(18)], gateheart: [gatePart(19)], // the Gate's
  ghost: [() => ghostPlan()], falseghost: [() => ghostPlan()], nose: [WARSHIP_PARTS.nose], drive: [WARSHIP_PARTS.drive], veilmast: [WARSHIP_PARTS.veilmast], tailgun: [WARSHIP_PARTS.tailgun], // the Ghost's
  stormfort: [() => stormfortPlan()], stormcoil: [WARSHIP_PARTS.stormcoil], speargun: [WARSHIP_PARTS.speargun], stormrod: [WARSHIP_PARTS.stormrod], // the Storm Fort's
  barge: [bargePlan], rocketdrum: [WARSHIP_PARTS.rocketdrum], catchbeam: [WARSHIP_PARTS.catchbeam], scrapbank: [WARSHIP_PARTS.scrapbank], // the prison barge's
  organ: [() => organPlan()], organgun: [WARSHIP_PARTS.organgun], organsat: [WARSHIP_PARTS.organsat], organbay: [WARSHIP_PARTS.organbay], fork: [forkPlan], anvil: [anvilPlan], // the Organ's
  leech: [leechDesign], rider: [riderDesign], husk: [growthDesign], jelly: [jellyDesign], spore: [sporeDesign], mimic: [mimicDesign], needlefin: [needlefinDesign], veilwing: [veilwingDesign], barbshell: [barbshellDesign], skimmer: [skimmerDesign], striker: [strikerDesign], gunner: [gunnerDesign], shutter: [shutterDesign],
  devilfish: [() => devilfishPlan()], rayhorn: [WARSHIP_PARTS.rayhorn], raywing: [WARSHIP_PARTS.raywing], raytail: [WARSHIP_PARTS.raytail], // the Devilfish's
  generator: [generatorDesign], reactor: [() => defence('reactor', 'reactor')], airfield: DESIGNS_OF_AIRFIELD.map(airfieldDesign), flak: [flakDesign], hive: [hiveDesign],
  spitter: [spitterDesign], eggsac: [eggsacDesign],
  battery: [batteryDesign], fieldgun: [fieldGunDesign], beamtower: [beamTowerDesign], mortar: [mortarDesign], popup: [popupDesign], flakbattery: [flakBatteryDesign], rocketcarrier: [rocketCarrierDesign], repairrig: [repairRigDesign], smokegun: [smokeGunDesign], pointdef: [pointDefenseDesign], radar: [radarDesign],
  truck: [truckDesign], railcar: [railcarDesign], crawler: [crawlerDesign],
  beacontender: [beaconTenderDesign],
  livinghull: [livingHullDesign], oldguard: [oldGuardDesign],
  relay: [relayDesign], tender: [tenderDesign], freighter: [freighterDesign], dropship: [dropshipDesign], burner: [burnerDesign],
  station: [compactStationDesign, hegemonyStationDesign], // a side's own: planStation picks its side's
  ovarch: [() => ovarchPlan()], plate: [WARSHIP_PARTS.plate], gland: [WARSHIP_PARTS.gland], // the Ovarch's (gen/warships/ovarch.js)
  scrap: [scrapDesign], // a Reaver's plate (the Reaver itself only a side builds: see sidekits.js)
  ironmaw: [() => ironmawPlan()], capacitor: [capacitorDesign], pulser: [pulserDesign], launcher: [() => launcherPlan()], gear: [gearDesign],
  maelstrom: [() => maelstromPlan()], clamp: [WARSHIP_PARTS.clamp], // the Maelstrom's (gen/warships/maelstrom.js)
  prism: [() => prismPlan()], reflector: [WARSHIP_PARTS.reflector], lancer: [() => prismShipPlan('lancer')], guard: [() => prismShipPlan('guard')], splinter: [() => prismShipPlan('splinter')], // the Prism, its mirrors and the three ships it comes apart into (gen/warships/prism.js)
};

const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
/** A hit solid's spec (sim/solids.js), a box or a round one, `s` times the size. */
const scaleSolid = (b, s) => ({ ...b, center: scale3(b.center, s), ...(b.type === 'box' ? { half: scale3(b.half, s) } : { half: b.half * s, ...(b.type === 'ring' ? { inner: b.inner * s, outer: b.outer * s } : { radius: b.radius * s }) }) });

/**
 * A role's ship, scaled to its radius. A boss's plan also has `boxes` (its hit shape, [x, y, z, hx, hy, hz], and a yaw
 * about its upright axis when turned) and `mounts` (`{ kind, pos, normal }`: where its parts sit, and which way each
 * faces, with whatever else the mount carries; see createMount); a Reaver's, `slots` (mounts it fills as it goes: its
 * plates, see the world's stepStrips); a dreadnought's or a prism's,
 * `emitter` (where its beam starts); a ground target's, `foot` (how
 * far its base sits under its centre); a convoy vehicle's, `deck` (how far over its centre what it carries rides); an ovarch's, `sac` (where its burst goes out from and its brood leaves); an Ironmaw's, `maw` (the point between its
 * jaws, where its intake pulls, its shrapnel leaves and its jaws slam); a burner's, `sears` (where its fire leaves, and which way); a hinged one's, `hinge`; a plan with gun mounts, `pivots`
 * (see sim/pivots.js); a ship drawn from the kit, `fitted` (what it carries: gen/shipkit/fit.js). `radius`, if given, is the ship's radius in place of one from the role's range. `grow` scales the radius drawn from the role's range (a surface's required ground targets stand bigger than
 * its guards: see sim/world.js spawnGround), from the same draws, so a grown plan is its ungrown one scaled. `loadout` (armed; the player's ships only) adds the hardware for what is equipped, and null gives the
 * stock guns alone; the ship is never sized by it, so neither its hull nor its radius depends on what you fit. A
 * design is sized by how far its parts reach, or by its own `reach` (a
 * vehicle, whose trims size nothing).
 * A boss with forms (sim/boss.js BOSS_FORMS) is planned as its `form`, counted from 1, says; its last if none is given. A freighter's `form` is its look (shipkit/freighters.js), a relay's whose it is.
 * A raider role has no design here (a side builds it: see sidekits.js), so planning one throws.
 */
export function planShip(rng, role, radius = null, loadout = null, grow = 1, form = undefined) {
  if (!DESIGNS[role]) throw new Error(`a ${role} has no design of its own`);
  return finishPlan(rng, role, rng.pick(DESIGNS[role])(rng, loadout, form), radius, loadout, grow);
}

/** A warship's part of `kind`, as big as its own fitting is drawn (gen/warships/parts.js). */
export const planWarshipPart = (rng, kind, radius, design = WARSHIP_PARTS[kind]) => finishPlan(rng, kind, design(), radius);

/**
 * `built` (what one of `role`'s designs returns) as its plan, sized and scaled as planShip says. A side's frames
 * (sidekits.js) finish their designs here too.
 */
export function finishPlan(rng, role, built, radius = null, loadout = null, grow = 1) {
  const { design, engines, boxes, mounts, slots, emitter, foot, ground, deck, sears, hardpoints, hinge, reach, sac, sweep, maw, pivots, launchers, hatches, lifted, warship, bared, bareAt, breaks, falls, size, solids, apart, strip, thrusters, jetsFor } = built;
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
  radius ??= (size ?? rng.range(lo, hi)) * grow;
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
  const boxed = (b) => b.map((v, i) => (i < 6 ? v * s : v)); // its yaw stays
  return {
    role,
    design,
    radius,
    parts: parts.map(scale),
    ...(KIT_DESIGNS.includes(design) && { fitted: fittedOf(loadout) }),
    ...(lifted && { lifted }),
    engines: engines.map(([x, y, z, nozzle]) => [x * s, y * s, z * s, nozzle * s]),
    // A design's own side jets (an Organ's), or an engined ship's manoeuvring jets, placed on what it is sized by, so nothing fitted moves them.
    thrusters: thrusters ? thrusters.map((t) => ({ ...t, at: scale3(t.at, s), size: t.size * s })) : engines.length > 0 ? planThrusters(sized.map(scale), jetsFor ?? radius) : [],
    guns: guns.map((g) => scale3(g, s)),
    ...(sweep && { swept: guns.map(([x, y, z]) => scale3([x + Math.sign(x) * sweep[0], y + sweep[1], z + sweep[2]], s)) }), // where its folded wings have them
    ...(boxes && { boxes: boxes.map(boxed) }),
    ...(solids && { solids: solids.map((b) => scaleSolid(b, s)) }),
    ...(apart && { apart: Object.fromEntries(Object.entries(apart).map(([role, { at, out }]) => [role, { at: scale3(at, s), out }])) }),
    ...(bared && { bared: bared.map(boxed) }),
    ...(bareAt && { bareAt }),
    ...(warship && { warship }),
    ...(breaks && { breaks: breaks.map(({ center, spheres, ...more }) => ({ ...more, center: scale3(center, s), spheres: spheres.map((b) => b.map((v) => v * s)) })) }),
    ...(falls && { falls: { runs: falls.runs.map(([when, at, size, ...its]) => [when, scale3(at, s), size, ...its]), at: falls.at.map((p) => scale3(p, s)), large: falls.large } }),
    ...(mounts && { mounts: mounts.map((m) => ({ ...m, pos: scale3(m.pos ?? [0, 0, 0], s) })) }),
    ...(slots && { slots: slots.map((m) => ({ ...m, pos: scale3(m.pos, s) })) }),
    ...(emitter && { emitter: scale3(emitter, s) }),
    ...(foot !== undefined && { foot: foot * s }),
    ...(ground !== undefined && { ground: ground * s }),
    ...(deck !== undefined && { deck: deck * s }),
    ...(sears && { sears: sears.map(({ at, out }) => ({ at: scale3(at, s), out })) }),
    ...(hinge && { hinge: scale3(hinge, s) }),
    ...(sac && { sac: scale3(sac, s) }),
    ...(maw && { maw: scale3(maw, s) }),
    ...(launchers && { launchers: launchers.map((p) => scale3(p, s)) }),
    ...(hatches && { hatches: hatches.map((p) => scale3(p, s)) }),
    ...(strip && { strip: { craft: strip.craft, spots: strip.spots.map(([x, y, z, yaw]) => [x * s, y * s, z * s, yaw]), lifts: strip.lifts.map((p) => scale3(p, s)), catapults: strip.catapults.map((p) => scale3(p, s)), bow: strip.bow * s } }),
    ...(pivots && { pivots: pivots.map((p) => ({ ...p, at: scale3(p.at, s), kick: p.kick * s, ...(p.trunnion && { trunnion: p.trunnion * s }) })) }),
  };
}
