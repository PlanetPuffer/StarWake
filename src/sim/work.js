// The sim's narrow-phase work, counted for the performance tests (tests/fleetperf.test.js counts it through a fleet
// battle, and bounds it by what each piece costs): a count, never read by the sim itself.
export const work = {
  ships: 0,  // spheres a shot's path is tested against, a chunk's of foes or a foe's own (see broadphase.js eachMet)
  solids: 0, // spheres a path or a point is tested against in a hull, a cluster's of solids or a solid's own (see boss.js shipHit, capital.js hullAvoidance)
  looks: 0,  // looks the player's targeting takes: whether a shot could reach a thing (see targeting.js)
};
