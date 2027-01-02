// Each side's look (see docs/superpowers/specs/2026-11-26-sides-design.md §4): the shared raider roles as a side
// builds them. A side's kit is its shape language: the Compact's long, symmetrical hulls with an azure stripe, swept
// blade wings and ring-shaped emitters; the Hegemony's angular hulls with layered armour down the flanks, forward
// prongs and terraced decks trimmed in orange; a rogue's a sound airframe of either kit's, its patching in panels and
// paint: a replaced panel in Compact ivory, a plate of Hegemony graphite, hazard stripes and its bounty's ring. Each role has one frame here, which lays out what the
// role works by (its guns and gun mounts, a saw's mount, a scavenger's maw, a pulse drone's emitter, a rammer's spike
// and glowing core) and dresses it in a kit. The sim flies, hits and breaks up what is planned here; what is drawn is the
// ship kit's (shipkit/raiders.js, oddraiders.js), in sidepaints.js's paint. shipplan.js has no design for these roles.
// Axes: forward = -Z, up = +Y, right = +X. Mirrored parts are listed once (x > 0).

import { BOXES, FALL as DESTROYER_FALL, REACH as DESTROYER_REACH } from '../sim/destroyer.js';
import { SINK, cannon, pair, part } from './parts.js';
import { ROGUE_RINGS, SIDE_IDS, ownSide } from '../sim/sides.js';
import { BELLY_MOUNT, BUZZ_SAW, CRADLE_MOUNT, GUNBOAT_MOUNT, KICKS, POD_MOUNT, UPRIGHT, WARDEN_MOUNT, eye, finishPlan, halfAt, hitBoxes, nacelle, planShip, plate, shockEmitter, sidePanel, topAt } from './shipplan.js';

/** The sides that build the shared raider roles: the playable sides (sim/sides.js), and rogues. */
export const RAIDER_SIDES = Object.freeze([...SIDE_IDS, 'rogue']);

/**
 * A kit's parts, each pushed onto `parts`:
 * - `hull(parts, { L, W, H, y, z, taper, nose })`: the main hull (always its first part, a flat-topped chamfer of kind
 *   `hull`, `taper` its share at the nose) and what the side bolts to it; returns the hull part.
 * - `prow(parts, { z, W, H, y })`: what stands ahead of a hull whose nose is at `z`.
 * - `wings(parts, { x0, span, z, chord, y })`: a mirrored pair, roots at x0; returns the +x tip's point.
 * - `tower(parts, { z, w, l, top, eyes })`: a superstructure on a deck at height `top`, its first part of kind
 *   `bridge`, a visor of `eyes` across its face; returns the bridge part.
 * - `emitter(parts, at, d, { mirror })`: a field emitter `d` across, facing along Z.
 * - `engine(parts, at, rad, len, { mirror })`: an engine, its nozzle in the side's engine colour; returns where it burns and its nozzle's width.
 */
const compact = {
  hull(parts, { L, W, H, y = 0, z = 0, taper = 0.3, nose = true }) {
    const hull = part('hull', 'chamfer', [W, H, L], [0, y, z], { taper: [taper, 1] });
    parts.push(hull, part('stripe', 'box', [W * taper * 0.45, 0.04, L * 0.8], [0, y + H / 2 + 0.01, z + L * 0.08], { material: 'accent' }));
    if (nose) parts.push(part('nose', 'cone', [W * taper, H * 0.5, L * 0.22], [0, y, z - L / 2 - L * 0.1]));
    return hull;
  },
  prow(parts, { z, W, y = 0 }) {
    const d = W * 0.45;
    parts.push(part('emitter', 'ring', [d, d, d * 0.14], [0, y, z - 0.02], { material: 'accent' }));
  },
  wings(parts, { x0, span, z, chord, y = 0 }) {
    const t = chord * 0.05;
    parts.push(plate('wing', [[x0, z - chord * 0.5], [span, z + chord * 0.8], [span, z + chord * 1.05], [x0, z + chord * 0.5]], t, y, { mirror: true }));
    parts.push(plate('stripe', [[x0, z - chord * 0.5], [span, z + chord * 0.8], [span, z + chord * 0.88], [x0, z - chord * 0.3]], t * 1.3, y, { mirror: true, material: 'accent' }));
    return [span, y, z + chord * 0.92];
  },
  tower(parts, { z, w, l, top, eyes = 0 }) {
    const h = w * 0.5, bridge = part('bridge', 'chamfer', [w, h, l], [0, top + h / 2 - SINK, z], { taper: [0.5, 0.6] });
    parts.push(bridge, part('stripe', 'chamfer', [w * 0.9, h * 0.25, l * 0.14], [0, top + h * 0.55, z + l * 0.3], { material: 'accent' }));
    visor(parts, eyes, w * 0.5, top + h * 0.5, z - l / 2 - 0.01);
    return bridge;
  },
  emitter(parts, [x, y, z], d, { mirror = false } = {}) {
    parts.push(part('emitter', 'ring', [d, d, d * 0.12], [x, y, z], { mirror, material: 'accent' }));
    parts.push(part('emitter', 'ring', [d * 0.8, d * 0.8, d * 0.05], [x, y, z], { mirror, material: 'glow' }));
  },
  engine(parts, [x, y, z], rad, len, { mirror = x > 0 } = {}) {
    const out = nacelle(parts, [x, y, z], rad, len, { mirror, glow: false });
    parts.push(part('nozzle', 'disc', [rad * 1.4, rad * 1.4, 0.01], [x, y, z + len * 0.585], { mirror, material: 'engine' }));
    return out;
  },
};

const hegemony = {
  hull(parts, { L, W, H, y = 0, z = 0, taper = 0.62 }) {
    const hull = part('hull', 'chamfer', [W, H, L], [0, y, z], { taper: [taper, 1] });
    const az = z + L * 0.12, ax = halfAt(hull, az - L * 0.25)[0] + W * 0.04, ay = y - H * 0.06; // the armour, down each flank
    parts.push(
      hull,
      part('armour', 'chamfer', [W * 0.14, H * 0.72, L * 0.5], [ax, ay, az], { mirror: true }),
      part('panel', 'box', [W * 0.15, 0.04, L * 0.5], [ax, ay + H * 0.36 + 0.01, az], { mirror: true, material: 'accent' }),
    );
    return hull;
  },
  prow(parts, { z, W, H, y = 0 }) {
    const x = W * 0.26, l = W * 0.6;
    parts.push(
      part('prong', 'chamfer', [W * 0.16, H * 0.4, l], [x, y, z - l * 0.4], { mirror: true, taper: [0.45, 0.6] }),
      part('prong', 'chamfer', [W * 0.1, H * 0.26, l * 0.3], [x, y, z - l * 0.95], { mirror: true, material: 'accent', taper: [0.3, 0.5] }),
    );
  },
  wings(parts, { x0, span, z, chord, y = 0 }) {
    parts.push(plate('wing', [[x0, z - chord * 0.4], [span, z - chord * 0.15], [span, z + chord * 0.55], [x0, z + chord * 0.75]], chord * 0.12, y, { mirror: true }));
    parts.push(part('panel', 'chamfer', [chord * 0.1, chord * 0.16, chord * 0.7], [span, y, z + chord * 0.2], { mirror: true, material: 'accent' }));
    return [span, y, z + chord * 0.2];
  },
  tower(parts, { z, w, l, top, eyes = 0 }) { // two terraced decks, each lipped in its trim
    const h1 = w * 0.4, h2 = w * 0.36, z2 = z + l * 0.2;
    const bridge = part('bridge', 'chamfer', [w, h1, l], [0, top + h1 / 2 - SINK, z], { taper: [0.8, 1] });
    const top1 = top + h1 - SINK;
    parts.push(
      bridge,
      part('panel', 'box', [w * 0.8, 0.04, l * 0.06], [0, top1 + 0.01, z - l * 0.47], { material: 'accent' }),
      part('deck', 'chamfer', [w * 0.62, h2, l * 0.55], [0, top1 + h2 / 2 - SINK, z2], { taper: [0.8, 1] }),
      part('panel', 'box', [w * 0.5, 0.04, l * 0.05], [0, top1 + h2 - SINK + 0.01, z2 - l * 0.25], { material: 'accent' }),
    );
    visor(parts, eyes, w * 0.8, top + h1 * 0.6, z - l / 2 - 0.01);
    return bridge;
  },
  emitter(parts, at, d, { mirror = false } = {}) { // a square frame lit inside by a thinner one
    square(parts, at, d, d * 0.12, 'accent', mirror);
    square(parts, at, d * 0.8, d * 0.04, 'glow', mirror);
  },
  engine(parts, [x, y, z], rad, len, { mirror = x > 0 } = {}) { // a square housing, a collar, a slot of a nozzle
    parts.push(
      part('engine', 'chamfer', [rad * 2.2, rad * 1.9, len], [x, y, z], { mirror, material: 'dark', taper: [0.85, 0.85] }),
      part('engine', 'chamfer', [rad * 2.5, rad * 2.2, len * 0.18], [x, y, z - len * 0.38], { mirror, material: 'accent' }),
      part('nozzle', 'box', [rad * 1.6, rad * 1.2, 0.04], [x, y, z + len / 2 + 0.01], { mirror, material: 'engine' }),
    );
    return [x, y, z + len / 2 + 0.06, rad * 2];
  },
};

/** A square frame `d` across of `bar`-thick bars in `material`, standing across Z at `at` (and its twin, if `mirror`). */
function square(parts, [x, y, z], d, bar, material, mirror) {
  for (const dy of [d / 2, -d / 2]) parts.push(part('emitter', 'chamfer', [d + bar, bar, bar], [x, y + dy, z], { mirror, material }));
  for (const sx of x === 0 ? [d / 2] : [x + d / 2, x - d / 2]) parts.push(part('emitter', 'chamfer', [bar, d, bar], [sx, y, z], { mirror: mirror || x === 0, material }));
}

/** `n` eyes in a row across a face `w` wide at height y, facing forward at z. */
function visor(parts, n, w, y, z) {
  const e = Math.min(0.2, (w * 0.8) / Math.max(n, 1));
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * e * 1.2;
    if (x >= 0) parts.push(eye(e, [x, y, z], { mirror: x > 0 }));
  }
}

/**
 * A rogue's kit: a sound airframe of one side's, drawn by `r`, every part of it that kit's own and as symmetrical as
 * the kit builds it. What makes it a rogue is its patching and paint (`finish`): its bounty rings round the hull's
 * forward half, one per ring of `bounty` (each part marked `bounty`, see withoutBounty), hazard bars across its nose, a replaced panel in Compact ivory (mid-span on
 * one wing, or on a wingless frame a plate on one side of its deck) and a plate of Hegemony graphite bolted
 * to the other flank.
 */
function rogueKit(r) {
  return { ...(r.chance(0.5) ? compact : hegemony), finish: scavenged };
}

function scavenged(parts, hull, r, bounty) {
  const [, y, z] = hull.pos, [, H, L] = hull.size, top = y + H / 2;
  for (let k = 0; k < bounty; k++) {
    const at = z - L * (0.22 - 0.09 * k), [hw, hh] = halfAt(hull, at), t = Math.min(hw, hh) * 0.2;
    parts.push({ ...part('stripe', 'ring', [2 * hw + t, 2 * hh + t, t], [0, y, at], { material: 'mark' }), bounty: true });
  }
  for (const dz of [0.42, 0.35]) {
    const bz = z - L * dz;
    parts.push(part('panel', 'box', [halfAt(hull, bz)[0] * 1.6, 0.05, L * 0.03], [0, top + 0.03, bz], { material: 'accent' }));
  }
  const side = r.chance(0.5) ? 1 : -1, wing = parts.find((x) => x.kind === 'wing' && x.shape === 'plate');
  if (wing) parts.push(replacedPanel(wing, side));
  else parts.push(deckPanel(parts, hull, side));
  parts.push(boltedPlate(parts, hull, -side));
}

/** Whether two parts' boxes, as laid out (unrotated, a mirrored part on both sides), intersect. */
function touches(a, b) {
  const hit = (x) => [0, 1, 2].every((k) => Math.abs(a.pos[k] - (k ? b.pos[k] : x)) < (a.size[k] + b.size[k]) / 2);
  return hit(b.pos[0]) || (b.mirror && hit(-b.pos[0]));
}

/**
 * A plate of graphite bolted to the hull's flank on `side`, turned to lie along its taper: at the foremost station
 * along the flank that nothing else covers (its bounty rings, a prong's root, armour), else a third of the way back
 * from its nose.
 */
function boltedPlate(parts, hull, side) {
  const [, y, z] = hull.pos, [, H, L] = hull.size;
  const at = (pz) => sidePanel('patch', hull, side, y, pz, H * 0.55, L * 0.16, { material: 'scrap' });
  for (let k = -8; k <= 8; k++) {
    const plate = at(z + L * 0.05 * k);
    if (!parts.some((x) => x !== hull && touches(plate, x))) return plate;
  }
  return at(z - L * 0.3);
}

/**
 * A wingless rogue's replaced panel: an ivory plate on the deck on `side`, a fifth of the hull's length long, beside
 * whatever stands on the deck there (its bridge, its stripe, a shield drone's core) and inside the deck's edge.
 */
function deckPanel(parts, hull, side) {
  const [, y, z] = hull.pos, [, H, L] = hull.size, top = y + H / 2, pz = z + L * 0.1, l = L * 0.2;
  const onDeck = (x) => x !== hull && Math.abs(x.pos[2] - pz) < (x.size[2] + l) / 2 && Math.abs(x.pos[1] - top) <= x.size[1] / 2 + 0.05;
  const inner = Math.max(0, ...parts.filter(onDeck).map((x) => Math.abs(x.pos[0]) + x.size[0] / 2)) + 0.04;
  const outer = Math.min(halfAt(hull, pz - l / 2)[0], halfAt(hull, pz + l / 2)[0]) * 0.92, px = side * (inner + outer) / 2;
  return part('patch', 'box', [outer - inner, 0.04, l], [px, topAt(hull, px, pz) + 0.01, pz], { material: 'patch' });
}

/**
 * A mid-span panel of `wing`'s plate (its outline root-lead, tip-lead, tip-trail, root-trail), from a fifth to
 * seven tenths of the way out, clear of whatever hangs at the tip, replaced in ivory, on the listed +x wing (`side` 1)
 * or its mirror (-1).
 */
function replacedPanel(wing, side) {
  const [cx, y, cz] = wing.pos, [p0, p1, p2, p3] = wing.outline.map(([x, dz]) => [cx + x, cz + dz]);
  const along = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const outline = [along(p0, p1, 0.2), along(p0, p1, 0.7), along(p3, p2, 0.7), along(p3, p2, 0.2)].map(([x, pz]) => [side * x, pz]);
  return plate('patch', side > 0 ? outline : outline.reverse(), wing.size[1] * 1.3, y, { material: 'patch' });
}

// ---------- the frames: each role as a side builds it ----------

/** A fighter: a slim hull behind its prow, wings at mid-length, guns under the wing roots, twin engines. */
function dartFrame(r, kit) {
  const L = r.range(3.8, 4.4), W = r.range(0.7, 0.85), H = 0.42, parts = [];
  const hull = kit.hull(parts, { L, W, H });
  kit.prow(parts, { z: -L / 2, W, H });
  const wz = L * 0.05, root = halfAt(hull, wz)[0];
  kit.wings(parts, { x0: root - SINK, span: r.range(1.5, 1.9), z: wz, chord: r.range(0.9, 1.1) });
  parts.push(eye(0.22, [0, H * 0.32, -L / 2 - 0.01]));
  kit.tower(parts, { z: L * 0.12, w: W * 0.55, l: L * 0.35, top: H / 2 });
  const gx = root * 0.7, gy = -H / 2 - 0.04, gz = wz - 0.55;
  parts.push(part('gun', 'cylinder', [0.1, 0.1, 0.9], [gx, gy, gz], { mirror: true, material: 'dark' }));
  const engine = kit.engine(parts, [W * 0.22, 0, L / 2 + 0.2], 0.16, 0.45);
  return { parts, hull, engines: pair(...engine), guns: pair(gx, gy, gz - 0.5) };
}

/** A broad wing behind a heavier hull, gun pods along the wingtips with an emitter behind each, a visor of three eyes. */
function straferFrame(r, kit) {
  const L = r.range(3.2, 3.8), W = r.range(1.1, 1.3), H = 0.7, parts = [];
  const hull = kit.hull(parts, { L, W, H });
  kit.prow(parts, { z: -L / 2, W, H });
  const wz = 0.2, tip = kit.wings(parts, { x0: halfAt(hull, wz)[0] - SINK, span: r.range(3.2, 3.8), z: wz, chord: r.range(1.3, 1.6) });
  parts.push(part('gun', 'cylinder', [0.26, 0.26, 1.4], [tip[0], tip[1], tip[2] - 0.4], { mirror: true, material: 'dark', taper: [0.6, 0.6] }));
  kit.emitter(parts, [tip[0], tip[1], tip[2] + 0.4], 0.5, { mirror: true });
  kit.tower(parts, { z: L * 0.1, w: W * 0.6, l: L * 0.4, top: H / 2, eyes: 3 });
  const engine = kit.engine(parts, [W * 0.25, 0, L / 2 + 0.25], 0.22, 0.6);
  return { parts, hull, engines: pair(...engine), guns: pair(tip[0], tip[1], tip[2] - 1.15) };
}

/** Low and broad: stub wings bent down to the ground, a lift fan on each shoulder, its engine up on a tall tail, a gun on either cheek. */
function grazerFrame(r, kit) {
  const L = r.range(4.2, 4.6), W = 1.1, H = 0.6, parts = [];
  const hull = kit.hull(parts, { L, W, H });
  kit.prow(parts, { z: -L / 2, W, H });
  const wz = 0.35, front = -L / 2;
  kit.wings(parts, { x0: halfAt(hull, wz)[0] - SINK, span: r.range(2.2, 2.5), z: wz, chord: 1.5, y: -0.05 });
  parts.push(
    part('fan', 'ring', [0.85, 0.85, 0.3], [0.95, 0.12, -0.9], { mirror: true, rot: [Math.PI / 2, 0, 0], material: 'dark' }),
    part('tail', 'chamfer', [0.16, 1.3, 1], [0, H / 2 + 0.55, L * 0.36], { material: 'accent' }),
    eye(0.24, [0, H * 0.3, front - 0.01]),
  );
  const at = [0, -0.1, -1.05], guns = []; // (as they are drawn: shipkit/grazer.js CRADLE)
  for (const x of [-0.72, 0.72]) guns.push(cannon(parts, [x, at[1], at[2] - 0.75], 1.2, 0.06, { mirror: false, rings: 1, pivot: 0 }));
  const engine = kit.engine(parts, [0, H / 2 + 1.25, L / 2 + 0.05], 0.28, 0.9, { mirror: false });
  return { parts, hull, engines: [engine], guns, pivots: [{ ...CRADLE_MOUNT, at, guns: [0, 1] }] };
}

/** A short heavy hull behind its ram spike, its core glowing in a slot on its back, stub wings, twin engines. */
function rammerFrame(r, kit) {
  const L = r.range(2.8, 3.4), W = r.range(1.4, 1.8), H = r.range(0.9, 1.1), parts = [];
  const hull = kit.hull(parts, { L, W, H });
  kit.prow(parts, { z: -L / 2, W, H });
  parts.push(
    part('spike', 'cone', [W * 0.35, H * 0.45, L * 0.6], [0, 0, -L / 2 - L * 0.25], { material: 'accent' }),
    part('core', 'box', [W * 0.3, 0.06, L * 0.28], [0, H / 2 + 0.04, -L * 0.22], { material: 'glow' }),
    eye(0.24, [0, H * 0.32, -L / 2 - 0.01]),
  );
  kit.wings(parts, { x0: halfAt(hull, L * 0.15)[0] - SINK, span: W * 0.95, z: L * 0.15, chord: 0.8 });
  const engine = kit.engine(parts, [W * 0.28, 0, L / 2 + 0.2], 0.3, 0.6);
  return { parts, hull, engines: pair(...engine), guns: [] };
}

/** A narrow hull over one long barrel on its centre line, an emitter at the muzzle, wings aft and one engine. */
function sniperFrame(r, kit) {
  const L = r.range(3.2, 3.8), W = 0.7, H = 0.55, B = r.range(2.4, 3.0), parts = [];
  const hull = kit.hull(parts, { L, W, H });
  kit.prow(parts, { z: -L / 2, W, H });
  const front = -L / 2, by = -H / 2 - 0.08, back = front + 0.6, tip = back - B;
  parts.push(
    part('gun', 'cylinder', [0.16, 0.16, B], [0, by, back - B / 2], { material: 'dark' }),
    part('gun', 'ring', [0.25, 0.25, 0.06], [0, by, back - B * 0.4], { material: 'accent' }),
    part('gun', 'ring', [0.25, 0.25, 0.06], [0, by, back - B * 0.65], { material: 'accent' }),
    eye(0.2, [0, H * 0.32, front - 0.01]),
  );
  kit.emitter(parts, [0, by, tip + 0.25], 0.42);
  kit.wings(parts, { x0: halfAt(hull, L * 0.15)[0] - SINK, span: r.range(1.2, 1.6), z: L * 0.15, chord: 0.8 });
  const engine = kit.engine(parts, [0, 0, L / 2 + 0.15], 0.25, 0.5, { mirror: false });
  return { parts, hull, engines: [engine], guns: [[0, by, tip - 0.1]] };
}

/** A wide flat hull, mines racked down its flanks, a dispenser bay glowing at its tail between twin engines. */
function minelayerFrame(r, kit) {
  const W = r.range(2.4, 2.9), L = r.range(2.6, 3.1), H = 0.7, parts = [];
  const hull = kit.hull(parts, { L, W, H, taper: 0.55 });
  kit.prow(parts, { z: -L / 2, W, H });
  parts.push(
    part('bay', 'chamfer', [W * 0.45, 0.5, 0.6], [0, -0.05, L / 2 + 0.2], { material: 'dark' }),
    part('core', 'box', [W * 0.32, 0.08, 0.04], [0, -0.05, L / 2 + 0.51], { material: 'glow' }),
    eye(0.2, [W * 0.1, H * 0.32, -L / 2 - 0.01], { mirror: true }),
  );
  for (const z of [-L * 0.15, L * 0.12]) parts.push(part('mine', 'sphere', [0.42, 0.42, 0.42], [halfAt(hull, z)[0] + 0.12, -0.05, z], { mirror: true, material: 'accent' }));
  kit.tower(parts, { z: L * 0.05, w: W * 0.35, l: L * 0.4, top: H / 2 });
  const engine = kit.engine(parts, [W * 0.36, 0, L / 2 + 0.2], 0.28, 0.5);
  return { parts, hull, engines: pair(...engine), guns: [] };
}

/**
 * A courier (an intercept's, see sim/intercept.js): built to run, not to fight. A long sealed hull with no guns and no
 * wings, its cargo in canisters racked three to a flank, a small tower set far aft, a cluster of four engines, and its
 * jump ring (the side's emitter, lit) standing astern of them.
 */
function courierFrame(r, kit) {
  const L = r.range(5.6, 6.4), W = r.range(1, 1.2), H = 0.8, parts = [];
  const hull = kit.hull(parts, { L, W, H, taper: 0.5 });
  parts.push(eye(0.2, [0, H * 0.3, -L / 2 - 0.01]));
  const cl = L * 0.17, cd = r.range(0.42, 0.5);
  for (const z of [-L * 0.2, 0, L * 0.2]) parts.push(part('canister', 'cylinder', [cd, cd, cl], [halfAt(hull, z)[0] + cd * 0.35, -H * 0.12, z], { mirror: true, material: 'dark' }));
  kit.tower(parts, { z: L * 0.3, w: W * 0.5, l: L * 0.18, top: H / 2, eyes: 1 });
  const ez = L / 2 + 0.2, ex = W * 0.24;
  const upper = kit.engine(parts, [ex, H * 0.18, ez], 0.16, 0.5);
  const lower = kit.engine(parts, [ex, -H * 0.18, ez], 0.16, 0.5);
  kit.emitter(parts, [0, 0, ez + 0.55], W * 0.95);
  return { parts, hull, engines: [...pair(...upper), ...pair(...lower)], guns: [] };
}

/** A long hull under its tower, missile pods slung at the tips of its wings (its guns their launch points). */
function frigateFrame(r, kit) {
  const L = r.range(5, 6), W = 1.1, H = 0.9, parts = [];
  const hull = kit.hull(parts, { L, W, H });
  kit.prow(parts, { z: -L / 2, W, H });
  parts.push(eye(0.3, [0, H * 0.32, -L / 2 - 0.01]));
  kit.tower(parts, { z: L * 0.15, w: 0.7, l: 1.4, top: H / 2, eyes: 1 });
  const py = -0.1, wz = L * 0.05, tip = kit.wings(parts, { x0: halfAt(hull, wz)[0] - SINK, span: r.range(1.4, 1.7), z: wz, chord: 1.2, y: py });
  const px = tip[0], pl = 2.0, pz = tip[2] - 0.3, mouth = pz - pl / 2;
  parts.push(part('pod', r.chance(0.5) ? 'cylinder' : 'chamfer', [0.45, 0.45, pl], [px, py, pz], { mirror: true, material: 'accent', ...KICKS }));
  for (const dy of [-0.11, 0.11]) parts.push(part('tube', 'cylinder', [0.14, 0.14, 0.12], [px, py + dy, mouth], { mirror: true, material: 'dark', ...KICKS }));
  const engine = kit.engine(parts, [0.35, 0, L / 2 + 0.25], 0.32, 0.6);
  const pivots = [{ ...POD_MOUNT, at: [0, py, pz], guns: [0, 1] }]; // its pods launch along themselves and kick back
  return { parts, hull, engines: pair(...engine), guns: pair(px, py, mouth - 0.3), pivots };
}

/** A small hull inside its side's emitter, on struts, its core glowing on its back. */
function shielderFrame(r, kit) {
  const R = r.range(1.1, 1.3), L = 1.6, W = 1, H = 0.8, parts = [];
  const hull = kit.hull(parts, { L, W, H, taper: 0.6, nose: false });
  const ez = 0.15, hw = halfAt(hull, ez)[0];
  parts.push(
    part('core', 'sphere', [0.45, 0.45, 0.45], [0, H / 2 + 0.12, -0.1], { material: 'glow' }),
    eye(0.24, [0, 0, -L / 2 - 0.01]),
    part('strut', 'chamfer', [R - hw, 0.1, 0.2], [(R + hw) / 2, 0, ez], { mirror: true, material: 'dark' }),
  );
  kit.emitter(parts, [0, 0, ez], R * 2);
  const engine = kit.engine(parts, [0, 0, L / 2 + 0.15], 0.2, 0.35, { mirror: false });
  return { parts, hull, engines: [engine], guns: [] };
}

/**
 * A gunboat: two turret domes on its deck, fore and aft (a monitor's layout) or side by side (a bastion's), and one
 * under its belly, each a gun mount with twin barrels, its tower aft of them.
 */
function gunboatFrame(r, kit) {
  const W = r.range(2.6, 3.0), H = 1.3, L = r.range(5, 5.8), parts = [];
  const hull = kit.hull(parts, { L, W, H, taper: 0.7 });
  kit.prow(parts, { z: -L / 2, W, H });
  kit.tower(parts, { z: L * 0.25, w: 1.0, l: 1.2, top: H / 2, eyes: 3 });
  kit.wings(parts, { x0: halfAt(hull, L * 0.2)[0] - SINK, span: W * 0.95, z: L * 0.2, chord: L * 0.22 });
  const monitor = r.chance(0.5);
  const spots = monitor ? [[0, -L * 0.31], [0, -L * 0.04]] : [[W * 0.3, -L * 0.12], [-W * 0.3, -L * 0.12]];
  const domes = [...spots.map(([x, z]) => [x, z, 1, GUNBOAT_MOUNT]), [0, 0, -1, BELLY_MOUNT]];
  const guns = [], pivots = [];
  domes.forEach(([x, z, out, mount], k) => {
    const y = out > 0 ? topAt(hull, x, z) : hull.pos[1] - halfAt(hull, z)[1], on = { pivot: k }, axis = y + 0.35 * out;
    parts.push(part('turret', 'ring', [1.0, 1.0, 0.12], [x, y + 0.02 * out, z], { rot: [Math.PI / 2, 0, 0], material: 'dark' }));
    parts.push(part('turret', 'sphere', [0.9, 0.9, 0.9], [x, y + 0.1 * out, z], on));
    parts.push(part('eye', 'box', [0.36, 0.07, 0.04], [x, y + 0.2 * out, z - 0.43], { material: 'glow', ...on }));
    for (const dx of [-0.16, 0.16]) guns.push(cannon(parts, [x + dx, axis, z - 0.36], 0.55, 0.05, { mirror: false, rings: 1, pivot: k }));
    pivots.push({ ...mount, at: [x, axis, z], guns: [guns.length - 2, guns.length - 1] });
  });
  const engine = kit.engine(parts, [W * 0.3, 0, L / 2 + 0.3], 0.45, 0.8);
  return { parts, hull, engines: pair(...engine), guns, pivots };
}

/** A warden: a plough three ships wide before a hull slung behind it, two lift engines a side, twin long guns in a turret that looks over the plough. */
function wardenFrame(r, kit) {
  const W = 4.2, H = 3, L = r.range(13, 13.6), z = 1.4, parts = [];
  const hull = kit.hull(parts, { L, W, H, z, taper: 0.7 });
  parts.push(
    part('plough', 'chamfer', [8.6, 4.6, 0.7], [3.75, -0.3, -6.6], { mirror: true, rot: [0, -0.5, 0], material: 'accent' }),
    part('lift', 'ring', [4, 4, 1.7], [4.7, -0.1, -0.7], { mirror: true, rot: [Math.PI / 2, 0, 0], material: 'dark' }), // (as they are drawn: shipkit/warden.js LIFTS)
    part('lift', 'ring', [4, 4, 1.7], [4.55, -0.1, 4.5], { mirror: true, rot: [Math.PI / 2, 0, 0], material: 'dark' }),
  );
  kit.tower(parts, { z: 3.6, w: 1.7, l: 2.4, top: H / 2, eyes: 3 });
  const at = [0, 3.4, -2.1], guns = []; // (as it is drawn: shipkit/warden.js DECK)
  parts.push(part('turret', 'chamfer', [2.8, 1.2, 3], at, { pivot: 0 }));
  for (const x of [-0.62, 0.62]) guns.push(cannon(parts, [x, at[1], at[2] - 3.7], 7.4, 0.2, { mirror: false, rings: 1, pivot: 0 }));
  const engine = kit.engine(parts, [1, 0, 8], 0.7, 1.4);
  return { parts, hull, engines: pair(...engine), guns, pivots: [{ ...WARDEN_MOUNT, at, guns: [0, 1] }] };
}

/** A pulse drone's emitter (a dish or a horn) on the nose of a short hull with small wings, one engine astern. */
function pulsedroneFrame(r, kit) {
  const horn = r.chance(0.5), L = 2, W = 1.5, H = 1.2, parts = [];
  const hull = kit.hull(parts, { L, W, H, z: 0.3, taper: 0.7, nose: false });
  parts.push(...shockEmitter(horn), eye(0.3, [0, -0.4, -0.71]));
  kit.wings(parts, { x0: halfAt(hull, 0.4)[0] - SINK, span: 1.5, z: 0.4, chord: 0.7 });
  const engine = kit.engine(parts, [0, 0, 1.4], 0.3, 0.5, { mirror: false });
  return { parts, hull, engines: [engine], guns: [] };
}

/** A scavenger's intake (a grille or a scoop, its maw glowing deep inside) on the front of a squat hull. */
function scavengerFrame(r, kit) {
  const scoop = r.chance(0.5), W = r.range(2.7, 3.1), H = r.range(1.6, 1.9), L = 3.4, front = 0.3 - L / 2, parts = [];
  const hull = kit.hull(parts, { L, W, H, z: 0.3, taper: 0.85, nose: false });
  parts.push(eye(0.6, [0, H / 2 - 0.15, front - 0.03]));
  if (scoop) {
    parts.push(
      part('scoop', 'cone', [W * 0.95, W * 0.95, 1.0], [0, -0.1, front - 0.45], { rot: [0, Math.PI, 0], material: 'accent' }),
      part('lip', 'ring', [W * 0.95, W * 0.95, 0.18], [0, -0.1, front - 0.9], { material: 'dark' }),
      part('maw', 'disc', [W * 0.5, W * 0.5, 0.01], [0, -0.1, front - 0.02], { rot: [0, Math.PI, 0], material: 'heat' }),
    );
  } else {
    parts.push(
      part('maw', 'disc', [W * 0.8, H * 0.6, 0.01], [0, -0.1, front - 0.02], { rot: [0, Math.PI, 0], material: 'heat' }),
      part('lip', 'chamfer', [W * 0.95, 0.25, 0.5], [0, H * 0.35, front - 0.15], { material: 'dark' }),
      part('lip', 'chamfer', [W * 0.95, 0.25, 0.5], [0, -H * 0.45, front - 0.15], { material: 'dark' }),
    );
    for (const y of [-0.3, 0, 0.3]) parts.push(part('grate', 'box', [W * 0.78, 0.1, 0.12], [0, y * H - 0.1, front - 0.1], { material: 'dark' }));
  }
  kit.tower(parts, { z: 0.8, w: W * 0.5, l: L * 0.45, top: H / 2 });
  const engine = kit.engine(parts, [W * 0.3, 0, 0.3 + L / 2 + 0.3], 0.35, 0.7);
  return { parts, hull, engines: pair(...engine), guns: [], maw: [0, -0.1, front - (scoop ? 0.6 : 0.3)] };
}

/** A buzzsaw's saw on its mount (stood upright in a fork, or laid flat on a sled) ahead of a short hull. */
function buzzsawFrame(r, kit) {
  const fork = r.chance(0.5), parts = [];
  const [W, H] = fork ? [1.5, 1] : [2, 0.6];
  const hull = kit.hull(parts, { L: 2.4, W, H, z: 0.5, taper: 0.6, nose: false });
  let mount;
  if (fork) {
    parts.push(
      part('prong', 'chamfer', [0.22, 0.5, 1.6], [0.32, 0, -1.1], { mirror: true, material: 'accent', taper: [0.7, 0.6] }),
      part('strut', 'cylinder', [0.2, 0.2, 0.86], [0, 0, -1.8], { rot: [0, Math.PI / 2, 0] }),
      eye(0.36, [0, 0.36, -0.71]),
    );
    mount = { kind: 'buzzblade', size: BUZZ_SAW, pos: [0, 0, -1.8], normal: [1, 0, 0], turn: 1 };
  } else {
    parts.push(
      part('shelf', 'chamfer', [1.2, 0.22, 1.1], [0, -0.12, -1.1], { material: 'accent', taper: [0.6, 1] }),
      part('strut', 'cylinder', [0.3, 0.3, 0.3], [0, 0.05, -1.9], { rot: UPRIGHT }),
      eye(0.42, [0, 0.22, -0.71]),
    );
    mount = { kind: 'buzzblade', size: BUZZ_SAW, pos: [0, 0.15, -1.9], normal: [0, 1, 0], turn: 1 };
  }
  kit.tower(parts, { z: 0.8, w: W * 0.45, l: 1.2, top: H / 2 });
  const engine = kit.engine(parts, [fork ? 0 : 0.5, 0, 1.95], 0.34, 0.6, { mirror: !fork });
  return { parts, hull, engines: fork ? [engine] : pair(...engine), guns: [], mounts: [mount] };
}

/** How far a natural design's parts reach from its centre, as finishPlan measures it. */
const reachOf = (parts) => Math.max(...parts.map((p) => Math.hypot(...p.pos) + Math.max(...p.size) / 2));

/** An Aegis's shield ring (its `aegisring` part), as a share of its radius. */
export const AEGIS_RING = 0.32;

/**
 * The Aegis (the Compact's own, see sim/sides.js OWN_SIDE): a long spine narrowing to its needle nose, its lance's
 * barrel down its keel to an emitter at the muzzle, a shield ring (its breakable `aegisring` part) mounted round its
 * middle on four struts, swept blade wings and a sleek tower aft, twin engines.
 */
function aegisFrame(r, kit) {
  const L = r.range(7.2, 8), W = 0.85, H = 0.62, parts = [];
  const hull = kit.hull(parts, { L, W, H, taper: 0.32 });
  kit.prow(parts, { z: -L / 2, W, H });
  const front = -L / 2, by = -H / 2 - 0.09, B = L * 0.55, back = front + L * 0.3, tip = back - B; // its muzzle just past the needle nose
  parts.push(
    part('gun', 'cylinder', [0.17, 0.17, B], [0, by, back - B / 2], { material: 'dark' }),
    eye(0.2, [0, H * 0.3, front - 0.01]),
  );
  kit.emitter(parts, [0, by, tip + 0.2], 0.4);
  const wz = L * 0.27;
  const span = r.range(1.7, 2.1), chord = r.range(1.1, 1.3);
  kit.wings(parts, { x0: halfAt(hull, wz)[0] - SINK, span, z: wz, chord });
  kit.tower(parts, { z: L * 0.2, w: W * 0.6, l: L * 0.17, top: H / 2, eyes: 1 });
  const engine = kit.engine(parts, [W * 0.24, 0, L / 2 + 0.22], 0.24, 0.55);
  const rz = -L * 0.06, R = AEGIS_RING * reachOf(parts), [hw, hh] = halfAt(hull, rz); // the ring's radius before scaling
  parts.push(
    part('strut', 'chamfer', [R - hw, 0.08, 0.16], [(R + hw) / 2, 0, rz], { mirror: true, material: 'dark' }),
    part('strut', 'chamfer', [0.08, R - hh, 0.16], [0, (R + hh) / 2, rz], { material: 'dark' }),
    part('strut', 'chamfer', [0.08, R - hh, 0.16], [0, -(R + hh) / 2, rz], { material: 'dark' }),
  );
  const ring = { kind: 'aegisring', size: AEGIS_RING, pos: [0, 0, rz], normal: [0, 0, -1], turn: 1 };
  // Hit as its spine (nose to engines, its lance under it) and its wings, so its ring (a part of its own, hit as a
  // sphere) stands out of it to be shot.
  const nose = tip - 0.1, tail = L / 2 + 0.6;
  const boxes = [[0, -0.1, (nose + tail) / 2, W * 0.6, H * 0.75, (tail - nose) / 2], [0, 0, wz + chord * 0.3, span, 0.2, chord * 0.75]];
  return { parts, hull, engines: pair(...engine), guns: [[0, by, tip - 0.05]], mounts: [ring], boxes };
}

/** A plate a Reaver bolts on (its `scrap` part), as a share of its radius. */
export const SCRAP_PLATE = 0.288;

/**
 * The Reaver (the rogues' own frigate, see sim/ai.js): a stolen Compact frigate, its airframe the Compact's whole and
 * symmetrical (needle nose, striped back, blade wings, round nacelles), its shield ring broken off its nose (stubs left
 * where it stood), two Hegemony armour collars bolted round its hull in graphite, and one turret dome on its back with
 * twin barrels (a gun mount, as a gunboat's deck dome). Its `slots` are where the plates it strips bolt on (see the
 * world's stepStrips): mirrored pairs high on its flanks, fore and aft, starboard then port, each facing out of it.
 * Its hit shape is its airframe's boxes (see shipplan.js hitBoxes). The rogue finish patches and rings it.
 */
function reaverFrame(r) {
  const L = r.range(6, 6.8), W = r.range(1.25, 1.4), H = 1, parts = [];
  const hull = compact.hull(parts, { L, W, H });
  const nose = -L / 2, d = W * 0.45;
  parts.push(part('stub', 'chamfer', [d * 0.16, d * 0.34, d * 0.16], [d * 0.42, 0, nose - 0.02], { mirror: true, material: 'dark' }));
  parts.push(eye(0.3, [0, H * 0.32, nose - 0.01]));
  for (const k of [0.17, 0.37]) {
    const z = L * k, [hw, hh] = halfAt(hull, z), t = Math.min(hw, hh) * 0.16;
    parts.push(part('collar', 'chamfer', [2 * hw + t, 2 * hh + t, L * 0.05], [0, 0, z], { material: 'scrap', taper: [0.92, 0.92] }));
  }
  const wz = L * 0.06;
  compact.wings(parts, { x0: halfAt(hull, wz)[0] - SINK, span: r.range(1.7, 2.1), z: wz, chord: 1.3 });
  compact.tower(parts, { z: L * 0.27, w: 0.75, l: 1.3, top: H / 2, eyes: 1 });
  const tz = -L * 0.02, ty = topAt(hull, 0, tz), axis = ty + 0.32;
  parts.push(part('turret', 'ring', [0.95, 0.95, 0.12], [0, ty + 0.02, tz], { rot: [Math.PI / 2, 0, 0], material: 'dark' }));
  parts.push(part('turret', 'sphere', [0.85, 0.85, 0.85], [0, ty + 0.1, tz], { pivot: 0 }));
  parts.push(part('eye', 'box', [0.34, 0.07, 0.04], [0, ty + 0.2, tz - 0.41], { material: 'glow', pivot: 0 }));
  const guns = [-0.15, 0.15].map((dx) => cannon(parts, [dx, axis, tz - 0.34], 0.6, 0.05, { mirror: false, rings: 1, pivot: 0 }));
  const engine = compact.engine(parts, [W * 0.3, 0, L / 2 + 0.25], 0.34, 0.65);
  const slots = [-L * 0.36, L * 0.27].flatMap((z) => {
    const [hw, hh] = halfAt(hull, z), y = hh * 0.35;
    return [1, -1].map((side) => ({ kind: 'scrap', size: SCRAP_PLATE, pos: [side * hw, y, z], normal: [side, 0, 0] }));
  });
  // hit as its airframe, not one sphere, so a plate on its flank takes what comes at it from off that side
  return { parts, hull, engines: pair(...engine), guns, pivots: [{ ...GUNBOAT_MOUNT, at: [0, axis, tz], guns: [0, 1] }], slots, boxes: hitBoxes(parts) };
}

/** A Tether's clamp arm (its `tetherarm` part), as a share of its radius. */
export const TETHER_ARM = 0.36;

/**
 * The Tether (the Hegemony's own, see sim/sides.js OWN_SIDE): a broad armoured spine, its two cannons side by side
 * under a squared nose, a clamp arm (a breakable `tetherarm` part) reaching forward from each front corner on a
 * shoulder, a terraced tower and stub wings aft, twin engines.
 */
function tetherFrame(r, kit) {
  const L = r.range(5.6, 6.2), W = 1.5, H = 1, parts = [];
  const hull = kit.hull(parts, { L, W, H, taper: 0.8 });
  const front = -L / 2, gy = -H * 0.18, gx = W * 0.17;
  const muzzle = cannon(parts, [gx, gy, front + 0.25], 1.3, 0.1);
  parts.push(eye(0.22, [0, H * 0.28, front - 0.01]));
  const sz = front + L * 0.12, [hw] = halfAt(hull, sz), sx = hw + 0.2;
  parts.push(
    part('shoulder', 'chamfer', [0.5, H * 0.6, 0.9], [sx, 0, sz], { mirror: true, material: 'accent' }),
    part('shoulder', 'box', [0.36, H * 0.4, 0.06], [sx, 0, sz - 0.46], { mirror: true, material: 'dark' }),
  );
  const wz = L * 0.25;
  kit.wings(parts, { x0: halfAt(hull, wz)[0] - SINK, span: r.range(1.2, 1.4), z: wz, chord: r.range(1.1, 1.3) });
  kit.tower(parts, { z: L * 0.18, w: W * 0.55, l: L * 0.24, top: H / 2, eyes: 2 });
  const engine = kit.engine(parts, [W * 0.26, 0, L / 2 + 0.25], 0.26, 0.6);
  const arm = (x) => ({ kind: 'tetherarm', size: TETHER_ARM, pos: [x, 0, sz - 0.5], normal: [0, 0, -1] });
  return { parts, hull, engines: pair(...engine), guns: pair(...muzzle), mounts: [arm(sx), arm(-sx)] };
}

const FRAMES = {
  dart: dartFrame, strafer: straferFrame, grazer: grazerFrame, rammer: rammerFrame, sniper: sniperFrame, minelayer: minelayerFrame, courier: courierFrame, frigate: frigateFrame,
  shielder: shielderFrame, gunboat: gunboatFrame, warden: wardenFrame, pulsedrone: pulsedroneFrame, scavenger: scavengerFrame, buzzsaw: buzzsawFrame,
};
/** The navies' destroyers are drawn whole (render/destroyerview.js): their plans are what they are hit by. */
const destroyerFrame = (navy) => () => ({ parts: [], engines: [], guns: [], boxes: BOXES[navy], reach: DESTROYER_REACH, ...DESTROYER_FALL[navy] });
/** The side-unique roles' frames (see sim/sides.js OWN_SIDE): each built by its own side alone. */
const OWN_FRAMES = { destroyerhegemony: destroyerFrame('hegemony'), destroyercompact: destroyerFrame('compact'), aegis: aegisFrame, reaver: reaverFrame, tether: tetherFrame };

/** The shared raider roles: the ones every side builds in its own look. */
export const SIDE_ROLES = Object.freeze(new Set(Object.keys(FRAMES)));

const KITS = { compact: () => compact, hegemony: () => hegemony, rogue: rogueKit };

/**
 * `role` (one of SIDE_ROLES, or a side-unique role of `side`'s own) as `side` (one of RAIDER_SIDES) builds it, sized
 * and scaled as planShip's are, its design `<side>-<role>`. A rogue carries `bounty` rings (see sim/sides.js
 * ROGUE_RINGS: none for a fenced one).
 */
export function planSideShip(rng, role, side, { bounty = 1, radius = null } = {}) {
  const own = ownSide(role);
  if (own && own !== side) throw new Error(`the ${own} alone builds the ${role}`);
  if (!own && !SIDE_ROLES.has(role)) throw new Error(`no side builds a ${role}`);
  if (!Object.hasOwn(KITS, side)) throw new Error(`no side ${side}`);
  const kit = KITS[side](rng);
  const { hull, ...built } = (own ? OWN_FRAMES : FRAMES)[role](rng, kit);
  kit.finish?.(built.parts, hull, rng, bounty);
  return finishPlan(rng, role, { ...built, design: `${side}-${role}` }, radius);
}

/** The sides that build `role` in their own look: a side-unique role's own side, a shared role's every raider side, else none. */
export const buildersOf = (role) => (ownSide(role) ? [ownSide(role)] : SIDE_ROLES.has(role) ? RAIDER_SIDES : []);

/**
 * `role` as `side` builds it (a side-unique role's own side unless given), with its bounty rings (sim/sides.js
 * ROGUE_RINGS: a Reaver's three); a role no side builds, its own plan (see planShip). What the Encounters tab plans a
 * role by.
 */
export const planRole = (rng, role, side = ownSide(role)) => (side ? planSideShip(rng, role, side, { bounty: ROGUE_RINGS[role] ?? 1 }) : planShip(rng, role));

/** `plan` with its bounty rings (see scavenged) taken off: a ship that carries no bounty any more (a woken wreck's). */
export const withoutBounty = (plan) => ({ ...plan, parts: plan.parts.filter((p) => !p.bounty) });
