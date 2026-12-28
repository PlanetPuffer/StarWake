// Communion, once in the last duel (src/sim/starwakecommunion.js, src/render/starwakesky.js), from the seat: the sky opens, the many, three hits, the light. For a change to how any of it goes or looks.
import { seedFor } from '../../../src/gen/scene.js';
import { f, inShip, nose, sector, sim, slow, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
let foe, road, c, struck = 0;
const HITS = [6, 11, 16]; // of the many's seconds
/** The duel in its third round, the great eye's place before you, and Communion begun `skip` s ago. */
const open = (skip = 0) => () => {
  slow(1);
  sw.input.fire = sw.input.secondary = false;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: seedFor('belt', 11), boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0 } });
  sim.invincible = true;
  foe = sim.starwake.foe;
  road = sim.starwake.road;
  c = road.communion;
  struck = 0;
  f.quaternion.setFromUnitVectors(v(0, 0, -1), v(0.05, 0.13, -1).normalize());
  sw.aim.reset(f.quaternion);
  for (let s = 0; s < 5; s += 1 / 60) { f.throttle = 0.6; hush(); sw.advance(1 / 60); }
  foe.flight.position.copy(f.position).addScaledVector(nose(), 170).add(v(30, 14, 0));
  foe.dmg.hull = 0.28 * foe.dmg.hullMax;
  road.round = 2;
  road.again.end();
  c.begin();
  foe.hidden = true;
  road.now = 'communion';
  sim.starwake.trail.born.fill(-Infinity);
  for (let s = 0; s < skip; s += 1 / 60) { fly(); sw.advance(1 / 60); }
};
function hush() { sim.starwake.answers.gap = 1; sim.starwake.great.nextAt = Infinity; foe.kit.primary = null; foe.kit.secondaries = []; }
/** At the eye as the sky opens; then the nose after the one with a wake, slowly, and a hit on it at each of HITS. */
function fly() {
  hush();
  f.throttle = 0.35;
  if (c.mode === 'turn') steer(f.position.clone().add(v(0.05, 0.13, -1).multiplyScalar(500)), 0.02);
  else if (c.mode === 'many') {
    steer(foe.flight.position, 0.03);
    sw.input.fire = c.t > HITS[c.hits] - 0.6 && c.t < HITS[c.hits] + 0.1;
    if (c.hits < 3 && c.t > HITS[c.hits]) sim.starwake.struck(10);
  } else { sw.input.fire = false; steer(f.position.clone().add(v(0.05, 0.13, -1).multiplyScalar(500)), 0.03); }
}

export const SCENES = {
  turn: { words: 'The black sky was never sky', seconds: 13, seat: true, set: open(0), fly },
  many: { words: 'One of them leaves a wake', seconds: 15.9, seat: true, set: open(13), fly },
  light: { words: 'Every eye turns to you', seconds: 11, seat: true, set: open(28.9), fly },
};
