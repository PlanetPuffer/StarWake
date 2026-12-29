// The last duel (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "The Starwake, one on one"): the Starwake
// against you alone. Here is its mind: how it flies, when it changes its guns (starwakeguns.js), boosts (starwakeboost.js)
// and answers you (starwakeanswers.js), and its wake, which burns. The world steps it, and does with your own weapon
// code what it asks for. It is fought in the breaking wreck (starwakewreck.js), inside the jump (starwakejump.js) and in open dark, behind a debug key; its great attacks are in starwakegreat.js, its ending in starwakeending.js.
import { Quaternion, Vector3 } from 'three';
import { SHIPS } from './progress.js';
import { ITEMS, SECONDARY_IDS, PRIMARY_IDS, statsFor } from './arsenal.js';
import { leadTarget } from './ai.js';
import { forwardOf, rightOf, steerTo, throttleFor, upOf } from './flight.js';
import { primaryShot, stepPrimary } from './guns.js';
import { createStaying, stepStaying } from './staying.js';
import { STAYS, blow, flow, inTrail, keep, newTrail, stepTrail } from './trail.js';
import { JUMP, createJump } from './starwakejump.js';
import { PACE, createJumpGreat } from './starwakejumpgreat.js';
import { resetSecondary, spendCharge, stepSecondary } from './weapons.js';
import { ANSWERS, ARC, BLINKS, CLAMP, CLOAKS, DRIVES, STRIKE, SURGE, createAnswers, stepAnswers } from './starwakeanswers.js';
import { END, createEnding, createRest, plateShare, stepEnding } from './starwakeending.js';
import { DASH, LAST, LIGHT, createGreat } from './starwakegreat.js';
import { AGAIN } from './starwakeagain.js';
import { BREATH } from './starwakebreath.js';
import { COMMUNION, HINTS } from './starwakecommunion.js';
import { WARM } from './starwakewarm.js';
import { STARS } from './starwakestars.js';
import { SAYS as BOSS_SAYS } from './starwakewindow.js';
import { createRounds } from './starwakerounds.js';
import { NEEDLE, TEAR, WRECK, createWreck } from './starwakewreck.js';
import { REFILL, createDrive, stepDrive } from './starwakeboost.js';
import { MAIN, SECOND, armoury, createHabits, noteHabits, shown, takeNext } from './starwakeguns.js';

export const STARWAKE = 'starwake';
/** As pilots.js has a pilot, on no roster and no books; it never breaks off. */
export const PILOT = Object.freeze({
  id: 'the starwake', given: '', family: '???', callsign: '???', side: 'rogue', tier: 'veteran', habit: 'stubborn',
  traits: Object.freeze({ accuracy: 0.9, aggression: 0.9, reflexes: 0.9, nerve: 1 }), seed: 0, xp: 0, reserve: true, rival: false,
  kit: Object.freeze({ primary: 'pulse', secondaries: Object.freeze(['seeker']), module: null, shield: 'standard', level: 3 }),
});
/**
 * Its hull. It hardens under heavy fire as a boss's does (staying.js), for one thing: that no burst, of any gun or level, ends the fight in under a minute and a half.
 * So its hull is large and the hardening slight: a good pilot is refused some two fifths of what they land, never half. What lands in full is kept for a gun that fires seldom, or a pilot who has just turned away (`keeps`, s): else only what never lets go of it had all of that. It has no shield.
 */
export const HULL = 9500, HARDENS = Object.freeze({ knee: 0.0075, free: 0.0025, keeps: 4 });
/** What multiplies the flight numbers of a stock ship: its own ship's, but for how fast its boost fills. */
export const FLIES = Object.freeze({ speed: SHIPS.starwake.speed, turn: SHIPS.starwake.turn, boost: SHIPS.starwake.boost, boostSpeed: 1, boostRefill: REFILL });
/** The one you fight is this much larger than the one you will fly, so that you see it: its hull, what a shot hits of it, and how far apart its wake's bands are. */
export const SIZE = 1.5;
export const HIT = SHIPS.starwake.hit * SIZE;
/** No one hit takes more of your hull than this share, whatever adds to it: a gun its class is weak to, its missile that opens it. */
export const MOST = 0.4;
/** Whoever crosses its wake loses this share of a stock ship's full hull a second. */
export const BURNS = 0.12;
/** It waits this far ahead of you, speaks, and fires on you from then on (s). */
export const AHEAD = 700, SPEAKS = 1.5, FIRES = 4;
/** A change of guns: every `every` s; it comes before you, for `comes` s at the most, `before` you and no further than `near`; its mounts stand `bare`, and the new guns are `fresh` before they fire (s). */
export const CHANGE = Object.freeze({ every: 15, comes: 3, before: 65, near: 120, bare: 0.5, fresh: 1 });
/** Its guns are laid this far off its nose (radians) on where you will be, straying this share of the way there. */
const LAYS = 0.12, STRAYS = 0.035, SWINGS = 0.5; // (SWINGS: how far off its nose the line of a rail may lie, rad)
/** On its tail: within `far`, this far behind its beam (cosine), your nose within `nose` (cosine) of it, for `sits` s and hitting it. */
const TAIL = Object.freeze({ far: 280, behind: -0.5, nose: Math.cos(0.3), hit: 0.8, sits: 1.6, breaks: 0.8, rests: 5 });
/** It flies where you can see it. In: it turns on itself and faces you, firing, still sliding on ahead of you, `sways` to and fro (units a second), as `near` as its gun likes, for `front` s; or comes at you from wherever else it is, for `blind` s. Then out across your nose, for `out` s at the most (`past` if it must come by you first), `aside` and `over` of its gun's `far` off it. From behind you it comes by you this far aside (`by`), and nearer than `room` it bears away from your line. */
const PASS = Object.freeze({ front: 3.5, blind: 2, out: 1.8, past: 3.5, sways: 24, room: 40, aside: 0.42, over: 0.24, by: 38 });
/** You have had your back to it for so long (s): it no longer flies out to be seen, it stays behind you and fires until you turn. */
const SHUNS = 6;
/** You hang far off past `far`, or run past `run`; it closes to `to`. */
const CHASE = Object.freeze({ far: 350, run: 170, to: 200 });
/** Your violet self shot down, it falters for so long (s): it does nothing, its plates stand open, and every hit counts `twice` over. */
export const FALTERS = Object.freeze({ lasts: 3, twice: 2 });
/** You go dark before its eyes: so long it takes you to fly on as you did, and its main gun goes on at you there (s). Whoever turns as they vanish is not there. Then it looks for you where that ends. */
const RECKONS = 2.5;
/** A heavy shell's fall, a mine and a lance's line it gets out of: so near, and for so long. */
const DANGER = Object.freeze({ shell: 1.25, mine: 75, line: Math.cos(0.07), lasts: 0.8 });

/** The sector's mission: `beaten` the seconds since it stopped, null before. */
export const starwakeMission = () => ({ kind: STARWAKE, total: 1, saved: 0, done: false, won: null, elapsed: 0, beaten: null });
const WHO = '???', // (nobody has a name for it till it is won: ui/mystery.js)
  SAYS = 'Hold still.', ROAD_SAYS = 'It is dark here. Stay close.', LAST_SAYS = 'Are you warm?', SEWS_SAYS = 'It is only a wound.', TEARS_SAYS = 'Nobody stays outside.', ANSWER_NAMES = Object.freeze(Object.fromEntries(ANSWERS.map(({ id }) => [id, ITEMS[id].name])));
/** The hints of the wreck, each the first time: its wound is seen to close; two pieces shut on you. And the only answers it gives before the jump. */
const WOUND_HINT = 'Its wound is closing. Any hit stops it.', CRUSH_HINT = 'They crushed your shield. Get out of the gap.', EARLY = Object.freeze(['phaseblink', 'flares']);
const INSIDE = Object.freeze(ANSWERS.map(({ id }) => id).filter((id) => id !== 'mortarstrike')); // (in the jump there is no sky for a strike to fall from)
const COMES = 9; // so long at the most it comes out of the Gate's heart to you, in the wreck (s)
const COMES_TO = 0.9; // the dark lifts so long after the jump it tore (s)
const ABOUT = new Quaternion(0, 1, 0, 0);
const BUCKETS = 12, SHOT_LIFE = 2.5; // (of its slow shots in Communion)

/**
 * The duel in `sim` against `foe`, armed here. `io`: `emit`; `clears()` what it has in the air is gone; `empties()` so are the sector's rocks, its sun and its planets, and `returns()` has sun and planets again, everybody back by them as they were then; `burn(share)` you lose that share of a stock ship's full hull; `spend()` that, and all your own goes out too; `hunted()` a
 * homing missile of yours is close on it; `flares()`; `leap(to)` and `clear(from, to)` its blink; `plan(main, second)` its ship so armed; `second(stats, shot)` fires its second gun, whether it could;
 * `lightFires(shade, shot)` its light fires; `arc()` its arc burst strikes; `takes()` whether its clamp can hold you; `strike(k)` lobs shell `k` of its strike; `dart(pos, vel, life, bundle)` one of a breath's shots flies; `bursts(at)` one of its stars does; `star(at)` one stands there that will charge, and any shot brings down; `twin(at, facing)` your violet self stands there, a real ship: it is returned, and `unmakes(it)`; `board()` it is yours, and you fly it; `rng` its own stream; `answers`: the only ones it may give (a measurement's);
 * `inside`: it begins in the jump. `goesOn`: the run goes on from its end. `waits`: the Gate is still to be fought, and the duel is begun by `begins()`. `pieces()` the dead Gate's, come apart, the Starwake in its broken heart, or null in open dark; `touch(from, to, pad)`, `room(at)`, `knot(at)`, `undo(knot)`: starwakewreck.js's; `shies(out)` the way off what it flies at of them, and `slides()` it goes along what it is about to touch; `through()` you are both out of the jump, and nothing of that place is left.
 */
export function createStarwakeFight(sim, foe, io) {
  const m = sim.mission, f = foe.flight, you = sim.player, { emit, rng } = io;
  const arms = armoury(), left = { main: [...PRIMARY_IDS], second: [...SECONDARY_IDS] };
  const habits = createHabits(), how = [], drive = createDrive(), answers = createAnswers(), trail = newTrail(SIZE, true, STAYS.points);
  const lostIn = new Float64Array(BUCKETS), said = new Set();
  const to = new Vector3(), goal = new Vector3(), rel = new Vector3(), nose = new Vector3(), yours = new Vector3(), side = new Vector3(), up = new Vector3(), escape = new Vector3(), aim = new Vector3(), was = new Vector3(), mark = new Vector3();
  const controls = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false, aim: null, drift: null };
  const press = { held: false, target: you, candidates: [you], slow: sim.ship.lockSlow }, great = createGreat(), ending = createEnding(io.goesOn, io.again), rest = createRest(), eyes = new Vector3(), crown = new Vector3(), road = createRounds(rng.fork('the end of the road'), io.before);
  let changes = 0, wreck = null, jump = null, ways = null; // (the first and second of its three places, each while it lasts: starwakewreck.js, starwakejump.js; and what it does with that one's road)
  const gun = { main: null, second: null, next: null }, s = {
    outrun: false, change: 'none', t: 0, nextAt: CHANGE.every, hold: 0, trigger: 0, held: false,
    mode: 'fight', until: 0, sign: 1, shunned: 0, under: 0, lull: Infinity, leg: 'in', legT: 0, side: 1, high: 0.5, tailRest: 0, tailed: 0, seenAt: 0, arc: 0, reaches: 0, tow: 0, strain: 0, over: 0, surge: 0, cloaked: 0, burnt: 0, burn: 0, silenced: 0, falters: 0, emp: 0, lays: false, bucket: 0, bucketT: 0, emptied: false, past: false, dark: 0, sees: true, looks: 0, hints: 0, hintAt: Infinity, pressed: false, spent: false, inWake: false, wander: 0,
  };
  const OVERDRIVE = { id: 'overdrive', stats: statsFor('overdrive', PILOT.kit.level), active: 0, cooldown: Infinity }; // (as a kit's module: the world runs it down and its fins glow)
  const phases = [0, 1, 2, 3].map(() => rng.range(0, 2 * Math.PI));

  foe.kit.laid = mark;
  foe.kit.plan = { ...foe.kit.plan, lays: LAYS, glint: MAIN.rail.warns };
  foe.kit.secondaries = [];
  foe.dmg.staying = createStaying(foe.dmg.hullMax, HARDENS.knee, [LAST.at], HARDENS.free, HARDENS.keeps);
  f.boost = foe.params.boostMax;
  you.dmg.hitCap = Math.min(you.dmg.hitCap, MOST);

  const say = (text, name = WHO) => emit({ type: 'callout', what: STARWAKE, name, text, foe: !m.done });
  const once = (key, text, name) => { if (!said.has(key)) { said.add(key); say(text, name); } };
  const share = () => foe.dmg.hull / foe.dmg.hullMax;
  /** At the last of its hull nothing takes more of it, whatever it is about, until the last pass has gone by. */
  const holds = () => { if (share() <= LAST.at + 1e-6) foe.dmg.staying.seal = Infinity; };
  const inFight = () => you.alive && !you.unseen && !you.landing;
  const sees = () => !wreck?.on || s.sees; // no piece of the wreck lies between you
  /** Where it takes you to be, and flying how: `at`, `vel`, your nose `yours` and your `right`; what it last saw while you are unseen, and flown on from there for RECKONS. */
  const there = { at: you.flight.position.clone(), vel: new Vector3(), right: rightOf(you.flight.quaternion, new Vector3()), up: upOf(you.flight.quaternion, new Vector3()) };
  function look() {
    if (inFight()) {
      there.at.copy(you.flight.position);
      there.vel.copy(you.flight.velocity);
      forwardOf(you.flight.quaternion, yours);
      rightOf(you.flight.quaternion, there.right);
      upOf(you.flight.quaternion, there.up);
      went.copy(there.vel);
      s.seenAt = sim.time;
    } else {
      const flies = you.alive && !you.landing, since = flies ? Math.min(sim.time - s.seenAt, RECKONS) : 0;
      there.at.copy(sim.lastSeen).addScaledVector(went, since);
      there.vel.copy(went).multiplyScalar(flies && since < RECKONS ? 1 : 0);
    }
  }
  const went = new Vector3();
  /** Gone dark so lately that it still fires where it takes you to be. */
  const reckons = () => you.alive && you.unseen && !you.landing && sim.time - s.seenAt < RECKONS, guess = { position: there.at, velocity: there.vel };

  /** The pair it takes next, by how you flew. */
  function pick() {
    shown(habits, how);
    gun.next = { main: takeNext(left.main, how, 'main', rng, gun.main), second: takeNext(left.second, how, 'second', rng, gun.second) };
    emit({ type: 'starwakeNext', id: foe.id, plan: gun.next.plan = io.plan(gun.next.main, gun.next.second) }); // (its model is made while it comes)
  }
  /** Its mounts empty: what it held or wound up is called off. */
  function bare() {
    if (gun.second) resetSecondary(arms.second[gun.second][0]);
    foe.kit.glint = 0;
    foe.kit.primary = null;
    foe.kit.secondaries = [];
    foe.line = null;
    s.emp = foe.kit.empWind = 0;
    emit({ type: 'starwakeBare', id: foe.id, pos: f.position.clone() });
  }
  /** The new pair on its mounts, said in the comms. */
  function arm() {
    if (++changes > 1 && changes % 2 === 1 && gun.main !== null) { // (the first is no change)
      shade.kit.primary = arms.main[gun.main];
      if (great.lightUp(you.flight)) emit({ type: 'starwakeLight', id: foe.id, pos: f.position.clone() });
    }
    foe.plan = gun.next.plan;
    Object.assign(gun, { main: gun.next.main, second: gun.next.second, next: null });
    foe.kit.primary = arms.main[gun.main];
    foe.kit.primary.ramp = 0;
    foe.kit.secondaries = arms.second[gun.second];
    const st = foe.kit.secondaries[0];
    resetSecondary(st);
    Object.assign(st, { charges: st.stats.charges, rechargeT: 0, wasHeld: false });
    Object.assign(s, { hold: CHANGE.fresh, trigger: 0, held: false });
    emit({ type: 'refit', id: foe.id });
    emit({ type: 'starwakeArm', id: foe.id, main: gun.main, second: gun.second, pos: f.position.clone() });
    say(`${ITEMS[gun.main].name} · ${ITEMS[gun.second].name}`);
  }

  /** Its light: flown as it flew (`flight`), with the guns it has just put away. The world fires it as it fires the ship. */
  const shade = Object.assign(Object.create(foe), { flight: great.lights[0], gunIndex: 0, pivots: [], draws: rng.fork('its light'), star: { drawn: () => true, fires() {} }, kit: { plan: foe.kit.plan, primary: null, laid: new Vector3() } });
  const lightFires = (at) => {
    if (!inFight() || m.done || great.busy || road.holds) return;
    shade.kit.laid.copy(at);
    const shot = primaryShot(shade.kit.primary, sim.tuning);
    shot.damage *= LIGHT.harm;
    io.lightFires(shade, shot);
  };
  /** The change of guns a step on: it comes before you, its mounts stand bare, the new ones snap on. */
  function stepChange(d, dt) {
    s.hold = Math.max(0, s.hold - dt);
    s.t += dt;
    if (s.change === 'none') {
      if (m.elapsed < s.nextAt || s.cloaked > 0 || great.busy || road.holds || wreck?.quiet || wreck?.pulls || jump?.quiet || ways?.busy) return;
      s.change = 'comes';
      s.t = 0;
      pick();
    } else if (s.change === 'comes') {
      if (s.cloaked > 0) return; // it is to be seen
      const before = d < CHANGE.near && to.dot(yours) < -0.8 * d; // (to: from it to you)
      if (!before && s.t < CHANGE.comes) return;
      s.change = 'bare';
      s.t = 0;
      bare();
    } else if (s.t >= CHANGE.bare) {
      s.change = 'none';
      s.nextAt = m.elapsed + CHANGE.every - CHANGE.comes / 2;
      arm();
    }
  }

  const it = {
    fled: 0, straight: 0, sat: 0, faced: 0, // how long you have run or hung far off, flown straight, sat on its tail (of late, in all), and hung before its nose (s)
    near: () => (inFight() ? to.length() : Infinity),
    lost: () => { let sum = 0; for (let i = 0; i < BUCKETS; i++) sum += lostIn[i]; return sum / foe.dmg.hullMax; },
    volley() {
      volleyHarm = 0;
      sim.projectiles.forEachActive(nearShot);
      return volleyHarm >= BLINKS.harm || (s.under >= BLINKS.under);
    },
    hunted: () => io.hunted(),
    cloak() {
      s.cloaked = CLOAKS.lasts;
      foe.cloaked = foe.hidden = true;
      if (gun.second && arms.second[gun.second][0].phase !== 'idle') resetSecondary(arms.second[gun.second][0]);
      foe.line = null;
      foe.kit.glint = 0;
      s.emp = foe.kit.empWind = 0;
      s.held = false;
      s.sign = rng.chance(0.5) ? 1 : -1;
      return true;
    },
    blink() {
      const near = there.right.dot(rel.copy(f.position).sub(there.at)) >= 0 ? 1 : -1;
      for (const sign of [near, -near]) {
        goal.copy(f.position).addScaledVector(there.right, sign * BLINKS.aside);
        if (!io.clear(f.position, goal)) continue;
        io.leap(goal);
        s.under = 0;
        s.mode = 'fight';
        return true;
      }
      return false;
    },
    flares: () => io.flares(),
    arc() {
      if (s.emp > 0) return false;
      s.arc = ARC.warns;
      emit({ type: 'empWind', id: foe.id, radius: ARC.radius, wind: ARC.warns });
      return true;
    },
    clamp() {
      if (to.length() > CLAMP.reach || !inFight()) return false;
      s.reaches = CLAMP.warns;
      emit({ type: 'starwakeClamp', id: foe.id, what: 'reaches', lasts: CLAMP.warns, pos: f.position.clone() });
      return true;
    },
    strike() {
      for (let k = 0; k < STRIKE.shells; k++) io.strike(k);
      leg('out'); // it stands off to watch it fall
      return true;
    },
    drive() {
      s.over = DRIVES.lasts;
      foe.kit.module = OVERDRIVE;
      OVERDRIVE.active = DRIVES.lasts;
      s.trigger = 0;
      it.sat = 0;
      return true;
    },
    surge() {
      s.surge = SURGE.lasts;
      s.trigger = 0;
      return true;
    },
  };
  /** What you have been doing, for its answers: `turn` your nose's turning (radians a second), this step's `d` and `tailed`. */
  function watch(d, turn, dt) {
    const on = inFight() && m.elapsed >= FIRES, opens = rel.copy(there.vel).sub(f.velocity).dot(to) > 0;
    it.fled = on && (d > CHASE.far || (d > CHASE.run && opens && you.flight.boosting)) ? it.fled + dt : 0;
    it.straight = on && turn < 0.15 ? it.straight + dt : 0;
    it.sat = on && to.dot(nose) < TAIL.behind * d && -to.dot(yours) > TAIL.nose * d ? it.sat + dt : Math.max(0, it.sat - 0.5 * dt);
    it.faced = on && to.dot(nose) > 0.97 * d && d < 300 ? it.faced + dt : 0;
  }
  /** Its answers under way a step on: the arcs' ring, the clamp's light and hold, its guns' haste. */
  function stepUnderWay(dt) {
    const d = to.copy(there.at).sub(f.position).length();
    s.over = Math.max(0, s.over - dt);
    if (s.over === 0 && foe.kit.module) foe.kit.module = null;
    s.surge = Math.max(0, s.surge - dt);
    s.lull += dt;
    s.under = s.lull < BLINKS.lull ? s.under + dt : 0;
    if (s.arc > 0) {
      foe.kit.empWind = s.arc = Math.max(0, s.arc - dt);
      if (s.arc === 0) {
        io.arc();
        s.sign = -s.sign;
        escape.copy(there.right).multiplyScalar(s.sign).addScaledVector(yours, 0.9).normalize(); // and it is away
        at('tail', TAIL.breaks);
      }
    }
    if (s.reaches > 0 && (s.reaches -= dt) <= 0 && inFight() && d < CLAMP.reach && !you.flight.boosting && io.takes()) {
      s.tow = CLAMP.holds;
      s.strain = 0;
      emit({ type: 'starwakeClamp', id: foe.id, what: 'holds', lasts: CLAMP.holds, pos: you.flight.position.clone() });
      if (foe.kit.secondaries[0]) foe.kit.secondaries[0].charges = Math.max(1, foe.kit.secondaries[0].charges); // its heavy gun
    }
    if (s.tow > 0) {
      s.tow -= dt;
      s.strain = you.flight.boosting ? s.strain + dt : 0;
      if (s.tow <= 0 || s.strain >= CLAMP.strain || !inFight() || d <= CLAMP.to || !io.takes()) {
        s.tow = 0;
        emit({ type: 'starwakeClamp', id: foe.id, what: 'off', lasts: 0, pos: you.flight.position.clone() });
      } else you.flight.position.addScaledVector(to, (-CLAMP.pulls * dt) / d);
    }
    foe.tow = s.reaches > 0 ? 1 - s.reaches / CLAMP.warns : s.tow > 0 ? 1 : 0;
  }
  let volleyHarm = 0;
  /** Adds the harm of your shot `b` if it will be on it within BLINKS.soon as both fly now. */
  function nearShot(b) {
    if (b.owner !== 'player') return;
    rel.copy(f.position).sub(b.pos);
    goal.copy(b.vel).sub(f.velocity);
    const v2 = goal.lengthSq(), t = v2 > 0 ? rel.dot(goal) / v2 : -1;
    if (t > 0 && t <= BLINKS.soon && rel.addScaledVector(goal, -t).lengthSq() < (HIT * 1.6) ** 2) volleyHarm += b.damage;
  }

  /** What is about to hurt it that it can fly out of: `escape` the way out; whether there is. */
  let danger = false, fired = false; // (fired: a shot of its main gun left it, this step)
  function heavy(o) {
    if (o.owner !== 'player') return;
    if (o.kind === 'shell') {
      rel.copy(o.pos).addScaledVector(o.vel, o.life).sub(f.position);
      const r = o.blast * DANGER.shell;
      if (o.life < 1.6 && rel.lengthSq() < r * r) flee(rel);
    } else if (o.kind === 'mine' && rel.copy(o.pos).sub(f.position).lengthSq() < DANGER.mine ** 2) flee(rel);
  }
  /** Away from `from` (off it), and across its own way if that is the same. */
  function flee(from) {
    danger = true;
    escape.copy(from).negate();
    escape.addScaledVector(nose, Math.max(0.2 * from.length(), 1));
    if (escape.lengthSq() < 1e-6) escape.copy(up);
    escape.normalize();
  }
  function lookOut() {
    danger = false;
    sim.ordnance.forEachActive(heavy);
    const lance = you.secondaries?.[you.selected];
    if (!danger && lance?.phase === 'charging' && -to.dot(yours) >= DANGER.line * to.length()) { // the light at your nose, and its own ship before it
      danger = true;
      escape.copy(to).normalize().cross(up);
      if (escape.lengthSq() < 1e-6) escape.copy(side);
      escape.normalize().multiplyScalar(s.sign).addScaledVector(nose, 0.3).normalize();
    }
  }

  function uncloak() {
    foe.cloaked = foe.hidden = false;
    Object.assign(s, { cloaked: 0, trigger: 0, mode: 'fight' });
    emit({ type: 'starwakeCloak', id: foe.id, on: false, pos: f.position.clone() });
  }
  /** Whether it may fire on you now; `guess`: on where it takes you to be too. */
  const able = (guess = false) => (inFight() || (guess && reckons())) && !m.done && !great.busy && !road.quiet && !wreck?.quiet && !jump?.quiet && !ways?.winds && sees() && s.cloaked <= 0 && s.change === 'none' && m.elapsed >= FIRES;
  const at = (mode, lasts) => { s.mode = mode; s.until = sim.time + lasts; };

  /** Where it flies and why it boosts, this step: `goal` a direction, the throttle, and the reason, or null. */
  function fly(d, dt) {
    const now = sim.time;
    if (great.busy && !you.alive) great.end(m.elapsed); // nobody is left to come at
    if (great.busy) return flyGreat(d, dt);
    if (wreck?.quiet) return flyPlace(d, dt);
    if (ways?.winds) return wind(dt);
    if (road.communion.on) { // among the many, or drifting off
      controls.throttle = 0;
      controls.boost = controls.fire = false;
      road.communion.flies(dt, f, you.flight, controls.drift = slide, goal);
      steerTo(f, goal, UP, undefined, undefined, controls);
      return;
    }
    let why = null, throttle = 1;
    controls.fire = false;
    controls.drift = null;
    lookOut();
    if (danger && s.mode !== 'danger' && !road.warm.on) at('danger', DANGER.lasts);
    const tailed = d < TAIL.far && to.dot(nose) < TAIL.behind * d && -to.dot(yours) > TAIL.nose * d;
    s.tailRest = Math.max(0, s.tailRest - dt);
    s.tailed = tailed ? s.tailed + dt : 0;
    if (s.mode !== 'danger' && s.mode !== 'tail' && s.tailed > TAIL.sits && now - foe.hurtAt < TAIL.hit && s.tailRest === 0) {
      s.sign = rng.chance(0.5) ? 1 : -1;
      at('tail', TAIL.breaks);
      escape.copy(there.right).multiplyScalar(s.sign).addScaledVector(there.up, rng.range(-0.6, 0.6)).addScaledVector(yours, 0.9).normalize();
    }
    if (now >= s.until && s.mode !== 'fight') {
      if (s.mode === 'tail') s.tailRest = TAIL.rests;
      s.mode = 'fight';
      turnIn(d);
    }
    if (road.warm.on) { // slow, turned to you, its warmth about it
      goal.copy(mark).sub(f.position).normalize();
      throttle = 0;
      controls.drift = slide.copy(warmWay).multiplyScalar(WARM.speed);
    } else if (s.mode === 'danger' || s.mode === 'tail') {
      if (s.mode === 'danger' && danger) s.until = Math.max(s.until, now + 0.2);
      goal.copy(escape);
      why = s.mode;
    } else if (s.emp > 0 || s.arc > 0) { // its ring closes in: it draws back meanwhile, so that whoever turns away gets out
      goal.copy(to).normalize();
      throttle = 0;
      controls.drift = slide.copy(goal).multiplyScalar(-0.8 * foe.params.maxSpeed);
    } else if (s.cloaked > 0) { // unseen, it goes to your other side
      goal.copy(yours).addScaledVector(there.right, 0.6 * s.sign).setLength(140).add(there.at).sub(f.position);
      throttle = throttleFor(f, foe.params, there.vel.length() + goal.length());
      goal.normalize();
    } else if (s.change !== 'none' || s.hold > CHANGE.fresh / 2) { // before you, its back to you
      const off = place(d, CHANGE.before, 0, 0), ahead = off * goal.dot(yours);
      if (off > 130 && s.change === 'comes' && goal.dot(nose) > 0.6) why = 'front';
      goal.multiplyScalar(Math.min(1, off / 60)).addScaledVector(yours, 0.8).normalize();
      throttle = throttleFor(f, foe.params, there.vel.length() + ahead * 0.9);
    } else {
      throttle = jump ? station(d) : hunt(d, dt);
      if (!jump && s.leg === 'out' && to.dot(yours) > 0 && goal.dot(nose) > 0.35) why = 'round';
    }
    if (s.mode === 'fight' && s.cloaked <= 0 && s.change === 'none' && !road.warm.on) {
      const opens = rel.copy(there.vel).sub(f.velocity).dot(to) > 0;
      if ((d > CHASE.far || (d > CHASE.run && opens && inFight() && you.flight.boosting) || (drive.on && drive.why === 'chase' && d > CHASE.to)) && goal.dot(nose) > 0.8) why = 'chase';
    }
    const pressed = stepDrive(drive, why, f.boost / foe.params.boostMax, dt);
    if (pressed) foe.burn = null; // its boost puts out what burns on it
    if (pressed !== s.pressed) {
      s.pressed = pressed;
      emit({ type: 'starwakeBoost', id: foe.id, on: pressed, why: drive.why, pos: f.position.clone() });
    }
    if (drive.spent !== s.spent) {
      s.spent = foe.dim = drive.spent;
      emit({ type: 'starwakeSpent', id: foe.id, spent: s.spent, pos: f.position.clone() });
    }
    controls.boost = pressed;
    controls.throttle = throttle;
    shy();
    steerTo(f, goal, UP, undefined, undefined, controls);
  }
  const UP = new Vector3(0, 1, 0);
  /** In the wreck and the jump: off what it would fly into, the way its nose goes and the way it slides. */
  function shy() {
    if (jump && jump.shies(f.position, controls.drift ?? f.velocity, off.set(0, 0, 0)).lengthSq() > 0) {
      controls.drift?.addScaledVector(off, 0.4 * foe.params.maxSpeed);
      if (!facesYou) goal.add(off).normalize();
    }
    if (!wreck?.on || io.shies(off.set(0, 0, 0)).lengthSq() === 0) return;
    controls.drift?.addScaledVector(off, foe.params.maxSpeed);
    goal.add(off).normalize();
  }
  const off = new Vector3();
  let facesYou = false; // in the jump, by its station
  /** In the jump: to its place about you, its nose on you, or on along the road. The throttle; `goal` the way its nose goes. */
  function station(d) {
    const g = MAIN[gun.main] ?? MAIN.pulse;
    jump.spot(there.at, g.near, slide).sub(f.position);
    const far = slide.length();
    facesYou = !ways.sends && (jump.where === 'behind' || jump.facing);
    if (facesYou) goal.copy(mark).sub(f.position).normalize();
    else goal.copy(slide).addScaledVector(jump.way, -slide.dot(jump.way)).multiplyScalar(1 / 60).clampLength(0, 0.5).add(jump.way).normalize();
    controls.drift = slide.multiplyScalar(1.6).add(there.vel).clampLength(0, far > 130 || d > CHASE.to ? foe.params.boostSpeed : foe.params.maxSpeed);
    return facesYou ? 0 : 1;
  }
  /** The jump a step on, and the way out of it. */
  function stepJump(dt) {
    jump.step(dt);
    const was = ways.busy;
    if (ways.winds && foe.stun > 0) ways.end(); // stunned, it breaks off, as it does a dash
    ways.step(dt);
    if (was && !ways.busy) { great.nextAt = Math.max(great.nextAt, m.elapsed + PACE.apart); great.restsTill = m.elapsed + 1; }
    if (jump.leaving === null) {
      if (you.alive && share() <= JUMP.to && !great.busy && s.change === 'none') { hush(); ways.end(); jump.leave(); }
      else if (inFight() && !jump.quiet && !great.busy && s.change === 'none' && s.hold === 0 && s.cloaked <= 0 && s.emp <= 0 && s.arc <= 0 && s.reaches <= 0 && s.tow <= 0 && m.elapsed >= great.restsTill && ways.due(jump.t)) wayBegins();
    } else if (jump.over && you.alive) out();
  }
  /** It begins `kind` of what it does with the road, or the next. */
  function wayBegins(kind) {
    ways.begin(kind);
    if (!ways.winds) return;
    if (gun.second) resetSecondary(arms.second[gun.second][0]);
    foe.line = null;
    foe.kit.glint = 0;
    s.held = false;
  }
  /** As it winds the stair: round the wall ahead of you, its guns turned in. */
  function wind(dt) {
    ways.winding(slide).sub(f.position);
    controls.fire = controls.boost = false;
    controls.throttle = 1;
    controls.drift = f.velocity.copy(slide).divideScalar(ways.laying ? dt : 0.25).clampLength(0, 1.6 * foe.params.boostSpeed);
    jump.local(f.position, rel);
    goal.copy(jump.side).multiplyScalar(-rel.x).addScaledVector(jump.up, -rel.y).normalize().addScaledVector(jump.way, 0.4).normalize();
    steerTo(f, goal, UP, undefined, undefined, controls);
  }
  /** Nothing of its is in the air, nor under way. */
  function hush() {
    if (foe.cloaked) uncloak();
    io.clears();
    great.lightOut();
    blow(trail, sim.time, 0);
    Object.assign(s, { over: 0, surge: 0, arc: 0, reaches: 0, tow: 0, held: false });
    if (gun.second) resetSecondary(arms.second[gun.second][0]);
    foe.line = null;
    foe.kit.glint = foe.kit.empWind = s.emp = 0;
  }
  /** As it sews, along its thread; and out of the wreck, into the jump it has torn. */
  function flyPlace(d, dt) {
    const { needle, tear } = wreck;
    controls.fire = false;
    controls.throttle = 1;
    controls.boost = true;
    if (wreck.sewing) {
      const along = Math.min(1, ((needle.t + dt) * NEEDLE.speed) / needle.long);
      needle.way.getPointAt(along, goal).applyQuaternion(wreck.turn).add(wreck.at).sub(f.position);
      controls.drift = f.velocity.copy(goal).divideScalar(dt).clampLength(0, 1.6 * NEEDLE.speed);
      goal.normalize();
    } else { // to it, then through it
      controls.drift = null;
      if (wreck.leaving < TEAR.opens) goal.copy(wreck.tear.way);
      else {
        const left = Math.max(TEAR.in - wreck.leaving, dt);
        goal.copy(tear.at).sub(f.position);
        controls.drift = f.velocity.copy(goal).divideScalar(left).clampLength(0, 3 * NEEDLE.speed);
        goal.normalize();
      }
    }
    steerTo(f, goal, UP, undefined, undefined, controls);
  }
  /** A word of your own, in the comms, the first time `what` is seen. */
  function hint(what, text) {
    if (said.has(what)) return;
    said.add(what);
    emit({ type: 'callout', what: STARWAKE, name: HINTS.by, text });
  }
  /** The wreck a step on: its wound, its needle, and the way out of it. */
  function stepWreck(dt) {
    const w = wreck, { needle } = w;
    if (++s.looks % 6 === 0) s.sees = io.touch(f.position, there.at, 0) === null;
    const sewed = w.sewing;
    w.step(dt, m.elapsed >= FIRES && inFight() && share() < 1 && w.leaving === null);
    if (sewed && w.pulls) { // it turns on you as it pulls its thread tight
      f.velocity.clampLength(0, foe.params.maxSpeed);
      s.shunned = 0;
      leg('in');
    }
    if (w.closing > 0 && share() > WRECK.to) hint('wound', WOUND_HINT);
    if (w.leaving !== null) {
      if (w.gone && !foe.hidden) { foe.hidden = true; trail.broken = true; emit({ type: 'starwakeWreck', what: 'in', id: foe.id, pos: w.tear.at.clone() }); }
      if (w.leaving >= TEAR.draws && you.alive) { // you are drawn after it
        goal.copy(w.tear.at).sub(you.flight.position);
        you.flight.velocity.copy(goal).divideScalar(Math.max(TEAR.through - w.leaving, dt));
      }
      if (w.leaving >= TEAR.through && you.alive) { wreck.end(); wreck = null; enters(); }
      return;
    }
    if (you.alive && share() <= WRECK.to && !great.busy && !w.sewing && s.change === 'none') {
      hush();
      w.leave(yours);
      once('tears', TEARS_SAYS);
    } else if (inFight() && !great.busy && s.change === 'none' && s.hold === 0 && s.cloaked <= 0 && s.emp <= 0 && m.elapsed >= great.restsTill && w.due(m.elapsed) && w.begins(f, m.elapsed)) {
      once('sews', SEWS_SAYS);
      if (gun.second) resetSecondary(arms.second[gun.second][0]);
      foe.line = null;
      foe.kit.glint = 0;
      s.held = false;
      trail.broken = true;
    }
    if (needle.mode !== 'none') great.nextAt = Math.max(great.nextAt, m.elapsed + 2); // (one great attack at a time, and they take turns)
    else if (needle.nextAt === Infinity) needle.nextAt = m.elapsed + NEEDLE.every;
  }
  /** Into the jump: nothing of the sector is left, and it is before you on the road. */
  function enters() {
    io.through();
    s.past = true;
    before(110, 0.6 * foe.params.maxSpeed);
    jump = createJump(you, rng.fork('the jump'), { burn: io.burn, emit: (what, pos) => emit({ type: 'starwakeJump', what, id: foe.id, pos: pos.clone() }) });
    ways = createJumpGreat(jump, you, there, f, rng.fork('the road'), { strikes, emit: (what, kind, k) => emit({ type: 'starwakeJump', what, kind, k, id: foe.id, pos: f.position.clone() }) });
    great.nextAt = m.elapsed + PACE.first + 6;
    emit({ type: 'starwakeJump', what: 'in', id: foe.id, pos: f.position.clone() });
  }
  /** Where the road ends you are both thrown out, and it waits before you in the dark. */
  function out() {
    jump = ways = null;
    before(300, foe.params.maxSpeed);
    turnIn(300);
    emit({ type: 'starwakeJump', what: 'out', id: foe.id, pos: f.position.clone() });
  }
  /** It is `far` before you, its nose on you, both flying on at `speed` out of the dark of a jump. */
  function before(far, speed) {
    forwardOf(you.flight.quaternion, yours);
    f.position.copy(you.flight.position).addScaledVector(yours, far);
    f.velocity.copy(yours).multiplyScalar(speed);
    you.flight.velocity.copy(f.velocity);
    f.quaternion.copy(you.flight.quaternion).multiply(ABOUT);
    trail.broken = true;
    trail.born.fill(-Infinity);
    foe.hidden = false;
    s.dark = COMES_TO;
    great.nextAt = m.elapsed + 6;
    s.nextAt = Math.max(s.nextAt, m.elapsed + 4);
    s.hold = CHANGE.fresh;
    s.mode = 'fight';
  }

  /** It gives the sign of a dash no nearer than `near` of the way it is to come from, and before you: that share of the way off along your nose. */
  const SIGNS = Object.freeze({ near: 0.85, before: 0.8 });
  /** Whether there is room before you for a dash to come from: in the jump, not where the wall is. */
  const hasRoom = () => !jump || jump.holds(goal.copy(yours).multiplyScalar(1.2 * DASH.off * DASH.speed).add(there.at));
  let store = 0; // of its boost, as its dash began
  /** It begins a great attack now, if it may: the last pass at the last of its hull, else the dash in its time, once it is before you, with nothing else under way. */
  function beginGreat() {
    if (great.busy || road.quiet || !inFight() || wreck?.quiet || jump?.quiet || ways?.busy) return;
    if (!wreck?.on && !jump && share() <= LAST.at + 1e-6 && road.communion.done) {
      if (road.busy) { road.again.over = true; return; } // what is in the air is flown to its end first
      if (s.cloaked > 0) uncloak();
      Object.assign(s, { arc: 0, reaches: 0, tow: 0, over: 0, change: 'none', nextAt: Infinity, held: false });
      if (gun.next) arm();
      great.lightOut();
      great.begin(0);
      once('last', LAST_SAYS);
    } else if ((road.on ? road.dashes : m.elapsed >= great.nextAt) && s.change === 'none' && s.cloaked <= 0 && s.mode === 'fight' && -to.dot(yours) > 0.5 * to.length() && s.nextAt - m.elapsed > 3 && s.arc <= 0 && s.reaches <= 0 && s.tow <= 0 && sees() && hasRoom()) {
      great.side = -great.side;
      great.begin();
    } else return;
    if (gun.second) resetSecondary(arms.second[gun.second][0]);
    foe.line = null;
    foe.kit.glint = foe.kit.empWind = s.emp = 0;
  }
  /** A great attack flown a step: to its place before you, its sign, and through you (starwakegreat.js). */
  function flyGreat(d, dt) {
    const last = great.pass !== null, ahead = -to.dot(yours);
    let why = null;
    controls.fire = controls.boost = false;
    controls.drift = null;
    controls.throttle = 1;
    great.t += dt;
    if (great.mode === 'sets' && !hasRoom()) { great.end(m.elapsed, 3); foe.lifts = 0; turnIn(d); return void steerTo(f, goal.copy(to).normalize(), UP, undefined, undefined, controls); } // (you have turned to the wall)
    if (great.mode === 'sets') {
      const { from } = great, near = SIGNS.near * from, off = place(d, 1.2 * from, great.side * 30, 20), there_ = d > near && ahead > SIGNS.before * d && (off < 60 || d < 1.25 * from); // (by its place, or far enough off, and before you)
      if (off > 100) why = 'front';
      if (there_ && great.t > (last ? LAST.rests : 0)) great.sign(there.right);
      else if (last ? great.t > LAST.sets && d > near : great.t > DASH.sets) {
        if (last) great.sign(there.right); // from wherever it is: it is never put off for good
        else { great.end(m.elapsed, 5); turnIn(d); }
      }
      if (great.mode === 'sign') emit({ type: 'starwakeDash', id: foe.id, lasts: great.warns, pass: great.pass, pos: f.position.clone() });
    } else if (great.mode === 'sign') {
      great.lifts = Math.min(1, great.t / great.warns);
      goal.copy(to).normalize();
      controls.drift = slide.copy(there.vel).clampLength(0, foe.params.maxSpeed);
      if (great.t >= great.warns) {
        rel.copy(there.vel);
        if (!leadTarget(f.position, there.at, rel, great.speed, mark)) mark.copy(there.at);
        if (wreck?.on && io.touch(f.position, rel.copy(mark).sub(f.position).setLength(mark.distanceTo(f.position) + DASH.past).add(f.position), HIT + 6) !== null) { great.end(m.elapsed, 4); foe.lifts = 0; turnIn(d); return; } // a piece lies in its way: broken off
        great.go(f.position, mark);
        store = f.boost;
        emit({ type: 'starwakeGoes', id: foe.id, pos: f.position.clone() });
      }
    } else {
      goal.copy(great.line);
      controls.drift = f.velocity.copy(great.line).multiplyScalar(great.speed);
      controls.boost = true;
      f.boost = Math.max(store, 0.3 * foe.params.boostMax); // (its store pays for no dash)
      const harm = inFight() ? great.strikes(there.at, f, you.radius) : 0;
      if (harm > 0) { io.burn(wreck?.on ? WRECK.dash.harm : harm); emit({ type: 'starwakeRam', id: foe.id, pos: you.flight.position.clone() }); }
      if (great.t >= great.lasts) {
        f.velocity.setLength(foe.params.maxSpeed);
        f.boost = store;
        if (last && great.pass + 1 >= LAST.speeds.length) { great.end(m.elapsed); api.beaten(); return; }
        if (last) great.begin(great.pass + 1);
        else { great.end(m.elapsed, wreck?.on ? WRECK.dash.every : undefined); leg('out'); }
      }
    }
    foe.lifts = last ? 1 : great.lifts; // its plates, lifting; in the last pass open for good
    great.beside(f);
    if (great.mode === 'sets') controls.boost = stepDrive(drive, why, last ? 1 : f.boost / foe.params.boostMax, dt);
    if (last && great.mode === 'sets') f.boost = Math.max(f.boost, 0.3 * foe.params.boostMax);
    if (great.mode !== 'goes') shy();
    steerTo(f, goal, UP, undefined, undefined, controls);
  }

  /** A blow of the road's: the share of your hull, and your ship is seen and heard to take it. */
  function strikes(harm) { io.burn(harm); emit({ type: 'starwakeRam', id: foe.id, pos: you.flight.position.clone() }); }
  /** What its great attacks at the end of the road do in the world (starwakebreath.js, starwakestars.js). */
  const breathes = {
    turns: (i) => emit({ type: 'starwakeTurns', id: foe.id, shell: i, lasts: BREATH.turns, pos: f.position.clone() }),
    flies: io.dart,
    goes(i) {
      if (i === 0) blow(trail, sim.time);
      emit({ type: 'starwakeBreath', id: foe.id, shell: i, pos: road.breath.shells[i].heart.clone() });
    },
    touches: io.burn,
  }, figures = {
    casts: (k) => emit({ type: 'starwakeCasts', id: foe.id, kind: road.stars.kind, star: k, pos: f.position.clone() }),
    joins: () => emit({ type: 'starwakeJoins', id: foe.id, kind: road.stars.kind, lasts: STARS.joins, pos: road.stars.stars[0].at.clone() }),
    runs: (k) => emit({ type: 'starwakeRuns', id: foe.id, star: k, pos: road.stars.stars[k].at.clone() }),
    bursts: (at) => (road.stars.kind === 'opens' ? emit({ type: 'starwakeShell', id: foe.id, pos: at }) : io.bursts(at)),
    stands: io.star,
    opens(boss) {
      emit({ type: 'starwakeWindow', id: foe.id, what: 'opens', boss, pos: road.stars.window.at.clone() });
      if (!said.has(boss)) { said.add(boss); emit({ type: 'callout', what: STARWAKE, name: HINTS.by, text: BOSS_SAYS[boss] }); }
    },
    warns: (boss, lasts, lot) => emit({ type: 'starwakeWindow', id: foe.id, what: 'warns', boss, lasts, k: lot, pos: road.stars.window.at.clone() }),
    fires: (boss, k) => emit({ type: 'starwakeWindow', id: foe.id, what: 'fires', boss, k, pos: road.stars.window.at.clone() }),
    looses(star, vel, life) {
      star.vel.copy(vel);
      star.life = life;
      emit({ type: 'starwakeLoose', id: foe.id, pos: star.pos.clone() });
    },
    burns: io.burn,
    strikes,
  }, returns = {
    leaves: (i) => emit({ type: 'starwakeAgain', id: foe.id, what: 'leaves', chase: i, pos: you.flight.position.clone() }),
    aims: (lasts) => emit({ type: 'starwakeAgain', id: foe.id, what: 'aims', lasts, pos: road.again.position.clone() }),
    strikes,
    gathers: () => emit({ type: 'starwakeAgain', id: foe.id, what: 'gathers', pos: road.again.position.clone() }),
    stands() {
      road.twin = io.twin(road.again.position, road.again.quaternion);
      emit({ type: 'starwakeAgain', id: road.twin.id, what: 'stands', pos: road.again.position.clone() });
    },
  };
  const communes = (what) => emit({ type: 'starwakeCommunion', what, before: io.before === true });
  let dark = null; // your violet self while the sky is open: it goes dark, and is back as hurt as it was
  const opened = {
    stands(at) {
      f.position.copy(at);
      f.velocity.copy(you.flight.velocity);
      trail.broken = true; // (nothing joins where it was to where it stands)
    },
    mends: (part) => { const { hull, hullMax } = foe.dmg; if (share() > LAST.at + 1e-6) foe.dmg.hull = Math.max(hull, Math.min(COMMUNION.most * hullMax, hull + part * hullMax)); },
    says: ({ text, by }) => emit({ type: 'callout', what: STARWAKE, name: by ?? SHIPS[sim.ship.id].name, text }),
    empties() { s.emptied = true; io.empties(); },
    homes() { if (s.emptied) io.returns(); s.emptied = false; },
    fires: (pos, vel) => io.dart(pos, vel, SHOT_LIFE, null),
  };
  /** The sky opens: nothing else is in the air, and nothing marks it. */
  function openSky() {
    io.clears();
    great.lightOut();
    blow(trail, sim.time, 0);
    foe.hidden = true;
    s.over = s.surge = s.burnt = 0;
    if (road.twin) { dark = road.twin; road.twin = null; io.unmakes(dark); }
  }
  /** Every eye turns to you: the light harms nobody, so nothing it fired is left, nor its wake. */
  function lights() {
    io.clears();
    blow(trail, sim.time, 0);
    communes('light');
  }
  /** …and is sky again. */
  function closeSky() {
    foe.hidden = false;
    if (dark && you.alive && !m.done) {
      goal.set(0.55, 0.2, -1).multiplyScalar(AGAIN.before).applyQuaternion(you.flight.quaternion).add(you.flight.position);
      road.twin = io.twin(goal, you.flight.quaternion, dark);
      emit({ type: 'starwakeAgain', id: road.twin.id, what: 'stands', pos: goal.clone() });
    }
    dark = null;
  }
  /** The end of the road a step on (starwakerounds.js): its rounds, and what is in the air of them. */
  function stepRoad(dt) {
    const seen = inFight(), quiet = road.quiet;
    const began = road.step(dt, share(), seen && (share() > LAST.at + 1e-6 || !road.communion.done) && !great.busy && s.change === 'none' && s.hold === 0 && s.cloaked <= 0 && s.arc <= 0 && s.emp <= 0 && s.reaches <= 0 && s.tow <= 0, great.busy, you.flight);
    if (began !== null) {
      if (!trail.stays) keep(trail, sim.time); // it no longer fades
      once('road', ROAD_SAYS);
      if (began === 'warm') warmWay.copy(there.right).multiplyScalar(s.sign).addScaledVector(yours, 0.6).normalize();
      if (began === 'communion') { openSky(); communes('opens'); }
      if (began === 'breath' && road.round >= s.hints && road.round < 2) { s.hints = road.round + 1; s.hintAt = m.elapsed + HINTS.after; }
      if (began !== 'dash') {
        if (gun.second) resetSecondary(arms.second[gun.second][0]);
        foe.line = null;
        foe.kit.glint = 0;
        s.held = false;
      }
    }
    road.breath.step(dt, f, you.flight, you.hitRadius ?? you.radius, seen, breathes);
    road.stars.step(dt, f, you.flight, you.hitRadius ?? you.radius, seen, figures);
    road.warm.step(dt, rel.copy(you.flight.position).sub(f.position).length(), seen, io.burn);
    road.again.step(dt, you.flight, you.hitRadius ?? you.radius, seen, returns);
    if (m.elapsed >= s.hintAt && !road.communion.on) {
      if (s.hints === 1) emit({ type: 'starwakeHint' });
      else emit({ type: 'callout', what: STARWAKE, name: HINTS.by, text: HINTS.text });
      s.hintAt = Infinity;
    }
    const { communion } = road, was = communion.mode;
    communion.step(dt, f, you.flight, opened);
    if (was !== communion.mode) (communion.mode === 'light' ? lights : communes)(communion.mode);
    if (was === 'rests' && !communion.on) closeSky();
    if (road.twin && !road.twin.alive) falter();
    if (quiet && !road.quiet) great.restsTill = m.elapsed + 1;
    s.falters = Math.max(0, s.falters - dt);
    foe.dim = drive.spent || s.falters > 0 || communion.on; // (among the many its engines are as dark as theirs)
    if (road.on && !great.busy) foe.lifts = s.falters > 0 ? 1 : road.breath.lifts;
  }
  /** Nothing of the road goes on, and none of its stars is left standing. */
  function endRoad() {
    for (const { shell, serial } of road.stars.stars) if (shell?.active && shell.serial === serial) sim.ordnance.kill(shell);
    foe.hidden = s.cloaked > 0;
    dark = null;
    opened.homes(); // (cut short)
    road.end();
  }
  /** Your violet self is shot down. */
  function falter() {
    road.twin = null;
    if (m.done || !you.alive) return;
    s.falters = foe.stun = FALTERS.lasts;
    if (s.cloaked > 0) uncloak();
    emit({ type: 'starwakeFalters', id: foe.id, lasts: FALTERS.lasts, pos: f.position.clone() });
  }

  /** It comes in at you, or, too near for it, goes out first. */
  const turnIn = (d) => leg(d < 60 ? 'out' : 'in');
  function leg(way) {
    s.outrun = way === 'in' && s.leg === 'out' && -to.dot(yours) < 40; // you fly on from it, and it could not get before you: then it fires from where it is
    s.leg = way;
    s.legT = 0;
    if (way === 'out') { s.side = -s.side; s.high = rng.range(-1, 1); }
    if (way === 'out' && wreck?.on && rel.copy(wreck.at).sub(there.at).lengthSq() > 200 ** 2) s.side = rel.dot(there.right) > 0 ? 1 : -1; // it leads you back among the pieces
  }
  /** On you (PASS), or out before you. The throttle; `goal` the way its nose goes. */
  function hunt(d, dt) {
    const g = MAIN[gun.main] ?? MAIN.pulse, ahead = -to.dot(yours), before = ahead > 0.6 * d; // (how far before you it is)
    s.legT += dt;
    s.shunned = ahead < 0 && inFight() ? s.shunned + dt : 0;
    const hunted = s.shunned > SHUNS;
    if (hunted ? s.leg === 'out' : s.leg === 'in' ? s.legT > (before ? (wreck?.on ? WRECK.front : PASS.front) : PASS.blind) || (!before && d < g.near && !s.outrun) : ahead > g.far || s.legT > (ahead < 40 ? PASS.past : PASS.out)) leg(s.leg === 'in' ? 'out' : 'in');
    if (wreck?.on && s.leg === 'out' && s.legT < WRECK.leads && wreck.t > WRECK.gathers && wreck.due(m.elapsed) && !hunted && wreck.leads(goal) !== null) { // it leads you into the gap it would sew
      const far = goal.sub(f.position).length();
      goal.divideScalar(far || 1);
      return throttleFor(f, foe.params, Math.min(far, there.vel.length() + 160 - d));
    }
    if (s.leg === 'in') {
      goal.copy(mark).sub(f.position).normalize();
      if (before) { // sliding: your own way, to its place before you, swaying
        controls.drift = slide.copy(there.vel).addScaledVector(to, (d - g.near) / d).addScaledVector(there.right, s.side * PASS.sways * Math.cos(2.2 * s.legT)).clampLength(0, comesOut(d) ? foe.params.boostSpeed : foe.params.maxSpeed);
        return 0;
      }
      return throttleFor(f, foe.params, there.vel.length() * Math.max(0, yours.dot(nose)) + (d - g.near) * 0.7 + 10);
    }
    place(d, g.far * 1.25, s.side * PASS.aside * g.far, s.high * PASS.over * g.far);
    return 1;
  }
  /** `goal` the way to so far before you, aside and over; from behind you by you, never through you. How far off that place is. */
  function place(d, far, aside, over) {
    if (-to.dot(yours) < 15) goal.copy(yours).multiplyScalar(60).addScaledVector(there.right, (to.dot(there.right) > 0 ? -1 : 1) * PASS.by);
    else goal.copy(yours).multiplyScalar(far).addScaledVector(there.right, aside).addScaledVector(there.up, over);
    const off = goal.add(there.at).sub(f.position).length();
    goal.divideScalar(Math.max(off, 1e-6));
    if (d < PASS.room) goal.addScaledVector(rel.copy(yours).multiplyScalar(to.dot(yours)).sub(to), (2 * (PASS.room - d)) / (PASS.room * d)).normalize(); // aside, never back
    return off;
  }
  /** Whether it is on its way out of the Gate's broken heart to you, as fast as it flies. */
  const comesOut = (d) => Boolean(wreck?.on) && wreck.t < COMES && d > CHASE.to;
  const slide = new Vector3(), warmWay = new Vector3();

  /** Where its guns are laid: where you will be when a shot is there, straying a little and slowly. */
  function lay(d, dt) {
    if (foe.kit.glint > 0) { // a rail's line lies where it was laid as it lit, and the slug goes along it; past its nose, it is called off
      mark.copy(foe.kit.laid);
      if (rel.copy(mark).sub(f.position).angleTo(nose) > SWINGS) foe.kit.glint = 0;
      return;
    }
    foe.kit.laid = mark;
    const speed = foe.kit.primary?.shot.speed || 600;
    rel.copy(there.vel).sub(f.velocity);
    if (!leadTarget(f.position, there.at, rel, speed, mark)) mark.copy(there.at);
    s.wander += dt;
    const w = s.wander, stray = STRAYS * d;
    mark.addScaledVector(side, stray * Math.sin(w * 1.7 + phases[0]) + 0.6 * stray * Math.sin(w * 3.9 + phases[1])).addScaledVector(up, stray * Math.sin(w * 1.3 + phases[2]) + 0.6 * stray * Math.sin(w * 4.3 + phases[3]));
  }

  /** Whether its main gun fires: by the gun's own on and off, its sign first, you in reach and before it. */
  function stepMain(d, able, dt) {
    const p = foe.kit.primary;
    if (!p) return;
    const g = MAIN[p.id], bears = able && s.hold === 0 && d < g.reach && rel.copy(mark).sub(f.position).dot(nose) > Math.cos(LAYS) * rel.length();
    s.trigger -= dt;
    if (s.held && (s.trigger <= 0 || !able)) {
      s.held = false;
      s.trigger = g.off;
    } else if (!s.held && bears && s.trigger <= 0) {
      s.held = true;
      s.trigger = g.on + (p.id === 'rail' ? 0 : g.warns); // a rail's is the kit's own glint
      if (g.warns > 0 && p.id !== 'rail') emit({ type: 'starwakeWinds', id: foe.id, gun: p.id, lasts: g.warns, pos: f.position.clone() });
    }
    stepPrimary(p, s.held, dt);
    const warned = p.id === 'rail' || g.on + g.warns - s.trigger >= g.warns;
    controls.fire = s.held && warned && bears;
  }

  /** Its second gun, held and let go as a pilot's is. */
  function stepSecond(d, able, dt) {
    const w = foe.kit.secondaries[0];
    if (!w) return;
    const g = SECOND[w.id], ready = able && s.hold === 0, cos = Math.cos((g.cone * Math.PI) / 180), before = to.dot(nose);
    const bears = ready && d < g.reach && d > (g.least ?? 0) && (w.id === 'mines' ? -before : before) > cos * d;
    let held = false;
    if (w.use === 'click') {
      if (w.id === 'emp') {
        if (s.emp > 0) {
          if (!able) s.emp = 0;
          else held = (s.emp -= dt) <= 0;
          foe.kit.empWind = Math.max(0, s.emp);
        } else if (bears && w.charges > 0) {
          s.emp = g.wind;
          emit({ type: 'empWind', id: foe.id, radius: w.stats.radius, wind: g.wind });
        }
      } else held = bears && w.charges > 0 && !w.wasHeld;
      if (w.id === 'mines' && w.charges === w.stats.charges) s.lays = true; // three at once, then none till it has three again
      if (w.id === 'mines') { held &&= s.lays; if (w.charges === 0) s.lays = false; }
    } else {
      if (w.phase !== 'idle' && !(ready && d < g.reach * 1.2 && before > 0)) resetSecondary(w);
      const done = w.phase === 'locked' || (w.phase === 'painting' && w.painted.length > 0 && w.paintT <= 0) || (w.phase === 'charging' && w.chargeT >= w.stats.chargeTime);
      held = (w.phase !== 'idle' || (bears && w.charges > 0 && !w.wasHeld)) && !done;
      if (w.phase === 'charging') layLine(w);
      else foe.line = null;
    }
    const was = w.phase;
    press.held = held;
    const shot = stepSecondary(w, press, dt);
    if (was === 'idle' && (w.phase === 'locking' || w.phase === 'painting')) emit({ type: 'lockWarn', id: foe.id });
    if ((w.phase === 'locking' || w.phase === 'locked' || w.phase === 'painting') && !sim.lockingPlayer.includes(foe)) sim.lockingPlayer.push(foe);
    if (shot && io.second(w.stats, shot)) spendCharge(w);
    if (shot) foe.line = null;
  }
  /** The lance's line: it follows you as it charges, and for the last part of it lies still. */
  function layLine(w) {
    if (w.chargeT >= w.stats.chargeTime * 0.62 && foe.line) return;
    aim.copy(you.flight.velocity).multiplyScalar(w.stats.chargeTime * 0.38).add(you.flight.position).sub(f.position).normalize();
    if (aim.dot(nose) < 0.8) aim.copy(nose);
    foe.line = aim;
  }

  const api = {
    foe, trail, answers, drive, habits, gun, great, ending, road,
    /** How dark it is about you as you go through the jump it tore (0 to 1). */
    get dark() { return Math.max(s.dark / COMES_TO, wreck?.on && wreck.leaving !== null ? 1 - (TEAR.through - wreck.leaving) / 0.6 : 0, 0); },
    get wreck() { return wreck?.on ? wreck : null; },
    get jump() { return jump; },
    /** What it does with the jump's road (starwakejumpgreat.js), and one of them begun now. */
    get ways() { return ways; }, wayBegins,
    /** Whether you are being drawn into the torn jump: nothing of the sector can hurt you. */
    get pulled() { return Boolean(wreck?.on) && wreck.leaving !== null && wreck.leaving >= TEAR.draws; },
    /** Whether the Gate is still to be fought: it is nowhere yet, and the duel begins once that stands broken open. */
    waits: io.waits, begins() { api.waits = false; begins(); },
    /** Where it takes you to be, a flight, while it still fires there though you are gone dark; else null. */
    get guess() { return reckons() ? guess : null; },
    /** Whether the shot now leaving goes along the line that was drawn for it. */
    drawn: () => foe.kit.primary.id === 'rail',
    /** Its main gun's shot this step (the world's kitGun). */
    shot() {
      const shot = primaryShot(foe.kit.primary, sim.tuning);
      if (wreck?.on) shot.damage *= WRECK.harm;
      if (s.over > 0) shot.period /= DRIVES.rate;
      if (road.warm.on || road.again.busy) shot.period /= WARM.rate; // (the violet you hunting is enough to mind)
      if (s.surge > 0) shot.pierce = (shot.pierce ?? 0) + 1;
      return shot;
    },
    /** A shot of its main gun has left it. */
    fires() { fired = true; },
    /** It has lost `hull`, to a `shot` or to what burns on it. */
    struck(hull, shot = true) {
      lostIn[s.bucket] += hull;
      if (hull > 0) wreck?.struck();
      if (shot) {
        s.lull = 0;
        if (road.communion.struck(f.position, you.flight)) road.communion.mode === 'light' ? lights() : communes('tears');
      }
      holds();
    },
    /** A shot of its main gun has hurt you: the acid sprayer's goes on burning. */
    seared() { const g = MAIN[gun.main]; if (g?.burn) { s.burnt = g.burnTime; s.burn = g.burn; } },
    /** Its pulse has caught you: your guns are out for `lasts` s, never your controls. */
    silence(lasts) { s.silenced = lasts; },
    /** How much more of a hit it takes now: it falters. */
    get opens() { return s.falters > 0 ? FALTERS.twice : 1; },
    get silenced() { return s.silenced > 0 || m.done; },
    get changing() { return s.change; },
    /** How it flies: 'in' at you, 'out' before you, 'danger' or 'tail' (it gets away), 'change', or a great attack's mode (starwakegreat.js). */
    get flies() { return great.busy ? great.mode : s.change !== 'none' ? 'change' : s.mode === 'fight' ? s.leg : s.mode; },
    /** Its last pass has gone by: it is not killed. Its engines go out, and it fires no more. */
    beaten() {
      if (m.done) return;
      Object.assign(m, { done: true, won: true, saved: 1, beaten: 0 });
      s.cloaked = s.burnt = s.arc = s.reaches = s.tow = s.over = foe.tow = 0;
      foe.kit.module = null;
      io.spend();
      foe.cloaked = foe.hidden = false;
      foe.dim = true;
      Object.assign(foe, { side: you.side, friendly: true, fenced: false, stopped: true }); // nobody's foe from here: not listed, named or locked onto
      if (great.busy) great.end(m.elapsed);
      great.lightOut();
      endRoad();
      if (wreck?.on || jump) { wreck?.end(); wreck = jump = ways = null; io.through(); s.past = true; } // (only the debug skip can end it in there)
      foe.lifts = 0;
      foe.shuts = share();
      s.falters = foe.stun = 0;
      if (road.twin) io.unmakes(road.twin);
      road.twin = null;
      blow(trail, sim.time, 0);
      bare();
      emit({ type: 'starwakeStops', id: foe.id, pos: f.position.clone() });
    },
    /** Your controls `c`: while it lies before you your ship slows by itself, and where you look is where it comes to. */
    eased(c) {
      if (!m.done || this.aboard) return c;
      eyes.copy(c.aimDir);
      crown.copy(c.aimUp);
      return { ...c, throttle: -1, boost: false, brake: false };
    },
    /** Whether it is yours now, and you fly it down the road. */
    get aboard() { return m.beaten >= END.aboard; },
    /** Whether the sun and planets are gone, for Communion's sky. */
    get emptied() { return s.emptied || s.past; },
    /** Whether the sector has no edge: on that road, and under the open sky. */
    get endless() { return this.aboard || jump !== null || road.communion.on; },
    /** Its controls this step. */
    controls(dt) {
      if (m.done) { // its engines out, it comes to lie where you look
        rest.step(f, you.flight, eyes, crown, dt);
        f.velocity.copy(rest.vel).add(you.flight.velocity);
        Object.assign(controls, { throttle: -1, boost: false, fire: false, drift: f.velocity });
        steerTo(f, rest.nose, rest.back, undefined, 0, controls);
        return controls;
      }
      forwardOf(f.quaternion, nose);
      rightOf(f.quaternion, side);
      upOf(f.quaternion, up);
      look();
      if (s.cloaked > 0 && !you.alive) uncloak(); // nobody left to hide from
      if (road.busy && !you.alive) endRoad();
      to.copy(there.at).sub(f.position);
      const d = Math.max(to.length(), 1e-6);
      const turn = was.lengthSq() > 0 ? was.angleTo(yours) / dt : 0;
      if (inFight()) noteHabits(habits, d, to.dot(nose) < TAIL.behind * d && -to.dot(yours) > TAIL.nose * d, turn, dt);
      watch(d, turn, dt);
      was.copy(yours);
      if (m.elapsed >= SPEAKS) beginGreat();
      if (you.alive) stepChange(d, dt);
      if (you.alive && m.elapsed >= SPEAKS) {
        const id = stepAnswers(answers, it, share(), s.cloaked > 0 || s.change === 'bare' || great.busy || road.holds || wreck?.quiet || jump?.quiet || ways?.busy || m.elapsed < great.restsTill, dt, io.answers ?? (wreck?.on ? EARLY : jump ? INSIDE : null));
        if (id !== null) {
          once(id, ANSWER_NAMES[id]);
          if (id === 'cloak') emit({ type: 'starwakeCloak', id: foe.id, on: true, pos: f.position.clone() });
          if (id === 'phaseblink') { s.trigger = 0; s.held = false; }
          if (id === 'flares' && foe.kit.secondaries[0]) foe.kit.secondaries[0].charges = Math.max(1, foe.kit.secondaries[0].charges); // its second gun at once
          to.copy(there.at).sub(f.position); // it may have leapt
        }
      }
      const now = Math.max(to.length(), 1e-6);
      lay(now, dt);
      fly(now, dt);
      if (wreck?.on && !wreck.quiet && great.mode !== 'goes') io.slides();
      stepMain(now, able(true), dt);
      return controls;
    },
    /** Its second gun, once its guns have fired this step (the world's stepEnemyKits). */
    second(dt) {
      to.copy(there.at).sub(f.position);
      forwardOf(f.quaternion, nose);
      stepSecond(Math.max(to.length(), 1e-6), able() && !road.warm.on && !road.again.busy && !ways?.busy && !(foe.stun > 0), dt); // (in the cold, while your violet self hunts you and while it uses the jump's road, its main gun alone)
    },
    /** The sector a step on: its words, its wake, what burns. */
    step(dt) {
      if (io.inside && !jump && m.elapsed === 0) enters();
      m.elapsed += dt;
      s.silenced = Math.max(0, s.silenced - dt);
      s.dark = Math.max(0, s.dark - dt);
      if (s.cloaked > 0 && (s.cloaked -= dt) <= 0) uncloak(); // (here, so that a stun makes no cloak longer)
      if ((s.bucketT += dt) >= CLOAKS.within / BUCKETS) {
        s.bucketT = 0;
        s.bucket = (s.bucket + 1) % BUCKETS;
        lostIn[s.bucket] = 0;
      }
      if (m.elapsed >= SPEAKS) once('comes', SAYS);
      if (m.elapsed >= SPEAKS && gun.main === null && gun.next === null && s.change === 'none') { pick(); arm(); s.nextAt = FIRES + CHANGE.every - CHANGE.comes / 2; }
      if (m.beaten === null) {
        if (foe.stun > 0) look(); // (stunned it flies by no controls, and sees you all the same)
        if (foe.stun > 0 && (great.mode === 'sign' || great.mode === 'goes')) { // stunned: a dash is broken off, one of the last three begun again
          if (great.pass === null) great.end(m.elapsed, 5);
          else great.begin(great.pass);
          foe.lifts = great.lifts;
          great.beside(f);
        }
        if (m.elapsed >= SPEAKS) stepUnderWay(dt);
        if (wreck?.on) stepWreck(dt);
        else if (jump) stepJump(dt);
        else stepRoad(dt);
        holds();
        stepStaying(foe.dmg.staying, dt);
        if (you.alive && !m.done && s.burnt > 0) {
          s.burnt -= dt;
          io.burn((s.burn / 100) * dt);
        }
        if (s.change === 'none' && !great.busy && !wreck?.quiet && !great.flying && gun.main !== null) great.keep(f, fired ? mark : null, you.flight);
        fired = false;
        great.stepLight(f, you.flight, dt, lightFires);
      } else {
        const was = m.beaten;
        m.beaten += dt;
        if (was < END.aboard && m.beaten >= END.aboard && you.alive) io.board();
        look();
        if (!ending.goesOn && was < END.done && m.beaten >= END.done) emit({ type: 'starwakeOver' });
        foe.shuts = plateShare(m.beaten, share());
        foe.hatch = Math.min(1, Math.max(0, (m.beaten - END.hatch) / END.opens));
        if (you.alive) stepEnding(ending, m.beaten, you.flight.position, yours, there.right, say);
      }
      if (jump) runs(dt);
      stepTrail(trail, m.done || wreck?.quiet || jump?.quiet || (road.communion.on && road.communion.mode !== 'many') ? null : f, sim.time, dt);
      if (you.alive && !m.done && !you.landing && !road.communion.on && inTrail(trail, you.flight.position, you.hitRadius ?? you.radius, sim.time)) {
        io.burn(BURNS * dt);
        if (!s.inWake) emit({ type: 'starwakeSears', pos: you.flight.position.clone() });
        s.inWake = true;
      } else s.inWake = false;
      if (road.twin && inTrail(trail, road.twin.flight.position, road.twin.radius, sim.time)) io.sears(road.twin, BURNS * dt);
      sim.ordnance.forEachActive(loses);
    },
  };
  /** The road runs back under its wake, and nothing goes through the wall. */
  function runs(dt) {
    flow(trail, rel.copy(jump.way).multiplyScalar(-JUMP.flows * dt), (x, y, z) => jump.along(goal.set(x, y, z)) < -JUMP.back - 100);
    sim.projectiles.forEachActive(stops);
    sim.ordnance.forEachActive(lost);
    rel.copy(jump.way).multiplyScalar(-JUMP.blows * dt);
    sim.spores.forEachActive(blown);
    jump.keeps(foe);
  }
  const stops = (b) => { if (jump.off(b.pos, goal) > JUMP.radius) sim.projectiles.kill(b); }, lost = (o) => { if (jump.off(o.pos, goal) > JUMP.radius + 25 && o.vel.dot(goal) > 0) sim.ordnance.kill(o); }; // (what is thrown in from outside comes in)
  const blown = (p) => { if (p.theirs) p.pos.add(rel); };
  /** A homing missile, yours, its or your violet self's, that crosses its wake flies on straight. */
  function loses(o) {
    if (o.kind !== 'missile' || o.target === null || (o.target !== foe && o.target !== you && o.target !== road.twin) || !inTrail(trail, o.pos, 1, sim.time)) return;
    [o.target, o.targetId] = [null, -1];
    emit({ type: 'trailShake', pos: o.pos.clone() });
  }
  /** The dead Gate's pieces about the two of you: the first of its places begins. */
  const layWreck = (pieces) => {
    great.nextAt = m.elapsed + WRECK.dash.first;
    wreck = createWreck(pieces, you, rng.fork('the wreck'), {
      touch: io.touch, room: io.room, knot: io.knot, undo: io.undo, burn: io.burn,
      crush(seconds) { io.crush(seconds); hint('crushed', CRUSH_HINT); },
      emit: (what, pos) => emit({ type: 'starwakeWreck', what, id: foe.id, pos: pos.clone() }),
      mends(part) {
        foe.dmg.hull = Math.min(foe.dmg.hullMax, foe.dmg.hull + part * foe.dmg.hullMax);
        emit({ type: 'starwakeWreck', what: 'mends', id: foe.id, pos: f.position.clone() });
      },
    });
  };
  const begins = () => { const pieces = io.pieces(); if (pieces) layWreck(pieces); };
  if (io.inside) foe.dmg.hull = WRECK.to * foe.dmg.hullMax; else if (!io.waits) begins();
  return api;
}
