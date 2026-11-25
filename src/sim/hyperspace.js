// A ship's hyperspace arrival (see docs/superpowers/specs/2026-11-25-hyperspace-arrival-design.md): a boss (its
// parts on its clock), a kitted enemy elite or an ally jumps in over HYPERSPACE_TIME. Until it has arrived it holds
// its course, thinks, fires and acts on nothing, and nothing targets, strikes or hurts it; its marks show from the
// start. The arrival is a timer on the ship (`arrival`, seconds left, 0 once here), so it draws from no stream.
// Pure: the world starts and ticks it, the view draws it.

export const HYPERSPACE_TIME = 0.8;

/** Ship `ship` is still jumping in. */
export const arriving = (ship) => ship.arrival > 0;

/** An arriving ship's controls: straight on at the throttle it came with, firing nothing. */
export const holdCourse = (ship) => ({ pitch: 0, yaw: 0, roll: 0, throttle: ship.flight.throttle, boost: false, fire: false });
