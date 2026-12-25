// Flying against the Ghost (src/sim/ghostfight.js) for its tests: a pilot's hands for a fight, and one answer to a chase.
import { Vector3 } from 'three';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { difficulty } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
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

/** What a gun of `hand`'s ('average' or 'good', see handskit.js) carries: a Seeker is flown with the gun held. */
export function kitOf(gun, hand) {
  const item = (id) => ({ id, level: HANDS[hand].level }), missile = gun === 'seeker';
  return { primary: item(missile ? 'pulse' : gun), secondaries: missile ? [item('seeker')] : [], shield: item('standard'), modules: [] };
}

/** What a pilot of each hand can make out of it in the dark: how `late` they take a thing in, how far off they see a wisp and (at what angle off their nose) the stars bend, how sure they read its way and how far wrong (degrees), and how far their aim wanders. */
const EYES = {
  average: { late: 0.4, wisp: 260, bend: [80, 2.5], sure: 0.7, slant: 25, fires: 2.2, wander: 9 },
  good: { late: 0.25, wisp: 380, bend: [120, 4], sure: 0.9, slant: 12, fires: 1.6, wander: 6 },
};
const DEG = Math.PI / 180, VIEW = 45 * DEG, EDGE = 70, SHOTS = 440;

/**
 * Where a pilot of `hand` thinks it is once it has gone dark, by what shows (the spec's §6) and no more: a wisp at each
 * kick, the stars it bends, the edge of it close by. `see(sim, boss)` each step; then their controls, `flies(sim)`: they
 * turn to where they think it is, and shoot at it until nothing has told them for a while.
 */
function eyes(hand) {
  const E = EYES[hand], pos = new Vector3(), vel = new Vector3(), told = [];
  let age = 0, kicking = false;
  return {
    see(sim, { ai, flight, hidden }) {
      const f = sim.player.flight, t = sim.time, ends = kicking && !(ai.kick > 0);
      kicking = ai.kick > 0;
      if (!hidden) {
        pos.copy(flight.position);
        vel.copy(flight.velocity);
        age = told.length = 0;
        return;
      }
      age += DT;
      pos.addScaledVector(vel, DT);
      const far = _to.copy(flight.position).sub(f.position).length(), off = _to.angleTo(forwardOf(f.quaternion, _nose));
      if (ends && off < VIEW && far < E.wisp) told.push({ at: t + E.late, t, pos: flight.position.clone(), vel: flight.velocity.clone() });
      if (told.length > 0 && told[0].at <= t) {
        const wisp = told.shift();
        vel.copy(wisp.vel).multiplyScalar(E.sure).applyAxisAngle(_to.set(Math.sin(7 * wisp.t), Math.cos(5 * wisp.t), Math.sin(3 * wisp.t + 1)).normalize(), E.slant * DEG);
        pos.copy(wisp.pos).addScaledVector(vel, t - wisp.t);
        age = 0;
      }
      if (off < VIEW && far < EDGE) {
        pos.copy(flight.position);
        vel.copy(flight.velocity);
        age = 0;
      } else if (far < E.bend[0] && off < E.bend[1] * DEG) {
        pos.lerp(flight.position, 6 * DT);
        vel.lerp(flight.velocity, 2 * DT);
        age = Math.min(age, 0.3);
      }
    },
    flies(sim) {
      const f = sim.player.flight, t = sim.time, far = pos.distanceTo(f.position), wide = E.wander + 14 * Math.min(3, age);
      const aim = new Vector3(Math.sin(1.9 * t), Math.cos(1.3 * t), Math.sin(1.1 * t + 2)).multiplyScalar(wide).add(pos).addScaledVector(vel, far / SHOTS).addScaledVector(f.velocity, -far / SHOTS).sub(f.position).normalize();
      return controls(sim, { aimDir: aim, throttle: 0.6, fire: age < E.fires && forwardOf(f.quaternion, _nose).angleTo(aim) < 0.12 });
    },
  };
}

/** `hand` with `gun` flies `seconds` of a fight; `each(sim, boss, lost)` after every step, with what you lost in it. */
export function dogfight({ gun = 'pulse', hand = 'average', seed = 1, sector = 8, seconds = 90, each }) {
  const { sim, boss } = met({ seed, sector, loadout: kitOf(gun, hand) }), flies = shooter(HANDS[hand], seed), eye = eyes(hand), d = sim.player.dmg;
  for (let t = 0; t < seconds && boss.alive; t += DT) {
    eye.see(sim, boss);
    const seen = flies(sim);
    let c = boss.hidden ? eye.flies(sim) : seen;
    if (gun === 'seeker') c = { ...c, fire: false };
    const was = d.hull + d.shield;
    sim.step(DT, c);
    each(sim, boss, Math.max(0, was - d.hull - d.shield));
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
