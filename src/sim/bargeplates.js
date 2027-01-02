// The torn plates the prison barge throws, out of her scrap guns (bargefight.js) and out of her ports (bargeflak.js): how they fly, and whom they meet.
import { Vector3 } from 'three';

/** A scatter in [0, 1), the same for the same two numbers. */
export const hash = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

const _a = new Vector3(), _b = new Vector3(), _was = new Vector3(), _hit = new Vector3();
const struck = [], meets = (s) => { struck.push(s); };
/**
 * `blasts` of `ship`'s a step on, each `{ t, pieces: [{ at, vel, r, lasts, salt, gone }] }`, gone once none of it flies: a plate flies `lasts` seconds, or till
 * rock, wreck or ground stops it, and takes `damage` off the first it meets. `once`: one blast meets nobody twice (its `met`).
 */
export function flyPlates(ship, blasts, dt, io, damage, once = false) {
  if (blasts.length === 0) return;
  struck.length = 0;
  io.each(meets);
  for (let i = blasts.length - 1; i >= 0; i--) {
    const blast = blasts[i];
    blast.t += dt;
    let flying = 0;
    for (const p of blast.pieces) {
      if (p.gone) continue;
      _was.copy(p.at);
      p.at.addScaledVector(p.vel, dt);
      if (blast.t > p.lasts || io.stop(_was, p.at, _hit)) { p.gone = true; continue; }
      for (const s of struck) {
        if (once && blast.met.has(s.id)) continue;
        const l = _a.copy(p.at).sub(_was).length(), along = Math.max(0, Math.min(l, _b.copy(s.flight.position).sub(_was).dot(_a.divideScalar(l || 1))));
        if (_b.addScaledVector(_a, -along).length() > p.r + io.radius(s)) continue;
        p.gone = true;
        if (once) blast.met.add(s.id);
        io.damage(s, damage, p.at.clone(), _a.copy(p.vel).normalize().negate().clone(), ship);
        break;
      }
      if (!p.gone) flying++;
    }
    if (flying === 0) blasts.splice(i, 1);
  }
}
