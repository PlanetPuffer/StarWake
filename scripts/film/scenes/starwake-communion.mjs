// Communion, once in the last duel (src/sim/starwakecommunion.js, src/render/starwakesky.js), from the seat: its two hints in the rounds before, then all of it at a stretch: the sky opens, the many, three hits, the light. For a change (best with `--sound`) to how any of it goes or looks.
import { seedFor } from '../../../src/gen/scene.js';
import { f, inShip, nose, say, sector, sim, slow, steer, sw, v } from '../kit.js';

const KIT = { primary: 'pulse', secondaries: ['seeker'], modules: [], side: 'compact' };
const SAYS = { turn: 'The black sky was never sky', many: 'One of them leaves a wake', light: 'Every eye turns to you' };
let foe, road, c;
const HITS = [6, 11, 16]; // of the many's seconds
/** The duel, you in it, its hand held. */
function meet() {
  slow(1);
  sw.input.fire = sw.input.secondary = false;
  inShip('wayfarer', KIT);
  sector(9, { sectorSeed: seedFor('belt', 11), boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0, dark: true } });
  sim.invincible = true;
  foe = sim.starwake.foe;
  road = sim.starwake.road;
  c = road.communion;
}
/** Rounds one to `n` + 1 of its road begun, and that last one's hint a second or two off. */
const hinted = (n) => () => {
  meet();
  for (let round = 0, since = -1, i = 0; ; i++) {
    if (i > 90 * 60) throw new Error('no breath');
    foe.dmg.hull = (0.5 - 0.1 * round - 0.02) * foe.dmg.hullMax;
    wait();
    sw.advance(1 / 60);
    if (road.round === round && (since >= 0 || road.now === 'breath')) since += 1 / 60;
    if (since > (round < n ? 12 : 9)) { if (round === n) break; round++; since = -1; }
  }
};
function wait() { hush(); f.throttle = 0.4; steer(foe.flight.position, 0.03); }
/** Its third round, the great eye's place before you, and Communion begins. */
function open() {
  meet();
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
}
function hush() { sim.starwake.answers.gap = 1; sim.starwake.great.nextAt = Infinity; foe.kit.primary = null; foe.kit.secondaries = []; }
/** At the eye as the sky opens; then the nose after the one with a wake, slowly, and a hit on it at each of HITS. */
function fly() {
  hush();
  say(SAYS[c.mode] ?? '');
  f.throttle = 0.35;
  if (c.mode === 'turn') steer(f.position.clone().add(v(0.05, 0.13, -1).multiplyScalar(500)), 0.02);
  else if (c.mode === 'many') {
    steer(foe.flight.position, 0.03);
    sw.input.fire = c.t > HITS[c.hits] - 0.6 && c.t < HITS[c.hits] + 0.1;
    if (c.hits < 3 && c.t > HITS[c.hits]) sim.starwake.struck(10);
  } else { sw.input.fire = false; steer(f.position.clone().add(v(0.05, 0.13, -1).multiplyScalar(500)), 0.03); }
}

export const SCENES = {
  star: { words: 'Round 1: one star is not a star', seconds: 6, seat: true, set: hinted(0), fly: wait },
  voice: { words: 'Round 2: a voice that is not there', seconds: 6, seat: true, set: hinted(1), fly: wait },
  communion: { words: SAYS.turn, seconds: 41, seat: true, set: open, fly },
};
