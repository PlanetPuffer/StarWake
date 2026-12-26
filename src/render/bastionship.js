// The Bastion drawn (see gen/bastionplan.js): what capital.js draws of a design's own. Its hull is the ship kit's
// (gen/capitals/bastion.js), made once at each quality, and painted into pieces for the capital's meshes: its plate, and what of it is lit. Show only.
import * as THREE from 'three';
import { BASTION, PIECES, fromTear, pieceAt } from '../gen/bastionplan.js';
import { bastion } from '../gen/capitals/bastion.js';
import { UNIT } from '../gen/capitals/loft.js';
import { createKit } from '../gen/shipkit/kit.js';
import { inOneGo } from '../core/steps.js';
import { ironPaints, pieceOf } from './ironhull.js';
import { wearSteps } from './worn.js';

/** Soot at its stacks' mouths and its bays' (see worn.js). */
const SOOT = [
  { at: [49, 184, 143], r: 26, dark: 0.7 }, { at: [49, 178, 150], r: 20, along: [0, -0.5, 1], long: 160, dark: 0.75 },
  { at: [150, -24, -196], r: 26, along: [0, 0, 1], long: 90, dark: 0.35 }, { at: [150, -24, 200], r: 26, along: [0, 0, 1], long: 90, dark: 0.35 },
];
/** What of it gives light, and how bright (its lights' mesh brightens all in it, see capital.js GLOW_BOOST): its few ports and its lamps, its engines' throats, the fire behind its louvres. */
const LIT = Object.freeze({ vein: 0.36, lamp: 0.5, fire: 0.5, heat: 0.42 });
const WHITE = new THREE.Color(1, 1, 1), _color = new THREE.Color();

/** Which of its PIECES each triangle of `geometry` comes away with, by where its middle is. */
function piecesIn({ attributes: { position: { array } } }) {
  const mid = [0, 0, 0];
  return Uint8Array.from({ length: array.length / 9 }, (_, t) => {
    for (let c = 0; c < 3; c++) mid[c] = (UNIT * (array[9 * t + c] + array[9 * t + 3 + c] + array[9 * t + 6 + c])) / 3;
    return PIECES.indexOf(pieceAt(mid));
  });
}

const drawn = new Map(); // by whether it is fine: its geometry, its soot and its triangles' pieces
/** Draw it at `quality`, if it is not drawn yet, in steps (see core/steps.js): its geometry, and at High its soot. */
function* prepare(quality) {
  const fine = quality !== 'low';
  if (drawn.has(fine)) return;
  const k = createKit({ fine });
  yield* bastion(k);
  yield;
  const geometry = yield* k.finishSteps();
  const soot = fine ? yield* wearSteps(geometry, { sources: SOOT, engines: k.engines, unit: UNIT }) : null;
  yield;
  drawn.set(fine, { geometry, soot, pieces: piecesIn(geometry) });
}
function shapeOf(quality) {
  inOneGo(prepare(quality));
  return drawn.get(quality !== 'low');
}

const PAINTS = ironPaints(BASTION);
const ofPlate = (slot) => LIT[slot] === undefined;
/** A paint darkened in its corners, where no shader of the plate's own does it. */
const shaded = (slot, lit) => _color.copy(PAINTS[slot]).multiplyScalar(0.45 + 0.55 * lit);

/** How bright the fire leaves its paint, where it tore and away from there: charred at its torn ends, still iron further in (over 1: a wreck gives off less of its own paint than the ship did, see burnt.js). */
const CHARRED = [0.35, 1.7], CHAR_REACH = 120, BANDS = 1.1;
/** The furnace burns yet: what glowed in it still does, this much over its paint. */
const EMBERS = 7;
/** What of it comes away as `piece`, burnt, its lights gone. */
export function bastionHulk(piece, quality) {
  const { geometry, pieces } = shapeOf(quality), { position } = geometry.attributes, own = PIECES.indexOf(piece), at = [0, 0, 0];
  return [pieceOf(geometry, UNIT, (slot, v) => pieces[v / 3] === own, (slot, lit, v) => {
    if (piece === 'furnace' && slot === 'heat') return _color.copy(PAINTS.heat).multiplyScalar(EMBERS);
    if (slot === 'accent') return shaded(slot, lit).multiplyScalar(BANDS); // one strip of it lies on another: shaded along each, the two would flicker
    for (let c = 0; c < 3; c++) at[c] = position.array[3 * v + c] * UNIT;
    return (ofPlate(slot) ? shaded(slot, lit) : _color.copy(PAINTS.soot)).multiplyScalar(THREE.MathUtils.lerp(...CHARRED, THREE.MathUtils.smoothstep(fromTear(piece, at), 0, CHAR_REACH)));
  }, false)];
}

export const BASTION_DETAIL = {
  prepare,
  markings: () => [], // its number and its orange are its plates' own
  /** Its plate, with what the worn plate's shader reads at High; at Low painted as it is lit. */
  structure: (plan, quality, sides, colors) => {
    const { geometry, soot } = shapeOf(quality);
    return [pieceOf(geometry, UNIT, ofPlate, soot ? (slot) => PAINTS[slot] : shaded, Boolean(soot))];
  },
  soot: () => shapeOf('high').soot,
  /** What of it is lit; the furnace and what burns behind its louvres stay alight for a finisher (`userData.keep`). */
  lights(plan, sides, c) {
    const { geometry } = shapeOf(sides > 24 ? 'high' : 'low'), { position } = geometry.attributes, inCleft = (v) => Math.abs(position.getZ(v)) < 6.5;
    const lit = (takes) => {
      const g = pieceOf(geometry, UNIT, takes, (slot, hot) => _color.copy(PAINTS[slot]).lerp(WHITE, slot === 'fire' ? 0.5 * hot * hot : 0).multiplyScalar(LIT[slot] * (slot === 'fire' ? 0.04 + 0.96 * hot * hot : 1)), false);
      return g;
    };
    const forge = lit((slot, v) => slot === 'heat' && inCleft(v)), out = [forge, lit((slot, v) => !ofPlate(slot) && !(slot === 'heat' && inCleft(v)))];
    forge.userData.keep = true;
    for (const b of plan.bays) { // its back wall's glow, dim at the far end of the slot
      const [x, y, z] = b.center, [hx, hy, hz] = b.half, g = new THREE.PlaneGeometry(2 * hz - 6, 2 * hy - 6).rotateY((b.open[0] * Math.PI) / 2).translate(x - b.open[0] * (hx - 1), y, z);
      g.deleteAttribute('uv');
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).map((_, i) => new THREE.Color(c.bayGlow).toArray()[i % 3]), 3));
      out.push(g);
    }
    return out;
  },
  /** Where its marker lamps stand: at its bow's corners, its quarters', its stacks' and its mast's top. */
  lamps: () => [[-88, -18, -447], [88, -18, -447], [-185, -10, 432], [185, -10, 432], [-49, 187, 141], [49, 187, 141], [0, 311, 288], [-184, 20, -230], [184, 20, -230]],
};
