// The prison barge's last stage (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): a cell block breaking off her, what is left of it
// swirling round her, seen from outside, from the seat as an arm comes and goes, and in through a hole; and her end. Her other parts: barge.mjs, barge-rockets.mjs, barge-line.mjs.
//
//   npm run film -- barge-storm <out>
import { boss, f, inShip, key, point, sim, sw, v } from '../kit.js';
import { STORM, stormAt } from '../../../src/sim/bargestorm.js';

const SEED = 19, FAR = 1e9; // a belt, its star far off
let b, ai, t, base; // the barge, what she is doing, seconds into the scene, and what a scene keeps
const at = () => b.flight.position;
/** World coordinates of `x, y, z` in her own frame: right, up, astern. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(b.flight.quaternion).add(at());
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false; };
const put = (place) => { f.position.copy(by(...place)); f.velocity.copy(b.flight.velocity); point(at()); };

/** She is in and under way in her last stage, you at `place` in her frame, the block on side `side` the one to go; nothing else of hers begins. */
function meet(place, side = 1) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('barge', { n: 8, ahead: 900, sectorSeed: SEED });
  b = sim.boss; ai = b.ai;
  sim.waveIndex = sim.waveTotal;
  for (const rock of sim.asteroids) rock.pos.y -= 6000; // nothing between you and her
  for (const e of [b, ...b.parts]) e.arrival = 0;
  alone();
  for (const k of [ai.turnIn, ai.scrap, ai.grip, ai.rockets, ai.broadside, ai.fuel, ai.waves]) k.wait = FAR;
  ai.rockets.winds = FAR;
  ai.block.side = side;
  for (let k = 0; k < 90; k++) sw.advance(1 / 60); // she is under way
  key('Space', false);
  f.boost = 100;
  t = 0; base = null;
  put(place);
}
const last = () => { b.phase = 4; b.dmg.hull = b.dmg.hullMax * 0.23; };
/** On, you at `place`, till `done`. */
const till = (place, done, most = 1200) => { for (let k = 0; k < most && !done(); k++) { put(place); alone(); sw.advance(1 / 60); } if (!done()) throw new Error('it never came to that'); };
const on = (more = () => {}) => () => { t += 1 / 60; alone(); more(); };
const storming = (place, side) => { meet(place, side); last(); till(place, () => ai.storm.mode === 'turns'); };

const OFF = [820, 200, -300], ABOVE = [0, STORM.over + 520, -60];

export const SCENES = {
  chutes: { // before the storm: hard by her, off her quarter
    words: 'No quiet place: fire drums out of her side for whoever hides close by her', seconds: 5, rigid: true, fov: 62,
    set: () => { meet([340, 0, 290]); b.phase = 2; b.dmg.hull = b.dmg.hullMax * 0.7; ai.fuel.wait = 0; till([340, 0, 290], () => ai.fuel.mode === 'rattles'); },
    fly: on(() => put([340, 0, 290])),
    eye: () => by(520, -190, 40), at: () => by(270, -50, 160),
  },
  tears: {
    words: 'HER LAST STAGE: a whole cell block breaks off her', seconds: 6, rigid: true, fov: 62,
    set: () => { meet(OFF); last(); till(OFF, () => ai.block.mode === 'tears' && ai.block.t > 0.7); },
    fly: on(() => put(OFF)),
    eye: () => by(760 - 20 * t, 330, -620), at: () => by(150, 0, 0),
  },
  gathers: {
    words: 'What is left of it swirls round her: THE SCRAP STORM', seconds: 6, rigid: true, fov: 62,
    set: () => { meet(OFF); last(); till(OFF, () => ai.block.mode === 'gone'); },
    fly: on(() => put(OFF)),
    eye: () => by(860, 420, -760), at: () => by(0, 0, 0),
  },
  passes: { // from the seat, as it comes round over you
    words: 'It hurts to be in. You hear each arm come, and there is a gap behind it', seconds: 7, rigid: true, seat: true, hud: 'comms',
    set: () => { storming([0, STORM.over + 400, -60]); till([0, STORM.over + 400, -60], () => { const s = stormAt(b, f.position); return !s.arm && s.comes < 1.4; }); },
    fly: on(() => { f.position.copy(by(0, STORM.over + 400, -60)); f.velocity.copy(b.flight.velocity); point(by(200, 0, 60)); }),
  },
  slips: { // in through a hole, and away
    words: 'Go in with a gap, strike, and out with the next', seconds: 5, rigid: true, seat: true,
    set: () => { storming(ABOVE); till(ABOVE, () => { const s = stormAt(b, by(0, STORM.over + 400, -60)); return s.arm && stormAt(b, by(30, STORM.over + 400, -60)).arm; }); till(ABOVE, () => !stormAt(b, by(0, STORM.over + 400, -60)).arm); },
    fly: on(() => { f.position.copy(by(0, STORM.over + 520 - 130 * Math.min(t, 2.2), -60)); point(by(-120, 0, 120)); }),
  },
  wound: {
    words: 'Her windows and her drum on that side are gone with it', seconds: 5, rigid: true, fov: 50,
    set: () => { storming(OFF); },
    fly: on(() => put(OFF)),
    eye: () => by(250, 160 - 6 * t, -420), at: () => by(60, 10, 40),
  },
  ends: {
    words: 'Beaten, she comes apart from bow to stern', seconds: 7, rigid: true, fov: 62,
    set: () => { storming(OFF); b.dmg.hull = 1; if (b.dmg.staying) Object.assign(b.dmg.staying, { marks: [], seal: 0 }); base = by(820, 380, -700); },
    fly: () => { t += 1 / 60; if (t > 0.4 && b.alive && Math.round(t * 60) % 6 === 0) sim.projectiles.spawn({ pos: by(-180, 250, 100), vel: v(0, -900, 0).applyQuaternion(b.flight.quaternion), damage: 1e5, owner: 'player', by: sim.player.id, life: 1, radius: 2 }); f.velocity.set(0, 0, 0); },
    eye: () => base, at: () => at(),
  },
};
