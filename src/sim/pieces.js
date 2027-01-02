// The pieces of an ordinary enemy that can be shot off it: a gunboat's engines and turrets, a warden's lift engines, a missile frigate's racks (the
// enemy looks design, "Pieces that come off"). They are not ships of their own: a hit takes the hull as it always did, and
// the piece its line passes through is hurt as much, out of its own share of the hull; with that spent it comes off. So no
// shot is wasted on one, and a ship is no quicker or slower to kill for having them.
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from './ai.js';
import { COVERS, PARTS, REACH, limping as destroyerLimps } from './destroyer.js';

const GUN = Object.freeze({ does: 'gun', r: 1.2, share: 0.2 }), ENGINE = Object.freeze({ does: 'engine', r: 1.6, share: 0.25 }), RACK = Object.freeze({ does: 'gun', r: 1.4, share: 0.28 });
/**
 * What comes off each role, in its own frame at its middle radius `mid`: each piece by the name its part has in the drawing
 * (gen/shipkit/raiders.js), where it is (`at`, or on its plan's mount `pivot`), how near a shot's line must pass (`r`), its
 * `share` of the hull; a rack has the guns on its `side`. `body` is the boxes of the hull (a middle, half sizes) that cover what is behind
 * them; `limps`, if its flight with engines gone is not every ship's (see limping), gives it.
 */
export const PIECES = Object.freeze({
  gunboat: { mid: 5.5, body: [[0, 0, 0, 2.0, 0.85, 4.2]], list: [
    { name: 'engine', at: [2.72, -0.35, 2.4], ...ENGINE }, { name: 'engine-left', at: [-2.72, -0.35, 2.4], ...ENGINE },
    { name: 'turret0', pivot: 0, ...GUN }, { name: 'turret1', pivot: 1, ...GUN }, { name: 'turret2', pivot: 2, ...GUN }] },
  warden: { mid: 10, body: [[0, 0, 0, 2.1, 1.7, 7]], list: ['lift', 'lift-aft'].flatMap((name) => [1, -1].map((s) => ({ // (as they are drawn: gen/shipkit/warden.js LIFTS)
    name: s > 0 ? name : `${name}-left`, does: 'engine', r: 2.3, share: 0.2, at: [s * (name === 'lift' ? 4.7 : 4.55), -0.1, name === 'lift' ? -0.7 : 4.5] }))) },
  frigate: { mid: 4.5, body: [[0, 0, 0, 0.6, 0.5, 4]], list: [
    { name: 'pod', side: 1, at: [1.8, 0, 0.6], ...RACK }, { name: 'pod-left', side: -1, at: [-1.8, 0, 0.6], ...RACK }] },
  destroyerhegemony: { mid: REACH, body: COVERS.hegemony, list: PARTS.hegemony, limps: destroyerLimps },
  destroyercompact: { mid: REACH, body: COVERS.compact, list: PARTS.compact, limps: destroyerLimps },
});
/** What a ship keeps of its turn with an engine gone, and of its speed with them all. */
const LIMP = Object.freeze({ turn: 0.5, adrift: 0.35 });
const COVER = 0.85; // how much of the body's width and height covers: its corners are cut

const _inv = new Quaternion(), _met = new Vector3(), _way = new Vector3(), _p = new Vector3();

/** The pieces `ship`, just made, flies with (`ship.pieces`), or null: only the roles of PIECES have any, and no fusion (one fused later keeps what it has: see hurtPiece). */
export function createPieces(ship) {
  const kind = PIECES[ship.role];
  if (!kind || ship.fusion) return null;
  const k = ship.radius / kind.mid, { plan } = ship;
  const list = kind.list.map((p) => ({
    name: p.name, does: p.does, share: p.share, r: p.r * k, hurt: 0, off: false,
    at: p.at ? new Vector3(...p.at).multiplyScalar(k) : new Vector3(...plan.pivots[p.pivot].at),
    guns: p.does !== 'gun' ? [] : p.pivot === undefined && !p.side ? [] : p.side ? plan.guns.flatMap((g, i) => (Math.sign(g[0]) === p.side ? [i] : [])) : plan.pivots[p.pivot].guns,
  }));
  return { list, body: kind.body.map((b) => b.map((v, i) => v * k * (i === 3 || i === 4 ? COVER : 1))), lost: 0, flight: null, passed: false }; // flight: its figures with an engine gone (ai.js flightOf); passed: its last launch did (see launchPasses)
}

/** Whether the hull's `box` stands between where the shot met the ship's sphere and piece `p`, which it reaches `s` on. */
function covered(box, p, s) {
  let from = 0, to = s - p.r;
  for (let i = 0; i < 3; i++) {
    const at = _met.getComponent(i) - box[i], half = box[i + 3], way = _way.getComponent(i);
    if (way === 0) {
      if (Math.abs(at) >= half) return false;
      continue;
    }
    const a = (-half - at) / way, b = (half - at) / way;
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return from < to;
}

/** The standing piece that a shot from `from`, met by `ship`'s sphere at `at` (world points), goes on through, or null: it passes none, or the hull is before it. */
export function pieceHit(ship, from, at) {
  _inv.copy(ship.flight.quaternion).invert();
  _met.copy(at).sub(ship.flight.position).applyQuaternion(_inv);
  _way.copy(at).sub(from).applyQuaternion(_inv).normalize();
  const mid = _met.dot(_way), chord = mid * mid - _met.lengthSq() + ship.radius ** 2;
  if (chord > 0) _met.addScaledVector(_way, -mid - Math.sqrt(chord)); // an arc's is told at the ship's middle: from where its line comes in
  let best = null, near = 1;
  for (const p of ship.pieces.list) {
    if (p.off) continue;
    const s = Math.max(0, _p.copy(p.at).sub(_met).dot(_way)), off = _p.copy(_met).addScaledVector(_way, s).distanceTo(p.at) / p.r;
    if (off < near && !ship.pieces.body.some((b) => covered(b, p, s))) [best, near] = [p, off];
  }
  return best;
}

/** `amount` has come off `ship`'s hull by a shot from `from` that met it at `at`: the piece that came off with it, or null. Nothing comes off a fusion, and what one had lost before it was fused stays lost. */
export function hurtPiece(ship, amount, from, at) {
  if (ship.fusion) return null;
  const p = pieceHit(ship, from, at);
  if (!p || (p.hurt += amount) < p.share * ship.dmg.hullMax) return null;
  p.off = true;
  ship.pieces.lost++;
  if (p.does === 'engine') ship.pieces.flight = limping(ship);
  return p;
}

/** What has been done to `ship`'s pieces, plain, for one that is made anew; and `ship`, made anew, with them so. */
export const piecesKept = (ship) => ship.pieces.list.map(({ hurt, off }) => ({ hurt, off }));
export function piecesAgain(ship, kept) {
  const { pieces } = ship;
  kept.forEach((p, i) => Object.assign(pieces.list[i], p));
  pieces.lost = kept.filter((p) => p.off).length;
  if (pieces.list.some((p) => p.off && p.does === 'engine')) pieces.flight = limping(ship);
}

/** The flight figures of `ship` with an engine gone: half its turn; with both, a third of its speed too. */
function limping(ship) {
  const f = ROLE_STATS[ship.role].flight, { limps } = PIECES[ship.role];
  if (limps) return limps(f, ship.pieces.list.filter((p) => p.does === 'engine' && p.off).length);
  const k = ship.pieces.list.some((p) => p.does === 'engine' && !p.off) ? 1 : LIMP.adrift;
  return { ...f, maxSpeed: f.maxSpeed * k, minSpeed: f.minSpeed * k, boostSpeed: f.boostSpeed * k, accel: f.accel * k, yawRate: f.yawRate * LIMP.turn, pitchRate: f.pitchRate * LIMP.turn };
}

/** Whether `ship`'s gun `g` has been shot off it: its turn to fire passes in silence. */
export const gunGone = (ship, g) => ship.pieces?.lost > 0 && ship.pieces.list.some((p) => p.off && p.guns.includes(g));

/** Whether `ship` has a gun left to fire, or to be torn off (rack.js): any ship, till its pieces say otherwise. */
export const gunStands = (ship) => !(ship.pieces?.lost > 0) || ship.pieces.list.some((p) => p.does === 'gun' && !p.off) || !ship.pieces.list.some((p) => p.does === 'gun');

/** Whether `ship`'s launch passes in silence: each with all its racks gone, and with one gone every other that is its kit's, which leaves the ship as one. */
export function launchPasses(ship, kitted) {
  if (!gunStands(ship)) return true;
  if (!kitted || !(ship.pieces?.lost > 0)) return false;
  return (ship.pieces.passed = !ship.pieces.passed);
}
