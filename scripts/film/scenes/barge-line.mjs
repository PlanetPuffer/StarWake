// The prison barge's third part (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): her riot line coming out of the hatch at the back of her yard,
// standing before you behind its plates and breaking up; her broadside from outside, and from the seat through the gap between two decks;
// her fire drums rolled off her stern, one of them shot early; and a squadmate aimed at. Her other parts: barge.mjs, barge-rockets.mjs.
//
//   npm run film -- barge-line <out>
import { boss, f, inShip, key, point, sim, steer, sw, v } from '../kit.js';

const SEED = 19, FAR = 1e9; // a belt, its star far off
let b, ai, t, base, mate; // the barge, what she is doing, seconds into the scene, and what a scene keeps
const at = () => b.flight.position;
/** World coordinates of `x, y, z` in her own frame: right, up, astern. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(b.flight.quaternion).add(at());
const line = () => ai.line.ships.filter((s) => s.alive);
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b && !e.riot) e.alive = false; };
const shootAt = (p, vel, from = f.position) => { const way = p.clone().addScaledVector(vel, p.distanceTo(from) / 1000).sub(from).normalize(); sim.projectiles.spawn({ pos: from.clone().addScaledVector(way, 14), vel: way.multiplyScalar(1000), damage: 60, owner: 'player', by: sim.player.id, life: 2, radius: 1 }); };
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
  for (const k of [ai.turnIn, ai.scrap, ai.grip, ai.rockets, ai.broadside, ai.fuel, ai.line]) k.wait = FAR;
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
const lined = (place, mode, after = 0) => { meet(place); ai.line.wait = 0; till(place, () => ai.line.mode === mode && ai.line.t >= after); };

const OFF = [620, 60, -420], FLANK = [560, 0, 0], ASTERN = [0, 120, 830];

export const SCENES = {
  hatch: {
    words: 'THE RIOT LINE: rogue ships with plates before them, out of a hatch at the back of her yard', seconds: 7, rigid: true,
    set: () => lined(OFF, 'opens', 0.9),
    fly: on(() => put(OFF)),
    eye: () => by(60 + 4 * t, 120 + 14 * t, 70 - 10 * t), at: () => by(0, 10 + 12 * t, 230),
  },
  wall: {
    words: 'They come at you side by side. The plates stop most of a shot from ahead', seconds: 6.5, rigid: true, seat: true, hud: 'comms',
    set: () => { lined(OFF, 'stands', 0.2); const { at: p, way } = ai.line; f.position.copy(p).addScaledVector(way, 210); for (let k = 0; k < 2; k++) { f.velocity.set(0, 0, 0); steer(p, 1); sw.advance(1 / 60); } },
    fly: on(() => {
      const near = line()[Math.floor(line().length / 2)];
      f.velocity.set(0, 0, 0); f.throttle = 0;
      if (near) { steer(near.flight.position, 0.2); if (t > 1 && Math.round(t * 60) % 14 === 0) shootAt(near.flight.position, near.flight.velocity); }
    }),
  },
  breaks: {
    words: 'Three down and the line breaks up. Go round it, over it or through it', seconds: 6.5, rigid: true,
    set: () => lined(OFF, 'stands', 1.2),
    fly: on(() => {
      f.velocity.set(0, 0, 0);
      const { ships } = ai.line, due = [0.8, 1.7, 2.6].filter((s) => t > s).length, down = ships.filter((s) => !s.alive).length;
      if (down < due) { const s = line()[Math.floor(line().length / 2)]; sim.projectiles.spawn({ pos: s.flight.position.clone().add(v(0, 34, 0)), vel: s.flight.velocity.clone().add(v(0, -900, 0)), damage: 4000, owner: 'player', by: sim.player.id, life: 1, radius: 1 }); }
    }),
    eye: () => { const { at: p, way } = ai.line, side = v(-way.z, 0, way.x); return base ??= p.clone().addScaledVector(way, 170).addScaledVector(side, 70).add(v(0, 30, 0)); }, at: () => ai.line.at,
  },
  lights: {
    words: 'THE BROADSIDE: her cell windows light from bow to stern', seconds: 6, rigid: true,
    set: () => { meet(FLANK); ai.broadside.wait = 0; till(FLANK, () => ai.broadside.mode === 'lights' && ai.broadside.t > 0.2); },
    fly: on(() => put(FLANK)),
    eye: () => by(620 - 12 * t, 130, -440 + 20 * t), at: () => by(230, -40, 40),
  },
  gap: {
    words: 'Then fire in that order. The gap between her two decks is the way through', seconds: 6, rigid: true, seat: true, hud: 'comms',
    set: () => { meet(FLANK); ai.broadside.wait = 0; till(FLANK, () => ai.broadside.mode === 'lights' && ai.broadside.t > 1.2); },
    fly: on(() => { // across her side, up or down into the gap
      const { deck } = ai.broadside, up = t < 1.2 ? 0 : Math.min(1, (t - 1.2) / 0.9) * (deck === 0 ? 27 : -27);
      f.position.copy(by(560, up, 0)); f.velocity.copy(b.flight.velocity); point(by(230, up * 0.6 - 20, 10));
    }),
  },
  drums: {
    words: 'FIRE DRUMS, from her third stage: rolled off her stern at whoever is behind her', seconds: 7, rigid: true,
    set: () => { meet(ASTERN, { stage: 3 }); ai.fuel.wait = 0; till(ASTERN, () => ai.fuel.mode === 'rattles' && ai.fuel.t > 0.4); },
    fly: on(() => put(ASTERN)),
    eye: () => by(330 + 8 * t, 230, 560 + 10 * t), at: () => by(90, 60, 600),
  },
  early: {
    words: 'They burn seven seconds and go out. Shot early, they go off among her own', seconds: 6, rigid: true,
    set: () => { meet(ASTERN, { stage: 3 }); ai.fuel.wait = 0; till(ASTERN, () => ai.fuel.out.length >= 5 && ai.fuel.out[4].t > 0.7); },
    fly: on(() => { put(ASTERN); const d = ai.fuel.out[0]; if (d && t > 1.6 && t < 2.2 && Math.round(t * 60) % 6 === 0) shootAt(d.pos, v(0, 0, 0)); }),
    eye: () => by(420, 260, 900), at: () => by(60, 40, 640),
  },
  mate: {
    words: 'She fires on your squadmates too', seconds: 6, rigid: true, hud: 'comms',
    set: () => {
      const place = [430, 10, 0], you = [100, 700, 1500];
      meet(you, { mix: { kind: 'squadron', role: 'attack', wing: 1, capital: null } });
      mate = sim.wing[0];
      const hold = () => { mate.flight.position.copy(by(...place)); mate.flight.velocity.copy(b.flight.velocity); mate.dmg.hull = mate.dmg.hullMax; put(you); };
      ai.broadside.wait = 0;
      for (let k = 0; k < 900 && !(ai.broadside.mode === 'lights' && ai.broadside.t > 0.8); k++) { hold(); sw.advance(1 / 60); }
      if (ai.broadside.who !== mate) throw new Error('not at the wingman');
      base = hold;
    },
    fly: on(() => base()),
    eye: () => mate.flight.position.clone().add(v(26, 9, 14).applyQuaternion(b.flight.quaternion)), at: () => by(230, -10, -20),
  },
};
