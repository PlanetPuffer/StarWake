// The Ghost's fight (docs/superpowers/specs/2026-12-24-ghost-boss-design.md): a dogfight. It hunts you and passes close by;
// takes your tail, and always ends by overshooting you, soft and in your sights; runs ahead of you for a while; and turns
// hard and slips aside on its boost, as you do. Every so often it goes dark: it drops torpedoes as it fades, coasts cold,
// kicking itself round behind or beside you, and shows itself again to fire a wall of shells with one gap in it. Hit it
// hard enough in there and it is forced out. Nothing that knows where it is tells you meanwhile: it is `hidden`. Out of a dark
// it comes as three: two false ghosts fly and fire beside it, and do no harm (ghostfalse.js).
// From its second phase, held under steady fire and with the boost for it, it jumps as your Phase blink does (JUMP): out
// beside or behind whom it is after, where a light has shown the place; and by a clock of its own, sooner the less hull it has
// left, three times running (TRIPLE). It fires as it lands. A hard hit as it gathers breaks the jump, and those to follow it.
// Its parts can be shot off it: each engine slows it and widens its turns, the nose halves its bursts and its walls, and
// each veil mast, out while it veils itself, makes its darks shorter; with none left it can never go dark again. A tail gun
// keeps you off its six, flares throw a missile off it, and from its second phase it leaves mines and brakes before you.
// Whom it is after is bossquarry.js's to say. What any ship flies and aims by is ai.js's, which hands it in (its HELM):
// that file imports this one. The world calls `fireGhost` for what it does in a step, and `noteGhostHit` for a hit on it.
import { Matrix4, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { BAY, BAY_HALF, NOSE_MOUTHS, TAIL_MOUTHS } from '../gen/warships/ghost.js';
import { stageOf } from './boss.js';
import { markFor, mateOf, pickGunMark, pointsAt, restAfter, spend } from './bossquarry.js';
import { forwardOf, rightOf, upOf } from './flight.js';
import { FALSE, createFalses, firesAlike, marksParts, splits } from './ghostfalse.js';

// Three figures are by phase.
export const GUN_TELL = 0.8;   // its nose guns glow this long before a burst (s)
export const FADE = 1;         // its veil takes this long to run down it
const VEIL = { first: 9, every: [13, 12, 8], boost: 85 }; // it fades so long into the fight, and so long after a strike; it has at least this much boost as it does
/** Dropped from its belly as it fades: the first at `at`, `gap` apart, thrown out by `out` and down by `down`. */
const TORPEDOES = { count: 4, at: 0.25, gap: 0.18, damage: 24, speed: 88, turn: 0.7, life: 9, out: 25, down: 18, off: [-1, 1, -0.4, 0.4] };
/**
 * The dark: over after `most`, a second less for each mast gone, and never under `floor`. It coasts at `speed`, its way bending by `curve` a second, and `kick`s itself round for so long, the next after `cold` (a
 * fifth either way): its way swings by `swing` a second, its speed changes by `push`. The last kick, `last` before the
 * end, turns it in on them at `slow`, and it strikes as soon as it has them ahead. Till then it kicks for a place `off`
 * them, behind and to one side at each of `spots` in turn (an angle off their tail, and how high).
 */
const DARK = { most: [6, 5, 3], floor: 1.6, speed: 100, slow: 55, curve: 0.6, kick: 0.45, cold: 1.7, swing: 3.6, push: 160, last: 1.7, turn: 2.5, off: 270, spots: [[0.35, 0.2], [0.7, -0.1], [0.2, 0.35]] };
/** Forced out: hit for `share` of its hull in one dark, from `from` in. It is stunned for `stun`, in which its clocks stand still; then soft for `soft` more, its masts up for `up`, its guns shut for `guns`. */
const FORCED = { share: 0.08, from: 2.5, stun: 2, soft: 2, up: 1, guns: 1 };
/** Out of the dark: it is lit and `soft` for `tell`, then fires a wall of shells; in its last phase another, `again` later. Then its nose guns rest. */
export const STRIKE = Object.freeze({ tell: 1.2, again: 0.9, speed: 50, guns: 1.3 });
/** Twelve shells in a round of thirteen places `wide` apart, one of them empty, laid at where its mark will be, `off` its nose at most. */
export const WALL = Object.freeze({ speed: 230, damage: 15, size: 2.6, life: 3.2, wide: 13, off: 0.5, gaps: [4, 1, 3, 2] });
/** The thirteen places: the middle, four round it, eight round them. */
const PLACES = [[0, 0], ...[0.5, 1.5, 2.5, 3.5].map((i) => [Math.cos((i * Math.PI) / 2), Math.sin((i * Math.PI) / 2)]), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [2 * Math.cos((i * Math.PI) / 4), 2 * Math.sin((i * Math.PI) / 4)])];
const SCANNED = 1;             // a scanner's pulse shows where it was in the dark for so long
/** Its nose guns: `shots`, `gap` apart, at `speed`, its mark within `reach` and `off` of its nose. They swing after it at `swing` a second, `cone` off the nose at most. */
export const GUNS = Object.freeze({ every: [3, 2, 2], shots: [12, 14, 14], gap: 0.09, speed: 330, damage: 6, life: 1.7, size: 0.6, reach: 420, off: 0.3, swing: 0.7, cone: 0.16 });
/** Out of a jump they fire hot: larger shots, which hurt more. */
export const HOT = Object.freeze({ ...GUNS, damage: 11, size: 0.9 });
/** Its tail gun, a small one: a panel slides back and it glows for `tell`, then `shots`, `gap` apart, at whoever is within `reach` and `cone` of dead astern. */
export const TAIL_GUN = Object.freeze({ tell: 0.7, every: [2.6, 2.2, 1.8], shots: 5, gap: 0.12, speed: 300, damage: 5, life: 1.4, size: 0.6, reach: 330, cone: 0.62 });
/** Its mines, from its second phase: one `every` so long as it runs with them `behind` it (a cosine) and `within`, and all through that phase's dark; `most` of them at once. The game's enemy mine otherwise (world.js). */
export const MINES = Object.freeze({ every: 0.9, most: 7, damage: 18, life: 14, drag: 0.3, behind: 0.4, within: 380 });
/** From its second phase, `after` so long of a run, with them `behind` it (a cosine) and `within`, and once it is soft no more: it brakes, for `time` at most, so they go by. */
const BRAKE = { after: 1.2, within: 230, behind: 0.7, time: 1.7, speed: 12 };
/** Flares, `every` so often at most, for a missile homing on it that is `near`. */
const FLARES = { first: 3, every: 9, near: 190, thrown: { count: 4, burn: 4, seek: 250 } };
/** Of its hull, what each part shot off tears away (world.js tearHull). */
export const GHOST_TEARS = 0.025;
/**
 * Its phase jump, from its second phase on. Pinned (hit for `share` of its hull in the last few seconds, in `steady` of the
 * SLOTS at least) and with `needs` of boost, it gathers for `tell`: hit for `breaks` of its hull in that, the jump is broken,
 * and it is stunned for `stun`, soft as long after and its guns `shut`. It lands `far` from where it was (least and most), at one of `spots`
 * round its mark (an angle off their tail, how high, how far from them), never within `near` of you or yours, going `speed`, and as it fires
 * no faster than `holds` once it is close; nothing hits it for `phased`. It is `soft` then, and its nose guns glow for `bursts` of theirs, one after another; its tail gun is shut for `tail`; `leaves` is all the boost it has, and none comes
 * back for `dry`; for `spent` it makes no hard turn, slips aside no more, takes no tail and does not fade. The next is `every` later, and a dark later, at least. Each engine it has lost leaves its tank smaller, so that takes it longer to fill.
 */
export const JUMP = { share: 0.05, steady: 3, needs: 50, tell: 0.7, breaks: 0.08, stun: 1.2, shut: 0.4, far: [200, 300], near: 90, spots: [[1.3, 0.1, 150], [0.6, 0.15, 135], [1.5, -0.1, 180], [0.9, 0.25, 140], [1.1, 0.2, 200], [0.4, 0.3, 190]], speed: 50, holds: 15, phased: 0.25, soft: 1.5, bursts: 2, tail: 1.2, leaves: 5, dry: 2, spent: 5, every: 19 };
/**
 * Three jumps running, from its second phase on: `first` so long into that (it does not fade for `before`, to have made them by then), then `every` so long after the last (as that phase
 * begins, and with no hull left: between them by the hull it has), out of a hunt, or a run it has been on for `runs` (it may brake in that), once it is soft for no longer than `soft`.
 * It needs no boost, and has no more than a jump leaves after them. Each has its light, and is broken as one alone is: that ends
 * the rest. They land by `spots` (as JUMP's: the first beside them, the second on their other side), the last where they look (`last`: so far `off`
 * that, `turns` round them from where it was at least, and `far` from them: `ahead`), all of them `far` from where it was. It stands where the last left it. After the first two its guns glow for `tell` and fire `shots`; after the last `bursts`, and it is soft for `ends`.
 */
export const TRIPLE = { first: 0.2, before: 6, every: [12, 6], jumps: 3, soft: 1.5, breaks: 0.15, far: [110, 420], runs: 2.6, tell: 0.6, shots: 14, bursts: 2, ends: 3, spots: [[[1.8, 0.1, 170], [2, -0.1, 180], [1.6, 0.25, 160]], [[2, 0.2, 170], [2.2, -0.1, 180], [1.8, 0.1, 165]]], last: { off: [0.3, 0.1, 0.45, 0], turns: 0.75, far: [250, 270, 260, 240] } };
const SLOTS = { count: 6, long: 0.5 }; // the fire it has taken lately, by the half second
const LOSES = 0.13;            // each engine gone: this share of its speed, boost and turn
const HUNT = { close: 75, most: 8, boost: 330, keeps: 25 }; // it passes them this near, or runs after so long; it boosts from farther off than this; behind them and near, it flies this much slower than they do
const PASS = 1.1;              // it is this long flying on past them
const RUN = { time: [4.2, 4.2, 0], speed: 40, weave: 0.35 }; // slower than you, so you close
const FLIP = { turn: 3, time: 1.4, cost: 35, every: [7, 6, 4.5], off: 1, within: 480 }; // a hard turn on turned nozzles: so many times its turn, its mark this far off its nose
const SLIP = { push: 78, cost: 40, pace: 3.4 }; // a slip out of a line of fire: a push across it, as it breaks that way
/** Who flies it, for its dodges: what wing.js createFlying makes `ship.flying` of (world.js, as it comes). */
export const GHOST_PILOT = Object.freeze([{ traits: { nerve: 0.5 }, habit: null }, () => ({ react: 0.7, press: 1, spread: 1, lead: 1 }), SLIP.pace]);
const HIT_HARD = { share: 0.035, time: 3 }; // one hit of this much of its hull, and it does not slip for so long
export const SOFT = Object.freeze({ times: 1.5, pass: 2, over: 2.5, strike: 3.2 }); // soft, heavy fire wears it down so many times as fast: for so long after a pass, after an overshoot, and as it comes out of the dark
/**
 * On their tail: `at` behind them and `up`, held there by `push`, no faster than `speed` and no slower than `floor`. It is
 * over after `most`; or with them slower than `slow` for `slowFor`; when its boost runs out, `work` a second as they turn
 * hard or boost; with them `loses` off; or it past them for `lost`. While it closes in, `finds` and `far`. The next comes no
 * sooner than `every`. It takes a tail as it comes back from a pass, or in a hunt once it has been behind them for
 * `after`, `within` this far. It has at least a `tank` of boost to start on.
 */
export const CHASE = Object.freeze({ at: 85, up: 36, push: 255, brake: 32, speed: 145, floor: 64, turn: 2.5, most: 4, slow: 46, slowFor: 0.7, work: 28, loses: 160, lost: 0.6, far: 420, finds: 2.4, every: 6, after: 0.6, within: 300, tank: 80 });
const OVER = { run: [4.5, 4.5, 4], ahead: 260, wide: 60 }; // an overshoot: how long it runs after, and where it flies to, ahead of them and to one side
const CLEAR = { flying: 60, veiled: 100, chasing: 70, chaseFrom: 110, from: 170, push: 520 }; // it slides aside from a way that would bring it nearer them than this
const BEHIND = 0.15;           // it is behind them once they look away from it by this much more than square on (a cosine)
const JUMPED = 2;               // its arrow blinks for so long after a jump
const JUMP_SAYS = 45;          // the comms tell of one no oftener than this
const SAYS = 20;               // the comms call a chase of yours no oftener than this

const UP = new Vector3(0, 1, 0);
const _way = new Vector3(), _a = new Vector3(), _b = new Vector3(), _miss = new Vector3(), _pull = new Vector3(), _turn = new Matrix4();
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const left = (ship, role) => ship.parts.reduce((n, p) => n + (p.alive && p.role === role ? 1 : 0), 0);
/** What its engines still give it of its speed and turn. */
const drives = (ship) => 1 - LOSES * (3 - left(ship, 'drive'));

/** Its mind as it arrives. */
export const createGhost = () => ({
  mode: 'hunt', t: 0,        // hunt, pass, chase, over (an overshoot), run, jump, landed (out of one, firing), fade, dark or strike, and for how long
  side: 1,                   // which way it goes round next
  veil: VEIL.first,          // seconds till it fades
  gun: 1.5, lay: 0, burst: 0, next: 0, shot: 0, point: new Vector3(), // its nose guns: till they may fire, warming, shots left of a burst, till the next, which it is, and where they point
  phase: 0, broken: false,   // the phase it was last seen in, and whether an EMP has broken its veil
  torpedoes: 0,              // how many it has dropped in this fade
  blast: { sweep: 0, most: 0 }, // the last blast that hit it, and the most of that yet
  pin: { hits: new Array(SLOTS.count).fill(0), slot: 0 }, // the fire it has taken lately, and the slot it is in
  jump: { next: TRIPLE.first, left: 0, made: 0, triple: false, bursts: 0, rest: 0, done: false, spent: 0, harm: 0, count: 0, spots: [], at: new Vector3(), phased: -Infinity, landed: -Infinity, said: -Infinity }, // its phase jump: till its next three, how many jumps are yet to come and how many it has made since it first gathered, whether they are the three, and the bursts it has yet to fire where it landed; till it may make one alone, and whether it has made one since its last dark; how long nothing gives it boost; what it was hit for as it gathers; how many so far; where it may land, and where it will; till when no hit lands on it, when it last landed, and when the comms last said so
  dark: { side: 1, phase: 0, cold: 0, kicks: 0, turnsIn: false, harm: 0, way: new Vector3(), bends: new Vector3() }, // this dark: which side of them it is for, the phase it began in, till the next kick, how many it has made, whether it has turned in, what it has been hit for, the way of a kick, and what its way bends about
  fades: 0, strikes: 0, walls: 1, fired: 0, // how many of each so far; how many walls this strike has, and has fired
  tell: STRIKE.tell,         // how long this strike's warning is
  falses: createFalses(),    // its false ghosts (ghostfalse.js)…
  mark: null,                // …and whom it is after now
  lifts: false,              // whether this strike is out from under its veil, or was in plain sight all along
  scan: 0, scanned: { at: -Infinity, pos: new Vector3() }, // a scanner's pulse, as it was last step, and when and where one last found it in the dark
  soft: 0, steady: 0,        // soft, or hit too hard to slip, for so long yet
  flip: 0, flipRest: 3,      // a hard turn: how much of it is left, and till the next
  dodge: 0,                  // which of its dodges (wing.js) it last slipped aside in
  behind: 0,                 // how long it has been behind them
  rear: { rest: 1, lay: 0, left: 0, next: 0, called: false }, // its tail gun: till it may fire, warming, shots left and till the next, and whether the comms have said it has one
  mine: 0, brake: 0, flares: FLARES.first, // till its next mine; how long it brakes yet; till it may throw flares
  passes: 0, snaps: false,   // whether it turns back in at once after this pass
  runs: 0,                   // how long this run is
  tail: { rest: 0, on: false, called: false, near: false, lost: 0, slow: 0, work: 0, way: new Vector3() }, // its chase: till the next; whether it is behind them now, and that has been said; whether it has closed in; and how they have flown since
  said: -Infinity,           // when the comms last called one
  up: 0, tailLit: 0, kick: 0, struck: -Infinity, // for how it looks: its masts up for so long yet, its tail gun's light, a kick in the dark, when a shot last landed on it
  did: [],                   // what it did this step, for the world: see fireGhost
  rng: null, staying: null,  // its own draws; its hull's knee and free share as it arrived
});

/** In the dark its engines are cold: its way is its own, whichever way it points. */
const COASTS = { maxSpeed: 160, alignRate: 0.001 };
const flown = {};
/** The flight it flies by now, of its role's, `base`. Read it at once: the next call writes over it. */
export function ghostFlight(ship, base) {
  const { mode, flip, lay, burst } = ship.ai, k = drives(ship);
  const turn = k * (stageOf(ship) === 3 ? 1.12 : 1) * (flip > 0 ? FLIP.turn : mode === 'chase' ? CHASE.turn : mode === 'dark' ? DARK.turn : mode === 'landed' ? 1 : lay > 0 || burst > 0 || mode === 'strike' ? 0.6 : 1);
  Object.assign(flown, base);
  flown.maxSpeed *= k;
  flown.boostSpeed *= k;
  flown.boostMax *= k;
  flown.pitchRate *= turn;
  flown.yawRate *= turn;
  if (mode === 'dark') Object.assign(flown, COASTS);
  return flown;
}

/** What it makes of its mark this step, for all below: `mark` whom it may fire at (null: nobody), `q` the flight it goes by; the way `to` them, `dist` off; the `aim` that leads them, `off` its `nose`; `theirs`, the way they point; `behind`, how far astern of it they are (1: dead astern), and `astern`, it of them; `from`, where it is; `lead`, ai.js's leadTarget. */
const now = { mark: null, q: null, to: new Vector3(), dist: 0, aim: new Vector3(), off: 0, nose: new Vector3(), theirs: new Vector3(), speed: 0, behind: 0, astern: 0, phase: 0, from: null, flight: null, lead: null };

function look(ship, sim, { ROLE_STATS, attackAim, leadTarget, visible }) {
  const { ai, flight: f } = ship;
  now.phase = stageOf(ship) - 1;
  now.flight = ghostFlight(ship, ROLE_STATS.ghost.flight);
  const attack = VEILED.has(ai.mode) ? 'strike' : 'chase'; // a mark each: one from the hunt to the overshoot, one from the fade to the strike
  now.mark = markFor(ship, sim, attack, { seen: visible(sim, ship), may: (q) => q.position.distanceTo(f.position) < 900, held: ai.mode === 'strike' || ai.mode === 'chase' || ai.mode === 'over' || JUMPS.has(ai.mode) || (ai.mode === 'hunt' && ai.t > 0.1) });
  ai.mark = now.mark;
  const q = now.q = now.mark?.flight ?? attackAim(ship, sim, attack);
  now.to.copy(q.position).sub(f.position);
  now.dist = Math.max(1, now.to.length());
  now.speed = q.velocity.length();
  forwardOf(f.quaternion, now.nose);
  if (q.quaternion) forwardOf(q.quaternion, now.theirs);
  else now.theirs.set(0, 0, -1);
  if (!leadTarget(f.position, q.position, _a.copy(q.velocity).sub(f.velocity), GUNS.speed, now.aim)) now.aim.copy(q.position);
  now.aim.sub(f.position).normalize();
  now.off = now.nose.angleTo(now.aim);
  now.from = f.position;
  now.lead = leadTarget;
  now.behind = -now.to.dot(now.nose) / now.dist;
  now.astern = now.to.dot(now.theirs) / now.dist;
}

function go(ai, mode) {
  ai.mode = mode;
  ai.t = 0;
}
const lets = (ai) => { ai.lay = ai.burst = 0; }; // its guns, short of their burst
/** A time of its own, a tenth either way of `t`: no two of its fights are alike. */
const some = (ai, t) => t * ai.rng.range(0.9, 1.1);

/** Its nose guns: they glow, then fire a burst that swings after their mark no faster than GUNS.swing. */
function guns(ship, dt) {
  const { ai } = ship;
  if (!now.mark) return lets(ai);
  if (ai.lay > 0) {
    ai.lay -= dt;
    if (ai.lay > 0) return;
    ai.burst = ai.mode === 'landed' && ai.jump.left > 0 ? TRIPLE.shots : GUNS.shots[now.phase];
    ai.next = 0;
    ai.point.copy(now.aim);
  } else if (ai.burst <= 0) {
    if (ai.gun <= 0 && now.dist < GUNS.reach && now.off < GUNS.off) ai.lay = GUN_TELL;
    return;
  }
  const o = ai.point.angleTo(now.aim);
  if (o > 1e-4) ai.point.lerp(now.aim, Math.min(1, (GUNS.swing * dt) / o)).normalize();
  for (ai.next -= dt; ai.next <= 0 && ai.burst > 0; ai.next += GUNS.gap) {
    ai.burst--;
    ai.shot++;
    if (ai.shot % 2 && left(ship, 'nose') === 0) continue;
    const wide = now.nose.angleTo(ai.point), dir = ai.point.clone();
    if (wide > GUNS.cone) dir.lerp(now.nose, 1 - GUNS.cone / wide).normalize();
    ai.did.push({ what: 'shot', dir, mouth: ai.shot % NOSE_MOUTHS.length, gun: ai.mode === 'landed' ? HOT : GUNS });
  }
  if (ai.burst === 0) ai.gun = GUNS.every[now.phase];
}

/** It runs ahead of them for `time`. */
function runs(ai, time) {
  ai.runs = time;
  ai.brake = 0;
  go(ai, 'run');
}

/** It has gone by them: it draws clear, and `snaps` round again or runs. */
function passes(ship) {
  const { ai } = ship;
  lets(ai);
  ai.passes++;
  ai.snaps = now.phase === 2 || ai.tail.rest <= 0 || ai.passes % 2 === 1;
  ai.soft = Math.max(ai.soft, SOFT.pass);
  if (!ai.snaps) ai.steady = Math.max(ai.steady, 1.6);
  spend(ship, 'chase');
  go(ai, 'pass');
}

/** Whether `q` is where its tail gun can fire at. */
function astern(q) {
  const d = _b.copy(q.position).sub(now.from).length();
  return d < TAIL_GUN.reach && -_b.dot(now.nose) > Math.cos(TAIL_GUN.cone) * d;
}

/** Its tail gun, on whoever sits behind it: small, so at whoever is hurting it. Silent while it veils itself, and while an EMP has it. */
function tailGun(ship, sim, dt) {
  const { ai } = ship, { rear } = ai, gun = ship.parts.find((p) => p.role === 'tailgun'), T = TAIL_GUN;
  rear.rest = Math.max(0, rear.rest - dt);
  if (!gun.alive || gun.stun > 0 || VEILED.has(ai.mode) || JUMPS.has(ai.mode)) rear.lay = rear.left = 0;
  else {
    pickGunMark(gun, ship, sim, dt, astern);
    const { player } = sim, q = gun.ai.quarry?.flight ?? (player.alive && !player.unseen ? player.flight : null), on = q !== null && astern(q);
    if (rear.lay > 0) {
      rear.lay -= dt;
      if (rear.lay <= 0) Object.assign(rear, { left: T.shots, next: 0 });
    } else if (rear.left > 0) {
      rear.next -= dt;
      if (rear.next <= 0) {
        rear.next += T.gap;
        rear.left--;
        if (on) ai.did.push({ what: 'tailShot', q, mouth: rear.left % TAIL_MOUTHS.length });
        if (rear.left === 0) rear.rest = T.every[now.phase];
      }
    } else if (rear.rest <= 0 && on) {
      rear.lay = T.tell;
      if (!gun.ai.quarry && !rear.called) {
        rear.called = true;
        ai.did.push({ what: 'tail' });
      }
    }
  }
  const lit = rear.lay > 0 || rear.left > 0 ? 1 : 0; // its panel opens as it warms, and shuts behind it
  ai.tailLit += clamp(lit - ai.tailLit, -dt / 0.4, dt / (0.6 * T.tell));
}

/** A mine behind it, every so often. */
function mines({ ai }, dt) {
  ai.mine -= dt;
  if (ai.mine > 0) return;
  ai.mine = MINES.every;
  ai.did.push({ what: 'mine' });
}

/** Whether `o`, a missile or a homing shot, is after it or a part of it. */
const homesOn = (o, ship) => o.target !== null && (o.target === ship || o.target.mount?.host === ship);
/** Whether a missile of theirs homes on it or a part of it, near it. */
function hunted(ship, sim) {
  let yes = false;
  sim.ordnance.forEachActive((o) => { yes ||= o.kind === 'missile' && o.owner !== 'enemy' && homesOn(o, ship) && o.pos.distanceTo(ship.flight.position) < FLARES.near; });
  return yes;
}

/** Whether it may take their tail now. */
const mayChase = ({ ai }) => now.mark !== null && ai.tail.rest <= 0 && ai.jump.spent <= 0;
/** It takes their tail. */
function takes(ship) {
  const { ai, flight: f } = ship;
  Object.assign(ai.tail, { on: false, called: false, near: false, lost: 0, slow: 0, work: 0 });
  ai.tail.way.copy(now.theirs);
  f.boost = Math.max(f.boost, CHASE.tank);
  ai.gun = Math.min(ai.gun, 0.3);
  go(ai, 'chase');
}

/** It is behind them: once a chase, that is told. */
function calls(ship, sim) {
  const { ai } = ship, mate = mateOf(ship, 'chase');
  ai.tail.called = true;
  if (mate) ai.did.push({ what: 'chase', mate: mate.id });
  else if (sim.time - ai.said >= SAYS) {
    ai.did.push({ what: 'chase', first: ai.said === -Infinity });
    ai.said = sim.time;
  }
}

/** Whether it holds its place on their tail no longer, `dt` on. */
function shaken(ship, dt) {
  const { ai, flight: f } = ship, { tail } = ai;
  const past = now.astern < (tail.near ? 0 : -0.2);
  if (now.dist < 130 && !past) tail.near = true;
  tail.lost = past ? tail.lost + dt : 0;
  tail.on = now.mark !== null && now.astern > BEHIND;
  tail.slow = tail.near && now.dist < 110 && now.q.velocity.dot(now.theirs) < CHASE.slow ? tail.slow + dt : 0;
  return !now.mark || ai.t > CHASE.most || f.boost <= 5 || now.dist > (tail.near ? CHASE.loses : CHASE.far) || tail.lost > (tail.near ? CHASE.lost : CHASE.finds) || tail.slow > CHASE.slowFor;
}

/** Slide behind them on its turned engines, as far as its push goes. */
function slides(ship, dt) {
  const { ai: { tail }, flight: f } = ship, k = drives(ship), push = CHASE.push * k * dt;
  // How hard they work it: a hard turn, or a boost, burns its own boost out.
  const turning = now.theirs.angleTo(tail.way) / dt, works = now.speed > 129 ? 1.7 : clamp((turning - 0.8) / 0.6, 0, 1);
  tail.way.copy(now.theirs);
  tail.work += (works - tail.work) * Math.min(1, 4 * dt);
  f.refillTimer = 0.5; // nothing comes back into the tank meanwhile
  if (tail.near) f.boost = Math.max(0, f.boost - CHASE.work * tail.work * dt);
  _pull.copy(now.q.position).addScaledVector(now.theirs, -CHASE.at).addScaledVector(now.q.quaternion ? upOf(now.q.quaternion, _b) : UP, CHASE.up)
    .sub(f.position).multiplyScalar(1.6).add(now.q.velocity).clampLength(0, CHASE.speed * k).sub(f.velocity);
  const along = _pull.dot(now.nose);
  if (along < 0) _pull.addScaledVector(now.nose, -along); // it slows no faster than its brakes, nor under its least
  _pull.clampLength(0, push);
  if (along < 0 && f.velocity.dot(now.nose) > CHASE.floor) _pull.addScaledVector(now.nose, Math.max(along, -CHASE.brake * dt));
  f.velocity.add(_pull);
}

/** Its masts go up, its guns fall silent and its veil runs down it. */
function fades(ship) {
  const { ai, flight: f } = ship;
  lets(ai);
  ai.fades++;
  ai.torpedoes = 0;
  ai.dark.side *= -1;
  ai.did.push({ what: 'fade', first: ai.fades === 1 });
  f.boost = Math.max(f.boost, VEIL.boost);
  go(ai, 'fade');
}

function goesDark({ ai }) {
  Object.assign(ai.dark, { phase: now.phase, cold: 0, kicks: 0, turnsIn: false, harm: 0 });
  ai.kick = 0;
  go(ai, 'dark');
}

/** Where it would strike from: behind them and to one side, another place each time. */
function place({ ai }, out) {
  const { q, theirs } = now, [angle, high] = DARK.spots[ai.fades % DARK.spots.length], turn = angle * ai.dark.side;
  out.copy(theirs).multiplyScalar(-Math.cos(turn));
  if (q.quaternion) out.addScaledVector(rightOf(q.quaternion, _b), Math.sin(turn)).addScaledVector(upOf(q.quaternion, _b), high);
  return out.normalize().multiplyScalar(DARK.off).add(q.position);
}

/** A kick of its cold engines sets out: the first aside from the way it was seen to go, the next for the place it means to strike from, the `last` in on them. */
function kicks(ship, last) {
  const { ai, flight: f } = ship, { dark } = ai, { way } = dark;
  if (dark.kicks++ === 0) {
    way.copy(f.velocity).cross(now.to);
    if (way.lengthSq() < 1e-4) upOf(f.quaternion, way);
    way.normalize().multiplyScalar(dark.side).addScaledVector(now.nose, 0.35).normalize();
  } else {
    dark.turnsIn ||= last;
    if (dark.turnsIn) way.copy(now.aim);
    else place(ship, way).sub(f.position).normalize();
  }
  ai.kick = DARK.kick;
  dark.cold = DARK.cold * ai.rng.range(0.8, 1.2);
}

/** The kick swings its way round, and as it ends its way bends about an axis of its own. */
function burns(ship, dt) {
  const { ai, flight: f } = ship, { dark } = ai, v = f.velocity, speed = v.length();
  ai.kick = Math.max(0, ai.kick - dt);
  _way.copy(v).divideScalar(speed || 1);
  const o = _way.angleTo(dark.way), want = dark.turnsIn ? DARK.slow : DARK.speed * drives(ship);
  if (o > 1e-3) _way.lerp(dark.way, Math.min(1, (DARK.swing * dt) / o)).normalize();
  v.copy(_way).multiplyScalar(speed + clamp(want - speed, -DARK.push * dt, DARK.push * dt));
  if (ai.kick === 0) dark.bends.set(ai.rng.range(-1, 1), ai.rng.range(-1, 1), ai.rng.range(-1, 1)).cross(v).normalize();
}

/** It shows itself, lit and soft, and turns in on them. */
function strikes(ship) {
  const { ai } = ship;
  lets(ai);
  ai.kick = 0;
  ai.strikes++;
  ai.walls = now.phase === 2 ? 2 : 1;
  ai.fired = 0;
  ai.lifts = ai.mode !== 'hunt';
  const three = ai.mode === 'dark' && now.mark !== null;
  ai.tell = three ? FALSE.tell : STRIKE.tell;
  if (three) ai.did.push({ what: 'splits', mark: now.mark });
  ai.veil = some(ai, VEIL.every[now.phase]) + ai.tell;
  ai.soft = Math.max(ai.soft, SOFT.strike);
  ai.jump.done = false;
  go(ai, 'strike');
}

/** A wall of shells, laid at where its mark will be as they come. */
function fires(ship) {
  const { ai, flight: f } = ship, { q } = now;
  if (!now.mark) return;
  if (!now.lead(f.position, q.position, _a.copy(q.velocity).sub(f.velocity), WALL.speed, _b)) _b.copy(q.position);
  const far = _b.sub(f.position).length(), dir = _b.divideScalar(far || 1).clone(), off = now.nose.angleTo(dir);
  if (off > WALL.off) dir.copy(now.nose).lerp(_b, WALL.off / off).normalize();
  ai.did.push({ what: 'wall', dir, far, gap: WALL.gaps[(ai.strikes + 2 * ai.fired) % WALL.gaps.length], half: left(ship, 'nose') === 0 });
}

/** Its veil is broken: it is there, stunned, and soft. */
function forcedOut(ship) {
  const { ai } = ship;
  Object.assign(ai, { broken: false, kick: 0, up: FORCED.up, soft: FORCED.soft, steady: FORCED.soft, veil: some(ai, VEIL.every[now.phase]), gun: FORCED.guns });
  ship.stun = FORCED.stun;
  ai.did.push({ what: 'forced' });
  ai.jump.done = false;
  spend(ship, 'strike');
  go(ai, 'hunt');
}

/** The fire it has taken, by `time`: what is older than the SLOTS go back is forgotten. */
function forgets({ pin }, time) {
  const slot = Math.floor(time / SLOTS.long);
  for (let s = Math.max(pin.slot + 1, slot - SLOTS.count + 1); s <= slot; s++) pin.hits[s % SLOTS.count] = 0;
  pin.slot = slot;
}

/** Whether Ghost `ship` is held under steady fire. */
export function pinned({ ai: { pin }, dmg }) {
  let sum = 0, slots = 0;
  for (const h of pin.hits) {
    sum += h;
    if (h > 0) slots++;
  }
  return slots >= JUMP.steady && sum >= JUMP.share * dmg.hullMax;
}

/** Whether it wants but for the boost to jump, pinned as it is: it keeps what it has for that, and does not slip aside. */
const wantsJump = (ship) => ship.ai.phase > 0 && !ship.ai.jump.done && ship.ai.jump.rest <= 0 && pinned(ship);

/** It gathers to jump: by its clock three times running, or once, pinned and with the boost for it. */
function gathers(ship) {
  const { ai, flight: f } = ship, { jump } = ai;
  if (!now.mark || (ai.mode !== 'hunt' && ai.mode !== 'run')) return;
  const triple = jump.next <= 0 && ai.soft <= TRIPLE.soft && ai.lay <= 0 && ai.burst <= 0 && ai.brake <= 0 && (ai.mode === 'hunt' || ai.t > TRIPLE.runs);
  if (!triple && (ai.soft > 0 || f.boost < JUMP.needs || !wantsJump(ship))) return;
  jump.triple = triple;
  jump.left = triple ? TRIPLE.jumps : 1;
  jump.made = 0;
  ai.brake = ai.flip = 0;
  lets(ai);
  if (!seeks(ship)) letsBe(ship, 0.3); // too far off them, or too near: soon again
}

/** The jump it was to make is not to be, nor those after it: it may try again in `soon`; three it has begun, no sooner than after three made. */
function letsBe(ship, soon) {
  const { ai } = ship, { jump } = ai;
  jump[jump.triple ? 'next' : 'rest'] = jump.triple && jump.made > 0 ? tripleRest(ship) : soon;
  jump.left = 0;
  if (ai.mode !== 'run') go(ai, 'hunt');
}

/** The last of its three: where they look as it comes. They are turning from the way they point to it, so it is short of that, on the way there from where it is, and `turns` round them from that at least; `side` and `up`, which way, with it dead ahead of them. */
function ahead({ to, dist, theirs }, side, up, offers) {
  const { off, turns, far } = TRIPLE.last, seen = to.clone().divideScalar(-dist), wide = seen.angleTo(theirs), axis = seen.clone().cross(theirs);
  if (wide < 0.1) axis.copy(up).multiplyScalar(side);
  axis.normalize();
  for (const way of [1, -1]) off.forEach((o, i) => offers(seen.clone().applyAxisAngle(axis, way * Math.max(turns, wide - o)), far[i]));
}

/** The next of its jumps: the places round its mark it could reach are the world's to choose among (`opens`). Whether there are any. */
function seeks(ship) {
  const { ai, flight: f } = ship, { jump } = ai, { q, theirs } = now, nth = TRIPLE.jumps - jump.left;
  const [least, most] = jump.triple ? TRIPLE.far : JUMP.far, spots = jump.triple ? TRIPLE.spots[nth] : JUMP.spots, side = jump.triple && nth === 1 ? -ai.side : ai.side;
  jump.spots.length = 0;
  const soon = _a.copy(q.position).addScaledVector(q.velocity, JUMP.tell), from = _miss.copy(f.position).addScaledVector(f.velocity, JUMP.tell);
  const right = q.quaternion ? rightOf(q.quaternion, _b) : _b.crossVectors(theirs, UP).normalize(), up = q.quaternion ? upOf(q.quaternion, _pull) : UP;
  const offers = (p, far) => {
    const d = p.normalize().multiplyScalar(far).add(soon).distanceTo(from);
    if (d >= least && d <= most) jump.spots.push(p);
  };
  if (jump.triple && nth === TRIPLE.jumps - 1) ahead(now, side, up, offers);
  else for (const way of [side, -side]) {
    for (let i = 0; i < spots.length; i++) {
      const [turn, high, far] = spots[(i + jump.count) % spots.length];
      offers(theirs.clone().multiplyScalar(-Math.cos(turn)).addScaledVector(right, way * Math.sin(turn)).addScaledVector(up, high), far);
    }
  }
  if (jump.spots.length === 0) return false;
  jump.left--;
  jump.harm = 0;
  ai.did.push({ what: 'opens' });
  go(ai, 'jump');
  return true;
}

/** How long till its next three jumps: the sooner, the less of its hull is left. */
const tripleRest = ({ ai, dmg }) => some(ai, TRIPLE.every[1] + (TRIPLE.every[0] - TRIPLE.every[1]) * clamp(dmg.hull / (0.6 * dmg.hullMax), 0, 1));

/** Its last jump made, or one broken: its tank is spent on it. */
function spends(ship) {
  const { ai, flight: f } = ship;
  f.boost = JUMP.leaves;
  f.refillTimer = JUMP.dry;
  ai.pin.hits.fill(0);
  if (ai.jump.triple) ai.jump.next = tripleRest(ship);
  Object.assign(ai.jump, { left: 0, rest: JUMP.every, done: true, spent: JUMP.spent });
}

/** Its jump broken: it is where it was, stunned, then soft. */
function broken(ship) {
  const { ai } = ship;
  spends(ship);
  Object.assign(ai, { broken: false, soft: JUMP.stun, steady: JUMP.stun, veil: Math.max(ai.veil, JUMP.spent), gun: JUMP.shut });
  ship.stun = JUMP.stun;
  ai.did.push({ what: 'broken' });
  go(ai, 'hunt');
}

/** What it flies in each mode this step: its controls, by `fly(way, speed, boost)`. Each may go on to another mode. */
const MODES = {
  /** Round onto them, matching their speed, until it passes them by, or finds itself behind them. */
  hunt(ship, sim, dt, fly) {
    const { ai, flight: f } = ship, { q, dist, aim, off, speed, astern } = now;
    if (ai.flip > 0) return { ...fly(aim, 25), brake: f.velocity.length() > 35 };
    const behindThem = astern > BEHIND, want = speed + clamp((dist - 150) * 0.5, -20, 70), idle = ai.lay <= 0 && ai.burst <= 0;
    const c = behindThem && dist < 150 ? fly(aim, Math.max(14, speed - HUNT.keeps)) : fly(aim, Math.max(35, want), off < 0.5 && (dist > HUNT.boost || (dist > 190 && want > now.flight.maxSpeed)));
    const closing = (f.velocity.dot(now.to) - q.velocity.dot(now.to)) / dist;
    if ((dist < HUNT.close && !(behindThem && dist > 45 && closing < 35)) || (now.behind > 0.2 && dist < 180 && ai.t > 2.5) || (idle && dist < 110 && ai.t > 6)) {
      passes(ship);
      return c;
    }
    if (idle && ai.veil <= 0) {
      spend(ship, 'chase');
      if (left(ship, 'veilmast') > 0) fades(ship);
      else strikes(ship); // in plain sight
    } else if (idle && ai.behind > CHASE.after && mayChase(ship) && dist < CHASE.within && off < 0.6 && ai.veil > 3) takes(ship);
    else if (idle && ai.t > HUNT.most && RUN.time[now.phase] > 0) {
      spend(ship, 'chase');
      ai.side = -ai.side;
      runs(ai, RUN.time[now.phase]);
    } else guns(ship, dt);
    return c;
  },

  pass(ship, sim, dt, fly) {
    const { ai, flight: f } = ship;
    const c = fly(_way.copy(now.to).multiplyScalar(-0.5 / now.dist).add(now.nose).normalize(), now.flight.maxSpeed, ai.snaps && ai.t < 0.4);
    if (ai.snaps && ai.t > 0.6 && now.behind > 0.2) {
      ai.flipRest = 0;
      if (mayChase(ship)) takes(ship);
      else {
        if (ai.jump.spent <= 0) f.boost = Math.max(f.boost, FLIP.cost);
        ai.gun = Math.min(ai.gun, 0.3);
        go(ai, 'hunt');
      }
    } else if (ai.t > PASS) {
      ai.side = -ai.side;
      if (RUN.time[now.phase] > 0) runs(ai, RUN.time[now.phase]);
      else go(ai, 'hunt');
    }
    return c;
  },

  /** On their tail: whatever they do, it goes past them in the end. */
  chase(ship, sim, dt, fly) {
    const { ai } = ship, c = { ...fly(now.aim, 60), throttle: 1 };
    if (ai.t <= dt && (!now.mark || now.dist > CHASE.far)) { // out of a strike at another: this one is nowhere near
      go(ai, 'hunt');
      return c;
    }
    slides(ship, dt);
    guns(ship, dt);
    if (shaken(ship, dt)) {
      ai.tail.rest = restAfter(ship, 'chase', some(ai, CHASE.every), sim.time); // a wingman's does not use up yours
      ai.tail.on = false;
      ai.soft = SOFT.over;
      lets(ai);
      go(ai, 'over');
    } else if (ai.tail.on && !ai.tail.called) calls(ship, sim);
    return c;
  },

  /** Out past them, close by and in plain sight, soft from there. */
  over(ship, sim, dt, fly) {
    const { ai, flight: f } = ship, { q } = now, up = now.dist < 100 && now.astern > 0 ? 260 : CHASE.up; // from right behind them, over them
    _way.copy(q.position).addScaledVector(now.theirs, OVER.ahead);
    if (q.quaternion) _way.addScaledVector(rightOf(q.quaternion, _a), OVER.wide * ai.side).addScaledVector(upOf(q.quaternion, _a), up);
    ai.soft = Math.max(ai.soft, SOFT.over);
    ai.steady = Math.max(ai.steady, 2);
    if (ai.t > 0.5 && (now.astern * now.dist < -60 || ai.t > 3)) {
      spend(ship, 'chase');
      runs(ai, some(ai, OVER.run[now.phase]));
    }
    return fly(_way.sub(f.position).normalize(), now.flight.maxSpeed, true);
  },

  /** Away ahead of them, weaving, slow enough to be caught. */
  run(ship, sim, dt, fly) {
    const { ai, flight: f } = ship;
    _way.copy(now.to).divideScalar(-now.dist).lerp(now.nose, 0.55).addScaledVector(rightOf(f.quaternion, _a), Math.sin(ai.t * 1.5) * 0.9 * ai.side * RUN.weave).addScaledVector(upOf(f.quaternion, _a), 0.3 * Math.cos(ai.t * 1.1));
    if (ai.brake > 0) {
      ai.brake -= dt;
      if (ai.brake <= 0 || now.mark === null || now.behind < -0.3) { // they have gone by, or out of its sight
        ai.brake = 0;
        ai.gun = Math.min(ai.gun, 0);
        go(ai, 'hunt');
      }
      return { ...fly(now.nose, BRAKE.speed), throttle: -1, brake: true };
    }
    const c = fly(_way.normalize(), RUN.speed);
    const chased = now.phase > 0 && now.mark !== null;
    if (chased && now.behind > MINES.behind && now.dist < MINES.within) mines(ship, dt);
    if (chased && ai.t > BRAKE.after && ai.soft <= 0 && now.behind > BRAKE.behind && now.dist < BRAKE.within) {
      ai.brake = BRAKE.time;
      return c;
    }
    if (ai.t > ai.runs) go(ai, 'hunt');
    else if (ai.veil <= 0 && ai.t > 1 && left(ship, 'veilmast') > 0) fades(ship);
    return c;
  },

  /** Straight on, silent, till it jumps. */
  jump(ship, sim, dt, fly) {
    const { ai } = ship;
    if (ai.broken || ai.jump.harm >= (ai.jump.triple ? TRIPLE : JUMP).breaks * ship.dmg.hullMax) broken(ship);
    else if (ai.t >= JUMP.tell) ai.did.push({ what: 'jumps' });
    return fly(now.nose, now.flight.maxSpeed);
  },

  /** Out of a jump, slow and turning in on them: its guns fire, and it is off again, or done. */
  landed(ship, sim, dt, fly) {
    const { ai } = ship, { jump } = ai;
    guns(ship, dt);
    if (ai.lay <= 0 && ai.burst <= 0) {
      if (now.mark && --jump.bursts > 0) ai.lay = GUN_TELL;
      else if (jump.left <= 0) go(ai, 'hunt');
      else if (!now.mark || !seeks(ship)) letsBe(ship, 1);
    }
    return fly(now.aim, now.dist > JUMP.near + 60 && !(jump.triple && jump.left === 0) ? JUMP.speed : JUMP.holds);
  },

  /** Straight on under boost, its masts up, dropping its torpedoes. */
  fade(ship, sim, dt, fly) {
    const { ai } = ship, T = TORPEDOES;
    while (ai.torpedoes < T.count && ai.t > T.at + T.gap * ai.torpedoes) {
      const off = T.off[ai.torpedoes++];
      if (now.mark) ai.did.push({ what: 'torpedo', off, mark: now.mark });
    }
    const c = fly(now.nose, now.flight.maxSpeed, true);
    if (ai.broken) forcedOut(ship);
    else if (ai.t > FADE) (left(ship, 'veilmast') > 0 ? goesDark : strikes)(ship); // its last mast gone, the veil draws straight off again
    return c;
  },

  /** Cold: it goes where its last kick sent it, on a slow curve, pointing that way; from its last kick on it turns in on them. */
  dark(ship, sim, dt, fly) {
    const { ai, flight: f } = ship, { dark } = ai;
    const most = Math.max(DARK.floor, DARK.most[dark.phase] - (4 - left(ship, 'veilmast')));
    dark.cold -= dt;
    const last = !dark.turnsIn && ai.t > most - DARK.last;
    if (ai.kick <= 0 && (dark.cold <= 0 || last)) kicks(ship, last);
    if (dark.phase === 1) mines(ship, dt);
    if (ai.kick > 0) burns(ship, dt);
    else f.velocity.applyAxisAngle(dark.bends, DARK.curve * dt);
    const c = fly(dark.turnsIn ? now.aim : _way.copy(f.velocity).normalize(), f.velocity.length());
    if (ai.broken || (dark.harm >= FORCED.share * ship.dmg.hullMax && ai.t >= FORCED.from)) forcedOut(ship);
    else if (ai.t >= most || (ai.t >= DARK.floor && dark.turnsIn && now.off < 0.45 && now.dist > 170 && now.dist < 420)) strikes(ship);
    return c;
  },

  /** Lit and turning in on them; then its walls of shells, and their tail if it may. */
  strike(ship, sim, dt, fly) {
    const { ai } = ship, c = fly(now.aim, STRIKE.speed), due = ai.tell + STRIKE.again * ai.fired;
    if (ai.t <= dt && now.mark) { // told once it has its mark: out of the hunt, that is only now
      const mate = mateOf(ship, 'strike');
      ai.did.push({ what: 'strike', ...ai.falses.told(ship), ...(mate && { mate: mate.id }) });
    }
    if (ai.t < due) return c;
    fires(ship);
    if (++ai.fired < ai.walls) return c;
    ai.gun = STRIKE.guns;
    spend(ship, 'strike');
    if (mayChase(ship) && ai.falses.out.length === 0) takes(ship); // beside its false ghosts it stays before them, and fires
    else go(ai, 'hunt');
    return c;
  },
};
const VEILED = new Set(['fade', 'dark', 'strike']), JUMPS = new Set(['jump', 'landed']);

/** A hard turn onto them, bought with its boost, when they are well off its nose. */
function flips(ship, dt) {
  const { ai, flight: f } = ship;
  ai.flipRest = Math.max(0, ai.flipRest - dt);
  if (ai.flip > 0) {
    ai.flip = now.off < 0.25 ? 0 : Math.max(0, ai.flip - dt);
    if (ai.flip === 0) ai.steady = Math.max(ai.steady, 1);
  } else if ((ai.mode === 'hunt' || (ai.mode === 'dark' && ai.dark.turnsIn)) && ai.lay <= 0 && ai.burst <= 0 && ai.flipRest <= 0 && ai.steady <= 0 && ai.jump.spent <= 0 && now.off > FLIP.off && now.dist < FLIP.within && f.boost >= FLIP.cost && left(ship, 'drive') > 0) {
    ai.flip = FLIP.time;
    ai.flipRest = FLIP.every[now.phase];
    f.boost -= FLIP.cost;
  }
}

/** On a way that would bring it too near them, it slides aside: it does not mean to ram. */
function keepsClear(ship, dt) {
  const { ai, flight: f } = ship, chasing = ai.mode === 'chase';
  if (now.dist > (chasing ? CLEAR.chaseFrom : CLEAR.from)) return;
  _a.copy(f.velocity).sub(now.q.velocity);
  const speed = _a.length(), gone = _a.dot(now.to);
  if (gone <= 0 || speed < 10) return;
  const near = _miss.copy(_a).multiplyScalar(gone / (speed * speed)).sub(now.to).length(); // where they will be nearest, from them to it
  if (near >= (chasing ? CLEAR.chasing : ai.mode === 'dark' || ai.mode === 'strike' ? CLEAR.veiled : CLEAR.flying)) return;
  if (near < 2) upOf(f.quaternion, _miss);
  f.velocity.addScaledVector(_miss.normalize(), CLEAR.push * dt);
}

/** Out of a line of fire: as wing.js has it dodge, breaking hard across it, a push that way too, bought with its boost. */
function slips(ship, sim) {
  const { ai, flight: f } = ship, d = ship.flying.dodge;
  const may = ai.steady <= 0 && !VEILED.has(ai.mode) && !JUMPS.has(ai.mode) && ai.lay <= 0 && ai.burst <= 0 && f.boost >= SLIP.cost && ai.jump.spent <= 0 && !wantsJump(ship);
  if (!may) d.rest = Math.max(d.rest, 0.2);
  else if (d.left > 0 && d.n !== ai.dodge) {
    ai.dodge = d.n;
    f.boost -= SLIP.cost;
    _a.copy(f.position).sub(sim.player.flight.position).normalize();
    f.velocity.addScaledVector(_b.crossVectors(_a, Math.abs(_a.y) > 0.9 ? _way.set(1, 0, 0) : UP).normalize(), SLIP.push * d.sign);
  }
}

/** At a phase's end it fades, while a mast stands: at once, or as what it is at is over, a jump's cost with it; at its first's, after three jumps. */
function marks(ship) {
  const { ai } = ship, was = ai.phase;
  ai.phase = now.phase;
  if (now.phase <= was || left(ship, 'veilmast') === 0 || ai.mode === 'fade' || ai.mode === 'dark') return;
  ai.veil = was === 0 ? TRIPLE.before : ai.jump.spent; // into its second, its first three jumps come before the dark; and never straight out of a jump
  if (ai.veil > 0 || ai.mode === 'chase' || ai.mode === 'strike' || JUMPS.has(ai.mode)) return;
  spend(ship, 'chase');
  ai.flip = ai.brake = 0;
  fades(ship);
}

/** In the dark it and its parts are hidden from all that would mark them; a scanner's pulse finds where it was then. */
function hides(ship, sim) {
  const { ai } = ship, dark = ai.mode === 'dark';
  ship.hidden = dark;
  marksParts(ship);
  if (dark && sim.scan > ai.scan) {
    ai.scanned.at = sim.time;
    ai.scanned.pos.copy(ship.flight.position);
  }
  ai.scan = sim.scan;
}

/** Its controls this step. */
export function ghost(ship, sim, dt, helm) {
  const { ai, flight: f } = ship, { staying } = ship.dmg;
  if (!ai.rng) {
    ai.rng = createRng(sim.seed).fork('ghost');
    ai.veil = some(ai, ai.veil);
    ai.side = ai.dark.side = ai.rng.next() < 0.5 ? 1 : -1;
    if (staying) ai.staying = { knee: staying.knee, free: staying.free };
  }
  ai.did.length = 0;
  if (JUMPS.has(ai.mode)) ship.dmg.regenTimer = Math.max(ship.dmg.regenTimer, JUMP.spent); // its shield's power goes into its jumps
  ai.t += dt;
  ai.gun -= dt;
  ai.veil -= dt;
  ai.flares -= dt;
  ai.soft = Math.max(0, ai.soft - dt);
  ai.steady = Math.max(0, ai.steady - dt);
  ai.tail.rest = Math.max(0, ai.tail.rest - dt);
  ai.jump.rest = Math.max(0, ai.jump.rest - dt);
  ai.jump.spent = Math.max(0, ai.jump.spent - dt);
  if (ai.phase > 0 && !VEILED.has(ai.mode) && !JUMPS.has(ai.mode)) ai.jump.next -= dt;
  forgets(ai, sim.time);
  look(ship, sim, helm);
  marks(ship);
  ai.behind = now.astern > BEHIND ? ai.behind + dt : 0;
  gathers(ship);
  flips(ship, dt);
  const fly = (way, speed, boost = false) => ({ ...helm.steer(ship, sim, way, 0.8), throttle: helm.throttleFor(f, now.flight, speed), boost: boost && ai.jump.spent <= 0, fire: false, brake: false });
  const c = MODES[ai.mode](ship, sim, dt, fly);
  hides(ship, sim);
  tailGun(ship, sim, dt);
  if (ai.flares <= 0 && ai.mode !== 'fade' && ai.mode !== 'dark' && ai.steady <= 0 && hunted(ship, sim)) ai.did.push({ what: 'flares' });
  if (staying) {
    staying.knee = ai.staying.knee * (ai.soft > 0 ? SOFT.times : 1);
    staying.free = ai.staying.free * (ai.soft > 0 ? SOFT.times : 1);
  }
  ai.up = VEILED.has(ai.mode) ? 3 : Math.max(0, ai.up - dt);
  keepsClear(ship, dt);
  slips(ship, sim);
  if (ai.did.length > 0) c.act = 'ghost';
  return c;
}

/** A hit of `amount` on Ghost `ship`, by ship `source` (-1: nobody known) at `time`, `landed` somewhere on it (a burn does not), one of blast `sweep`'s (0: none's): hard enough, and it does not slip for a while. */
export function noteGhostHit({ ai, dmg, flying }, amount, source, time, { landed, sweep }) {
  if (landed) ai.struck = time;
  const { blast } = ai, counted = sweep > 0 && sweep === blast.sweep ? blast.most : 0, harm = Math.max(0, amount - counted); // a blast counts once, for the most it does to any part of it
  Object.assign(blast, { sweep, most: Math.max(amount, counted) });
  if (ai.mode === 'dark') ai.dark.harm += harm;
  else if (ai.mode === 'jump') ai.jump.harm += harm;
  else {
    forgets(ai, time);
    ai.pin.hits[ai.pin.slot % SLOTS.count] += harm;
  }
  if (amount >= HIT_HARD.share * dmg.hullMax) ai.steady = Math.max(ai.steady, HIT_HARD.time);
  if (flying) Object.assign(flying, { hitAt: time, hurtBy: source });
}

/** An EMP reaches Ghost `ship`: veiling itself or veiled, it is forced out; gathering to jump, it does not. */
export const breakVeil = ({ ai }) => { ai.broken = ai.mode === 'fade' || ai.mode === 'dark' || ai.mode === 'jump'; };

/** Whether `ship`, a Ghost or a part of one, is out of phase at `time`, a moment after its jump: no hit lands on it. */
export function outOfPhase(ship, time) {
  const host = ship.mount?.host ?? ship;
  return host.role === 'ghost' && time < host.ai.jump.phased;
}

/** Whether `e` is a Ghost that has just jumped: its edge arrow blinks. */
export const justJumped = (e, time) => e.role === 'ghost' && time - e.ai.jump.landed < JUMPED;

/** Where Ghost `e`, gathering to jump, is about to come out: its edge arrow points there meanwhile. Else null. */
export const comesOutAt = (e) => (e.role === 'ghost' && e.ai.mode === 'jump' ? e.ai.jump.at : null);

/** Whether `e` is a Ghost in the dark: a scan does not follow it, as it does what else is hidden. */
export const goneDark = (e) => e.role === 'ghost' && e.hidden === true;

/** Where a scanner's pulse last found Ghost `e` in the dark, for a second after it: else null. */
export const scannedAt = (e, time) => (e.role === 'ghost' && time - e.ai.scanned.at < SCANNED ? e.ai.scanned.pos : null);

/** Whether `e` is a Ghost on your tail, behind you: its edge arrow blinks. */
export const onYourTail = (e) => e.role === 'ghost' && e.ai.mode === 'chase' && e.ai.tail.on && !mateOf(e, 'chase');

/** Torpedo `off` its middle for `mark`, out of the bay in its belly. */
function drops(ship, { off, mark }, { sim, emit, scale, kind, side }) {
  const { flight: f } = ship, T = TORPEDOES, pos = new Vector3(...BAY).addScaledVector(_a.set(1, 0, 0), off * BAY_HALF).applyQuaternion(f.quaternion).add(f.position);
  const vel = f.velocity.clone().multiplyScalar(0.6).addScaledVector(rightOf(f.quaternion, _a), off * T.out).addScaledVector(upOf(f.quaternion, _a), -T.down).setLength(T.speed);
  if (!sim.ordnance.spawn({ kind: 'missile', pos, vel, damage: T.damage * scale, life: T.life, turnRate: T.turn, speed: T.speed, target: mark, targetId: mark.id, owner: 'enemy', source: ship.id, damageKind: kind, side })) return;
  pointsAt(sim, ship, 'torpedo', mark, sim.time + T.life);
  emit({ type: 'missile', pos, mouths: [pos], count: 1, homing: true, owner: 'enemy', friendly: false });
}

/** A wall of shells along `dir`, the places `wide` apart where its mark will be, `far` off; `half`: with its nose guns gone, every other place too is empty. */
function wall(ship, { dir, far, gap, half }, { sim, emit, scale, kind, side, falseShots }) {
  const { flight: f } = ship, from = new Vector3(...NOSE_MOUTHS[0]).applyQuaternion(f.quaternion).add(f.position);
  const x = new Vector3().crossVectors(dir, upOf(f.quaternion, _a)).normalize(), y = new Vector3().crossVectors(x, dir);
  PLACES.forEach(([a, b], i) => {
    if (i === gap || (half && i % 2)) return;
    const vel = dir.clone().multiplyScalar(far).addScaledVector(x, a * WALL.wide).addScaledVector(y, b * WALL.wide).setLength(WALL.speed).add(f.velocity);
    const shell = { pos: from.clone().addScaledVector(x, a * 1.6).addScaledVector(y, b * 0.8), vel, damage: WALL.damage * scale, owner: 'enemy', life: WALL.life, radius: WALL.size, kind: 'shell', damageKind: kind, source: ship.id, side };
    sim.projectiles.spawn(shell);
    firesAlike(ship, shell, falseShots, i === (gap === 0 ? 1 : 0) ? (f, pos) => emit({ type: 'ghost', what: 'wall', id: f.id, pos }) : null);
  });
  emit({ type: 'ghost', what: 'wall', id: ship.id, pos: from });
}

/** A shot of `gun`'s (GUNS or TAIL_GUN) from `pos` along `dir`, and its like from each false ghost. */
function looses(ship, pos, vel, dir, gun, { sim, emit, scale, kind, side, voice, falseShots }) {
  const shot = { pos, vel, damage: gun.damage * scale, owner: 'enemy', life: gun.life, radius: gun.size, damageKind: kind, source: ship.id, side };
  const heard = (id, at, way) => emit({ type: 'shot', owner: 'enemy', friendly: false, id, kind: voice, pos: at, dir: way });
  if (sim.projectiles.spawn(shot)) heard(ship.id, pos.clone(), dir);
  firesAlike(ship, shot, falseShots, (f, at, turn) => heard(f.id, at, dir.clone().applyQuaternion(turn)));
}

/** A shot of its nose guns. */
function shoots(ship, { dir, mouth, gun }, world) {
  const { flight: f } = ship, pos = new Vector3().fromArray(NOSE_MOUTHS[mouth]).applyQuaternion(f.quaternion).add(f.position);
  const vel = dir.clone().multiplyScalar(GUNS.speed).add(f.velocity);
  looses(ship, pos, vel, dir, gun, world);
}

/** A shot of its tail gun, at `q`. */
function tailShoots(ship, { q, mouth }, world) {
  const { flight: f } = ship, pos = new Vector3().fromArray(TAIL_MOUTHS[mouth]).applyQuaternion(f.quaternion).add(f.position), dir = new Vector3();
  if (!now.lead(pos, q.position, _a.copy(q.velocity).sub(f.velocity), TAIL_GUN.speed, dir)) dir.copy(q.position);
  const vel = dir.sub(pos).normalize().clone().multiplyScalar(TAIL_GUN.speed).add(f.velocity);
  looses(ship, pos, vel, dir, TAIL_GUN, world);
}

/** Its flares out by `flares`; a throw refused for want of room spends nothing. */
function throws(ship, did, { flares }) {
  if (flares(ship, FLARES.thrown) > 0) ship.ai.flares = FLARES.every;
}

/** A mine out behind it: `mine`, the game's enemy mine. */
function lays(ship, did, { sim, emit, scale, kind, side, mine }) {
  let laid = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === ship.id) laid++; });
  if (laid >= MINES.most) return;
  const { flight: f } = ship, pos = new Vector3(0, -1, ship.radius).applyQuaternion(f.quaternion).add(f.position);
  if (sim.ordnance.spawn({ ...mine, kind: 'mine', pos, vel: f.velocity.clone().multiplyScalar(MINES.drag), damage: MINES.damage * scale, life: MINES.life, owner: 'enemy', source: ship.id, damageKind: kind, side })) {
    emit({ type: 'mineDrop', pos: pos.clone(), owner: 'enemy' });
  }
}

/** It gathers: a light opens at the first of its places that is clear; with none, it lets the jump be. */
function opens(ship, did, { emit, clear, near }) {
  const { ai } = ship, { jump } = ai, places = jump.spots.filter((p) => clear(ship, p));
  const at = places.find((p) => !near(p, JUMP.near, now.mark)) ?? places[0]; // off your squadron too if it may; its mark will have flown on
  if (!at) return letsBe(ship, 1);
  jump.at.copy(at);
  emit({ type: 'ghost', what: 'opens', id: ship.id, pos: at.clone() });
}

/** Out where its light is, or straight out from whoever has come too near that; turned to its mark, slow and soft. Nowhere clear, it stays. */
function jumps(ship, did, { sim, emit, clear, leap, near }) {
  const { ai, flight: f } = ship, { jump } = ai, { q } = now, by = near(jump.at, JUMP.near);
  if (by) jump.at.sub(by.flight.position).setLength(JUMP.near + 5).add(by.flight.position);
  if (!clear(ship, jump.at) || near(jump.at, JUMP.near)) return letsBe(ship, 1);
  sim.ordnance.forEachActive((o) => { if (homesOn(o, ship)) o.target = null; });
  sim.projectiles.forEachActive((b) => { if (homesOn(b, ship)) b.target = null; });
  f.quaternion.setFromRotationMatrix(_turn.lookAt(jump.at, q.position, UP));
  leap(ship, jump.at);
  forwardOf(f.quaternion, f.velocity).multiplyScalar(JUMP.speed);
  const { triple } = jump, more = jump.left > 0;
  if (!more) spends(ship);
  jump.count++;
  jump.made++;
  jump.phased = sim.time + JUMP.phased;
  jump.landed = sim.time;
  jump.bursts = more ? 1 : triple ? TRIPLE.bursts : JUMP.bursts;
  Object.assign(ai, { soft: more ? ai.soft : Math.max(ai.soft, triple ? TRIPLE.ends : JUMP.soft), lay: more ? TRIPLE.tell : GUN_TELL, burst: 0, veil: Math.max(ai.veil, JUMP.spent), behind: 0 });
  ai.rear.rest = Math.max(ai.rear.rest, JUMP.tail);
  const mate = mateOf(ship, 'chase'), told = sim.time - jump.said >= JUMP_SAYS;
  if (told) jump.said = sim.time;
  emit({ type: 'ghost', what: 'jumped', id: ship.id, pos: f.position.clone(), told, ...(triple && { triple }), ...(mate && { mate: mate.id }) });
  go(ai, 'landed');
}

const LOOSES = { splits, opens, jumps, shot: shoots, torpedo: drops, wall, tailShot: tailShoots, mine: lays, flares: throws };
/** What Ghost `ship` did this step, done in `world.sim`: `emit` its events; `falseShots()`, where what a false ghost fires flies, and `addFalse(ship, pos)`, a false ghost there; its shots do `scale` of their harm, of `kind`, for `side`; `voice` how they sound; `mine`, what an enemy's mine is; `flares(ship, thrown)`, its flares out; `clear(ship, p)`, whether it lands clear at `p`, `near(p, d, but)`, who of yours but `but` is within `d` of it, and `leap(ship, p)`, there at once. */
export function fireGhost(ship, world) {
  for (const did of ship.ai.did) {
    if (LOOSES[did.what]) LOOSES[did.what](ship, did, world);
    else world.emit({ type: 'ghost', id: ship.id, pos: ship.flight.position.clone(), ...did });
  }
}
