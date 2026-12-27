# Plan: the gas giant's rules (step 14)

Spec: `../specs/2026-12-24-planet-fights-design.md` section 3, steps 13 and 14.

1. **Ground.** `terrain.heightAt` is the cloud's level. `groundHit` stops the enemy's bolts and missiles there and nothing of yours;
   `touchGround` leaves you alone and lifts everyone else, unhurt. No low flight points.
2. **Hidden.** `inStorm` holds in the cloud, so what loses you in a wall of dust loses you there.
3. **Depth** (`sim/gasgiant.js` `createDive`): free to 60; the alarm and the comms line; 2 s later 4 hull a second, 12 below 160; at 220 the
   autopilot climbs to 160. The shield waits.
4. **Works** (`sim/gasgiant.js` `createWorks`): solid hulls on `worksAt`; targets and guards dealt to `SEATS`, carried by the pose.
5. **Lightning** (`sim/hazards.js` kind `lightning`): a glow of 1.8 s, a bolt 45 wide, 25 to anything in it, never by a works.
6. **In a run**: `planSector`'s last draw, one in eight of the wild kinds from sector 5; no creatures; map, route card, arrival words.
7. **Look**: the bolt and its glow, the works at the sim's time, wreckage sinks, the programs warmed under the jump.
8. **Checks**: tests, `simtrace`, whole surfaces flown at 5, 8 and 12, `gpuframe`, the jump's worst frame, film.
