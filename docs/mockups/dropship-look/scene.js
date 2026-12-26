// A dropship with its load aboard, or driven out `drive` far, as page.js `shot` takes them; and its guns' shots.
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { TONE } from './cargo/works.js';
import { LOAD, SHIPS } from './design.js';
import { dials } from './parts.js';

export const CARRIES = { hegemony: ['D hegemony tank', 'D hegemony flak', 'D hegemony siege'], compact: ['E compact tank', 'E compact flak', 'E compact siege'] };
const ease = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** The way out: how high it is at `z` of the ship. */
const RAMP = { 'jaw hegemony': [-21, -39, 4.2], 'jaw compact': [-19, -36.6, 4.2], 'raft hegemony': [-12.8, -19, 1.5], 'raft compact': [-15.6, -17.6, 1.5] };
function out(way, side, [x, y, z], d, i) {
  const r = RAMP[`${way} ${side}`], high = (q) => (r ? (q > r[0] ? r[2] : q < r[1] ? 0 : (r[2] * (q - r[1])) / (r[0] - r[1])) : y), q = z - d, past = Math.max(0, -44 - q), veer = way === 'raft' ? 0 : [0.45, -0.5, 0.1][i], turn = veer * ease(past / 14);
  return { at: [x + turn * past, (high(q - 4) + high(q + 4)) / 2, q], pitch: Math.atan2(high(q - 4) - high(q + 4), 8), yaw: -turn };
}
/** Every dial is given, for a mirrored part keeps the last it was told. `ship` ({ at, high, yaw, tilt, pose }) and what rides in it: its navy's three vehicles, or with `load` 'stalker' one of those; `drive` how far each has gone. */
export function aboard(way, side, { load = 'three', id = 'ship', drive = [0, 0, 0], ...ship }) {
  const { spots, one, up } = LOAD[way], high = up(ship.pose);
  const ride = (name, spot, i, pose, low = 0) => { const p = out(way, side, spot, drive[i], i); return { id: `${id} ${name}`, name, ride: { on: id, ...p, at: [p.at[0], p.at[1] + high - low, p.at[2]] }, pose: { act: 0, burn: 0, spin: -drive[i] / 1.45, charge: 0.4, ...pose } }; };
  const tuck = 1 - ease(drive[1] / 5);
  const list = load === 'three' ? CARRIES[side].map((name, i) => ride(name, spots[i], i)) : [ride(`F ${side} tank`, one, 0, { tuck, walk: drive[0] / (3.8 / 0.62), stride: ease(drive[0] / 4) }, 1.6 * tuck)];
  return [{ id, name: `${way} ${side} ship`, ...ship, pose: { charge: 0.6, lamp: 2, ...dials(ship.pose), ...ship.pose } }, ...list];
}
const guns = new Map();
/** Its turrets' muzzles: [{ n, part, at, u }]. */
export function gunsOf(way, side) {
  const key = `${way} ${side}`;
  if (!guns.has(key)) { const k = createKit(); SHIPS.find((m) => m.name === `${key} ship`).draw(k); guns.set(key, k.parts.flatMap((p, part) => (p.gun ? [{ part, ...p.gun }, ...(p.twin !== null && p.twin !== part ? [{ part: p.twin, ...p.gun, at: [-p.gun.at[0], p.gun.at[1], p.gun.at[2]] }] : [])] : []))); }
  return guns.get(key);
}
/** The shots of its guns `t` seconds into their firing: `{ kick: [n0, n1], fx }`. */
export function shots(way, side, t, every = 0.5) {
  const fx = [], kick = [0, 0], T = TONE[side];
  if (t >= 0) for (const g of gunsOf(way, side)) {
    const s = t - g.n * every * 0.5; if (s < 0) continue;
    const u = s % every, k = Math.max(0, 1 - u / 0.14), e = Math.floor(s / every) % 2 ? 1.45 : -1.45, p = (d) => [g.at[0] + e * g.u, g.at[1], g.at[2] - d];
    kick[g.n] = Math.max(0, 1 - u / 0.3) ** 2;
    if (k > 0) fx.push({ on: 'ship', part: g.part, at: p(1), size: 11 * g.u, tone: T.fire, power: 0.7 * k }, { on: 'ship', part: g.part, at: p(1), size: 4 * g.u, tone: T.core, power: 1.3 * k });
    for (let i = 0; i < 2; i++) { const d = (u + i * every) * 260, w = Math.floor(s / every) - i; if (w < 0 || d > 230) continue; const x = [g.at[0] + (w % 2 ? 1.45 : -1.45) * g.u, g.at[1]]; fx.push({ kind: 'beam', on: 'ship', part: g.part, at: [...x, g.at[2] - Math.max(0, d - 13)], to: [...x, g.at[2] - d - 1], size: 0.42, tone: T.hot, power: 1.6 }, { on: 'ship', part: g.part, at: [...x, g.at[2] - d], size: 5, tone: T.fire, power: 0.6 }); }
  }
  return { fx, kick };
}
export { ease, mix };
