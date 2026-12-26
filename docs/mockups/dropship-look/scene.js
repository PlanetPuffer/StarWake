// A dropship with its load aboard, or driven out `drive` far, as page.js `shot` takes them; and its guns' shots.
import { topAt } from '../../../src/gen/baseplan.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { RIGS } from './cargo/legs.js';
import { TONE } from './cargo/works.js';
import { LOAD, SHIPS } from './design.js';
import { dials } from './parts.js';

export const CARRIES = { hegemony: ['D hegemony tank', 'D hegemony flak', 'D hegemony siege'], compact: ['E compact tank', 'E compact flak', 'E compact siege'] };
const ease = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** The way out: how high it is at `z` of the ship. */
const RAMP = { 'jaw hegemony': [-21, -39, 4.2], 'jaw compact': [-19, -36.6, 4.2], 'raft hegemony': [-12.8, -19, 1.5], 'raft compact': [-15.6, -17.6, 1.5], 'mixA compact': [-13.2, -19, 1.5], 'mixB compact': [-13.2, -19, 1.5] };
/** How far the ground at [x, z] of a ship standing at `at`, `high`, is over the ground it stands on. */
const lieOf = ({ at, high, yaw = 0 }) => (x, z) => topAt(at[0] + x * Math.cos(yaw) + z * Math.sin(yaw), at[1] - x * Math.sin(yaw) + z * Math.cos(yaw)) - high;
const floor = (way, side, y, x, q, lie) => { const r = RAMP[`${way} ${side}`]; return r ? (q > r[0] ? r[2] : q < r[1] ? lie(x, q) * Math.min(1, (r[1] - q) / 5) : (r[2] * (q - r[1])) / (r[0] - r[1])) : y; };
function out(way, side, [x, y, z], d, i, lie) {
  const high = (q) => floor(way, side, y, x, q, lie), q = z - d, past = Math.max(0, -44 - q), veer = !['claw', 'jaw'].includes(way) ? 0 : [0.45, -0.5, 0.1][i], turn = veer * ease(past / 14);
  return { at: [x + turn * past, (high(q - 4) + high(q + 4)) / 2, q], pitch: Math.atan2(high(q - 4) - high(q + 4), 8), yaw: -turn };
}
/** The stalker H on the deck of `way`, `d` walked off it, `tuck` 1 folded to 0 standing: its feet stay where they are put down. */
function strider(way, side, on, [x, y, z], d, tuck, high, lie) {
  const { size: S, legs, beat, step, swing } = RIGS.H, going = ease(d / 5), turn = d / (step * S), q = z - d, body = (floor(way, side, y, x, q - 6, lie) + floor(way, side, y, x, q + 6, lie)) / 2 - 3.2 * S * ease(tuck);
  const feet = legs.map(({ foot, fold }, n) => {
    const p = turn + beat[n], u = p - Math.floor(p), down = 1 - swing, off = u < down ? u - down / 2 : mix(down / 2, -down / 2, ease((u - down) / swing)), lift = u < down ? 0 : 3 * Math.sin((Math.PI * (u - down)) / swing);
    const to = [foot[0], 0, foot[2] + off * step * going]; to[1] = (floor(way, side, y, x + to[0] * S, q + to[2] * S, lie) - body) / S + lift * going;
    return fold.map((v, i) => mix(v, to[i], ease(1 - tuck)) + (i === 1 ? 2.4 * Math.sin(Math.PI * ease(1 - tuck)) : 0));
  });
  return { name: 'H compact stalker', scale: S, ride: { on, at: [x, body + high, q] }, pose: { act: 1, burn: 0, charge: 0.45, coils: 1, feet, pitch: 0, yaw: 0 } };
}
/** Every dial is given, for a mirrored part keeps the last it was told. `ship` ({ at, high, yaw, tilt, pose }) and what rides in it: its navy's three vehicles, or with `load` 'stalker' one of those (`unfold`, 0 to 1: how far it has stood up); `drive` how far each has gone. */
export function aboard(way, side, { load = 'three', id = 'ship', drive = [0, 0, 0], unfold = 0, ...ship }) {
  const { spots, one, up } = LOAD[way], high = up(ship.pose), lie = lieOf(ship);
  const ride = (name, spot, i, pose, low = 0) => { const p = out(way, side, spot, drive[i], i, lie); return { id: `${id} ${name}`, name, ride: { on: id, ...p, at: [p.at[0], p.at[1] + high - low, p.at[2]] }, pose: { act: 0, burn: 0, spin: -drive[i] / 1.45, charge: 0.4, ...pose } }; };
  const tuck = 1 - ease(drive[1] / 5);
  const list = load === 'three' ? CARRIES[side].map((name, i) => ride(name, spots[i], i)) : side === 'compact' ? [{ id: `${id} stalker`, ...strider(way, side, id, one, drive[0], 1 - unfold, high, lie) }] : [ride(`F ${side} tank`, one, 0, { tuck, walk: drive[0] / (3.8 / 0.62), stride: ease(drive[0] / 4) }, 1.6 * tuck)];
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
