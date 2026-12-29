// The Garage at Cairn as data (the ground war's design, §13d and §13e): where it stands by the west gate, its bays, its ramp and its
// lift, and which of the vehicles you own stands where in peace. It is drawn by render/base/garage.js, what is solid of it is in
// sim/basestands.js, and what drives there in a fight goes round it (baseplan.js offGarage). Its own frame: +z the way its doors look, to the town, +x away from the gate.

/** Its lot, apart from the nine: nothing else may stand there and it nowhere else. */
export const GARAGE = Object.freeze({ id: 'l10', x: -254, z: -58, yaw: (70 * Math.PI) / 180 });
/** A point [x, z] of its own frame on the plateau. */
export const garageAt = ([a, b]) => { const c = Math.cos(GARAGE.yaw), s = Math.sin(GARAGE.yaw); return [GARAGE.x + a * c + b * s, GARAGE.z - a * s + b * c]; };

/** By level (none, I, II, III): how many places it has, a heavy vehicle taking two. */
export const GARAGE_PLACES = Object.freeze([0, 2, 4, 6]);
/** Bays side by side, and floors, at each level. */
export const BAYS = Object.freeze([null, [2, 1], [2, 2], [3, 2]]);
/** A bay's width; the hall's gate end, its front and its back; its floor and how high the upper one is over it. */
export const BAY = 16, HALL = Object.freeze({ x: -22, front: 10, back: -17, floor: 2.2, up: 15.6, side: 3 });
/** The hall's other end at `level`. */
export const hallEnd = (level) => HALL.x + BAYS[level][0] * BAY;
/** The ramp to the upper floor, along the hall's gate end: its middle and half its width, and where it leaves the ground and comes to the top. */
export const RAMP = Object.freeze({ x: -32, half: 6.6, foot: 25, top: -7 });
/** The repair bay's lift, `r` across the half, that holds what stands on it `up` over the floor; and the marked pad beside it where the next one waits. */
export const liftAt = (level) => ({ x: hallEnd(level) + HALL.side + 12.5, z: 3, r: 12, up: 3.4 });
export const padAt = (level) => ({ x: liftAt(level).x + 21.5, z: 5, r: 9 });

/** Where one stands in bay `i` of floor `f`: its middle, its nose out. A heavy one takes the two bays of the wide door, `i` 0.5. */
const inBay = (i, f, heavy) => ({ at: [HALL.x + (i + 0.5) * BAY, HALL.floor + 0.5 + f * HALL.up, heavy ? -3 : -1.5 - 3 * ((i + f) % 2)], turn: 0 });
const APRON = 0.45; // how high the paving before it lies
/**
 * Where each of `parked` stands in peace, `[{ at: [x, y, z] in the Garage's frame, turn (from its front, about the upright), on: 'bay', 'apron', 'lift' or 'pad' }]`, null for
 * one there is no room to show. Each is `{ heavy, hurt, ready }`: the hurt go on the lift and by it, the first of them up; of the rest those that are `ready` stand in the bays
 * and some before them, never in one row.
 */
export function garageStands(level, parked) {
  const [across, floors] = BAYS[level], lift = liftAt(level), pad = padAt(level), out = parked.map(() => null), free = new Set();
  for (let f = 0; f < floors; f++) for (let i = 0; i < across; i++) free.add(`${i} ${f}`);
  const take = (...keys) => keys.every((k) => free.has(k)) && keys.every((k) => free.delete(k));
  const onLift = { at: [lift.x, HALL.floor + lift.up, lift.z], turn: 0.42, on: 'lift' }, onPad = { at: [pad.x, APRON + 0.3, pad.z], turn: -0.5, on: 'pad' };
  parked.map((p, i) => i).filter((i) => parked[i].hurt).slice(0, 2).forEach((i, n) => { out[i] = n ? onPad : onLift; });
  const left = parked.map((p, i) => i).filter((i) => parked[i].ready && !out[i]), lifted = out.includes(onLift);
  const before = { heavy: { at: [-7, APRON, 20.4], turn: 1.5, on: 'apron' }, light: [{ at: [across === 3 ? 18 : -13, APRON, 20.5], turn: 0.95, on: 'apron' }, { at: [across === 3 ? -13 : 3, APRON, 22], turn: -0.8, on: 'apron' }] };
  let heavies = 0, lights = 0, out2 = 0;
  for (const i of left.filter((k) => parked[k].heavy)) {
    if (heavies++ === 0 && take('0 0', '1 0')) out[i] = { ...inBay(0.5, 0, true), on: 'bay' };
    else if (before.heavy) { out[i] = before.heavy; before.heavy = null; before.light.length = across === 3 ? 1 : 0; }
    else if (!lifted) out[i] = onLift;
    else if (take('0 1', '1 1')) out[i] = { ...inBay(0.5, 1, true), on: 'bay' };
  }
  const bays = [[0, 1], [across - 1, 0], [1, 1], [0, 0], [2, 1], [1, 0]];
  for (const i of left.filter((k) => !parked[k].heavy)) {
    const outside = lights++ % 3 === 1 && before.light[out2]; // one in three stands out before the doors
    const bay = outside ? null : bays.find(([a, f]) => take(`${a} ${f}`));
    if (bay) out[i] = { ...inBay(...bay, false), on: 'bay' };
    else if (before.light[out2]) out[i] = before.light[out2++];
  }
  return out;
}

/** What of it stands in the way of what drives: boxes of its own frame, [x0, x1, z0, z1]. */
export const footOf = (level) => [[level > 1 ? RAMP.x - RAMP.half : HALL.x - HALL.side, hallEnd(level) + HALL.side, HALL.back, HALL.front + 2], ...(level > 1 ? [[RAMP.x - RAMP.half, RAMP.x + RAMP.half, HALL.back, RAMP.foot]] : []), [liftAt(level).x - 12, liftAt(level).x + 12, liftAt(level).z - 12, liftAt(level).z + 12]];
/** How far (x, z) on the plateau is from all it ever covers, at any level: 0 within. */
export function offGarage(x, z) {
  const c = Math.cos(GARAGE.yaw), s = Math.sin(GARAGE.yaw), dx = x - GARAGE.x, dz = z - GARAGE.z, u = dx * c - dz * s, v = dx * s + dz * c;
  return Math.min(...MOST.map(([x0, x1, z0, z1]) => Math.hypot(Math.max(x0 - u, 0, u - x1), Math.max(z0 - v, 0, v - z1))));
}
const MOST = footOf(3);
