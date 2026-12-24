// Your ship's hardware: the parts each equipped item puts on its slot's hardpoint, in the ship's design units (the
// plan scales them with the hull). The hull is planned first and never measured with these, so nothing you equip
// changes its size or its hit area. No rng: the same loadout always builds the same parts.
import { cannon, part } from './parts.js';
import { dockArms, dockedDrone } from './droneplan.js';

/** A primary's guns at one gun hardpoint: pushes their parts, returns the muzzle (mirrored hardpoints: the +x side). */
const PRIMARIES = {
  // Today's ringed barrels, unchanged.
  pulse: (parts, { at, len, r, rings }) => cannon(parts, at, len, r, { rings }),
  // Three short barrels round the axis, out of a broad shroud, with a flared muzzle ring.
  scatter(parts, { at: [x, y, z], len, r }) {
    const o = { mirror: x > 0, material: 'dark' };
    parts.push(part('hw-gun', 'cylinder', [r * 2.6, r * 2.6, len * 0.4], [x, y, z + len * 0.3], o));
    const barrel = len * 0.55, bz = z - len * 0.1, off = r * 1.05;
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * 2 * Math.PI) / 3;
      parts.push(part('hw-gun', 'cylinder', [r * 0.8, r * 0.8, barrel], [x + off * Math.cos(a), y + off * Math.sin(a), bz], o));
    }
    const front = bz - barrel / 2;
    parts.push(part('hw-gun', 'ring', [r * 3.6, r * 3.6, r * 0.6], [x, y, front + r * 0.3], o));
    return [x, y, front - len * 0.02];
  },
  // One long thin barrel set forward of the shroud, between two glowing rails. It reaches no further from the
  // ship's centre than the pulse barrel does: a gun at the Wayfarer's wingtip sets the ship's size.
  rail(parts, { at: [x, y, z], len, r }) {
    const o = { mirror: x > 0, material: 'dark' };
    parts.push(part('hw-gun', 'cylinder', [r * 2.2, r * 2.2, len * 0.4], [x, y, z + len * 0.3], o));
    const barrel = len * 0.9, bz = z - len * 0.1;
    parts.push(part('hw-gun', 'cylinder', [r * 0.85, r * 0.85, barrel], [x, y, bz], o));
    for (const side of [1, -1]) {
      parts.push(part('hw-gun', 'box', [r * 0.45, r * 0.45, barrel * 0.85], [x, y + side * r * 0.95, bz - barrel * 0.04], { ...o, material: 'glow' }));
    }
    return [x, y, bz - barrel / 2 - len * 0.02];
  },
};

/**
 * A placer for one slot's parts at hardpoint `hp` ({ at, mirror, dir }). An offset is [across, out from the
 * surface, along] and a size [w, h, d], both in item units `u`. Out from the surface is up for `dir` 1 and down for
 * -1. Every part is tagged with its `item` id and `slot`. A plate's outline is in item units too.
 */
function placer(parts, kind, item, slot, { at: [x, y, z], mirror = false, dir = 1 }, u) {
  const add = (shape, size, [dx, dy, dz], opts = {}) => {
    const o = { mirror, material: 'dark', ...opts };
    if (o.outline) o.outline = o.outline.map(([ox, oz]) => [ox * u, oz * u]);
    const p = part(kind, shape, size.map((v) => v * u), [x + dx * u, y + dir * dy * u, z + dz * u], o);
    p.item = item;
    p.slot = slot;
    parts.push(p);
  };
  /** The same part either side of the hardpoint's line: one mirrored part when the hardpoint is on the centre line. */
  const twin = (shape, size, [dx, dy, dz], opts = {}) => {
    if (x === 0 && !mirror) add(shape, size, [dx, dy, dz], { ...opts, mirror: true });
    else for (const s of [1, -1]) add(shape, size, [s * dx, dy, dz], opts);
  };
  return { add, twin };
}

const FLAT = [Math.PI / 2, 0, 0]; // a cylinder or ring turned to stand on the surface (its axis out of it)

/** Whether a plan's part is hardware: the primary's guns, and every part a slot puts on (all tagged with it). */
export const isHardware = (p) => p.kind === 'gun' || p.kind.startsWith('hw-');

/** `plan` as two plans: its hull (with the engines) and its hardware (with none), every part in exactly one. */
export function splitHardware(plan) {
  return {
    hull: { ...plan, parts: plan.parts.filter((p) => !isHardware(p)) },
    hardware: { ...plan, parts: plan.parts.filter(isHardware), engines: [] },
  };
}

/** An open slot with nothing in it: a bare mount plate. */
const bareMount = ({ add }) => add('chamfer', [0.34, 0.05, 0.48], [0, 0.025, 0]);

/** Each secondary's part on its slot's hardpoint (see the spec's hardware table). */
const SECONDARIES = {
  seeker({ add, twin }) { // two rounded missiles on a pylon, light noses
    add('chamfer', [0.1, 0.14, 0.7], [0, 0.07, 0]);
    twin('cylinder', [0.17, 0.17, 1.0], [0.12, 0.2, 0.05], { material: 'accent' });
    twin('sphere', [0.17, 0.17, 0.3], [0.12, 0.2, -0.45], { material: 'body' });
  },
  penetrator({ add, twin }) { // one long missile with a dark spike nose
    add('chamfer', [0.1, 0.14, 0.7], [0, 0.07, 0]);
    add('cylinder', [0.2, 0.2, 1.2], [0, 0.22, 0.1], { material: 'accent' });
    add('cone', [0.2, 0.2, 0.42], [0, 0.22, -0.71]);
    twin('box', [0.02, 0.16, 0.22], [0.08, 0.22, 0.6]);
  },
  swarm({ add }) { // a box pod faced with a honeycomb of tubes
    add('chamfer', [0.5, 0.34, 0.7], [0, 0.17, 0], { material: 'accent' });
    for (const i of [-1, 0, 1]) for (const j of [0, 1]) add('cylinder', [0.11, 0.11, 0.06], [i * 0.15, 0.1 + j * 0.14, -0.36]);
  },
  lance({ add }) { // a long emitter spar on two struts, a glowing focus at its tip
    add('cylinder', [0.1, 0.1, 1.3], [0, 0.17, -0.1]);
    for (const dz of [-0.3, 0.3]) add('box', [0.06, 0.14, 0.06], [0, 0.07, dz]);
    add('sphere', [0.2, 0.2, 0.2], [0, 0.17, -0.78], { material: 'glow' });
  },
  flak({ add, twin }) { // a small turret with twin short barrels
    add('cylinder', [0.42, 0.42, 0.12], [0, 0.06, 0], { rot: FLAT });
    add('sphere', [0.34, 0.24, 0.34], [0, 0.14, 0], { material: 'accent' });
    twin('cylinder', [0.06, 0.06, 0.5], [0.06, 0.17, -0.3]);
  },
  mines({ add }) { // a squat dispenser with a hatch facing back
    add('chamfer', [0.42, 0.3, 0.55], [0, 0.15, 0], { material: 'accent' });
    add('box', [0.26, 0.18, 0.04], [0, 0.15, 0.285]);
    add('sphere', [0.07, 0.07, 0.07], [0.15, 0.24, 0.28], { material: 'glow' });
  },
  emp({ add }) { // a coil ring round a glowing core
    add('cylinder', [0.2, 0.2, 0.1], [0, 0.05, 0], { rot: FLAT });
    add('ring', [0.52, 0.52, 0.08], [0, 0.12, 0], { rot: FLAT, material: 'accent' });
    add('box', [0.46, 0.03, 0.03], [0, 0.12, 0]);
    add('sphere', [0.18, 0.18, 0.18], [0, 0.14, 0], { material: 'glow' });
  },
};

/** Each shield's emitters on the shield hardpoints (see shieldHardpoints in shipplan.js). */
export const SHIELDS = {
  standard(parts, { tip }, u) { // a small dome on each wing
    const { add } = placer(parts, 'hw-shield', 'standard', 'shield', { at: tip, mirror: true }, u);
    add('cylinder', [0.2, 0.2, 0.06], [0, 0.03, 0], { rot: FLAT });
    add('sphere', [0.24, 0.2, 0.24], [0, 0.1, 0], { material: 'glow' });
  },
  rapid(parts, { edge: [a, b] }, u) { // a row of small nodes along each wing's leading edge
    for (const t of [0.2, 0.4, 0.6, 0.8]) {
      const at = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
      placer(parts, 'hw-shield', 'rapid', 'shield', { at, mirror: true }, u).add('sphere', [0.12, 0.1, 0.12], [0, 0.03, 0], { material: 'glow' });
    }
  },
  bulwark(parts, { flank: { at: [x, y, z], h, d, yaw } }, u) { // a thick armour plate on each flank, emitters set in
    const tag = (p) => Object.assign(p, { item: 'bulwark', slot: 'shield' });
    parts.push(tag(part('hw-shield', 'chamfer', [0.1 * u, h, d], [x + 0.04 * u, y, z], { rot: [0, yaw, 0], mirror: true, material: 'accent' })));
    for (const s of [-1, 1]) {
      parts.push(tag(part('hw-shield', 'sphere', [0.1 * u, 0.1 * u, 0.1 * u], [x + 0.1 * u, y, z + s * d * 0.25], { mirror: true, material: 'glow' })));
    }
  },
  nova(parts, { collar: { at, hw, hh } }) { // a thin glowing ring round the hull
    parts.push(Object.assign(part('hw-shield', 'ring', [2 * (hw + 0.05), 2 * (hh + 0.05), 0.09], at, { material: 'glow' }), { item: 'nova', slot: 'shield' }));
  },
};

/** Each module's part beside the engines. */
export const MODULES = {
  cloak({ add, twin }) { // angled vanes with dark shimmer panels
    add('chamfer', [0.34, 0.05, 0.62], [0, 0.025, 0]);
    twin('chamfer', [0.05, 0.4, 0.62], [0.11, 0.2, 0]);
    twin('chamfer', [0.02, 0.28, 0.44], [0.14, 0.22, 0], { material: 'glass' });
  },
  repair({ add }) { // a folded welding arm on a small housing
    add('chamfer', [0.3, 0.2, 0.36], [0, 0.1, 0], { material: 'accent' });
    add('cylinder', [0.06, 0.06, 0.44], [0, 0.23, -0.22]);
    add('sphere', [0.12, 0.12, 0.12], [0, 0.27, -0.45]);
    add('cylinder', [0.05, 0.05, 0.36], [0, 0.31, -0.28]);
    add('sphere', [0.07, 0.07, 0.07], [0, 0.31, -0.1], { material: 'glow' });
  },
  overdrive({ add }) { // radiator fins that glow red while it runs
    add('chamfer', [0.36, 0.05, 0.5], [0, 0.025, 0]);
    for (let i = 0; i < 4; i++) add('chamfer', [0.035, 0.28, 0.46], [-0.135 + i * 0.09, 0.17, 0], { material: 'heat' });
  },
  drone({ add }) { // the drone's own craft docked on a cradle, its wings on two arms (the view hides it while it is out)
    add('chamfer', [0.4, 0.06, 0.5], [0, 0.03, 0]);
    for (const { size, pos } of dockArms(0.06)) add('box', size, pos);
    for (const { shape, size, pos, opts } of dockedDrone()) add(shape, size, pos, opts);
  },
  flares({ add }) { // a rack of flare tubes facing back
    add('chamfer', [0.36, 0.26, 0.5], [0, 0.13, 0], { material: 'accent' });
    for (const dx of [-0.08, 0.08]) for (const dy of [0.08, 0.18]) add('cylinder', [0.1, 0.1, 0.08], [dx, dy, 0.27]);
  },
};

/** What fills `count` open slots of a group: each slot's item from `table`, or a bare mount where it is empty. */
function slotParts(parts, kind, group, hardpoints, entries, count, table, u) {
  for (let k = 0; k < Math.min(count, hardpoints.length); k++) {
    const id = entries?.[k]?.id;
    const build = Object.hasOwn(table, id) ? table[id] : bareMount;
    build(placer(parts, build === bareMount ? 'hw-mount' : kind, build === bareMount ? null : id, `${group}-${k + 1}`, hardpoints[k], u));
  }
}

/**
 * The parts `loadout` (an armed loadout, or null for the stock guns alone) puts on `hardpoints`, and the guns'
 * muzzle points in the plan's order (each mirrored hardpoint gives its +x muzzle, then its mirror). A slot you have
 * not bought shows nothing; an open one with nothing in it, a bare mount.
 */
export function hardwareParts(hardpoints, loadout) {
  const parts = [];
  const id = loadout?.primary?.id;
  const primary = Object.hasOwn(PRIMARIES, id) ? PRIMARIES[id] : PRIMARIES.pulse;
  const guns = hardpoints.guns.flatMap((g) => {
    const [x, y, z] = primary(parts, g);
    return [[x, y, z], [-x, y, z]];
  });
  if (loadout) {
    const u = hardpoints.unit;
    slotParts(parts, 'hw-secondary', 'secondary', hardpoints.secondary, loadout.secondaries, loadout.secondarySlots ?? 0, SECONDARIES, u);
    const shield = loadout.shield?.id;
    if (Object.hasOwn(SHIELDS, shield)) SHIELDS[shield](parts, hardpoints.shield, u);
    slotParts(parts, 'hw-module', 'module', hardpoints.module, loadout.modules, loadout.moduleSlots ?? 0, MODULES, u);
  }
  return { parts, guns };
}
