// A navy's capital ship drawn by the ship kit, in the bosses' worn plate (see ironhull.js): what capital.js draws of a design's
// own. The kit's drawing of it (gen/capitals/bastion.js, talon.js) is made once at each quality, and painted into pieces for the
// capital's meshes: its plate, and what of it is lit; and into what it breaks into, burnt. Show only.
import * as THREE from 'three';
import { UNIT } from '../gen/capitals/loft.js';
import { createKit } from '../gen/shipkit/kit.js';
import { inOneGo } from '../core/steps.js';
import { ironPaints, pieceOf } from './ironhull.js';
import { wearSteps } from './worn.js';

const WHITE = new THREE.Color(1, 1, 1), _color = new THREE.Color();
const CHAR_REACH = 120, BANDS = 1.1;
/** What burns in a wreck yet glows this much over its paint. */
const EMBERS = 7;

/**
 * The ship of `plan` as `draw(kit)` draws it, a step at a time. `soot`: where it lies (see worn.js). `lit`: which of the kit's
 * paints give light, and how bright (its lights' mesh brightens all in it, see capital.js GLOW_BOOST). `pieces` (names),
 * `pieceAt(point)`, `fromTear(piece, point)`: what it breaks into, by the plan. `burns(slot, z)`: which of what is lit, `z` along
 * it in the kit's units, stays alight for its finisher and in its wreck. `lamps`: where its marker lamps stand.
 * `charred`: how bright the fire leaves its paint, where it tore and away from there: charred at its torn ends, still its own metal
 * further in (over 1 for a dark one: a wreck gives off less of its own paint than the ship did, see burnt.js).
 * `tags`: which of `pieces` a triangle the drawing tagged comes away with, by its tag from 1; `bare(point)` says of the others.
 * `lids`: what of it draws back for a fight, or none: its `draw(kit)`, each lid of it tagged from 1 and shut, the `piece(tag)` it is
 * of, and where a point `p` of it is `raised(tag, p)` and then `open(tag, p)`, in the kit's units.
 * Returns what capital.js DETAIL holds of a design, and `hulk(piece, quality)`: what comes away as `piece`, burnt, its lights gone.
 */
export function platedShip({ plan, draw, soot: sources, lit: LIT, pieces: PIECES, pieceAt, fromTear, burns = () => false, lamps, charred, tags = [], bare = pieceAt, lids = null }) {
  /** Which of its PIECES each triangle of `geometry` comes away with: as it was tagged, else by where its middle is. */
  function piecesIn({ attributes: { position: { array }, round } }) {
    const mid = [0, 0, 0];
    return Uint8Array.from({ length: array.length / 9 }, (_, t) => {
      const tag = round.getX(3 * t);
      if (tag) return PIECES.indexOf(tags[tag - 1]);
      for (let c = 0; c < 3; c++) mid[c] = (UNIT * (array[9 * t + c] + array[9 * t + 3 + c] + array[9 * t + 6 + c])) / 3;
      return PIECES.indexOf(bare(mid));
    });
  }

  const drawn = new Map(); // by whether it is fine: its geometry, its soot and its triangles' pieces
  /** Draw it at `quality`, if it is not drawn yet, in steps (see core/steps.js): its geometry, and at High its soot. */
  function* prepare(quality) {
    const fine = quality !== 'low';
    if (drawn.has(fine)) return;
    const k = createKit({ fine });
    yield* draw(k);
    yield;
    const geometry = yield* k.finishSteps();
    const soot = fine ? yield* wearSteps(geometry, { sources, engines: k.engines, unit: UNIT }) : null;
    yield;
    const over = lids && createKit({ fine });
    if (over) lids.draw(over);
    drawn.set(fine, { geometry, soot, pieces: piecesIn(geometry), lids: over && over.finish() });
  }
  function shapeOf(quality) {
    inOneGo(prepare(quality));
    return drawn.get(quality !== 'low');
  }

  const PAINTS = ironPaints(plan), PLATING = plan.plating ?? true;
  const ofPlate = (slot) => LIT[slot] === undefined;
  /** A paint darkened in its corners, where no shader of the plate's own does it. */
  const shaded = (slot, lit) => _color.copy(PAINTS[slot]).multiplyScalar(0.45 + 0.55 * lit);

  /** Piece `g` (ironhull.js pieceOf) of a geometry whose triangles come away as `pieces`, saying so of its own (`userData.pieces`). */
  function told(g, pieces) {
    g.userData.pieces = Uint8Array.from({ length: g.userData.from.length / 3 }, (_, t) => pieces[g.userData.from[3 * t] / 3]);
    return g;
  }
  /** The corners of lids' geometry `g` as `way` ('raised' or 'open') takes them, the world's units. */
  const lidsAt = (g, way) => { const { position, round } = g.attributes, out = new Float32Array(position.array.length); for (let v = 0; v < position.count; v++) out.set(lids[way](round.getX(v), [position.getX(v), position.getY(v), position.getZ(v)]).map((c) => c * UNIT), 3 * v); return out; };

  return {
    prepare,
    pieceAt,
    pieces: PIECES,
    /** What of it draws back for a fight, or null: its plate shut (as `structure`), and its corners `raised` and `open`. */
    lids(quality) {
      const g = shapeOf(quality).lids;
      if (!g) return null;
      const plate = pieceOf(g, UNIT, () => true, quality === 'low' ? shaded : (slot) => PAINTS[slot], quality !== 'low' && PLATING);
      plate.userData.pieces = Uint8Array.from({ length: g.attributes.round.count / 3 }, (_, t) => PIECES.indexOf(lids.piece(g.attributes.round.getX(3 * t))));
      return { plate, raised: lidsAt(g, 'raised'), open: lidsAt(g, 'open') };
    },
    /** Its plate, with what the worn plate's shader reads at High; at Low painted as it is lit. */
    structure(_, quality) {
      const { geometry, soot, pieces } = shapeOf(quality);
      return [told(pieceOf(geometry, UNIT, ofPlate, soot ? (slot) => PAINTS[slot] : shaded, soot && PLATING), pieces)];
    },
    soot: () => shapeOf('high').soot,
    /** What of it is lit; what `burns` stays alight for a finisher (`userData.keep`). */
    lights(_, sides, c) {
      const { geometry, pieces } = shapeOf(sides > 24 ? 'high' : 'low'), { position } = geometry.attributes, kept = (slot, v) => burns(slot, position.getZ(v));
      const lit = (takes) => told(pieceOf(geometry, UNIT, takes, (slot, hot) => _color.copy(PAINTS[slot]).lerp(WHITE, slot === 'fire' ? 0.5 * hot * hot : 0).multiplyScalar(LIT[slot] * (slot === 'fire' ? 0.04 + 0.96 * hot * hot : 1)), false), pieces);
      const forge = lit((slot, v) => !ofPlate(slot) && kept(slot, v)), out = [lit((slot, v) => !ofPlate(slot) && !kept(slot, v))];
      forge.userData.keep = true;
      if (forge.attributes.position.count) out.unshift(forge);
      for (const b of plan.bays) { // its back wall's glow, dim at the far end of the slot
        const [x, y, z] = b.center, [hx, hy, hz] = b.half, g = new THREE.PlaneGeometry(2 * hz - 6, 2 * hy - 6).rotateY((b.open[0] * Math.PI) / 2).translate(x - b.open[0] * (hx - 1), y, z);
        g.deleteAttribute('uv');
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).map((_, i) => new THREE.Color(c.bayGlow).toArray()[i % 3]), 3));
        out.push(g);
      }
      return out;
    },
    lamps: () => lamps,
    hulk(piece, quality) {
      const { geometry, pieces, lids: over } = shapeOf(quality), { position } = geometry.attributes, own = PIECES.indexOf(piece), at = [0, 0, 0];
      const burnt = (corners) => (slot, lit, v) => {
        for (let c = 0; c < 3; c++) at[c] = corners[3 * v + c];
        if (burns(slot, at[2])) return _color.copy(PAINTS[slot]).multiplyScalar(EMBERS);
        if (slot === 'accent') return shaded(slot, lit).multiplyScalar(BANDS); // one strip of it lies on another: shaded along each, the two would flicker
        if (slot === 'mark') return shaded(slot, 0.6); // a figure's strokes cross
        for (let c = 0; c < 3; c++) at[c] *= UNIT;
        return (ofPlate(slot) ? shaded(slot, lit) : _color.copy(PAINTS.soot)).multiplyScalar(THREE.MathUtils.lerp(...charred, THREE.MathUtils.smoothstep(fromTear(piece, at), 0, CHAR_REACH)));
      };
      const out = [pieceOf(geometry, UNIT, (slot, v) => pieces[v / 3] === own, burnt(position.array), false)];
      if (over) { // its lids, drawn back as they were
        const { round } = over.attributes, open = lidsAt(over, 'open'), g = pieceOf(over, UNIT, (slot, v) => lids.piece(round.getX(v)) === piece, burnt(open.map((c) => c / UNIT)), false);
        g.userData.from.forEach((v, i) => { for (let c = 0; c < 3; c++) g.attributes.position.array[3 * i + c] = open[3 * v + c]; });
        if (g.index.count) out.push(g);
      }
      return out;
    },
  };
}
