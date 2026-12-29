// The window at the end of the last duel (src/sim/starwakewindow.js, src/render/starwakewindow.js): each of its three bosses from the seat with the way out of it flown, one from aside, and your violet self closing in from behind. For a change (best with `--sound`) to how any of it looks, sounds or is escaped.
import { seedFor } from '../../../src/gen/scene.js';
import { AGAIN } from '../../../src/sim/starwakeagain.js';
import { f, inShip, nose, sector, sim, slow, steer, sw, v } from '../kit.js';
import { SCENES as ROAD } from './starwake-road.mjs';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
let foe, road, w, mind = null, held = null;
/** The duel at its last round, all else of it silent, the Starwake off aside; the window of `boss` begun, by a sector that has that one. */
const open = (boss, wait = 0.5) => () => {
  slow(1);
  sw.input.fire = sw.input.secondary = false;
  inShip('wayfarer', KIT);
  for (let n = 11; n < 40; n++) {
    sector(9, { sectorSeed: seedFor('belt', n), boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0, dark: true } });
    ({ road } = sim.starwake);
    if (road.windows.includes(boss)) break;
  }
  road.windows.sort((a) => (a === boss ? -1 : 1));
  sim.invincible = true;
  ({ foe } = sim.starwake);
  ({ window: w } = road.stars);
  mind = held = null;
  for (let s = 0; s < 4; s += 1 / 60) { hush(); f.throttle = 0.6; sw.advance(1 / 60); }
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  sim.projectiles.forEachActive((b) => sim.projectiles.kill(b));
  foe.flight.position.copy(f.position).addScaledVector(nose(), 160).add(v(-460, 170, 0).applyQuaternion(f.quaternion));
  sim.starwake.trail.born.fill(-Infinity);
  foe.dmg.hull = 0.09 * foe.dmg.hullMax;
  road.communion.done = true;
  road.round = 4;
  road.begin('opens', f);
  for (let s = 0; s < wait; s += 1 / 60) { flies(); sw.advance(1 / 60); }
};
function hush() { sim.starwake.answers.gap = 1; sim.starwake.great.nextAt = Infinity; foe.kit.primary = null; foe.kit.secondaries = []; }
/** The way out of whichever is open: from before the Organ; aside of the Maelstrom's nearest line, and still between them; toward the Dreadnought's bow. */
function flies() {
  hush();
  const side = v(1, 0.25, 0).applyQuaternion(w.facing), on = nose();
  sw.input.boost = false;
  f.throttle = 0.6;
  if (w.t < 0.35 || (!w.fires && w.boss !== 'organ')) return;
  let to = null;
  if (w.boss === 'organ') { to = w.at.clone().sub(f.position).normalize().add(side.multiplyScalar(0.55)); sw.input.boost = w.since > 0.1 && w.since < 2.6; } // out, with an eye on it
  if (w.boss === 'dreadnought') { to = v(w.side * 0.6, 0, -1).applyQuaternion(w.facing); sw.input.boost = w.since > 0.3; }
  if (w.boss === 'maelstrom') {
    f.throttle = 0.35;
    if (w.lot === 1 && w.burning < -0.2) { mind ??= v(1, 0.7, 0).applyQuaternion(f.quaternion); to = on.clone().addScaledVector(mind, 0.75); f.throttle = 1; } else to = w.at.clone().sub(f.position).normalize();
  }
  if (to) steer(f.position.clone().addScaledVector(to.normalize(), 100), 0.07);
}
const seat = (words, boss, seconds) => ({ words, seconds, seat: true, set: open(boss), fly: flies });
/** A chase of the road's film from as far behind you as it starts. */
const closing = (name, k, seconds, words) => ({ ...ROAD[name], words, seconds, set: () => { ROAD[name].set(); sim.starwake.road.again.gap = AGAIN.behind[k] - 1; } });
/** Over your violet self\u2019s shoulder as it comes, you beyond it: clear of the Starwake, which crosses before a camera beside you. */
const shoulder = () => { const g = sim.starwake.road.again; return g.position.clone().add(v(-7, 7, 26).applyQuaternion(g.quaternion)); };
const beyond = () => sim.starwake.road.again.position.clone().lerp(f.position, 0.7);
export const SCENES = {
  organ: seat('Its stars close, and are a window: the Organ', 'organ', 4.8),
  aside: { words: 'From aside: out from before it', seconds: 3.8, rigid: true, hud: false, eye: () => (held ??= { at: w.at.clone(), q: w.facing.clone() }).at.clone().add(v(330, 120, 260).applyQuaternion(held.q)), at: () => held.at.clone().add(v(10, 0, 110).applyQuaternion(held.q)), set: open('organ', 2.75), fly: flies },
  maelstrom: seat('The Maelstrom: between its lines, and stay', 'maelstrom', 6.8),
  dreadnought: seat('The Dreadnought: toward its bow', 'dreadnought', 6.1),
  again: closing('again', 0, 5.4, 'You, again: you hear it close in'),
  twice: { ...closing('twice', 1, 4.0, 'nearer, and quicker'), rigid: true, eye: shoulder, at: beyond },
  thrice: closing('thrice', 2, 4.2, 'and from your seat'),
};
