// The vehicles' weapons at work: `work(way, side, kind, t, o)` gives how a vehicle stands `t` seconds in and what its guns
// throw out, as page.js `shot` takes them. Numbers only, the same for the same `t`. What a thing `on` a vehicle is, is
// given on one of its moving parts (`part`, as design.js's models number them) in the place it is drawn at.
export const COILS = { D: 6, E: 8, F: 8 };
export const TONE = { compact: { fire: 0x5fbcff, hot: 0xbfe6ff, core: 0xffffff }, hegemony: { fire: 0xff7a1e, hot: 0xffc070, core: 0xfff0d8 } };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
/** A gun's recoil `u` seconds after its shot: back at once, slowly home. */
export const recoil = (u, home = 0.8) => (u < 0 ? 0 : u < 0.05 ? u / 0.05 : clamp(1 - (u - 0.05) / home) ** 2);

const MUZZLE = {
  'D tank': [[6, [0, 4.9, -11.2]]], 'E tank': [[1, [0, 4.1, -13.4]]], 'F tank': [[14, [2.75, 8.0, -8.6]], [15, [-2.75, 8.0, -8.6]]],
  'D siege': [[9, [0, 5, -7.6]]], 'E siege': [[5, [0, 4, -11]]], 'F siege': [[17, [0, 6.7, -14]]],
  'D flak': [[7, [2.75, 7.18, -6.7]], [7, [-2.75, 7.18, -6.7]]],
  'E flak': [0, 1, 2, 3, 4].flatMap((i) => { const t = i / 4, u = 0.6 + t * 3.4, x = 1.7 + u * Math.cos(0.34) + 0.324 * i, y = 5.25 + u * Math.sin(0.34) + 0.135 * i, z = -0.5 + t * 1.7 - 5.5; return [[2, [x, y, z]], [2, [-x, y, z]]]; }),
  'F flak': [[14, [3.3, 10.03, -6.1]], [19, [-3.3, 7.53, -6.1]], [15, [-3.3, 10.03, -6.1]], [18, [3.3, 7.53, -6.1]]],
};
const TRACKER = { D: [9, [-1.9, 6.9, -1.6]], E: [5, [0, 6.05, -0.4]], F: [18, [0, 9.75, -2.6]] };

/** Smoke blown out along the ground or hanging: `n` puffs round `at`, `age` 0 to 1. */
export const smoke = (at, age, size, { n = 6, tone = 0xb8a890, power = 0.55, seed = 1, rise = 1, spread = 1 } = {}) => (age <= 0 || age >= 1 ? [] : Array.from({ length: n }, (_, i) => {
  const a = hash(seed + i) * 6.283, d = size * (0.2 + 0.8 * hash(seed + i * 3.3)) * (0.35 + age) * spread;
  return { kind: 'puff', at: [at[0] + Math.cos(a) * d, at[1] + size * (0.25 + hash(seed + i * 7) * 0.5) * (0.3 + age * rise), at[2] + Math.sin(a) * d], size: size * (0.6 + 1.3 * age) * (0.7 + 0.6 * hash(seed + i * 5)), tone, power: power * (1 - age) ** 1.3, turn: hash(seed + i) * 6 + age };
}));
/** A shell bursting at `at`, `u` seconds ago. */
export const burst = (at, u, size, side, seed = 3) => (u < 0 || u > 1.6 ? [] : [
  ...(u < 0.35 ? [{ at, size: size * (1.6 + 4 * u), tone: TONE[side].hot, power: 1.2 * (1 - u / 0.35) }, { at, size: size * 4, tone: TONE[side].fire, power: 0.6 * (1 - u / 0.35) }] : []),
  ...smoke(at, u / 1.6, size * 1.5, { n: 7, tone: 0x5b5450, power: 0.7, seed }),
  ...(u < 0.8 ? Array.from({ length: 9 }, (_, i) => { const a = hash(seed + i * 2) * 6.28, v = size * (2 + 3 * hash(seed + i)), p = (w) => [at[0] + Math.cos(a) * v * w, at[1] + (size * 3.4 * hash(seed + i * 9) + size) * w - 9 * w * w, at[2] + Math.sin(a) * v * w]; return { kind: 'beam', at: p(u), to: p(Math.max(0, u - 0.09)), size: 0.028 * size, tone: TONE[side].hot, power: 1.1 * (1 - u / 0.8) }; }) : []),
]);

/** What leaves muzzle [part, at] `u` seconds after the shot: the flash, its light, a shock of smoke; `far` a point well ahead of it, on the same part. */
export function flash(m, u, size, side, seed = 1) {
  const [part, at] = m, T = TONE[side], out = (d, dx = 0, dy = 0) => [at[0] + dx, at[1] + dy, at[2] - d], f = [];
  if (u >= 0 && u < 0.16) {
    const k = 1 - u / 0.16;
    f.push({ part, at: out(size * 0.5), size: size * 3.4, tone: T.fire, power: 0.6 * k }, { part, at: out(size * 0.4), size: size * 1.5, tone: T.core, power: 1.3 * k }, { kind: 'beam', part, at: out(0), to: out(size * 2.8), size: size * 0.3 * k, tone: T.hot, power: 1.5 });
    for (const [dx, dy] of [[1.5, 0.3], [-1.5, 0.3], [0, 1.5]]) f.push({ kind: 'beam', part, at: out(-0.2), to: out(0.5 * size, dx * size, dy * size), size: size * 0.12 * k, tone: T.fire, power: 1.4 });
  }
  if (u >= 0 && u < 1.1 && size > 0.8) for (let i = 0; i < 6; i++) { const a = u / 1.1, s = hash(seed + i); f.push({ kind: 'puff', part, at: out(size * (0.6 + 3.2 * a * s), (hash(seed + i * 3) - 0.5) * size * 2.6 * (0.3 + a), (hash(seed + i * 5) - 0.3) * size * 1.8 * (0.3 + a)), size: size * (1.1 + 2.4 * a), tone: 0xcfc6ba, power: 0.5 * (1 - a) ** 1.4, turn: s * 6 + a }); }
  return f;
}
/** A shot on its way: a bright bolt from muzzle `m`, `u` seconds out at `v` a second, gone at `most`. */
export const bolt = ([part, at], u, side, { v = 160, long = 9, size = 0.3, most = 190, power = 3 } = {}) => {
  const d = u * v; if (u <= 0 || d > most) return [];
  const p = (q) => [at[0], at[1], at[2] - q];
  return [{ kind: 'beam', part, at: p(Math.max(0.5, d - long)), to: p(d), size, tone: TONE[side].hot, power: power * 0.5 }, { part, at: p(d), size: size * 6, tone: TONE[side].fire, power: 0.6 }];
};

/** A light gun firing up at ships in bursts. */
const tracking = (way, side, t) => {
  const b = t % 1.7; if (b > 0.9) return { fx: [], kick: 0 };
  const m = TRACKER[way], u = b % 0.11, f = flash(m, u, 0.42, side), x = 0.75;
  return { kick: clamp(1 - u / 0.1), fx: [-x, x].flatMap((dx, i) => { const q = [m[0], [m[1][0] + dx, m[1][1], m[1][2]]]; return [...(i === (Math.floor(b / 0.11) % 2) ? flash(q, u, 0.42, side) : []), ...[0, 1, 2, 3].flatMap((n) => bolt(q, u + n * 0.22 + i * 0.11, side, { size: 0.09, long: 5, most: 120, v: 150 }))]; }).concat(f.slice(0, 0)) };
};

/** `o`: { aim: the turret's yaw, up: its pitch, first: when its first shot goes, every, light: its light gun's [yaw, pitch], drive: how far it has gone, going: 0 to 1 }. */
export function work(way, side, kind, t, o = {}) {
  const key = `${way} ${kind}`, M = MUZZLE[key], { aim = 0, up = 0.06, first = 1.2, going = 0, drive = 0 } = o, fx = [], pose = { yaw: aim, pitch: up, time: t, act: 1, spin: -drive / 1.45 };
  if (way === 'F') Object.assign(pose, { stride: going, walk: drive / (3.8 / 0.62) });
  if (kind === 'tank') {
    const every = o.every ?? 2.5, u = ((t - first) % every + every) % every, shot = t >= first ? u : -(first - t), tr = o.light === null ? { fx: [], kick: 0 } : tracking(way, side, t + 0.4);
    const wait = shot < 0 ? clamp(1 + shot / 1.1) : clamp((u - (every - 1.1)) / 1.1);
    pose.kick = recoil(shot); pose.charge = clamp(0.12 + wait * 0.88 + (shot >= 0 && u < 0.2 ? 1 - u * 5 : 0)); pose.hot = shot < 0 ? 0 : 0.7 * clamp(1 - u / 1.6);
    pose.turrets = [0, { yaw: (o.light ?? [0])[0] + 0.25 * Math.sin(t * 0.8), pitch: (o.light ?? [0, 0.5])[1] ?? 0.5, kick: tr.kick }];
    fx.push(...tr.fx);
    if (way === 'E') { // the charge between its rails, then one lance of light
      const [part, at] = M[0], p = (z) => [0, 4.45, z], T = TONE[side];
      if (wait > 0) fx.push({ part, at: p(-12.4), size: 3.4 * wait, tone: T.fire, power: 0.7 * wait }, { part, at: p(-12.4), size: 1.1 * wait, tone: T.core, power: 1.1 * wait });
      if (shot >= 0 && u < 0.42) { const k = 1 - u / 0.42; fx.push({ kind: 'beam', part, at: p(-11), to: p(-190), size: 0.3 * k, tone: T.core, power: 1.4 }, { kind: 'beam', part, at: p(-11), to: p(-190), size: 0.8 * k, tone: T.fire, power: 0.45 }); }
      if (shot >= 0) fx.push(...flash(M[0], u, 1.25, side, Math.floor(t / every)));
    } else if (shot >= 0) {
      fx.push(...flash(M[0], u, way === 'D' ? 1.9 : 1.35, side, Math.floor(t)), ...bolt(M[0], u, side, { size: way === 'D' ? 0.5 : 0.34 }));
      if (M[1]) { pose.kick2 = recoil(u - 0.4); fx.push(...flash(M[1], u - 0.4, 1.35, side, 4 + Math.floor(t)), ...bolt(M[1], u - 0.4, side, { size: 0.34 })); }
    }
  }
  if (kind === 'siege') { // sets itself for 1.8 s, its coils light one after another for 2, and it fires
    const set = clamp((t - (o.from ?? 0)) / 1.8), c = t - (o.from ?? 0) - 2.0, lit = clamp(c / 2), u = c - 2.1, T = TONE[side], [part, at] = M[0];
    pose.act = set; pose.low = way === 'F' ? 1.4 * ease(set, 0, 0.4) : 0; pose.kick = recoil(u, 1.4); pose.hot = u > 0 ? 1.0 * clamp(1 - u / 3) : 0;
    pose.coils = u < 0 ? Math.floor(lit * (COILS[way] + 0.01)) : Math.max(0, Math.round(COILS[way] * (1 - u / 0.5))); pose.charge = u < 0 ? 0.25 + 0.75 * lit : clamp(1 - u * 1.4) + 0.05;
    if (c > 0 && u < 0) fx.push({ part, at, size: 1 + 6.5 * lit * lit, tone: T.fire, power: 0.8 * lit }, { part, at, size: 0.6 + 2 * lit, tone: T.core, power: 1.3 * lit });
    fx.push(...flash(M[0], u, 3.0, side, 8), ...bolt(M[0], u, side, { size: 0.8, long: 14, v: 95, most: 260, power: 4 }));
    if (o.at && u > 0) fx.push(...smoke(o.at, u / 2.6, 9, { n: 14, seed: 12, power: 0.3, rise: 0.1 }).map((f) => ({ ...f, world: true })));
  }
  if (kind === 'flak') {
    const rate = way === 'D' ? 14 : way === 'E' ? 16 : 12, hold = o.hold ?? 2.7, b = t % (hold + 0.9), on = b < hold, n = Math.floor(b * rate), u = b - n / rate;
    pose.spin = (way === 'D' ? 1 : 0) * (t * 13); pose.feed = on ? b * rate * 0.35 : 0; pose.hot = 0.55 * clamp(on ? b / 2 : 1 - (b - hold)); pose.pitch = o.up ?? 0.7; pose.charge = 0.3;
    const side2 = M.length / (way === 'E' ? 5 : 2); pose.jab = Array.from({ length: way === 'E' ? 5 : 2 }, (_, i) => (on && Math.floor((n % M.length) / side2) === i ? clamp(1 - u * rate * 0.7) : 0));
    if (way === 'D') pose.spin %= 6.283185;
    for (let q = Math.max(0, n - 16); q <= Math.min(n, Math.floor(hold * rate)); q++) { const age = b - q / rate, m = M[q % M.length]; if (q === n && on) fx.push(...flash(m, age, 0.95, side, q)); fx.push(...bolt(m, age, side, { size: 0.15, long: 6, v: 130, most: o.reach ?? 150 })); }
  }
  return { pose, fx };
}
/** Flak bursting round `at` (in the world), as it does `t` seconds in. */
export const skyFlak = (at, t, side, { n = 9, wide = 22, seed = 1 } = {}) => Array.from({ length: n }, (_, i) => { const u = (t * 1.1 + i / n * 1.4) % 1.4, r = Math.floor((t * 1.1 + i / n * 1.4) / 1.4) * 17 + i + seed, p = [at[0] + (hash(r) - 0.5) * wide * 2, at[1] + (hash(r * 3.1) - 0.5) * wide, at[2] + (hash(r * 5.3) - 0.5) * wide * 2]; return [...(u < 0.18 ? [{ at: p, size: 7 * (1 - u / 0.2), tone: TONE[side].hot, power: 1.2 }] : []), { kind: 'puff', at: p, size: 3 + 5 * u, tone: 0x4a4644, power: 0.75 * (1 - u / 1.4), turn: r }]; }).flat();
