// The wingman drone's craft as plain data: one fixed design built from the ship kit's parts, drawing no rng. A
// dark fuselage tapering to a lit sensor eye, two swept stub wings, two small tail fins and one engine, with glow
// lines along its spine and the wings' leading edges. It flies at DRONE_RADIUS (render/drone.js) and docks, scaled
// down, in its cradle on your ship (gen/hardware.js). Axes as a ship's: forward = -Z, up = +Y, right = +X; mirrored
// parts are listed once (x > 0).
import { part } from './parts.js';

export const DRONE_GLOW = 0x8ff0ff; // its lights: the eye, the glow lines and the engine (your ship's cyan family)
export const DRONE_RADIUS = 1.2;    // under every ship's: the smallest player ship's is 2.2 and up
/** Its livery: a dark worn hull, unrimmed like your own ship, so it reads as yours and as no ally or enemy. */
export const DRONE_PALETTE = Object.freeze({ finish: 'worn', glare: 0.45, body: 0x48505a, accent: 0x2b3036, dark: 0x16191d, glow: DRONE_GLOW });

const DOCK_LENGTH = 0.46; // the docked craft's length on its cradle, in item units (its plate is 0.5 long)…
const DOCK_LIFT = 0.07;   // …and the height of its belly, resting on the cradle's arms over the plate
const ARM = 0.03;         // the side of a cradle arm's square post, in item units

/** The design at its own size, before it is scaled to DRONE_RADIUS. */
function droneDesign() {
  const glow = { material: 'glow' };
  const parts = [
    part('hull', 'chamfer', [0.46, 0.32, 2.03], [0, 0, -0.165], { taper: [0.3, 0.45] }),
    part('eye', 'box', [0.1, 0.03, 0.04], [0, 0.02, -1.2], glow),
    part('spine', 'chamfer', [0.16, 0.1, 1.0], [0, 0.15, 0.15], { material: 'dark', taper: [0.4, 0.6] }),
    part('line', 'box', [0.035, 0.02, 0.8], [0, 0.195, 0.15], glow),
    // A stub wing swept back from the hull's flank: its outline (x right, z back) about its own centre, its leading
    // edge from the root (0.15, -0.2) out to the tip (0.95, 0.35), where its glow line runs.
    part('wing', 'plate', [0.8, 0.06, 0.75], [0.55, -0.03, 0.175], { mirror: true, outline: [[-0.4, -0.375], [0.4, 0.175], [0.4, 0.325], [-0.4, 0.375]] }),
    part('line', 'box', [Math.hypot(0.8, 0.55), 0.025, 0.035], [0.55, 0, 0.075], { ...glow, mirror: true, rot: [0, -Math.atan2(0.55, 0.8), 0] }),
    part('fin', 'chamfer', [0.035, 0.3, 0.34], [0.17, 0.28, 0.6], { mirror: true, material: 'dark', rot: [0, 0, -0.35] }),
    part('engine', 'cylinder', [0.28, 0.28, 0.34], [0, 0, 0.99], { material: 'dark', taper: [0.85, 0.85] }),
    part('nozzle', 'disc', [0.18, 0.18, 0.01], [0, 0, 1.16], glow),
  ];
  return { parts, engines: [[0, 0, 1.175, 0.28]] };
}

const reach = (p) => Math.hypot(...p.pos) + Math.max(...p.size) / 2;

/** The craft's plan, a ship plan for `buildShipMesh`: scaled so its parts reach DRONE_RADIUS, as `planShip` sizes a ship. */
export function planDrone() {
  const { parts, engines } = droneDesign();
  const s = DRONE_RADIUS / Math.max(...parts.map(reach));
  const scale = (v) => v.map((x) => x * s);
  return {
    role: 'drone', design: 'drone', radius: DRONE_RADIUS,
    parts: parts.map((p) => ({ ...p, size: scale(p.size), pos: scale(p.pos), ...(p.outline && { outline: p.outline.map(scale) }) })),
    engines: engines.map(scale),
    guns: [],
  };
}

/**
 * The same craft docked in its cradle: its parts as the cradle's placer takes them ({ shape, size, pos, opts }, in
 * item units about the hardpoint), DOCK_LENGTH long with its belly at DOCK_LIFT. A cradle sits off the ship's centre
 * line, where a part's `mirror` would reflect it across the ship, so each mirrored part is spelled out on both sides
 * of the craft: its offset across, its turn about the upright and the long axes, and its outline reflected. Its
 * glow parts are lit in the drone's colour (`droneGlow`) and the rest are its hull (`droneHull`), so the ship's view
 * can hide the docked craft while the drone flies.
 */
export function dockedDrone() {
  const { parts } = planDrone();
  const k = DOCK_LENGTH / (Math.max(...parts.map((p) => p.pos[2] + p.size[2] / 2)) - Math.min(...parts.map((p) => p.pos[2] - p.size[2] / 2)));
  const belly = Math.min(...parts.map((p) => p.pos[1] - p.size[1] / 2));
  return parts.flatMap((p) => (p.mirror ? [1, -1] : [1]).map((side) => {
    const [rx, ry, rz] = p.rot;
    const opts = { material: p.material === 'glow' ? 'droneGlow' : 'droneHull', rot: [rx, side * ry, side * rz] };
    if (p.taper) opts.taper = p.taper;
    if (p.outline) opts.outline = p.outline.map(([x, z]) => [side * x * k, z * k]);
    return { shape: p.shape, size: p.size.map((v) => v * k), pos: [side * p.pos[0] * k, (p.pos[1] - belly) * k + DOCK_LIFT, p.pos[2] * k], opts };
  }));
}

/**
 * The cradle's two arms ({ size, pos }, in item units about the hardpoint): a square post under the middle of each
 * docked wing (its outline's mean corner), from the cradle's plate at `floor` up to the wing's underside.
 */
export function dockArms(floor) {
  return dockedDrone().filter((p) => p.shape === 'plate').map(({ pos: [x, y, z], size: [, h], opts: { outline } }) => {
    const [cx, cz] = outline.reduce(([a, b], [ox, oz]) => [a + ox / outline.length, b + oz / outline.length], [0, 0]);
    const top = y - h / 2;
    return { size: [ARM, top - floor, ARM], pos: [x + cx, (top + floor) / 2, z + cz] };
  });
}
