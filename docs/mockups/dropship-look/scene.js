// A dropship with its load aboard or let down, as page.js `shot` takes them.
import { LOAD } from './design.js';

export const CARRIES = { hegemony: ['D hegemony tank', 'D hegemony flak', 'D hegemony siege'], compact: ['E compact tank', 'E compact flak', 'E compact siege'] };
/** `ship` ({ at, high, yaw, tilt, pose }) and what rides in it: its navy's three vehicles, or with `load` 'stalker' one of those, or 'none'. */
export function aboard(way, side, { load = 'three', id = 'ship', ...ship }) {
  const { spots, one, up } = LOAD[way], high = up(ship.pose), ride = (name, [x, y, z], pose) => ({ id: `${id} ${name}`, name, ride: { on: id, at: [x, y + high, z] }, pose: { act: 0, burn: 0, ...pose } });
  const list = load === 'three' ? CARRIES[side].map((name, i) => ride(name, spots[i])) : load === 'stalker' ? [ride(`F ${side} tank`, one, { tuck: 1 })] : [];
  return [{ id, name: `${way} ${side} ship`, ...ship, pose: { charge: 0.6, lamp: 2, ...ship.pose } }, ...list];
}
