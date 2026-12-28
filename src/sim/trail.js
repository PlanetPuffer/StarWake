// The Starwake's wake (the story design, Part 5): two bands of light, one from each wingtip, that stay in the sky for six
// seconds. It mends your friends who fly in it and shakes off a missile after you that crosses it. The path is the game's
// own, so what is drawn (render/trail.js) is what works. Only that ship leaves one: with any other there is no trail, and
// nothing here runs. It draws nothing from any stream.
import { Vector3 } from 'three';

/**
 * A point is kept `every` seconds, for `life` seconds, `points` of them; a band leaves its slot `from` wide, is `opens[1]`
 * wide `opens[0]` seconds on and `to` wide where it fades. A friend in it gains `mend` of its hull a second. The slots
 * are at `tip`, out to each side (the model's wingtip pods').
 */
export const TRAIL = Object.freeze({ life: 6, every: 0.05, points: 122, from: 0.4, opens: Object.freeze([0.5, 3]), to: 9, mend: 0.03, tip: Object.freeze([7.4, -0.1, 6]) });

/** Two points further apart than this are no path flown (a blink): no band between them. */
export const JUMP = 40;
/** A wake that `settles` draws its corners in for `points` points after each is laid, `turns` times a point, `by` that share of the way to between its neighbours: the Starwake you fight turns on itself, and what it leaves is a ribbon, not a bent wire. */
export const SETTLES = Object.freeze({ points: 30, turns: 4, by: 0.5 });
/** A friend is told of again (`trailMend`) this long after it last left the wake at the least. */
const AGAIN = 8;

/** How wide a band is `age` seconds after it left its slot. */
export function widthAt(age) {
  const { life, from, opens: [soon, wide], to } = TRAIL;
  return age < soon ? from + ((wide - from) * age) / soon : wide + (to - wide) * Math.min(1, (age - soon) / (life - soon));
}

/**
 * A trail with nothing in it: a ring of the last points, the newest at `last` (`count` ever kept): `at`, six numbers a
 * point (the left band's place, then the right's), `born`, the sim time each was kept, and `cut`, 1 where it does not
 * join the one before it; `size`, how much larger than its own the ship that leaves it is; `settles`: see SETTLES.
 */
export function newTrail(size = 1, settles = false) {
  const { points } = TRAIL;
  return { size, settles, at: new Float64Array(points * 6), born: new Float64Array(points).fill(-Infinity), cut: new Uint8Array(points), last: -1, count: 0, wait: 0, broken: true, low: new Vector3(), high: new Vector3(), told: new Map() };
}

const _tip = new Vector3();

/** The band's slot on side `s` (-1 left, 1 right) of a ship flying as `flight`, `size` times its own size, into `out`. */
export const slotOf = (flight, s, out, size = 1) => out.set(TRAIL.tip[0] * s, TRAIL.tip[1], TRAIL.tip[2]).multiplyScalar(size).applyQuaternion(flight.quaternion).add(flight.position);

/** `trail` `dt` on at sim time `now`, `flight` leaving it, or null while nothing does (the ship aboard a capital, or lost): what is there stays till it fades. */
export function stepTrail(trail, flight, now, dt) {
  if (!flight) { trail.broken = true; trail.wait = 0; return; }
  trail.wait -= dt;
  if (trail.wait > 1e-9) return;
  trail.wait += TRAIL.every;
  const { at, born, cut } = trail, before = trail.last * 6, i = trail.last = (trail.last + 1) % TRAIL.points;
  for (const s of [-1, 1]) slotOf(flight, s, _tip, trail.size).toArray(at, i * 6 + (s < 0 ? 0 : 3));
  cut[i] = trail.broken || before < 0 || Math.hypot(at[i * 6] - at[before], at[i * 6 + 1] - at[before + 1], at[i * 6 + 2] - at[before + 2]) > JUMP ? 1 : 0;
  born[i] = now;
  trail.broken = false;
  trail.count++;
  if (trail.settles) settle(trail);
  bound(trail, now);
}

/** Its last points a turn nearer to a smooth curve: the newest and the oldest of them lie still, and so does each end at a cut. */
function settle({ at, cut, last, count }) {
  const size = TRAIL.points, many = Math.min(count, size, SETTLES.points);
  for (let turn = 0; turn < SETTLES.turns; turn++) {
    for (let back = 1; back < many - 1; back++) {
      const i = (last - back + size) % size, next = (i + 1) % size, before = (i - 1 + size) % size;
      if (cut[i] || cut[next]) continue;
      for (let k = 0; k < 6; k++) at[i * 6 + k] += SETTLES.by * ((at[next * 6 + k] + at[before * 6 + k]) / 2 - at[i * 6 + k]);
    }
  }
}

/** The box round what is left of `trail`, its widest band's half all round. */
function bound({ at, born, low, high }, now) {
  low.setScalar(Infinity);
  high.setScalar(-Infinity);
  for (let i = 0; i < born.length; i++) {
    if (now - born[i] > TRAIL.life) continue;
    for (let k = i * 6; k < i * 6 + 6; k += 3) {
      low.set(Math.min(low.x, at[k]), Math.min(low.y, at[k + 1]), Math.min(low.z, at[k + 2]));
      high.set(Math.max(high.x, at[k]), Math.max(high.y, at[k + 1]), Math.max(high.z, at[k + 2]));
    }
  }
  low.subScalar(TRAIL.to / 2);
  high.addScalar(TRAIL.to / 2);
}

/** Whether a ball at `p`, `r` round, touches either band at sim time `now`. */
export function inTrail({ at, born, cut, low, high }, p, r, now) {
  if (!(p.x + r >= low.x && p.x - r <= high.x && p.y + r >= low.y && p.y - r <= high.y && p.z + r >= low.z && p.z - r <= high.z)) return false;
  const n = born.length;
  for (let i = 0; i < n; i++) {
    const age = now - born[i], back = i === 0 ? n - 1 : i - 1;
    if (cut[i] || age > TRAIL.life || !(born[back] < born[i])) continue; // the ring's seam is the newest beside the oldest
    const reach = r + widthAt(age) / 2;
    for (let k = 0; k < 6; k += 3) {
      const a = back * 6 + k, b = i * 6 + k, ax = at[a], ay = at[a + 1], az = at[a + 2];
      const dx = at[b] - ax, dy = at[b + 1] - ay, dz = at[b + 2] - az, px = p.x - ax, py = p.y - ay, pz = p.z - az;
      const long = dx * dx + dy * dy + dz * dz, t = long > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / long)) : 0;
      if ((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2 < reach * reach) return true;
    }
  }
  return false;
}

/** Friend `ship`, in the wake, mended for `dt`; whether to tell of it: it was hurt, and has not just been told of. */
export function mendIn(trail, ship, now, dt) {
  const d = ship.dmg;
  if (d.dead || d.hull >= d.hullMax) return false;
  d.hull = Math.min(d.hullMax, d.hull + TRAIL.mend * d.hullMax * dt);
  const told = trail.told.get(ship.id) ?? -Infinity;
  trail.told.set(ship.id, now);
  return now - told > AGAIN;
}
