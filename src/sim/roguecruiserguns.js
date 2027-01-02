// What the rogues' cruiser fights with (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 4): each attack a row
// of ATTACKS, those it was given to do together a row of COMBOS, and which comes next, how soon and whether alone, by how
// much of its hull is left (STAGES). It fires only as it glides open, from guns that are clear of all of its own hull (the
// plan's `clear` and `noseClear`), or charges with two beams burning from its peaks, at one of you at a time (bossquarry.js), and what it fires meets every navy's ships and the
// Bloom's. The lamps' light and the nose's thread are line shots (lineshot.js); the shock the lightning leaves is here.
import { Quaternion, Vector3 } from 'three';
import { GUNS, NOSE_BORE, PEAKS, UNIT, aimOf, boreOf, clear, muzzleAt, noseAt, noseClear, peakAt, peakClear, peaksReach } from '../gen/roguecruiserplan.js';
import { markFor, holdMark, mateOf, restAfter, showsTill, spend } from './bossquarry.js';
import { createForeteller } from './foretell.js';
import { FLASH, addLine, dropLines } from './lineshot.js';
import { opensIn } from './roguecruiserback.js';
import { FLIGHT, charge, kick, lightsIn, meeting } from './roguecruiserflight.js';
import { fireKind, hostile } from './sides.js';

/** What stands for the charge's peaks where a gun is told by its number (the nose is -1). */
const PEAK = -2;
const LAMPS = Object.freeze([0, 2]), STEELS = Object.freeze([1, 3]), GREENS = Object.freeze([4, 5]);
/** The two lamps' burning light: a line from each follows, lies still at the point it was laid on (it turns about that as the ship slides), so long that whoever then changes how they fly is clear of it, and burns. */
export const LIGHT = Object.freeze({ follow: 1.2, hold: 1.05, burn: 0.55, width: boreOf(0) * UNIT, damage: 6, reach: 900 });
/** A lamp on a missile fired at it: lit for `light` s, then burnt; one every `every` s, whichever lamp it is, within `reach`, looked for every `look` s. */
export const SHOOTS_DOWN = Object.freeze({ every: 3, light: 0.4, reach: 600, look: 0.25 });
/** The nose's lightning: the point parts over `parts` s, its thread feels its way, lies still so long that whoever starts to turn a moment late is clear of it at cruising speed, and the lightning runs down it, once. Past `reach` it finds nobody. `joined`: its harm with another attack beside it: as heavy as alone, the two took more than a third of a whole ship together. */
export const BOLT = Object.freeze({ parts: 0.6, follow: 1.4, hold: 1.1, burn: 0, width: NOSE_BORE * UNIT, damage: 14, joined: 4, reach: 640, storm: true });
/** A stolen gun of the Hegemony's great shot: its lane follows, lies still, and one slug goes down it at `speed`; the gun's kick throws the ship back at `kick`. The lane itself hurts nobody. */
export const GREAT = Object.freeze({ follow: 1.9, hold: 0.9, burn: 0, width: boreOf(1) * UNIT, damage: 0, reach: 900, speed: 700, harm: 45, kick: 34, shot: 'slug' });
/**
 * Both of them, the volley: four lanes side by side in one flat fan, laid at once and still from the first, then a shell down each by turns, a line shot's spec each.
 * `LANES`: each one's gun, which of its barrels, and how many half gaps of the fan's middle it lies aside: from the outside in, two a gun.
 */
export const VOLLEY = Object.freeze([0, 1, 2, 3].map((k) => Object.freeze({ follow: 0, hold: 1.5 + 0.17 * k, burn: 0, width: boreOf(1) * UNIT, damage: 0, reach: 900, speed: 700, harm: 22, shot: 'laneshell' })));
export const LANES = Object.freeze([[3, 0, -3], [1, 0, 3], [3, 1, -1], [1, 1, 1]].map(([gun, barrel, aside]) => Object.freeze({ gun, barrel, aside })));
/** `half` a gap between two lanes where the mark comes to be; a gun `swings` that long from its first to its second; no lane lights within `room` of where the mark is. */
export const FAN = Object.freeze({ half: 14, swings: 0.34, room: 6.5 });
/** Where the fan's middle lies, in half gaps from where its mark will be: so that one lane of it lies on that, one of the two in the middle first; or, if none can, with that between those two. The first that may be laid. */
const SHIFTS = Object.freeze([1, -1, 3, -3, 0]);
/**
 * One of them's two great rockets: both muzzles glow for `light` s, then one leaves each, out to either side by `wide` of its way for `out`, and comes in after its
 * mark, `turn` radians a second at most; `skin`: what it takes to shoot one down. `life` s at `speed` is `reach`.
 */
export const ROCKETS = Object.freeze({ light: 0.7, speed: 92, turn: 0.6, damage: 24, joined: 22, skin: 20, life: 7, reach: 640, out: 90, wide: 0.4 });
/** Which way they part: as nearly flat to the ship as leaves them both clear of it, radians about their way. */
const TILTS = Object.freeze([0, 1, -1, 2, -2, 3].map((k) => (k * Math.PI) / 6));
/** The charge's two beams, from its peaks to where they meet ahead of it on its line: seen from its launch, burning from `hold` s on till its run is over or they are no longer clear of it; whoever is in either is hurt `again` so often. It charges one run in `every`. */
export const BEAM = Object.freeze({ follow: 0, hold: FLIGHT.lights, burn: FLIGHT.charging, width: PEAKS[0].r * UNIT, damage: 12, again: 0.7, reach: FLIGHT.meets });
/** So near to burning (s), a charge's beams have to lie where its peaks can swing them. */
const NEARLY = 0.05;
/** How long a charge warns: as it shuts, and then as its line is seen. */
const WARNS = FLIGHT.shuts + FLIGHT.beat + FLIGHT.lights;
/** The lightning with another attack beside it. */
const BESIDE = Object.freeze({ ...BOLT, damage: BOLT.joined });
/** And its thread with a charge: it lies till the beams burn, `ASIDE` of where you will be then, on the side you drift to (drifting slower than `DRIFTS`, on the ship's right), and stays there in the world. The charge begins once it is laid, `FEELS` s on. */
const THREAD = Object.freeze({ ...BESIDE, hold: WARNS }), ASIDE = 40, DRIFTS = 5, FEELS = BOLT.parts + BOLT.follow;
/** What it leaves on whoever it hit: `harm` every `beat` s for `time` s; a second hit starts the time again and adds nothing. */
export const SHOCK = Object.freeze({ harm: 2, beat: 0.5, time: 3 });
/**
 * A stolen gun of the Bloom's throws a row of thorns, as the Crescent does from a whole horn: the row is seen where it will come, following for
 * `light` s and laid still for `hold`; then `count` leave the one muzzle, spread, and close again to `wide` across at its mark, `flies` s on (sooner from
 * nearer than `speed` takes that long). `spread`: how much harder they leave to either side than they would to get there straight. `joined`, `third`: a thorn's harm with another attack beside it, and with two: as heavy as alone, they took more than a third of a whole ship together.
 */
export const ROW = Object.freeze({ light: 0.9, hold: 0.35, count: 9, wide: 44, flies: 1.75, speed: 130, spread: 4, reach: 640, damage: 8, joined: 5, third: 3, radius: 1 });
/** The other's acid spit: its muzzle fills for `light` s, then a blob every `every` s for `time` s at whoever is nearest within `reach`, at where it meets them as they turn then (so whoever keeps changing that is missed), `wild` radians off at most. `joined`: a blob's harm with another attack beside it, or the two took up to half a whole ship. */
export const SPIT = Object.freeze({ light: 0.6, every: 0.05, time: 1.8, speed: 270, reach: 640, damage: 1, joined: 0.35, radius: 0.6, wild: 0.02, look: 0.25 });
/** In each stage, down to `above` of its hull and till it has fought for the next one's `from` s, it rests from `rest[0]` to `rest[1]` s from an attack's end to the next one's warning, and every `pairs`th is of those together (0: none); every `charges`th run is a charge. */
export const STAGES = Object.freeze([
  { above: 0.7, from: 0, rest: [3.5, 3.5], pairs: 0, charges: 3 }, { above: 0.4, from: 15, rest: [3, 3], pairs: 2, charges: 3 }, { above: 0, from: 40, rest: [2.5, 3], pairs: 1, charges: 2 },
].map(Object.freeze));
/** The stage cruiser `c` fights in: by the share of its hull left or by how long it has fought (its `arms.fought`, s), whichever is further on, and never one before that it opens in. What goes by its hull alone (when it leaves, how fast it runs, how it looks) asks its hull, not this. */
export const stageOf = (c) => Math.max(opensIn(c.back), STAGES.findIndex((s) => c.dmg.hull > s.above * c.dmg.hullMax || s.above === 0), STAGES.findLastIndex((s) => c.arms.fought >= s.from));
/** You have at least this long from the end of one at you to the next one's warning, whatever it did to a squadmate between; and so long it rests in the last stage with no two left to go together. */
export const FLOOR = 2.5;
/** So many of its last attacks at you without harm to you, and it presses: it rests no longer than FLOOR after the one at you just over, and begins none of those again while it has another. */
export const PRESSES = 2;
const FIRST = 2, LOOKS = 0.25, LATE = 0.15, NEAR = 900, AHEAD = Math.cos(0.7); // s of a glide before its first; s till it looks again with nobody to fire at; s the second of two may begin late, its way not clear before; how far off, and how far off its prow, it goes for anybody
/** How often the way a slug has to go is asked again of where its mark will be by then. */
const MEETS = 2;
/** How much of its mark's way ahead a row may be begun at, the whole of it first: a shorter lead than none. */
const LEADS = Object.freeze([1, 0.75, 0.5, 0.25, 0]);

/** Whether it glides, all open. */
const glides = ({ fly }) => fly.state === 'glide' && fly.act >= 1 && !fly.leaving;

/**
 * Its attacks. `when(c)`: whether it flies as that needs. `tell`: how long its warning is; `lasts`: how long it fires on after that. `can(c)`: whether it still has what it needs. `at(c, mark, taken, alone, lies, wait)`:
 * whether it may be begun at them (for the volley, which begins well after the lightning it goes with, in `wait` s), `alone` or with another, the lightning as a THREAD if it `lies`, with a gun not in `taken`, which its own is then put in. `loose`: it goes for whoever is nearest, at no mark. `shares`: the guns it takes one of, and so does another it may go with. `begin(c, a)`, then `step(c, a, dt)`, false once it is over: a lost gun, a dead mark
 * or the fins shutting ends it, but not what already flies (`shots`: it is over once none of those is after anybody), and never a mark its gun cannot follow (see io.aims). `shuts`: which others would
 * shut its way out, and so never go with it. `from`: the first sector it is fought with in (any, without).
 */
export function attacks(io) {
  return {
    charge: {
      tell: WARNS, lasts: 0, shuts: ['lamps', 'great', 'volley', 'rockets', 'thorns', 'spit'],
      when: (c) => glides(c) || c.fly.charges || c.fly.charging,
      can: (c) => PEAKS.some((p) => !c.gone.has(p.name)),
      at: (c, mark, taken, alone) => io.launches(c, mark, alone ? 0 : FEELS),
      begin(c, a) { a.gun = PEAK; charge(c.fly); },
      step(c, a, dt) {
        const { fly } = c;
        a.t += dt;
        if (fly.charges) return a.t < 3 * dt || (fly.charges = false); // (its flight takes that up in its next step, or its mark has just got away)
        if (!fly.charging) return false;
        if (fly.state !== 'run') return true;
        if (!a.lines.length) io.beams(c, a);
        return io.spears(c, a);
      },
    },
    lamps: {
      tell: LIGHT.follow + LIGHT.hold, lasts: LIGHT.burn, shuts: [], when: glides,
      can: (c) => io.any(c, LAMPS),
      at: (c, mark) => LAMPS.some((i) => io.reaches(c, i, mark, LIGHT)),
      begin(c, a) { for (const i of LAMPS) if (io.reaches(c, i, a.mark, LIGHT)) a.lines.push(io.line(c, a, i, LIGHT)); },
      step: (c, a) => io.flies(c, a),
    },
    lightning: {
      tell: BOLT.parts + BOLT.follow + BOLT.hold, lasts: FLASH, shuts: [], when: glides,
      can: (c) => !c.gone.has('prow'),
      at: (c, mark, _, __, lies) => io.nose(c, mark.flight.position) && io.nose(c, lies ? io.besides(c, mark.flight, io.led(c, -1, mark, THREAD)) : io.led(c, -1, mark, BOLT)) && io.finds(c, mark.flight.position) && io.finds(c, io.then(mark.flight, FEELS), FEELS),
      begin(c, a) { a.t = BOLT.parts; io.aims(c, -1, a.mark.flight.position); },
      step(c, a, dt) {
        if (a.t > 0) {
          if (!a.mark.alive || !io.finds(c, a.mark.flight.position)) return false;
          io.aims(c, -1, a.mark.flight.position);
          if ((a.t -= dt) <= 1e-9) a.lines.push(io.line(c, a, -1, a.lies ? THREAD : a.mates > 0 ? BESIDE : BOLT));
          return true;
        }
        if (a.lies && a.lines[0]) io.waits(c, a.lines[0]);
        return io.flies(c, a);
      },
    },
    great: {
      tell: GREAT.follow + GREAT.hold, lasts: FLASH, shuts: ['rockets'], when: glides, from: 9,
      can: (c) => io.any(c, STEELS),
      at: (c, mark, taken) => io.free(c, STEELS, taken, (i) => io.reaches(c, i, mark, GREAT)) >= 0,
      begin(c, a) { a.gun = io.free(c, STEELS, [], (i) => io.reaches(c, i, a.mark, GREAT)); a.lines.push(io.line(c, a, a.gun, GREAT)); },
      step: (c, a) => io.flies(c, a),
    },
    volley: {
      tell: VOLLEY[0].hold, lasts: VOLLEY[3].hold - VOLLEY[0].hold + FLASH, shuts: ['great', 'rockets'], when: glides,
      can: (c) => io.any(c, STEELS),
      at: (c, mark, taken, _, __, wait) => io.fans(c, mark, taken, wait),
      begin(c, a) { const { fan } = c.arms; for (let k = 0; k < LANES.length; k++) if (fan.laid[k]) a.lines.push(io.line(c, a, LANES[k].gun, VOLLEY[k], fan.at[k], LANES[k].barrel)); io.swings(c, 0); },
      step(c, a, dt) { io.swings(c, a.t += dt); return io.flies(c, a); },
    },
    rockets: {
      tell: ROCKETS.light, lasts: 0, shuts: [], when: glides, from: 9,
      can: (c) => io.any(c, STEELS),
      at: (c, mark, taken) => io.free(c, STEELS, taken, (i) => io.parts(c, i, mark)) >= 0,
      begin(c, a) { a.gun = io.free(c, STEELS, [], (i) => io.parts(c, i, a.mark)); },
      step(c, a, dt) {
        if (a.shots) return io.hunts(a);
        if (c.gone.has(GUNS[a.gun].name) || !a.mark.alive) return false;
        a.t += dt;
        c.arms.guns[a.gun].lit = Math.min(1, a.t / ROCKETS.light);
        io.aims(c, a.gun, a.mark.flight.position);
        if (a.t < ROCKETS.light - 1e-9) return true;
        io.looses(c, a);
        a.gun = -1;
        return a.struck;
      },
    },
    thorns: {
      tell: ROW.light + ROW.hold, lasts: 0, shuts: [], when: glides, shares: GREENS,
      can: (c) => io.any(c, GREENS),
      at: (c, mark, taken) => io.free(c, GREENS, taken, (i) => io.begins(c, i, mark)) >= 0,
      begin(c, a) { a.gun = io.free(c, GREENS, [], (i) => io.begins(c, i, a.mark)); },
      step(c, a, dt) {
        const { row } = c.arms;
        if (c.gone.has(GUNS[a.gun].name)) return false;
        a.t += dt;
        c.arms.guns[a.gun].lit = row.fill = Math.min(1, a.t / ROW.light);
        if (!row.laid) {
          if (!a.mark.alive) return false;
          io.follows(c, a.gun, a.mark, ROW.light + ROW.hold - a.t);
          row.laid = a.t >= ROW.light - 1e-9;
        }
        if (a.t < ROW.light + ROW.hold - 1e-9) return true;
        io.throws(c, a);
        return false;
      },
    },
    spit: {
      tell: SPIT.light, lasts: SPIT.time, shuts: [], when: glides, loose: true, shares: GREENS,
      can: (c) => io.any(c, GREENS),
      at: (c, mark, taken) => io.free(c, GREENS, taken, (i) => io.nearest(c, i, SPIT.light) !== null) >= 0,
      begin(c, a) { a.gun = io.free(c, GREENS, [], (i) => io.nearest(c, i, SPIT.light) !== null); a.look = a.next = 0; },
      step(c, a, dt) {
        const gun = c.arms.guns[a.gun];
        if (c.gone.has(GUNS[a.gun].name)) return false;
        a.t += dt;
        gun.lit = Math.min(1, a.t / SPIT.light);
        if ((a.look -= dt) <= 1e-9) { a.look = SPIT.look; a.who = io.nearest(c, a.gun); }
        if (a.who?.alive) io.sprays(c, a.gun, a.who.flight, Math.max(0, SPIT.light - a.t));
        if (a.t < SPIT.light - 1e-9) return true;
        if ((a.next -= dt) <= 1e-9) { a.next += SPIT.every; io.spits(c, a); }
        return a.t < SPIT.light + SPIT.time;
      },
    },
  };
}
/** Those together it was given (the design's list), by their attacks; `apart`: s the second's warning ends after the first's (the spit's before the rockets': both are begun at once; the lightning's, had it no more than its own, before the charge's); `lies`: which of them is laid as a THREAD; `from`: the first sector it has it in, if that is later than its parts' own (all three navies' guns at once: one pull up or down answers them, as it does the volley alone); `often`: so many times as often as another it picks it in its last stage: those that whoever answers late, or only half, is still hit by. */
export const COMBOS = Object.freeze([{ parts: ['charge', 'lightning'], apart: BOLT.hold - WARNS, lies: 'lightning' }, { parts: ['lightning', 'volley'] }, { parts: ['lamps', 'thorns'], often: 2 }, { parts: ['rockets', 'spit'], apart: SPIT.light - ROCKETS.light, often: 2 }, { parts: ['volley', 'thorns'] }, { parts: ['lightning', 'spit'], often: 2 }, { parts: ['great', 'lamps'] }, { parts: ['lamps', 'volley', 'thorns'], from: 11 }].map(Object.freeze));

/** All it may do next, out of `rows` (`tell`: how long till all its warnings are over; `needs`: how long till it has fired its last, or runs): each alone, those of COMBOS, and any other two whose ways out do not shut each other. */
function choices(rows, combos) {
  const names = Object.keys(rows), out = names.map((n) => ({ key: n, parts: [n], apart: 0, given: true }));
  for (const o of combos) out.push({ apart: 0, ...o, key: o.parts.join(' '), given: true });
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => {
    if (rows[a].shuts.includes(b) || rows[b].shuts.includes(a) || out.some((o) => o.parts.length === 2 && o.parts.includes(a) && o.parts.includes(b))) return;
    out.push({ key: `${a} ${b}`, parts: [a, b], apart: 0, given: false });
  }));
  return out.map((o) => {
    const tell = Math.max(...o.parts.map((n, i) => rows[n].tell - i * o.apart));
    return { ...o, tell, charges: o.parts.includes('charge'), needs: o.parts.includes('charge') ? tell - rows.charge.tell : tell + Math.max(...o.parts.map((n, i) => i * o.apart + rows[n].lasts)) };
  });
}

const _to = new Vector3(), _there = new Vector3(), _from = new Vector3(), _way = new Vector3(), _led = new Vector3(), _then = new Vector3(), _side = new Vector3(), _axis = new Vector3(), _turn = new Quaternion(), _q = new Quaternion(), _aim = { yaw: 0, pitch: 0 }, _mark = { flight: null }, _may = [], _taken = [], ORDER = Object.freeze([]);

/** `world`: `sim`, `emit`, `rng`, `sees(c)`, `foes(each)` (every ship not yours that its fire meets) and `shock(who, harm, c)`. */
export function createRogueGuns(world) {
  const { sim, emit, rng } = world, shocks = (sim.shocks = []), fore = createForeteller();
  const inHers = (c, at, out) => out.copy(at).sub(c.flight.position).applyQuaternion(_q.copy(c.flight.quaternion).invert()).divideScalar(UNIT);
  const inWorld = (c, at) => at.multiplyScalar(UNIT).applyQuaternion(c.flight.quaternion).add(c.flight.position);
  /** Whom attack `a` is at, as an event says it: a mate by its id; you, or nobody, by nothing. */
  const whose = (a) => (a.mark && a.mark !== sim.player ? { mate: a.mark.id } : {});
  const io = {
    /** Whether any of guns `list` is still on it. */
    any: (c, list) => io.left(c, list) > 0,
    /** How many of them are. */
    left(c, list) { let n = 0; for (let k = 0; k < list.length; k++) if (!c.gone.has(GUNS[list[k]].name)) n++; return n; },
    /** Where `mark` will be when a line of `spec` at it lies still and burns; whether gun `i`, at nothing else, can fire there and at where it is; whether it, or the nose, can fire at `at`. */
    led: (c, i, mark, spec) => io.meets(c, i, mark.flight, spec, spec.follow + spec.hold, _led),
    reaches: (c, i, mark, spec) => !c.arms.guns[i].on && io.clear(c, i, mark.flight.position) && io.clear(c, i, io.led(c, i, mark, spec)),
    /** Where what gun `i` fires by `spec` in `t` s meets whoever flies `f`, along the turn they are in: there and then, or for a slug as it has come so far from where the gun will be by then. Into `out`. */
    meets(c, i, f, spec, t, out) {
      fore.at(f, t, out);
      if (spec.speed) for (let n = 0; n < MEETS; n++) fore.at(f, t + out.distanceTo(io.muzzle(c, i, out, _from).addScaledVector(c.flight.velocity, t)) / spec.speed, out);
      return out;
    },
    clear: (c, i, at) => clear(i, inHers(c, at, _to), c.arms.pose),
    nose: (c, at) => noseClear(inHers(c, at, _to), c.arms.pose),
    /** The same of gun `i` or of the nose (-1). */
    sure: (c, i, at) => (i < 0 ? io.nose(c, at) : io.clear(c, i, at)),
    /** Gun `i`, or the nose (-1), is laid on `at` in the world; or, with that out of its swing or its way there not clear, or not to be so in `wait` s as the ship flies on and turns, it stays as it last lay on its ship. Where that is. */
    aims(c, i, at, wait = 0) {
      const gun = i < 0 ? c.arms.nose : c.arms.guns[i];
      if (io.sure(c, i, at) && (!wait || io.sure(c, i, io.onward(c, _then.copy(at), wait)))) gun.own.copy(inHers(c, gun.to.copy(at), _to));
      else inWorld(c, gun.to.copy(gun.own));
      return gun.to;
    },
    /** Where whoever flies `f` will be in `s` s. */
    then: (f, s) => fore.at(f, s, _led),
    /** Whether the lightning finds whoever is at `at`, or feels past there: now, or in `wait` s, as the ship flies on. */
    finds: (c, at, wait = 0) => _then.copy(c.flight.position).addScaledVector(c.flight.velocity, wait).distanceTo(at) < BOLT.reach,
    /** Where the fire of gun `i` leaves it, laid on `at`, by its barrel `m`, into `out`. */
    muzzle: (c, i, at, out, m = 0) => inWorld(c, muzzleAt(i, m, c.fly.act, aimOf(i, inHers(c, at, _to), c.fly.act, _aim), out)),
    /** The first of guns `list` that is doing nothing, is not in `taken` and that `may(i)`: put in there; -1 for none. */
    free(c, list, taken, may) {
      for (const i of list) if (!c.gone.has(GUNS[i].name) && !c.arms.guns[i].on && !taken.includes(i) && may(i)) { taken.push(i); return i; }
      return -1;
    },
    /** How many of the rockets gun `i` would part at `at` leave clear of the ship, by the first tilt that lets both, or else one: where each makes for first is then in `arms.outs`, its `free` whether it may. */
    outs(c, i, at) {
      const { outs } = c.arms;
      for (let want = 2; want > 0; want--) for (let k = 0; k < TILTS.length; k++) {
        io.across(c, at, _side).applyAxisAngle(_way, TILTS[k]);
        const [one, two] = outs;
        io.muzzle(c, i, at, one.at, 0);
        io.muzzle(c, i, at, two.at, 1);
        const out = Math.min(ROCKETS.out, 0.4 * at.distanceTo(one.at)), wide = out * ROCKETS.wide * (_led.copy(one.at).sub(two.at).dot(_side) < 0 ? -1 : 1);
        one.at.addScaledVector(_way, out).addScaledVector(_side, wide);
        two.at.addScaledVector(_way, out).addScaledVector(_side, -wide);
        one.free = io.clear(c, i, one.at);
        two.free = io.clear(c, i, two.at);
        if (one.free + two.free >= want) return want;
      }
      return 0;
    },
    /** Whether gun `i` may begin its rockets at `mark`: within reach, and both clear. */
    parts: (c, i, mark) => mark.flight.position.distanceTo(c.flight.position) < ROCKETS.reach && io.clear(c, i, mark.flight.position) && io.outs(c, i, mark.flight.position) === 2,
    /** Whether any rocket of attack `a` still flies after somebody. */
    hunts(a) { for (let i = 0; i < a.shots.length; i++) { const { shot, serial } = a.shots[i]; if (shot.active && shot.serial === serial && shot.target !== null) return true; } return false; },
    /** The rockets of attack `a`, each from its own barrel, if its way is clear. */
    looses(c, a) {
      const { to } = c.arms.guns[a.gun], { mark } = a;
      if (!io.outs(c, a.gun, to)) return;
      a.shots = [];
      c.arms.outs.forEach((o, m) => {
        if (!o.free) return;
        const pos = io.muzzle(c, a.gun, to, new Vector3(), m), vel = o.at.clone().sub(pos).setLength(ROCKETS.speed);
        const shot = sim.ordnance.spawn({ kind: 'missile', owner: 'enemy', pos, vel, via: o.at, target: mark, targetId: mark.id, speed: ROCKETS.speed, turnRate: ROCKETS.turn, life: ROCKETS.life, skin: ROCKETS.skin, damage: (a.mates > 0 ? ROCKETS.joined : ROCKETS.damage) * sim.difficulty.damage, damageKind: fireKind('hegemony'), source: c.id, side: c.side, clearOf: c });
        if (shot) a.shots.push({ shot, serial: shot.serial });
      });
      a.struck = a.shots.length > 0;
      if (a.struck) emit({ type: 'sheath', what: 'rockets', id: c.id, gun: a.gun, thrown: a.shots.length, pos: a.shots[0].shot.pos.clone(), ...whose(a) });
    },
    /** How long a row takes to somebody at `at`. */
    fliesTo: (c, at) => Math.min(ROW.flies, at.distanceTo(c.flight.position) / ROW.speed),
    /** The row gun `i` would throw at `mark` in `wait` s, laid into `arms.row`, `lead` of the mark's way there ahead of it: where its middle comes to be and when, and which way it lies, flat to the ship (it is to be seen while `fill` is over 0): false, and the gun not laid on it, if that is out of its reach or not all of it is clear. */
    lay(c, i, mark, wait, lead = 1) {
      const { row } = c.arms, f = mark.flight;
      row.flies = io.fliesTo(c, f.position);
      fore.at(f, (wait + row.flies) * lead, row.at);
      row.laid = false;
      row.gun = i;
      io.across(c, row.at, row.across);
      if (row.at.distanceTo(c.flight.position) > ROW.reach || !io.whole(c, i)) return false;
      io.aims(c, i, row.at);
      return true;
    },
    /** Which way lies across the ship's own way to `at`, flat to the ship, into `out`. */
    across: (c, at, out) => out.set(1, 0, 0).applyQuaternion(c.flight.quaternion).projectOnPlane(_way.copy(at).sub(c.flight.position).normalize()).normalize(),
    /** Whether gun `i` can begin a row at `mark`, all of it clear, with as much lead as it can. */
    begins(c, i, mark) { for (let k = 0; k < LEADS.length; k++) if (io.lay(c, i, mark, ROW.light + ROW.hold, LEADS[k])) return true; return false; },
    /** The row gun `i` has begun follows `mark`, `wait` s before it is thrown: with as much lead as leaves all of it clear; with none that does, it stays as it last lay on its ship. */
    follows(c, i, mark, wait) {
      if (io.lay(c, i, mark, wait)) return;
      if (!io.lay(c, i, mark, wait, 0)) {
        const { row } = c.arms;
        inWorld(c, row.at.copy(c.arms.guns[i].own));
        row.flies = io.fliesTo(c, row.at);
        io.across(c, row.at, row.across);
        io.aims(c, i, row.at);
        return;
      }
      let lead = 0;
      for (let by = 0.5; by > 0.02; by /= 2) if (io.lay(c, i, mark, wait, lead + by)) lead += by;
      io.lay(c, i, mark, wait, lead);
    },
    /** How far to the side of the row's middle thorn `k` comes. */
    aside: (k) => (k / (ROW.count - 1) - 0.5) * ROW.wide,
    /** Where `at` in the world, moved, will lie to the ship in `wait` s as it does to it now, as it flies on and turns as it is turning. */
    onward(c, at, wait) {
      const { position, velocity, quaternion } = c.flight, { spin } = c.fly, rate = spin.length();
      at.addScaledVector(velocity, -wait);
      if (rate > 1e-9) at.sub(position).applyQuaternion(_q.copy(quaternion).invert()).applyQuaternion(_turn.setFromAxisAngle(_axis.copy(spin).divideScalar(rate), -rate * wait)).applyQuaternion(quaternion).add(position);
      return at;
    },
    /** Whether thorn `k` of the row gun `i` has laid flies clear of all of it, thrown in `wait` s: the way it leaves, and the way to where it comes (it bends between the two). */
    thornClear(c, i, k, wait = 0) {
      const { row } = c.arms, w = io.aside(k);
      return io.clear(c, i, io.onward(c, _way.copy(row.at).addScaledVector(row.across, w * ROW.spread), wait)) && io.clear(c, i, io.onward(c, _way.copy(row.at).addScaledVector(row.across, w), wait));
    },
    /** Whether all of that row is clear, now and still when it is thrown, after it has lain still its whole hold: its ends asked first, the likeliest not to be. */
    whole(c, i) { for (let n = 0, k = 0; n < ROW.count; n++, k = n % 2 ? ROW.count - 1 - (n >> 1) : n >> 1) if (!io.thornClear(c, i, k) || !io.thornClear(c, i, k, ROW.hold)) return false; return true; },
    /** The row `a` has laid, thrown: each thorn that is clear of the ship. */
    throws(c, a) {
      const { row } = c.arms, { flies } = row, from = io.muzzle(c, a.gun, row.at, new Vector3());
      const harm = [ROW.damage, ROW.joined, ROW.third][a.mates];
      let thrown = 0;
      for (let k = 0; k < ROW.count; k++) {
        if (!io.thornClear(c, a.gun, k)) continue;
        const w = io.aside(k), vel = _way.copy(row.at).sub(from).addScaledVector(row.across, w * ROW.spread).divideScalar(flies);
        if (io.fires(c, from, vel, { damage: harm, radius: ROW.radius, life: flies * 1.3, kind: 'rowthorn', pull: row.across.clone().multiplyScalar((-2 * (ROW.spread - 1) * w) / flies ** 2) })) thrown++;
      }
      a.struck = thrown > 0;
      if (thrown) emit({ type: 'sheath', what: 'thorns', id: c.id, gun: a.gun, thrown, pos: from, ...whose(a) });
    },
    /** A shot from it, the Bloom's or that of the `navy` whose gun it is. */
    fires: (c, pos, vel, { navy = 'bloom', ...shot }) => sim.projectiles.spawn({ pos, vel, owner: 'enemy', damageKind: fireKind(navy), source: c.id, side: c.side, clearOf: c, ...shot, damage: shot.damage * sim.difficulty.damage }),
    /** Gun `i` laid on where its spit, loosed in `wait` s, meets whoever flies `f`; or, its way there not clear, on where they are. */
    sprays(c, i, f, wait) { const { to } = c.arms.guns[i]; if (!io.clear(c, i, io.meets(c, i, f, SPIT, wait, to))) to.copy(f.position); },
    /** Whoever that it may hurt is nearest to it and within reach of gun `i`'s spit, its way there clear, and with `wait` the way to where it would meet them so long from now; null for nobody. */
    nearest(c, i, wait = null) {
      let who = null, near = SPIT.reach;
      const look = (e) => {
        const d = e.flight.position.distanceTo(c.flight.position);
        if (d < near && io.clear(c, i, e.flight.position) && (wait === null || io.clear(c, i, io.meets(c, i, e.flight, SPIT, wait, _side)))) [who, near] = [e, d];
      };
      if (sim.player.alive && world.sees(c)) look(sim.player);
      for (const w of sim.wing) if (w.alive) look(w);
      world.foes(look);
      return who;
    },
    /** A blob of attack `a`'s spit, if there is anybody and its way is clear. */
    spits(c, a) {
      const { to } = c.arms.guns[a.gun], { wild } = SPIT;
      if (!a.who?.alive) return;
      const from = io.muzzle(c, a.gun, to, _from), far = _way.copy(to).sub(from).length();
      const at = _side.set(rng.range(-wild, wild), rng.range(-wild, wild), rng.range(-wild, wild)).multiplyScalar(far).add(to);
      if (!io.clear(c, a.gun, at)) return;
      if (!a.struck) { a.struck = true; emit({ type: 'sheath', what: 'spit', id: c.id, gun: a.gun, time: SPIT.time, pos: from.clone() }); }
      io.fires(c, from, _way.copy(at).sub(from).setLength(SPIT.speed), { damage: a.mates > 0 ? SPIT.joined : SPIT.damage, radius: SPIT.radius, life: SPIT.reach / SPIT.speed, kind: 'rogueacid' });
    },
    /** The volley's fan for `mark`, laid into `arms.fan` with the guns not in `taken`: whether two lanes of it or more are clear as it is begun, in `wait` s, and as they are fired down, the ship flying on and turning as it is. Those guns are then in there. */
    fans(c, mark, taken, wait = 0) {
      const { fan, guns } = c.arms, p = wait > 0 ? io.onward(c, fore.at(mark.flight, wait, _there), wait) : mark.flight.position, may = (i) => !c.gone.has(GUNS[i].name) && !guns[i].on && !taken.includes(i);
      const one = may(1), three = may(3);
      for (let n = 0; n < SHIFTS.length; n++) {
        const s = SHIFTS[n], on = s === 0 ? 3 : LANES.findIndex((l) => l.aside === -s); // (the lane that then lies on where it will be, and so when)
        io.meets(c, LANES[on].gun, mark.flight, VOLLEY[on], wait + VOLLEY[on].hold, _side);
        if (wait > 0) io.onward(c, _side, wait);
        io.across(c, _side, _led);
        let clear = 0, free = true;
        for (let k = 0; k < LANES.length && free; k++) {
          const { gun, aside } = LANES[k], at = fan.at[k].copy(_side).addScaledVector(_led, (aside + s) * FAN.half);
          fan.laid[k] = (gun === 1 ? one : three) && io.sure(c, gun, at) && io.sure(c, gun, io.onward(c, _then.copy(at), VOLLEY[k].hold));
          if (!fan.laid[k]) continue;
          clear++;
          _way.copy(at).sub(io.muzzle(c, gun, at, _from, LANES[k].barrel)).normalize();
          free = _then.copy(p).sub(_from).cross(_way).length() > FAN.room;
        }
        if (!free || clear < 2 || (s !== 0 && !fan.laid[on])) continue;
        for (let k = 0; k < 2; k++) if (fan.laid[k] || fan.laid[k + 2]) taken.push(LANES[k].gun);
        return true;
      }
      return false;
    },
    /** The volley's guns `t` s after its lanes were laid: each on its first, and over to its second once it has fired down that. */
    swings(c, t) {
      const { fan, guns } = c.arms;
      for (let k = 0; k < 2; k++) {
        if (!fan.laid[k] && !fan.laid[k + 2]) continue;
        const u = !fan.laid[k] ? 1 : fan.laid[k + 2] ? Math.max(0, Math.min(1, (t - VOLLEY[k].hold) / FAN.swings)) : 0;
        guns[LANES[k].gun].to.lerpVectors(fan.at[k], fan.at[k + 2], u);
      }
    },
    /** The slug down lane `shot`, and what that does to the ship. */
    slug(c, shot, spec) {
      io.fires(c, shot.from, _way.copy(shot.dir).multiplyScalar(spec.speed), { navy: 'hegemony', damage: spec.harm, radius: spec.width, life: spec.reach / spec.speed, kind: spec.shot });
      if (spec.kick) kick(c.fly, spec.kick);
    },
    /** Whether it may charge at `mark`: whom it flies round, neither so near that it could not go by nor out of reach, once it has glided as long as it owes, in `wait` s. */
    launches: ({ fly, mark: at, flight }, mark, wait = 0) => { const d = mark.flight.position.distanceTo(flight.position); return at?.flight === mark.flight && fly.since + wait >= Math.max(FLIGHT.least, fly.owes) && d > FLIGHT.close && d < FLIGHT.far; },
    /** The beams of charge `a`, launched: one from each peak it still has. As it bears off to go by, they are over for good once a peak can swing no farther. */
    beams(c, a) {
      const struck = new Map();
      PEAKS.forEach((p, i) => {
        if (c.gone.has(p.name)) return;
        const shot = addLine(sim.lines, {
          ends: true, clearOf: c, pins: true, struck, ship: c.parts.find((q) => q.of === p.name), spec: { ...BEAM }, dir: c.fly.line,
          muzzle: (out) => inWorld(c, peakAt(i, c.fly.act, out)),
          ok: () => c.fly.charging && peakClear(i, inHers(c, shot.at, _to), c.arms.pose) && (lightsIn(c.fly) > NEARLY || peaksReach(_to, c.arms.pose.gone)),
          fires: () => { if (!a.struck) emit({ type: 'sheath', what: 'strikes', attack: a.name, id: c.id, gun: PEAK, time: BEAM.burn, pos: shot.from.clone(), ...whose(a) }); a.struck = true; },
        });
        if (shot) { meeting(c.fly, shot.at); a.lines.push(shot); c.arms.lines.push(shot); }
      });
    },
    /** They run to where they meet: whether any still does. */
    spears(c, a) {
      for (const shot of a.lines) shot.spec.reach = meeting(c.fly, shot.at).distanceTo(shot.muzzle(_from));
      return io.flies(c, a);
    },
    /** Thread `shot` lies there till the beams of the charge burn, and runs from no farther back than the ship's point has come. */
    waits(c, shot) {
      if (!c.fly.charging || shot.phase !== 'hold') return;
      shot.t = Math.max(shot.t, lightsIn(c.fly));
      shot.from.addScaledVector(shot.dir, Math.max(0, inWorld(c, noseAt(c.fly.act, _from)).sub(shot.from).dot(shot.dir)));
    },
    /** `at` moved `ASIDE` the way whoever flies `f` drifts across the ship's way to them. */
    besides(c, f, at) {
      _side.copy(f.velocity).projectOnPlane(_way.copy(f.position).sub(c.flight.position).normalize());
      return at.addScaledVector(_side.length() < DRIFTS ? io.across(c, f.position, _side) : _side.normalize(), ASIDE);
    },
    /** Whether any line of attack `a`'s is still up. */
    flies(c, a) { for (let i = 0; i < a.lines.length; i++) if (c.arms.lines.includes(a.lines[i])) return true; return false; },
    /** Whether `at` lies ahead of it, where some gun of its may reach. */
    ahead: (c, at) => { inHers(c, at, _to); return -_to.z > AHEAD * _to.length(); },
    /** A line shot of `spec` at `a`'s mark from gun `i`, or from the nose (-1); or, laid from the first, at the point `fixed`, out of its barrel `m`; a THREAD, once laid, is let go of: the ship may turn and shut as it lies; one that cannot be laid where it belongs (`strays`) is not. */
    line(c, a, i, spec, fixed = null, m = 0) {
      const { arms } = c, gun = i < 0 ? arms.nose : arms.guns[i], f = a.mark.flight, bolt = i < 0, thread = spec === THREAD;
      if (!bolt && !fixed) io.aims(c, i, f.position);
      const shot = addLine(sim.lines, {
        ends: true, clearOf: c,
        ship: c.parts.find((p) => p.of === (bolt ? 'prow' : GUNS[i].name)), spec, pins: !thread,
        muzzle: (out) => (bolt ? inWorld(c, noseAt(c.fly.act, out)) : io.muzzle(c, i, fixed ?? gun.to, out, m)),
        lead: fixed ? (t, out) => out.copy(fixed) : (t, out) => {
          io.meets(c, i, f, spec, t, out);
          if (thread) a.strays = !io.sure(c, i, io.besides(c, f, out));
          return out.copy(io.aims(c, i, out, thread ? 0 : t));
        },
        ok: fixed ? () => io.sure(c, i, fixed) : () => (shot?.phase === 'follow' ? c.fly.act >= 1 && a.mark.alive && (!bolt || io.finds(c, f.position)) : thread ? !a.strays : io.sure(c, i, gun.to)),
        fires: () => { a.struck = true; if (spec.speed) io.slug(c, shot, spec); emit({ type: 'sheath', what: 'strikes', attack: a.name, id: c.id, gun: i, time: Math.max(spec.burn, FLASH), pos: shot.from.clone(), ...whose(a) }); },
        hit: bolt ? (who) => shocked(who, c) : null,
      });
      if (!shot) return null;
      gun.on = true;
      arms.lines.push(shot);
      return shot;
    },
  };
  const rows = attacks(io), all = choices(rows, COMBOS);

  function shocked(who, c) {
    let s = shocks.find((k) => k.who === who);
    if (!s) shocks.push(s = { who, by: c, left: 0, next: SHOCK.beat });
    s.left = SHOCK.time;
    s.by = c;
    emit({ type: 'sheath', what: 'shocks', id: c.id, who: who.id, ...(who !== sim.player && { mate: who.id }), pos: who.flight.position.clone() });
  }
  function stepShocks(dt) {
    let n = 0;
    for (let i = 0; i < shocks.length; i++) {
      const s = shocks[i];
      if (!s.who.alive) continue;
      s.left -= dt;
      if ((s.next -= dt) <= 1e-9) { s.next += SHOCK.beat; world.shock(s.who, SHOCK.harm, s.by); }
      if (s.left > 1e-9 && s.who.alive) shocks[n++] = s;
    }
    shocks.length = n;
  }

  /** The lamps with nothing on them: each a missile that is after it. */
  function stepLamps(c, dt, able) {
    const { arms } = c;
    let free = false;
    c.burns -= dt;
    for (let i = 0; i < c.lamps.length; i++) {
      const l = c.lamps[i], gun = arms.guns[l.gun], still = l.shot && l.part.alive && able && l.shot.active && l.shot.serial === l.serial && io.clear(c, l.gun, l.shot.pos);
      if (l.shot && !still) { l.shot = null; gun.on = false; }
      if (l.shot) {
        io.aims(c, l.gun, l.shot.pos);
        if ((l.lit -= dt) <= 1e-9) {
          emit({ type: 'lampBurn', id: c.id, from: io.muzzle(c, l.gun, gun.to, new Vector3()), to: gun.to.clone() });
          sim.ordnance.shootDown(l.shot);
          l.shot = null;
          gun.on = false;
        }
      } else if (l.part.alive && !gun.on && c.burns <= 1e-9) free = true;
    }
    if ((c.look -= dt) > 1e-9) return;
    c.look = SHOOTS_DOWN.look;
    if (free && able) lookOut(c);
  }
  // What the lamp that looks out has found. Kept here, with one function for every look, so that a look makes nothing.
  const sight = { c: null, lamp: null, best: null, near: 0 };
  const sees = (o) => {
    const { c } = sight;
    if (o.kind !== 'missile' || !o.target || (o.target !== c && o.target.mount?.host !== c) || !hostile(c.side, o.side ?? sim.player.side)) return;
    const d = o.pos.distanceTo(c.flight.position);
    if (d >= sight.near || !io.clear(c, sight.lamp.gun, o.pos)) return;
    sight.best = o;
    sight.near = d;
  };
  /** The first lamp with nothing to do that sees a missile after it takes the nearest. */
  function lookOut(c) {
    const { arms } = c;
    sight.c = c;
    for (let i = 0; i < c.lamps.length; i++) {
      const l = c.lamps[i];
      if (!l.part.alive || arms.guns[l.gun].on) continue;
      sight.lamp = l;
      sight.best = null;
      sight.near = SHOOTS_DOWN.reach;
      sim.ordnance.forEachActive(sees);
      const { best } = sight;
      if (!best) continue;
      l.shot = best;
      l.serial = best.serial;
      l.lit = SHOOTS_DOWN.light;
      c.burns = SHOOTS_DOWN.every;
      arms.guns[l.gun].on = true;
      io.aims(c, l.gun, best.pos);
      return;
    }
  }

  /** Whether gun `i` of `c` has a line up, a missile lit, or a row, its spit or its rockets under way. */
  function busy(c, i) {
    for (let k = 0; k < c.arms.now.length; k++) if (c.arms.now[k].gun === i) return true;
    for (let k = 0; k < c.lamps.length; k++) if (c.lamps[k].gun === i && c.lamps[k].shot) return true;
    for (let k = 0; k < c.arms.lines.length; k++) if (c.arms.lines[k].ship.of === GUNS[i].name) return true;
    return false;
  }
  /** Gun `i` is doing nothing any more. */
  function still({ guns, row }, i) { guns[i].on = false; guns[i].lit = 0; if (row.gun === i) row.fill = 0; }
  /** Whether the lightning is on, and its thread not let go of: its nose's prongs stay parted. */
  const parts = (now) => { for (let i = 0; i < now.length; i++) if (now[i].name === 'lightning' && now[i].begun && !(now[i].lies && now[i].lines[0] && now[i].lines[0].phase !== 'follow')) return true; return false; };

  /** Whether a charge is due: it has made its other runs. */
  const owed = (c) => c.arms.runs >= STAGES[stageOf(c)].charges - 1 && rows.charge.can(c);
  /** Whom its next is at, of those it has something to begin at: one of yours by the shared rule, but a charge that is due at whom it flies round; with none of you to be had, the nearest of its other foes. */
  function markOf(c) {
    const may = (f) => { _mark.flight = f; return f.position.distanceTo(c.flight.position) < NEAR && io.ahead(c, f.position) && open(c, _mark).length > 0; };
    let mark = markFor(c, sim, 'great', { seen: world.sees(c), may, squad: true, mate: owed(c) && c.mark && c.mark !== sim.player && io.launches(c, c.mark, stageOf(c) > 0 ? FEELS : 0) ? c.mark : null }), near = NEAR;
    if (mark) return mark;
    world.foes((e) => {
      const d = e.flight.position.distanceTo(c.flight.position);
      if (d < near && may(e.flight)) [mark, near] = [e, d];
    });
    return mark;
  }
  /** Whether it has all that `o` takes: in its sector, still, and a gun for each. */
  function has(c, o) {
    if ((o.from ?? 0) > c.arms.sector) return false;
    for (let i = 0; i < o.parts.length; i++) {
      const row = rows[o.parts[i]];
      if ((row.from ?? 0) > c.arms.sector || !row.can(c)) return false;
      let n = 0;
      if (row.shares) for (let k = 0; k <= i; k++) if (rows[o.parts[k]].shares === row.shares) n++;
      if (n > 1 && io.left(c, row.shares) < n) return false;
    }
    return true;
  }
  /** How many together it still has, but for a charge with another: those it was `given`, or all. */
  function twos(c, given) { let n = 0; for (let i = 0; i < all.length; i++) if (all[i].parts.length > 1 && !all[i].charges && (!given || all[i].given) && has(c, all[i])) n++; return n; }
  /** Whether it still has any together, a charge with another among them. */
  function joins(c) { for (let i = 0; i < all.length; i++) if (all[i].parts.length > 1 && has(c, all[i])) return true; return false; }
  /** Whether it has anything left to fight with. */
  function armed(c) { for (let i = 0; i < all.length; i++) if (has(c, all[i])) return true; return false; }
  /** Whether `o` can be begun at `mark`, and be over before it glides no more. */
  function begins(c, o, mark) {
    if (!has(c, o) || c.fly.stay - c.fly.since < o.needs) return false;
    _taken.length = 0;
    for (let i = 0; i < o.parts.length; i++) if (!rows[o.parts[i]].at(c, mark, _taken, o.parts.length === 1, o.lies === o.parts[i], o.tell + i * o.apart - rows[o.parts[i]].tell)) return false;
    return true;
  }
  /** Puts into `_may` what may be begun at `mark` now of those together, or alone; with a charge in it or with none; only those it was `given`, or all. */
  function adds(c, mark, together, charges, given = false) {
    for (let i = 0; i < all.length; i++) {
      const o = all[i];
      if (o.parts.length > 1 === together && o.charges === charges && (!given || o.given) && begins(c, o, mark)) _may.push(o);
    }
  }
  /**
   * What may be begun at `mark` now (one list, filled anew at each asking): a charge that is due, before all else, with the lightning if some together are due and it can; those together when they are; one alone when not, or when none
   * together can be begun. In the last stage none is alone while it has any together: with none of the others to be begun it charges, due or not; and with none left at all, it does whatever it still has, the spit and the charge too.
   * With nothing at all to be begun there, it owes no more of its glide once that has lasted its least: it charges, or goes round again (see `step`).
   */
  function open(c, mark) {
    const { pairs } = STAGES[stageOf(c)], some = joins(c), due = pairs > 0 && c.arms.alone + 1 >= pairs && some, only = pairs === 1 && some;
    _may.length = 0;
    if (owed(c)) { if (due) adds(c, mark, true, true); if (!_may.length && !only) adds(c, mark, false, true); }
    if (!_may.length && due) adds(c, mark, true, false, twos(c, true) > 1);
    if (!_may.length && only) adds(c, mark, true, true);
    if (!_may.length && !only) adds(c, mark, false, false);
    if (!_may.length && !some && pairs === 1) adds(c, mark, false, true);
    return _may;
  }
  /** Your last harm from it is put down to the attack at you it came of: the last whose warning was over by then (the shock a hit leaves runs on into the next one's warning). */
  function notes({ id, arms: { tried } }) {
    const { by, at } = sim.hurtYou;
    if (by !== id) return;
    for (let i = tried.length - 1; i >= 0; i--) if (tried[i].from <= at) { tried[i].hurt = true; return; }
  }
  /** Whether its last PRESSES attacks at you did you no harm. */
  function unhurt({ arms: { tried } }) {
    if (tried.length < PRESSES) return false;
    for (let i = 0; i < tried.length; i++) if (tried[i].hurt) return false;
    return true;
  }
  /** What it does next at `mark`, by seed, in the last stage some `often`er than others, never the same twice running while it has another, nor at you, pressing, any of those that did nothing. */
  function next(c, mark) {
    const from = open(c, mark), again = from.findIndex((o) => o.key === c.arms.last);
    if (again >= 0 && from.length > 1) from.splice(again, 1);
    if (mark === sim.player && unhurt(c)) for (const { key } of c.arms.tried) { const i = from.findIndex((o) => o.key === key); if (i >= 0 && from.length > 1) from.splice(i, 1); }
    if (STAGES[stageOf(c)].pairs === 1) for (let i = from.length - 1; i >= 0; i--) for (let k = from[i].often ?? 1; k > 1; k--) from.push(from[i]);
    return rng.pick(from);
  }
  const attack = (name, mark, wait, mates, lies) => ({ name, mark, wait, mates, lies, strays: false, begun: false, struck: false, lines: [], shots: null, gun: -1, t: 0 });
  function begin(c, o, mark) {
    const { arms } = c;
    arms.last = o.key;
    arms.count++;
    arms.alone = o.parts.length > 1 ? 0 : arms.alone + 1;
    arms.yours = mark === sim.player;
    if (arms.yours) {
      if (arms.tried.length === PRESSES) arms.tried.shift();
      arms.tried.push({ key: o.key, from: sim.time + o.tell, hurt: false });
    }
    arms.now = o.parts.map((name, i) => attack(name, mark, o.tell + i * o.apart - rows[name].tell, o.parts.length - 1, o.lies === name));
    holdMark(c, 'great', sim.time);
    showsTill(c, 'great', sim.time + o.tell);
  }
  /** `a` is over, or called off: warned of and nothing fired, it says that it stops. */
  function ends(c, a) {
    if (a.begun && !a.struck) emit({ type: 'sheath', what: 'stops', attack: a.name, id: c.id, gun: a.gun, pos: c.flight.position.clone(), ...whose(a) });
  }
  /** Its ship turns to leave by its hull: what `a` has not fired yet is dropped, whatever it is. What its lamps burn and what flies goes on, and while it does, this is true (a charge's beams go out: it turns away). */
  function drops(a) {
    for (let i = 0; i < a.lines.length; i++) dropLines(sim.lines, a.lines[i].ship, a.lines[i]);
    return a.shots ? io.hunts(a) : a.lines.some((l) => sim.lines.includes(l));
  }
  /** Attack `a` of `c`'s a step on: false once it is over, or cannot be begun. */
  function goesOn(c, a, dt) {
    if (c.fly.leaving) return drops(a);
    const row = rows[a.name], able = row.when(c);
    if (!a.begun) {
      if (!able || !row.can(c) || (!row.loose && !a.mark.alive)) return false;
      if (a.wait > 1e-9 && (a.wait -= dt) > 1e-9) return true;
      _taken.length = 0;
      if (!row.at(c, a.mark, _taken, c.arms.now.length === 1, a.lies)) return (a.wait -= dt) > -LATE;
      a.begun = true;
      row.begin(c, a);
      if (a.gun >= 0) c.arms.guns[a.gun].on = true;
      const mate = mateOf(c, 'great');
      emit({ type: 'sheath', what: 'warns', attack: a.name, id: c.id, ...(mate && { mate: mate.id }), pos: c.flight.position.clone(), time: row.tell + (a.lies ? THREAD.hold - BOLT.hold : 0) });
    }
    return (a.shots || (row.can(c) && (able || a.lines.length > 0))) && row.step(c, a, dt); // (rockets once out need neither their gun nor the glide)
  }
  /** Its attack is over: how long it rests, by what is left of it now; `spare` of that it leaves out if it presses. */
  function over(c) {
    const { arms } = c, { pairs, rest } = STAGES[stageOf(c)];
    arms.rest = restAfter(c, 'great', pairs === 1 && !joins(c) ? FLOOR : rng.range(...rest), sim.time, arms.yours ? FLOOR : 0);
    spend(c, 'great');
    arms.spare = arms.yours ? Math.max(0, arms.rest - FLOOR) : 0;
  }

  /** It has fought since it first opened, all the while that whom it flies round is near enough to be fired at: its run in, and the time it is away from them, count for nothing. */
  function ages(c, dt) {
    const { arms, fly } = c;
    if (!fly.leaving && (arms.fought > 0 || glides(c)) && c.mark && c.mark.flight.position.distanceTo(c.flight.position) < NEAR) arms.fought += dt;
  }

  /** Whoever it may fire at is watched as they fly, for where they will be. */
  const watch = (e) => { if (e.alive !== false && !e.mount) fore.sees(e, sim.time); };

  return {
    /** Where whoever flies `f` will be in `t` s, into `out`. */
    foretold: (f, t, out) => fore.at(f, t, out),
    /** The guns of `c`, which has just come to sector `sector`: which of its weapons it has there. */
    fit(c, sector) {
      const gun = () => ({ on: false, lit: 0, to: new Vector3(), own: new Vector3() }); // `to`: what it is laid on; `own`: that on its own ship, as it last was clear
      c.arms = { sector, rest: FIRST, fought: 0, spare: 0, tried: [], last: null, count: 0, alone: 0, runs: 0, was: 'run', yours: false, now: ORDER, lines: [], guns: GUNS.map(gun), nose: gun(), row: { gun: -1, at: new Vector3(), across: new Vector3(), flies: 0, fill: 0, laid: false }, fan: { at: LANES.map(() => new Vector3()), laid: LANES.map(() => false) }, outs: [0, 1].map(() => ({ at: new Vector3(), free: false })), parts: false, pose: { act: 0, parted: 0, gone: [] } };
      c.lamps = LAMPS.map((i) => ({ gun: i, part: c.parts.find((p) => p.of === GUNS[i].name), lit: 0, shot: null, serial: 0 }));
      c.burns = 0; // s till a lamp may take a missile
    },
    /** Whether an attack under way still needs it open (rockets once out need neither their gun nor the glide). */
    fires(c) {
      for (let i = 0; i < c.arms.now.length; i++) if (!c.arms.now[i].shots) return true;
      return false;
    },
    step(c, dt) {
      const { arms, fly } = c, { pose } = arms, able = glides(c);
      watch(sim.player);
      for (let i = 0; i < sim.wing.length; i++) watch(sim.wing[i]);
      world.foes(watch);
      pose.act = fly.act;
      if (pose.gone.length !== c.gone.size) pose.gone = [...c.gone];
      pose.parted = Math.max(0, Math.min(1, pose.parted + (arms.parts ? dt : -dt) / BOLT.parts));
      let n = 0;
      for (let i = 0; i < arms.lines.length; i++) if (sim.lines.includes(arms.lines[i])) arms.lines[n++] = arms.lines[i];
      arms.lines.length = n;
      for (let i = 0; i < GUNS.length; i++) if (arms.guns[i].on && !busy(c, i)) still(arms, i);
      if (fly.state === 'run' && arms.was !== 'run') arms.runs = fly.charging ? 0 : arms.runs + 1;
      arms.was = fly.state;
      stepLamps(c, dt, able);
      ages(c, dt);
      notes(c);
      if (arms.now.length) {
        for (let i = 0; i < arms.now.length;) { if (goesOn(c, arms.now[i], dt)) i++; else ends(c, arms.now.splice(i, 1)[0]); }
        arms.parts = parts(arms.now);
        if (!arms.now.length) over(c);
        return;
      }
      arms.rest -= dt;
      if (arms.rest <= arms.spare && unhurt(c)) arms.rest = 0; // (asked only now: what it threw last may have landed since)
      if (arms.rest > 1e-9) return;
      arms.spare = 0;
      if (!able) return;
      let mark = markOf(c);
      if (!mark && STAGES[stageOf(c)].pairs === 1 && fly.since >= FLIGHT.least && armed(c)) {
        fly.owes = 0; // (it may charge now, whatever it owed)
        mark = markOf(c);
        if (!mark) fly.stay = 0;
      }
      if (mark) begin(c, next(c, mark), mark);
      else arms.rest = LOOKS;
    },
    /** It is broken, or gone: nothing of it fires on. */
    drop(c) {
      for (const a of c.arms.now) ends(c, a);
      for (const l of c.lamps) l.shot = null;
      c.arms.now = ORDER; c.arms.parts = false;
      for (let i = 0; i < GUNS.length; i++) still(c.arms, i);
    },
    stepShocks,
  };
}
