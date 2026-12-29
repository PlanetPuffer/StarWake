// The last duel's second place, inside the jump (src/sim/starwakejump.js), from the seat: the road carries you both, the Starwake ahead of you, behind and
// beside; the wall; and the way out as the wall goes dark lane by lane. For a change to that place.
import { JUMP_WAYS } from '../../../tests/jumpways.js';
import { STARWAKE_SEED } from '../../../src/sim/storycard.js';
import { f, inShip, nose, sector, sim, slow, steer, sw } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
let foe, jump;
/** The duel `t` seconds into the jump, flown after it, with `left` of its hull, in its station `at` (starwakejump.js STATIONS). */
function duel(t, { left = 0.72, at = 0 } = {}) {
  slow(1);
  sw.input.fire = sw.input.secondary = sw.input.boost = false;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: STARWAKE_SEED, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0, jump: true } });
  sim.invincible = true;
  sw.advance(1 / 60);
  ({ foe, jump } = sim.starwake);
  jump.station = at;
  sim.starwake.ways.nextAt = Infinity; // (its great attacks have scenes of their own)
  for (let s = 0; s < t; s += 1 / 60) { after(false); sw.advance(1 / 60); }
  foe.dmg.hull = left * foe.dmg.hullMax;
}
/** After it as a good hand flies, holding its place on the road. */
function after(fire = true, ease = 0.06, throttle = 0.5) {
  const { target, lead, hasLead } = sim.player, at = target === foe && hasLead ? lead : foe.flight.position;
  steer(at, ease);
  f.throttle = throttle;
  sw.input.fire = fire && at.clone().sub(f.position).angleTo(nose()) < 0.16 && !foe.hidden;
}
/** The duel as it begins `kind` of what it does with the road; the way out of it flown by `out`. */
function does(kind) {
  duel(3);
  const { ways } = sim.starwake;
  for (let s = 0; s < 12 && (ways.busy || sim.starwake.great.busy || jump.quiet); s += 1 / 60) { after(false); sw.advance(1 / 60); }
  sim.starwake.wayBegins(kind);
}
/** Its way out flown (tests/jumpways.js), your nose on down the road else. */
function clear() {
  const { ways } = sim.starwake, out = ways?.busy ? JUMP_WAYS[ways.mode](ways, jump, f) : null;
  sw.input.fire = false;
  steer(f.position.clone().addScaledVector(out ? out.aimDir.addScaledVector(jump.way, 0.9) : jump.way, 200), 0.09);
  sw.input.boost = out !== null;
  f.throttle = out ? 0.9 : 0.5;
}
/** On down the road, weaving. */
function along(t) {
  steer(f.position.clone().addScaledVector(jump.way, 200).addScaledVector(jump.side, 90 * Math.sin(0.9 * t)).addScaledVector(jump.up, 60 * Math.cos(0.7 * t)), 0.05);
  f.throttle = 0.6;
}
export const SCENES = {
  comes: { words: 'The jump opens round you', seconds: 6, seat: true, set: () => duel(0), fly: () => after() },
  flies: { words: 'The road carries you: steer, and it is yours', seconds: 8, seat: true, set: () => duel(3), fly: along },
  ahead: { words: 'It flies ahead', seconds: 8, seat: true, set: () => duel(5), fly: () => after() },
  behind: { words: 'Then behind you: turn, and the road carries you still', seconds: 8, seat: true, set: () => duel(5, { at: 1 }), fly: () => after() },
  beside: { words: 'Then beside you', seconds: 8, seat: true, set: () => duel(5, { at: 2 }), fly: () => after() },
  round: { words: 'The long way round: out of the lanes', seconds: 6.5, seat: true, set: () => does('round'), fly: clear },
  stair: { words: 'The winding stair: turn as it turned', seconds: 9.5, seat: true, set: () => does('stair'), fly: clear },
  remembers: { words: 'The road remembers: over its line, or under it', seconds: 6.5, seat: true, set: () => does('remembers'), fly: clear },
  out: { words: 'At half its hull the wall goes out, lane by lane', seconds: 8, seat: true, set: () => duel(9, { left: 0.505 }), fly: (t) => { if (t > 1.5 && sim.starwake.jump) foe.dmg.hull = Math.min(foe.dmg.hull, 0.499 * foe.dmg.hullMax); after(t < 1.5); } },
};
