// The sim's narrow-phase work, counted for the performance tests (tests/fleetperf.test.js counts it through a fleet
// battle, and bounds it by what each piece costs): a count, never read by the sim itself.
export const work = {
  ships: 0,  // ships a shot's path is tested against, one by one (see broadphase.js eachMet)
  solids: 0, // hull solids a path or a point is measured against (see boss.js shipHit and capital.js hullAvoidance)
};
