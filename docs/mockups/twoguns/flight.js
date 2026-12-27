// How a pair flies beside your ship, fires and sets off its blast, drawn moment by moment for the sheet and the film of design.js.
// Places are in the world's units, your ship's middle the origin, forward -z.
import { Euler, Quaternion, Vector3 } from 'three';
import { clamp, ease, mix } from './parts.js';

const SIDES = ['compact', 'hegemony'], LIGHT = [0x4f9dff, 0xff8a2a], SHOT = [{ kind: 'turret', owner: 'wing' }, { kind: 'driver', owner: 'player' }];
// Half a ship's width, how far back of its middle its wing's end lies and how high a gun flies there, seen past the wing from your seat.
const WING = { wayfarer: [2.41, 0.7, -0.1], gunship: [2.7, 0.7, -0.1], starwake: [7.75, 3.4, 0.8] }, APART = 0.75; // and the clear air between them
const REACH = 10; // how far out the blast hurts
const SPEED = 130, LAG = 0.14, SWING = 0.3; // a shot's speed; how late a gun keeps its place, and how late it turns

export const turned = (p, { yaw = 0, pitch = 0, roll = 0 }) => new Vector3(...p).applyQuaternion(new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'))).toArray();
const add = (a, b) => a.map((v, i) => v + b[i]), less = (a, b) => a.map((v, i) => v - b[i]);
const pulse = (u, up, hold, down) => (u < 0 ? 0 : u < up ? ease(u / up) : u < up + hold ? 1 : 1 - ease((u - up - hold) / down));

/** The dials of a gun that has fired at `shots` (seconds): its barrel thrown back, then the heat let out, then its drum round to the next shell. */
export function firing(shots, t) {
  let kick = 0, charge = 0, spin = 0;
  for (const at of shots) {
    const u = t - at;
    if (u < 0) continue;
    kick = Math.max(kick, u < 0.03 ? u / 0.03 : Math.exp(-(u - 0.03) / 0.13));
    charge = Math.max(charge, pulse(u - 0.1, 0.16, 0.22, 0.3));
    spin += (Math.PI / 3) * ease((u - 0.28) / 0.36);
  }
  return { kick, charge, spin };
}

/**
 * Pair `pair` ({ id, wide, mouth }) at the sides of `ship` at `t`. `fly(t)`: your ship's `{ yaw, pitch, roll }`; `target(t)`: what it turns on, or null;
 * `shots`: when each gun fires; `act(t)`: how far out they are; `joined(t)`: how far they have come together behind you.
 */
export function flown(pair, ship, t, { fly = () => ({}), target = () => null, shots = [[], []], act = () => 1, joined = () => 0, burn = 9, boost = 0 } = {}) {
  const now = fly(t), was = fly(t - LAG), late = fly(t - SWING), rate = clamp(((now.yaw ?? 0) - (was.yaw ?? 0)) / LAG / 1.4 + 0.5) * 2 - 1;
  const things = [{ model: ship, at: [0, 0, 0], ...now, state: { act: 1, burn, boost, yaw: -rate, roll: -rate } }], mouths = [];
  SIDES.forEach((side, i) => {
    const s = i ? 1 : -1, j = ease(joined(t)), aim = target(t - SWING) ?? target(t), [half, back, up] = WING[ship], out = half + APART * (half > 5 ? 0.5 : 1) + pair.wide;
    const at = turned([mix(s * out, 0, j), mix(up, 1.9, Math.sin((Math.PI / 2) * j)), mix(back, 2.4, j)], { yaw: was.yaw, pitch: was.pitch, roll: was.roll });
    let turn = { yaw: late.yaw ?? 0, pitch: late.pitch ?? 0, roll: (late.roll ?? 0) * 1.15 };
    if (aim) { const d = less(aim, at); turn = { ...turn, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.asin(d[1] / Math.hypot(...d)) }; }
    const shot = firing(shots[i], t);
    things.push({ model: `${pair.id} ${side}`, at, ...turn, state: { act: act(t), burn, boost, yaw: -rate, roll: -rate, ...shot } });
    mouths.push(add(at, turned([s * pair.mouth[0], pair.mouth[1], pair.mouth[2]], turn)));
  });
  return { things, mouths };
}

/** The shots `shots` at `target` seen at `t`: `bolts` on their way, and `events`, the bursts as each leaves and lands; `hits` when each lands. */
export function volley(pair, ship, how) {
  const { target, shots } = how, events = [], flights = [];
  shots.forEach((times, i) => times.forEach((from) => {
    const mouth = flown(pair, ship, from, how).mouths[i], long = Math.hypot(...less(target(from), mouth)) / SPEED, to = target(from + long), way = less(to, mouth).map((v) => v / long);
    flights.push({ i, from, to: from + long, mouth, way });
    events.push([from, { do: 'muzzle', at: mouth, color: LIGHT[i], light: 2.4 }], [from, { do: 'flame', at: mouth, color: LIGHT[i], light: 1.6, size: 1.7, life: 0.12 }], [from + 0.3, { do: 'puff', at: mouth, size: 0.35 }], [from + long, { do: 'spray', at: to, color: LIGHT[i], light: 2.2 }], [from + long, { do: 'hit', at: to }]);
  }));
  const bolts = (t) => flights.filter((f) => t >= f.from && t < f.to).map((f) => ({ ...SHOT[f.i], at: f.mouth.map((v, c) => v + f.way[c] * (t - f.from)), way: f.way }));
  /** What the shots light as they go: the mouths, and the mark each leaves on what it hit, a ring of its colour drawn in till `until`. */
  const marks = (t, until) => flights.filter((f) => t >= f.to && t < until && !flights.some((g) => g.i === f.i && g.to > f.to && t >= g.to)).map((f) => ({ at: target(t), radius: mix(4.4, 2.7, ease((t - f.to) / 0.25)) + 0.35 * f.i, color: LIGHT[f.i], light: 1.3, from: f.i ? -Math.PI / 2 + 0.25 : Math.PI / 2 + 0.25, sweep: Math.PI - 0.5, thick: 0.035 }));
  return { events, bolts, marks, hits: flights.map((f) => f.to) };
}

/**
 * The blast at `c`, begun at `at`: each gun's half of a ring thrown out from its own side, the two winding round into one another as they go, a second pair turning
 * the other way inside them, sparks of both and a white heart. `rings(t)` and `lights(t)` while it lasts; `events` its bursts.
 */
export function blast(c, at, { reach = REACH } = {}) {
  const LONG = 0.62, events = [[at, { do: 'flame', at: c, color: 0xffffff, light: 1.2, size: reach * 0.6, life: 0.12 }]];
  LIGHT.forEach((color, i) => {
    const s = i ? 1 : -1;
    for (let n = 0; n < 5; n++) {
      const a = (n - 2) * 0.52, p = [c[0] + s * Math.cos(a) * reach * 0.12, c[1] + Math.sin(a) * reach * 0.12, c[2]];
      events.push([at + 0.02, { do: 'spray', at: p, color, light: 2.6 }], [at + 0.07, { do: 'spark', at: [c[0] + s * Math.cos(a) * reach * 0.42, c[1] + Math.sin(a) * reach * 0.42, c[2]], color, light: 2.4 }]);
    }
  });
  const rings = (t) => {
    const u = (t - at) / LONG;
    if (u < 0 || u >= 1) return [];
    const r = reach * (1 - (1 - u) ** 2.6), fade = (1 - u) ** 0.8;
    return LIGHT.flatMap((color, i) => {
      const half = i ? -Math.PI / 2 : Math.PI / 2;
      return [
        { at: c, radius: r, color, light: 2.3 * fade, from: half + 1.1 * u, sweep: Math.PI * (1 + 0.16 * u), thick: 0.022 },
        { at: c, radius: r * 0.9, color, light: 0.8 * fade, from: half + 1.5 * u, sweep: Math.PI * 0.8, thick: 0.05 },
        { at: c, radius: r * 0.62, color, light: 1.5 * fade, from: half - 1.7 * u, sweep: Math.PI * 0.72, thick: 0.03 },
        { at: c, radius: r * 0.8, color, light: 0.9 * fade, from: half + 0.4, sweep: Math.PI, thick: 0.02, turn: [1.25, 0.25 * (i ? 1 : -1), 0] },
      ];
    });
  };
  const lights = (t) => {
    const u = (t - at) / 0.5;
    if (u < 0 || u >= 1) return [];
    const a = 1.1 * u * 0.62, k = (1 - u) ** 1.5, dim = (hex) => [16, 8, 0].reduce((sum, b) => sum + (Math.round(((hex >> b) & 255) * 0.62 * k) << b), 0);
    return [...LIGHT.map((color, i) => { const s = i ? 1 : -1, d = reach * (0.18 + 0.3 * u); return { at: [c[0] + s * Math.cos(a) * d, c[1] + s * Math.sin(a) * d, c[2]], size: reach * (0.9 + 0.8 * u), color: dim(color) }; }), { at: c, size: reach * 0.42 * k, color: 0xffffff }];
  };
  return { events, rings, lights };
}
