// A capital's guns that stand in its own mesh: its main batteries and, on one without parts, its point-defence and
// terrace mounts, in the turret family (gen/shipkit/guns.js). The capital's hull is drawn in vertex colours with its guns
// posed by its shader (batteries.js), so each gun is built once by the kit and its paint baked into its corners: a gun
// costs no draw of its own. A fallen section's batteries are built the same way, scorched.
import * as THREE from 'three';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { heavy, pointDefence } from '../gen/shipkit/guns.js';
import { gunLook } from './raiderlook.js';
import { batteryFit, mainBattery } from '../gen/capitals/works.js';
import { ironAttributes, ironNormalized, ironPaints } from './ironhull.js';

const BEHIND_PIVOT = 9;       // a main battery's barrels hinge this far over its foot (capitalplan.js gunSolids)…
const MAIN = 15, SQUAT = { compact: 0.8, hegemony: 0.74 }; // …it is drawn at MAIN times the family's measures, its height this share of that (the Compact's low house filling its hit drum)…
const REACH = 70, APART = 7;  // …its muzzles this far ahead and its outer barrels this far either side (mainguns.js ASIDE)
const DEEP = 0.7;             // …and its house this share of its length, so it stays by its hit drum
const MUZZLE = 1.185;         // a mount's muzzles are this many times its size ahead of it
const HIGHEST = 6;            // no mount stands higher over its hull than this, as none did: nothing is drawn far off a ship's solids
const RAISE = 1.2;            // a mount's ring is at least this much deeper than the family's, to clear the plating laid on its hull
const PITCH = 0.8, PITCH_SIZE = 4.9; // a mount's guns pitch this share of its size over its foot, by the size of no more than a terrace battery's: where its shots are seen to leave (world.js COVER_MUZZLE)
const SEAT = 3;               // a mount's ring goes this much deeper than the family's, into the hull that falls away under its rim (most in the plain hull of Low)
const LOW = 0.65, SQUAT_PD = 0.85; // a terrace battery sits low on its roof, a point defence a little

/** The outline `plan`'s guns are drawn to: its side's. */
const sideOf = (plan) => (plan.design === 'meridian' ? 'compact' : 'hegemony');

/**
 * A point-defence or terrace mount `m` (of capitalplan.js or hiveplan.js) as its gun is drawn: the family's measures
 * times `along` (`up` high), its trunnion and its top over its foot. `axis`: its barrels stand this high in the family's
 * measures. `raise`: how much deeper its ring is, to put its trunnion where it is.
 */
export function mountFit(m) {
  const terrace = m.kind === 'terrace';
  const along = (MUZZLE * m.size) / (terrace ? 2.2 : 1.43), trunnion = PITCH * Math.min(m.size, PITCH_SIZE);
  const top = Math.min(HIGHEST, 1.5 * trunnion);
  if (terrace) { // its barrels stand as high in its house as brings them to the trunnion
    const tall = 1.6, up = Math.min(along * LOW, (top - RAISE) / tall), raise = top - tall * up;
    return { terrace, along, up, raise, axis: (trunnion - raise) / up, trunnion, top };
  }
  // A point defence's house is round its barrels: it is squat enough to stand under its top, on a deeper ring.
  const axis = 0.5, over = 0.86, up = Math.min(along * SQUAT_PD, (top - trunnion) / over);
  return { terrace, along, up, raise: trunnion - axis * up, axis, trunnion, top };
}

/**
 * A gun drawn by `draw(kit)` on its own, `fine` or far, its paint baked: its ring, its house and its barrels apart (each
 * null if none). `raise`: all above its foot stands this much higher, on a ring as much taller; `sink`: its ring goes this much deeper.
 */
const bakes = new Map();
function bake(key, plan, fine, draw, raise = 0, sink = 0) {
  const id = `${plan.design} ${fine} ${key}`;
  if (bakes.has(id)) return bakes.get(id);
  const k = createKit({ fine });
  draw(k);
  const g = k.finish(), { position, normal, slot, part, lit } = g.attributes;
  // The Meridian's plates are its hull's pale grey, so its blue is not all there is of a gun on a pale ship.
  const { paints } = plan.paints ? { paints: ironPaints(plan) } : gunLook({ ...plan.partColors, patch: plan.design === 'meridian' ? plan.colors.hull : plan.partColors.body });
  const color = new Float32Array(position.count * 3), glow = new Float32Array(position.count);
  const corners = { ring: [], house: [], barrels: [] };
  for (let v = 0; v < position.count; v++) {
    const name = SLOTS[slot.getX(v)], lamp = name === 'lamp', shade = lamp || plan.paints ? 1 : 0.45 + 0.55 * lit.getX(v);
    paints[name].toArray(color, v * 3);
    for (let c = 0; c < 3; c++) color[v * 3 + c] *= shade;
    glow[v] = lamp ? 1 : 0;
    const p = part.getX(v);
    corners[p < 0 ? 'ring' : k.parts[p].on < 0 ? 'house' : 'barrels'].push(v);
  }
  const of = { position: position.array, normal: normal.array, color, aGlow: glow, ...(plan.paints && ironAttributes(g, plan.plating)) };
  const out = Object.fromEntries(Object.entries(corners).map(([name, at]) => {
    if (!at.length) return [name, null];
    const piece = new THREE.BufferGeometry();
    for (const [attribute, from] of Object.entries(of)) {
      const size = from.length / position.count, array = new from.constructor(at.length * size);
      at.forEach((v, i) => { for (let c = 0; c < size; c++) array[i * size + c] = from[v * size + c]; });
      piece.setAttribute(attribute, new THREE.BufferAttribute(array, size, ironNormalized(attribute)));
    }
    const stands = piece.attributes.position;
    for (let v = 0; v < stands.count; v++) stands.setY(v, stands.getY(v) + (name !== 'ring' || stands.getY(v) > 0 ? raise : -sink));
    return [name, piece];
  }));
  g.dispose();
  for (const piece of Object.values(out)) piece?.setIndex([...Array(piece.attributes.position.count).keys()]); // as a hull's other pieces are, to merge with them
  bakes.set(id, out);
  return out;
}

/** Battery `gun` (mainguns.js) of `plan`, by the unit its plan stands it to, or the common one: its pieces about its foot. */
const mainBake = (plan, gun, fine) => (gun.unit ? bake(`main ${gun.unit} ${gun.foot}`, plan, fine, (k) => k.place([0, 0, 0], gun.unit, () => mainBattery(k, sideOf(plan), gun.foot))) : commonBake(plan, fine));
const commonBake = (plan, fine) => bake('main', plan, fine, (k) => {
  const side = sideOf(plan), up = MAIN * SQUAT[side];
  k.place([0, 0, 0], [MAIN, up, MAIN], () => heavy(k, side, { axis: BEHIND_PIVOT / up, long: REACH / MAIN, xs: [-APART / MAIN, 0, APART / MAIN], back: 0, deep: DEEP, masts: false }));
});

const mountBake = (plan, m, fine) => {
  const { terrace, along, up, axis, raise } = mountFit(m), side = sideOf(plan);
  return bake(`${m.kind} ${m.size}`, plan, fine, (k) => k.place([0, 0, 0], [along, up, along], () => (terrace
    ? heavy(k, side, { axis, long: 2.2, xs: [-0.35, 0.35], tips: true, back: 0, masts: false })
    : pointDefence(k, side, { axis: axis - 0.1, quad: false, x: 0.16, back: 0 }))), raise, SEAT);
};

/** `piece` of a gun stood at `foot`, its guns along `fwd`, its top along `up`: a copy. */
function stood(piece, foot, up, fwd) {
  const right = new THREE.Vector3().crossVectors(fwd, up);
  return piece.clone().applyMatrix4(new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate()).setPosition(foot));
}

/** `piece` coded `code` for the hull's shader to turn (batteries.js), 0 for what stays. */
function coded(piece, code) {
  piece.setAttribute('aGun', new THREE.BufferAttribute(new Float32Array(piece.attributes.position.count).fill(code), 1));
  return piece;
}

/** The guns of `mounts` (each `{ pieces, foot, up, fwd, house, barrels }`, the last two their codes), stood and coded, to merge; each tells where it stands (`userData.at`). */
export const gunPieces = (mounts) => mounts.flatMap(({ pieces, foot, up, fwd, house, barrels }) => [[pieces.ring, 0], [pieces.house, house], [pieces.barrels, barrels]]
  .filter(([piece]) => piece).map(([piece, code]) => { const g = coded(stood(piece, foot, up, fwd), code); g.userData = { at: foot }; return g; }));

/** How high battery `gun`'s barrels hinge over its foot. */
const riseOf = (gun) => (gun.unit ? batteryFit(gun.unit).rise : BEHIND_PIVOT);

/** `plan`'s main batteries (`mains`: mainguns.js mainGuns), `fine` or far, coded by `house(i)` and `barrels(i)`. */
export const mainPieces = (plan, mains, fine, house, barrels) => gunPieces(mains.map((m, i) => (
  { pieces: mainBake(plan, m, fine), foot: m.pivot.clone().addScaledVector(m.up, -riseOf(m)), up: m.up, fwd: m.fwd, house: house(i), barrels: barrels(i) })));

/** `plan`'s bare mounts (`mounts`: pointguns.js pointMounts), from slot `first`. */
export const mountPieces = (plan, mounts, first, fine, house, barrels) => gunPieces(mounts.map((m, i) => (
  { pieces: mountBake(plan, m, fine), foot: m.pos, up: m.up, fwd: m.fwd, house: house(first + i), barrels: barrels(first + i) })));

/**
 * What a fallen section draws of its main battery for `spec` (a solid of `plan` about the section's middle): its ring and
 * house for its drum, its barrels for theirs, their paint `scorch` of itself. As they stand at rest: posed by
 * batteries.js poseSolid.
 */
export function sectionGun(spec, plan, gun, fine, scorch) {
  const baked = mainBake(plan, gun, fine), drum = spec.part === 'turret';
  const foot = new THREE.Vector3(...spec.center);
  if (drum) foot.addScaledVector(gun.up, -spec.half);
  else foot.addScaledVector(gun.fwd, -spec.half[2]).addScaledVector(gun.up, -riseOf(gun));
  return (drum ? [['ring', baked.ring], ['house', baked.house]] : [['barrels', baked.barrels]]).map(([name, piece]) => {
    const g = stood(piece, foot, gun.up, gun.fwd);
    g.deleteAttribute('aGlow');
    const { color } = g.attributes;
    for (let i = 0; i < color.array.length; i++) color.array[i] *= scorch;
    return { name, geometry: g };
  });
}
