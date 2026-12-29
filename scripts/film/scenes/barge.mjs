// The prison barge (docs/superpowers/specs/2026-12-29-prison-barge-design.md), her first part: the whole of her, her holding beam from ahead,
// beside, below and behind, leaning to see you and holding fire where her own hull is between, the ways out of it, and her scrap guns.
//
//   npm run film -- barge <out>
import { boss, f, inShip, key, nose, point, sim, steer, sw, v } from '../kit.js';

const SEED = 19; // a belt, its star far off
let b, t, from;
const at = () => b.flight.position;
/** Her heading, level: how a place beside her is told. */
const turned = (p) => { const n = v(0, 0, -1).applyQuaternion(b.flight.quaternion); return p.applyAxisAngle(v(0, 1, 0), Math.atan2(-n.x, -n.z)); };
const by = (x, y, z) => turned(v(x, y, z)).add(at());
const emitter = () => b.parts.find((p) => p.role === 'catchbeam');
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false; };

/** She is in, in open space, and you are at `place` of her, by her heading, looking at her; `scrap`: her scrap guns may fire. */
function meet(place, { scrap = false, wait = 1e9 } = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('barge', { n: 6, ahead: 900, sectorSeed: SEED });
  b = sim.boss;
  sim.waveIndex = sim.waveTotal;
  for (const rock of sim.asteroids) rock.pos.y -= 6000; // nothing between you and her
  for (const e of [b, ...b.parts]) e.arrival = 0;
  alone();
  b.ai.turnIn.wait = 1e9;
  b.ai.scrap.wait = scrap ? 0.4 : 1e9;
  b.ai.beam.wait = wait;
  for (let k = 0; k < 90; k++) sw.advance(1 / 60); // she is under way
  f.position.copy(by(...place));
  f.velocity.copy(b.flight.velocity);
  key('Space', false);
  f.boost = 100;
  point(at());
  t = 0; from = null;
}
/** You as the scene has you: beside her still at `place`, or (none) flying as you do; looking at `to`. */
const stay = (place) => { if (place && !b.ai.beam.held) { f.position.copy(by(...place)); f.velocity.copy(b.flight.velocity); } };
/** Her beam at you at `place`, from the moment its line lights, `before` seconds sooner. */
function caught(words, place, seconds, eye, more = {}) {
  return {
    words, seconds, rigid: true,
    set() {
      meet(place, { wait: 0.5 });
      for (let k = 0; k < 900 && b.ai.beam.mode === 'rest'; k++) { stay(place); point(at()); if (more.lean && Math.abs(b.ai.lean) > 0.05) break; sw.advance(1 / 60); }
      Object.assign(b.ai.beam, { t: Math.min(b.ai.beam.t, 0) });
    },
    fly() { t += 1 / 60; alone(); stay(place); f.throttle = 0; steer(at(), 0.2); more.fly?.(); },
    eye: () => eye(), at: more.at ?? (() => at().clone().lerp(f.position, 0.35)),
  };
}
const whole = (words, seconds, eye, to = () => at()) => ({ words, seconds, rigid: true, set: () => { meet([0, 300, 2600]); }, fly() { t += 1 / 60; alone(); }, eye, at: to });
const behindYou = (back, up, side = 0) => () => { const way = at().clone().sub(f.position).setY(0).normalize(); return f.position.clone().addScaledVector(way, -back).add(v(0, up, 0)).addScaledVector(v(-way.z, 0, way.x), side); };

export const SCENES = {
  bow: whole('THE PRISON BARGE: a prison ship the rogues took over', 4.5, () => by(520 - 30 * t, 200, -900 + 20 * t)),
  side: whole('Two blocks of cells, a yard between, three drums of rockets', 3.5, () => by(-820, 260 - 10 * t, 60 - 60 * t)),
  stern: whole('The holding beam stands on a tower, over her own decks', 3.5, () => by(330 - 30 * t, 380, 820 - 20 * t), () => by(40, 160, 260)),
  ahead: caught('THE HOLDING BEAM: a cold line finds you, stops, then holds you. From ahead...', [120, 150, -620], 5.2, behindYou(150, 60, 60)),
  beside: caught('...from beside...', [640, 120, 40], 4.4, behindYou(170, 70, -80)),
  behind: caught('...and from behind, always out of its own mouth', [60, 140, 900], 4.4, behindYou(150, 60, 70)),
  leans: caught('Her own hull in the way? It does not fire. She rolls till it can see you', [-620, 0, 100], 7.5, () => by(-560, 330, 1000), { lean: true, at: () => by(-190, 40, 120) }),
  below: caught('Under her it cannot see you: it holds its fire', [0, -420, 0], 4, () => by(520, -330, 760), { at: () => by(0, -100, 60) }),
  boost: {
    words: 'HELD: you can still turn and shoot. Boost, and you strain loose', seconds: 6.5, rigid: true, seat: true, hud: 'comms',
    set: () => { meet([260, 160, -560], { wait: 0.4 }); for (let k = 0; k < 400 && !(b.ai.beam.mode === 'finds' && b.ai.beam.t > 1.1); k++) { stay([260, 160, -560]); point(at()); sw.advance(1 / 60); } },
    fly() { t += 1 / 60; alone(); const { held } = b.ai.beam; if (!held && t < 1.2) stay([260, 160, -560]); steer(at(), 0.08); f.throttle = held || t > 1.5 ? 0.7 : 0; sw.input.fire = t > 1.2; key('Space', t > 2.2 && t < 3.6); from ??= 1; },
  },
  swerve: {
    words: 'Or be off its line in the half second it stands still', seconds: 4.4, rigid: true,
    set: () => { meet([200, 150, -600], { wait: 0.4 }); for (let k = 0; k < 400 && b.ai.beam.mode !== 'finds'; k++) { stay([200, 150, -600]); point(at()); sw.advance(1 / 60); } },
    fly() { t += 1 / 60; alone(); const go = t > 1.1; if (go) { steer(turned(v(300, 90, 0)).add(f.position), 0.12); f.throttle = 1; } else { stay([200, 150, -600]); steer(turned(v(200, 0, 0)).add(f.position), 0.12); } key('Space', go && t < 2.8); },
    eye: () => { from ??= by(330, 260, -800); return from; }, at: () => at().clone().lerp(f.position, 0.6),
  },
  emitter: caught('Or shoot the emitter: a hard hit lets you go, and it can be shot off for good', [330, 230, 420], 5, () => by(300, 330, 700), {
    at: () => by(56, 230, 380),
    fly() { const e = emitter(), { held } = b.ai.beam; steer(e.flight.position, 0.3); if (held && b.ai.beam.t > 0.6 && e.alive && Math.round(t * 60) % 6 === 0) { const dir = e.flight.position.clone().sub(f.position).normalize(); sim.projectiles.spawn({ pos: f.position.clone().addScaledVector(dir, 12), vel: dir.multiplyScalar(700).add(b.flight.velocity), damage: 26, owner: 'player' }); } },
  }),
  scrap: {
    words: 'HER SCRAP GUNS: her bow glows, then nine barrels of torn plate. Get off her nose', seconds: 5, rigid: true, set: () => { meet([60, 60, -760], { scrap: true }); b.ai.turnIn.wait = 0; },
    fly() { t += 1 / 60; alone(); if (t < 2) stay([60, 60, -760]); else { steer(turned(v(300, 120, 0)).add(f.position), 0.1); f.throttle = 1; key('Space', true); } if (t < 0.4) steer(at(), 0.3); },
    eye: () => { from ??= by(150, 120, -900); return from; }, at: () => at().clone().lerp(f.position, 0.4),
  },
};
