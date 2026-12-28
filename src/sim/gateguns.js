// The Gate's small guns (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): the six on its face, in three pairs, that fire
// between its attacks, so it never only waits. Each pair picks for itself whom it is on (bossquarry.js): whoever is near or hurting it,
// you first. A pair is lit before it fires (`lit`, 0 to 1, for the view). In stage 1 they are dark while an attack shows or burns from its
// body; from stage 2 they fire on through it, and lead better then.
import { thrownWith } from './gatebody.js';
import { Vector3 } from 'three';
import { POINTS, UNIT } from '../gen/warships/gate/rig.js';
import { pickGunMark } from './bossquarry.js';

/** `every` seconds (by its stage) a pair fires, `lit` so long before; `shots` at each go, `gap` apart, from each gun of it by turns; what a bolt does and how it flies; `cone`: how far off its face a pair can bear (its cosine); `strays`: how far off a bolt goes, `keen` of that while an attack is on. */
export const GUNS = Object.freeze({ every: [4.2, 3.4, 3.2, 3.2, 3.2], lit: 0.45, shots: 4, gap: 0.12, damage: 4, speed: 380, reach: 1200, radius: 3, cone: 0.25, strays: 0.03, keen: 0.4 });
const PAIRS = [[0, 1], [2, 3], [4, 5]].map((p) => p.map((i) => POINTS[`mouth${i}`]));

/** Three pairs, none ready at once. */
export const createGuns = () => PAIRS.map((mouths, n) => ({ mouths, ai: {}, flight: { position: new Vector3() }, t: 1.5 + n * 0.8, fired: 0, lit: 0 }));

const _at = new Vector3(), _dir = new Vector3(), _rel = new Vector3(), _fwd = new Vector3();
/** Mouth `m` of `ship`'s as it stands, in the world, into `out`. */
const mouthAt = ({ ai, flight }, m, out) => out.fromArray(m.at).applyMatrix4(ai.stand[m.on]).multiplyScalar(UNIT).applyQuaternion(flight.quaternion).add(flight.position);

/** Mouth `n` of `gun` if its arc is still there, or the other, or null. */
function mouthOn(ai, { mouths }, n) {
  for (let k = 0; k < 2; k++) { const m = mouths[(n + k) % 2]; if (!thrownWith(ai, m.on)) return m; }
  return null;
}
let _muzzle = null;
/** Whether the pair at `_muzzle` bears on flight `f`, its face along `_fwd`. */
function sights(f) {
  const far = _rel.copy(f.position).sub(_muzzle).length();
  return far < GUNS.reach * 0.85 && _rel.dot(_fwd) > GUNS.cone * far;
}

/** Its pairs a step on; `busy`: an attack has its body. `io.bolt(ship, from, dir, spec)`, `io.emit`. */
export function stepGuns(ship, sim, dt, busy, io) {
  const { ai, flight } = ship, quiet = ai.change !== null || (busy && ai.at === 1), strays = GUNS.strays * (busy ? GUNS.keen : 1);
  _fwd.set(0, 0, -1).applyQuaternion(flight.quaternion);
  for (const gun of ai.guns) {
    if (gun.fired === 0 && (quiet || ai.body.lost > 0 || mouthOn(ai, gun, 0) === null)) { // (lost with its ring, or thrown)
      gun.t = Math.max(gun.t, GUNS.lit);
      gun.lit = Math.max(0, gun.lit - 4 * dt);
      continue;
    }
    mouthAt(ship, mouthOn(ai, gun, 0), gun.flight.position);
    _muzzle = gun.flight.position;
    pickGunMark(gun, ship, sim, dt, sights);
    const who = gun.ai.quarry ?? sim.player, on = who.alive && !who.unseen && sights(who.flight);
    gun.t -= dt;
    gun.lit = on && gun.t < GUNS.lit ? Math.min(1, 1 - gun.t / GUNS.lit) : Math.max(0, gun.lit - 4 * dt);
    if (!on && gun.fired === 0) { gun.t = Math.max(gun.t, GUNS.lit); continue; }
    if (gun.t > 0) continue;
    if (on) {
      mouthAt(ship, mouthOn(ai, gun, gun.fired % 2), _at);
      let t = 0; // to where they will be when it is there, if they fly on
      for (let k = 0; k < 3; k++) t = _dir.copy(who.flight.position).addScaledVector(who.flight.velocity, t).distanceTo(_at) / GUNS.speed;
      _dir.sub(_at).normalize();
      _dir.x += ai.draws.range(-strays, strays);
      _dir.y += ai.draws.range(-strays, strays);
      io.bolt(ship, _at, _dir.normalize(), GUNS, GUNS.radius);
      if (gun.fired === 0) io.emit('gun', _at, who, null);
    }
    gun.t = GUNS.gap;
    if (++gun.fired >= GUNS.shots) Object.assign(gun, { fired: 0, t: GUNS.every[ai.at - 1] });
  }
}
