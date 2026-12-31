// What is heard of the Bloom's soldiers on your base's ground (sim/packs.js): one low hum for all of them that are near, from where they are, fuller the
// more there are; begun again as the last goes out.
import { Vector3 } from 'three';

/** Heard from so near (units), begun again every so many s, and at its fullest with so many of them. */
export const HUM = Object.freeze({ near: 260, every: 3.6, full: 18 });

/** `audio` plays `packHum(share, place)`; `heard(pos)` is where a sound at `pos` comes from. To be asked each frame of the fight. */
export function createPackEar(audio, heard) {
  const middle = new Vector3();
  let was = null, next = 0;
  return (sim) => {
    const fight = sim.baseFight;
    if (fight !== was) [was, next] = [fight, 0];
    if (!fight?.packs || !sim.player.alive || sim.time < next) return;
    const here = sim.player.flight.position;
    let n = 0;
    middle.set(0, 0, 0);
    for (const { bells } of fight.packs) for (const { ship } of bells) if (ship.alive && ship.flight.position.distanceTo(here) < HUM.near) { n++; middle.add(ship.flight.position); }
    if (n === 0) return;
    next = sim.time + HUM.every;
    audio.packHum(Math.min(1, n / HUM.full), heard(middle.divideScalar(n)));
  };
}
