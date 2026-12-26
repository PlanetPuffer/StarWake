// The film of the second round's two, 68 s, four attacks each:
//   npm run round -- docs/mockups/leviathan-look/second-film.mjs <out> --film   (--stills first)
// The sheets take their pictures of the attacks from the same scenes.
import { hash } from '../../../src/gen/shipkit/growparts.js';
import { flow } from './arms.js';
import { AMBER, FX, HOT, add, burst, ray, shatter } from './fx.js';
import { BARREL, CLAW, GRIP, MUZZLE, PORTS, RAY2, arms, portAt } from './d-ray.js';
import { KRAKEN2, MUZZLE as MUZZLE_E, stances } from './e-kraken.js';
import { clamp, ease, lerp, rig } from './shapes.js';
import { SKY, heading, mix3, pilot, sub, unit, view as lit, way } from './shots.js';

const D = 'D. The Ray with arms', E = 'E. The heavy Kraken', BLUE = 0x7fd0ff;
/** By the star alone, as in the game. */
const view = (things, eye, look, fov, fx, more) => lit(things, eye, look, fov, fx, { ...more, fill: 0 });
/** What has been fired: each `{ t, from, dir }`, `speed` on for `life` s, drawn `long` and `r` thick; dimmer as it comes by `eye`, or the glow of one would fill the screen. */
function shots(fx, list, t, eye, { speed = 330, life = 1.8, long = 20, r = 1.3, hex = AMBER, flash = 26 } = {}) {
  for (const s of list) {
    const a = t - s.t;
    if (a < 0 || a > (s.life ?? life)) continue;
    const q = add(s.from, s.dir, (s.speed ?? speed) * a);
    const off = Math.hypot(...sub(q, eye));
    if (off < 50 || q[2] > eye[2]) continue;
    (fx.beam ??= []).push([q, add(q, s.dir, long), r * clamp(off / 260, 0.4, 1), hex, clamp(off / 300, 0.3, 1)]);
    if (a < 0.1) (fx.glow ??= []).push([s.from, flash, hex === AMBER ? HOT : hex, 1.6 * (1 - a / 0.1)]);
  }
}
/** Your guns at `mark(t)` from second `t0` to `t1`, what they hit lit. */
function yours(fx, path, mark, t0, t1, t, step = 0.11) {
  for (let f = t0; f < t1; f += step) {
    const from = path(f), to = mark(f), way_ = sub(to, from), d = unit(way_), time = Math.hypot(...way_) / 700, a = t - f;
    if (a > 0 && a < time) (fx.beam ??= []).push([add(from, d, 700 * a), add(from, d, 700 * a + 16), 0.6, BLUE, 1.8]);
    if (a > time && a < time + 0.16) (fx.glow ??= []).push([to, 12, 0xbfe6ff, 1.2 * (1 - (a - time) / 0.16)]);
  }
}
const SCARED = 2.2, turned = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));

// ---------- D ----------
const dAt = rig(RAY2), dThing = (o) => ({ name: RAY2.name, ...o });
const FIGHT = { ...arms(CLAW.guard, BARREL.level), lift: 0.45, flap: 0.12, burn: 0.8, heat: 0.2 }, FLY = { ...arms(CLAW.folded, BARREL.folded), lift: 0, flap: 0.45, burn: 2, heat: 0.12 };
// It passes over, its wing guns raking.
const passing = (t) => ({ at: [10 * Math.sin(t * 0.8), 84 - 4 * t + 1.9 * t * t, -900 + 150 * t], yaw: Math.PI + 0.05 * Math.sin(t), pitch: -0.05 + 0.03 * t, roll: 0.16 * Math.sin(t * 1.5 + 0.6), state: { ...FLY, beat: t * 2.6, heat: 0.12 + 0.4 * ease(t, 0.8, 1.6) } });
const under = way([[0, [70, -4, 40]], [1.6, [72, -2, -20]], [2.8, [30, -6, -66]], [3.8, [2, -8, -104]], [5.4, [-4, -6, -170]], [7.6, [6, 0, -250]]]);
const RAKE = [];
for (const s of ['R', 'L']) for (const [n, key] of [[0, 'in'], [1, 'mid'], [2, 'tip']]) for (const x of PORTS[n]) for (let i = 0; i < 11; i++) {
  const t = 1.3 + i * 0.3 + 0.045 * (x % 6), it = passing(t), from = dAt(key + s, portAt(n, x), it), to = under(t + 1.1);
  RAKE.push({ t, from, dir: unit(sub([from[0] * 0.94, to[1], to[2]], from)) }); // each down its own lane, to where you will be
}
export function rake(t) {
  const fx = {}, me = under(t), it = passing(t);
  const up = ease(t, 3.6, 5.6), eye = add(me, [10, lerp(13, -4, up), 52]);
  shots(fx, RAKE, t, eye, { speed: 420, life: 1.7, long: 26, r: 1.5 });
  return view([dThing(it), pilot(under, t, fx, 1.3)], eye, add(me, [-20 * (1 - ease(t, 1, 3)), 14 + 40 * up, -130]), 66, fx, { words: [D, 'Far off it is a bomber: its wings rake two lanes. Stay under its keel'] });
}
// It brakes, opens its arms and stays.
const REAR = 1.12, arriving = way([[0, [330, 120, -760]], [1.4, [190, 70, -520]], [2.6, [70, 26, -372]], [4, [10, 12, -330]], [6.4, [-46, 18, -322]], [9.4, [20, 14, -330]]]);
const GRAB = 3.2, OFF = 5.0, STAY = [[0, FLY], [1.0, FLY], [2.3, { ...FIGHT, lift: 1, heat: 0.3 }], [GRAB, { ...FIGHT, crushR: CLAW.wide }], [3.6, { ...FIGHT, crushR: { ...CLAW.wide, grip: 0.42 } }], [4.6, { ...FIGHT, crushR: { ...CLAW.back, grip: 0.42 }, lift: 0.7 }], [OFF, { ...FIGHT, crushR: { ...CLAW.reach, grip: 0.7 } }], [6.0, FIGHT], [9.4, FIGHT]];
const stayAt = (t) => ({ at: arriving(t), yaw: Math.PI + 0.45 * (1 - ease(t, 0.8, 2.6)) + 0.1 * Math.sin(t * 0.8) * ease(t, 2.4, 3.4), pitch: REAR * ease(t, 0.9, 2.5) - 0.15 * (1 - ease(t, 0, 1)), roll: -0.5 * (1 - ease(t, 0.6, 2.2)) + 0.07 * Math.sin(t * 0.9), state: { ...flow(STAY, t, RAY2.base), beat: t * 2 } });
const standing = way([[0, [0, 0, 0]], [3.4, [8, 0, -8]], [5.4, [16, 2, -20]], [6.2, [-24, 6, -30]], [7.4, [-40, 22, -44]], [9.4, [-6, 30, -66]]]);
const SIDES = [];
for (let i = 0; i < 16; i++) { const t = 6.1 + i * 0.17, key = i % 2 ? 'gunR3' : 'gunL3', from = dAt(key, MUZZLE, stayAt(t)); SIDES.push({ t, from, dir: unit(sub(add(standing(t + 0.7), [(hash(i) - 0.5) * 26, (hash(i, 3) - 0.5) * 20, 0]), from)) }); }
export function stay(t) {
  const fx = { rock: [], smoke: [] }, me = standing(t), it = stayAt(t), hand = (u) => dAt('crushR3', GRIP, stayAt(u)), r = 21;
  if (t < 3.45) fx.rock.push([mix3(add(hand(3.45), [-30, 10, 20]), hand(3.45), ease(t, 0, 3.45)), r, 0.2 * t, 0.3 * t, 0]);
  else if (t < OFF - 0.12) fx.rock.push([hand(t), r, 0.7, 1, 0]);
  else {
    const p = hand(OFF - 0.12), v = unit(sub(add(standing(OFF + 1.2), [26, 2, 0]), p)).map((x) => x * 230), age = t - OFF + 0.12, q = add(p, v, age);
    if (q[2] < 10) { fx.rock.push([q, r, 0.7 + age * 3, 1 + age * 2, 0]); for (let i = 1; i < 6; i++) fx.smoke.push([add(q, v, -0.03 * i), r * (0.8 - 0.08 * i), 0x4a4038, 0.2, i]); }
  }
  const eye = add(mix3([0, 0, 0], me, 0.6), [10, 13, 56]);
  shots(fx, SIDES, t, eye, { speed: 360, long: 22, r: 1.7, flash: 34 });
  yours(fx, standing, (u) => dAt('body', [1, -2.4, 1], stayAt(u)), 7.4, 9.2, t);
  return view([dThing(it), pilot(standing, t, fx)], eye, mix3(add(me, [0, 12, -200]), add(it.at, [0, 4, 0]), 0.8), 62, fx, { words: [D, t < 5.8 ? 'Nearer, it brakes, opens its arms and stays: it throws a rock' : 'Its gun arms fire from both sides at once'] });
}
// Close: the swat, then the wing for a shield.
const DUCK = 1.75, closeAt = (t) => ({ at: [-20 + 26 * Math.sin(t * 0.5), 6 + 5 * Math.sin(t * 0.9), -262 + 3 * t], yaw: Math.PI + 0.1 * Math.sin(t * 0.7), pitch: lerp(1.05, 1.32, ease(t, 2.6, 3.6)), roll: 0.06 * Math.sin(t) - 0.14 * turned(t, 1.2, 1.7, 2.0, 2.8), state: { ...flow(CLOSE, t, RAY2.base), beat: t * 2 } });
const SHELTER = { ...FIGHT, ...arms([CLAW.folded, CLAW.wide], [BARREL.folded, BARREL.level]), shieldR: 1, lift: 0.35 };
const CLOSE = [[0, FIGHT], [1.0, { ...FIGHT, crushL: CLAW.back }], [1.45, { ...FIGHT, crushL: CLAW.back }], [2.0, { ...FIGHT, crushL: CLAW.across }], [2.8, FIGHT], [3.7, SHELTER], [6.5, { ...SHELTER, heat: 1 }], [6.85, { ...FIGHT, shieldR: 0, liftR: 0.9, crushR: CLAW.folded, heat: 0.5 }], [8.6, FIGHT]];
const near_ = way([[0, [26, 4, -76]], [1.1, [30, 6, -100]], [1.9, [6, -46, -96]], [3, [-34, -24, -60]], [4.6, [-20, 4, -40]], [6.4, [14, 8, -44]], [7.2, [70, 30, -56]], [8.8, [124, 40, -120]]]);
const CELLS = [['inR', 1.8], ['inR', 3.4], ['inR', 5.0], ['midR', 1.4], ['midR', 2.8], ['midR', 4.2], ['tipR', 1.4]], BLAST = 6.7;
export function shield(t) {
  const fx = { glow: [], beam: [] }, me = near_(t), it = closeAt(t), tip = dAt('crushL3', [0, 1.5, 7], it), full = ease(t, 3.8, 6.5) * (1 - ease(t, BLAST, BLAST + 0.25));
  for (let i = 1; i < 9; i++) { const a = dAt('crushL3', [0, 1.5, 7], closeAt(t - 0.03 * i)), b = dAt('crushL3', [0, 1.5, 7], closeAt(t - 0.03 * (i - 1))); fx.beam.push([a, b, 3 - 0.3 * i, AMBER, 0.16 * turned(t, 1.4, 1.6, 2.0, 2.4) * (1 - i / 9)]); }
  if (t > 1.45 && t < 2.2) fx.glow.push([tip, 16, AMBER, 0.3]);
  if (full > 0.02) CELLS.forEach(([key, x], i) => { const w = clamp(full * 1.7 - i * 0.1), z = key === 'inR' ? -1.4 : key === 'midR' ? 2.9 : 2.4, y = 1.35 - 0.12 * i, a = dAt(key, [x - 0.8, y, z], it), b = dAt(key, [x + 0.8, y, z], it), c = dAt(key, [x, y, z + 3.4], it); fx.beam.push([a, b, 1.6 * w, AMBER, 0.6 * w], [mix3(a, b, 0.5), c, 1.0 * w, AMBER, 0.4 * w]); fx.glow.push([mix3(a, b, 0.5), 14 + 20 * w, AMBER, 0.24 * w]); });
  yours(fx, near_, (u) => { const k = Math.floor(u * 9) % 6; return dAt(CELLS[k][0], [CELLS[k][1], 1.1, 0.4 * Math.sin(k * 5)], closeAt(u)); }, 3.7, 6.3, t, 0.1);
  const age = t - BLAST;
  if (age > 0 && age < 1.8) { // what it soaked up, thrown back in a fan as wide as the wing
    const c = dAt('body', [0, -6, 0], closeAt(BLAST)), to = unit(sub([10, 6, -20], c)), k = 1 - age / 1.8;
    fx.glow.push([c, 50 + 60 * age, AMBER, 0.7 * Math.max(0, 1 - age * 2.5)]);
    for (let i = 0; i < 44; i++) { const a = -0.62 + (1.24 * (i % 22)) / 21, up = (i < 22 ? 0.05 : -0.07) + 0.05 * (hash(i) - 0.5), d = unit([to[0] * Math.cos(a) - to[2] * Math.sin(a), to[1] + up, to[2] * Math.cos(a) + to[0] * Math.sin(a)]), q = add(c, d, 46 + 165 * age); fx.beam.push([q, add(q, d, 20 + 20 * age), 0.9 * k + 0.5, AMBER, 0.55 * k * Math.min(1, 0.25 + age * 2)]); }
  }
  const words = t < 2.9 ? 'Close in, it swats: go under the arm' : t < BLAST ? 'A wing folds across and soaks up your fire: shoot round it, or break it' : 'Then it throws all of it back at you';
  return view([dThing(it), pilot(near_, t, fx, t > 6.3 ? SCARED : 1)], add(mix3([0, 0, -70], me, 0.72), [24, 20, 76]), mix3(add(me, [0, 4, -90]), it.at, 0.62), 66, fx, { words: [D, words] });
}
// The great move: it falls on you with its wings shut round it, opens over you, and its arms close.
const OPEN = 4.35, SNAP = 6.35, HUG = [0, -13.4, -3.6];
const prey = way([[0, [0, 0, 60]], [2, [-6, 0, 20]], [4, [-12, 0, -12]], [5.2, [-10, -2, -24]], [5.9, [6, -6, -10]], [6.4, [44, -14, 40]], [7.2, [120, -10, 110]], [8.6, [230, 26, 190]], [10, [330, 60, 240]]]);
const FALL = [[0, FLY], [1.6, { ...FLY, lift: 0.5 }], [2.5, { ...FLY, shut: 1, flap: 0, heat: 0.3 }], [4.1, { ...FLY, shut: 1, flap: 0, heat: 0.55 }], [4.6, { ...FIGHT, ...arms(CLAW.wide, BARREL.level), lift: 1.05, heat: 0.7 }], [5.3, { ...FIGHT, ...arms(CLAW.wide, BARREL.level), lift: 0.9, heat: 0.6 }], [SNAP, { ...FIGHT, ...arms(CLAW.hug, BARREL.hug), lift: 0.55 }], [6.5, { ...FIGHT, ...arms({ ...CLAW.hug, grip: 0 }, BARREL.hug), lift: 0.5 }], [7.6, { ...FIGHT, ...arms({ ...CLAW.hug, grip: 0 }, BARREL.hug), lift: 0.5 }], [9, FIGHT], [10, FIGHT]];
const fallAt = (t) => {
  const turn = { yaw: Math.PI - 0.5, pitch: lerp(lerp(0.75 * (1 - ease(t, 0.2, 1.6)), -1.25, ease(t, 1.5, 2.6)), 0.62, ease(t, 3.9, 4.8)), roll: 0.9 * turned(t, 0.8, 1.6, 2.2, 3.0), state: { ...flow(FALL, t, RAY2.base), beat: t * 3, burn: 1.6 + 1.4 * turned(t, 2.4, 3, 4, 4.4) } };
  const c = [-10, -2, -20], over = sub(c, dAt('body', HUG, { at: [0, 0, 0], ...turn })), high = t < 2 ? 250 + 50 * ease(t, 0, 2) : lerp(300, 0, ease(t, 1.7, 5.6)) * (1 - 0.12 * turned(t, 4.2, 4.6, 5, 5.6));
  return { ...turn, at: add(over, [-150 * (1 - ease(t, 0, 2.4)), high, -160 * (1 - ease(t, 0, 2.6))]) };
};
export function fall(t) {
  const fx = { glow: [], beam: [], smoke: [] }, me = prey(t), it = fallAt(t), rush = turned(t, 2.4, 3.2, 4.1, 4.5);
  for (let i = 0; i < 22 && rush > 0.02; i++) { const u = (t * 1.7 + hash(i)) % 1, a = i * 2.4, q = add(it.at, [Math.cos(a) * (50 + 40 * hash(i, 2)), -90 + 240 * u, Math.sin(a) * (50 + 40 * hash(i, 2))]); fx.beam.push([q, add(q, [0, 46, 0]), 0.9, AMBER, 0.7 * rush * (1 - u)]); }
  const age = t - OPEN;
  if (age > 0 && age < 0.8) { const k = 1 - age / 0.8, c = add(it.at, [0, -30, 0]); fx.glow.push([c, 80 + 120 * age, HOT, 0.8 * k]); for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, d = [Math.cos(a), -0.12, Math.sin(a)]; fx.beam.push([add(c, d, 90 + 260 * age), add(c, d, 130 + 330 * age), 1.6 * k, AMBER, 1.1 * k]); } }
  const hit = t - SNAP;
  if (hit > 0) for (const key of ['crushR3', 'crushL3']) burst(fx, dAt(key, GRIP, fallAt(SNAP)), hit, 26, key.length, 0.9);
  // From behind and under you till it opens, so that you and it over you are both seen; then from beside you.
  const u = ease(t, 3.5, 4.7), v = ease(t, 6.3, 7.6), low = add(prey(Math.min(t, 5.4)), [30, -44, 112]), eye = mix3(low, [lerp(34, 150, v), lerp(-20, 10, v), lerp(150, 300, v)], u);
  const both = add(eye, add(unit(sub(me, eye)).map((x) => x * 0.84), unit(sub(it.at, eye))), 90), look = mix3(both, [lerp(-6, 60, v), 40, -20], u);
  return view([dThing(it), pilot(prey, t, fx, t > 5.3 ? 2.6 : 0.9)], eye, look, lerp(74, 64, u), fx, { words: [D, t < 2.4 ? 'Its great move: it climbs over you and shuts its wings' : t < 4.5 ? 'It falls on you' : t < 7.2 ? 'It opens over you, and its arms close: get out before they meet' : 'For three seconds after, it hangs there open: hurt it'] });
}

// ---------- E ----------
const eAt = rig(KRAKEN2), eThing = (o) => ({ name: KRAKEN2.name, ...o });
const SWIM = { ...stances('shut', 'shut', 'shut'), act: 0, burn: 2.6, ripple: 1, heat: 0.15 }, GUARD = { ...stances('guard', 'guard', 'guard'), act: 0.35, burn: 0.3, ripple: 1, heat: 0.25 };
// It darts in shut, brakes by opening, and its two batteries sweep in on you from both sides.
const dart = way([[0, [-560, 150, -820]], [1.2, [-300, 96, -640]], [2.4, [-30, 40, -500]], [3.6, [70, 14, -430]], [5.2, [40, 6, -410]], [7.8, [-20, 10, -400]]]);
const DART = [[0, SWIM], [1.5, SWIM], [3.0, { ...GUARD, ...stances('wide', 'guard', 'wide'), act: 0.6 }], [3.9, { ...GUARD, ...stances('guard', 'wide', 'guard') }], [7.8, { ...GUARD, ...stances('guard', 'wide', 'guard') }]];
const dartAt = (t) => { const h = heading(sub(dart(0.6), dart(0.5))); return { at: dart(t), yaw: h.yaw * (1 - ease(t, 1.5, 3.4)), pitch: h.pitch * (1 - ease(t, 1.4, 3)) + 0.04 * Math.sin(t), roll: -0.5 * turned(t, 1.2, 2.2, 2.8, 3.8) + 0.06 * Math.sin(t * 0.8), state: { ...flow(DART, t, KRAKEN2.base), beat: t * 4 } }; };
const hop = way([[0, [0, 0, 10]], [3.6, [-4, 0, -20]], [5.2, [4, 2, -34]], [6.0, [6, 34, -44]], [6.8, [4, 52, -58]], [7.8, [-10, 46, -84]]]);
const SCISSORS = [];
for (let i = 0; i < 36; i++) for (const [key, m] of [['gunR3', 1], ['gunL3', -1]]) { const t = 3.9 + i * 0.082, it = dartAt(t), from = eAt(key, add(MUZZLE_E, [[-0.7, 0.35], [0.7, 0.35], [0, -0.6]][i % 3].concat(0)), it); const wide = 150 * (1 - i / 33); SCISSORS.push({ t, from, dir: unit(sub([m * wide, 2, -40], from)) }); }
export function scissors(t) {
  const fx = {}, me = hop(t), it = dartAt(t);
  const eye = add(mix3([0, 0, 10], me, 0.7), [8, 12, 54]);
  shots(fx, SCISSORS, t, eye, { speed: 430, life: 1.7, long: 24, r: 1.9, flash: 40 });
  return view([eThing(it), pilot(hop, t, fx, t > 5.1 ? 2.2 : 1)], eye, mix3(add(me, [0, 10, -200]), it.at, 0.75), 60, fx, { words: [E, t < 3.4 ? 'It darts in shut like a spear, and brakes by opening' : 'Its two batteries close on you like shears: go over them, or under'] });
}
// It stays: takes a rock in both claws, crushes it, and throws the pieces.
const SEIZE = 1.9, BREAK = 3.7, hold = (d) => { const s = { at: [10.6, -0.4, 17.0 - d], pole: [1, 0.6, -0.2], aim: [-0.62, 0.05, 0.6], back: [0.7, 0.7, 0.2], grip: 0.75 }; return stances(s, 'guard', 'guard'); };
const TAKE = [[0, { ...GUARD, ...stances('wide', 'guard', 'guard') }], [1.0, { ...GUARD, ...stances('wide', 'guard', 'guard') }], [SEIZE, { ...GUARD, ...hold(0) }], [2.9, { ...GUARD, ...hold(1.5), heat: 0.5 }], [BREAK, { ...GUARD, ...stances('hug', 'guard', 'guard'), heat: 0.7, act: 0.8 }], [4.1, { ...GUARD, ...stances('thrown', 'guard', 'guard'), act: 0.8 }], [5.0, { ...GUARD, ...stances('thrown', 'guard', 'guard') }], [6.2, GUARD], [8.6, GUARD]];
const takeAt = (t) => ({ at: [-24 + 7 * t, 10 + 5 * Math.sin(t * 0.8), -420 + 4 * t], yaw: 0.08 * Math.sin(t * 0.8), pitch: 0.05 * Math.sin(t), roll: 0.09 * Math.sin(t * 0.7), state: { ...flow(TAKE, t, KRAKEN2.base), beat: t * 4 } });
const PALM = [0, 0.3, 23.5], slip = way([[0, [0, 0, 10]], [3.4, [6, 2, -14]], [4.6, [30, 6, -22]], [5.6, [84, 22, -36]], [7, [96, 30, -70]], [8.6, [60, 26, -110]]]);
export function crush(t) {
  const fx = { rock: [], glow: [], beam: [], smoke: [] }, me = slip(t), it = takeAt(t), palm = eAt('hull', PALM, it), r = 32;
  if (t < SEIZE) fx.rock.push([mix3(add(eAt('hull', PALM, takeAt(SEIZE)), [60, 46, 60]), palm, ease(t, 0, SEIZE)), r, 0.3 * t, 0.2 * t, 0]);
  else if (t < BREAK) { const k = ease(t, 2.7, BREAK), shake = [1.6 * k * Math.sin(t * 71), 1.6 * k * Math.sin(t * 57), 0]; fx.rock.push([add(palm, shake), r * (1 - 0.1 * k), 0.57, 0.38, 0.4 * k]); fx.glow.push([palm, 44 + 26 * k, AMBER, 0.4 * k]); }
  else { const to = unit(sub([10, 4, -10], eAt('hull', PALM, takeAt(BREAK)))), p = eAt('hull', PALM, takeAt(BREAK)); shatter(fx, p, r, to.map((v) => v * 250), t - BREAK, 5, 34); }
  for (let i = 0; i < 26; i++) fx.rock.push([[(hash(i, 3) - 0.5) * 900, (hash(i, 4) - 0.5) * 420, -330 - 500 * hash(i, 5)], 4 + 13 * hash(i, 6) ** 2, i + t * 0.1, i, 0]);
  const eye = add(mix3([0, 0, 10], me, 0.7), [10, 13, 56]);
  fx.rock = fx.rock.filter(([p, size]) => p[2] < eye[2] - 45 - 2 * size); // (none so near that it hides you)
  yours(fx, slip, (u) => eAt('hull', [2, 0, 12], takeAt(u)), 6.2, 8.4, t);
  return view([eThing(it), pilot(slip, t, fx, t > 3.6 && t < 6 ? 2.2 : 1)], eye, mix3(add(me, [0, 10, -200]), it.at, 0.72), 62, fx, { words: [E, t < BREAK ? 'It stays, and takes a rock in both claws' : t < 6 ? 'It crushes it and throws the pieces: get out of their cone' : 'With its claws spread and its throat bare, it is your turn'] });
}
// The long lines: past you on both sides, then back from behind.
const CAST = 1.5, HAUL = 4.0, HOME = 6.6, run = (t) => ease(t, CAST, 2.9) * 25 * (1 - ease(t, HAUL, HOME));
const LINED = { at: [9.2, -9.0, 21.0], pole: [1, -0.5, -0.5], aim: [-0.085, 0.24, 1], back: [0.4, -1, 0] };
const CASTS = [[0, GUARD], [0.9, { ...GUARD, ...stances('guard', 'guard', LINED), barb: 0 }], [HAUL, { ...GUARD, ...stances('guard', 'guard', LINED), barb: 0.3 }], [4.6, { ...GUARD, ...stances('wide', 'guard', { ...LINED, aim: [-0.2, 0.24, 1] }), barb: 1 }], [HOME, { ...GUARD, ...stances('guard', 'guard', { ...LINED, aim: [-0.2, 0.24, 1] }), barb: 0.6 }], [8, GUARD]];
const castAt = (t) => ({ at: [10 * Math.sin(t * 0.6), 14, -400 - 3 * t], yaw: 0.04 * Math.sin(t), pitch: 0, roll: 0.05 * Math.sin(t * 0.9), state: { ...flow(CASTS, t, KRAKEN2.base), outR: run(t), outL: run(t), beat: t * 4 } });
const jump = way([[0, [0, 0, 0]], [3.4, [2, 0, -10]], [4.6, [0, 6, -20]], [5.3, [2, 48, -30]], [6.4, [8, 70, -52]], [8, [20, 60, -100]]]);
export function lines(t) {
  const fx = { line: [], glow: [], beam: [] }, me = jump(t), it = castAt(t);
  for (const s of ['R', 'L']) {
    const from = eAt(`line${s}3`, [0, 0, 2.4], it), to = eAt(`hook${s}`, [0, 0, 2.4], it);
    if (it.state.outR > 0.4) { fx.line.push([from, to, 1.5]); fx.glow.push([eAt(`hook${s}`, [0, 0, 5], it), 15, AMBER, 0.55]); }
    const spin = turned(t, 0.8, 1.4, 1.5, 1.9);
    if (spin > 0.02) fx.glow.push([eAt(`hook${s}`, [0, 0, 6], it), 30, HOT, 0.9 * spin]);
  }
  if (t > HAUL && t < HOME) for (let i = 0; i < 10; i++) { const u = (t * 2 + i / 10) % 1; for (const s of ['R', 'L']) { const a = eAt(`line${s}3`, [0, 0, 2.4], it), b = eAt(`hook${s}`, [0, 0, 2.4], it), q = mix3(b, a, u); fx.glow.push([q, 5, AMBER, 0.7]); } }
  const back = turned(t, 2.6, 3.6, 5.6, 7);
  return view([eThing(it), pilot(jump, t, fx, t > 4.5 && t < 6.4 ? 2.4 : 0.9)], add(mix3([0, 0, 0], me, 0.6), [lerp(10, 60, back), lerp(14, 66, back), lerp(56, 150, back)]), mix3(mix3(add(me, [0, 4, -120]), it.at, 0.45), add(me, [0, -6, -70]), 0.6 * back), 64, fx, { words: [E, t < 3.6 ? 'Its two long lines go out past you, one on each side' : 'They open, and come back from behind you: up, down, or shoot a line'] });
}
// The closing.
const SHUTS = 6.5;
const WIDE = { ...GUARD, ...stances('wide', 'wide', 'wide'), act: 0.5 }, HUGE = { ...GUARD, ...stances('hug', 'hug', 'hug'), act: 1, heat: 0.6 };
const CLOSED = { ...HUGE, ...stances({ at: [7.4, -0.8, 19.6], pole: [1, 0.5, -0.2], aim: [-0.86, 0.05, 0.5], back: [0.7, 0.6, 0.4], grip: 0.1 }, { at: [4.6, 7.6, 12.4], pole: [0.8, 0.9, -0.5], aim: [-0.18, -0.6, 0.8], back: [0.2, 1, 0.4] }, { at: [4.6, -7.4, 21.4], pole: [1, -0.9, -0.3], aim: [-0.6, 0.72, 0.4], back: [0.4, -0.8, 0.6] }), heat: 1 };
const COMES = [[0, SWIM], [0.5, SWIM], [2.4, WIDE], [3.6, WIDE], [5.4, HUGE], [SHUTS, CLOSED], [8.2, CLOSED], [9.6, WIDE], [10.4, GUARD]];
const comeAt = (t) => ({ at: [lerp(-860, -290, ease(t, -0.8, 3.6)) + 3 * Math.sin(t * 2), 0, -40], yaw: Math.PI / 2, pitch: 0, roll: 0.16 * Math.sin(t * 0.6), state: { ...flow(COMES, t, KRAKEN2.base), beat: t * 5, burn: 0.4 } });
const caught = way([[0, [-52, 0, -36]], [3, [-58, 0, -40]], [4.1, [-50, 8, -40]], [4.7, [-22, 12, -40]], [5.2, [14, 28, -34]], [5.8, [36, 52, -14]], [6.4, [42, 78, 20]], [7.2, [36, 104, 100]], [8.2, [50, 104, 215]], [10.4, [170, 120, 350]]]);
export function closing(t) {
  const fx = { glow: [], beam: [], smoke: [] }, me = caught(t), it = comeAt(t), mouth = eAt('hull', [0, 0, 12], it), lit = ease(t, 4.0, 6.6) * (1 - ease(t, 8.0, 8.6));
  fx.glow.push([mouth, 16 + 44 * lit, AMBER, 0.3 + 1.2 * lit], [mouth, 9 + 20 * lit, HOT, 1.4 * lit]);
  for (let i = 0; i < 14; i++) { const u = (t * 1.4 + i / 14) % 1, a = i * 2.4, r = 70 * (1 - u); if (lit > 0.05 && t < 6.8) fx.beam.push([add(mouth, [90 * (1 - u), Math.cos(a) * r, Math.sin(a) * r]), add(mouth, [84 * (1 - u), Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9]), 0.6, AMBER, lit * u * 1.6]); }
  const fire = ease(t, 6.75, 6.95) * (1 - ease(t, 7.9, 8.5));
  if (fire > 0.01) {
    fx.beam.push([mouth, add(mouth, [560, 0, 0]), 15 * fire, AMBER, 0.55 * fire], [mouth, add(mouth, [560, 0, 0]), 26 * fire, 0xff5a1c, 0.22 * fire]);
    for (let i = 0; i < 30; i++) { const u = (t * 1.9 + i / 30) % 1, q = add(mouth, [u * 560, 0, 0]); fx.glow.push([add(q, ray(i), 10 + 18 * u), 28 + 36 * u, i % 2 ? AMBER : 0xff6a24, 0.5 * fire * (1 - u * 0.7)]); fx.smoke.push([add(q, ray(i + 40), 22 + 28 * u), 24 + 32 * u, 0x2a2320, 0.3 * fire, i]); }
  }
  const words = [E, t < 3.7 ? 'Its great move: it comes at you with every arm wide' : t < 6.7 ? 'They close: out between any two, or hurt one and it flinches' : 'They shut, and its throat fires'];
  const u = ease(t, 0, 3.8), v = ease(t, 6.2, 7.4); // (over the arms as they close, so that you are seen between them)
  return view([eThing(it), pilot(caught, t, fx, t > 4.5 ? 2.8 : 1.6)], [lerp(lerp(150, 84, u), 60, v), lerp(lerp(70, 46, u) + 120 * ease(t, 4, 5), 110, v), lerp(lerp(300, 128, u), 430, v)], [lerp(lerp(-160, -84, u), -60, v), lerp(4, 24, v), lerp(lerp(-10, -34, u), -10, v)], 62, fx, { words });
}

/** A scene at `t` as a picture of its own, without its words. */
export const still = (scene, t) => ({ ...scene(t), words: null });
export const MODELS = [RAY2, KRAKEN2, FX];
export const ROUND = {
  place: 'space', sky: SKY,
  scenes: [['D, the pass', 6.9, rake], ['D, it stays', 9.2, stay], ['D, the swat and the shield', 8.6, shield], ['D, the fall', 9.6, fall], ['E, the shears', 7.6, scissors], ['E, crushed', 8.4, crush], ['E, the long lines', 7.8, lines], ['E, the closing', 10.2, closing]].map(([name, seconds, shot]) => ({ name, seconds, shot: (t) => shot(t) })),
};
