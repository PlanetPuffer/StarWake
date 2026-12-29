// The prison barge's fight (docs/superpowers/specs/2026-12-29-prison-barge-design.md): how she flies, long legs past you and a turn in
// to bring her scrap guns on; her holding beam, from the thin line that finds you to the ways out of it; her scrap guns; and whom her
// rocket drums follow. What any ship flies and aims by is ai.js's, which hands it in (its HELM): that file imports this one. The world
// calls `stepBarge` once everything has moved, so each line is laid from where its mouth stands as it is drawn. Whether one is clear
// of her own hull: bargebeam.js.
import { Quaternion, Vector3 } from 'three';
import { BANKS, BARRELS, UNIT } from '../gen/warships/bargelayout.js';
import { bears, clearLine, mouthOf } from './bargebeam.js';
import { stageOf } from './boss.js';
import { beatAfter, markFor, pickGunMark, spend } from './bossquarry.js';
import { createCourse } from './course.js';
import { forwardOf, rightOf } from './flight.js';
import { barrel, pivotPoint, turnPivot } from './pivots.js';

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
 * She fires at a mark within `far`, no more than `aim` off her bow, `every` so often by stage; not at one she holds nearer than `spares`.
 */
export const SCRAP = Object.freeze({ first: 9, every: Object.freeze([8, 7, 6.5, 6]), tell: 1, each: 27, across: 14 * DEG, over: 8 * DEG, speed: Object.freeze([330, 560]), reach: 1300, far: 900, aim: 22 * DEG, damage: 18, wide: Object.freeze([8, 16]), spares: 380 });
/**
 * She turns in, bow to you, this often, for so long at the most or till she has fired `blasts`: at one between `near` and `far` of her. She
 * creeps at `turns` till her bow is on them, by `on`, then closes at `speed`.
 */
export const TURNS_IN = Object.freeze({ first: 6, every: 22, long: 24, blasts: 2, near: 430, far: 1000, turns: 8, speed: 26, on: 40 * DEG });
/** To bring her emitter round to one her own hull is between, she leans as far as clears it: the nearest of these to how she lies, and `past` it, looked for `every` seconds, at so many radians a second. */
export const LEANS = Object.freeze({ tries: Object.freeze([0, 6, 12, 18, 24, 30, 36, 42].flatMap((d) => (d ? [d * DEG, -d * DEG] : [0]))), past: 2 * DEG, every: 0.5, rate: 9 * DEG });
/** Her drums' mark is one within this of her. */
const DRUM_REACH = 1100;

export const createBarge = () => ({
  course: createCourse(),
  read: new Map(), // how you and each wingman turn, by id: as ai.js readTurn keeps it
  turnIn: { wait: TURNS_IN.first, left: 0, blasts: 0 },
  lean: 0, wants: 0, comes: false, look: 0, // how far over she lies (+ her right side up), how far she would, whether that brings her emitter to bear, seconds till she looks again
  // Her holding beam: `mode` rest, finds, stands, holds; `t` seconds into it; `from` its mouth and `to` where its line ends, every step it shows; `fade` 1 to 0 after it.
  grip: { mode: 'rest', wait: HOLD_BEAM.first, t: 0, who: null, held: null, from: new Vector3(), to: new Vector3(), aim: new Vector3(), trail: [], blocked: 0, strain: 0, hull: 0, fade: 0 },
  // …her scrap guns: `tell` seconds left of their heat, and what is in the air, each blast `{ t, who, serial, pieces: [{ at, vel, r, salt, gone }] }`.
  scrap: { wait: SCRAP.first, tell: 0, who: null, blasts: [], serial: 0 },
  told: new Set(), // what of it you have met before (stormfortfight.js firstTime)
  did: [], // what she did since the world last asked: { what, pos, who }
});

const _to = new Vector3(), _nose = new Vector3(), _a = new Vector3(), _b = new Vector3(), _right = new Vector3(), _q = new Quaternion(), _r = new Quaternion();
const AFT = new Vector3(0, 0, 1);
const partOf = (ship, role) => ship.parts.find((p) => p.role === role);
export const emitterOf = (ship) => partOf(ship, 'catchbeam');
const banksOf = (ship) => ship.parts.filter((p) => p.role === 'scrapbank');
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

/** Her controls this step: her legs past you, and every so often a turn in, bow on, for her scrap guns; leaning so that her emitter sees over her side. */
export function barge(ship, sim, dt, { ROLE_STATS, flyCourse, readTurn, target, throttleFor, uprightHelm, visible }) {
  const { ai } = ship, { flight } = ROLE_STATS.barge, you = target(sim);
  for (const who of [sim.player, ...sim.wing]) {
    if (!who.alive) continue;
    if (!ai.read.has(who.id)) ai.read.set(who.id, { seen: null, turn: new Vector3() });
    readTurn(ai.read.get(who.id), who === sim.player ? you : who.flight, dt);
  }
  ai.seen = visible(sim, ship);
  const { turnIn } = ai, off = _to.copy(you.position).sub(ship.flight.position).length(), able = banksOf(ship).some(works) && sim.player.alive;
  if (turnIn.left > 0) {
    turnIn.left -= dt;
    if (!able || off < TURNS_IN.near || turnIn.blasts >= TURNS_IN.blasts || turnIn.left <= 0) Object.assign(turnIn, { left: 0, wait: TURNS_IN.every });
  } else if ((turnIn.wait -= dt) <= 0 && able && off > TURNS_IN.near * 1.25 && off < TURNS_IN.far) Object.assign(turnIn, { left: TURNS_IN.long, blasts: 0 });
  const c = turnIn.left > 0
    ? { ...uprightHelm(ship, sim, _to.divideScalar(off || 1), flight, 0), throttle: throttleFor(ship.flight, flight, forwardOf(ship.flight.quaternion, _nose).angleTo(_to) < TURNS_IN.on ? TURNS_IN.speed : TURNS_IN.turns), boost: false, fire: false }
    : flyCourse(ship, sim, dt);
  return lie(ship, sim, dt, c, flight);
}

/** Her helm's controls `c` with her roll her own: over by what lets her emitter see its mark, level again without one. */
function lie(ship, sim, dt, c, flight) {
  const { ai } = ship, { grip: beam } = ai, who = beam.held ?? beam.who, q = ship.flight.quaternion;
  const lean = Math.asin(clamp(rightOf(q, _right).y, -1, 1));
  ai.lean = lean;
  ai.look -= dt;
  if (ai.look <= 0) {
    ai.look = LEANS.every;
    const found = who?.alive && works(emitterOf(ship)) ? leanFor(ship, who.flight.position) : null;
    ai.wants = found ?? 0;
    ai.comes = found !== null;
  }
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
/** Her holding beam a step on. */
function stepBeam(ship, sim, dt, io) {
  const { ai } = ship, { grip: beam } = ai, part = emitterOf(ship), H = HOLD_BEAM;
  beam.fade = Math.max(0, beam.fade - dt / H.fades);
  /** Its line goes out, `why`; whoever it held is free. */
  const letGo = (why, wait = H.every[stageOf(ship) - 1]) => {
    if (beam.held) told(ai, 'free', beam.held.flight.position, beam.held, { why });
    else if (beam.mode !== 'rest') told(ai, 'lost', beam.from, beam.who, { why });
    if (beam.held) beam.fade = 1;
    if (beam.mode !== 'rest' && why !== 'blocked') spend(ship, 'hold');
    rest(beam, wait);
  };
  if (!works(part)) {
    if (beam.mode !== 'rest') letGo('emitter');
    return;
  }
  const mouth = mouthOf(part, beam.from), may = (f) => { const d = f.position.distanceTo(mouth); return d >= H.near && d <= H.reach; };
  if (beam.mode === 'rest') {
    beam.wait -= dt;
    beam.who = beam.wait <= H.tell ? markFor(ship, sim, 'hold', { seen: ai.seen, may }) : null; // it turns to whom it is for before its line lights
    const left = lay(ship, part, beam.who?.flight.position ?? null, dt);
    if (beam.wait > 0) return;
    beam.wait = 0;
    if (!beam.who) return;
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
    told(ai, 'finds', mouth, beam.who);
  }
  beam.t += dt;
  const { who } = beam, target = beam.held ?? who;
  if (beam.hull - part.dmg.hull >= H.breaks * part.dmg.hullMax) { letGo('hurt'); return; }
  if (!target.alive || !io.may(target)) { letGo('gone'); return; }
  if (beam.mode === 'finds') {
    if (beam.t >= H.tell - H.stands) { // it is laid where they are going, and stands
      beam.mode = 'stands';
      io.ahead(target, ai.read.get(target.id)?.turn, H.stands, beam.aim);
      told(ai, 'stands', mouth, who);
    } else behind(beam.trail, target, sim.time, H.lag, beam.aim);
  }
  if (beam.held) beam.aim.copy(beam.held.flight.position);
  const left = lay(ship, part, beam.aim, dt);
  mouthOf(part, mouth);
  barrel(part, 0, _way);
  if (beam.held) {
    beam.to.copy(beam.held.flight.position);
    if (left > H.off) { letGo('swung'); return; }
    if (!clearLine(ship, mouth, beam.to, H.pad)) { letGo('hull'); return; }
    if (io.stop(mouth, beam.to, _end)) { letGo('between'); return; }
    if (!may(beam.held.flight)) { letGo('far'); return; }
    if (beam.held.flight.boosting) beam.strain += dt;
    if (beam.strain >= H.strain) { letGo('strain'); return; }
    if (beam.t >= H.hold) { letGo('time'); return; }
    beam.held.flight.velocity.set(0, 0, 0); // it stays where it is: it can turn, and shoot
    return;
  }
  // Its line: out of the mouth, the way the emitter points, to the first thing it meets; past its mark only once it stands.
  const long = beam.mode === 'stands' ? H.reach : Math.min(H.reach, mouth.distanceTo(beam.aim));
  beam.to.copy(mouth).addScaledVector(_way, long);
  if (!clearLine(ship, mouth, beam.to, H.pad)) { letGo('blocked', H.later / 2); return; }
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
    beam.fade = 1;
    letGo('miss');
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

const _hit = new Vector3(), _p0 = new Vector3();
/** Her scrap guns a step on, and what they have in the air. */
function stepScrap(ship, sim, dt, io) {
  const { ai } = ship, { scrap } = ai, { position, quaternion } = ship.flight, nose = forwardOf(quaternion, _nose), banks = banksOf(ship);
  const mouth = _from.set(0, -4 * UNIT, -52 * UNIT).applyQuaternion(quaternion).add(position);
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
      const may = (f) => { const d = _a.copy(f.position).sub(mouth).length(); return d <= SCRAP.far && _a.dot(nose) >= d * Math.cos(SCRAP.aim); };
      const who = markFor(ship, sim, 'scrap', { seen: ai.seen, may });
      if (who && !(ai.grip.held === who && who.flight.position.distanceTo(mouth) < SCRAP.spares)) {
        Object.assign(scrap, { tell: SCRAP.tell, who, wait: beatAfter(ship, 'scrap', SCRAP.every[stageOf(ship) - 1], sim.time, SCRAP.tell) });
        spend(ship, 'scrap');
        told(ai, 'winds', mouth, who);
      }
    }
  }
  for (let i = scrap.blasts.length - 1; i >= 0; i--) {
    const b = scrap.blasts[i];
    b.t += dt;
    let flying = 0;
    for (const p of b.pieces) {
      if (p.gone) continue;
      _p0.copy(p.at);
      p.at.addScaledVector(p.vel, dt);
      if (p.vel.length() * b.t > SCRAP.reach || io.stop(_p0, p.at, _hit)) { p.gone = true; continue; }
      io.each((s) => {
        if (p.gone) return;
        const l = _a.copy(p.at).sub(_p0).length(), along = clamp(_b.copy(s.flight.position).sub(_p0).dot(_a.divideScalar(l || 1)), 0, l);
        if (_b.addScaledVector(_a, -along).length() > p.r + io.radius(s)) return;
        p.gone = true;
        io.damage(s, SCRAP.damage, p.at.clone(), _a.copy(p.vel).normalize().negate().clone(), ship);
      });
      if (!p.gone) flying++;
    }
    if (flying === 0) scrap.blasts.splice(i, 1);
  }
}

/** Her drums turn after whoever is nearest that each has a clear line to (bossquarry.js weighs them), and look ahead with nobody. */
function stepDrums(ship, sim, dt, io) {
  let n = -1;
  for (const p of ship.parts) {
    if (p.role !== 'rocketdrum') continue;
    n++;
    if (!works(p)) continue;
    const own = n;
    pickGunMark(p, ship, sim, dt, (f) => f.position.distanceTo(p.flight.position) < DRUM_REACH && bears(ship, p, f.position, HOLD_BEAM.pad, own));
    const who = p.ai.quarry ?? sim.player, clear = who.alive && (who !== sim.player || ship.ai.seen) && who.flight.position.distanceTo(p.flight.position) < DRUM_REACH && bears(ship, p, who.flight.position, HOLD_BEAM.pad, own);
    p.ai.on = clear;
    lay(ship, p, clear ? who.flight.position : null, dt);
  }
}

/**
 * What she does with her guns a step on, in the world, once all have moved. `io`: `each(fn)`, you and every wingman she may hit; `radius(ship)`;
 * `holds(ship)`, whether one can be held now; `ahead(ship, turn, t, out)`, where one will be; `stop(from, to, out)`, whether rock, wreck or ground is there first, and where;
 * `may(ship)`, whether one can be seen and held at all; `damage`; `emit(what, pos, who, more)`.
 */
export function stepBarge(ship, sim, dt, io) {
  if (ship.stun > 0) return;
  stepBeam(ship, sim, dt, io);
  stepScrap(ship, sim, dt, io);
  stepDrums(ship, sim, dt, io);
  for (const { what, pos, who, ...more } of ship.ai.did) io.emit(what, pos, who, more);
  ship.ai.did.length = 0;
}

/** Whether `barge`'s beam has a line lit at, or holds, ship `s`: { left: seconds till it fires, held }; null for neither. */
export function beamOn(barge, s) {
  const beam = barge?.role === 'barge' ? barge.ai.grip : null;
  if (!beam || !lit(beam) || (beam.held ?? beam.who) !== s) return null;
  return { held: beam.mode === 'holds', left: beam.mode === 'holds' ? 0 : HOLD_BEAM.tell - beam.t };
}
