// Cairn taking cover as an attack begins: carts in at the nearest doors, shuttles and haulers down to their plates and under them, freighters and the port's
// ships off over the drop. A few seconds, flown and driven by the ways they keep to at peace (traffic.js), only faster; then nothing of it is there.
import { FILL, LEVEL, LOTS, SPOTS } from '../../gen/baseplan.js';
import { siren } from './craft.js';
import { ease } from './movers.js';
import { cartsOf, craftOf, doorBy, errands, passing } from './traffic.js';
import { BEAT, wayFrom } from './timetable.js';

/** s till the last of it is under cover. */
export const COVER = 15;
const { min, max } = Math, swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const HASTE = { cart: 2.4, home: 2.6, off: 3.4 }, UNDER = 16; // how many times as fast as at peace; how far down a plate takes what stands on it
const GONE = { at: [0, -500, 0], size: 0 };

/** Where the sirens stand: on the wall, by the strip and in the town. */
const SIRENS = [[-60, 218], [95, 216], [205, 184], [292, -50], [110, -232], [-60, -250], [-215, -190], [-300, -60], [-205, 178], [60, 120], [-70, 110], [10, -120]];
export const LAMP = 9; // how high a siren's lamp is over its foot
/** …each on the highest thing there, by `top`: [x, y, z]. */
export const sirensOn = (top) => SIRENS.map(([x, z]) => [x, max(...[-2, 0, 2].flatMap((a) => [-2, 0, 2].map((b) => top(x + a, z + b)))), z]);

/** The place `k` keys along `keys`, between two of them. */
function along(keys, k) {
  const i = min(keys.length - 1, max(0, Math.floor(k))), a = keys[i], b = keys[min(keys.length - 1, i + 1)], f = min(1, max(0, k - i));
  return { at: a.at.map((v, j) => v + (b.at[j] - v) * f), yaw: a.yaw + swing(b.yaw - a.yaw) * f, pitch: a.pitch + (b.pitch - a.pitch) * f, roll: a.roll + (b.roll - a.roll) * f, size: a.size + (b.size - a.size) * f };
}
/** Down its way to a plate by `by` s, and under it. */
const home = (keys, by) => (t) => {
  const p = along(keys, keys.length - 1 - ((by - t) * HASTE.home) / BEAT), under = ease((t - by - 0.4) / 1.6);
  return under >= 1 ? GONE : { ...p, at: [p.at[0], p.at[1] - UNDER * under, p.at[2]] };
};
/** Off by its way from `from` s on, out of sight before all are under cover. */
const off = (keys, from) => (t) => { const k = max(0, t - from), p = along(keys, ((k * HASTE.off) / BEAT) * min(1, 0.4 + k / 6)); return { ...p, size: p.size * min(1, max(0, (COVER - 1 - t) / 1.5)) }; };
/** To its stop by `by` s, round to `door` and in. */
const inside = (keys, by, door) => (t) => {
  if (t < by) return along(keys, keys.length - 1 - ((by - t) * HASTE.cart) / BEAT);
  const from = keys.at(-1), go = min(1, (t - by) / 1.5), yaw = Math.atan2(door[0] - from.at[0], door[2] - from.at[2]);
  return go >= 1 ? GONE : { at: from.at.map((v, j) => v + (door[j] - v) * go ** 1.3), yaw: from.yaw + swing(yaw - from.yaw) * ease(go * 2), size: min(1, (1 - go) * 5) };
};
const MIDDLES = Object.fromEntries([...LOTS.map((l) => [l.id, [l.x, l.z]]), ...SPOTS.map((s) => [s.id, [s.x, s.z]]), ...FILL.map((f, i) => [`fill${i}`, [f.x, f.z]]), ['town', [0, 0]]]);

/** The sirens first, which stay (`m.list` as far as it returns), then all that takes cover over `state`, into the crowd `m` (movers.js); in steps. */
export function* cover(m, state, top) {
  const add = (what, way, size) => { m.shape(what, craftOf(what)); m.add(what, (u) => way(u * COVER), { period: COVER, size }); };
  m.shape('siren lit', siren(true));
  for (const at of sirensOn(top)) m.add('siren lit', () => ({ at }));
  const stay = m.list.length, { over, round } = yield* passing(state, top);
  let homes = 0, away = 0, port = 0;
  for (const f of errands(state, top)) {
    const [a, b] = f.round, kind = f.what.split(' ')[0], [from, to] = kind === 'shuttle' || kind === 'hauler' ? [b, a] : [a, b.leaves ?? b];
    if (kind === 'cutter' || (from.by === 'port' && (kind === 'hauler' || port++ > 5))) continue;
    const [p, q] = [from.at, to.at], mid = [(p[0] + q[0]) / 2 + (q[2] - p[2]) * 0.08, (p[2] + q[2]) / 2 - (q[0] - p[0]) * 0.08];
    const keys = wayFrom(from.leaves ?? from, to, { ...f, high: LEVEL + f.high, via: f.via ? [] : [mid], over: over(max(8, f.room)), ...round });
    add(f.what, to.gone ? off(keys, 0.6 + 0.9 * away++) : home(keys, 5.5 + 0.9 * homes++), f.size);
    yield;
  }
  let n = 0;
  for (const craft of cartsOf(state, top)) {
    if (craft) { const { keys } = craft.rounds[0][0], stop = craft.round[1 % craft.round.length], at = keys.at(-1).at; add(craft.what, inside(keys, 3 + 0.65 * n++, doorBy(at, MIDDLES[stop.by], top)), craft.size); }
    yield;
  }
  return stay;
}
