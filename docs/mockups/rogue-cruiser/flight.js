// How the rogues' cruiser flies: no drawing, no page, seeded, the same every time (tests/roguecruiserflight.test.js). Two states.
// Open it glides: prow on its target, its main engines low, and every push across comes from its three fins, each a jet along the
// fin that pushes the other way. Shut it runs: all engines, straight ahead, hardly turning. Lengths are the world's, seconds,
// radians; in its own frame forward is -z, up +y, right +x, as the drawing has it.
//
// What stands behind each push: the engines swivel to turn its nose, and only push ahead. On a circle round its target they are
// what holds it there, as weight holds a satellite. The fins push across, lean ahead to brake, and twist a little to
// roll it; as it swings round, opening, the engines keep it level.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';

/** Its two states in numbers. Speeds are u/s (yours: 60 at full, 150 on the boost), pushes u/s². */
export const FLIGHT = Object.freeze({
  range: 430,            // how far off it glides…
  near: 235, far: 720,   // …nearer or farther than this and it runs instead
  slide: [38, 66],       // how fast a slide is
  turn: 0.45, swing: 1.15, bend: 0.2, // how fast its nose turns: open; swinging round as it opens or shuts; on a run
  jet: 32, over: 1.8,    // one fin's push at full; and how much harder it burns to stop a run
  low: 12, main: 95,     // its engines' push: the most of them while it glides, and on a run
  run: 150, tired: 122,  // a run's top speed; and once badly hurt
  lights: 0.55,          // a fin glows this long before it can fire: which way it will go
  cools: 0.8,
  opens: 2.2, shuts: 1.1, beat: 0.35, // the skin back; the skin home; then a beat before the engines light
  stays: [11, 18],       // it glides this long before it runs of its own accord…
  lame: [1, 0.65, 0.3, 0.2], // …times this, by how many fins are gone
  clear: 190,            // it runs by its target at least this wide of it
  meets: 360, bears: 0.34, // within this of you it turns so fast on a run, to go by; a charge comes straight at you till then: its beams meet that far ahead of it
  longest: 5.5,           // no run is longer, but the one it leaves by
  bank: 0.2, leans: 0.9, // the most it rolls: sound; and with a fin gone, to bring the others round
  brake: 0.55,           // how far the fins lean ahead to brake, or aft to catch a gun's kick
});
/** Where each fin stands round the hull, from the top, clockwise as its crew sees it: a Y, one arm down. */
export const ROUND = Object.freeze([1.02, -1.08, 3.1]);

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), TWIST = 0.3, ROLLS = 0.55;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), toward = (x, to, by) => x + clamp(to - x, -by, by), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Which way fin `i` pushes, across, when its jet leaves twisted by `twist`. */
const pushOf = (i, twist = 0) => [-Math.sin(ROUND[i] + twist), -Math.cos(ROUND[i] + twist)];

/** How hard each of the fins `on` must fire (0 to 1) to push [x, y] (shares of one jet) as nearly as those can: two at most, the nearest on either side. */
export function share([x, y], on, out = [0, 0, 0]) {
  let best = Math.hypot(x, y) - 1e-6;
  out.fill(0);
  const take = (fires) => {
    const most = Math.max(1, ...fires), f = fires.map((v) => v / most), p = [0, 1].map((c) => f.reduce((s, v, i) => s + v * pushOf(i)[c], 0)), miss = Math.hypot(x - p[0], y - p[1]);
    if (miss < best) { best = miss; f.forEach((v, i) => { out[i] = v; }); }
  };
  for (let i = 0; i < 3; i++) {
    if (!on[i]) continue;
    const a = pushOf(i), alone = x * a[0] + y * a[1], one = [0, 0, 0];
    if (alone > 0) { one[i] = alone; take(one); }
    for (let j = i + 1; j < 3; j++) {
      if (!on[j]) continue;
      const b = pushOf(j), det = a[0] * b[1] - a[1] * b[0], u = (x * b[1] - y * b[0]) / det, v = (a[0] * y - a[1] * x) / det, two = [0, 0, 0];
      if (u > 0 && v > 0) { two[i] = u; two[j] = v; take(two); }
    }
  }
  return out;
}

/**
 * One cruiser at `at`, looking `ahead` (both [x, y, z]), going `speed` that way. `open`: it begins gliding, else on a run.
 * `slides`: the slides to do first, [across, up, seconds] each, before it picks its own.
 */
export function createFlight({ seed = 1, at = [0, 0, 0], ahead = [0, 0, -1], speed = 0, open = true, slides = [], gone = [] } = {}) {
  const way = new THREE.Vector3(...ahead).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), way, Math.abs(way.y) > 0.99 ? Z : Y));
  return {
    rng: createRng(seed).fork('rogue cruiser flight'), time: 0,
    pos: new THREE.Vector3(...at), vel: way.clone().multiplyScalar(speed), q, spin: new THREE.Vector3(), // `spin`: how it turns, on its own axes
    state: open ? 'glide' : 'run', since: 0, stay: 14, act: open ? 1 : 0, // 'opens', 'glide', 'shuts', 'run'; how far it is open
    fins: [0, 1, 2].map((i) => ({ on: !gone.includes(i), lit: 0, fire: 0 })), twist: 0, lean: 0, stand: 0, // `stand`: the roll it wants
    engine: open ? 0.2 : 1,
    slides: slides.map((s) => [...s]), slide: { x: 0, y: 0, until: 0 }, burning: false, faces: false, // `faces`: its nose is where it wants it
    goal: new THREE.Vector3(), leaving: false, off: false, charges: false, charging: false, hurt: false, // `off`: it has turned to go; `charges`: its next run is a charge; `charging`: this one is
    went: new THREE.Vector3(), // `went`: its target's way, smoothed: a slide is told against that
    push: new THREE.Vector3(), // what the fins gave it this step, in the world (u/s²)
  };
}
/** Fin `i` shot off. */
export const lose = (s, i) => { Object.assign(s.fins[i], { on: false, lit: 0, fire: 0 }); };
/** A shot's kick: it is thrown back by `speed`, and its fins, leaning aft, catch it. */
export const kick = (s, speed) => { s.vel.addScaledVector(_to.copy(Z).applyQuaternion(s.q), speed); };
/** Its next run is a charge: straight at its target from as soon as it is shut, and off to one side of it at the last. */
export const charge = (s) => { s.charges = true; };
/** It has had enough: it shuts and is off, and does not come back. */
export const leave = (s) => { s.leaving = true; };

const turnTo = (s, state) => { s.state = state; s.since = 0; s.burning = false; };
const _to = new THREE.Vector3(), _rel = new THREE.Vector3(), _own = new THREE.Vector3(), _side = new THREE.Vector3(), _want = new THREE.Vector3(), _q = new THREE.Quaternion(), _inv = new THREE.Quaternion(), _g = new THREE.Vector3();
const _fires = [0, 0, 0], _on = [true, true, true];

/** The next slide: never the last one over, never up the sky or down it for long, and up and down less than across. `high`: how far over its target it is (radians). */
function pick(s, high) {
  const [lo, hi] = FLIGHT.slide, given = s.slides.shift();
  if (given) { Object.assign(s.slide, { x: given[0], y: given[1], until: s.since + given[2] }); return; }
  const was = Math.atan2(s.slide.y, s.slide.x);
  let a = 0;
  for (let i = 0; i < 12; i++) { a = s.rng.next() * 2 * Math.PI; if (Math.abs(wrap(a - was)) > 0.8 && Math.sin(a) * high < (Math.abs(high) > 0.45 ? -0.2 : 0.1)) break; }
  const speed = s.rng.range(lo, hi);
  Object.assign(s.slide, { x: Math.cos(a) * speed, y: Math.sin(a) * speed * 0.7, until: s.since + s.rng.range(3.2, 6) });
}
/** Where a run ends, told from its target: at gun range, a good part of the way round from where it now is, by its side and never through it; or this side of it, if it was too far off. Leaving: which way, past its target, since its nose is on that and it turns slowly. */
function aim(s, target) {
  _to.subVectors(s.pos, target.pos);
  if (s.leaving) { s.goal.copy(_to).normalize().negate().applyAxisAngle(Y, s.rng.next() < 0.5 ? -0.6 : 0.6); return; }
  if (s.charging) { s.goal.copy(_to).normalize().multiplyScalar(-FLIGHT.range); return; }
  const away = _to.length(), round = away > FLIGHT.far ? s.rng.range(-0.5, 0.5) : (s.rng.next() < 0.5 ? -1 : 1) * s.rng.range(1.5, 2.3);
  _to.normalize().applyAxisAngle(Y, round); _to.y = _to.y * 0.5 + s.rng.range(-0.3, 0.3);
  s.goal.copy(_to.normalize()).multiplyScalar(FLIGHT.range);
}

/** `s` on by `dt`, round `target` ({ pos, vel }). */
export function stepFlight(s, target, dt) {
  const F = FLIGHT, left = s.fins.filter((f) => f.on).length, gone = 3 - left;
  s.time += dt; s.since += dt;
  s.went.lerp(target.vel, 1 - Math.exp(-dt / (s.state === 'glide' ? 1.6 : 0.6)));
  _inv.copy(s.q).invert();
  _to.subVectors(target.pos, s.pos);
  const away = Math.max(_to.length(), 1e-6), off = Math.acos(clamp(_own.copy(_to).divideScalar(away).applyQuaternion(_inv).z * -1, -1, 1));

  // What it is doing.
  if (s.leaving && !s.off && s.state !== 'glide' && s.state !== 'opens') { s.off = true; s.charging = false; aim(s, target); }
  if (s.state === 'glide') {
    if (s.leaving || s.charges || away > F.far || (away < F.near && s.since > 1.5) || s.since > s.stay || off > 1.2) { turnTo(s, 'shuts'); s.off = s.leaving; s.charging = s.charges && !s.leaving; s.charges = false; aim(s, target); }
  } else if (s.state === 'shuts') {
    s.act = Math.max(0, s.act - dt / F.shuts);
    if (s.since > F.shuts + F.beat && (s.faces || s.since > F.shuts + F.beat + 0.5)) turnTo(s, 'run'); // (once it looks where it will go)
  } else if (s.state === 'run') {
    const there = _g.copy(target.pos).add(s.goal).sub(s.pos).length(), fast = s.vel.distanceTo(s.went), stops = fast * 0.9 + (fast * fast) / 110;
    if (!s.leaving && s.since > 1.2 && (there < stops + 40 || s.since > F.longest)) { turnTo(s, 'opens'); s.charging = false; }
  } else {
    s.act = Math.min(1, s.act + dt / F.opens);
    if (s.act >= 1 && off < 0.3 && (s.vel.distanceTo(s.went) < 50 && Math.abs(s.spin.z) < 0.2 || s.since > 5)) { turnTo(s, 'glide'); s.stay = s.rng.range(...F.stays) * F.lame[gone]; s.slide.until = 0; }
  }
  const running = s.state === 'run', shuts = s.state === 'shuts', shut = running || shuts;

  // Its nose. Shut, at where it is going (it comes round to that as it shuts: which way it will run); else on its target, ahead of how that goes round it.
  if (shut) { if (s.leaving) _to.copy(s.goal); else _to.copy(s.goal).add(target.pos).addScaledVector(s.went, 1.2).sub(s.pos); }
  _own.copy(_to).normalize();
  if (shut && away < 700) { // by the side of where it will be as they pass, never through it
    const meet = away / Math.max(60, _rel.subVectors(s.vel, s.went).length());
    _rel.copy(target.pos).addScaledVector(s.went, Math.min(meet, 4)).sub(s.pos);
    const far = Math.max(_rel.length(), 1e-6), past = Math.asin(Math.min(1, (s.charging && away > F.meets ? 0 : F.clear) / far)), wide = _own.angleTo(_rel.divideScalar(far));
    if (_side.crossVectors(_rel, _own).lengthSq() < 1e-6) _side.copy(Y).applyQuaternion(s.q);
    if (wide < past) _own.applyAxisAngle(_side.normalize(), past - wide);
  }
  _own.applyQuaternion(_inv);
  const most = running ? (away < F.meets ? F.bears : F.bend) : s.state === 'glide' ? F.turn : F.swing, wide = Math.atan2(Math.hypot(_own.x, _own.y), -_own.z), flat = Math.hypot(_own.x, _own.y) || 1;
  _want.set(_own.y / flat, -_own.x / flat, 0).multiplyScalar(Math.min(most, wide * 1.9));
  if (!shut) { _rel.subVectors(target.vel, s.vel); _want.add(_side.crossVectors(_to, _rel).divideScalar(away * away).applyQuaternion(_inv).setZ(0)); }
  if (_want.length() > most) _want.setLength(most);
  s.faces = wide < 0.12;
  const eager = (running ? (away < F.meets ? 0.7 : 0.35) : 1.3) * dt;
  s.spin.x = toward(s.spin.x, _want.x, eager); s.spin.y = toward(s.spin.y, _want.y, eager);

  // Where it wants to slide, and what push that takes, in shares of one jet.
  _rel.subVectors(s.vel, s.went).applyQuaternion(_inv);
  const ready = s.act > 0.55, high = Math.asin(clamp((s.pos.y - target.pos.y) / away, -1, 1));
  if (s.state === 'glide' && s.since > s.slide.until) pick(s, high);
  const slides = s.state === 'glide', ex = (slides ? s.slide.x : 0) - _rel.x, ey = (slides ? s.slide.y : 0) - _rel.y, miss = Math.hypot(ex, ey);
  if (!s.burning && miss > 13) s.burning = true; else if (s.burning && miss < 2.5) s.burning = false;
  const hard = !shut && s.burning ? Math.min(1, miss / 7) / Math.max(miss, 1e-6) : 0;

  // Upright and banked a little into its slide. With a fin gone it rolls the ones it has round to where it needs them.
  const up = _g.copy(Y).applyQuaternion(_inv), roll = Math.atan2(up.x, up.y);
  if (shut || gone !== 1) s.stand = shut ? 0 : clamp(-_rel.x / 60, -1, 1) * F.bank;
  else if (hard) { const short = wrap(ROUND[s.fins.findIndex((f) => !f.on)] - Math.atan2(ex, ey)); s.stand = clamp(roll + Math.sign(short) * Math.max(0, Math.abs(short) - 0.8), -F.leans, F.leans); }
  const rolls = clamp(wrap(s.stand - roll) * 1.6 - s.spin.z * 2.2, -1, 1);

  // The fins: each lights, then fires. Leaning ahead, all of them brake it.
  for (let i = 0; i < 3; i++) _on[i] = s.fins[i].on;
  share([ex * hard, ey * hard], _on, _fires);
  const over = s.state === 'opens' ? F.over : 1, fast = -_rel.z, stop = s.state === 'opens' ? clamp((fast - 8) / 30) : slides && away < F.range * 0.65 ? clamp((fast + 14) / 20) * 0.5 : 0;
  const thrown = slides ? clamp((-fast - 8) / 14) : 0; // back, by a gun's kick
  s.lean = toward(s.lean, stop > 0.05 ? F.brake : thrown > 0.05 ? -F.brake : 0, dt * 1.8);
  const trim = Math.abs(rolls) > 0.3 && !shut ? 0.35 * Math.abs(rolls) : 0;
  let all = 0;
  s.fins.forEach((f, i) => {
    const want = f.on && !shut ? clamp(Math.max(_fires[i] * (1 - 0.4 * stop) + stop * 0.75, thrown, trim)) : 0;
    f.lit = clamp(f.lit + (want > 0.04 && s.act > 0.15 ? dt / F.lights : -dt / F.cools));
    f.fire = toward(f.fire, ready && f.lit >= 1 ? want : 0, dt * 7);
    all += f.fire;
  });
  s.twist = toward(s.twist, all > 0.02 ? clamp(rolls / (all * 2), -1, 1) * TWIST : 0, dt * 2);
  s.push.set(0, 0, 0);
  s.fins.forEach((f, i) => { const [x, y] = pushOf(i, s.twist), c = Math.cos(s.lean); s.push.x += x * c * f.fire; s.push.y += y * c * f.fire; s.push.z += Math.sin(s.lean) * f.fire; });
  s.push.multiplyScalar(F.jet * over).applyQuaternion(s.q);
  s.spin.z = shut ? toward(s.spin.z, clamp(-roll, -0.3, 0.3), dt * 0.4) : s.state === 'opens' ? toward(s.spin.z, clamp(-roll * 3, -2.2, 2.2), dt * 9) : s.spin.z + Math.sin(s.twist) * all * ROLLS * 4 * dt;

  // The engines: on a run all of them, to its top speed; as it glides only what holds it round its target.
  const ahead = _side.copy(Z).negate().applyQuaternion(s.q);
  let drive = 0;
  if (running) drive = F.main * clamp(((s.hurt ? F.tired : F.run) - s.vel.dot(ahead)) / 12);
  else if (s.state === 'opens') drive = off < 0.8 ? clamp(-fast * 2, 0, F.main * 0.6) : 0;
  else if (slides) drive = clamp((_rel.x ** 2 + _rel.y ** 2) / away + (away - F.range) * 0.08 - fast * 0.55, 0, F.low);
  s.engine = toward(s.engine, running ? 1 : Math.min(0.8, (drive / F.low) * 0.3), dt * (running ? 3 : 1.2));
  s.vel.addScaledVector(s.push, dt).addScaledVector(ahead, drive * dt);
  // A run goes where it points: what was sideways is spent as it gets under way.
  if (running) s.vel.addScaledVector(_rel.copy(s.vel).addScaledVector(ahead, -s.vel.dot(ahead)), -(1 - Math.exp(-dt * 1.6)));
  s.pos.addScaledVector(s.vel, dt);
  const rate = s.spin.length();
  if (rate > 1e-9) s.q.multiply(_q.setFromAxisAngle(_g.copy(s.spin).divideScalar(rate), rate * dt)).normalize();
  return s;
}
