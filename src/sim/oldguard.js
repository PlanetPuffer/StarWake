// The old guard, Amos Hale (docs/superpowers/specs/2026-12-27-old-guard-design.md), in his ship the Compass (gen/shipkit/oldguard.js):
// who he is, what he carries, locked in, and his own ability, Hold the post. You duel him in the story's fourth chapter
// (lastwatch.js), half grown over by the living hull; once he has come in he is yours. What he carries is kit gear (kits.js) and is
// fired as any named pilot's is; here is only what is his alone. Pure but for the ship it is handed; it draws from no stream.
import { Vector3 } from 'three';
import { oldGuardPalette } from '../gen/palettes.js';
import { planShip } from '../gen/shipplan.js';
import { createRng } from '../core/rng.js';

/** What he is called: `known` once he has come in, `duel` before it, in the comms and under his marker. */
export const NAMES = Object.freeze({ known: 'Amos Hale', duel: 'The old guard' });

/** How he flies (pilots.js traits, 0 to 1) and the ship whose numbers his flies by (progress.js SHIPS): heavy, and no racer. */
const FLIES = 'gunship', TRAITS = Object.freeze({ accuracy: 0.7, aggression: 0.55, reflexes: 0.55, nerve: 1 });
/** As pilots.js has a pilot; on no roster and no books (`reserve`), and he never breaks off. */
export const PILOT = Object.freeze({
  id: 'old guard', given: 'Amos', family: 'Hale', callsign: 'OLD GUARD', side: 'rogue', tier: 'veteran', habit: 'stubborn', traits: TRAITS, seed: 0, xp: 0, reserve: true, rival: false,
});
export const SHIP = FLIES;

/** His rail driver fires once in so long (s), its rails alight for so long before each slug; and each of his swarms puts so many small missiles into one target. */
export const GUN = Object.freeze({ every: 1.6, glint: 0.6 }), SWARM_EACH = 5;
/** Against you he lays his gun as its rails light: at where you will be once it fires if you fly on as you do, and it turns this far off his nose for it (radians). A break in that time is a miss. */
export const LAYS = 0.25;
/** …and each does this share of what it would. */
export const SLUG = 0.95;
/** What he carries, every item at `level`: nobody can change it, and it is for sale nowhere. */
export const kitAt = (level) => Object.freeze({ primary: 'rail', secondaries: Object.freeze(['swarm']), module: 'flares', shield: 'standard', level, every: GUN.every, glint: GUN.glint, each: SWARM_EACH });

/** His ship, `held` by the living hull or come in: `{ plan, palette }`, as makeShip takes them. */
export const shipOf = (held) => ({ plan: planShip(createRng(4), 'oldguard', null, null, 1, held ? 1 : 2), palette: oldGuardPalette(!held) });

/**
 * Hold the post: his lamp stands up and his blades open to a star before him, for `lasts`, and again `rests` after. A shot that meets
 * the star, within `round` (radians) of his nose, does him `takes` of its harm; from any other way he takes it all. He turns
 * by `turns` of his rate the while, so he can be flown round, and he goes on firing. Holding it for you, small enemies within
 * `draws` of him that were after you turn on him (see ai.js sideQuarry).
 */
export const POST = Object.freeze({ lasts: 6, rests: 14, opens: 0.55, round: 1.15, takes: 0.25, turns: 0.5, draws: 500 });

/** His post as it stands: `open` how far (0 to 1), `left` the seconds it has yet to be held, `wait` those until it can be again, and how far it `draws`; and how far the living hull on him `glows` for its thorns (0 to 1: lastwatch.js). */
export const createPost = (wait = 0) => ({ open: 0, left: 0, wait, draws: POST.draws, glows: 0 });

/** One step of `post`, taken up when it may be and he `wants` to: true on the step he does. */
export function stepPost(post, wants, dt) {
  const up = post.left <= 0 && (post.wait = Math.max(0, post.wait - dt)) === 0 && wants;
  if (up) post.left = POST.lasts;
  else if (post.left > 0 && (post.left -= dt) <= 0) post.wait = POST.rests;
  const by = dt / POST.opens;
  post.open = Math.min(1, Math.max(0, post.open + (post.left > 0 ? by : -by)));
  return up;
}

const _to = new Vector3(), _nose = new Vector3();
/** The share of a hit's harm `ship` takes for his star: a shot flying at `vel`, or with none come from `from` (from his middle, any length); all of one that comes from nowhere. */
export function postTakes(ship, vel, from) {
  if (ship.guarding.open < 0.5) return 1;
  if (vel) _to.copy(vel).negate();
  else if (from) _to.copy(from);
  else return 1;
  return _to.lengthSq() > 1e-12 && _to.angleTo(_nose.set(0, 0, -1).applyQuaternion(ship.flight.quaternion)) < POST.round ? POST.takes : 1;
}

/** His controls `c` at `time`, turning slower while his star stands; not while he climbs away from the ground (ai.js pullUp), which takes all he has. */
export function postTurns(ship, c, time) {
  if (time < ship.climbOut.until) return c;
  const by = 1 - (1 - POST.turns) * ship.guarding.open;
  return by === 1 ? c : { ...c, pitch: c.pitch * by, yaw: c.yaw * by };
}
