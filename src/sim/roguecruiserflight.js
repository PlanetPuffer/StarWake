// How the rogues' cruiser flies (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 3; the ship itself roguecruiser.js): pure
// maths, seeded, no clock of its own, nothing made anew a step. Two states. Open it glides: prow on its target, its main engines low, and
// every push across comes from its three fins, each a jet along the fin that pushes the other way. Shut it runs: all engines, straight ahead,
// hardly turning, by the side of its target and never at it; now and then a charge, straight at its target till near. A glide is 6 s and more, and
// as long as it was about its run; a run 5.5 s at most, a charge 8; open within 5 s of beginning to (tests/roguecruiserflight.test.js, over every
// pilot and loss; tests/tools/roguecruiserflown.mjs prints them). Lengths are the world's, seconds, radians; in its own frame forward is -z, up
// +y, right +x, as the drawing has it.
//
// What stands behind each push: the engines swivel to turn its nose, and only push ahead. On a circle round its target they are
// what holds it there, as weight holds a satellite. The fins push across, lean ahead to brake, and twist a little to
// roll it; as it swings round, opening, the engines keep it level.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';

/** Its two states in numbers. Speeds are u/s (yours: 60 at full, 150 on the boost), pushes u/s². */
export const FLIGHT = Object.freeze({
  range: 430,            // how far off it glides…
  near: 235, far: 720,   // …nearer or farther than this and it runs instead,
  sees: 2.3,             // …or where it and its target would be that near, as they go, in so long
  close: 350,            // from nearer than this it runs off to one side, and not on past it
  slide: [38, 66],       // how fast a slide is
  turn: 0.45, swing: 1.15, bend: 0.2, // how fast its nose turns: open; swinging round as it opens or shuts; on a run
  jet: 32, over: 1.8,    // one fin's push at full; and how much harder it burns to stop a run
  low: 12, main: 95,     // its engines' push: the most of them while it glides, and on a run
  holds: 45,             // …and while it glides with a fin gone: they alone then hold it round its target, however fast it goes round
  run: 150, tired: 122,  // a run's top speed; and once badly hurt
  goes: [150, 90], wears: [75, 130], // …as it leaves, all it has left: the first with no more than so many seconds of fire behind it, by the hull it came with, down to the last after that many (see `tire`)
  power: [1, 0.85, 0.7, 0.5], // …times this, by how many of its engines are gone
  glows: 0.55,           // a fin glows this long before it can fire: which way it will go
  cools: 0.8,
  opens: 2.2, shuts: 1.1, beat: 0.35, // the skin back; the skin home; then a beat before the engines light
  stays: [11, 18],       // it glides this long before it runs of its own accord…
  tiredStays: [22, 32],  // …and this long with its engines tired
  least: 6, out: 900,    // …and never shorter than this, wherever its target is; nor than it was away (`owes`), however near that comes: its jets answer that. Only with it out of its guns' reach does it go before
  clear: 200,            // a run is laid to go by its target, middle to middle, this wide of it: it is 57 to its side
  wide: 400,             // …and with a fin gone this wide: it cannot stop short of it, so it goes by, and stops on its engines as they push it back to it
  meets: 360, lights: 0.9, early: 2, bears: 0.62, veers: 0.95, // a charge's beams meet this far ahead of it, and burn from so long after its launch; it comes straight at you till this near, or sooner by so many seconds of your coming at it; and how fast it turns to give way, on a run and on a charge
  longest: 5.5, charging: 8, // no run is longer, and no charge, whoever is on its tail; but the one it leaves by, and the one it comes by till it is within `far`,
  comes: 40,             // …which it gives up after so long, and opens where it is
  bank: 0.2, leans: 0.9, // the most it rolls: sound; and with a fin gone, to bring the others round
  dodges: 5, by: 200,    // with no fin left, one it would meet so soon, nearer than that, it turns aside from and lets its engines push it by (from one it goes by wider it does not turn: that would sweep its tail over them)
  opened: 4.6, faces: 3.6, // it is open by then, whatever is lost; and with fins gone its nose comes to you by then: till so near that that it can still come round, it holds it against its way, for its engines to stop it
  brake: 0.55,           // how far the fins lean ahead to brake, or aft to catch a gun's kick
});
/** Where each fin stands round the hull, from the top, clockwise as its crew sees it: a Y, one arm down. */
export const ROUND = Object.freeze([1.02, -1.08, 3.1]);
/**
 * What it keeps off, its target apart: `keep` between their hulls. `side`, half as wide as it is (`fins`: more with those out), and `long`, half as long;
 * a run is laid past them `berth` wide of its middle, a slide so as not to end within `room` of one. It comes on at one no faster than it could
 * stop (`slows`, u/s²), and backs off one that comes at it (`backs`, u/s), no push harder than `shoves` (u/s²); farther off than `looks` it does not mind them.
 */
export const OFF = Object.freeze({ keep: 60, side: 60, fins: 80, long: 195, berth: 160, room: 290, slows: 45, backs: 25, shoves: 200, looks: 900 });
/** Nothing in its way: what stepFlight takes, the first `n` balls ({ pos, r }) of `at`. */
export const NOTHING = Object.freeze({ n: 0, at: Object.freeze([]) });

const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), TWIST = 0.3, ROLLS = 0.55, SPENDS = 1.6, GRIPS = 250, BACK = 0.35; // (BACK: how much of a turn aside is against its way; the two before: the share of what is sideways that a run spends a second, and the most of it, u/s²)
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), toward = (x, to, by) => x + clamp(to - x, -by, by), size = (x, y) => Math.sqrt(x * x + y * y), // (Math.hypot makes an array a call)
  wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Which way each fin pushes, across and up, its jet straight along it. */
const PX = ROUND.map((a) => -Math.sin(a)), PY = ROUND.map((a) => -Math.cos(a));

/** Fins `i` and `j` (-1: none) at `u` and `v` into `out` if that comes nearer [x, y] than `best`; how near the nearest is now. */
function nearer(x, y, i, u, j, v, best, out) {
  const most = Math.max(1, u, v), a = u / most, b = v / most, miss = size(x - a * PX[i] - (j < 0 ? 0 : b * PX[j]), y - a * PY[i] - (j < 0 ? 0 : b * PY[j]));
  if (miss >= best) return best;
  out.fill(0);
  out[i] = a;
  if (j >= 0) out[j] = b;
  return miss;
}
/** How hard each of the fins `on` must fire (0 to 1, into `out`) to push [x, y] (shares of one jet) as nearly as those can: two at most, the nearest on either side. */
export function share(x, y, on, out) {
  let best = size(x, y) - 1e-6;
  out.fill(0);
  for (let i = 0; i < 3; i++) {
    if (!on[i]) continue;
    const alone = x * PX[i] + y * PY[i];
    if (alone > 0) best = nearer(x, y, i, alone, -1, 0, best, out);
    for (let j = i + 1; j < 3; j++) {
      if (!on[j]) continue;
      const det = PX[i] * PY[j] - PY[i] * PX[j], u = (x * PY[j] - y * PX[j]) / det, v = (PX[i] * y - PY[i] * x) / det;
      if (u > 0 && v > 0) best = nearer(x, y, i, u, j, v, best, out);
    }
  }
  return out;
}

/**
 * One cruiser at `at`, looking `ahead` (both [x, y, z]), going `speed` that way; or `body` ({ position, velocity, quaternion }), a ship's own, which it moves.
 * `open`: it begins gliding, else on a run, `comes`: one as long as it needs to get to its target. `slides`: the slides to do first, [across, up, seconds] each, before it picks its own. Its draws by `rng`, else by `seed`.
 */
export function createFlight({ seed = 1, rng = createRng(seed).fork('rogue cruiser flight'), at = [0, 0, 0], ahead = [0, 0, -1], speed = 0, open = true, comes = false, slides = [], gone = [], body = null } = {}) {
  const f = body ?? { position: new Vector3(...at), velocity: new Vector3(), quaternion: new Quaternion() };
  if (!body) {
    const way = new Vector3(...ahead).normalize();
    f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), way, Math.abs(way.y) > 0.99 ? Z : Y));
    f.velocity.copy(way).multiplyScalar(speed);
  }
  return {
    rng, time: 0,
    pos: f.position, vel: f.velocity, q: f.quaternion, spin: new Vector3(), // `spin`: how it turns, on its own axes
    state: open ? 'glide' : 'run', since: 0, stay: 14, owes: 0, act: open ? 1 : 0, // 'opens', 'glide', 'shuts', 'run'; how far it is open
    fins: [0, 1, 2].map((i) => ({ on: !gone.includes(i), lit: 0, fire: 0, want: 0 })), twist: 0, lean: 0, stand: 0, // `want`: how hard a fin is asked to push; `stand`: the roll it wants
    engine: open ? 0.2 : 1, engines: 3, pace: 1, // how hard they burn; how many it has; how much of its top speed this run has
    slides: slides.map((s) => [...s]), slide: { x: 0, y: 0, until: 0 }, burning: false, gives: false, faces: false, // `gives`: it turns out of the way; `faces`: its nose is where it wants it
    goal: new Vector3(), coming: comes, leaving: false, fought: 0, worn: 0, off: false, charges: false, charging: false, fires: false, hurt: false, // `off`: it has turned to go; `fires`: an attack of its own needs it open, so nothing but a charge shuts it; `charges`: its next run is a charge; `charging`: this one is
    from: new Vector3(), line: new Vector3(), way: new Vector3(), bears: false, // a charge's line, `from` where which way: laid as it launches from where its target is then and how that goes, and never moved after: its beams run along it. `way`: its own, that too till it `bears` off them
    went: new Vector3(), // `went`: its target's way, smoothed: a slide is told against that
    push: new Vector3(), // what the fins gave it this step, in the world (u/s²)
  };
}
/** A run's top speed as it is now, with all its engines. */
const topOf = (s) => (s.leaving ? FLIGHT.goes[0] + (FLIGHT.goes[1] - FLIGHT.goes[0]) * s.worn : s.hurt ? FLIGHT.tired : FLIGHT.run);
/** Fin `i` shot off. */
export const lose = (s, i) => { Object.assign(s.fins[i], { on: false, lit: 0, fire: 0, want: 0 }); };
/** A shot's kick: it is thrown back by `speed`, and its fins, leaning aft, catch it. */
export const kick = (s, speed) => { s.vel.addScaledVector(_to.copy(Z).applyQuaternion(s.q), speed); };
/** Its next run from within `far` of its target is a charge: straight at its target from as soon as it is shut, and off to one side of it at the last. */
export const charge = (s) => { s.charges = true; };
/** It has been under fire for `dt` more, with `hull` as much of it as a fresh one: how long in all, by that, tells how `worn` it is, 0 to 1, and so how much it has left to leave with. */
export const tire = (s, dt, hull = 1) => { s.fought += dt / hull; s.worn = clamp((s.fought - FLIGHT.wears[0]) / (FLIGHT.wears[1] - FLIGHT.wears[0])); };
/** It has had enough: it shuts and is off, and does not come back. */
export const leave = (s) => { s.leaving = true; };
/** It cannot leave after all: its run ends where any would, by `target`. */
export function stay(s, target, around = NOTHING) {
  s.leaving = s.off = false;
  s.owes = 0; // (the time it spent going is not glided off)
  turnsOn(s, target, around);
}
/** It is on another `target` from now: it goes on as it goes, and turns to that. A run under way is laid anew, by the side of that one. */
export function turnsOn(s, target, around = NOTHING) {
  if (s.state !== 'shuts' && s.state !== 'run') return;
  s.charging = false;
  aim(s, target, around);
}

const turnTo = (s, state) => { s.state = state; s.since = 0; s.burning = false; s.pace = 1; };
const _to = new Vector3(), _rel = new Vector3(), _own = new Vector3(), _side = new Vector3(), _want = new Vector3(), _q = new Quaternion(), _inv = new Quaternion(), _g = new Vector3();
const _go = new Vector3(), _end = new Vector3(), _best = new Vector3(), _n = new Vector3(), _wants = new Vector3(), _half = new Vector3();
const _fires = [0, 0, 0], _on = [true, true, true];

// ---------- what is in its way ----------
/** How far `p` is from the way from `a` to `b`. */
function offLine(p, a, b) {
  _n.subVectors(b, a);
  const k = clamp(_g.subVectors(p, a).dot(_n) / Math.max(1e-6, _n.lengthSq()));
  return _g.addScaledVector(_n, -k).length();
}
/** How much room is left on the way from `a` to `b`, past `berth` off what lies `around`; out of what it is too near already, any way counts that ends farther off it. */
function roomOn(a, b, around, berth) {
  let room = Infinity;
  for (let i = 0; i < around.n; i++) {
    const { pos, r } = around.at[i], now = pos.distanceTo(a) - r - berth, least = offLine(pos, a, b) - r - berth;
    room = Math.min(room, now < 0 && least >= now - 1 ? Math.min(0, pos.distanceTo(b) - r - berth) : least);
  }
  return room;
}

/** The next slide: never the last one over, never up the sky or down it for long, up and down less than across, and not at what lies `around`. `high`: how far over its target it is (radians). */
function pick(s, high, around) {
  const [lo, hi] = FLIGHT.slide, given = s.slides.shift();
  if (given) { s.slide.x = given[0]; s.slide.y = given[1]; s.slide.until = s.since + given[2]; return; }
  const was = Math.atan2(s.slide.y, s.slide.x);
  let best = 0, room = -Infinity;
  for (let i = 0; i < 12 && room < 0; i++) {
    const a = s.rng.next() * 2 * Math.PI;
    if (Math.abs(wrap(a - was)) <= 0.8 || Math.sin(a) * high >= (Math.abs(high) > 0.45 ? -0.2 : 0.1)) { if (room === -Infinity) best = a; continue; }
    const has = roomOn(s.pos, _end.set(Math.cos(a) * hi, Math.sin(a) * hi * 0.7, 0).applyQuaternion(s.q).add(s.went).multiplyScalar(5).add(s.pos), around, OFF.room);
    if (has > room) { best = a; room = has; }
  }
  const speed = s.rng.range(lo, hi);
  s.slide.x = Math.cos(best) * speed; s.slide.y = Math.sin(best) * speed * 0.7; s.slide.until = s.since + s.rng.range(3.2, 6);
}

/** How wide of its target it runs. */
const clearOf = (s) => (s.fins[0].on && s.fins[1].on && s.fins[2].on ? FLIGHT.clear : FLIGHT.wide);
/** How near a run to `end` that begins now comes to where its target is by then, as that goes on: middle to middle, over the first few seconds. */
function passes(s, target, end) {
  const { shuts, beat, main, run, power } = FLIGHT, wait = s.state === 'run' ? 0 : shuts + beat, top = run * power[3 - s.engines] * s.pace, gets = top / (main * power[3 - s.engines]); // `gets`: s to its top speed
  _n.subVectors(end, s.pos).normalize();
  let least = Infinity;
  for (let t = 0; t <= 6; t += 0.5) {
    const under = Math.max(0, t - wait);
    _g.copy(s.pos).addScaledVector(s.vel, Math.min(t, wait) + (1 - Math.exp(-under * SPENDS)) / SPENDS).addScaledVector(_n, top * (under < gets ? (under * under) / (2 * gets) : under - gets / 2)).sub(target.pos).addScaledVector(target.vel, -t);
    least = Math.min(least, _g.length());
  }
  return least;
}

/**
 * Where a run ends, told from its target: at gun range, a good part of the way round from where it now is, by its side and never through it; off to one side, from right beside it; or this side of it, if it was too far off.
 * The first of a few whose way is clear of its target and of what lies `around`, else the clearest. Leaving: which way, past its target, since its nose is on that and it turns slowly.
 */
function aim(s, target, around) {
  const F = FLIGHT, clear = clearOf(s);
  _to.subVectors(s.pos, target.pos);
  const away = Math.max(1, _to.length());
  _to.divideScalar(away);
  if (s.charging) { s.goal.copy(_to).multiplyScalar(-F.range); return; }
  let room = -Infinity;
  for (let i = 0; i < 10 && room < 0; i++) {
    _go.copy(_to);
    if (s.leaving) _go.negate().applyAxisAngle(Y, (s.rng.next() < 0.5 ? -1 : 1) * (0.6 + 0.12 * i));
    else {
      _go.applyAxisAngle(Y, away > F.far && clear === F.clear ? s.rng.range(-0.5, 0.5) : (s.rng.next() < 0.5 ? -1 : 1) * (away < F.close ? s.rng.range(0.7, 1.3) : s.rng.range(1.5, 2.3)));
      _go.y = _go.y * 0.5 + s.rng.range(-0.3, 0.3);
      _go.normalize();
    }
    _end.copy(_go).multiplyScalar(s.leaving ? 3000 : F.range).add(target.pos);
    let has = Math.min(0, roomOn(s.pos, _end, around, OFF.berth));
    if (!s.leaving) {
      for (let k = 0; k < around.n; k++) has = Math.min(has, around.at[k].pos.distanceTo(_end) - around.at[k].r - OFF.room); // (it opens there)
      has = Math.min(has, offLine(target.pos, s.pos, _end) - Math.min(clear, away * 0.9), passes(s, target, _end) - clear);
    }
    if (has > room) { room = has; _best.copy(_go); }
  }
  s.goal.copy(_best).multiplyScalar(s.leaving ? 1 : F.range);
}

/** How far a run has gone `t` s after its launch, and how far what it had across takes it in that. */
const gone = (s, t) => { const { main, power } = FLIGHT, k = power[3 - s.engines], top = topOf(s) * k, gets = top / (main * k); return top * (t < gets ? (t * t) / (2 * gets) : t - gets / 2); };
const strays = (t) => (1 - Math.exp(-t * SPENDS)) / SPENDS;
/** The line of a charge that launches now: to where `target` will be as what its beams meet at comes there, or as they light, from where it strays to by then. */
function lay(s, target) {
  let t = FLIGHT.lights;
  for (let i = 0; i < 6; i++) {
    (target.leads ? target.leads(t, s.line) : s.line.copy(target.pos).addScaledVector(target.vel, t)).sub(s.from.copy(s.pos).addScaledVector(s.vel, strays(t)));
    if (s.line.length() - FLIGHT.meets > gone(s, t)) t += 0.5 ** (i + 1) * 4; else if (t > FLIGHT.lights) t -= 0.5 ** (i + 1) * 4;
    t = Math.max(t, FLIGHT.lights);
  }
  s.line.normalize();
}

/** Where the beams of a charge under way meet, into `out`: on its line, that far ahead of it, wherever it has borne off to. */
export const meeting = (s, out) => out.copy(s.from).addScaledVector(s.line, Math.max(0, _g.subVectors(s.pos, s.from).dot(s.line)) + FLIGHT.meets);

/** How long till the beams of a charge under way burn, if it launches as soon as it can. */
export const lightsIn = (s) => (s.state === 'run' ? -s.since : Math.max(0, FLIGHT.shuts + FLIGHT.beat - s.since)) + FLIGHT.lights;

/** From so near its target it goes off side on, no farther round from them than so (radians): turned tail to them, its stern would swing at them. */
const TAIL = { within: 330, off: 1.65 };
/** Its way `own` (of length one) bent, if it goes nearer than `need` by what lies `rel` off, till it goes by: whether it was. */
function giveWay(s, own, rel, need) {
  const far = Math.max(rel.length(), 1e-6), past = Math.asin(Math.min(1, need / far)), wide = own.angleTo(rel);
  if (wide >= past) return false;
  if (_side.crossVectors(rel, own).lengthSq() < 1e-6 * far * far) _side.copy(Y).applyQuaternion(s.q);
  own.applyAxisAngle(_side.normalize(), past - wide);
  return true;
}

/** How far its hull reaches towards `way` with its nose along `nose`, half as wide as `wide`. */
const reaches = (way, nose, wide) => { const c = Math.min(1, Math.abs(way.dot(nose))); return OFF.long * c + wide * Math.sqrt(1 - c * c); };
/**
 * Off what lies `around` by OFF.keep, whatever else it does: it comes on at it no faster than it could stop, and gives way slowly to what comes at it.
 * Its room is told as it will lie too, once its nose has come round from `ahead` to `wants` and its fins are out, if they are coming.
 */
function keepOff(s, around, ahead, wants, dt) {
  const wide = OFF.side + OFF.fins * (s.state === 'opens' ? 1 : s.act), half = _half.addVectors(ahead, wants).normalize();
  for (let i = 0; i < around.n; i++) {
    const { pos, r } = around.at[i], far = _n.subVectors(pos, s.pos).length();
    if (far - r > OFF.looks) continue;
    _n.divideScalar(Math.max(far, 1e-6));
    const room = far - r - OFF.keep - Math.max(reaches(_n, ahead, wide), reaches(_n, half, wide), reaches(_n, wants, wide)), may = room > 0 ? Math.sqrt(2 * OFF.slows * room) : Math.max(-OFF.backs, room), comes = s.vel.dot(_n);
    if (comes > may) s.vel.addScaledVector(_n, -Math.min(comes - may, OFF.shoves * dt));
  }
}

/** `s` on by `dt`, round `target` ({ pos, vel }), clear of what lies `around` (as NOTHING has it). */
export function stepFlight(s, target, dt, around = NOTHING) {
  const F = FLIGHT, gone = 3 - (s.fins[0].on + s.fins[1].on + s.fins[2].on), power = F.power[3 - s.engines];
  s.time += dt; s.since += dt;
  s.went.lerp(target.vel, 1 - Math.exp(-dt / (s.state === 'glide' ? 1.6 : 0.6)));
  _inv.copy(s.q).invert();
  _to.subVectors(target.pos, s.pos);
  const away = Math.max(_to.length(), 1e-6), off = Math.acos(clamp(_own.copy(_to).divideScalar(away).applyQuaternion(_inv).z * -1, -1, 1));
  const closes = -_rel.subVectors(target.vel, s.vel).dot(_to) / away; // how fast they come together
  const crowded = away - Math.max(0, closes) * F.sees < F.near; // its target is on top of it, or will be before it can do much about it

  // What it is doing. (It glides at least as long as it was about its run, `owes`; what it could not, the next time.)
  if (s.state !== 'glide') s.owes += dt * 1.1;
  if (s.leaving && !s.off && s.state !== 'glide' && s.state !== 'opens') { s.off = true; s.charging = false; aim(s, target, around); }
  if (s.state === 'glide') {
    const charges = s.charges && away < F.far; // (farther off it could not come to them in time)
    if (charges || (!s.fires && (s.leaving || (s.since > F.least && away > (s.since > s.owes ? F.far : F.out)) || (s.since > Math.max(F.least, s.owes) && (crowded || off > 1.2)) || s.since > s.stay))) { s.owes = Math.max(0, s.owes - s.since); turnTo(s, 'shuts'); s.off = s.leaving; s.charging = charges && !s.leaving; if (charges) s.charges = false; aim(s, target, around); }
  } else if (s.state === 'shuts') {
    s.act = Math.max(0, s.act - dt / F.shuts);
    if (s.since > F.shuts + F.beat && (s.faces || s.since > F.shuts + F.beat + 0.5)) { // (once it looks where it will go)
      turnTo(s, 'run');
      if (s.charging) { lay(s, target); s.way.copy(s.line); s.bears = false; }
    }
  } else if (s.state === 'run') {
    const there = _g.copy(target.pos).add(s.goal).sub(s.pos).length(), fast = s.vel.distanceTo(s.went), stops = fast * 0.9 + (fast * fast) / 110;
    if (s.coming && away < F.far) { s.coming = false; s.since = 0; } // from here it is a run like any other
    if (!s.leaving && (s.since > (s.coming ? F.comes : s.charging ? F.charging : F.longest) || (s.since > 1.2 && there < stops + 40 && !crowded))) { turnTo(s, 'opens'); s.charging = s.coming = false; } // (crowded, it runs on while it may; then it opens for all that, round to face them)
    else if (!s.leaving && s.since > 1.2 && there < stops + 40) s.goal.subVectors(s.pos, target.pos).addScaledVector(s.vel, 3); // on the way it goes
  } else {
    s.act = Math.min(1, s.act + dt / F.opens);
    if (s.since > F.opened || (s.act >= 1 && off < 0.12 && s.vel.distanceTo(s.went) < 50 && Math.abs(s.spin.z) < 0.2)) { turnTo(s, 'glide'); const must = Math.max(F.least, s.owes); s.stay = must + Math.max(0, s.rng.range(...(s.hurt ? F.tiredStays : F.stays)) - must) * (1 - gone / 3); s.slide.until = 0; }
  }
  const running = s.state === 'run', shut = running || s.state === 'shuts';

  // Its nose. Shut, at where it is going (it comes round to that as it shuts: which way it will run); else on its target, ahead of how that goes round it.
  const charges = running && s.charging;
  if (shut && s.charging && !s.leaving) { if (!charges) { lay(s, target); s.way.copy(s.line); } _to.copy(s.way); }
  else if (shut) { if (s.leaving) _to.copy(s.goal); else _to.copy(s.goal).add(target.pos).addScaledVector(s.went, 1.2).sub(s.pos); }
  _own.copy(_to).normalize();
  let shoves = 0; // how hard its engines are to push it, as it opens with fins gone, or glides with none: what those cannot do they must
  const bare = gone === 3 && s.state === 'glide';
  if (bare || (gone && s.state === 'opens')) {
    _rel.subVectors(s.vel, s.went); // against its way; or, if that goes nearer them than `wide`, aside of them and a little against it
    const fast = _rel.length(), meet = _rel.dot(_to) / Math.max(1, fast * fast), miss = _side.copy(_rel).multiplyScalar(meet).sub(_to).length(), aside = meet > 0 && miss < F.wide;
    if (aside) _side.normalize().addScaledVector(_rel, -BACK / Math.max(1, fast)); else _side.copy(_rel).negate();
    if (bare ? aside && meet < F.dodges && miss < F.by : fast > F.slide[0]) {
      const turn = _own.angleTo(_side), may = bare ? Math.PI : Math.max(0, F.faces - s.since) * F.swing * 0.8;
      if (turn > 1e-3 && ((aside && gone === 3) || turn < Math.PI / 2 + 0.2)) _own.applyAxisAngle(_rel.crossVectors(_own, _side).normalize(), Math.min(turn, may));
      shoves = clamp(_rel.copy(Z).negate().applyQuaternion(s.q).dot(_side.normalize())) * (bare ? 1 : clamp((fast - F.slide[0]) / 20));
    }
  }
  if (!shut && away < OFF.long + OFF.keep / 2) { // …nor on to one who is nearer than its nose is long: it stops beside them, till there is room
    const beside = Math.asin(Math.min(1, (OFF.side + OFF.keep / 2) / away));
    if (off > beside) _own.applyAxisAngle(_side.crossVectors(_own, _rel.copy(Z).negate().applyQuaternion(s.q)).normalize(), beside);
  }
  s.gives = false; // whether it turns out of the way
  if (shut) {
    if (charges && away < F.meets + F.early * Math.max(0, -target.vel.dot(_side.subVectors(target.pos, s.pos)) / away)) s.bears = true;
    if (away < 900 && (!s.charging || s.bears)) { // by the side of where they will be as they pass, never through them
      const meet = away / Math.max(60, _rel.subVectors(s.vel, s.went).length());
      s.gives = giveWay(s, _own, _rel.copy(target.pos).addScaledVector(target.vel, Math.min(meet, 4)).sub(s.pos), charges ? F.clear : clearOf(s)) && away < 400;
      if (away < TAIL.within && !s.gives && _own.angleTo(_rel.subVectors(target.pos, s.pos)) > TAIL.off) s.gives = giveWay(s, _own, _rel.negate(), away * Math.sin(Math.PI - TAIL.off)); // nor its long tail at them
      if (charges) { s.way.copy(_own); s.gives = true; }
    }
    for (let i = 0; i < around.n; i++) {
      const { pos, r } = around.at[i], far = _rel.subVectors(pos, s.pos).length() - r;
      if (far < OFF.looks && _rel.dot(_own) > 0 && giveWay(s, _own, _rel, r + OFF.berth) && far < 500) s.gives = true;
    }
  }
  _wants.copy(_own);
  _own.applyQuaternion(_inv);
  const most = running ? (s.gives ? (s.charging ? F.veers : F.bears) : F.bend) : s.state === 'glide' && off < 0.5 && !shoves ? F.turn : F.swing, wide = Math.atan2(size(_own.x, _own.y), -_own.z), flat = size(_own.x, _own.y) || 1;
  _want.set(_own.y / flat, -_own.x / flat, 0).multiplyScalar(Math.min(most, wide * 1.9));
  if (!shut) { _rel.subVectors(target.vel, s.vel); _want.add(_side.crossVectors(_to, _rel).divideScalar(away * away).applyQuaternion(_inv).setZ(0)); }
  if (_want.length() > most) _want.setLength(most);
  s.faces = wide < 0.12;
  const eager = (running ? (s.gives ? 1.5 : 0.35) : 1.3) * dt;
  s.spin.x = toward(s.spin.x, _want.x, eager); s.spin.y = toward(s.spin.y, _want.y, eager);

  // Where it wants to slide, and what push that takes, in shares of one jet.
  _rel.subVectors(s.vel, s.went).applyQuaternion(_inv);
  const ready = s.act > 0.55, high = Math.asin(clamp((s.pos.y - target.pos.y) / away, -1, 1));
  if (s.state === 'glide' && s.since > s.slide.until) pick(s, high, around);
  const slides = s.state === 'glide', ex = (slides ? s.slide.x : 0) - _rel.x, ey = (slides ? s.slide.y : 0) - _rel.y, miss = size(ex, ey);
  if (!s.burning && miss > 13) s.burning = true; else if (s.burning && miss < 2.5) s.burning = false;
  const hard = !shut && s.burning ? Math.min(1, miss / 7) / Math.max(miss, 1e-6) : 0;

  // Upright and banked a little into its slide. With a fin gone it rolls the ones it has round to where it needs them.
  const up = _g.copy(Y).applyQuaternion(_inv), roll = Math.atan2(up.x, up.y);
  if (shut || gone !== 1) s.stand = slides ? clamp(-_rel.x / 60, -1, 1) * F.bank : 0;
  else if (hard) { const short = wrap(ROUND[s.fins[0].on ? (s.fins[1].on ? 2 : 1) : 0] - Math.atan2(ex, ey)); s.stand = clamp(roll + Math.sign(short) * Math.max(0, Math.abs(short) - 0.8), -F.leans, F.leans); }
  const rolls = clamp(wrap(s.stand - roll) * 1.6 - s.spin.z * 2.2, -1, 1);

  // The fins: each lights, then fires. Leaning ahead, all of them brake it.
  for (let i = 0; i < 3; i++) _on[i] = s.fins[i].on;
  share(ex * hard, ey * hard, _on, _fires);
  const pressed = shut ? 0 : clamp((F.near + 40 - away + Math.max(0, closes) * F.sees) / 80); // how near they are, or will be: it backs off, all its jets ahead
  const over = s.state === 'opens' ? F.over : 1, fast = -_rel.z, stop = Math.max(pressed * clamp((fast + 40) / 20), gone ? 0 : s.state === 'opens' ? clamp((fast - 8) / 30) : slides && away < F.range * 0.65 ? clamp((fast + 14) / 20) * 0.5 : 0);
  const thrown = slides && !gone ? clamp((-fast - 8) / 14) * (1 - pressed) : 0; // back, by a gun's kick (only all three together brake it or catch it: two would throw it aside)
  s.lean = toward(s.lean, stop > 0.05 ? F.brake : thrown > 0.05 ? -F.brake : 0, dt * 1.8);
  const trim = slides && Math.abs(rolls) > 0.3 ? 0.35 * Math.abs(rolls) : 0; // (opening, its engines roll it: fins that burnt for that would throw it on, one of them gone)
  let all = 0;
  for (let i = 0; i < 3; i++) {
    const f = s.fins[i], want = f.on && !shut ? clamp(Math.max(_fires[i] * (1 - 0.4 * stop) + stop * 0.75, thrown, trim)) : 0;
    f.want = want;
    f.lit = clamp(f.lit + (want > 0.04 && s.act > 0.15 ? dt / F.glows : -dt / F.cools));
    f.fire = toward(f.fire, ready && f.lit >= 1 ? want : 0, dt * 7);
    all += f.fire;
  }
  s.twist = toward(s.twist, all > 0.02 ? clamp(rolls / (all * 2), -1, 1) * TWIST : 0, dt * 2);
  s.push.set(0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const { fire } = s.fins[i], c = Math.cos(s.lean) * fire, a = ROUND[i] + s.twist;
    s.push.x -= Math.sin(a) * c; s.push.y -= Math.cos(a) * c; s.push.z += Math.sin(s.lean) * fire;
  }
  s.push.multiplyScalar(F.jet * over).applyQuaternion(s.q);
  s.spin.z = shut ? toward(s.spin.z, clamp(-roll, -0.3, 0.3), dt * 0.4) : s.state === 'opens' ? toward(s.spin.z, clamp(wrap(s.stand - roll) * 3, -2.2, 2.2), dt * 9) : s.spin.z + Math.sin(s.twist) * all * ROLLS * 4 * dt;

  // The engines: on a run all of them, to its top speed; as it glides only what holds it round its target.
  const ahead = _side.copy(Z).negate().applyQuaternion(s.q);
  let drive = 0;
  if (running) { // (what it still has across counts to its top speed: it goes over into its way, below)
    const along = s.vel.dot(ahead);
    drive = F.main * power * clamp((topOf(s) * power * s.pace - (along > 0 ? s.vel.length() : along)) / 12);
  }
  else if (s.state === 'opens') drive = gone ? shoves * F.main * power : off < 0.8 ? clamp(-fast * 2, 0, F.main * 0.6) * power : 0;
  else if (shoves) drive = shoves * F.main * power;
  else if (slides) drive = clamp((_rel.x ** 2 + _rel.y ** 2) / away + (away - F.range) * 0.08 - fast * 0.55, 0, (gone ? F.holds : F.low) * power) * (1 - pressed);
  s.engine = toward(s.engine, running ? 1 : Math.min(0.8, (drive / F.low) * 0.3), dt * (running ? 3 : 1.2));
  const before = s.vel.length();
  s.vel.addScaledVector(s.push, dt).addScaledVector(ahead, drive * dt).clampLength(0, Math.max(before, F.run)); // (all its pushes together make it no faster than a run does)
  // A run goes where it points: what was sideways goes over into that as it gets under way.
  if (running) {
    const along = s.vel.dot(ahead), was = s.vel.length();
    const has = _rel.copy(s.vel).addScaledVector(ahead, -along).length();
    s.vel.addScaledVector(_rel, -Math.min(1 - Math.exp(-dt * SPENDS * (s.gives ? 2 : 1)), (GRIPS * dt) / Math.max(1e-6, has)));
    if (along > 0) s.vel.addScaledVector(ahead, ((was - s.vel.length()) * along) / was);
  }
  if (around.n) keepOff(s, around, ahead, _wants, dt);
  s.pos.addScaledVector(s.vel, dt);
  const rate = s.spin.length();
  if (rate > 1e-9) s.q.multiply(_q.setFromAxisAngle(_g.copy(s.spin).divideScalar(rate), rate * dt)).normalize();
  return s;
}
