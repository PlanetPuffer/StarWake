// The Garage at Cairn as data (the ground war's design, §13d and §13e): where it stands by the west gate, its bays, its ramp and its
// lift, and which of the vehicles you own stands where in peace. It is drawn by render/base/garage.js, what is solid of it is in
// sim/basestands.js, and what drives there in a fight goes round it (baseplan.js offGarage). Its own frame: +z the way its doors look, to the town, +x away from the gate.

/** Its lot, apart from the nine: nothing else may stand there and it nowhere else. */
export const GARAGE = Object.freeze({ id: 'l10', x: -254, z: -58, yaw: (70 * Math.PI) / 180 });
/** A point [x, z] of its own frame on the plateau. */
export const garageAt = ([a, b]) => { const c = Math.cos(GARAGE.yaw), s = Math.sin(GARAGE.yaw); return [GARAGE.x + a * c + b * s, GARAGE.z - a * s + b * c]; };

/** The gate its vehicles go out by: the one in `side` of the wall, which is `section`'s (baseplan.js). */
export const GARAGE_GATE = Object.freeze({ side: 9, section: 7 });

/** By level (none, I, II, III): how many places it has, a heavy vehicle taking two. */
export const GARAGE_PLACES = Object.freeze([0, 2, 4, 6]);
/** Bays side by side, and floors, at each level. */
export const BAYS = Object.freeze([null, [2, 1], [2, 2], [3, 2]]);
/** A bay's width; the hall's gate end, its front and its back; its floor and how high the upper one is over it. */
export const BAY = 16, HALL = Object.freeze({ x: -22, front: 10, back: -17, floor: 2.2, up: 15.6, side: 3 });
/** The hall's other end at `level`. */
export const hallEnd = (level) => HALL.x + BAYS[level][0] * BAY;
/** How high what drives in it stands on its ground floor and on the upper one, over the Garage's own ground; on the paving before it, and where it stands parked there. */
export const FLOORS = Object.freeze([HALL.floor + 0.5, HALL.floor + 0.5 + HALL.up]), PAVED = 0.35, APRON = 0.45;
/**
 * The ramp from the upper floor, along the hall's gate end: its middle and half its width between the kerbs, where it leaves the round landing at its head (`top`) and comes to the
 * ground (`foot`), and how round it is over its brow and at its foot (`bend`, a radius). The landing, where one turns to go down: its middle and radius; and the door to it in the hall's end, [from, to] along z.
 */
export const RAMP = Object.freeze({ x: -35.4, half: 7.5, foot: 25.2, top: -10.5, bend: 16 }), LANDING = Object.freeze({ x: -35.4, z: -11, r: 11.6 }), SIDE_DOOR = Object.freeze([-17, 7.2]);
const STEEP = (() => { // the ramp's angle: its rise is what is left of its length once both bends are taken off
  const rise = FLOORS[1] - PAVED, long = RAMP.foot - RAMP.top;
  let a = 0.3; while (rise / Math.tan(a) + 2 * RAMP.bend * Math.tan(a / 2) > long) a += 0.0005;
  return a;
})();
/** How high the ramp is at `z`: level, over its brow, straight, and level again. */
export function rampAt(z) {
  const u = z - RAMP.top, w = RAMP.foot - z, bow = RAMP.bend * Math.sin(STEEP), arc = (d) => RAMP.bend - Math.sqrt(RAMP.bend ** 2 - d ** 2);
  if (u <= 0) return FLOORS[1];
  if (w <= 0) return PAVED;
  if (u < bow) return FLOORS[1] - arc(u);
  if (w < bow) return PAVED + arc(w);
  return FLOORS[1] - arc(bow) - (u - bow) * Math.tan(STEEP);
}
/** The repair bay's lift, `r` across the half, that holds what stands on it `up` over the floor and comes down to `down` over the Garage's ground, level with the paving, for it to drive off; and the marked pad beside it where the next one waits. */
export const liftAt = (level) => ({ x: hallEnd(level) + HALL.side + 12.5, z: 3, r: 12, up: 3.4, down: 0.7 });
export const padAt = (level) => ({ x: liftAt(level).x + 22.3, z: 12, r: 9 });

/** Where one stands in bay `i` of floor `f`: its middle, its nose out. A heavy one takes the two bays of the wide door, `i` 0.5. Upstairs they stand a little apart from the middle of their bays, for the next to turn beside them. */
const inBay = (i, f, heavy) => ({ at: heavy ? [HALL.x + BAY, FLOORS[0], -1.1] : f ? [-15 + i * 17.1, FLOORS[1], UPPER_LANE + 1.8 * (i % 2)] : [[-14, 1.4, 18.5][i], FLOORS[0], -1.4 + 1.8 * (i % 2)], turn: 0, on: f ? 'upper' : 'bay' });
/** The line upstairs, along x, on which each turns and drives out by the side door. */
export const UPPER_LANE = -4.4;
/** What stands before its doors looks toward the gate. */
const apron = (x, z, turn) => ({ at: [x, APRON, z], turn, on: 'apron' });
/** Whether bay `i` upstairs takes a vehicle: not the last one, where none has room to turn; tools stand there. */
export const usedAbove = (level, i) => i < BAYS[level][0] - 1;
/** Every place there is at `level`: `{ heavy: [stands], light: [stands] }`, as garageStands gives them, null for a bay that takes none. */
export function garagePlaces(level) {
  const [across, floors] = BAYS[level], lift = liftAt(level), pad = padAt(level), wide = across === 3;
  const up = (turn) => ({ at: [lift.x, HALL.floor + lift.up, lift.z], turn, on: 'lift' });
  return {
    heavy: [inBay(0.5, 0, true), apron(wide ? 8 : 2, 24.8, -1.5), up(0.1)],
    light: [...Array.from({ length: across * floors }, (_, k) => (k < across || usedAbove(level, k % across) ? inBay(k % across, Math.floor(k / across), false) : null)), apron(wide ? 20 : 5, wide ? 24.8 : 27, -0.55), apron(-13, 26, -0.95), up(0.42), { at: [pad.x, APRON + 0.3, pad.z], turn: -0.1, on: 'pad' }],
  };
}
/**
 * Where each of `parked` stands in peace, `[{ at: [x, y, z] in the Garage's frame, turn (from its front, about the upright), on: 'bay', 'upper' (its upper floor), 'apron', 'lift' or 'pad' }]`, null for
 * one there is no room to show. Each is `{ heavy, hurt, ready }`: something hurt goes on the lift, a heavy one before any other, and a light one by it on the pad; of the rest those that are `ready` stand in the
 * bays and some before them, never in one row; the bay beside the lift is the last to be taken while a heavy one is on it, as neither could come in past the other, and none that is
 * `ready` stands on the pad by a heavy wreck there, which it could not come out past. A heavy one stands neither on the pad nor upstairs, where it could not turn (sim/garageways.js): a third of them waits on the lift.
 */
export function garageStands(level, parked) {
  const [across, floors] = BAYS[level], { heavy, light } = garagePlaces(level), all = parked.map((_, i) => i), out = parked.map(() => null), free = new Set();
  for (let f = 0; f < floors; f++) for (let i = 0; i < across; i++) free.add(i + f * across);
  const take = (...keys) => keys.every((k) => free.has(k)) && keys.every((k) => free.delete(k));
  const hurt = all.filter((i) => parked[i].hurt), big = hurt.find((i) => parked[i].heavy), full = all.filter((i) => parked[i].heavy && parked[i].ready).length > 2; // (three heavy ones: one of them needs the lift)
  const up = big ?? (full ? undefined : hurt[0]), by = hurt.find((i) => !parked[i].heavy && i !== up && !(parked[i].ready && big !== undefined && !parked[big].ready));
  if (up !== undefined) out[up] = parked[up].heavy ? heavy[2] : light.at(-2);
  if (by !== undefined) out[by] = light.at(-1);
  const left = all.filter((i) => parked[i].ready && !out[i]), outside = light.filter((s) => s?.on === 'apron');
  left.filter((k) => parked[k].heavy).forEach((i, n) => {
    if (n === 0) { take(0, 1); out[i] = heavy[0]; }
    else if (n === 1) { out[i] = heavy[1]; outside.length = 0; }
    else out[i] = heavy[2];
  });
  const beside = [across - 1, 0], bays = [[0, 1], ...(big === undefined ? [beside] : []), [1, 1], [0, 0], [1, 0], beside].map(([a, f]) => a + f * across).filter((k) => light[k]?.on === (k < across ? 'bay' : 'upper'));
  left.filter((k) => !parked[k].heavy).forEach((i, n) => {
    const bay = n % 3 === 1 && outside.length ? undefined : bays.find((k) => take(k)); // one in three stands out before the doors
    out[i] = bay === undefined ? outside.shift() ?? null : light[bay];
  });
  return out;
}

/** What of it stands in the way of what drives: boxes of its own frame, [x0, x1, z0, z1]. */
export const footOf = (level) => [[HALL.x - HALL.side, hallEnd(level) + HALL.side, HALL.back, HALL.front + 2], ...(level > 1 ? [[LANDING.x - LANDING.r, RAMP.x + RAMP.half + 1, LANDING.z - LANDING.r, RAMP.top], [RAMP.x - RAMP.half - 1, RAMP.x + RAMP.half + 1, RAMP.top, RAMP.foot]] : []), [liftAt(level).x - 12, liftAt(level).x + 12, liftAt(level).z - 12, liftAt(level).z + 12]];
/** How far (x, z) on the plateau is from all it ever covers, at any level: 0 within. */
export function offGarage(x, z) {
  const c = Math.cos(GARAGE.yaw), s = Math.sin(GARAGE.yaw), dx = x - GARAGE.x, dz = z - GARAGE.z, u = dx * c - dz * s, v = dx * s + dz * c;
  return Math.min(...MOST.map(([x0, x1, z0, z1]) => Math.hypot(Math.max(x0 - u, 0, u - x1), Math.max(z0 - v, 0, v - z1))));
}
const MOST = footOf(3);
