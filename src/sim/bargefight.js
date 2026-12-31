// The prison barge's fight (docs/superpowers/specs/2026-12-29-prison-barge-design.md): how she flies, long legs past you and a turn in
// to bring her scrap guns on; her holding beam, from the thin line that finds you to the ways out of it; and her scrap guns. Her rocket
// drums: bargerockets.js; her broadside: bargebroadside.js; her fire drums: bargefuel.js; her riot line: bargeriot.js; her elites: bargeelites.js; when each wave comes: bargewaves.js; the block that breaks off her: bargebreak.js; the storm it makes: bargestorm.js; whose turn it is: bargeturns.js. What any ship flies and aims by is ai.js's, which hands it in (its HELM): that file imports this one. The world
// calls `stepBarge` once everything has moved, so each line is laid from where its mouth stands as it is drawn. Whether one is clear
// of her own hull: bargebeam.js.
import { Quaternion, Vector3 } from 'three';
import { BANKS, BARRELS, UNIT } from '../gen/warships/bargelayout.js';
import { bears, clearLine, mouthOf } from './bargebeam.js';
import { createBlock, stepBlock } from './bargebreak.js';
import { createBroadside, stepBroadside } from './bargebroadside.js';
import { createFuel, stepFuel } from './bargefuel.js';
import { createElites, stepElites } from './bargeelites.js';
import { createHatch, riding, stepHatch } from './bargehatch.js';
import { callsHatch, createLine, stepRiot } from './bargeriot.js';
import { createStorm, stepStorm, stormAt } from './bargestorm.js';
import { createWaves, stepWaves } from './bargewaves.js';
import { begins, between, calledOff, createTurns, hemmed, mayBegin, over } from './bargeturns.js';
import { stageOf } from './boss.js';
import { beatAfter, holdMark, markFor, pointsAt, restAfter, spend } from './bossquarry.js';
import { createRockets, screwOn, stepRockets } from './bargerockets.js';
import { createCourse } from './course.js';
import { STEER_GAIN, forwardOf, rightOf } from './flight.js';
import { barrel, pivotPoint, turnPivot } from './pivots.js';
import { clearOfPieces, wayClear } from './wreckcourse.js';

const DEG = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Her holding beam. A line finds its mark (`tell` seconds, the emitter coming round after them `lag` seconds late); for the last `stands`
 * of them it is laid where they will be if they fly on as they do, and moves no more; then it fires: whoever its line, `wide` to each side, meets
 * first is held `hold` seconds. One every `every` by stage, at a mark from `near` to `reach` off its mouth. It lets go once they have boosted `strain`
 * seconds, once `breaks` of the emitter's whole hull has been shot off since its line lit, or once anything is between. With no clear line for
 * `gives` seconds, or `comes` while she leans to bring it round, it is called off for `later` seconds. `pad`: how clear of her own hull it passes; `off`: how far the emitter may lag one it holds.
 */
export const HOLD_BEAM = Object.freeze({ first: 6, every: Object.freeze([14, 12, 11, 10]), near: 130, reach: 1250, tell: 2, stands: 0.55, lag: 0.25, wide: 15, hold: 2.2, strain: 0.9, breaks: 0.2, gives: 2.5, comes: 9, later: 4, pad: 11, off: 12 * DEG, fades: 0.35 });
/**
 * Her scrap guns: `tell` seconds of heat in their barrels, then `each` torn plates out of every bank that stands, spread `across` and `over`
 * (radians, to each side), each a different way and `speed`, till they have flown `reach`. One takes `damage` before the sector's scale off whom it hits, `wide` its half-size.
 * Her barrels are fast in her bow, so she fires only when what leaves them will meet its mark: within `far`, and where they will be as the plates come to them no more
 * than `aim` (across, over) off her bow as it will be by then, `every` so often by stage; not at one she holds nearer than `spares`.
 */
export const SCRAP = Object.freeze({ first: 9, every: Object.freeze([8, 7, 6.5, 6]), tell: 1, each: 27, across: 14 * DEG, over: 8 * DEG, speed: Object.freeze([330, 560]), reach: 1300, far: 900, aim: Object.freeze([4 * DEG, 5 * DEG]), damage: 18, wide: Object.freeze([8, 16]), spares: 380 });
/**
 * She turns in, her bow round to you, this often once her scrap guns are `soon` ready, for as long as that takes, `round` at the most, and `long` more, or till she has fired
 * `blasts`: at one between `near` and `far` of her and no more than `steep` (a slope) over or under her, for she climbs no steeper. She comes round whichever way
 * meets you sooner, against you if you circle her faster than she turns; `keeps`: the other way must be this much sooner for her to change.
 * She begins none, and leaves one, with no room for it: `clear` round the whole of her, whichever way she lies, so that nothing she comes round over is in it (after `again` seconds she looks once more);
 * `spare` more to begin one. Asked of a body's harm and the arena's edge from `on` farther along her way, where she will be before she has turned off it again; and
 * of the great pieces of the rogues' space, by her course's berth of them; and of you, if you go slower than `parked`: faster, you pass her bow by yourself. One under way is not left for that till you have for `stands`, longer than she holds anybody: it is enough so long that you are outside her.
 */
export const TURNS_IN = Object.freeze({ first: 6, every: 20, soon: 5, round: 20, long: 7, again: 6, blasts: 1, steep: 0.4, near: 54.3 * UNIT, far: 1250, keeps: 0.7, clear: 110, spare: 80, on: 100, parked: 35, stands: 3.5 });
/** To bring her emitter round to one her own hull is between, she leans as far as clears it: the nearest of these to how she lies, and `past` it, looked for `every` seconds, at so many radians a second. */
export const LEANS = Object.freeze({ tries: Object.freeze([0, 6, 12, 18, 24, 30, 36, 42].flatMap((d) => (d ? [d * DEG, -d * DEG] : [0]))), past: 2 * DEG, every: 0.5, rate: 9 * DEG, room: 21.4 * UNIT });

export const createBarge = () => ({
  course: createCourse(),
  read: new Map(), // how you and each wingman turn, by id: as ai.js readTurn keeps it
  turnIn: { wait: TURNS_IN.first, left: 0, blasts: 0, side: 0, stood: 0 }, // `side`: the way she comes round, +1 her right; `stood`: how long you have gone slower than she takes for parked
  swing: new Vector3(), was: new Vector3(), // how her bow turns (radians a second about it), and where it pointed a step ago
  lean: 0, wants: 0, comes: false, look: 0, // how far over she lies (+ her right side up), how far she would, whether that brings her emitter to bear, seconds till she looks again
  // Her holding beam: `mode` rest, finds, stands, holds; `t` seconds into it; `from` its mouth and `to` where its line ends, every step it shows; `fade` 1 to 0 after it.
  grip: { mode: 'rest', wait: HOLD_BEAM.first, t: 0, who: null, held: null, from: new Vector3(), to: new Vector3(), aim: new Vector3(), trail: [], blocked: 0, strain: 0, hull: 0, fade: 0 },
  // …her scrap guns: `tell` seconds left of their heat, and what is in the air, each blast `{ t, who, serial, pieces: [{ at, vel, r, salt, gone }] }`.
  scrap: { wait: SCRAP.first, tell: 0, who: null, blasts: [], serial: 0 },
  rockets: createRockets(), // …her rocket drums (bargerockets.js)
  broadside: createBroadside(), fuel: createFuel(), // …her broadside and her fire drums
  waves: createWaves(), hatch: createHatch(), line: createLine(), elites: createElites(), // …what comes out of her hatch, and when
  block: createBlock(), storm: createStorm(), // …the block that breaks off her, and what swirls round her then
  turns: createTurns(), // whose turn it is of those, her beam and her corkscrew
  told: new Set(), // what of it you have met before (stormfortfight.js firstTime)
  did: [], // what she did since the world last asked: { what, pos, who }
});

/** The middle of her scrap guns' mouths, in her own frame. */
const BATTERY = new Vector3(0, -4.6, -51).multiplyScalar(UNIT), NONE = Object.freeze(new Vector3());
const _to = new Vector3(), _nose = new Vector3(), _a = new Vector3(), _b = new Vector3(), _right = new Vector3(), _q = new Quaternion(), _r = new Quaternion();
const AFT = new Vector3(0, 0, 1);
const partOf = (ship, role) => ship.parts.find((p) => p.role === role);
export const emitterOf = (ship) => partOf(ship, 'catchbeam');
const banksOf = (ship) => (ship.ai.banks ??= ship.parts.filter((p) => p.role === 'scrapbank')); // (one shot off stays in it, dead)
const works = (part) => part.alive && !(part.stun > 0);
const told = (ai, what, pos, who, more) => ai.did.push({ what, pos: pos.clone(), who, ...more });
const lit = (beam) => beam.mode === 'finds' || beam.mode === 'stands' || beam.mode === 'holds';

/** How far she must lie over (+ her right side up) for her emitter to see `at` past her own hull: what is nearest to how she lies now; or null with nothing that does. */
function leanFor(ship, at) {
  const part = emitterOf(ship), f = ship.flight, inHer = _b.copy(at).sub(f.position).applyQuaternion(_q.copy(f.quaternion).invert());
  let best = null, least = Infinity;
  for (const lean of LEANS.tries) { // where they would stand to her, she so far over
    const to = lean + Math.sign(lean) * LEANS.past, off = Math.abs(to - ship.ai.lean);
    if (off >= least || !bears(ship, part, _a.copy(inHer).applyQuaternion(_r.setFromAxisAngle(AFT, ship.ai.lean - lean)).applyQuaternion(f.quaternion).add(f.position), HOLD_BEAM.pad)) continue;
    [best, least] = [to, off];
  }
  return best;
}

/** Whether she has room to lie over here: among great pieces the ways she flies are clear for her level, and over she is wider and stands higher and lower. */
function roomToLean({ flight: { position, quaternion } }, sim, { among }) {
  return !sim.greatPieces?.length || wayClear(sim, among, position, _b.copy(position).add(forwardOf(quaternion, _a)), LEANS.room);
}

/** Her controls this step: her legs past you, and every so often a turn in, bow on, for her scrap guns; leaning so that her emitter sees over her side. */
export function barge(ship, sim, dt, { ROLE_STATS, curveAhead, flyCourse, readTurn, target, throttleFor, uprightHelm, visible }) {
  const { ai } = ship, { flight, turnsIn } = ROLE_STATS.barge, you = target(sim);
  for (const who of [sim.player, ...sim.wing]) {
    if (!who.alive) continue;
    if (!ai.read.has(who.id)) ai.read.set(who.id, { seen: null, turn: new Vector3() });
    readTurn(ai.read.get(who.id), who === sim.player ? you : who.flight, dt);
  }
  ai.seen = visible(sim, ship);
  Object.assign(ai.course, { flies: null, steady: ai.line.mode !== 'rest' }); // (flyCourse says how she flies; she makes no haste with her riot line out by her)
  const { turnIn } = ai, off = _to.copy(you.position).sub(ship.flight.position).length(), able = banksOf(ship).some(works) && sim.player.alive;
  turnIn.stood = you.velocity.length() < TURNS_IN.parked ? turnIn.stood + dt : 0;
  if (turnIn.left > 0) {
    if (!(ai.scrap.tell > 0)) { // never away while they glow
      turnIn.left -= dt;
      if (off < TURNS_IN.near || turnIn.blasts >= TURNS_IN.blasts) turnIn.left = 0;
      else if (!roomIn(ship, sim, you, 0, ROLE_STATS.barge)) Object.assign(turnIn, { left: 0, wait: TURNS_IN.again });
    }
    if (!able || turnIn.left <= 0) {
      turnIn.left = 0;
      ai.course.spec = null; // her old leg was laid from where she no longer is
    }
  } else if ((turnIn.wait -= dt) <= 0 && able && ai.scrap.wait < TURNS_IN.soon && off > TURNS_IN.near * 1.1 && off < TURNS_IN.far
    && Math.abs(you.position.y - ship.flight.position.y) < TURNS_IN.steep * off && roomIn(ship, sim, you, TURNS_IN.spare, ROLE_STATS.barge)) {
    const takes = roundTo(ship, you, offBow(ship, _to), flight.yawRate);
    Object.assign(turnIn, { left: Math.min(TURNS_IN.round, takes(1), takes(-1)) + TURNS_IN.long, wait: TURNS_IN.every, blasts: 0, side: 0 });
  }
  const c = turnIn.left > 0
    ? { ...uprightHelm(ship, sim, bowTo(ship, you, ai.read.get(sim.player.id)?.turn, flight.yawRate, curveAhead), flight, turnsIn.heel), throttle: throttleFor(ship.flight, flight, turnsIn.speed), boost: false, fire: false }
    : flyCourse(ship, sim, dt);
  return lie(ship, sim, dt, c, flight, ROLE_STATS.barge.course);
}

/** Whether she has room to come round, `spare` more than she needs: see TURNS_IN. */
function roomIn(ship, sim, you, spare, { course: { among } }) {
  const { position, quaternion } = ship.flight, needs = ship.radius + TURNS_IN.clear + spare, off = you.position.distanceTo(position), { stood } = ship.ai.turnIn;
  if (stood > 0 && off < (spare > 0 || stood > TURNS_IN.stands ? needs : ship.radius)) return false;
  const on = forwardOf(quaternion, _nose).multiplyScalar(TURNS_IN.on).add(position);
  return sim.plan.arena - on.length() >= needs && sim.bodies.every((b) => on.distanceTo(b.pos) - b.harm >= needs)
    && (!sim.greatPieces?.length || clearOfPieces(sim, among, ship.radius + among.comes + spare, on.x, on.y, on.z));
}

const _soon = new Vector3(), _way2 = new Vector3(), UP = new Vector3(0, 1, 0), FLIES = (SCRAP.speed[0] + SCRAP.speed[1]) / 2;
/** Where `f`, turning under `turn`, will be from the middle of her scrap guns, if they fire in `t` seconds and the plates then fly to it: into `out`, in the world. */
export function meets(ship, f, turn, t, curveAhead, out) {
  const { position, quaternion, velocity } = ship.flight, { swing } = ship.ai, rate = swing.length(), from = _from.copy(BATTERY).applyQuaternion(quaternion);
  if (rate > 1e-6) from.applyAxisAngle(_way2.copy(swing).divideScalar(rate), rate * t); // her bow swings them round with it
  from.add(position).addScaledVector(velocity, t);
  out.copy(f.position);
  for (let k = 0; k < 3; k++) curveAhead(f.position, f.velocity, turn ?? NONE, t + from.distanceTo(out) / FLIES, out); // the plates take as long as it is to where they meet
  return out.sub(from);
}
/** …and whether that is within `aim` of her bow as it will be then, she turning on as she does. */
function bowOn(ship, f, turn, curveAhead) {
  const { swing } = ship.ai, rate = swing.length(), off = meets(ship, f, turn, SCRAP.tell, curveAhead, _soon);
  if (rate > 1e-6) off.applyAxisAngle(_way2.copy(swing).divideScalar(rate), -rate * SCRAP.tell);
  off.applyQuaternion(_q.copy(ship.flight.quaternion).invert());
  return off.length() <= SCRAP.far && off.z < 0 && Math.abs(Math.atan2(off.x, -off.z)) <= SCRAP.aim[0] && Math.abs(Math.atan2(off.y, Math.hypot(off.x, off.z))) <= SCRAP.aim[1];
}
/** How far round the upright `to` lies off her bow: + to her right. */
const offBow = (ship, to) => { const nose = forwardOf(ship.flight.quaternion, _nose); return Math.atan2(to.z * nose.x - to.x * nose.z, to.x * nose.x + to.z * nose.z); };
/** What tells how long she would take to bring her bow, `off` it now, round to `f` by one `side` (+1 her right), turning at `most`: by how fast they go round her themselves. */
function roundTo(ship, f, off, most) {
  _way2.copy(f.position).sub(ship.flight.position);
  const goes = _a.copy(f.velocity).sub(ship.flight.velocity), round = (_way2.x * goes.z - _way2.z * goes.x) / Math.max(1, _way2.x * _way2.x + _way2.z * _way2.z); // how fast they go round her, the same way
  return (side) => { const left = side * off >= 0 ? side * off : 2 * Math.PI + side * off, gains = most - side * round; return gains > 0.01 ? left / gains : Infinity; };
}
/** The way she steers to bring her scrap guns to bear on `f`: at where the plates will meet it, or first round by the side that meets it sooner. */
function bowTo(ship, f, turn, most, curveAhead) {
  const { turnIn, scrap } = ship.ai, nose = forwardOf(ship.flight.quaternion, _nose), t = scrap.tell || SCRAP.tell, to = meets(ship, f, turn, t, curveAhead, _soon).normalize();
  const off = offBow(ship, to);
  const takes = roundTo(ship, f, off, most);
  if (turnIn.side === 0 || takes(-turnIn.side) < takes(turnIn.side) * TURNS_IN.keeps) turnIn.side = takes(1) <= takes(-1) ? 1 : -1;
  // On them in just the time she has, so that they stay before her guns; the long way round, hard over to that side.
  const { y } = to, over = turnIn.side * off >= 0 || Math.abs(off) < SCRAP.across ? clamp(off / Math.max(t, 0.2) / most, -1, 1) / STEER_GAIN : turnIn.side * Math.PI / 2, flat = Math.sqrt(1 - y * y);
  to.copy(nose).setY(0).normalize();
  return to.multiplyScalar(Math.cos(over) * flat).addScaledVector(_a.copy(nose).setY(0).normalize().cross(UP), Math.sin(over) * flat).setY(y);
}

/** Her helm's controls `c` with her roll her own: over by what lets her emitter see its mark, level again without one, steady while her broadside is on. */
function lie(ship, sim, dt, c, flight, course) {
  const { ai } = ship, { grip: beam } = ai, who = beam.held ?? beam.who, q = ship.flight.quaternion;
  const lean = Math.asin(clamp(rightOf(q, _right).y, -1, 1));
  ai.lean = lean;
  ai.look -= dt;
  if (ai.look <= 0) {
    ai.look = LEANS.every;
    const found = who?.alive && works(emitterOf(ship)) && roomToLean(ship, sim, course) ? leanFor(ship, who.flight.position) : null;
    ai.wants = found ?? 0;
    ai.comes = found !== null;
  }
  if (ai.broadside.mode !== 'rest') ai.wants = lean; // she holds steady for her broadside
  const left = ai.wants - lean, rate = Math.sign(left) * Math.min(LEANS.rate, Math.abs(left) * 2);
  return { ...c, roll: clamp(-rate / flight.rollRate, -1, 1) };
}

// ---------- once everything has moved ----------

/** Swivel `part` turned toward `at`, or home (`null`: her bow, level), for `dt`: how far off it its barrel is left. */
const _want = new Vector3(), _from = new Vector3();
function lay(ship, part, at, dt) {
  if (at) _want.copy(at).sub(pivotPoint(part, 0, _from)).normalize();
  else forwardOf(ship.flight.quaternion, _want);
  return turnPivot(part, 0, _want, dt);
}

/** Where `who` was `lag` seconds ago: the emitter's eye is that slow. */
function behind(trail, who, time, lag, out) {
  trail.push({ t: time, at: who.flight.position.clone() });
  while (trail.length > 2 && trail[1].t <= time - lag) trail.shift();
  return out.copy(trail[0].at);
}

function rest(beam, wait) {
  Object.assign(beam, { mode: 'rest', wait, t: 0, who: null, held: null, blocked: 0, strain: 0 });
  beam.trail.length = 0;
}

const _way = new Vector3(), _end = new Vector3();
/** What lets go with the beam's light dying down along its line; cut or swung off it, it is out at once. */
const FADES = new Set(['time', 'strain', 'hurt', 'miss', 'slipped']);
const inReach = (f, mouth) => { const d = f.position.distanceTo(mouth); return d >= HOLD_BEAM.near && d <= HOLD_BEAM.reach; };
/** Her beam's line goes out, `why`; whoever it held is free. */
function letGo(ship, sim, why, wait = restAfter(ship, 'hold', HOLD_BEAM.every[stageOf(ship) - 1], sim.time, HOLD_BEAM.tell)) {
  const { ai } = ship, { grip: beam } = ai;
  if (beam.held || why === 'miss') beam.fade = FADES.has(why) ? 1 : 0;
  if (beam.held) told(ai, 'free', beam.held.flight.position, beam.held, { why });
  else if (beam.mode !== 'rest') {
    told(ai, 'lost', beam.from, beam.who, { why });
    if (why !== 'miss') calledOff(ai.turns);
  }
  if (beam.mode !== 'rest' && why !== 'blocked') spend(ship, 'hold');
  rest(beam, wait);
}
/** Her holding beam a step on. */
function stepBeam(ship, sim, dt, io) {
  const { ai } = ship, { grip: beam } = ai, part = emitterOf(ship), H = HOLD_BEAM;
  beam.fade = Math.max(0, beam.fade - dt / H.fades);
  if (!works(part)) {
    if (beam.mode !== 'rest') letGo(ship, sim, part.alive ? 'hurt' : 'emitter');
    beam.fade = 0;
    return;
  }
  const mouth = mouthOf(part, beam.from);
  if (beam.mode === 'rest') {
    beam.wait -= dt;
    if (beam.fade > 0) { // it stays on its line while the light dies, or that is out
      const off = lay(ship, part, beam.to, dt);
      if (off > H.off || !clearLine(ship, mouthOf(part, mouth), beam.to, H.pad) || io.stop(mouth, beam.to, _end)) beam.fade = 0;
      return;
    }
    beam.who = beam.wait <= H.tell ? markFor(ship, sim, 'hold', { seen: ai.seen, may: (f) => inReach(f, mouth) }) : null; // it turns to whom it is for before its line lights
    const left = lay(ship, part, beam.who?.flight.position ?? null, dt);
    if (beam.wait > 0) return;
    beam.wait = 0;
    if (!beam.who || !io.may(beam.who) || screwOn(ship, beam.who.flight) || hemmed(ai, beam.who.flight) || stormAt(ship, beam.who.flight.position).inside || !mayBegin(ai.turns, 'hold', beam.who, sim.time)) return; // never held in the way of her corkscrew, her riot line or a fire, nor where her storm passes
    const clear = left < 0.5 && clearLine(ship, mouthOf(part, mouth), beam.who.flight.position, H.pad) && !io.stop(mouth, beam.who.flight.position, _end);
    if (!clear) { // her hull is in the way, or something else: she comes round, or it waits and another attack has its turn
      if ((beam.blocked += dt) >= (ai.comes ? H.comes : H.gives)) {
        Object.assign(beam, { blocked: 0, wait: H.later });
        ai.scrap.wait = Math.min(ai.scrap.wait, 1);
      }
      return;
    }
    Object.assign(beam, { mode: 'finds', t: 0, blocked: 0, hull: part.dmg.hull });
    beam.trail.length = 0;
    holdMark(ship, 'hold', sim.time);
    begins(ai.turns, 'hold', beam.who);
    told(ai, 'finds', mouth, beam.who);
  }
  beam.t += dt;
  const { who } = beam, target = beam.held ?? who;
  if (beam.hull - part.dmg.hull >= H.breaks * part.dmg.hullMax) { letGo(ship, sim, 'hurt'); return; }
  if (!target.alive || !io.may(target)) { letGo(ship, sim, target.alive ? 'slipped' : 'gone'); return; }
  if (beam.mode === 'finds') {
    if (beam.t >= H.tell - H.stands) { // it is laid where they are going, and stands
      beam.mode = 'stands';
      io.ahead(target.flight.position, target.flight.velocity, ai.read.get(target.id)?.turn ?? NONE, H.stands, beam.aim);
      told(ai, 'stands', mouth, who);
    } else behind(beam.trail, target, sim.time, H.lag, beam.aim);
  }
  if (beam.held) beam.aim.copy(beam.held.flight.position);
  const left = lay(ship, part, beam.aim, dt);
  mouthOf(part, mouth);
  barrel(part, 0, _way);
  if (beam.held) {
    beam.to.copy(beam.held.flight.position);
    if (left > H.off) { letGo(ship, sim, 'swung'); return; }
    if (!clearLine(ship, mouth, beam.to, H.pad)) { letGo(ship, sim, 'hull'); return; }
    if (io.stop(mouth, beam.to, _end)) { letGo(ship, sim, 'between'); return; }
    if (!inReach(beam.held.flight, mouth)) { letGo(ship, sim, 'far'); return; }
    if (beam.held.flight.boosting) beam.strain += dt;
    if (beam.strain >= H.strain) { letGo(ship, sim, 'strain'); return; }
    if (beam.t >= H.hold) { letGo(ship, sim, 'time'); return; }
    beam.held.flight.velocity.set(0, 0, 0); // it stays where it is: it can turn, and shoot
    return;
  }
  // Its line: out of the mouth, the way the emitter points, to the first thing it meets; past its mark only once it stands.
  const long = beam.mode === 'stands' ? H.reach : Math.min(H.reach, mouth.distanceTo(beam.aim));
  beam.to.copy(mouth).addScaledVector(_way, long);
  if (!clearLine(ship, mouth, beam.to, H.pad)) { letGo(ship, sim, 'blocked', H.later / 2); return; }
  const stop = io.stop(mouth, beam.to, _end);
  if (stop) beam.to.copy(_end);
  if (beam.mode !== 'stands' || beam.t < H.tell) return;
  let caught = null, first = Infinity;
  io.each((s) => {
    const along = _a.copy(s.flight.position).sub(mouth).dot(_way);
    if (along < H.near / 2 || along > mouth.distanceTo(beam.to) + io.radius(s) || along >= first) return;
    if (_a.addScaledVector(_way, -along).length() <= H.wide + io.radius(s) && io.holds(s)) [caught, first] = [s, along];
  });
  if (!caught) {
    letGo(ship, sim, 'miss');
    return;
  }
  Object.assign(beam, { mode: 'holds', held: caught, t: 0, strain: 0, hull: part.dmg.hull });
  beam.to.copy(caught.flight.position);
  told(ai, 'held', beam.to, caught);
}

/** A scatter in [0, 1), the same for the same blast and piece. */
const hash = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
/** Piece `i` of `blast` out of barrel `b`: its way in her own frame, into `out`; never so far out that it meets her prows, and over the barrels' heights they cross, so that there is no hole in the middle. */
export function scrapWay(blast, b, i, out) {
  const [x, y] = BARRELS[b], u = clamp((hash(i, blast * 3 + b) * 2 - 1) * 0.75 - x / 60, -0.65, 0.65), v = (hash(i, blast * 5 + b + 9) * 2 - 1) * 0.85 - (y + 4.6) / 30;
  return out.set(Math.tan(SCRAP.across) * u, Math.tan(SCRAP.over) * v, -1).normalize();
}
/** Where barrel `b`'s mouth is in her own frame, in the world's units. */
export const barrelMouth = (b, out) => out.fromArray(BARRELS[b]).multiplyScalar(UNIT).add({ x: 0, y: 0, z: -6 });

/** How whoever flies `f` turns, as she reads it. */
const turnOf = (sim, ai, f) => ai.read.get((sim.player.flight === f ? sim.player : sim.wing.find((w) => w.flight === f))?.id)?.turn;
const SETTLES = 0.25; // seconds her swing is read over
const _hit = new Vector3(), _p0 = new Vector3(), _mouth = new Vector3();
/** Whom her plates may meet this step. */
const _struck = [], struck = (s) => { _struck.push(s); };
/** Her scrap guns a step on, and what they have in the air. */
function stepScrap(ship, sim, dt, io) {
  const { ai } = ship, { scrap } = ai, { position, quaternion } = ship.flight, nose = forwardOf(quaternion, _nose), banks = banksOf(ship);
  const mouth = _mouth.copy(BATTERY).applyQuaternion(quaternion).add(position);
  if (dt > 0 && ai.was.lengthSq() > 0) ai.swing.lerp(_way.crossVectors(ai.was, nose).divideScalar(dt), 1 - Math.exp(-dt / SETTLES)); // read steadily: where her guns will be depends on it, and how she steers on that
  ai.was.copy(nose);
  if (!banks.some(works)) Object.assign(scrap, { tell: 0, who: null });
  else if (scrap.tell > 0) {
    if ((scrap.tell -= dt) <= 0) {
      const pieces = [], serial = ++scrap.serial;
      ship.parts.forEach((p) => {
        if (p.role !== 'scrapbank' || !works(p)) return;
        for (let i = 0; i < SCRAP.each; i++) {
          const { barrels } = BANKS[banks.indexOf(p)], b = barrels[i % barrels.length], vel = scrapWay(serial, b, i, new Vector3()), [slow, fast] = SCRAP.speed;
          vel.applyQuaternion(quaternion).multiplyScalar(slow + (fast - slow) * hash(i + 40, serial + b));
          pieces.push({ at: barrelMouth(b, new Vector3()).applyQuaternion(quaternion).add(position), vel, r: SCRAP.wide[0] + (SCRAP.wide[1] - SCRAP.wide[0]) * hash(i, b + 17) ** 2, salt: i + b * SCRAP.each, gone: false });
        }
      });
      scrap.blasts.push({ t: 0, who: scrap.who, pieces, serial });
      told(ai, 'scrap', mouth, scrap.who);
      Object.assign(scrap, { tell: 0, who: null });
      ai.turnIn.blasts++;
    }
  } else {
    scrap.wait = Math.max(0, scrap.wait - dt);
    if (scrap.wait <= 0) {
      const may = (f) => bowOn(ship, f, turnOf(sim, ai, f), io.ahead);
      const who = markFor(ship, sim, 'scrap', { seen: ai.seen, may });
      if (who && !(ai.turns.on === 'broadside' && ai.broadside.who === who) && !(ai.grip.held === who && who.flight.position.distanceTo(mouth) < SCRAP.spares)) {
        Object.assign(scrap, { tell: SCRAP.tell, who, wait: beatAfter(ship, 'scrap', SCRAP.every[stageOf(ship) - 1], sim.time, SCRAP.tell) });
        pointsAt(sim, ship, 'plates', who, sim.time + SCRAP.tell + who.flight.position.distanceTo(mouth) / FLIES);
        spend(ship, 'scrap');
        between(ai.turns, 'scrap', who);
        told(ai, 'winds', mouth, who);
      }
    }
  }
  _struck.length = 0;
  if (scrap.blasts.length > 0) io.each(struck);
  for (let i = scrap.blasts.length - 1; i >= 0; i--) {
    const b = scrap.blasts[i];
    b.t += dt;
    let flying = 0;
    for (const p of b.pieces) {
      if (p.gone) continue;
      _p0.copy(p.at);
      p.at.addScaledVector(p.vel, dt);
      if (p.vel.length() * b.t > SCRAP.reach || io.stop(_p0, p.at, _hit)) { p.gone = true; continue; }
      for (const s of _struck) {
        const l = _a.copy(p.at).sub(_p0).length(), along = clamp(_b.copy(s.flight.position).sub(_p0).dot(_a.divideScalar(l || 1)), 0, l);
        if (_b.addScaledVector(_a, -along).length() > p.r + io.radius(s)) continue;
        p.gone = true;
        io.damage(s, SCRAP.damage, p.at.clone(), _a.copy(p.vel).normalize().negate().clone(), ship);
        break;
      }
      if (!p.gone) flying++;
    }
    if (flying === 0) scrap.blasts.splice(i, 1);
  }
}

/** What the steps of her other files are handed besides `io`: a swivel turned, whether her beam has whoever flies `f`, what she did said, how somebody turns as she reads it. */
const TOOLS = Object.freeze({ lay, told, heldBy: ({ grip }, f) => lit(grip) && (grip.held ?? grip.who).flight === f, turnOf: ({ read }, who) => read.get(who.id)?.turn ?? NONE });

/** Whether what has the turn (bargeturns.js) is still under way: her line only till it stands. */
const UNDER_WAY = {
  hold: ({ grip }) => grip.mode !== 'rest', corkscrew: ({ rockets }) => rockets.screw.mode !== 'rest' || rockets.winding === true, broadside: ({ broadside }) => broadside.mode !== 'rest',
  fuel: ({ fuel }) => fuel.mode !== 'rest', line: ({ line }) => line.mode === 'opens' || line.mode === 'comes',
};

/**
 * What she does with her guns a step on, in the world, once all have moved. `io`: `each(fn)`, you and every wingman she may hit; `radius(ship)`;
 * `holds(ship)`, whether one can be held now; `ahead(pos, vel, turn, t, out)`, where one will be (ai.js curveAhead); `stop(from, to, out)`, whether rock, wreck or ground is there first, and where;
 * `may(ship)`, whether one can be seen and held at all; `damage`; `send` and `gone`, a rocket of hers (bargerockets.js); what her broadside, her fire drums and her riot line need besides, in their files; `emit(what, pos, who, more)`.
 */
export function stepBarge(ship, sim, dt, io) {
  stepBlock(ship, sim, dt, io, TOOLS);
  stepStorm(ship, sim, dt, io, TOOLS);
  stepBeam(ship, sim, dt, io);
  stepScrap(ship, sim, dt, io);
  const { ai } = ship;
  stepRockets(ship, sim, dt, io, TOOLS);
  stepBroadside(ship, sim, dt, io, TOOLS);
  stepFuel(ship, sim, dt, io, TOOLS);
  stepWaves(ship, sim, dt, io, TOOLS);
  stepRiot(ship, sim, dt, io, TOOLS);
  stepElites(ship, sim, dt, io, TOOLS);
  stepHatch(ai.hatch, callsHatch(ai.line) || callsHatch(ai.elites) || riding(ai.line) || riding(ai.elites), dt);
  if (ai.turns.on && !UNDER_WAY[ai.turns.on](ai)) over(ai.turns, sim.time);
  for (const { what, pos, who, ...more } of ship.ai.did) io.emit(what, pos, who, more);
  ship.ai.did.length = 0;
}

/** Whether `barge`'s beam has a line lit at, or holds, ship `s`: { left: seconds till it fires, held }; null for neither. */
export function beamOn(barge, s) {
  const beam = barge?.role === 'barge' ? barge.ai.grip : null;
  if (!beam || !lit(beam) || (beam.held ?? beam.who) !== s) return null;
  return { held: beam.mode === 'holds', left: beam.mode === 'holds' ? 0 : HOLD_BEAM.tell - beam.t };
}
