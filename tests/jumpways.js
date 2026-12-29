// How a pilot gets out of what the Starwake does with the road inside the jump: for the hands of starwakekit.js, the tests and the film.
// Not a test file itself, and nothing here is only node's: the film's page has it too.
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { REMEMBERS, ROUND, STAIR } from '../src/sim/starwakejumpgreat.js';

/** The way out of each thing the Starwake does with the road inside the jump (starwakejumpgreat.js), a step at a time: `{ aimDir, boost }`, or null when they are out of it. */
export const JUMP_WAYS = {
  round(w, j, f) { // off the lanes near them, till the shots are by
    const p = j.local(f.position, new Vector3()), v = f.velocity, off = new Vector3();
    p.x += 0.25 * v.dot(j.side);
    p.y += 0.25 * v.dot(j.up);
    let near = Infinity;
    for (const l of w.lanes) {
      const till = l.from + ROUND.back + 0.6 - w.t, d = Math.hypot(p.x - l.x, p.y - l.y);
      if (till < 0 || till > 2 || d > 34) continue;
      near = Math.min(near, d);
      off.x += (p.x - l.x) / Math.max(d, 1) ** 2;
      off.y += (p.y - l.y) / Math.max(d, 1) ** 2;
    }
    return near < 17 ? across(j, off, f, 1.3) : null;
  },
  stair(w, j, f) { // round the middle as it turns, near it, on the side away from the light
    const p = j.local(f.position, new Vector3()), a = w.stands(p.z + 60) ?? w.stands(p.z) ?? w.first;
    if (w.t < STAIR.sets * 0.6) return null;
    const to = new Vector3(32 * Math.cos(a + Math.PI), 32 * Math.sin(a + Math.PI), 0).sub(p.setZ(0));
    return to.length() < 9 ? null : across(j, to, f, Math.min(1.6, to.length() / 22));
  },
  remembers(w, j, f) { // over its line or under it
    const r = w.rents.find((o) => o.lies && o.passed === null);
    if (!r) return null;
    const p = j.local(f.position, new Vector3()), n = new Vector3(-Math.sin(r.angle), Math.cos(r.angle), 0), off = (p.x - r.x) * n.x + (p.y - r.y) * n.y, side = p.dot(n) * Math.sign(off || 1) > 85 ? -1 : 1; // (not into the wall)
    return Math.abs(off) > REMEMBERS.thick / 2 + 12 ? null : { ...across(j, n.multiplyScalar(Math.sign(off || 1) * side), f, 2.2), boost: true };
  },
};
/** Their nose turned `much` toward `off` (x and y across the road `j`), from the way of it they face. */
function across(j, off, f, much) {
  const to = new Vector3().addScaledVector(j.side, off.x).addScaledVector(j.up, off.y);
  if (to.lengthSq() < 1e-9) to.copy(j.up);
  return { aimDir: to.normalize().multiplyScalar(much).addScaledVector(j.way, forwardOf(f.quaternion, new Vector3()).dot(j.way) < 0 ? -1 : 1).normalize() };
}
