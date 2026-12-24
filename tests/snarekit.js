// A jump trap's sim, and a scripted hand against the Snare (not a test file itself): handskit's shooter for the fighters, and for a joint, as
// anyone with eyes would: round to where it shows before firing, steering off the hull (the push the AI pilots feel,
// 1.2 s ahead) and holding fire while swerving hard.
import { Vector3 } from 'three';
import { hullAvoidance } from '../src/sim/capital.js';
import { shipHit } from '../src/sim/boss.js';
import { forwardOf } from '../src/sim/flight.js';
import { shooter } from './handskit.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { SOLO } from '../src/sim/sectormix.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createRun, sectorOptions } from '../src/sim/run.js';

/** A run at a jump trap, and its sim. */
export const trapRun = (number = 8, side = 'compact', over = {}) => ({
  ...createRun(3, [], 'wayfarer', side), sector: number, boss: null, planet: false, twist: null, mix: SOLO,
  territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), leg: 'trap', snared: true, ...over,
});
export const trapSim = (run = trapRun(), level = 3) => createSim({
  ...sectorOptions(run), tuning: { ...TUNING_DEFAULTS },
  loadout: mergeLoadout({ primary: { id: 'pulse', level }, secondaries: [{ id: 'seeker', level }], shield: { id: 'standard', level }, modules: [] }),
});

const FIGHTER_NEAR = 300;  // a fighter this near is turned on first
const STAND = 190;         // a hidden joint is come at from this far out along its mount
const _push = new Vector3(), _at = new Vector3(), _nose = new Vector3();

export function snareHand(hands, seed) {
  const pilot = shooter(hands, seed, { hunts: true });
  return (sim) => {
    const c = pilot(sim), p = sim.player, snare = sim.snare;
    if (!snare) return c;
    const pos = p.flight.position, away = (e) => e.flight.position.distanceTo(pos);
    const joint = snare.parts.filter((e) => e.alive).sort((a, b) => away(a) - away(b))[0];
    if (joint && !sim.enemies.some((e) => e.alive && !e.mount && !e.friendly && away(e) < FIGHTER_NEAR)) {
      const at = joint.flight.position;
      const open = shipHit(snare, pos, _at.copy(pos).sub(at).setLength(joint.radius).add(at), 0.6, 1) === null;
      if (open) _at.copy(at);
      else _at.copy(joint.mount.normal).applyQuaternion(snare.flight.quaternion).setLength(STAND).add(at);
      c.aimDir = _at.sub(pos).normalize().clone();
      c.throttle = open && away(joint) > 120 ? 0.5 : open ? 0.1 : 0.6;
      c.fire = open && away(joint) < hands.reach && forwardOf(p.flight.quaternion, _nose).angleTo(c.aimDir) < (hands.cone * Math.PI) / 180;
      c.boost = false;
    }
    if (hullAvoidance(p, snare, 1.2, 14, 1.6, _push.set(0, 0, 0)).lengthSq() > 0.02) {
      c.aimDir.add(_push).normalize();
      c.fire &&= _push.length() < 0.8;
    }
    return c;
  };
}
