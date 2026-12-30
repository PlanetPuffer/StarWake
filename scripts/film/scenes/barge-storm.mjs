// The prison barge's elites and last stage (docs/superpowers/specs/2026-12-29-prison-barge-design.md, sections 4 and 5): her elites out of the hatch and
// fighting as a pair, the next round coming as a stage begins; a cell block breaking off her, what is left of it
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
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b && !e.riot && !e.pair) e.alive = false; };
const elites = () => ai.elites.ships.filter((s) => s.alive);
const middle = () => elites().reduce((sum, s) => sum.add(s.flight.position), v(0, 0, 0)).divideScalar(elites().length || 1);
const put = (place) => { f.position.copy(by(...place)); f.velocity.copy(b.flight.velocity); point(at()); };

/** She is in and under way in her last stage, you at `place` in her frame, the block on side `side` the one to go; nothing else of hers begins. */
function meet(place, side = 1, n = 8) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('barge', { n, ahead: 900, sectorSeed: SEED });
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

/** Her elites called, you at `place`: two of them, as in sector 4. */
const called = (place, done) => { meet(place, 1, 4); b.phase = 2; b.dmg.hull = b.dmg.hullMax * 0.7; Object.assign(ai.waves, { kind: 'elites', wait: 0 }); till(place, done); };

/** The second of them held on the first's wing, as they keep by each other: both in one picture. */
const abreast = () => { const [p, q] = elites(); if (!q) return; q.flight.position.lerp(p.flight.position.clone().add(v(18, 3, 5).applyQuaternion(p.flight.quaternion)), 0.15); q.flight.quaternion.slerp(p.flight.quaternion, 0.15); q.flight.velocity.copy(p.flight.velocity); };

/** You on ahead of the first of them: they come straight at you. */
const before = () => { const [p] = elites(); f.position.copy(p.flight.position).add(v(0, 0, -300).applyQuaternion(p.flight.quaternion)); f.velocity.copy(p.flight.velocity); point(p.flight.position); };
const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };

const OFF = [820, 200, -300], ABOVE = [0, STORM.over + 520, -60], WIDE = [620, 60, -420], OVER = [0, 520, -900];

export const SCENES = {
  elites: { // before her hatch, in her yard, as the two of them ride out at you; then up with them
    words: 'HER ELITES: two rogue aces, out of the hatch at the back of her yard', seconds: 3.7, rigid: true, fov: 50,
    set: () => { called(WIDE, () => ai.elites.mode === 'comes'); base = middle(); },
    fly: on(() => { put(WIDE); base.lerp(middle(), 0.4); }),
    eye: () => by(12, 30, 128).lerp(base.clone().add(v(13, -7, -30).applyQuaternion(b.flight.quaternion)), smooth((t - 1) / 0.9)), at: () => base,
  },
  pair: { // before the two of them, against the dark over her, as they come for you and fire
    words: 'They fly as a pair, and both come for you', seconds: 6, rigid: true, fov: 50,
    set: () => {
      called(OVER, () => ai.elites.mode === 'rest' && elites().length === 2);
      for (let k = 0; k < 300; k++) { put(OVER); alone(); sw.advance(1 / 60); } // on their way to you
      const [p] = elites();
      p.flight.quaternion.copy(b.flight.quaternion);
      for (let k = 0; k < 90; k++) { before(); alone(); abreast(); sw.advance(1 / 60); }
      base = null;
    },
    fly: on(() => { before(); abreast(); }),
    eye: () => middle().add(v(3, -11, -22).applyQuaternion(b.flight.quaternion)), at: () => middle(),
  },
  round: { // the last of them down, her next stage begins and the line is out at once
    words: 'Every new stage of hers brings the next round at once', seconds: 6.5, rigid: true, fov: 60, hud: 'comms',
    set: () => {
      called(WIDE, () => ai.elites.mode === 'rest' && elites().length === 2);
      for (const e of elites()) e.alive = false;
      till(WIDE, () => ai.waves.beaten);
      b.phase = 3; b.dmg.hull = b.dmg.hullMax * 0.48;
      till(WIDE, () => ai.line.mode === 'comes');
      base = null;
    },
    fly: on(() => { put(WIDE); const ships = ai.line.ships.filter((s) => s.alive), m = ships.reduce((sum, s) => sum.add(s.flight.position), v(0, 0, 0)).divideScalar(ships.length); base ??= m.clone(); base.lerp(m, 0.2); }),
    eye: () => (base ?? at()).clone().add(v(70, 45, -150).applyQuaternion(b.flight.quaternion)), at: () => base ?? at(),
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
  chutes: { // before the storm: hard by her, off her quarter
    words: 'No quiet place: hide close by her and fire drums drop from under a block', seconds: 5, rigid: true, fov: 62,
    set: () => { meet([340, 0, 290]); b.phase = 2; b.dmg.hull = b.dmg.hullMax * 0.7; ai.fuel.wait = 0; till([340, 0, 290], () => ai.fuel.mode === 'rattles'); },
    fly: on(() => put([340, 0, 290])),
    eye: () => by(440, -170, 40), at: () => by(285, -38, 185),
  },
  ends: { // from her side, on the side of the block she has left, in the light
    words: 'Beaten, she comes apart from bow to stern', seconds: 9, rigid: true, fov: 55,
    set: () => { storming([-OFF[0], OFF[1], OFF[2]], -1); b.dmg.hull = 1; if (b.dmg.staying) Object.assign(b.dmg.staying, { marks: [], seal: 0 }); base = { eye: by(960, 330, -60), at: by(0, 0, -70) }; },
    fly: () => { t += 1 / 60; if (t > 0.4 && b.alive && Math.round(t * 60) % 6 === 0) sim.projectiles.spawn({ pos: by(180, 250, 100), vel: v(0, -900, 0).applyQuaternion(b.flight.quaternion), damage: 1e5, owner: 'player', by: sim.player.id, life: 1, radius: 2 }); f.velocity.set(0, 0, 0); },
    eye: () => base.eye, at: () => base.at,
  },
};
