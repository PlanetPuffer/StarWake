// The prison barge's third part (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): her riot line coming out of the hatch at the back of her yard,
// standing before you behind its plates and breaking up; her broadside from outside, and from the seat through the gap between two decks;
// her fire drums rolled off her stern, one of them shot early; and a squadmate aimed at. Her other parts: barge.mjs, barge-rockets.mjs.
//
//   npm run film -- barge-line <out>
import { boss, f, inShip, key, point, sim, steer, sw, v } from '../kit.js';

const SEED = 19, FAR = 1e9; // a belt, its star far off
let hold = () => {}; // what keeps a scene's squadmate in his place
let b, ai, t, base, mate, ships; // the barge, what she is doing, seconds into the scene, and what a scene keeps
const at = () => b.flight.position;
/** World coordinates of `x, y, z` in her own frame: right, up, astern. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(b.flight.quaternion).add(at());
const line = () => ai.line.ships.filter((s) => s.alive);
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b && !e.riot) e.alive = false; };
const shootAt = (p, vel, from = f.position, damage = 60) => { const way = p.clone().addScaledVector(vel, p.distanceTo(from) / 1000).sub(from).normalize(); sim.projectiles.spawn({ pos: from.clone().addScaledVector(way, 14), vel: way.multiplyScalar(1000), damage, owner: 'player', by: sim.player.id, life: 2, radius: 1 }); };
const put = (place) => { f.position.copy(by(...place)); f.velocity.copy(b.flight.velocity); point(at()); };

/** She is in and under way, you at `place` in her frame, in stage `stage`; nothing of hers begins till a scene lets it. */
function meet(place, { stage = 2, mix = null } = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('barge', { n: 8, ahead: 900, sectorSeed: SEED, ...(mix && { mix }) });
  b = sim.boss; ai = b.ai;
  sim.waveIndex = sim.waveTotal;
  for (const rock of sim.asteroids) rock.pos.y -= 6000; // nothing between you and her
  for (const e of [b, ...b.parts]) e.arrival = 0;
  alone();
  for (const k of [ai.turnIn, ai.scrap, ai.grip, ai.rockets, ai.broadside, ai.fuel, ai.waves]) k.wait = FAR;
  ai.rockets.winds = FAR;
  b.phase = stage; b.dmg.hull = b.dmg.hullMax * (1 - (stage - 1) / 4 - 0.02);
  for (let k = 0; k < 90; k++) sw.advance(1 / 60); // she is under way
  key('Space', false);
  f.boost = 100;
  t = 0; base = mate = null;
  put(place);
}
/** On, you at `place`, till `done`. */
const till = (place, done, most = 1200) => { for (let k = 0; k < most && !done(); k++) { put(place); sw.advance(1 / 60); } if (!done()) throw new Error('it never came to that'); };
const on = (more = () => {}) => () => { t += 1 / 60; alone(); more(); };
const lined = (place, mode, after = 0) => { meet(place); Object.assign(ai.waves, { kind: 'line', wait: 0 }); till(place, () => ai.line.mode === mode && ai.line.t >= after); };

const OFF = [620, 60, -420], FLANK = [560, 0, 0], ASTERN = [0, 120, 830], YARD = 3.6; // seconds the camera is in her yard

export const SCENES = {
  hatch: { // from under her fore gantry, down the yard, as they come out of the hatch toward you; then from before them, as they draw up over her
    words: 'THE RIOT LINE: rogue ships behind plates, out of a hatch at the back of her yard', seconds: 7.5, rigid: true, fov: 66,
    set: () => lined(OFF, 'opens', 0.1),
    fly: on(() => put(OFF)),
    eye: () => (t < YARD ? by(48, 84, 122) : by(150 - 9 * t, 400, -50)), at: () => (t < YARD ? by(0, 26 * t - 30, 268) : by(0, 330, 140)),
  },
  wall: { // well clear of her, you in its way
    words: 'They come at you side by side. The plates stop most of a shot from ahead', seconds: 6, rigid: true, seat: true, hud: 'comms',
    set: () => { lined(OFF, 'stands', 0); ai.line.at.add(v(0, 260, 0)); till(OFF, () => ai.line.t > 5); const { at: p, way } = ai.line; base = p.clone().addScaledVector(way, 330); f.position.copy(base); f.velocity.set(0, 0, 0); point(p); sw.advance(1 / 60); },
    fly: on(() => {
      f.position.copy(base); f.velocity.set(0, 0, 0); f.throttle = 0; point(ai.line.at);
      const near = line()[Math.floor(t / 0.8) % Math.max(1, line().length)];
      if (near && t > 0.8 && Math.round(t * 60) % 12 === 0) shootAt(near.flight.position, near.flight.velocity, f.position, 8);
    }),
  },
  breaks: {
    words: 'Three down and the line breaks up. Go round it, over it or through it', seconds: 4, rigid: true, fov: 48,
    set: () => { lined(OFF, 'stands', 0); ai.line.at.add(v(0, 260, 0)); till(OFF, () => ai.line.t > 5); f.position.copy(ai.line.at).addScaledVector(ai.line.way, 420); mate = ai.line.at.clone(); ships = [...ai.line.ships]; },
    fly: () => { // (those let go fly on: not `on`)
      t += 1 / 60;
      f.velocity.set(0, 0, 0);
      const due = [0.6, 1.3, 2].filter((s) => t > s).length, left = ships.filter((s) => s.alive), down = ships.length - left.length;
      if (down < due) { const s = left[Math.floor(left.length / 2)]; sim.projectiles.spawn({ pos: s.flight.position.clone().add(v(0, 34, 0)), vel: s.flight.velocity.clone().add(v(0, -900, 0)), damage: 4000, owner: 'player', by: sim.player.id, life: 1, radius: 1 }); }
      if (t < 2.8) mate.lerp(left.reduce((sum, s) => sum.add(s.flight.position), v(0, 0, 0)).divideScalar(left.length), 0.1);
    },
    eye: () => { const { at: p, way } = ai.line, side = v(-way.z, 0, way.x); return base ??= p.clone().addScaledVector(way, 290).addScaledVector(side, 110).add(v(0, 50, 0)); }, at: () => mate,
  },
  lights: {
    words: 'THE BROADSIDE: her cell windows light from bow to stern', seconds: 5, rigid: true,
    set: () => { meet(FLANK); ai.broadside.wait = 0; till(FLANK, () => ai.broadside.mode === 'lights'); },
    fly: on(() => put(FLANK)),
    eye: () => by(650 - 10 * t, 150, -150 + 10 * t), at: () => by(230, -40, 10),
  },
  gap: {
    words: 'Then fire in that order. The gap between her two decks is the way through', seconds: 4.6, rigid: true, seat: true, hud: 'comms',
    set: () => { meet(FLANK); ai.broadside.wait = 0; till(FLANK, () => ai.broadside.mode === 'lights' && ai.broadside.t > 1.2); },
    fly: on(() => { // across her side, up or down into the gap
      const { deck } = ai.broadside, up = t < 1.2 ? 0 : Math.min(1, (t - 1.2) / 0.9) * (deck === 0 ? 27 : -27);
      f.position.copy(by(560, up, 0)); f.velocity.copy(b.flight.velocity); point(by(230, up * 0.6 - 20, 10));
    }),
  },
  drums: {
    words: 'FIRE DRUMS, from her third stage: rolled off her stern at whoever is behind her', seconds: 6.5, rigid: true,
    set: () => { meet(ASTERN, { stage: 3 }); ai.fuel.wait = 0; till(ASTERN, () => ai.fuel.mode === 'rattles' && ai.fuel.t > 0.7); },
    fly: on(() => put(ASTERN)),
    eye: () => by(400 + 6 * t, 210, 620 + 10 * t), at: () => by(70, 50, 620 + 10 * t),
  },
  early: {
    words: 'They burn seven seconds and go out. Shot early, they go off among her own', seconds: 5.5, rigid: true,
    set: () => { meet(ASTERN, { stage: 3 }); ai.fuel.wait = 0; till(ASTERN, () => ai.fuel.out.length >= 5 && ai.fuel.out[4].t > 0.7); },
    fly: on(() => { put(ASTERN); const d = ai.fuel.out[0]; if (d && t > 1.6 && t < 2.2 && Math.round(t * 60) % 6 === 0) shootAt(d.pos, v(0, 0, 0)); }),
    eye: () => by(420, 260, 900), at: () => by(60, 40, 640),
  },
  mate: {
    words: 'She fires on your squadmates too', seconds: 5, rigid: true, hud: 'comms',
    set: () => {
      const place = [540, 10, 0], you = [100, 700, 1500];
      meet(you, { mix: { kind: 'squadron', role: 'attack', wing: 1, capital: null } });
      mate = sim.wing[0];
      hold = () => { mate.flight.position.copy(by(...place)); mate.flight.velocity.copy(b.flight.velocity); mate.dmg.hull = mate.dmg.hullMax; put(you); };
      ai.broadside.wait = 0;
      for (let k = 0; k < 900 && !(ai.broadside.mode === 'lights' && ai.broadside.t > 0.8); k++) { hold(); sw.advance(1 / 60); }
      if (ai.broadside.who !== mate) throw new Error('not at the wingman');
    },
    fly: on(() => hold()),
    eye: () => mate.flight.position.clone().add(v(5, 3.4, -10).applyQuaternion(b.flight.quaternion)), at: () => by(330, -14, 170),
  },
};
