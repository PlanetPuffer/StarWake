// A capital ship's armoured bay doors (the Bastion's, see docs/superpowers/specs/2026-11-26-capital-ships-design.md §1
// "the Bastion's bay doors" and "Built: PR 3"). Each of its plan's `doors` is a solid across one bay's mouth, and each
// door swings over DOOR_OPENING: its solid is in the hull from the moment it starts to close until it is open all the
// way, so ships are pushed off it, shots stop on it and NPCs steer round it, and the bay behind it can be neither flown
// into nor hurt (see capitalraid.js behindDoor) while it is anything but open; the drawing poses it from the same swing
// (see render/capital.js), so what you see shut is what you hit. Opened, it swings open and stays so for DOOR_HOLD,
// then swings shut; jammed (the terrace battery above it destroyed), it swings open and stays so for good. Pure but for
// the capital it is handed; it draws from no stream.
import { hullOf } from './boss.js';

/** Seconds a door stays open all the way once it is (each opening holds it from then). */
export const DOOR_HOLD = 4;
/** Seconds a door takes to swing open, or shut: a bay launches through it only once it is open (see the world's stepLaunches). */
export const DOOR_OPENING = 0.6;

/**
 * A capital's hull from `plan`, its doors' solids among its own, and its doors: `{ hull, doors }`, each door `{ solid,
 * swing (0 shut to 1 open), hold (seconds it is to stay open), jammed, inHull }`, every one shut; none for a plan
 * without doors. The doors sit inside the plan's own bounds (flush with their mouths), which the hull's are.
 */
export function doorsHull(plan) {
  const hull = hullOf(plan), specs = plan.doors ?? [];
  const solids = specs.length ? hullOf({ solids: specs }).solids : [];
  hull.solids.push(...solids);
  return { hull, doors: solids.map((solid) => ({ solid, swing: 0, hold: 0, jammed: false, inHull: true })) };
}

/** Whether `cap`'s bay `bay` is behind its door, shut or swinging (anything but open all the way): false with no door. */
export const doorShut = (cap, bay) => {
  const d = cap.doors?.[bay];
  return Boolean(d) && d.swing < 1;
};

/** Open `cap`'s door to bay `bay` (if it has one): it swings open, and stays so at least `hold` seconds once it is. */
export function openDoor(cap, bay, hold = DOOR_HOLD) {
  const d = cap.doors?.[bay];
  if (d) d.hold = Math.max(d.hold, hold);
}

/** Jam `cap`'s door to bay `bay` open for good. */
export function jamDoor(cap, bay) {
  const d = cap.doors?.[bay];
  if (d) d.jammed = true;
}

/** `cap`'s door to bay `bay` works again (the battery above it repaired): it swings shut unless held. */
export function freeDoor(cap, bay) {
  const d = cap.doors?.[bay];
  if (d) d.jammed = false;
}

/**
 * `cap`'s doors a step on: one held (or jammed) swings open, its solid leaving the hull once it is open all the way,
 * then runs down its hold; one not held swings shut, its solid back in the hull as it starts.
 */
export function stepDoors(cap, dt) {
  for (const d of cap.doors) {
    if (d.jammed || d.hold > 0) {
      if (d.swing < 1) d.swing = Math.min(1, d.swing + dt / DOOR_OPENING);
      else if (!d.jammed) d.hold = Math.max(0, d.hold - dt);
      if (d.swing === 1 && d.inHull) setInHull(cap, d, false);
    } else if (d.swing > 0) {
      if (!d.inHull) setInHull(cap, d, true);
      d.swing = Math.max(0, d.swing - dt / DOOR_OPENING);
    }
  }
}

function setInHull(cap, d, inHull) {
  if (inHull) cap.hull.solids.push(d.solid);
  else cap.hull.solids.splice(cap.hull.solids.indexOf(d.solid), 1);
  cap.hull.clusters = null; // made again (see boss.js clustersOf)
  d.inHull = inHull;
}
