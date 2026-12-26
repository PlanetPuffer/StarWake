// The film of the three, 51 s, two attacks each:  npm run round -- docs/mockups/leviathan-look/leviathan-film.mjs <out> --film
// (--stills first). The sheets take their pictures of the attacks from the same scenes.
import { hash } from '../../../src/gen/shipkit/growparts.js';
import { AMBER, FX, HOT, add, burst, ray, shatter } from './fx.js';
import { RAY, WELLS, wellAt } from './ray.js';
import { ARMS, KRAKEN, SHUT, TIP, WIDE, mixArm } from './kraken.js';
import { BREACHER } from './breacher.js';
import { clamp, ease, lerp, rig } from './shapes.js';
import { SHIP, SKY, heading, sub, unit, view } from './shots.js';

const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** A smooth way through `keys` ([t, [x, y, z]]). */
const way = (keys) => (t) => {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const g = (n) => keys[Math.min(keys.length - 1, Math.max(0, n))], [a, b] = [g(i), g(i + 1)], d = b[0] - a[0], u = (t - a[0]) / d;
  const slope = (n) => { const [p, q] = [g(n - 1), g(n + 1)]; return sub(q[1], p[1]).map((v) => (v / (q[0] - p[0] || 1)) * d); }, m = slope(i), n = slope(i + 1);
  return a[1].map((v, k) => (2 * u ** 3 - 3 * u ** 2 + 1) * v + (u ** 3 - 2 * u ** 2 + u) * m[k] + (-2 * u ** 3 + 3 * u ** 2) * b[1][k] + (u ** 3 - u ** 2) * n[k]);
};
/** Your ship where `path` has it at `t`, banked into its turn, its engines lit. */
function pilot(path, t, fx, burn = 1) {
  const at = path(t), v = sub(path(t + 0.08), path(t - 0.08)), then = sub(path(t + 0.35), path(t + 0.2)), h = heading(v), side = Math.atan2(-then[0], -then[2]) - h.yaw;
  const back = unit(v).map((x) => -x);
  for (const s of [1, -1]) { const e = add(add(at, back, 5), [Math.cos(h.yaw) * 1.6 * s, 0, -Math.sin(h.yaw) * 1.6 * s]); (fx.beam ??= []).push([e, add(e, back, 2 + 5 * burn), 0.2, 0x4f9fff, 0.3]); (fx.glow ??= []).push([e, 1.9, 0x4f9fff, 0.45]); }
  return { name: SHIP, at, ...h, roll: Math.max(-1.2, Math.min(1.2, side * 4)) };
}

// ---------- A ----------
const rayAt = rig(RAY);
const overAt = (t) => ({ at: [0, 78 + 6 * Math.sin(t), -640 + 135 * t], yaw: Math.PI, pitch: 0, roll: 0.05 * Math.sin(t * 1.3), state: { act: ease(t, 0.4, 1.4) * (1 - ease(t, 5.4, 6.4)), heat: 0.12 + 0.5 * ease(t, 0.4, 1.4), flap: 0.5, beat: t * 2.6, burn: 2 } });
const LAID = [];
for (const s of ['R', 'L']) for (const [n, key] of [[0, 'in'], [1, 'mid']]) for (const x of WELLS[n]) for (let i = 0; i < 12; i++) {
  const t = 1.5 + i * 0.34 + 0.02 * x, p = rayAt(key + s, wellAt(n, x), overAt(t));
  LAID.push({ t, p, salt: LAID.length, stop: (hash(LAID.length) - 0.5) * 26 });
}
const lane = (t) => [3 * Math.sin(t * 1.1) + 2, 1.5 * Math.sin(t * 1.7), 40 - 45 * t];
export function carpet(t) {
  const fx = { charge: [], glow: [] }, me = lane(t), it = overAt(t);
  for (const { t: t0, p, salt, stop } of LAID) {
    const age = t - t0, goes = 3.6 + hash(salt) * 0.3;
    if (age < 0) continue;
    const q = [p[0], lerp(p[1], stop, 1 - Math.exp(-age * 1.5)), p[2] + 30 * (1 - Math.exp(-age * 1.2))];
    if (age > goes) burst(fx, q, age - goes, 27, salt, 1.3);
    else { const lit = ease(age, goes - 1, goes); fx.charge.push([q, 4.2, age + salt, age * 0.7, lit]); fx.glow.push([q, 9 + 7 * lit, AMBER, 0.35 + 0.8 * lit]); }
  }
  const up = ease(t, 1.6, 3.4) * (1 - ease(t, 4.2, 5.6));
  return view([{ name: RAY.name, ...it }, pilot(lane, t, fx, 1.2)], add(me, [9, 9, 36]), add(me, [0, 12 + 62 * up, -120 + 50 * up]), 62, fx, { words: ['A. The Ray', t < 4.2 ? 'It comes over you, its wells open' : 'What it laid goes off: run down the lane under its keel'] });
}
const fall = way([[0, [-430, 300, -560]], [1.3, [-270, 372, -540]], [2.3, [-110, 384, -480]], [3.3, [-20, 270, -350]], [4.2, [6, 108, -205]], [4.9, [60, 96, -200]], [6, [225, 112, -290]], [7.4, [330, 140, -430]], [9.2, [300, 230, -680]]]);
const breakOff = way([[0, [0, 0, 0]], [3.4, [0, 2, -46]], [4.3, [-10, 0, -62]], [5.4, [-78, -14, -84]], [7, [-150, -10, -150]], [9.2, [-190, 14, -270]]]);
export function stoop(t) {
  const fx = { charge: [], glow: [] }, me = breakOff(t), at = fall(t), fold = ease(t, 1.5, 2.7) * (1 - ease(t, 3.95, 4.4)), flare = ease(t, 3.95, 4.4) * (1 - ease(t, 4.9, 6));
  const it = { at, ...heading(sub(fall(t + 0.06), fall(t - 0.06))), roll: -0.75 * ease(t, 0.4, 1.4) * (1 - ease(t, 2.0, 2.8)) - 0.85 * ease(t, 4.5, 5.4) * (1 - ease(t, 7.6, 9)), state: { fold, flap: (1 - fold) * (0.4 + 0.6 * ease(t, 5, 6)), beat: t * 3, lift: 1.1 * flare, act: ease(t, 3.8, 4.3), heat: 0.15 + 0.5 * ease(t, 3.4, 4.2) * (1 - ease(t, 6, 7)), burn: 1.6 + 1.6 * fold } };
  it.pitch += 0.75 * flare;
  const c = [0, 66, -196], age = t - 4.35;
  if (age > 0 && age < 0.9) { const k = 1 - age / 0.9; fx.glow.push([c, 60 + 160 * age, HOT, 1.0 * k]); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = [Math.cos(a), Math.sin(a) * 0.35, Math.sin(a) * 0.8]; (fx.beam ??= []).push([add(c, d, 50 + 230 * age), add(c, d, 75 + 300 * age), 1.4 * k, AMBER, 1.1 * k]); } }
  for (let i = 0; i < 30 && age > 0; i++) {
    const a = i * 2.4, r = 60 + 62 * Math.sqrt(i / 30) * 1.5, goes = 1.0 + 0.035 * i, u = 1 - Math.exp(-age * 2.4), q = [c[0] + Math.cos(a) * r * u, c[1] - 60 * u + (hash(i) - 0.5) * 60 * u, c[2] + 40 * u + Math.sin(a) * r * 0.8 * u];
    if (age > goes) burst(fx, q, age - goes, 21, i, 1.2); else { fx.charge.push([q, 4.4, age * 2 + i, i, ease(age, 0.3, goes)]); fx.glow.push([q, 13, AMBER, 0.8]); }
  }
  const eye = add(mix3(breakOff(Math.min(t, 4)), me, 0.55 * ease(t, 4, 6)), [12, 6, 52]);
  return view([{ name: RAY.name, ...it }, pilot(breakOff, t, fx, t > 3.6 ? 2 : 0.8)], eye, mix3(mix3(add(me, [0, 10, -80]), at, 0.62), add(me, [30, 10, -80]), 0.3 * ease(t, 5.2, 7)), 62, fx, { words: ['A. The Ray', t < 3.3 ? 'It climbs, turns over and folds its wings' : 'It falls on you, and opens them over your head'] });
}

// ---------- B ----------
const armAt = rig(KRAKEN), keyed = (keys, t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; return mixArm(keys[i][1], keys[i + 1][1], ease(t, keys[i][0], keys[i + 1][0])); };
const IDLE = mixArm(SHUT, WIDE, 0.62), REACH = [-0.95, -0.5, 0.1, 0], BACK = [-1.95, -0.75, -0.2, 0], THROWN = [-0.12, 0.05, 0.25, 0], GUNS = [-1.5, 0.35, 1.05, 0];
const THROWS = [[0, 0], [5, 2.5]]; // the arm, and when it starts
const flingArms = (t) => ARMS.map(([, kind], i) => {
  const sway = 0.05 * Math.sin(t * 1.4 + i * 1.9), own = THROWS.find(([a]) => a === i), base = kind === 'gun' ? mixArm(IDLE, GUNS, ease(t, 0.2, 2)) : IDLE;
  const p = own ? keyed([[0, IDLE], [own[1] + 0.1, IDLE], [own[1] + 1.2, REACH], [own[1] + 1.5, REACH], [own[1] + 2.6, BACK], [own[1] + 2.8, BACK], [own[1] + 3.15, THROWN], [own[1] + 3.9, THROWN], [own[1] + 5, IDLE]], t) : base;
  return p.map((v, n) => v + (n < 2 ? sway : 0));
});
const flingAt = (t) => ({ at: [0, 22, -352 - 5 * t], yaw: 0.06 * Math.sin(t * 0.7), pitch: 0.05 * Math.sin(t * 0.9), roll: 0.1 * Math.sin(t * 0.5), state: { arms: flingArms(t), grip: 0.5, act: 0.4, heat: 0.3, ripple: 1, beat: t * 4, burn: 0.7 } });
const HELD = [0, 0, 5.4], weave = way([[0, [0, 0, 0]], [3, [6, 2, -10]], [4.1, [44, 8, -24]], [5.4, [40, 6, -40]], [6.6, [-14, 0, -52]], [8, [-40, 12, -70]], [9.2, [-30, 6, -96]]]);
const BROKE = 1.25; // the second is shot this long after it leaves
export function fling(t) {
  const fx = { rock: [], glow: [], beam: [], smoke: [] }, me = weave(t), it = flingAt(t);
  THROWS.forEach(([arm, t0], n) => {
    const grab = t0 + 1.35, off = t0 + 3.12, hand = (at) => armAt(`hand${arm}`, HELD, flingAt(at)), r = n ? 25 : 29;
    if (t < grab) fx.rock.push([hand(grab), r, 0.1 * t + n, 0.2 * t, 0]);
    else if (t < off) fx.rock.push([hand(t), r, 0.1 * grab + n, 0.2 * grab, 0]);
    else {
      const p = hand(off), to = n ? [-6, 4, -50] : [2, 2, -4], v = unit(sub(to, p)).map((x) => x * 180), age = t - off, q = add(p, v, age);
      if (n && age > BROKE) shatter(fx, add(p, v, BROKE), r, v.map((x) => x * 0.5), age - BROKE, 5, 18);
      else { fx.rock.push([q, r, age * 3, age * 2 + n, 0]); for (let i = 1; i < 7; i++) fx.smoke.push([add(q, v, -0.03 * i), r * (0.8 - 0.07 * i), 0x4a4038, 0.24, i]); }
      if (n) for (let i = 0; i < 7; i++) { const f = off + 0.35 + i * 0.12, a = t - f, from = weave(f), hit = add(p, v, Math.min(BROKE, f - off + 0.35)); if (a > 0 && a < 0.35) { const k = a / 0.35, at = mix3(from, hit, k), d = unit(sub(hit, from)); fx.beam.push([at, add(at, d, 14), 0.7, 0x7fd0ff, 1.8]); if (a > 0.28) fx.glow.push([hit, 14, 0x9fdcff, 1]); } }
    }
  });
  for (let i = 0; i < 6; i++) { // its guns, from two sides at once
    const f = 6.5 + i * 0.36, a = t - f, arm = i % 2 ? 1 : 4;
    if (a < 0 || a > 1.6) continue;
    const m = armAt(`hand${arm}`, TIP.gun, flingAt(f)), d = unit(sub(add(weave(f + 0.8), [i * 5 - 12, 6 - i * 4, 0]), m)), q = add(m, d, 330 * a);
    if (a < 0.25) fx.glow.push([m, 40, HOT, 2 * (1 - a / 0.25)]);
    fx.beam.push([q, add(q, d, 20), 1.4, AMBER, 1.5]); fx.glow.push([q, 9, AMBER, 0.7]);
  }
  return view([{ name: KRAKEN.name, ...it }, pilot(weave, t, fx)], add(mix3([0, 0, 0], me, 0.6), [12, 12, 54]), [me[0] * 0.3, 26, -330], 60, fx, { words: ['B. The Kraken', t < 6.7 ? 'It takes hold of what floats by, and throws it: dodge it, or shoot it apart' : 'Its guns reach out either side and fire from both at once'] });
}
const HOLD = [-0.78, 0.92, 0.7, 0], SHUTTING = [-0.42, 0.72, 0.62, 0];
const closeAt = (t) => {
  const x = lerp(-700, -232, ease(t, -0.8, 3.2)) + 4 * Math.sin(t * 2);
  const arms = ARMS.map((_, i) => { const late = i * 0.13, w = mixArm(SHUT, WIDE, ease(t, 0.3 + late, 1.9 + late)); return mixArm(mixArm(w, HOLD, ease(t, 3.0 + late, 4.6 + late)), SHUTTING, ease(t, 5.6 + late * 0.4, 6.15 + late * 0.4)).map((v, n) => v + (n < 2 ? 0.03 * Math.sin(t * 5 + i * 2) : 0)); });
  return { at: [x, 0, -40], yaw: Math.PI / 2, pitch: 0, roll: 0.35 + 0.12 * t, state: { arms, grip: 0.7, act: ease(t, 3.4, 4.6), heat: 0.2 + 0.6 * ease(t, 3.4, 6.1), ripple: 1, beat: t * 5, burn: t < 3 ? 0.5 : 0.3 } };
};
const caught = way([[0, [-60, 0, -36]], [2.6, [-62, 0, -40]], [3.8, [-58, 10, -46]], [4.7, [-66, -8, -34]], [5.3, [-60, 6, -20]], [5.8, [-52, 26, 40]], [6.4, [-34, 50, 130]], [7.4, [20, 70, 220]], [9.2, [120, 110, 330]]]);
export function closing(t) {
  const fx = { glow: [], beam: [], smoke: [] }, me = caught(t), it = closeAt(t), mouth = armAt('hull', [0, 0, 9.4], it), lit = ease(t, 3.6, 6.1) * (1 - ease(t, 7.4, 8));
  fx.glow.push([mouth, 14 + 34 * lit, AMBER, 0.4 + 1.5 * lit], [mouth, 9 + 16 * lit, HOT, 1.6 * lit]);
  for (let i = 0; i < 12; i++) { const u = (t * 1.4 + i / 12) % 1, a = i * 2.4, r = 58 * (1 - u); if (lit > 0.05 && t < 6.2) fx.beam.push([add(mouth, [70 * (1 - u), Math.cos(a) * r, Math.sin(a) * r]), add(mouth, [66 * (1 - u), Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9]), 0.5, AMBER, lit * u * 1.6]); }
  const fire = ease(t, 6.2, 6.4) * (1 - ease(t, 7.3, 7.9));
  if (fire > 0.01) {
    fx.beam.push([mouth, add(mouth, [520, 0, 0]), 13 * fire, AMBER, 0.55 * fire], [mouth, add(mouth, [520, 0, 0]), 22 * fire, 0xff5a1c, 0.22 * fire]);
    for (let i = 0; i < 30; i++) { const u = (t * 1.9 + i / 30) % 1; fx.glow.push([add(add(mouth, [u * 520, 0, 0]), ray(i), 9 + 16 * u), 26 + 34 * u, i % 2 ? AMBER : 0xff6a24, 0.5 * fire * (1 - u * 0.7)]); fx.smoke.push([add(add(mouth, [u * 520, 0, 0]), ray(i + 40), 20 + 26 * u), 22 + 30 * u, 0x2a2320, 0.3 * fire, i]); }
  }
  const inside = t > 3.5 && t < 5.45, words = ['B. The Kraken', t < 3.3 ? 'It comes at you stern first, all six arms open' : t < 6 ? 'They close round you: out between two of them, or shoot one' : 'They shut, and its throat fires'];
  const things = [{ name: KRAKEN.name, ...it }, pilot(caught, t, fx, t > 5 ? 2.4 : 0.6)];
  if (inside) return view(things, add(me, [46, 9, 12]), add(mouth, [0, 4, 0]), 74, fx, { words });
  const u = ease(t, 0, 3.4);
  return view(things, t < 4 ? [lerp(150, 80, u), lerp(90, 74, u), lerp(420, 330, u)] : [70, 96, 390], t < 4 ? [lerp(-230, -110, u), 6, -40] : [-70, 14, -30], 52, fx, { words });
}

// ---------- C ----------
const noseAt = rig(BREACHER), LINE = [[-330, 56, -860], [-20, 4, -10]], RUN = 906;
const gone = (t) => 42 * t + 17 * t * t, on = (d) => mix3(LINE[0], LINE[1], d / RUN);
const ROCKS = [[390, 46, 2, [-22, -50, 0]], [625, 42, 7, [-34, -48, 0]]].map(([d, r, salt, off]) => { let t = 0; while (gone(t) < d - 200 - r * 0.6) t += 0.01; return { p: add(on(d), off), r, salt, t }; });
const aside = way([[0, [0, 0, 20]], [3.6, [4, 2, -14]], [4.6, [46, 16, -34]], [5.6, [112, 36, -60]], [7, [150, 44, -120]], [9.2, [150, 40, -260]]]);
export function ram(t) {
  const fx = { glow: [], rock: [], smoke: [], beam: [] }, me = aside(t), at = on(gone(t)), way_ = unit(sub(LINE[1], LINE[0])), speed = 42 + 34 * t;
  const it = { at, ...heading(way_), roll: 0.12 * Math.sin(t), state: { flap: 1.1, beat: t * (3 + t * 0.35), heat: 0.15 + 0.4 * ease(t, 0, 2), burn: 1.5 + 0.45 * t, act: 0.25 * ease(t, 1, 3), bend: 0.05 } }, tip = noseAt('fore', [0, 1, -20.6], it);
  for (const k of ROCKS) if (t < k.t) fx.rock.push([k.p, k.r, 0.05 * t + k.salt, 0.08 * t, 0]); else shatter(fx, k.p, k.r, way_.map((v) => v * (speed + 60)), t - k.t, k.salt, 34);
  for (let i = 0; i < 26; i++) { const p = [(hash(i, 3) - 0.5) * 720 - 60, (hash(i, 4) - 0.5) * 330, -300 - 620 * hash(i, 5)]; if (Math.abs(p[0] - on(450)[0]) > 70) fx.rock.push([p, 4 + 15 * hash(i, 6) ** 2, i + t * 0.1, i, 0]); }
  fx.glow.push([tip, 40 + 14 * ease(t, 0, 4), 0xff7a2c, 0.5 * ease(t, 0.5, 3)]);
  for (let i = 0; i < 14; i++) { const u = (t * 1.6 + hash(i)) % 1, a = i * 2.4, r = 30 + 26 * u, q = add(add(tip, way_, -90 * u), [Math.cos(a) * r, Math.sin(a) * r, 0]); fx.beam.push([q, add(q, way_, -26), 0.8, AMBER, 0.9 * (1 - u) * ease(t, 0.5, 3)]); }
  return view([{ name: BREACHER.name, ...it }, pilot(aside, t, fx, t > 3.4 ? 2.4 : 0.8)], add(mix3([0, 0, 20], me, 0.75), [lerp(56, 36, ease(t, 3.6, 5)), lerp(40, 22, ease(t, 3.6, 5)), 62]), mix3(add(me, [-40, -10, -200]), add(at, [0, -30, 120]), 0.42 * (1 - ease(t, 4.7, 5.8))), 54, fx, { words: ['C. The Breacher', t < 3.4 ? 'It builds up speed, and goes through what is in its way' : 'What it breaks comes at you with it: get out of its line'] });
}
const UPAT = [0, 0, -330], cruise = way([[0, [0, 0, 60]], [3, [0, 0, -10]], [4.6, [-14, 4, -36]], [6, [-86, 6, -40]], [7.4, [-170, 14, -80]], [9.2, [-230, 26, -190]]]);
const risen = way([[0, [0, -900, -330]], [2.3, [0, -640, -330]], [3.4, [0, -170, -330]], [4.3, [4, 60, -326]], [5.2, [14, 118, -318]], [6.2, [40, 104, -298]], [7.4, [84, 28, -266]], [9.2, [124, -110, -236]]]);
export function breach(t) {
  const fx = { glow: [], rock: [], smoke: [], beam: [] }, me = cruise(t), OUT = 2.72, age = t - OUT, topple = ease(t, 5.0, 8.8);
  const it = { at: risen(t), yaw: -2.2, pitch: Math.PI / 2 - 1.75 * topple, roll: 0.5 * ease(t, 3, 8.8), state: { split: ease(t, 2.6, 3.4) * (1 - ease(t, 4.7, 5.6)), drive: 0.3 * ease(t, 3.0, 3.6) * (1 - ease(t, 4.7, 5.4)), heat: 0.35 + 0.3 * ease(t, 2, 3), act: ease(t, 3.2, 4) * (1 - ease(t, 6, 7)), flap: 1.0, beat: t * 4.4, bend: 0.5 * ease(t, 4.2, 6) - 0.7 * ease(t, 6.4, 8.8), row: Math.sin(t) * 0.5, burn: 3 * (1 - ease(t, 4.4, 5.4)) + 0.6 } };
  const under = ease(t, 0.5, 2.6) * (1 - ease(t, 2.8, 3.6));
  for (let i = 0; i < 5; i++) fx.glow.push([add(UPAT, [Math.sin(i * 2.4) * 26, -130 + 90 * ease(t, 1.2, 2.7) - 12 * i, Math.cos(i * 2.4) * 26]), 50 + 60 * under, i % 2 ? 0xff7a2c : AMBER, 0.34 * under]);
  for (let i = 0; i < 64; i++) { // a bed of rubble across its way, that lifts, and is thrown
    const a = i * 2.4, r = 20 + 150 * Math.sqrt(i / 64), s = 4 + 15 * hash(i, 8) ** 1.6, home = [UPAT[0] + Math.cos(a) * r, -46 + (hash(i, 9) - 0.5) * 34, UPAT[2] + Math.sin(a) * r], near_ = Math.exp(-r / 80), lift = 22 * near_ * ease(t, 1.0, 2.6), shake = under * 1.6 * Math.sin(t * 40 + i * 9) * near_;
    let p = add(home, [shake, lift, shake * 0.7]);
    if (age > 0) { const out = unit([Math.cos(a), 0.7 + 1.3 * hash(i, 11), Math.sin(a)]), v = 40 + 210 * near_; p = add(p, out, v * (1 - Math.exp(-age * 0.75)) / 0.75); }
    fx.rock.push([p, s, i + age * 1.2 * hash(i, 12), i * 2 + t * 0.4, 0.5 * near_ * Math.exp(-Math.max(0, age) * 0.8) * under]);
  }
  if (age > 0) { burst(fx, add(UPAT, [0, -30, 0]), age, 130, 3, 2.0); for (let i = 0; i < 18; i++) { const u = clamp(age / 3.2), a = i * 2.4; if (u < 1) fx.smoke.push([add(UPAT, [Math.cos(a) * (40 + 120 * u), -40 + 60 * u * hash(i), Math.sin(a) * (40 + 120 * u)]), 34 + 50 * u, 0x5a4c42, 0.42 * (1 - u), i]); } }
  const mouth = noseAt('fore', [0, 0.4, -9], it);
  if (it.state.split > 0.1) fx.glow.push([mouth, 46, AMBER, 0.9 * it.state.split]);
  const look = mix3(mix3(add(me, [0, 4, -200]), [0, -20, -330], ease(t, 0.8, 2.2)), [risen(t)[0], 96, -320], ease(t, 2.8, 4));
  return view([{ name: BREACHER.name, ...it }, pilot(cruise, t, fx, t > 4 ? 2.2 : 0.8)], add(mix3([0, 0, me[2]], me, 0.55), [14, 12, 66]), mix3(look, [20, 50, -300], ease(t, 6, 8)), 66, fx, { words: ['C. The Breacher', t < 2.7 ? 'It has gone under you: the rubble shakes, and something lights it from below' : 'It breaches: straight up past your nose, and over'] });
}

/** A scene at `t` as a picture of its own, without its words. */
export const still = (scene, t) => ({ ...scene(t), words: null });
export const MODELS = [RAY, KRAKEN, BREACHER, FX];
export const ROUND = {
  place: 'space', sky: SKY,
  scenes: [['A, the carpet', 7.4, carpet], ['A, the stoop', 8.4, stoop], ['B, thrown', 9, fling], ['B, the closing', 9.4, closing], ['C, the ram', 7.4, ram], ['C, the breach', 9.4, breach]].map(([name, seconds, shot]) => ({ name, seconds, shot: (t) => shot(t) })),
};
