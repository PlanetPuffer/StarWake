// Cairn taking cover as an attack begins: carts in at the nearest doors, shuttles and haulers down to their plates and under them, freighters and the port's
// ships off over the drop. A few seconds, flown and driven by the ways they keep to at peace (traffic.js), only faster; then nothing of it is there.
import { FILL, LEVEL, LOTS, SPOTS } from '../../gen/baseplan.js';
import { siren } from './craft.js';
import { KEYS, ease } from './movers.js';
import { TAU } from './soup.js';
import { cartsOf, craftOf, doorBy, errands, level, passing } from './traffic.js';
import { BEAT, wayFrom } from './timetable.js';

/** s till the last of it is under cover. */
export const COVER = 15;
const { min, max } = Math, swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const HASTE = { cart: 2.4, home: 2.6, off: 3.4 }, UNDER = 16; // how many times as fast as at peace; how far down a plate takes what stands on it

/** Where the sirens stand: on the wall, by the strip and in the town. */
const SIRENS = [[-60, 218], [95, 216], [205, 184], [292, -50], [110, -232], [-60, -250], [-215, -190], [-300, -60], [-205, 178], [240, -150], [60, 120], [-70, 110], [0, -128]];
export const LAMP = 9; // how high a siren's lamp is over its foot
/** …each on what stands there, by `top`, where that is level: [x, y, z]. */
export const sirensOn = (top) => SIRENS.map(([x, z]) => {
  for (let d = 0; d <= 16; d += 2) for (let k = 0; k < (d ? 12 : 1); k++) { const p = [x + Math.cos((k / 12) * TAU) * d, z + Math.sin((k / 12) * TAU) * d], y = level(top, p, 4.4, 0.5); if (y !== null) return [p[0], y, p[1]]; }
  return null;
}).filter(Boolean);

/** The place `k` keys along `keys`, between two of them. */
function along(keys, k) {
  const i = min(keys.length - 1, max(0, Math.floor(k))), a = keys[i], b = keys[min(keys.length - 1, i + 1)], f = min(1, max(0, k - i));
  return { at: a.at.map((v, j) => v + (b.at[j] - v) * f), yaw: a.yaw + swing(b.yaw - a.yaw) * f, pitch: a.pitch + (b.pitch - a.pitch) * f, roll: a.roll + (b.roll - a.roll) * f, size: a.size + (b.size - a.size) * f };
}
/** Down its way to a plate by `by` s, and under it. */
const home = (keys, by) => (t) => {
  const p = along(keys, keys.length - 1 - ((by - t) * HASTE.home) / BEAT), under = ease((t - by - 0.4) / 1.6);
  return { ...p, at: [p.at[0], p.at[1] - UNDER * under, p.at[2]], size: under < 1 ? p.size : 0 };
};
/** Off by its way from `from` s on, out of sight before all are under cover. */
const off = (keys, from) => (t) => { const k = max(0, t - from), p = along(keys, ((k * HASTE.off) / BEAT) * min(1, 0.4 + k / 6)); return { ...p, size: p.size * min(1, max(0, (COVER - 1 - t) / 1.5)) }; };
/** To its stop by `by` s, round to `door` and in. */
const inside = (keys, by, door) => (t) => {
  if (t < by) return along(keys, keys.length - 1 - ((by - t) * HASTE.cart) / BEAT);
  const from = keys.at(-1), go = min(1, (t - by) / 1.5), yaw = Math.atan2(door[0] - from.at[0], door[2] - from.at[2]);
  return { at: from.at.map((v, j) => v + (door[j] - v) * go ** 1.3), yaw: from.yaw + swing(yaw - from.yaw) * ease(go * 2), size: min(1, (1 - go) * 5) };
};
const IN = COVER * (1 - 5 / KEYS); // s: all is under cover, or it does not set out
const MIDDLES = Object.fromEntries([...LOTS.map((l) => [l.id, [l.x, l.z]]), ...SPOTS.map((s) => [s.id, [s.x, s.z]]), ...FILL.map((f, i) => [`fill${i}`, [f.x, f.z]]), ['town', [0, 0]]]);

/** The sirens first, which stay (`m.list` as far as it returns), then all that takes cover over `state`, into the crowd `m` (movers.js); in steps. */
export function* cover(m, state, top) {
  const out = [], TIMES = Array.from({ length: COVER * 4 }, (_, i) => i / 4);
  // (unseen, it is back where it began before its round ends: the picture runs from its last key into its first)
  /** One more takes cover by `way(late)`, a little later if it would come within `room` of another, or not at all: it was home already. */
  function lead(what, way, size, room) {
    for (let late = 0; late < 3; late += 0.6) {
      const [now, begins] = [way(late), way(late)(0)], goes = (t) => (t > IN ? { ...begins, size: 0 } : now(t)), keys = TIMES.map(goes);
      if (now(IN).size !== 0 || out.some((o) => o.some((p, i) => p.size && keys[i].size && Math.hypot(...p.at.map((v, k) => v - keys[i].at[k])) < room))) continue;
      out.push(keys);
      m.shape(what, craftOf(what));
      m.add(what, (u) => goes(u * COVER), { period: COVER, size });
      return true;
    }
    return false;
  }
  m.shape('siren', siren);
  for (const at of sirensOn(top)) m.add('siren', () => ({ at }));
  const stay = m.list.length, { over, round } = yield* passing(state, top);
  let homes = 0, away = 0, port = 0;
  for (const f of errands(state, top)) {
    const [a, b] = f.round, kind = f.what.split(' ')[0], [from, to] = kind === 'shuttle' || kind === 'hauler' ? [b, a] : [a, b.leaves ?? b];
    if (kind === 'cutter' || kind === 'plane' || (from.by === 'port' && (kind === 'hauler' || port++ > 5))) continue;
    const [p, q] = [from.at, to.at], mid = [(p[0] + q[0]) / 2 + (q[2] - p[2]) * 0.08, (p[2] + q[2]) / 2 - (q[0] - p[0]) * 0.08];
    const keys = wayFrom(from, to, { ...f, high: LEVEL + f.high, via: f.via ? [] : [mid], over: over(max(8, f.room)), ...round });
    if (to.gone) lead(f.what, (late) => off(keys, 0.4 + 0.45 * away + late), f.size, 13) && away++;
    else lead(f.what, (late) => home(keys, 5.5 + 0.9 * homes + late), f.size, 13) && homes++;
    yield;
  }
  let n = 0;
  for (const craft of cartsOf(state, top)) {
    if (craft) { const { keys } = craft.rounds[0][0], stop = craft.round[1 % craft.round.length], at = keys.at(-1).at; const door = doorBy(at, MIDDLES[stop.by], top); lead(craft.what, (late) => inside(keys, 3 + 0.65 * n + late, door), craft.size, 6.5) && n++; }
    yield;
  }
  return stay;
}
