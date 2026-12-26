// How a great walker stands and walks (gen/walkerplan.js): its feet, its body and its knees, on any ground, for the sim to
// drive and the picture to read. A foot that is down never moves: it is put down where the body will be over it half a
// step later, and stays there until its next step. The body rides between the feet, the knees follow by exact lengths,
// and the ankle's strut takes up what little is over.
//
//   const g = createGait(WALKERS.siege);
//   placeGait(g, ground, x, z, yaw);                     // `ground(x, z)`: its height there
//   stepGait(g, dt, ground, speed, turn);                // along its heading, turning (radians a second, left up)
//   aimAt(g, gun, target, aim); mouthOf(g, gun, aim, 0, at, way);
//   breakKnee(g, leg); raiseFoot(g, leg, 0 to 1); fell(g);
//
// `g.pos`, `g.pitch`, `g.yaw`, `g.roll` (applied yaw, pitch, roll: Euler order YXZ) stand the body; each of `g.legs` has its
// `hip`, `knee` and `ankle` in the world, the way its foot's `sole` faces, and `fold`, how far it has given way.
// Everything is written in place: a step makes next to nothing, and asks the ground only where a foot moves and under the body.
import { hypot2, hypot3 } from '../sim/hypot.js';
import { KNEES_TO_OPEN, dipOf, liftOf } from './walkerplan.js';

const FOLD = 1.3;     // seconds for a leg to give way
const SINK = 2.0;     // seconds for the body to come down from one height to the next
export const GROAN = 1.5; // dying, it leans and groans this long
export const FALL = 1.3;  // then falls for this long
const SAG = [0, 0.16, 0.36, 1]; // how far down each knee gone lets it
const SPLAY = 0.5;    // on its knees its feet stand this much wider
const LEAN = 0.5;     // how much of the ground's slope the body takes, standing; down, most of it
const RISE = 14, MOST = 30; // it rides this much higher at the most, coming to it this fast, where the ground rises under a hip
const REST = 0.42;    // steps a second at the least while its feet are not where they should be
const NEAR = 2;       // a foot this near its place stays
const COS_TIGHT = Math.cos(2.3); // a leg in the air folds no more than this (radians): the drawing was checked to 2.5
const STRETCH = 0.93;   // nor is one put down where it would be this near straight
const STRAIGHT = 0.985; // a leg is never straighter than this
const SHUFFLE = 0.12; // the body leans this share of a foot's place away from the foot in the air
const RIM = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const TAU = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export function createGait(plan) {
  return {
    plan, pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, phase: 0,
    sunk: 0, lifted: 0, broken: 0, dying: 0, dead: false, stamp: -1, raised: 0,
    m: new Float64Array(9), // the body's turn, by rows
    legs: plan.legs.hips.map(() => ({
      foot: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], meant: [0, 0], t: 1, // `meant`: where its place was as it was put down, near as the ground let it; `t`: 1 down, else how far through its step
      hip: [0, 0, 0], knee: [0, 0, 0], ankle: [0, 0, 0], sole: [0, 1, 0], strut: 0, face: 0, facedFrom: 0, facedTo: 0, // `face`: the way its toes look, which only a step changes
      broken: false, fold: 0,
      flat: [0, 1, 0], flatFrom: [0, 1, 0], flatTo: [0, 1, 0], // the slope of the ground it stands on, felt where it is put down
    })),
  };
}

const _p = new Float64Array(2);
/** Where place (x, z) of the body's plan is on the map, the body at (`bx`, `bz`) looking `yaw`, into `_p`. */
function onMap(bx, bz, yaw, x, z) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  _p[0] = bx + c * x + s * z; _p[1] = bz - s * x + c * z;
}
const wide = (g) => 1 + SPLAY * ease((g.sunk - SAG[2]) / (1 - SAG[2]));

/** How uneven the ground is under a foot `r` round at (x, z). */
function rough(ground, x, z, r) {
  const y = ground(x, z);
  let lo = 0, hi = 0;
  for (let i = 0; i < 4; i++) { const d = ground(x + RIM[i][0] * r, z + RIM[i][1] * r) - y; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  return hi - lo;
}
/** The best place for a foot meant for (`x`, `z`), into `out`: there, or within two of its reaches where a crack or a rock lies there. */
function footing(g, ground, x, z, out) {
  const r = g.plan.legs.reach * 0.7, bad = r * 1.1;
  let best = rough(ground, x, z, r), bx = x, bz = z;
  for (let ring = 1; best > bad && ring <= 3; ring++) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, u = x + Math.cos(a) * r * ring * 0.8, v = z + Math.sin(a) * r * ring * 0.8, q = rough(ground, u, v, r) + ring * 2;
    if (q < best) { best = q; bx = u; bz = v; }
  }
  out[0] = bx; out[1] = ground(bx, bz); out[2] = bz;
}

/** Its place for foot `i` over a drop its leg cannot reach down (`out`, from `footing`) drawn in under its hip till it can: the body at height `high` over (`bx`, `bz`). */
function inReach(g, i, ground, bx, bz, yaw, high, out) {
  const L = g.plan.legs, far = (L.thigh + L.shin) * STRETCH, x = out[0], z = out[2];
  onMap(bx, bz, yaw, L.hips[i][0], L.hips[i][2]);
  for (let k = 1; k <= 4 && hypot3(out[0] - _p[0], high + L.hips[i][1] - out[1] - L.sole, out[2] - _p[1]) > far; k++) {
    out[0] = x + (_p[0] - x) * k * 0.22; out[2] = z + (_p[1] - z) * k * 0.22;
    out[1] = ground(out[0], out[2]);
  }
}

/** Stood at (`x`, `z`) looking `yaw`, every foot down under it, whole. */
export function placeGait(g, ground, x, z, yaw = 0) {
  g.pos[0] = x; g.pos[2] = z; g.yaw = yaw; g.phase = 0; g.sunk = g.broken = g.dying = g.raised = 0; g.dead = false; g.stamp = -1;
  g.legs.forEach((leg, i) => {
    const [fx, fz] = g.plan.legs.feet[i];
    onMap(x, z, yaw, fx, fz);
    leg.meant[0] = _p[0]; leg.meant[1] = _p[1];
    footing(g, ground, _p[0], _p[1], leg.foot);
    slope(ground, leg.foot, g.plan.legs.reach, leg.flat);
    leg.t = 1; leg.broken = false; leg.fold = 0; leg.face = yaw;
  });
  g.lifted = 0;
  stand(g, ground);
  if ((g.lifted = tight(g)) > 0) stand(g, ground);
  return g;
}

export function breakKnee(g, i) { if (!g.legs[i].broken) { g.legs[i].broken = true; g.broken++; } }
/** Foot `i` held `raised` (0 to 1) high over its place, to stamp; -1 none. A step it is in the middle of it ends first. */
export function raiseFoot(g, i, raised) { g.stamp = i; g.raised = raised; }
/** It dies: it leans and groans, then falls. */
export function fell(g) { g.dead = true; }
/** Whether it lies still, dead. */
export const lies = (g) => g.dying >= GROAN + FALL;

/** Leg `i`'s own place in its step, 0 to 1: it is in the air for the last `swing` of it. */
const due = (g, i) => { const u = g.phase + g.plan.gait.order[i]; return u - Math.floor(u); };

/** `dt` on: the body `speed` along its heading and turning `turn` a second (it does neither once it is down). */
export function stepGait(g, dt, ground, speed = 0, turn = 0) {
  const { gait, legs: L } = g.plan, down = g.broken >= KNEES_TO_OPEN || g.dead, share = wide(g);
  if (down) speed = 0;
  if (g.dead) { turn = 0; g.dying = Math.min(GROAN + FALL, g.dying + dt); }
  g.sunk = toward(g.sunk, SAG[Math.min(g.broken, KNEES_TO_OPEN)], dt / SINK);
  g.yaw += turn * dt;
  g.pos[0] -= Math.sin(g.yaw) * speed * dt; g.pos[2] -= Math.cos(g.yaw) * speed * dt;

  // How fast it must step: by how far a foot is left behind in a second.
  let far = 0, busy = false;
  for (let i = 0; i < g.legs.length; i++) {
    const leg = g.legs[i];
    far = Math.max(far, hypot2(L.feet[i][0], L.feet[i][1]));
    if (leg.broken) continue;
    if (leg.t < 1) { busy = true; continue; }
    onMap(g.pos[0], g.pos[2], g.yaw, L.feet[i][0] * share, L.feet[i][1] * share);
    if (hypot2(leg.meant[0] - _p[0], leg.meant[1] - _p[1]) > NEAR) busy = true;
  }
  const pace = (Math.abs(speed) + Math.abs(turn) * far) / gait.stride, rate = Math.max(pace, busy ? REST : 0), moving = pace > 0;
  g.phase += rate * dt;

  for (let i = 0; i < g.legs.length; i++) {
    const leg = g.legs[i];
    const u = (due(g, i) - (1 - gait.swing)) / gait.swing;
    if (leg.t >= 1) {
      if (g.dead || leg.broken || i === g.stamp || u <= 0 || u >= 0.25 || rate === 0) continue;
      // Where the body will be when this foot has half its time on the ground behind it.
      const ahead = moving ? (gait.swing + (1 - gait.swing) / 2) / rate : 0, yaw = g.yaw + turn * ahead, mid = g.yaw + (turn * ahead) / 2;
      onMap(g.pos[0] - Math.sin(mid) * speed * ahead, g.pos[2] - Math.cos(mid) * speed * ahead, yaw, L.feet[i][0] * share, L.feet[i][1] * share);
      if (hypot2(leg.meant[0] - _p[0], leg.meant[1] - _p[1]) <= NEAR) continue;
      leg.meant[0] = _p[0]; leg.meant[1] = _p[1];
      footing(g, ground, _p[0], _p[1], leg.to);
      inReach(g, i, ground, g.pos[0] - Math.sin(mid) * speed * ahead, g.pos[2] - Math.cos(mid) * speed * ahead, yaw, g.pos[1], leg.to);
      slope(ground, leg.to, L.reach, leg.flatTo);
      for (let k = 0; k < 3; k++) { leg.from[k] = leg.foot[k]; leg.flatFrom[k] = leg.flat[k]; }
      leg.facedFrom = leg.face; leg.facedTo = yaw;
      leg.t = 0;
    }
    leg.t = Math.min(1, leg.t + (Math.max(rate, REST) * dt) / gait.swing); // (a step begun is ended, whatever has come to it since)
    const go = ease(leg.t);
    leg.foot[0] = leg.from[0] + (leg.to[0] - leg.from[0]) * go; leg.foot[2] = leg.from[2] + (leg.to[2] - leg.from[2]) * go;
    leg.face = leg.facedFrom + (leg.facedTo - leg.facedFrom) * go;
    for (let k = 0; k < 3; k++) leg.flat[k] = leg.flatFrom[k] + (leg.flatTo[k] - leg.flatFrom[k]) * go;
    leg.foot[1] = leg.t >= 1 ? leg.to[1] : Math.max(leg.from[1] + (leg.to[1] - leg.from[1]) * go, ground(leg.foot[0], leg.foot[2])) + gait.lift * Math.sin(Math.PI * leg.t);
  }
  for (const leg of g.legs) if (leg.broken || (g.dead && g.dying > GROAN * 0.6)) leg.fold = Math.min(1, leg.fold + dt / FOLD);
  g.lifted = toward(g.lifted, down ? 0 : tight(g), RISE * dt);
  stand(g, ground);
}

/** How much higher than it stands it must ride for no knee over a foot that is down, or about to be, to fold past TIGHT. */
function tight(g) {
  const L = g.plan.legs, least = nearest(L) ** 2;
  let most = 0;
  for (let i = 0; i < g.legs.length; i++) {
    const { hip, foot, to, t } = g.legs[i], on = t < 1 ? to : foot, x = on[0] - hip[0], z = on[2] - hip[2], under = least - x * x - z * z;
    if (under > 0) most = Math.max(most, Math.min(MOST, on[1] + L.sole + Math.sqrt(under) - hip[1] + g.lifted));
  }
  return most;
}

/** The body between its feet, then each leg from its hip to its foot. */
function stand(g, ground) {
  const { plan } = g, L = plan.legs, n = g.legs.length, fall = ease((g.dying - GROAN) / FALL) ** 1.6, kneel = g.sunk;
  // The ground under it: the mean of its feet's places, and how it slopes.
  let mean = 0, xx = 0, zz = 0, gx = 0, gz = 0, sway = 0, surge = 0, limpX = 0, limpZ = 0;
  for (let i = 0; i < n; i++) {
    const leg = g.legs[i], fx = L.feet[i][0], fz = L.feet[i][1];
    let y = leg.t < 1 ? leg.from[1] + (leg.to[1] - leg.from[1]) * ease(leg.t) : leg.foot[1];
    if (leg.fold > 0) { // giving way, it bears on where it stood less and less, and then goes along under the body
      onMap(g.pos[0], g.pos[2], g.yaw, fx, fz);
      const under = ground(_p[0], _p[1]);
      y += (under - y) * leg.fold;
      if (leg.fold === 1) { const went = leg.foot[0] !== _p[0] || leg.foot[2] !== _p[1]; leg.foot[0] = _p[0]; leg.foot[1] = under; leg.foot[2] = _p[1]; if (went) slope(ground, leg.foot, L.reach, leg.flat); }
      limpX += (fx * leg.fold) / hypot2(fx, fz); limpZ += (fz * leg.fold) / hypot2(fx, fz); }
    mean += y / n; gx += y * fx; gz += y * fz; xx += fx * fx; zz += fz * fz;
    if (leg.t < 1) { const w = Math.sin(Math.PI * leg.t) * SHUFFLE; sway -= fx * w; surge -= fz * w; }
  }
  const share = LEAN + (0.95 - LEAN) * Math.max(kneel, fall), limp = 0.055 * (1 - Math.min(1, kneel)) * (1 - fall);
  const shake = g.dying > 0 && fall < 1 ? 0.012 * Math.sin(g.dying * 23) * (1 - fall) : 0, groan = 0.35 * ease(g.dying / GROAN) * (1 - fall) + fall;
  g.roll = Math.atan(gx / xx) * share - limpX * limp + sway * 0.0011 + groan * plan.fall.roll + shake;
  g.pitch = -Math.atan(gz / zz) * share + limpZ * limp - surge * 0.0011 + groan * plan.fall.pitch;
  const high = plan.stand + g.lifted + (plan.low - plan.stand) * ease(kneel);
  turnOf(g);
  // Coming down, it never rests on the ground lower than its belly, however the ground rises under it. (Standing, its feet hold it far over any ground it walks.)
  const { m } = g, floor = (plan.belly + 2) * (1 - fall) + plan.wreck * fall;
  let y = mean + high + (plan.wreck - high) * fall;
  for (let i = -1; i < 4 && kneel + fall > 0; i++) {
    const a = i < 0 ? 0 : RIM[i][0] * plan.girth, b = i < 0 ? 0 : RIM[i][1] * plan.girth;
    y = Math.max(y, ground(g.pos[0] + m[0] * a + m[2] * b, g.pos[2] + m[6] * a + m[8] * b) - (m[3] * a + m[5] * b) + floor * (i < 0 ? 1 : 1 - fall));
  }
  g.pos[1] = y;
  for (let i = 0; i < n; i++) leg(g, i, ground);
}
function turnOf({ m, pitch, yaw, roll }) {
  const a = Math.cos(pitch), b = Math.sin(pitch), c = Math.cos(yaw), d = Math.sin(yaw), e = Math.cos(roll), f = Math.sin(roll);
  m[0] = c * e + d * b * f; m[1] = d * b * e - c * f; m[2] = a * d;
  m[3] = a * f; m[4] = a * e; m[5] = -b;
  m[6] = c * b * f - d * e; m[7] = d * f + c * b * e; m[8] = a * c;
}
/** Point `p` of the body's frame in the world, into `out`. */
export function onBody(g, p, out) {
  const { m, pos } = g, x = p[0], y = p[1], z = p[2];
  out[0] = pos[0] + m[0] * x + m[1] * y + m[2] * z; out[1] = pos[1] + m[3] * x + m[4] * y + m[5] * z; out[2] = pos[2] + m[6] * x + m[7] * y + m[8] * z;
  return out;
}

const _a = [0, 0, 0];
/** Where mouth `i` of `gun` (walkerplan.js) is in the world as it is turned (`aim`: { yaw, pitch, run }), into `at`, and the way it looks, into `way`. */
export function mouthOf(g, gun, { yaw, pitch, run = 0 }, i, at, way) {
  const { m } = g, p = gun.mouths[i], cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), y = p[1] - p[2] * sp, z = p[2] * cp; // (its barrels hinge at their own height)
  _a[0] = gun.at[0] + run * (gun.rail ?? 0) + cy * p[0] + sy * z; _a[1] = gun.at[1] + y; _a[2] = gun.at[2] - sy * p[0] + cy * z;
  onBody(g, _a, at);
  const x = -sy * cp, c = -cy * cp;
  way[0] = m[0] * x + m[1] * sp + m[2] * c; way[1] = m[3] * x + m[4] * sp + m[5] * c; way[2] = m[6] * x + m[7] * sp + m[8] * c;
}
/** How `gun` must turn to look at `target`, as far as it can, into `aim` (its `yaw` and `pitch`): true if it looks right at it. */
export function aimAt(g, gun, target, aim) {
  const { m } = g;
  _a[0] = gun.at[0] + (aim.run ?? 0) * (gun.rail ?? 0); _a[1] = gun.at[1]; _a[2] = gun.at[2];
  onBody(g, _a, _a);
  const x = target[0] - _a[0], y = target[1] - _a[1], z = target[2] - _a[2];
  const u = m[0] * x + m[3] * y + m[6] * z, v = m[1] * x + m[4] * y + m[7] * z, w = m[2] * x + m[5] * y + m[8] * z;
  const off = Math.atan2(-u, -w) - gun.rest, round = Math.atan2(Math.sin(off), Math.cos(off)), high = Math.atan2(v - gun.mouths[0][1], hypot2(u, w));
  aim.yaw = gun.rest + clamp(round, -gun.arc, gun.arc);
  aim.pitch = clamp(high, -dipOf(gun, aim.yaw), liftOf(gun, aim.yaw));
  return aim.yaw === gun.rest + round && aim.pitch === high;
}

/** The way the ground looks up under a foot of `reach` at `at`, into `out`. */
function slope(ground, at, reach, out) {
  const x = at[0], z = at[2], r = reach * 0.6, dx = (ground(x + r, z) - ground(x - r, z)) / (2 * r), dz = (ground(x, z + r) - ground(x, z - r)) / (2 * r), l = hypot3(dx, 1, dz);
  out[0] = -dx / l; out[1] = 1 / l; out[2] = -dz / l;
}

/** How near its hip a leg's ankle may come: its knee bent TIGHT. */
const nearest = ({ thigh: a, shin: b }) => Math.sqrt(a * a + b * b + 2 * a * b * COS_TIGHT);

function leg(g, i, ground) {
  const L = g.plan.legs, me = g.legs[i], { hip, knee, ankle, sole } = me, fx = L.feet[i][0], fz = L.feet[i][1], fold = ease(me.fold);
  onBody(g, L.hips[i], hip);
  // Its foot: flat on the ground, or hanging level.
  const air = me.t < 1 ? Math.sin(Math.PI * me.t) : 0, raise = i === g.stamp ? ease(g.raised) : 0;
  const level = Math.max(air * 0.8, raise);
  for (let k = 0; k < 3; k++) sole[k] = me.flat[k] * (1 - level) + (k === 1 ? level : 0);
  const s = hypot3(sole[0], sole[1], sole[2]);
  for (let k = 0; k < 3; k++) { sole[k] /= s; ankle[k] = me.foot[k] + sole[k] * L.sole; }
  ankle[1] += raise * 38;

  // The way out from under the body, along the ground.
  const c = Math.cos(g.yaw), d = Math.sin(g.yaw), away = hypot2(fx, fz);
  let ox = (c * fx + d * fz) / away, oz = (c * fz - d * fx) / away;
  const up = Math.max(air, raise);
  if (up > 0 && fold === 0) { // held up under its hip its knee would shut: it goes round, out from the body
    const x = ankle[0] - hip[0], y = ankle[1] - hip[1], z = ankle[2] - hip[2], short = nearest(L) ** 2 - x * x - y * y - z * z;
    if (short > 0) {
      const along = x * ox + z * oz, out = (Math.sqrt(along * along + short) - along) * Math.min(1, up * 3);
      ankle[0] += ox * out; ankle[2] += oz * out;
    }
  }
  if (fold > 0) { // it gives way: the shin goes out from under it, flung to one side, and the knee comes down
    const side = (i % 2 ? -1 : 1) * 0.45, u = Math.cos(side), w = Math.sin(side), ex = ox * u - oz * w, ez = oz * u + ox * w;
    const drop = Math.max(0, hip[1] - ground(hip[0] + ex * L.thigh * 0.7, hip[2] + ez * L.thigh * 0.7) - L.knee * 0.8), a = Math.min(drop, L.thigh * 0.96);
    const out = (Math.sqrt(L.thigh * L.thigh - a * a) + Math.sqrt(Math.max(0, L.shin * L.shin - (drop - a + 3) ** 2))) * 0.95;
    const x = hip[0] + ex * out, z = hip[2] + ez * out, y = Math.max(ground(x, z) + L.sole * 0.55, hip[1] - drop - L.shin * 0.8);
    ankle[0] += (x - ankle[0]) * fold; ankle[1] += (y - ankle[1]) * fold; ankle[2] += (z - ankle[2]) * fold;
  }

  // The knee, by exact lengths: on the circle round the line from hip to ankle, `turn` round it from straight up.
  let dx = ankle[0] - hip[0], dy = ankle[1] - hip[1], dz = ankle[2] - hip[2];
  const l = hypot3(dx, dy, dz) || 1, a = L.thigh;
  const b = Math.max(l / STRAIGHT - a, Math.min(L.shin, a + l * STRAIGHT)); // the strut out for a foot too far off, in for one too near
  me.strut = b - L.shin;
  dx /= l; dy /= l; dz /= l;
  const t = (a * a - b * b + l * l) / (2 * l), r = Math.sqrt(Math.max(0, a * a - t * t)), flat = hypot2(dx, dz);
  // v level across the leg, u over it: u, v and the leg's own line stand square to each other.
  let vx, vz;
  if (flat > 1e-3) { vx = -dz / flat; vz = dx / flat; } else { vx = -oz; vz = ox; }
  const ux = -vz * dy, uy = vz * dx - vx * dz, uz = vx * dy; // cross(v, d), the way that has uy >= 0
  // Standing, it bends up and out from the body.
  const pu = ux * ox + uy * 1.4 + uz * oz, pv = vx * ox + vz * oz;
  let turn = Math.atan2(pv, pu);
  if (fold > 0) {
    const mid = hip[1] + dy * t, want = ground(hip[0] + dx * t, hip[2] + dz * t) + L.knee * 0.75, low = Math.acos(clamp((want - mid) / Math.max(1e-3, r * uy), -1, 1));
    turn += ((i % 2 ? -1 : 1) * low - turn) * fold;
  }
  const cu = r * Math.cos(turn), cv = r * Math.sin(turn);
  knee[0] = hip[0] + dx * t + ux * cu + vx * cv;
  knee[1] = hip[1] + dy * t + uy * cu;
  knee[2] = hip[2] + dz * t + uz * cu + vz * cv;
}
