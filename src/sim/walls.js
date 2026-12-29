// A wall of light (the ground war's design, section 7b): the upright sheet a shield vehicle holds up before it. It stops what comes at its front below its
// top; over it, round it and from behind all passes. It goes where its vehicle does, so a shot is asked where it was before the sheet as that stood a step
// ago and where it is as it stands now: a wall that comes on or swings round lets nothing slip. How it bursts and comes back is stops.js. Pure.

/** Its size at Cairn's scale (units), how far before its vehicle's middle it stands, and what breaks it, at sector 1's hull. */
export const WALL = Object.freeze({ wide: 60, high: 30, ahead: 16.6, breaks: 140 });
const FOOT = 14; // it reaches this far into the ground at its middle: on a slope one end of it stands lower

/** A wall `size` times Cairn's, folded away until it is placed and put up; `yours`: whether it is your side's. `id`: its vehicle's; `on`: how much further before that it stands. */
export const createWall = (id, yours, size, hull = 1, on = 0) => ({
  id, yours, up: false, strain: 0, breakAt: WALL.breaks * hull, leak: 0, down: 0, lost: false,
  sheet: { x: 0, y: 0, z: 0, nx: 0, nz: -1, fresh: true, wasX: 0, wasZ: 0, wasNx: 0, wasNz: -1, half: (WALL.wide / 2) * size, high: WALL.high * size, foot: FOOT * size, ahead: (WALL.ahead + on) * size },
});

/** `sheet` stands before a vehicle on the ground at (x, y, z) that faces `yaw`. */
export function placeSheet(sheet, x, y, z, yaw) {
  const nx = -Math.sin(yaw), nz = -Math.cos(yaw), atX = x + nx * sheet.ahead, atZ = z + nz * sheet.ahead;
  sheet.wasX = sheet.fresh ? atX : sheet.x;
  sheet.wasZ = sheet.fresh ? atZ : sheet.z;
  sheet.wasNx = sheet.fresh ? nx : sheet.nx;
  sheet.wasNz = sheet.fresh ? nz : sheet.nz;
  sheet.fresh = false;
  sheet.x = atX; sheet.y = y; sheet.z = atZ; sheet.nx = nx; sheet.nz = nz;
}

/** How far before `sheet` a point is (below 0: behind it). */
const before = (sheet, p) => (p.x - sheet.x) * sheet.nx + (p.z - sheet.z) * sheet.nz;

/** Where the way from `a` to `b` meets `sheet` from its front, as a share of it, or null. */
export function meetsSheet(sheet, a, b) {
  const from = (a.x - sheet.wasX) * sheet.wasNx + (a.z - sheet.wasZ) * sheet.wasNz, to = before(sheet, b);
  if (from <= 0 || to > 0) return null;
  const t = from / (from - to), x = a.x + (b.x - a.x) * t - sheet.x, y = a.y + (b.y - a.y) * t - sheet.y, z = a.z + (b.z - a.z) * t - sheet.z;
  return y < sheet.high && y > -sheet.foot && Math.abs(x * sheet.nz - z * sheet.nx) <= sheet.half ? t : null;
}

/** `p` on `sheet`, moved to `off` before it. */
export function ontoSheet(sheet, p, off) {
  const d = off - before(sheet, p);
  p.x += sheet.nx * d;
  p.z += sheet.nz * d;
  return p;
}
