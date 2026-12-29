// The film of the idea: shell pods fall on Cairn. Nothing of it is in the game: models of this folder, posed on Cairn's own
// ground (scripts/studio/round.mjs), its sound laid under it from the game's own by sound.mjs beside this.
//   npm run round -- docs/mockups/bloom-army/shell-pods.js <out> --stills | --film
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { topAt } from '../../../src/gen/baseplan.js';
import { ARMY_A } from './army-a.js';
import { STEPS } from './beast.js';
import { PODS } from './pod.js';

const EARTH = 0xb08a62, GUN = 'defence quad', FLAK = 'defence flak';
export const MODELS = [...ARMY_A, ...PODS, ...ALL.filter((m) => m.name === GUN || m.name === FLAK)];

// ---------- the ground, the sky, and what moves on them ----------
const HERE = topAt(420, -10), G = (x, z) => topAt(420 + x, -10 + z) - HERE, on = (x, z, up = 0) => [x, G(x, z) + up, z];
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), len = (a) => Math.hypot(...a), less = (a, b) => add(a, b, -1), mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); }, rnd = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };
const unit = (v) => v.map((x) => x / len(v)), notch = (v, n) => Math.round(clamp(v) * n) / n;
/** Turned so that its own up lies along `up`. */
const upright = (up) => { const [x, y, z] = unit(up); return { pitch: Math.acos(clamp(y, -1, 1)), yaw: Math.atan2(x, z) }; };
/** Turned to look along `way`, on the level or not. */
const facing = (way) => ({ yaw: Math.atan2(-way[0], -way[2]), pitch: Math.atan2(way[1], Math.hypot(way[0], way[2])) });
/** Where a camera is that is shaken by `hits` ([[second, how hard], ...]). */
const shaken = (eye, t, hits) => { const k = hits.reduce((s, [at, hard]) => s + (t > at ? hard * Math.exp(-(t - at) * 3.2) : 0), 0); return add(eye, [Math.sin(t * 71), Math.sin(t * 83 + 1), Math.sin(t * 64 + 2)], k); };
const FIRE = [0xfff2d0, 0xffc060, 0xff8a30, 0xf25a18, 0xb03410];

/** A pod on its way down to `land`, there at second `hits`: `from` the way it comes from, at `speed`. */
function falling(land, hits, from, speed = 210) {
  const way = unit(from), at = (t) => add(land, way, (hits - t) * speed);
  return {
    land, hits, at, way,
    thing: (t, turn = 0) => ({ model: 'pod', at: at(t), ...upright(way), roll: 0, state: { hot: 1 } }),
    /** The fire it trails: glows close behind it, seconds of smoke left in the sky (`trail`). */
    lights: (t, big = 1, n = 9) => Array.from({ length: n }, (_, i) => ({ at: add(at(t), way, -4 + i * i * 1.15 * big + i * 6 * big), size: (92 - i * 7.6) * big * (0.92 + 0.12 * Math.sin(t * 50 + i * 2)), color: FIRE[Math.min(4, Math.floor(i / 2))] })),
    trail: (until = hits, since = 0, big = 1) => { const out = []; for (let t = since, i = 0; t < until; t += 0.035, i++) { const p = add(at(t), way, 34 * big); if (i % 2) out.push([t, { do: 'soot', at: p, size: 11 * big, life: 2.4 }]); out.push( [t, { do: 'flame', at: add(p, [rnd(i) - 0.5, rnd(i + 9) - 0.5, rnd(i + 5) - 0.5], 9 * big), color: FIRE[2 + (i % 3)], size: 13 * big, life: 0.55, light: 1.5 }]); } return out; },
  };
}
/** What the ground does as a pod lands at `p`: the flash, earth thrown up and out, a wall of dust. */
const impact = (t, p, big = 1) => [[t, { do: 'explosion', at: add(p, [0, 4, 0]), size: 6 * big }], [t + 0.05, { do: 'debris', at: add(p, [0, 5, 0]), size: 16 * big }], [t + 0.1, { do: 'explosion', at: add(p, [6, 7, -4]), size: 4 * big }],
  ...Array.from({ length: 26 }, (_, i) => { const a = i * 0.2417 * 2 * Math.PI, r = 9 + 6 * rnd(i); return [t + 0.02 + 0.012 * i, { do: 'billow', at: add(p, [Math.cos(a) * r, 3 + 3 * rnd(i + 3), Math.sin(a) * r]), way: [Math.cos(a) * 22, 5 + 8 * rnd(i + 7), Math.sin(a) * 22], size: 11 * big, life: 2.6 }]; })];
const shock = (t, at, p, wide = 130) => { const q = (t - at) / 0.75; return q > 0 && q < 1 ? [{ at: add(p, [0, 1.6, 0]), radius: 12 + wide * (1 - (1 - q) ** 2), color: 0xffd9a8, light: 0.8 * (1 - q) ** 2, turn: [Math.PI / 2, 0, 0], thick: 0.012 }] : []; };
/** A shot from `from` at `to`, left at `t0`, `speed` fast: where it is at `t` (nothing before it leaves and after it lands). */
const round = (t, t0, from, to, speed, look) => { const way = unit(less(to, from)), d = (t - t0) * speed; return d >= 0 && d < len(less(to, from)) ? [{ at: add(from, way, d), way, ...look }] : []; };
const lands = (t0, from, to, speed) => t0 + len(less(to, from)) / speed;
const dust = (t, p, big = 1) => [[t, { do: 'billow', at: add(p, [0, 1, 0]), way: [0, 7, 0], size: 4 * big, life: 1.0 }], [t, { do: 'debris', at: add(p, [0, 1, 0]), size: 2.4 * big }], [t, { do: 'flame', at: add(p, [0, 1.5, 0]), color: 0xffc070, size: 6 * big, life: 0.16 }]];
/** A walker on the ground, `far` along the straight line from `a` to `b`, its feet going by how far it has come. */
const walking = (model, a, b, far, stride, more = {}) => { const way = less(b, a), L = len(way), p = mix(a, b, far / L), e = 5, tilt = Math.atan2(G(p[0] + (way[0] / L) * e, p[2] + (way[2] / L) * e) - G(p[0] - (way[0] / L) * e, p[2] - (way[2] / L) * e), 2 * e); return { model, at: on(p[0], p[2], more.up ?? 0), yaw: Math.atan2(-way[0], -way[2]), pitch: tilt + (more.pitch ?? 0), roll: more.roll ?? 0, state: { step: Math.floor((far / stride) * STEPS + 1e6 * STEPS) % STEPS } }; };

// ---------- the wall's guns ----------
const POSTS = [[-154, 122], [-128, -40], [-180, -140]], TOP = 17;
const GUNS = POSTS.map(([x, z], i) => ({ model: i % 2 ? FLAK : GUN, at: on(x, z, TOP), yaw: -Math.PI / 2, scale: 1.25 }));
const muzzle = (i) => on(POSTS[i][0] + 8, POSTS[i][1], TOP + 9), SHELL = { kind: 'turret', owner: 'player' };
/** The wall's fire from second `a` to `b` at what `target(t, n)` says, a shot each `every` seconds from post after post: what flies at `t`, and what bursts. */
function barrage(a, b, every, target, posts = [0, 1, 2]) {
  const shots = []; for (let t = a, n = 0; t < b; t += every, n++) { const from = add(muzzle(posts[n % posts.length]), [0, rnd(n) * 2, (rnd(n + 4) - 0.5) * 5]), to = target(t + 0.35, n); if (to) shots.push([t, from, to]); }
  return { at: (t) => shots.flatMap(([t0, from, to]) => round(t, t0, from, to, 330, SHELL)), events: shots.flatMap(([t0, from, to]) => [[t0, { do: 'muzzle', at: from, color: 0xffd28a, light: 3 }], ...dust(lands(t0, from, to, 330), to, 1.2)]) };
}

// ---------- the scenes ----------
// 1. They fall on all sides.
const FALLS = [[[-60, 30], 3.3, [0.5, 1.5, 0.35]], [[40, -120], 4.7, [0.55, 1.4, -0.2]], [[-330, -330], 2.3, [-0.35, 1.2, -0.5]], [[-250, 330], 2.9, [-0.2, 1.3, 0.75]], [[-560, -160], 3.7, [-0.5, 1.2, -0.3]], [[-600, 250], 4.4, [-0.4, 1.3, 0.5]], [[-60, 230], 5.4, [0.35, 1.4, 0.6]], [[-420, -420], 5.0, [-0.3, 1.3, -0.6]],
  [[-700, 40], 5.9, [-0.5, 1.1, 0.1]], [[-20, -260], 6.2, [0.3, 1.3, -0.45]], [[-260, 300], 6.6, [0.1, 1.3, 0.5]], [[-300, -380], 7.0, [-0.2, 1.3, -0.4]], [[-90, 90], 7.9, [0.4, 1.4, 0.3]], [[-520, 120], 7.6, [-0.4, 1.3, 0.2]], [[-150, -300], 8.2, [0.2, 1.4, -0.4]]].map(([[x, z], hits, from]) => falling(on(x, z), hits, from, 165));
const fall = {
  seconds: 7.6, words: ['Shell pods', 'They fall on every side of the city at once.'],
  events: FALLS.flatMap((p, i) => (p.hits > 7.6 ? p.trail(7.6, Math.max(0, p.hits - 3.6), 1.4) : [...p.trail(Math.min(p.hits, 7.6), Math.max(0, p.hits - 3.6), i < 2 ? 0.9 : 1.5), ...impact(p.hits, p.land, i < 2 ? 0.9 : 1.3)])),
  play(t) {
    const down = FALLS.filter((p) => t >= p.hits && p.land[0] > -200), air = FALLS.filter((p) => t < p.hits && p.hits - t < 3.6);
    return { eye: shaken([150 - 6 * t, 30 + 1.5 * t, 95 - 4 * t], t, [[3.1, 1.6], [4.4, 1.4]]), look: [-190, 104 - 7 * t, -20], fov: 62, near: [[-60, 0], 420], things: [...GUNS, ...air.map((p) => ({ ...p.thing(t), scale: p.land[0] < -200 ? 1.5 : 1 })), ...down.flatMap((p) => [{ model: 'crater', at: p.land, state: { earth: EARTH } }, { model: 'pod', at: p.land, state: {} }])], lights: air.flatMap((p) => p.lights(t, p.land[0] < -200 ? 1.7 : 1.2, 7)), rings: FALLS.slice(0, 2).flatMap((p) => shock(t, p.hits, p.land)) };
  },
};
// 2. One shot apart in the air.
const PREY = falling(on(-260, -60, 0), 9, [0.16, 1, -0.32], 62), BROKEN = 4.3, SHIP = (t) => [190 - 46 * t, 176 + 2.0 * t + 0.6 * Math.sin(t * 1.3), 128 - 30 * t], LEAD = unit([-46, 2, -30]);
const PULSE = { kind: 'pulse', owner: 'player' }, FIRED = Array.from({ length: 34 }, (_, n) => 1.0 + n * 0.09).filter((t) => t < BROKEN - 0.25 && (t % 1.1) < 0.86).map((t, n) => { const from = add(SHIP(t), [n % 2 ? 1.6 : -1.6, -0.4, -2.5]), miss = t < 1.7 ? 26 : 9, hit = t + len(less(PREY.at(t + 0.3), from)) / 620; return [t, from, add(PREY.at(hit), [(rnd(n) - 0.5) * miss, 12 + 14 * rnd(n + 2), (rnd(n + 6) - 0.5) * miss]), hit]; });
const shoot = {
  seconds: 7.2, words: ['Shoot it on the way down', 'A pod that breaks in the air lands nothing.'],
  events: [...PREY.trail(BROKEN, 0, 0.8), ...FIRED.flatMap(([t, , to, hit]) => (t < 1.7 ? [] : [[hit, { do: 'hit', at: to }], [hit, { do: 'flame', at: to, color: 0xffd090, size: 9, life: 0.18 }], [hit + 0.02, { do: 'puff', at: to, size: 5 }]])),
    ...[[0, 0, 12, 0, 13], [0.1, 6, 22, 4, 9], [0.22, -8, 6, -4, 8], [0.4, 3, -6, 6, 6], [0.75, -10, -14, 3, 4]].map(([d, x, y, z, size]) => [BROKEN + d, { do: 'explosion', at: add(PREY.at(BROKEN), [x, y, z]), size }]), [BROKEN, { do: 'debris', at: add(PREY.at(BROKEN), [0, 12, 0]), size: 20 }],
    ...Array.from({ length: 5 }, (_, i) => Array.from({ length: 40 }, (_, j) => { const d = 0.06 + j * 0.06; return [BROKEN + d, { do: 'puff', at: shard(i, d).at, size: 4.5 }]; })).flat()],
  play(t) {
    const me = SHIP(t), prey = PREY.at(t), whole = t < BROKEN, seen = add(PREY.at(Math.min(t, BROKEN)), [0, 8 - 9 * Math.max(0, t - BROKEN) ** 2, 0]), aim = mix(add(me, LEAD, len(less(seen, me))), seen, 0.6), eye = add(add(me, unit(less(aim, me)), -17), [0, 4.6, 0]);
    return {
      eye: shaken(eye, t, [[BROKEN, 0.9]]), look: aim, fov: 60, near: [[me[0], me[2]], 60],
      things: [{ model: 'your ship', at: me, ...facing(LEAD), roll: 0.16 * Math.sin(t * 0.9), state: { burn: 15 } }, ...(whole ? [PREY.thing(t)] : Array.from({ length: 5 }, (_, i) => shard(i, t - BROKEN)))],
      lights: [...(whole ? PREY.lights(t, 1.0, 9) : [{ at: add(PREY.at(BROKEN), [0, 10, 0]), color: 0xffd8a0, size: 460 * Math.exp(-(t - BROKEN) * 6) }]), ...FIRED.filter(([t0]) => t >= t0 && t < t0 + 0.05).map(([, from]) => ({ at: from, color: 0x9ff0ff, size: 7 }))],
      bolts: FIRED.flatMap(([t0, from, to]) => round(t, t0, from, to, 620, PULSE)), rings: whole ? [] : [{ at: add(PREY.at(BROKEN), [0, 10, 0]), radius: 10 + 230 * (t - BROKEN), color: 0xffc890, light: Math.max(0, 1.4 - 1.9 * (t - BROKEN)), thick: 0.02 }],
    };
  },
};
/** Jaw `i` of the broken pod, `d` seconds on: flung out, turning over, falling. */
function shard(i, d) { const a = i * 1.2566 + 0.4; return { model: 'pod piece', at: add(PREY.at(BROKEN), [Math.sin(a) * (8 + 34 * d), 14 + (16 + 9 * rnd(i)) * d - 13 * d * d, -Math.cos(a) * (8 + 34 * d)]), yaw: a + d * (1.5 + rnd(i)), pitch: 1.9 * d * (rnd(i + 3) + 0.6), roll: 1.4 * d * (rnd(i + 5) - 0.3), state: {} }; }
// 3. One lands. 4. It opens.
const LAND = on(-14, 6), LANDS = falling(LAND, 1.25, [0.32, 1.3, 0.3], 230);
const beat = (t) => 0.5 + 0.5 * Math.sin(t * 5.2), seams = (t, k) => [[0, 16], [0, 30], [0, 44]].map(([, y]) => ({ at: add(LAND, [0, y * 0.75, 0]), color: 0xff7a28, size: (26 + 22 * beat(t)) * k }));
const land = {
  seconds: 6.4, words: ['What gets through digs itself in', 'It stands a moment, its seams alight.'],
  events: [...LANDS.trail(1.2, 0, 1), ...impact(1.25, LAND, 1.5), ...Array.from({ length: 24 }, (_, i) => [2.2 + i * 0.16, { do: 'billow', at: add(LAND, [Math.sin(i * 2.4) * 13, 2, Math.cos(i * 2.4) * 13]), way: [0, 6, 0], size: 4, life: 1.6 }])],
  play(t) {
    const up = t >= LANDS.hits;
    return { eye: shaken([66 - 3.2 * t, 9 + 0.6 * t, 50 - 5 * t], t, [[1.25, 3.4]]), look: [-26, 22 + 62 * (1 - ease(t / 1.3)), -4], fov: 58, near: [[-14, 6], 110], things: [...GUNS, ...(up ? [{ model: 'crater', at: LAND, state: { earth: EARTH } }, { model: 'pod', at: LAND, roll: 0.05, state: {} }] : [LANDS.thing(t)])], lights: up ? [{ at: add(LAND, [0, 8, 0]), color: 0xffd8a0, size: 420 * Math.exp(-(t - 1.25) * 5) }, ...seams(t, clamp((t - 2.2) / 1.5))] : LANDS.lights(t, 1.1), rings: shock(t, 1.25, LAND, 170) };
  },
};
const OPENS = 1.0, opened = (t) => { const q = clamp((t - OPENS) / 0.62); return q <= 0 ? 0.03 * clamp(t / OPENS) : q < 1 ? q ** 2.2 : 1 - 0.07 * Math.sin((t - OPENS - 0.62) * 12) * Math.exp(-(t - OPENS - 0.62) * 5); };
/** Runner `i` out of the pod: it waits crouched in it, leaps the rim and is away. */
const PACK = [[-0.1, 1.85], [0.55, 2.05], [-0.7, 2.25], [0.95, 2.7], [-1.15, 2.95], [0.2, 3.1]];
const runner = (i, t) => { const [off, go] = PACK[i], a = [LAND[0] - 3, 0, LAND[2] + off * 6], b = [LAND[0] - 160, 0, LAND[2] + off * 58], far = Math.max(0, (t - go) * 27), hop = clamp((t - go) / 0.95); return walking('hound', a, b, far, 6.8, { up: 5.5 * (1 - hop) + 9 * Math.sin(Math.PI * hop) * (hop < 1 ? 1 : 0), pitch: hop < 1 ? 0.5 * Math.cos(Math.PI * hop) : 0 }); };
const ram = (t, go = 3.0) => { const far = Math.max(0, (t - go) * 8.5), out = clamp(far / 22); return walking('bulwark', [LAND[0] + 1, 0, LAND[2]], [LAND[0] - 160, 0, LAND[2] - 6], far, 6.4, { up: 4.2 * (1 - ease(out)) }); };
const open = {
  seconds: 7.6, words: ['It bursts open', 'Runners first, then a ram behind its shield.'],
  events: [[OPENS, { do: 'explosion', at: add(LAND, [0, 16, 0]), size: 3 }], ...Array.from({ length: 30 }, (_, i) => { const a = i * 2.4; return [OPENS + 0.02 * i, { do: 'billow', at: add(LAND, [Math.sin(a) * 9, 4 + 8 * rnd(i), Math.cos(a) * 9]), way: [Math.sin(a) * 26, 6, Math.cos(a) * 26], size: 6, life: 1.5 }]; }), ...[0, 1, 2, 3, 4].flatMap((i) => { const a = i * 1.2566; return dust(OPENS + 0.64, add(LAND, [Math.sin(a) * 36, 0, -Math.cos(a) * 36]), 2.4); })],
  play(t) {
    const o = opened(t), out = t > OPENS + 0.25;
    return { eye: shaken(mix([-54, 17, 50], [-72, 13, 40], ease(t / 7.6)), t, [[OPENS, 0.9], [OPENS + 0.62, 1.1]]), look: mix([-12, 20, 2], [-30, 8, 4], ease((t - 0.6) / 2.6)), fov: 56, near: [[-30, 6], 100], things: [{ model: 'crater', at: LAND, state: { earth: EARTH } }, { model: 'pod', at: LAND, state: { open: o < 1 ? notch(o, 24) : 1 } }, ...(out ? [...PACK.map((_, i) => runner(i, t)), ram(t)] : [])], lights: [...seams(t, t < OPENS ? 1.5 + t : 0), { at: add(LAND, [0, 11, 0]), color: 0xffb060, size: t < OPENS ? 0.01 : 26 + 240 * Math.exp(-(t - OPENS) * 4) }] };
  },
};
// 5. The run for the wall, under its guns.
const LINE = Array.from({ length: 9 }, (_, i) => ({ z: -34 + i * 9.5 + 3 * rnd(i), back: 16 * rnd(i + 20) + (i % 2) * 10, dies: { 2: 2.6, 6: 4.1 }[i] })), RUN = 22, hound = (i, t) => { const { z, back } = LINE[i]; return [[36 + back, 0, z], [-140, 0, z * 0.5 + 6], t * RUN]; };
const placeOf = (i, t) => { const [a, b, far] = hound(i, t), p = mix(a, b, far / len(less(b, a))); return on(p[0], p[2], 2); }, BULL = [[14, 26], [30, -22]], bull = (i, t) => [[BULL[i][0], 0, BULL[i][1]], [-140, 0, BULL[i][1] * 0.5 + 8], t * 13.5], bullAt = (i, t) => { const [a, b, far] = bull(i, t), p = mix(a, b, far / len(less(b, a))); return on(p[0], p[2], 7); };
const SALVO = barrage(0.3, 6.7, 0.085, (t, n) => { const dying = LINE.findIndex(({ dies }) => dies && Math.abs(dies - t) < 0.05); if (dying >= 0) return placeOf(dying, t); if (n % 4 === 0) return add(bullAt((n / 4) % 2, t), [-9.5, 1 + 3 * rnd(n), 6 * (rnd(n + 1) - 0.5)]); const p = placeOf(n % 9, t); return on(p[0] - 9 + 24 * rnd(n), p[2] + 16 * (rnd(n + 8) - 0.5)); });
const run = {
  seconds: 7.0, words: ['They make for the wall', 'Its guns fire on all they can see.'],
  events: [...SALVO.events, ...LINE.flatMap(({ dies }, i) => (dies ? [[dies, { do: 'explosion', at: placeOf(i, dies), size: 3.2 }], [dies, { do: 'debris', at: placeOf(i, dies), size: 7 }]] : [])), ...Array.from({ length: 60 }, (_, i) => { const t = i * 0.115, p = placeOf(i % 9, t); return [t, { do: 'billow', at: add(p, [4, -1, 0]), way: [3, 2.5, 0], size: 2.2, life: 1 }]; })],
  play(t) {
    const x = 64 - 15.5 * t;
    return { eye: shaken([x, 8.5 + 0.5 * t, 58 - 4.4 * t], t, [[2.6, 0.7], [4.1, 0.9]]), look: [x - 72 - 4 * t, 7, -6], fov: 58, near: [[x - 60, 0], 110], things: [...GUNS, ...LINE.flatMap(({ dies }, i) => { if (dies && t > dies + 1.1) return []; const d = dies ? Math.max(0, t - dies) : 0, [a, b, far] = hound(i, dies ? Math.min(t, dies) : t), w = walking('hound', a, b, far + d * 8, 6.8); return [d ? { ...w, at: add(w.at, [0, 15 * d - 17 * d * d + 0.5, 0]), roll: 5 * d, pitch: 2.4 * d } : w]; }), ...BULL.map((_, i) => walking('bulwark', ...bull(i, t), 6.4))], bolts: SALVO.at(t), lights: SALVO.at(t).map(({ at }) => ({ at, color: 0xffb050, size: 9 })) };
  },
};
// 6. Burrowers go down, and under the wall.
const NEST = on(2, -58), DIVES = [[0.7, -3, -26], [1.25, 14, -20], [1.8, -16, -24]], TO = [[-122, -36], [-126, -10], [-124, -62]], entry = (i) => on(NEST[0] + DIVES[i][2], NEST[2] + DIVES[i][1]);
const mound = (i, t) => { const since = t - DIVES[i][0] - 1.35, a = entry(i), b = on(...TO[i]), L = len(less(b, a)), far = Math.max(0, since) * 21 + 2, q = far / L, wind = 7 * Math.sin(q * 9 + i * 2), p = mix(a, b, q), n = unit([b[2] - a[2], 0, a[0] - b[0]]); return since < 0 || q > 1 ? null : { far, at: on(p[0] + n[0] * wind, p[2] + n[2] * wind), yaw: Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])) + 0.42 * Math.cos(q * 9 + i * 2) }; };
const WILD = barrage(2.4, 7.2, 0.12, (t, n) => { const m = mound(n % 3, t); return m && add(m.at, [6 + 12 * rnd(n), 0.3, 12 * (rnd(n + 3) - 0.5)]); });
const dig = {
  seconds: 7.6, words: ['Another holds burrowers', 'Under the ground the wall\'s guns cannot hurt them.'],
  events: [...WILD.events, ...DIVES.flatMap(([go], i) => [...dust(go + 1.0, entry(i), 3.4), ...dust(go + 1.12, add(entry(i), [2, 0, 3]), 3), [go + 1.0, { do: 'debris', at: entry(i), size: 9 }]]), ...Array.from({ length: 140 }, (_, i) => { const t = 1.9 + i * 0.04, m = mound(i % 3, t); return m && [t, { do: i % 4 ? 'billow' : 'debris', at: add(m.at, [0, 1.4, 0]), way: [0, 4, 0], size: i % 4 ? 2.6 : 2, life: 1.2 }]; }).filter(Boolean)],
  play(t) {
    const q = ease((t - 1.6) / 5.2);
    return { eye: mix([-34, 20, 4], [-74, 13, 0], q), look: mix([-6, 8, -56], [-122, 3, -36], ease((t - 2.4) / 3.4)), fov: 56, near: [mix([0, -50], [-80, -36], q), 110], bolts: WILD.at(t), things: [...GUNS, { model: 'crater', at: NEST, state: { earth: EARTH } }, { model: 'pod', at: NEST, yaw: 0.5, state: { open: 1 } }, ...DIVES.flatMap(([go], i) => {
      const u = (t - go) / 1.15, a = add(NEST, [-2, 4, (i - 1) * 7]), b = entry(i), m = mound(i, t), hop = clamp(u);
      if (m) return [{ model: 'digger', at: m.at, yaw: m.yaw, scale: 1.25, state: { under: 1, earth: EARTH } }];
      return u < 1.12 ? [{ model: 'digger', at: add(mix(a, b, hop), [0, 15 * Math.sin(Math.PI * hop) - 12 * clamp((u - 0.8) / 0.32), 0]), yaw: Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])), pitch: 0.55 - 1.75 * ease(hop), state: { whole: 1 } }] : [];
    })], lights: [{ at: add(NEST, [0, 9, 0]), color: 0xffb060, size: 26 }, ...WILD.at(t).map(({ at }) => ({ at, color: 0xffb050, size: 6 })), ...DIVES.flatMap((_, i) => { const m = mound(i, t); return m ? [{ at: add(m.at, [0, 2.5, 0]), color: 0xff7a28, size: 15 }] : []; })] };
  },
};
// 7. Up inside.
const UP = [[-198, 44, 1.2, 1.95], [-168, 50, 2.6, 1.7]], rise = (i, t) => clamp((t - UP[i][2]) / 0.5), FLY = (t) => mix([-96, 60, -78], [-238, 19, 86], (t - 3.3) / 2.9);
const STRAFE = Array.from({ length: 16 }, (_, n) => 4.0 + n * 0.075).map((t, n) => [t, add(FLY(t), [n % 2 ? 1.5 : -1.5, -0.6, 0]), add(on(UP[0][0], UP[0][1]), [(rnd(n) - 0.5) * 9, 4 + 7 * rnd(n + 1), (rnd(n + 2) - 0.5) * 9])]);
const inside = {
  seconds: 7.2, words: ['They come up inside', 'Now the fight is in the streets.'],
  events: [...UP.flatMap(([x, z, at], i) => { const p = on(x, z); return [...Array.from({ length: 9 }, (_, j) => [at - 1.0 + j * 0.11, { do: j % 3 ? 'billow' : 'debris', at: add(p, [6 * (rnd(j + i) - 0.5), 1, 6 * (rnd(j + 5) - 0.5)]), way: [0, 5, 0], size: 3, life: 1 }]), [at, { do: 'explosion', at: add(p, [0, 3, 0]), size: 2.6 }], [at + 0.03, { do: 'debris', at: add(p, [0, 4, 0]), size: 13 }], ...Array.from({ length: 14 }, (_, j) => { const a = j * 2.4; return [at + 0.02 * j, { do: 'billow', at: add(p, [Math.sin(a) * 5, 2, Math.cos(a) * 5]), way: [Math.sin(a) * 15, 7, Math.cos(a) * 15], size: 5.5, life: 1.8 }]; })]; }),
    ...STRAFE.flatMap(([t, from, to]) => { const at = lands(t, from, to, 620); return [[at, { do: 'hit', at: to }], [at, { do: 'flame', at: to, color: 0xa0e8ff, size: 6, life: 0.14 }]]; }), [5.3, { do: 'explosion', at: add(on(UP[0][0], UP[0][1]), [0, 7, 0]), size: 4 }]],
  play(t) {
    return { eye: shaken(mix([-243, 23, 66], [-236, 17, 58], ease(t / 7)), t, [[1.3, 1.2], [2.7, 1.2], [5.3, 1.0]]), look: mix([-190, 8, 34], [-182, 9, 38], ease((t - 1.6) / 2)), fov: 58, near: [[-190, 25], 80], things: [...GUNS, ...UP.flatMap(([x, z, at, yaw], i) => (t < at - 0.9 ? [] : [{ model: 'digger', at: on(x, z, t < at ? -4 + 3.4 * clamp((t - at + 0.9) / 0.9) : -9 * (1 - rise(i, t)) ** 2), yaw: yaw + (t > at ? 0.22 * Math.sin((t - at) * 1.7) : 0), state: t < at ? { under: 1, earth: EARTH } : { earth: EARTH, swing: t < at + 0.7 ? 0 : Math.floor((t - at - 0.7) * 13) % 16 } }])), ...(t > 3.3 && t < 6.4 ? [{ model: 'your ship', at: FLY(t), ...facing([-142, -41, 164]), roll: 0.25, state: { burn: 15 } }] : [])], bolts: STRAFE.flatMap(([t0, from, to]) => round(t, t0, from, to, 620, PULSE)), lights: UP.map(([x, z, at]) => ({ at: on(x, z, 8), color: 0xff8a40, size: t < at ? 0.01 : 26 + 130 * Math.exp(-(t - at) * 5) })) };
  },
};
export const SCENES = { fall, shoot, land, open, run, dig, inside };
/** When what is heard happens, in each scene's own seconds (sound.mjs). */
export const HEARD = { falls: FALLS.map((p) => [p.hits, len(p.land)]), breaks: BROKEN, shots: FIRED.map(([t]) => t), lands: LANDS.hits, opens: OPENS, runners: PACK.map(([, go]) => go), dies: LINE.flatMap(({ dies }) => dies ?? []), dives: DIVES.map(([go]) => go + 1), ups: UP.map((u) => u[2]), strafe: STRAFE.map(([t]) => t) };
export const ROUND = { place: 'cairn', rows: [{ title: 'Shell pods', height: 700, shots: [{ label: '', ...open.play(4.4) }] }], scenes: Object.values(SCENES) };
