// The pieces of an ordinary enemy that can be shot off it (a trial of docs/superpowers/specs/2026-12-23-enemy-looks-design.md
// §3): an engine, a gun, a missile rack, a mine rack. They are not ships of their own: a hit takes the hull as it always
// did, and the piece it passed through takes the same, out of its own share of the hull; at none left it comes off. So
// no shot is wasted on one, and a ship is no quicker or slower to kill for having them.
import { Quaternion, Vector3 } from 'three';

/** What may come off each role: at its middle radius, in its own frame; `r` how near a shot's line must pass; `share` of the hull. */
export const PIECES = {
  on: true, silent: true, rams: true, limp: 0.6, turn: 0.75, adrift: 0.35, assist: true, lean: 0.35,
  roles: {
    gunboat: { mid: 5.5, body: [2.0, 0.85, 4.2], list: [
      { name: 'engine', does: 'engine', at: [2.72, -0.35, 2.4], r: 1.6, share: 0.35 }, { name: 'engine-left', does: 'engine', at: [-2.72, -0.35, 2.4], r: 1.6, share: 0.35 },
      { name: 'turret0', does: 'gun', pivot: 0, r: 1.2, share: 0.3 }, { name: 'turret1', does: 'gun', pivot: 1, r: 1.2, share: 0.3 }, { name: 'turret2', does: 'gun', pivot: 2, r: 1.2, share: 0.3 }] },
    frigate: { mid: 4.5, body: [0.6, 0.5, 4], list: [
      { name: 'pod', does: 'gun', side: 1, at: [1.8, 0, 0.6], r: 1.4, share: 0.4 }, { name: 'pod-left', does: 'gun', side: -1, at: [-1.8, 0, 0.6], r: 1.4, share: 0.4 }] },
    strafer: { mid: 3.75, body: [0.7, 0.5, 2], list: [
      { name: 'gun', does: 'gun', side: 1, at: [3.0, 0, 0], r: 0.95, share: 0.4 }, { name: 'gun-left', does: 'gun', side: -1, at: [-3.0, 0, 0], r: 0.95, share: 0.4 }] },
    minelayer: { mid: 3.4, body: [0.8, 0.5, 2.5], list: [
      { name: 'rack', does: 'mines', at: [1.8, 0, 0.4], r: 1.2, share: 0.4 }, { name: 'rack-left', does: 'mines', at: [-1.8, 0, 0.4], r: 1.2, share: 0.4 }] },
  },
};
const _q = new Quaternion(), _a = new Vector3(), _d = new Vector3(), _p = new Vector3(), _s = new Vector3();

/** The pieces `ship` (just made) flies with, or null. */
export function createPieces(ship) {
  const kind = PIECES.on && PIECES.roles[ship.role];
  if (!kind || ship.fusion) return null;
  const k = ship.radius / kind.mid, plan = ship.plan;
  const list = kind.list.map((p) => {
    const at = p.pivot !== undefined && plan.pivots?.[p.pivot] ? new Vector3(...plan.pivots[p.pivot].at) : new Vector3(...(p.at ?? [0, 0, 0])).multiplyScalar(k);
    const guns = p.does !== 'gun' ? [] : plan.guns.flatMap((g, i) => ((p.pivot !== undefined ? (plan.pivots?.length ? (plan.gunPivots?.[i] ?? pivotNear(plan, g)) === p.pivot : false) : Math.sign(g[0]) === p.side) ? [i] : []));
    return { ...p, at, r: p.r * k, guns, left: p.share * ship.dmg.hullMax, off: false };
  });
  return { list, body: kind.body.map((v) => v * k), lost: 0, engines: list.filter((p) => p.does === 'engine').length, enginesLost: 0, guns: new Set(), mines: 1, disarmed: false, flight: null };
}
const pivotNear = (plan, g) => { let best = 0, d = Infinity; plan.pivots.forEach((p, k) => { const e = Math.hypot(g[0] - p.at[0], g[1] - p.at[1], g[2] - p.at[2]); if (e < d) [best, d] = [k, e]; }); return best; };

/** The piece a shot from `from` that met `ship` at `hit` (world points) goes through, or null: the hull before it covers it. */
export function pieceHit(ship, from, hit) {
  const inv = _q.copy(ship.flight.quaternion).invert();
  _a.copy(hit).sub(ship.flight.position).applyQuaternion(inv);
  _d.copy(hit).sub(from).applyQuaternion(inv).normalize();
  let best = null, near = 1;
  for (const p of ship.pieces.list) {
    if (p.off) continue;
    const s = Math.max(0, _p.copy(p.at).sub(_a).dot(_d)), off = _s.copy(_a).addScaledVector(_d, s).distanceTo(p.at) / p.r;
    if (off >= near || covered(ship.pieces.body, p, s)) continue;
    [best, near] = [p, off];
  }
  return best;
}
/** Whether the hull stands between where the shot came in and the piece it reaches after `s`. */
function covered([w, h, l], p, s) {
  for (let i = 0; i < 5; i++) {
    const t = Math.max(0, s - p.r) * (i / 5);
    _s.copy(_a).addScaledVector(_d, t);
    if (Math.abs(_s.x) < w * 0.85 && Math.abs(_s.y) < h * 0.85 && Math.abs(_s.z) < l) return true;
  }
  return false;
}

/** `amount` that came off `ship`'s hull by a shot from `from` at `hit`: the piece that came off with it, or null. */
export function hurtPiece(ship, amount, from, hit) {
  const p = amount > 0 && from ? pieceHit(ship, from, hit) : null;
  if (!p || (p.left -= amount) > 0) return null;
  const all = ship.pieces;
  p.off = true;
  all.lost++;
  if (p.does === 'engine') {
    all.enginesLost++;
    const k = all.enginesLost >= all.engines ? PIECES.adrift : PIECES.limp, f = ship.params;
    all.flight = { ...f, maxSpeed: f.maxSpeed * k, minSpeed: f.minSpeed * k, boostSpeed: f.boostSpeed * k, accel: f.accel * k, yawRate: f.yawRate * PIECES.turn, pitchRate: f.pitchRate * PIECES.turn };
  }
  if (!PIECES.silent) return p;
  for (const g of p.guns) all.guns.add(g);
  if (p.does === 'mines') all.mines = all.list.filter((q) => q.does === 'mines' && !q.off).length / all.list.filter((q) => q.does === 'mines').length;
  const arms = all.list.filter((q) => q.does !== 'engine');
  all.disarmed = arms.length > 0 && arms.every((q) => q.off);
  return p;
}

/** The standing piece of `ship` your nose (from `pos` along `nose`, `lead` where its middle will be) is nearest, as an offset from its middle into `out`; zero for its middle. */
export function pieceUnderNose(ship, pos, nose, lead, out) {
  out.set(0, 0, 0);
  if (!ship.pieces || !PIECES.assist) return out;
  let best = nose.angleTo(_p.copy(lead).sub(pos));
  for (const p of ship.pieces.list) {
    if (p.off) continue;
    _s.copy(p.at).setLength(Math.min(p.at.length(), ship.radius * PIECES.lean)).applyQuaternion(ship.flight.quaternion);
    const a = nose.angleTo(_p.copy(lead).add(_s).sub(pos));
    if (a < best) { best = a; out.copy(_s); }
  }
  return out;
}
