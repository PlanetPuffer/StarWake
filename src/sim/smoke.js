// The smoke gun's clouds (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md): where a bomb may open one, how
// long it hangs and how the wind takes it, and what it does: nothing sees into it or out of it but you, whose own marks
// stay. The gun is groundguns.js's, the bomb the world's, the look render/smoke.js's, which walks into this same shape.
import { Vector3 } from 'three';
import { gustStrength, inStorm } from './hazards.js';
import { hypot3 } from './hypot.js';

/** A bomb flies this fast (units a second), though never for under `least` seconds nor over `most`, over the straight line by `lob` at the middle; it bursts with `damage` within `blast`. */
export const SMOKE_BOMB = Object.freeze({ speed: 75, least: 2, most: 5, lob: 26, damage: 12, blast: 30 });
/** Its place is marked this long before it leaves (seconds). */
export const SMOKE_TELL = 0.4;
/** A cloud is `radius` round, a little flatter; it opens over `opens` seconds and hangs `still` seconds, `windy` in a wind. */
export const SMOKE = Object.freeze({ radius: 44, flat: 1.28, opens: 0.8, still: 7, windy: 3, fades: 0.6 });
/** You are sent no other until this long after the last one meant for you is gone (seconds), whichever gun sends it; nor is your wing, which shares one. */
export const SMOKE_REST = 12;
/** Your base's own smoke, over what is being shelled there: one cloud at a time, and the next this soon after. */
const RESTS = Object.freeze({ you: SMOKE_REST, wing: SMOKE_REST, base: 1, crawler: 0 }); // (…and a command crawler's, which throws one: warcrawler.js)

const AHEAD = 1.5;        // it bursts this many seconds ahead of its mark…
const NEAREST = 60;       // …and this far off at least…
const ASIDE = 20;         // …its middle this far to one side of their way
const HIGH = 50;          // its middle is this far over the ground, there and all along their way on…
const ON = 4;             // …for this many seconds
const LIFTS = [0, 15, 30, 45, 60]; // what it is raised by where a dive would come out of it too near the ground
const OUT = 1;            // whoever flies straight on through it has this long left (seconds)…
const FLOOR = 10;         // …before they are this near the ground
const BESIDE = 60;        // the middle of one meant for your wing is never this near you, nor your way on, from its burst
const APART = 120;        // two are never nearer than this, middle to middle: nobody meets a second in the first
const NEAR_SPOUT = 250;   // a tornado's (or a waterspout's) wind reaches this far
const GATHERS = 2.4;      // a wind has drawn a cloud right out in this long (seconds)
const DRIFT = [3, 6];     // it carries one off at this speed, and gathers so much more each second
const LONG = 1.5, THIN = [0.86, 0.34]; // drawn right out it is this much longer, and this much as thick at its near end and its far one

const UP = new Vector3(0, 1, 0);
const _way = new Vector3(), _side = new Vector3(), _p = new Vector3(), _q = new Vector3(), _spot = new Vector3();

/** A surface's smoke: its clouds, and the last sent for you (`you`), for the wing (`wing`) and by your base over itself (`base`): where it is, and until when there is no other. */
export const createSmoke = () => ({ clouds: [], sent: { you: { at: null, until: 0 }, wing: { at: null, until: 0 }, base: { at: null, until: 0 }, crawler: { at: null, until: 0 } } });
/** Whose a bomb for `mark` is: `you` or `wing`. */
const whose = (sim, mark) => (mark === sim.player ? 'you' : 'wing');
/** Whether a bomb may be sent for `by`: `you`, `wing` or `base`. */
export const mayBeSent = (sim, by) => sim.time >= sim.smoke.sent[by].until;
/** A bomb for `mark` is on its way to `at`; whose it is. */
export function send(sim, mark, at) {
  const by = whose(sim, mark);
  hold(sim, by, at);
  return by;
}
/** One is on its way to `at` for `by`. */
export const sendTo = (sim, by, at) => hold(sim, by, at.clone());
function hold(sim, by, at) {
  const last = sim.smoke.sent[by];
  last.at = at;
  last.until = sim.time + RESTS[by];
}

/** Opens a cloud at `pos`, sent for `by` (see send). */
export function openCloud(smoke, pos, by) {
  const c = { pos: pos.clone(), by, age: 0, left: SMOKE.still, wind: 0, tear: 0, way: new Vector3(1, 0, 0) };
  smoke.clouds.push(c);
  return c;
}

/** How hard the wind blows at `pos`, 0 to 1, its way in `out`: ice's gusts, and round a tornado or a waterspout, into it. */
function windAt(h, pos, out) {
  let hard = gustStrength(h);
  if (hard > 0) out.set(h.gust.dir[0], 0.12, h.gust.dir[1]).normalize();
  for (const s of h?.spouts ?? []) {
    const dx = s.x - pos.x, dz = s.z - pos.z, d = Math.hypot(dx, dz);
    if (d >= NEAR_SPOUT || hard >= 1) continue;
    hard = 1;
    out.set(dx, 0.25 * d, dz).normalize();
  }
  return hard;
}

const _wind = new Vector3();
/**
 * The clouds of `sim` `dt` on. What a wind has begun it finishes: a cloud it has caught goes on drifting, tearing and
 * thinning when it drops.
 */
export function stepSmoke(sim, dt) {
  const { smoke } = sim;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'smoke') hold(sim, o.for, smoke.sent[o.for].at); });
  for (let i = smoke.clouds.length - 1; i >= 0; i--) {
    const c = smoke.clouds[i], hard = windAt(sim.hazards, c.pos, _wind);
    if (hard > c.wind) {
      c.wind = hard;
      c.way.copy(_wind);
    }
    c.age += dt;
    if (c.left > 0) hold(sim, c.by, c.pos);
    c.left -= dt * (c.left > 0 ? drains(c) : 1);
    c.tear = Math.min(1, c.tear + (c.wind * dt) / GATHERS);
    c.pos.addScaledVector(c.way, dt * (DRIFT[0] * c.wind + DRIFT[1] * GATHERS * c.tear));
    if (c.left <= -SMOKE.fades) smoke.clouds.splice(i, 1);
  }
}
const drains = (c) => 1 + (SMOKE.still / SMOKE.windy - 1) * c.wind;
/** The seconds `c` has left as the wind has it now; under 0 the last of it is fading. */
export const leftOf = (c) => (c.left > 0 ? c.left / drains(c) : c.left);
/** How far open `c` is, 0.3 to 1. */
export const openOf = (c) => 0.3 + 0.7 * (1 - (1 - Math.min(1, c.age / SMOKE.opens)) ** 3);

/** How deep in cloud `c` the point (x, y, z) is, 1 at its middle and 0 at its edge (under 0 outside it): SMOKE_DEPTH, which the drawing walks into. */
export function smokeDepth(c, x, y, z) {
  const px = x - c.pos.x, py = y - c.pos.y, pz = z - c.pos.z, w = c.way, r = SMOKE.radius;
  const far = px * w.x + py * w.y + pz * w.z, long = 1 + LONG * c.tear, down = Math.min(1, Math.max(0, (far / r + 1) / (2 * long)));
  const along = (far + r) / long - r, thin = 1 + (THIN[0] + (THIN[1] - THIN[0]) * down - 1) * c.tear, open = r * openOf(c);
  const qx = w.x * along + (px - w.x * far) / thin, qy = w.y * along + (py - w.y * far) / thin, qz = w.z * along + (pz - w.z * far) / thin;
  return 1 - hypot3(qx, qy * SMOKE.flat, qz) / open;
}
const f = (v) => v.toFixed(4);
/** The same in GLSL, uWay the wind's way, uTear and uOpen as above. Scalars only: the test runs it. */
export const SMOKE_DEPTH = /* glsl */ `
float smokeDepth(float px, float py, float pz) {
  float far = px * uWay.x + py * uWay.y + pz * uWay.z, stretch = 1.0 + ${f(LONG)} * uTear, down = clamp((far / ${f(SMOKE.radius)} + 1.0) / (2.0 * stretch), 0.0, 1.0);
  float along = (far + ${f(SMOKE.radius)}) / stretch - ${f(SMOKE.radius)}, thin = 1.0 + (${f(THIN[0])} + ${f(THIN[1] - THIN[0])} * down - 1.0) * uTear;
  float qx = uWay.x * along + (px - uWay.x * far) / thin, qy = (uWay.y * along + (py - uWay.y * far) / thin) * ${f(SMOKE.flat)}, qz = uWay.z * along + (pz - uWay.z * far) / thin;
  return 1.0 - sqrt(qx * qx + qy * qy + qz * qz) / (${f(SMOKE.radius)} * uOpen);
}`;

/** Whether `p` is inside a cloud of `smoke` (none: no smoke there); `yours`: other than your base's own. */
export function inSmoke(smoke, p, yours = false) {
  if (smoke) for (const c of smoke.clouds) if (c.left > 0 && !(yours && c.by === 'base') && smokeDepth(c, p.x, p.y, p.z) > 0) return true;
  return false;
}
/** Whether `p` is where nobody sees in or out: in a wall of dust, or in smoke. `yours`: for what is on your side, whom your base's own smoke does not blind. */
export const veiled = (sim, p, yours = false) => inStorm(sim.hazards, sim.terrain, p.x, p.y, p.z) || inSmoke(sim.smoke, p, yours);

/**
 * Where a bomb that leaves `from` in SMOKE_TELL seconds bursts for `mark`, and how long it flies: `{ at, flies }`, on
 * `hand`'s side of its way (1 or -1). It is AHEAD of them as it bursts if they fly on as they do, so its blast finds only
 * who speeds up into it. Null where there is no such place: they are leaving it behind, its way there or theirs on is not
 * clear of the ground, a dive through it would end in the ground, another cloud is there, or it is a wingman's and you are.
 */
export function smokeSpot(sim, mark, from, hand) {
  const { terrain } = sim, t = mark.flight, v = t.velocity, speed = v.length();
  _way.copy(v).setY(0);
  if (_way.length() < 5) _way.copy(t.position).sub(from).setY(0); // (it holds its place, or goes straight up)
  if (_way.lengthSq() < 1e-6) _way.set(0, 0, -1);
  _way.normalize();
  _side.crossVectors(_way, UP);
  const lead = Math.max(NEAREST, speed * AHEAD), run = Math.hypot(v.x, v.z);
  let flies = SMOKE_BOMB.least;
  for (let i = 0; ; i++) {
    const s = SMOKE_TELL + flies;
    _spot.copy(t.position).addScaledVector(_way, run * s + lead).addScaledVector(_side, ASIDE * hand);
    _spot.y = Math.max(t.position.y + v.y * (s + AHEAD), terrain.surfaceAt(_spot.x, _spot.z) + HIGH);
    const next = Math.max(SMOKE_BOMB.least, _spot.distanceTo(from) / SMOKE_BOMB.speed);
    if (next > SMOKE_BOMB.most) return null;
    if (Math.abs(next - flies) < 0.05) break;
    if (i === 12) return null;
    flies = next;
  }
  const lift = LIFTS.find((up) => clear(up, t, flies, terrain));
  if (lift === undefined) return null;
  _spot.y += lift;
  if (mark !== sim.player && sim.player.alive && meets(sim.player.flight, SMOKE_TELL + flies)) return null;
  for (const [by, s] of Object.entries(sim.smoke.sent)) if (sim.time < s.until - RESTS[by] + 2 * SMOKE_TELL && s.at.distanceTo(_spot) < APART) return null; // (its spark, its bomb or its cloud is there)
  for (let k = 0.15; k < 1; k += 0.17) { // its own way there
    _p.copy(from).lerp(_spot, k).y += SMOKE_BOMB.lob * 4 * k * (1 - k);
    if (_p.y < terrain.surfaceAt(_p.x, _p.z) + 5) return null;
  }
  return { at: _spot.clone(), flies };
}

/** Whether ship `t`, flying on, comes BESIDE a cloud at _spot that opens in `bursts` seconds. */
function meets(t, bursts) {
  for (let s = bursts; s <= bursts + ON; s += 0.25) if (_p.copy(t.position).addScaledVector(t.velocity, s).distanceTo(_spot) < BESIDE) return true;
  return false;
}

/** Whether a cloud at _spot, raised by `up`, is fair to `t`: over clear ground all along their level way on, and no trap for a dive. */
function clear(up, t, flies, terrain) {
  const v = t.velocity, y = _spot.y + up, bursts = SMOKE_TELL + flies;
  for (let s = 0; s <= ON; s += 0.5) {
    _p.copy(t.position).addScaledVector(v, bursts + s);
    if (terrain.surfaceAt(_p.x, _p.z) + HIGH > y) return false;
  }
  let out = null;
  for (let s = bursts; s < bursts + ON; s += 0.1) {
    _q.copy(t.position).addScaledVector(v, s);
    if (Math.hypot(_q.x - _spot.x, (_q.y - y) * SMOKE.flat, _q.z - _spot.z) < SMOKE.radius) out = s;
  }
  if (out === null) return true;
  _q.copy(t.position).addScaledVector(v, out + OUT);
  return _q.y > terrain.surfaceAt(_q.x, _q.z) + FLOOR;
}
