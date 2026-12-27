// A lit gate (the story design, Part 4): with the first chapter done a light runs round every warp gate as it opens
// (render/gate.js), and its light mends your hull a little on the way in and through, once a gate. None at a warp hole, a duel's way out
// or a jump trap's tear: those are not the old road's.

/** Through one, this share of the whole hull is mended, whatever ship you fly (a fused ship's flesh and any shield are left as they are)… */
export const GATE_MEND = 0.05;
/** …from this far off its middle, and all of it by this near: about the last second of the way in, so your hull bar is seen to climb. */
const FROM = 90, BY = 30;

/** The hull `dmg` mended by the lit `gate`'s light, `far` from its middle; `gate.given` is how much of it, 0 to 1, you have had: none is lost on a whole hull. */
export function gateMends(gate, dmg, far) {
  const share = Math.min(1, (FROM - far) / (FROM - BY));
  if (share <= gate.given || dmg.hull >= dmg.hullMax) return;
  const whole = GATE_MEND * dmg.hullMax, by = Math.min((share - gate.given) * whole, dmg.hullMax - dmg.hull);
  dmg.hull += by;
  gate.given += by / whole;
}
