// The prison barge's scrap storm (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): what is left of the block that broke
// off her (bargebreak.js) swirls round her long way for the rest of her last stage, in arms with holes between them that pass over you. An arm
// hurts whoever is in it; it reaches from hard by her flanks to well out, over and under her, and her bow and her stern are open. Her shots, yours and what is
// hers go through it. What draws it (render/bargestorm.js) reads where an arm is here. bargefight.js steps this.
import { Quaternion, Vector3 } from 'three';
import { UNIT } from '../gen/warships/bargelayout.js';

const TAU = 2 * Math.PI;
/**
 * It comes together in `gathers` seconds, harmless till then. It goes round a line `over` her keel's, along her, from `inner` off that to `outer` amidships and less toward its ends, `long` either way, at `turns` (radians a second).
 * Its `arms` fill `full` of the way round, each wound by `twist` from its middle to either end and trailing `lags` (radians) from its inner edge to its outer. One in an arm takes `harm` before the sector's scale every `beat`; one an arm will be on in `warns` seconds hears it.
 */
export const STORM = Object.freeze({ gathers: 3, over: 11.4 * UNIT, inner: 30 * UNIT, mouth: 42.9 * UNIT, outer: 70 * UNIT, long: 85.7 * UNIT, turns: 0.4, arms: 3, full: 0.55, twist: 0.8, lags: 0.5, harm: 4, beat: 0.4, warns: 1.1, told: 9 });

/** `mode` rest, gathers, turns; `t` seconds since it began; `turn` how far round it is, `way` which way it goes; `beats`, by id, seconds till one in it is hurt again; `near`, whether you have heard the arm that is coming; `said`, when a squadmate was last said to be in it. */
export const createStorm = () => ({ mode: 'rest', t: 0, turn: 0, way: 1, beats: new Map(), near: false, said: -Infinity });

/** How far out it goes, `z` along her from its middle: nothing past its ends. */
export const outerAt = (z) => (Math.abs(z) >= STORM.long ? 0 : STORM.mouth + (STORM.outer - STORM.mouth) * Math.sqrt(1 - (z / STORM.long) ** 2));
/** How far round an arm trails, `r` off its line and `z` along it, from where its front is by its middle's inner edge. */
export const trails = (r, z) => STORM.twist * (z / STORM.long) + STORM.lags * ((r - STORM.inner) / (STORM.outer - STORM.inner));

const _p = new Vector3(), _q = new Quaternion(), NOT = Object.freeze({ inside: false, arm: false, comes: Infinity });
/** Where `at`, in the world, is in the storm of `ship`: `inside`, whether it passes over there; `arm`, whether an arm is there now; `comes`, seconds till the next is. */
export function stormAt(ship, at) {
  const { storm } = ship.ai, S = STORM;
  if (storm.mode === 'rest') return NOT;
  const p = _p.copy(at).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert()), r = Math.hypot(p.x, p.y - S.over);
  if (r < S.inner || r > outerAt(p.z)) return NOT;
  const each = TAU / S.arms, round = storm.way * Math.atan2(p.y - S.over, p.x) - storm.turn + trails(r, p.z), behind = ((((-round) % each) + each) % each); // how far behind an arm's front it is
  const arm = behind < S.full * each;
  return { inside: true, arm, comes: arm ? 0 : (each - behind) / S.turns };
}

/** It begins, `way` round. */
export const callStorm = (storm, way) => Object.assign(storm, { mode: 'gathers', t: 0, way });

/** Her storm a step on. `io`: bargefight.js stepBarge's. */
export function stepStorm(ship, sim, dt, io, { told }) {
  const { ai } = ship, { storm } = ai, S = STORM;
  if (storm.mode === 'rest') {
    if (ai.block.mode !== 'gone') return;
    callStorm(storm, ai.block.side);
    told(ai, 'storm', ship.flight.position, sim.player);
  }
  storm.t += dt;
  storm.turn = (storm.turn + S.turns * dt) % TAU;
  if (storm.mode === 'gathers') {
    if (storm.t < S.gathers) return;
    storm.mode = 'turns';
  }
  io.each((s) => {
    const { arm, comes } = stormAt(ship, s.flight.position), left = Math.max(0, (storm.beats.get(s.id) ?? 0) - dt);
    if (s === sim.player) {
      if (comes > S.warns) storm.near = false;
      else if (!storm.near && !arm) {
        storm.near = true;
        told(ai, 'sweeps', s.flight.position, s);
      }
    }
    storm.beats.set(s.id, arm && left <= 0 ? S.beat : left);
    if (!arm || left > 0) return;
    const { velocity, position } = s.flight;
    io.damage(s, S.harm, position.clone(), _p.copy(velocity).lengthSq() > 1 ? _p.normalize().clone() : new Vector3(0, 1, 0), ship);
    if (s === sim.player || sim.time - storm.said < S.told) return;
    storm.said = sim.time;
    told(ai, 'caught', position, s);
  });
}
