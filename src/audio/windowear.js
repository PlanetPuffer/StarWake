// The window at the end of the last duel, heard (sim/starwakewindow.js): each boss in it by its own sounds, so that who it is
// is known before it is seen: the Organ's chord swells and its front hums higher as it nears; the Maelstrom's gears turn, its
// lines are one low tone and their fire a flat hum; the Dreadnought's klaxon, and its broadside gun after gun.
const FULL = Object.freeze({ least: 1 }), NEAR = 260, EVERY = 0.2, STEPS = 6; // the front hums from this near, so often, higher by steps

/** `heard` is createHearing's. `told(ev)`: a 'starwakeWindow' or 'starwakeShell' event; `listen(sim)`, every frame: the front on its way to you. */
export function createWindowEar(audio, heard) {
  let next = 0;
  const WARNS = {
    organ: (_, at) => audio.hornsSwell('horns', at),
    maelstrom: (_, at) => audio.beamLines(0, at),
    dreadnought: (ev, at) => audio.tell(ev.lasts, at),
  }, FIRES = {
    organ: (_, at) => audio.soundLeaves(true, at),
    maelstrom: (_, at) => audio.beamsHum(at),
    dreadnought: (ev, at) => { if (ev.k === 0) audio.broadside(at); }, // (all its guns in one)
  };
  return {
    told(ev) {
      const at = heard(ev.pos, FULL);
      if (ev.type === 'starwakeShell') audio.flak(0, at);
      else if (ev.what === 'warns') WARNS[ev.boss](ev, at);
      else if (ev.what === 'fires') FIRES[ev.boss](ev, at);
      else {
        audio.uncloak();
        if (ev.boss === 'maelstrom') audio.armsGear(at);
      }
    },
    listen(sim) {
      const front = sim.starwake?.road.stars.window.front;
      if (!front || !sim.player.alive || (sim.time < next && next <= sim.time + EVERY)) return;
      const you = sim.player.flight.position, left = (you.x - front.from.x) * front.dir.x + (you.y - front.from.y) * front.dir.y + (you.z - front.from.z) * front.dir.z - front.flown;
      if (left < 0 || left > NEAR) return;
      next = sim.time + EVERY;
      audio.soundNears(Math.min(STEPS - 1, Math.floor(STEPS * (1 - left / NEAR))), heard(you, { level: 0.35 + 0.65 * (1 - left / NEAR) }));
    },
  };
}
