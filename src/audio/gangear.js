// What is heard of the rogues at work in their space (sim/roguegangs.js), and only near by: the cutters' beams on the hulls,
// the nearest of them alone; the crane's winch as its hook goes down and up; and a stirred cutter's beam on a ship, at once.
const NEAR = 260, CUT = Object.freeze({ every: 0.75, level: 0.35 }), WINCH = Object.freeze({ every: 2.8, level: 0.4 });

/** `heard` is createHearing's. `listen(sim)`, every frame. */
export function createGangEar(audio, heard) {
  let of = null, cut = 0, winch = 0;
  const burning = new Set();
  return {
    listen({ gangs, player, time }) {
      if (gangs !== of) { of = gangs; cut = winch = 0; burning.clear(); }
      if (!gangs || !player.alive) return;
      const you = player.flight.position;
      let nearest = null, off = NEAR;
      for (const beam of gangs.beams) {
        if (!beam.on) { burning.delete(beam); continue; }
        if (beam.ship.gang) {
          if (!burning.has(beam)) audio.beamsHum(heard(beam.to));
          burning.add(beam);
        } else if (beam.to.distanceTo(you) < off) { nearest = beam; off = beam.to.distanceTo(you); }
      }
      if (nearest && time >= cut) { cut = time + CUT.every; audio.beamsHum(heard(nearest.to, { level: CUT.level })); }
      const { hook } = gangs;
      if (hook.plate.carried && time >= winch && hook.tip.distanceTo(you) < NEAR) { winch = time + WINCH.every; audio.armsGear(heard(hook.tip, { level: WINCH.level })); }
    },
  };
}
