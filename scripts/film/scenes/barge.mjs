// The prison barge (docs/superpowers/specs/2026-12-29-prison-barge-design.md), her first part: the whole of her, her holding beam from ahead,
// beside and behind, leaning to see you and holding fire where her own hull is between, the ways out of it, her scrap guns, and her end.
//
//   npm run film -- barge <out>
import { boss, f, inShip, key, point, sim, steer, sw, v } from '../kit.js';

const SEED = 19; // a belt, its star far off
let b, t, from, swerves, found, gone; // the barge, seconds into the scene, and what a scene keeps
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
  b.ai.grip.wait = wait;
  for (let k = 0; k < 90; k++) sw.advance(1 / 60); // she is under way
  f.position.copy(by(...place));
  f.velocity.copy(b.flight.velocity);
  key('Space', false);
  f.boost = 100;
  point(at());
  t = 0; from = null; swerves = found = false;
}
/** You at `place` beside her, till her line finds you: then where you are, for it to meet, and still there as it lets you go. */
const stay = (place) => {
  found ||= b.ai.grip.mode !== 'rest';
  if (found) f.velocity.set(0, 0, 0);
  else { f.position.copy(by(...place)); f.velocity.copy(b.flight.velocity); }
};
/** Beside your ship and a little behind it, `side` of it: you near on one side of the picture, her emitter far on the other, the whole of her beam between. */
const both = (side, back = 26, up = 8, out = 21) => {
  const e = emitter().flight.position.clone().sub(f.position).normalize(), eye = f.position.clone().addScaledVector(e, -back).addScaledVector(v(-e.z, 0, e.x).normalize(), side * out).add(v(0, up, 0));
  return { eye, at: f.position.clone().sub(eye).normalize().add(emitter().flight.position.clone().sub(eye).normalize()).multiplyScalar(200).add(eye) };
};
/** Her beam at you at `place`, from the moment its line lights, `before` seconds sooner. */
function caught(words, place, seconds, side, more = {}) {
  return {
    words, seconds, rigid: true,
    set() {
      meet(place, { wait: 0.5 });
      for (let k = 0; k < 900 && !(b.ai.grip.mode !== 'rest' && b.ai.grip.t > 0.2); k++) { stay(place); point(at()); if (more.lean && Math.abs(b.ai.lean) > 0.05) break; sw.advance(1 / 60); }
      if (!more.lean && b.ai.grip.mode === 'rest') throw new Error(`no line for one at ${place}`);
      Object.assign(b.ai.grip, { t: Math.min(b.ai.grip.t, 0) });
    },
    fly() { t += 1 / 60; alone(); stay(place); f.throttle = 0; steer(at(), 0.2); more.fly?.(); },
    eye: more.eye ?? (() => both(side).eye), at: more.at ?? (() => both(side).at),
  };
}
/** You where `place` was off her bow, still, as she has turned it in to you and her barrels begin to glow. */
function bowOn(place) {
  meet(place, { scrap: true });
  for (let k = 0; k < 900 && !(b.ai.scrap.tell > 0); k++) { b.ai.turnIn.wait = 0; f.velocity.set(0, 0, 0); point(at()); sw.advance(1 / 60); }
}
const whole = (words, seconds, eye, to = () => at()) => ({ words, seconds, rigid: true, set: () => { meet([0, 300, 2600]); }, fly() { t += 1 / 60; alone(); }, eye, at: to });

export const SCENES = {
  bow: whole('THE PRISON BARGE: a prison ship the rogues took over', 3.5, () => by(520 - 30 * t, 200, -900 + 20 * t)),
  side: whole('Two blocks of cells, a yard between, three drums of rockets', 3, () => by(-820, 260 - 10 * t, 60 - 60 * t)),
  stern: whole('The holding beam stands on a tower, over her own decks', 3, () => by(330 - 30 * t, 380, 820 - 20 * t), () => by(40, 160, 260)),
  ahead: caught('THE HOLDING BEAM: a cold line finds you, stops, then holds you. Off her bow...', [-160, 400, -640], 4.8, 1),
  beside: caught('...off her side...', [700, 120, 40], 4.4, -1),
  behind: caught('...and astern: out of its own mouth, all the way to your ship', [60, 140, 900], 4.4, 1),
  leans: caught('Her own hull in the way? It does not fire. She rolls till it can see you', [-660, 0, 100], 6.5, -1, { lean: true }),
  boost: {
    words: 'HELD: you can still turn and shoot. Boost, and you strain loose', seconds: 6, rigid: true, seat: true, hud: 'comms',
    set: () => { meet([300, 330, -640], { wait: 0.4 }); for (let k = 0; k < 400 && !(b.ai.grip.mode === 'finds' && b.ai.grip.t > 0.9); k++) { stay([300, 330, -640]); point(at()); sw.advance(1 / 60); } },
    fly() { // held, you shoot at her; then you turn away and boost
      t += 1 / 60; alone();
      if (b.ai.grip.held) from ??= t;
      if (from === null) stay([300, 330, -640]);
      const away = from !== null && t > from + 0.9;
      steer(away ? turned(v(260, 130, -160)).add(f.position) : at(), away ? 0.07 : 0.1);
      f.throttle = away ? 1 : 0; sw.input.fire = !away && from !== null; key('Space', away && t < from + 3.2);
    },
  },
  swerve: {
    words: 'Or be off its line in the half second it stands still', seconds: 4, rigid: true,
    set: () => { meet([-60, 240, -620], { wait: 0.4 }); for (let k = 0; k < 900 && b.ai.grip.mode !== 'finds'; k++) { stay([-60, 240, -620]); point(at()); sw.advance(1 / 60); } },
    fly() { // you fly across it, and as the line stops you turn hard up and boost
      t += 1 / 60; alone();
      if (b.ai.grip.mode === 'stands') swerves = true;
      steer(turned(swerves ? v(-60, 300, 0) : v(300, 0, 0)).add(f.position), swerves ? 1 : 0.12); f.throttle = 1; key('Space', swerves && t < 3);
    },
    eye: () => both(-1, 44, 12, 34).eye, at: () => both(-1, 44, 12, 34).at,
  },
  emitter: caught('Or shoot the emitter: a hard hit lets you go, and it can be shot off for good', [330, 230, 420], 4.6, 1, {
    eye: () => by(300, 330, 700),
    at: () => by(56, 230, 380),
    fly() { const e = emitter(), { held } = b.ai.grip; steer(e.flight.position, 0.3); if (held && b.ai.grip.t > 0.6 && e.alive && Math.round(t * 60) % 6 === 0) { const dir = e.flight.position.clone().sub(f.position).normalize(); sim.projectiles.spawn({ pos: f.position.clone().addScaledVector(dir, 12), vel: dir.multiplyScalar(700).add(b.flight.velocity), damage: 60, owner: 'player', life: 1.5, radius: 2 }); } },
  }),
  scrap: {
    words: 'HER SCRAP GUNS: her bow glows for a second, then nine barrels of torn plate', seconds: 4, rigid: true,
    set: () => bowOn([0, 0, -900]),
    fly() { t += 1 / 60; alone(); b.ai.scrap.wait = 1e9; f.velocity.set(0, 0, 0); f.throttle = 0; },
    eye: () => { from ??= by(-60, -50, -980); return from; }, at: () => by(10, -20, -500),
  },
  seat: {
    words: 'She turns her bow to where you are going. Turn away as it glows', seconds: 3.5, rigid: true, seat: true, hud: 'comms',
    set: () => bowOn([20, 10, -760]),
    fly() { t += 1 / 60; alone(); b.ai.scrap.wait = 1e9; const go = t > 0.55; steer(go ? turned(v(300, 150, -260)).add(f.position) : at(), go ? 0.05 : 0.2); f.throttle = go ? 1 : 0; key('Space', go && t < 2.2); },
  },
  end: {
    words: 'Any part, any order: her hull gives out, and she breaks in three', seconds: 7.5, rigid: true,
    set: () => { meet([300, 220, -300], { wait: 0.5 }); for (let k = 0; k < 900 && !b.ai.grip.held; k++) { stay([300, 220, -300]); point(at()); sw.advance(1 / 60); } from = by(620, 330, -760); b.dmg.hull = 1; b.phase = 4; },
    fly() { t += 1 / 60; alone(); if (t > 0.5 && b.alive) { const down = v(0, -1, 0).applyQuaternion(b.flight.quaternion); sim.projectiles.spawn({ pos: v(180, 220, 120).applyQuaternion(b.flight.quaternion).add(at()), vel: down.multiplyScalar(700), damage: 1e4, owner: 'player', life: 1, radius: 2 }); } steer(turned(v(200, 120, -300)).add(f.position), 0.03); f.throttle = b.alive ? 0 : 1; },
    eye: () => from, at: () => (b.alive ? (gone = at().clone()) : gone),
  },
};
