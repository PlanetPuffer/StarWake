// What is heard frame by frame at the end of the last duel. The window (sim/starwakewindow.js): each boss in it by its own sounds, so that who it is
// is known before it is seen: the Organ's chord swells and its front hums higher as it nears; the Maelstrom's gears turn, its
// lines are one low tone and their fire a flat hum; the Dreadnought's klaxon, and its broadside gun after gun.
// And your violet self as it comes up your way behind you (sim/starwakeagain.js): your own engine's beat, a fifth down, from
// where it is, nearer and quicker till it flies by. Low and between your warnings: it hides none of them.
import { AGAIN } from '../sim/starwakeagain.js';

const FULL = Object.freeze({ least: 1 }), NEAR = 260, EVERY = 0.2, STEPS = 6; // the front hums from this near, so often, higher by steps
const BEATS = Object.freeze([0.62, 0.17]), HEARS = 8; // s between two beats of it, just set out and on you; in so many steps

/** `heard` is createHearing's. `told(ev)`: a 'starwakeWindow' or 'starwakeShell' event; `listen(sim)`, every frame: the front on its way to you, and your violet self on its. */
export function createRoadEar(audio, heard) {
  let next = 0, beat = 0;
  const WARNS = {
    organ: (_, at) => audio.hornsSwell('horns', at),
    maelstrom: (_, at) => audio.beamLines(0, at),
    dreadnought: (ev, at) => audio.tell(ev.lasts, at),
  }, FIRES = {
    organ: (_, at) => audio.soundLeaves(true, at),
    maelstrom: (_, at) => audio.beamsHum(at),
    dreadnought: (ev, at) => { if (ev.k === 0) audio.broadside('hegemony', at); }, // (all its guns in one)
  };
  function chased({ time, starwake: { road: { again } } }) {
    if (again.mode !== 'hunts' && !(again.mode === 'commits' && again.t < AGAIN.commits)) { beat = 0; return; }
    if (time < beat && beat <= time + BEATS[0]) return;
    const close = again.near;
    beat = time + BEATS[0] + (BEATS[1] - BEATS[0]) * close;
    audio.violetNears(Math.min(HEARS - 1, Math.floor(HEARS * close)), heard(again.position, { least: 0.4 + 0.6 * close }));
  }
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
      if (!sim.starwake || !sim.player.alive) return;
      chased(sim);
      const { front } = sim.starwake.road.stars.window;
      if (!front || (sim.time < next && next <= sim.time + EVERY)) return;
      const you = sim.player.flight.position, left = (you.x - front.from.x) * front.dir.x + (you.y - front.from.y) * front.dir.y + (you.z - front.from.z) * front.dir.z - front.flown;
      if (left < 0 || left > NEAR) return;
      next = sim.time + EVERY;
      audio.soundNears(Math.min(STEPS - 1, Math.floor(STEPS * (1 - left / NEAR))), heard(you, { level: 0.35 + 0.65 * (1 - left / NEAR) }));
    },
  };
}
