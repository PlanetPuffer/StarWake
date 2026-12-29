// Flying against the Ghost (src/sim/ghostfight.js) for its tests: a pilot's hands for a fight, and one answer to a chase.
import { Vector3 } from 'three';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { difficulty } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { createEye, landedOn } from './eyekit.js';
import { HANDS, shooter } from './handskit.js';
import { DT, controls, landed } from './simkit.js';

const _to = new Vector3(), _nose = new Vector3();

/** A Ghost come in 420 ahead of you in open space, as sector `sector` has it, and you who cannot be killed. */
export function met({ seed = 1, sector = 8, loadout } = {}) {
  const sim = createSim({ seed, environment: 'belt', bare: {}, ...(loadout && { loadout: mergeLoadout(loadout) }) });
  sim.difficulty = difficulty(sector);
  sim.curve = sector;
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e6;
  return { sim, boss: landed(sim.spawnBoss(new Vector3(0, 0, -420), 'ghost')) };
}

/** Whether it has you: behind you within 450, seen, its nose on you. */
export function hunted(sim, boss) {
  const f = sim.player.flight, d = _to.copy(boss.flight.position).sub(f.position).length();
  return !boss.hidden && d < 450 && forwardOf(f.quaternion, _nose).dot(_to) < 0 && forwardOf(boss.flight.quaternion, _nose).dot(_to) < -0.85 * d;
}

/** Whether `e` is a shot out of the nose guns of `boss`: its tail gun's go the other way. */
export const fromNose = (boss, e) => e.type === 'shot' && e.id === boss.id && e.dir.dot(forwardOf(boss.flight.quaternion, _nose)) > 0;

/** What a gun of `hand`'s ('average' or 'good', see handskit.js) carries: a Seeker is flown with the gun held. */
export function kitOf(gun, hand) {
  const item = (id) => ({ id, level: HANDS[hand].level }), missile = gun === 'seeker';
  return { primary: item(missile ? 'pulse' : gun), secondaries: missile ? [item('seeker')] : [], shield: item('standard'), modules: [] };
}

const BESIDE = 110;
const SHOTS = 440;
/** Into the dark after it, as `eye` (eyekit.js) has it: they turn to where they think it is, and shoot at it until nothing has told them for a while. */
function searches(sim, eye) {
  const f = sim.player.flight, far = eye.pos.distanceTo(f.position);
  const aim = eye.aim(sim, new Vector3()).addScaledVector(eye.vel, far / SHOTS).addScaledVector(f.velocity, -far / SHOTS).sub(f.position).normalize();
  return controls(sim, { aimDir: aim, throttle: 0.6, fire: eye.sure && forwardOf(f.quaternion, _nose).angleTo(aim) < 0.12 });
}

/** `hand` with `gun` flies `seconds` of a fight; `each(sim, boss, lost, events)` after every step, with what you lost in it and what happened. */
export function dogfight({ gun = 'pulse', hand = 'average', seed = 1, sector = 8, seconds = 90, each }) {
  const { sim, boss } = met({ seed, sector, loadout: kitOf(gun, hand) }), flies = shooter(HANDS[hand], seed), eye = createEye(hand), d = sim.player.dmg;
  let hitAt = null;
  for (let t = 0; t < seconds && boss.alive; t += DT) {
    eye.see(sim, boss, DT, hitAt);
    const seen = flies(sim);
    let c = boss.hidden ? searches(sim, eye) : seen;
    const light = eye.light(sim, boss);
    if (light) c = { ...c, aimDir: light.clone().sub(sim.player.flight.position).normalize(), fire: false };
    if (boss.stun > 0 && boss.flight.position.distanceTo(sim.player.flight.position) < BESIDE) c = { ...c, throttle: -1, brake: true }; // stunned, it cannot get out of their way: they stop short of it and shoot
    if (gun === 'seeker') c = { ...c, fire: false };
    const was = d.hull + d.shield;
    sim.step(DT, c);
    const events = sim.drainEvents();
    hitAt = landedOn(boss, events);
    each(sim, boss, Math.max(0, was - d.hull - d.shield), events);
  }
  return { sim, boss };
}

const turned = (f, right, up) => forwardOf(f.quaternion, new Vector3()).addScaledVector(rightOf(f.quaternion, _to), right).addScaledVector(upOf(f.quaternion, _to), up).normalize();
/** The answers to a chase: each the controls at `t` seconds in. */
export const ANSWERS = {
  nothing: () => ({ throttle: 1 }),
  weave: (sim, boss, t) => ({ throttle: 1, aimDir: turned(sim.player.flight, 0.3 * Math.sin(t), 0.2 * Math.cos(1.3 * t)) }),
  'turn to face it': (sim, boss) => ({ throttle: 1, aimDir: facing(sim, boss) }),
  'turn round and round': (sim) => ({ throttle: 1, aimDir: turned(sim.player.flight, 3, 0) }),
  'cut the throttle': () => ({ throttle: -1 }),
  brake: () => ({ throttle: -1, brake: true }),
  boost: () => ({ throttle: 1, boost: true }),
  'boost and turn': (sim) => ({ throttle: 1, boost: true, aimDir: turned(sim.player.flight, 0.6, 0.2) }),
  'cut and turn': (sim, boss) => ({ throttle: -1, aimDir: facing(sim, boss) }),
};
const facing = (sim, boss) => new Vector3().copy(boss.flight.position).sub(sim.player.flight.position).normalize();

/** A chase begun 110 behind you, answered so: how long it `lasts`, what you `lose` in it, and for how long after it is in your `sights`, soft, as you turn to it; `hard`, how it stood as it ended. */
export function chased(answer, seed = 1) {
  const { sim, boss } = met({ seed }), f = sim.player.flight, d = sim.player.dmg, { ai } = boss;
  for (let i = 0; i < 60; i++) sim.step(DT, controls(sim, { throttle: 1 }));
  boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, _nose), -110);
  boss.flight.quaternion.copy(f.quaternion);
  boss.flight.velocity.copy(f.velocity);
  boss.flight.boost = 80;
  Object.assign(ai, { mode: 'chase', t: 0, lay: 0, burst: 0, gun: 0.3 + 0.1 * (seed % 8), veil: 30, soft: 0 });
  Object.assign(ai.tail, { rest: 0, near: false, lost: 0, slow: 0, work: 0 });
  forwardOf(f.quaternion, ai.tail.way);
  const out = { lasts: null, lose: 0, sights: 0, soft: false };
  for (let t = 0; t < 12; t += DT) {
    const was = d.hull + d.shield;
    sim.step(DT, controls(sim, out.lasts === null ? ANSWERS[answer](sim, boss, t) : { throttle: 0.6, aimDir: facing(sim, boss) }));
    if (out.lasts === null) {
      out.lose += Math.max(0, was - d.hull - d.shield);
      if (ai.mode !== 'chase') Object.assign(out, { lasts: t, soft: ai.soft > 0 });
    } else if (t > out.lasts + 4) break;
    else {
      const far = _to.copy(boss.flight.position).sub(f.position).length();
      if (ai.soft > 0 && far < 400 && forwardOf(f.quaternion, _nose).dot(_to) > 0.94 * far) out.sights += DT;
    }
  }
  return out;
}
