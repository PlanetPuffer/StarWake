// The prison barge's fire drums (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): fuel drums rolled off the rack on
// her stern, alight, at one dead astern of her tower, where no drum of rockets sees, or let go of out of a chute at one hard by her, under her or off her quarters. Each comes to rest near where its mark is bound and
// burns there a while; a shot sends it up early, and what of hers is beside it with it. Each is one of the world's mines (ordnance.js),
// so that any shot finds it; what is hers alone is here: how it rolls, burns, and goes out. bargefight.js steps this.
import { Quaternion, Vector3 } from 'three';
import { CHUTES, RACK, UNIT } from '../gen/warships/bargelayout.js';
import { blockStands } from './bargebreak.js';
import { clearLine } from './bargebeam.js';
import { stageOf } from './boss.js';
import { holdMark, markFor, restAfter, showsTill, spend } from './bossquarry.js';
import { begins, calledOff, hemmed, mayBegin } from './bargeturns.js';

/**
 * Off her rack from stage `from`, one lot every `every` by stage, at one from `near` to `reach` astern of her rack, no farther off the line astern than `cone` of that and `beside`. The rack rattles `tell` seconds,
 * then `each` drums go, `apart`; one comes to rest `rolls` seconds later, within `spread` of where its mark will be, and burns for `burns`: whoever is within `wide` of it takes `harm` every `beat` seconds.
 * Shot, it bursts: `blast` round it, `boom` on you and yours and `hers` on what is hers; another within `blast` goes with it `chain` seconds later. All before the sector's scale. `fills`: how long the rack takes to fill a place again.
 * Out of a chute from stage `close.from`: `each` of them, at one within `close.reach` of its mouth: on where they are bound, half way there and where they are, `close.spread` to a side.
 */
export const FIRE_DRUMS = Object.freeze({ from: 3, first: 2.5, every: Object.freeze([0, 14, 14, 11]), close: Object.freeze({ from: 2, each: 3, reach: 340, spread: 14 }), near: 40, reach: 640, cone: 0.7, beside: 90, tell: 1.2, each: RACK.holds, apart: 0.32, rolls: 1.9, spread: 85, burns: 7, wide: 40, harm: 5, beat: 0.4, blast: 75, boom: 20, hers: 60, chain: 0.14, fills: 0.8 });
const GROWS = 0.7, DIES = 0.9; // its fire is so long coming up as it stops, and going out

/** `wait` till the next lot; `mode` rest, rattles, rolls; `t` seconds into it; `who` it is for; `door`, what they come out of (0 her rack, else a chute's number, from 1), and how many have `gone`; `left` on the rack, `fills` how far the next in has come (0 to 1), `shift` how far those left have yet to roll up; `out`, those on their way or burning: `{ o, serial, from, to, pos, t, wide, beat, goes }`. */
export const createFuel = () => ({ wait: FIRE_DRUMS.first, mode: 'rest', t: 0, who: null, door: 0, gone: 0, left: RACK.holds, fills: 0, shift: 0, out: [] });

const _in = new Vector3(), _q = new Quaternion(), _off = new Vector3(), _hit = new Vector3(), _u = new Vector3(), _v = new Vector3();
/** Where the rack's own end is, in the world, into `out`. */
export const rackEnd = (ship, out) => out.set(RACK.x, RACK.y, RACK.end).multiplyScalar(UNIT).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
/** Whether whoever flies `f` lies astern of her, where her fire drums go. */
export function asternOf(ship, f) {
  const p = _in.copy(f.position).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert()), back = p.z - RACK.end * UNIT, { near, reach, cone, beside } = FIRE_DRUMS;
  return back >= near && back <= reach && Math.hypot(p.x, p.y) <= back * cone + beside;
}
/** The mouth of chute `i` (from 1), in the world, into `out`. */
export const chuteMouth = (ship, i, out) => out.fromArray(CHUTES[i - 1].at).multiplyScalar(UNIT).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
const _mouth = new Vector3();
/** What her fire drums would come out of at whoever flies `f`: 0 her rack, a chute's number, or -1 with nothing that has a clear way to them. */
export function doorTo(ship, f, stage = stageOf(ship)) {
  const { from, close } = FIRE_DRUMS;
  if (stage >= from && asternOf(ship, f)) return 0;
  let best = -1, least = close.reach;
  if (stage >= close.from) CHUTES.forEach(({ side }, i) => {
    const far = chuteMouth(ship, i + 1, _mouth).distanceTo(f.position);
    if (far < least && (side === 0 || blockStands(ship.ai, side)) && clearLine(ship, _mouth, f.position, 0)) [best, least] = [i + 1, far];
  });
  return best;
}
/** How wide a fire is, `t` seconds after its drum left the rack. */
export const fireAt = (t) => { const { rolls, burns, wide } = FIRE_DRUMS; return wide * Math.max(0, Math.min(1, (t - rolls) / GROWS, (rolls + burns - t) / DIES)); };
/** Where the mouth of `door` is, in the world, into `out`. */
const doorAt = (ship, door, out) => (door ? chuteMouth(ship, door, out) : rackEnd(ship, out));
const eased = (t) => 1 - (1 - Math.min(1, t)) ** 2; // fast off the rack, slowing to rest

/** Her fire drums a step on. `io`: bargefight.js stepBarge's, with `aim(who)`; `fuel(ship, pos, spec)`, one as a mine of the world's; `quench(o)`, one gone out; `goesUp(ship, at, radius, amount)`, what one shot does to her own; `burst(o)`, one set off; `near(fn)`, each small ship about, hers too. */
export function stepFuel(ship, sim, dt, io, { told, turnOf }) {
  const { ai } = ship, { fuel, turns } = ai, stage = stageOf(ship), F = FIRE_DRUMS;
  stepFires(ship, fuel, dt, io, told);
  fuel.shift = Math.max(0, fuel.shift - dt / F.apart);
  if (fuel.mode === 'rest') {
    if (fuel.left < RACK.holds && (fuel.fills += dt / F.fills) >= 1) Object.assign(fuel, { left: fuel.left + 1, fills: 0 });
    if (stage < F.close.from) return;
    fuel.wait = Math.max(0, fuel.wait - dt);
    if (fuel.wait > 0 || fuel.left < F.each || fuel.out.length > 0) return;
    const who = markFor(ship, sim, 'fuel', { seen: ai.seen, may: (f) => doorTo(ship, f, stage) >= 0 && !hemmed(ai, f) });
    if (!who || !io.may(who) || !mayBegin(turns, 'fuel', who, sim.time)) return;
    Object.assign(fuel, { mode: 'rattles', t: 0, who, door: doorTo(ship, who.flight, stage), gone: 0 });
    holdMark(ship, 'fuel', sim.time);
    begins(turns, 'fuel', who);
    told(ai, 'rattles', doorAt(ship, fuel.door, _off), who, { close: fuel.door > 0 });
  }
  fuel.t += dt;
  const { who } = fuel;
  if (!who.alive || !io.may(who) || (who === sim.player && !ai.seen)) return void over(); // no more of them
  if (fuel.t < F.tell) return;
  const { door, gone } = fuel, most = door ? F.close.each : F.each;
  if (gone < most && fuel.t >= F.tell + gone * F.apart) {
    const f = io.aim(who), from = doorAt(ship, door, new Vector3()), to = io.ahead(f.position, f.velocity, turnOf(ai, who), door ? (F.rolls + GROWS / 2) * (1 - gone / (most - 1)) : F.rolls * 0.8, new Vector3()), way = _u.copy(to).sub(from).normalize(), bound = to.clone();
    // (Out of a chute, along their way: whoever is hard by her goes slowly, or as she does.) Off her rack the first where they are bound, the rest round it across her line to them, never so near each other that they close it.
    const a = gone * 2.4 + fuel.out.length, wide = (door ? F.close.spread : F.spread) * Math.sqrt(gone / (most - 1)), side = _v.set(0, 1, 0).cross(way).normalize();
    to.addScaledVector(side, wide * Math.cos(a)).addScaledVector(_off.crossVectors(way, side), wide * Math.sin(a)).addScaledVector(way, (gone % 3 - 1) * (door ? 0 : 30));
    if (door && !clearLine(ship, from, to, 0)) to.copy(bound); // never through her: where they are bound, or where they are
    if (door && !clearLine(ship, from, to, 0)) to.copy(f.position);
    if (io.stop(from, to, _hit)) to.copy(_hit).lerp(from, 0.08);
    const o = io.fuel(ship, from, { life: F.rolls + F.burns + 1, blast: F.blast, damage: F.boom });
    if (!o) return void over(); // no place in the air for another
    Object.assign(fuel, { mode: 'rolls', gone: gone + 1 });
    fuel.out.push({ o, serial: o.serial, from, to, pos: from.clone(), t: 0, wide: 0, beat: 0, goes: Infinity });
    if (!door) Object.assign(fuel, { left: fuel.left - 1, shift: 1 });
    told(ai, 'rolls', from, who);
  }
  if (fuel.gone === most && fuel.out.every((d) => d.t > F.rolls)) over();

  function over() {
    if (fuel.out.length > 0) showsTill(ship, 'fuel', sim.time + F.rolls);
    fuel.wait = restAfter(ship, 'fuel', F.every[stage - 1], sim.time, F.tell);
    spend(ship, 'fuel');
    if (fuel.mode === 'rattles') calledOff(ship.ai.turns); // before the first was off the rack
    Object.assign(fuel, { mode: 'rest', t: 0, who: null, fills: 0 });
  }
}

/** Those off the rack a step on: rolling, burning, going out; or shot. */
function stepFires(ship, fuel, dt, io, told) {
  const { rolls, burns, harm, beat, blast, hers, chain } = FIRE_DRUMS;
  for (let i = fuel.out.length - 1; i >= 0; i--) {
    const d = fuel.out[i], { o } = d;
    d.t += dt;
    if (d.goes < Infinity && (d.goes -= dt) <= 0 && o.active && o.serial === d.serial) io.burst(o);
    if (!o.active || o.serial !== d.serial) { // a shot found it, or another beside it did
      fuel.out.splice(i, 1);
      io.goesUp(ship, d.pos, blast, hers);
      for (const e of fuel.out) if (e.pos.distanceTo(d.pos) < blast) e.goes = Math.min(e.goes, chain);
      told(ship.ai, 'early', d.pos, null);
      continue;
    }
    if (d.t >= rolls + burns) {
      io.quench(o);
      fuel.out.splice(i, 1);
      continue;
    }
    d.pos.copy(d.from).lerp(d.to, eased(d.t / rolls));
    o.pos.copy(d.pos);
    o.vel.copy(d.from).lerp(d.to, eased((d.t + dt) / rolls)).sub(d.pos).divideScalar(dt);
    d.wide = fireAt(d.t);
    if ((d.beat -= dt) > 0 || d.wide <= 0) continue;
    d.beat = beat;
    io.near((s) => {
      if (s.flight.position.distanceTo(d.pos) <= d.wide + io.radius(s)) io.damage(s, harm, s.flight.position.clone(), d.pos.clone().sub(s.flight.position).normalize(), ship);
    });
  }
}
