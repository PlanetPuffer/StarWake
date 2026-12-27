// How long a raider takes to kill, measured in the sim: for a change to a ship's size, boxes or flight, which the
// difficulty harness (tests/curvekit.js) cannot see, its ships being hull and shield over damage alone. The raider
// flies as itself in an empty arena, alone, as tough as sector SECTOR makes it; you are invincible, with the stock ship
// and one gun:
//   steady   held still, from 240 off, your nose wandering about the lead: a pilot who keeps his distance. Every
//            WANDER_TIME it makes for a new point, 1.5, 3 or 6 degrees RMS off (three figures; easing between points
//            keeps the nose itself within about 0.8 of that). The aim assist takes your bolts onto the lead inside 2.5;
//   chase    flown by the ship's own flight, 3 degrees of the same wander on the stick, keeping about 150 off it.
// Each is seconds from the first shot to the kill: the mean over LOOKS looks, `+n` when n of them outlived CAP seconds
// (counted at CAP; the scatter gun reads so against a Reaver from `steady`: it keeps 260 off, where too few pellets land
// to get through its shield's regrowth). With `plates`, a Reaver first strips that many wrecks beside it, you out of its reach; its plates are
// hit as they come. Run it on this branch and, to compare, on another checkout's src (e.g. main's, extracted with
// `git archive origin/main src package.json | tar -x -C <dir>`, with a node_modules link beside it):
//
//   node tests/tools/killtime.mjs <role>[:plates],... [<path to a src folder>]      e.g. reaver,reaver:2,gunboat
//   node tests/tools/killtime.mjs --hits [<path to a src folder>]
//
// With --hits, what each gun lands on a dart held still 100, 200 and 400 off, you held still, your nose wandering as
// `steady`'s: the share of its shots that hit, and the damage a second that lands (a warming gun's warm-up in it), over
// HIT_TIME seconds a look. `--guns a,b` names the guns of GUNS to measure.
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i < 0 ? false : (args.splice(i, 1), true); };
const hits = flag('--hits');
const only = args.indexOf('--guns') < 0 ? null : args.splice(args.indexOf('--guns'), 2)[1].split(',');
const [roles, srcPath] = hits ? [null, args[0]] : [args[0], args[1]];
const root = resolve(srcPath ?? fileURLToPath(new URL('../../src', import.meta.url)));
const load = (file) => import(pathToFileURL(`${root}/${file}`).href);
const { createSim } = await load('sim/world.js');
const { mergeLoadout } = await load('sim/loadout.js');
const { difficulty } = await load('sim/run.js');
const { forwardOf } = await load('sim/flight.js');
const { createRng } = await load('core/rng.js');

const DT = 1 / 60, LOOKS = 48, SECTOR = 8, CAP = 60, FROM = 240, AWAY = 900;
const CHASE = 150, CHASE_WANDER = 3, FIRE_CONE = 6, OVERSTEER = 3;
const WANDER = [1.5, 3, 6], WANDER_TIME = 0.4; // the nose's wander, and how long it holds a way
const GUNS = { 'pulse L3': { id: 'pulse', level: 3 }, 'pulse L5': { id: 'pulse', level: 5 }, 'scatter L5': { id: 'scatter', level: 5 }, 'rail L5': { id: 'rail', level: 5 }, 'beam L3': { id: 'beamcarbine', level: 3 }, 'beam L5': { id: 'beamcarbine', level: 5 } };
const RANGES = [100, 200, 400], HIT_TIME = 6;
const NOSE = new Vector3(0, 0, -1), UP = new Vector3(0, 1, 0), DEG = Math.PI / 180;

/** An empty belt with you at its middle and `role` FROM ahead, bearing `plates` plates. */
function stage(role, plates, look, primary) {
  const sim = createSim({ seed: 5, environment: 'belt', loadout: mergeLoadout({ primary }), raiders: 'rogue' });
  sim.invincible = true;
  sim.difficulty = { ...sim.difficulty, hull: difficulty(SECTOR).hull };
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  sim.bodies.length = 0;
  const f = sim.player.flight, hold = (at) => { f.position.copy(at); f.velocity.set(0, 0, 0); f.quaternion.identity(); };
  hold(new Vector3());
  const e = sim.spawnEnemy(role, new Vector3(0, 0, -FROM), undefined, look);
  const standing = () => (e.parts ?? []).filter((p) => p.alive).length;
  for (let n = 1; n <= plates; n++) {
    sim.addWreck(e.flight.position.clone().add(new Vector3(0, 0, -30)), 6, 'compact');
    for (let t = 0; t < 19 && standing() < n; t += DT) {
      hold(new Vector3(0, 0, AWAY));
      sim.step(DT, press(NOSE, 0, false));
      sim.drainEvents();
    }
    for (const w of sim.wreckHulks) w.life = 0; // its husk is gone at the next step: nothing left to hide behind
    if (standing() !== n) throw new Error(`${role} ${look}: ${standing()} plates, not ${n}`);
  }
  hold(e.flight.position.clone().add(new Vector3(0, 0, FROM)));
  return { sim, e };
}

/** Fly `controls(i)` at `e` until it dies or CAP; `{ time, dead }`, from the first shot. */
function fight({ sim, e }, controls) {
  let first = null;
  for (let i = 0; i < Math.round((CAP + 20) / DT); i++) {
    const c = controls(i);
    if (first === null && c.fire) first = sim.time;
    sim.step(DT, c);
    sim.drainEvents();
    if (!e.alive) return { time: sim.time - first, dead: true };
    if (first !== null && sim.time - first >= CAP) break;
  }
  return { time: CAP, dead: false };
}

/** Whether your guns lead ship `e` or a part riding it (a plate). */
const onIt = (p, e) => p.hasLead && (p.target === e || p.target.mount?.host === e);

/** A nose that wanders `wander` degrees RMS about the lead on `e` from where you are, a new way every WANDER_TIME, eased between: each step's aim. */
function wandering({ sim, e }, wander, rng) {
  const aim = new Vector3(), side = new Vector3(), up = new Vector3(), p = sim.player;
  const draw = () => { const a = rng.range(0, 2 * Math.PI), r = wander * DEG * Math.sqrt(-Math.log(1 - rng.next())); return [r * Math.cos(a), r * Math.sin(a)]; };
  let from = draw(), to = draw(), t = 0;
  return () => {
    if ((t += DT) >= WANDER_TIME) [from, to, t] = [to, draw(), 0];
    const k = t / WANDER_TIME, x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k;
    aim.copy(onIt(p, e) ? p.lead : e.flight.position).sub(p.flight.position).normalize();
    side.crossVectors(aim, UP).normalize();
    up.crossVectors(side, aim);
    return aim.addScaledVector(side, Math.tan(x)).addScaledVector(up, Math.tan(y)).normalize();
  };
}

/** Held still where it stands. */
function steady(s, wander, rng) {
  const f = s.sim.player.flight, at = f.position.clone(), nose = wandering(s, wander, rng);
  return () => {
    f.position.copy(at);
    f.velocity.set(0, 0, 0);
    const aim = nose();
    f.quaternion.setFromUnitVectors(NOSE, aim);
    return press(aim, 0, true);
  };
}

/**
 * Flying after it, firing inside FIRE_CONE of its lead, its throttle keeping CHASE off it. The stick is pushed
 * OVERSTEER times as far past the lead as the nose lags it, as a pilot does in a turn: aimed at the lead alone, the
 * nose trails a circling ship by a steady few degrees and the fight hangs on that.
 */
function chase(s, wander, rng) {
  const p = s.sim.player, f = p.flight, nose = wandering(s, wander, rng), lag = new Vector3(), fwd = new Vector3();
  return () => {
    const range = f.position.distanceTo(s.e.flight.position);
    const aim = nose();
    aim.addScaledVector(lag.copy(aim).sub(forwardOf(f.quaternion, fwd)), OVERSTEER).normalize();
    return press(aim, range > CHASE ? 1 : -1, onIt(p, s.e) && p.leadAngle < FIRE_CONE * DEG);
  };
}

const press = (aim, throttle, fire) => ({ aimDir: aim.clone(), aimUp: UP.clone(), throttle, boost: false, fire, secondary: false, select: null });

/** The mean seconds over LOOKS looks, and how many outlived CAP. */
function measure(role, plates, primary, pilot) {
  let sum = 0, late = 0;
  for (let look = 0; look < LOOKS; look++) {
    const s = stage(role, plates, look, primary), { time, dead } = fight(s, pilot(s, createRng(look).fork('killtime')));
    sum += time;
    if (!dead) late++;
  }
  return `${(sum / LOOKS).toFixed(1)}${late ? `+${late}` : ''}`;
}

const gunsAsked = Object.entries(GUNS).filter(([name]) => !only || only.includes(name));

/** The share of its shots `primary` lands on a dart held `range` off, `wander` degrees loose, and the damage a second. */
function landing(primary, range, wander) {
  let shots = 0, struck = 0, damage = 0;
  for (let look = 0; look < LOOKS; look++) {
    const s = stage('dart', 0, look, primary), { sim, e } = s, f = sim.player.flight;
    e.stun = 1e6;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    e.dmg.shield = e.dmg.shieldMax = 0;
    const at = e.flight.position.clone(), from = at.clone().add(new Vector3(0, 0, range));
    f.position.copy(from);
    const press = steady(s, wander, createRng(look).fork('killtime'));
    for (let i = 0; i < Math.round(HIT_TIME / DT); i++) {
      e.flight.position.copy(at);
      e.flight.velocity.set(0, 0, 0);
      sim.step(DT, press(i));
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'shot' && ev.owner === 'player') shots++;
        if (ev.type === 'hit' && ev.targetId === e.id) struck++;
      }
    }
    damage += 1e6 - e.dmg.hull;
  }
  return `${Math.round((100 * struck) / shots)}% ${(damage / LOOKS / HIT_TIME).toFixed(0)}/s`;
}

if (hits) {
  console.log(`hits and damage a second landed on a still dart, nose wandering, mean of ${LOOKS} looks of ${HIT_TIME} s (${root})`);
  console.log(`${'gun'.padEnd(12)}${'wander'.padEnd(8)}${RANGES.map((r) => `${r} off`.padStart(14)).join('')}`);
  for (const [name, primary] of gunsAsked) for (const w of WANDER) console.log(`${name.padEnd(12)}${`${w}°`.padEnd(8)}${RANGES.map((r) => landing(primary, r, w).padStart(14)).join('')}`);
} else {
  console.log(`seconds to kill, at sector ${SECTOR}'s toughness, mean of ${LOOKS} looks (${root})`);
  console.log(`${'role'.padEnd(12)}${'gun'.padEnd(12)}${WANDER.map((w) => `steady ${w}°`.padStart(12)).join('')}${'chase'.padStart(12)}`);
  for (const spec of (roles ?? 'reaver').split(',')) {
    const [role, plates = '0'] = spec.split(':');
    for (const [name, primary] of gunsAsked) {
      const cells = [...WANDER.map((w) => (s, rng) => steady(s, w, rng)), (s, rng) => chase(s, CHASE_WANDER, rng)].map((pilot) => measure(role, Number(plates), primary, pilot));
      console.log(`${spec.padEnd(12)}${name.padEnd(12)}${cells.map((c) => c.padStart(12)).join('')}`);
    }
  }
}
