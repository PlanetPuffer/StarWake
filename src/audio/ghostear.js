// When a Ghost is heard (its sounds: ghost.js): what it does by its events, and by how it stands, frame by frame. In the dark
// there are its hum and its coughs and nothing else, always as loud: they say which way to turn, and not how far.
import { Vector3 } from 'three';
import { FALSE } from '../sim/ghostfalse.js';
import { JUMP, STRIKE, onYourTail } from '../sim/ghostfight.js';

const HUM = 1.2, ENGINES = 0.6;              // a held sound of its is begun again so often
const DIM = 0.35;                            // how near it sounds in the dark, wherever it is
const YOURS = Object.freeze({ least: 0.3 }); // how loud, at the least, a warning of something meant for you is

const _at = new Vector3();

/** `heard` is createHearing's. `told(ev)`: a 'ghost' event; `listen(sim)`, every frame: how a Ghost stands. */
export function createGhostEar(audio, heard) {
  let was = null, mode = null, warned = false, kicking = false, next = 0; // the Ghost of the last frame, what it was at, whether you heard its nose guns warm, whether its cold engines kicked, and when a held sound of its is next begun
  const dim = (pos) => Object.assign(heard(pos), { near: DIM });
  const HEARD = {
    fade: (ev) => audio.ghostFades(heard(ev.pos, YOURS)),
    strike: (ev) => audio.ghostRises(ev.three ? FALSE.tell : STRIKE.tell, heard(ev.pos, ev.mate ? undefined : YOURS)),
    wall: (ev) => audio.ghostWall(heard(ev.pos)),
    forced: (ev) => audio.ghostForced(heard(ev.pos)),
    opens: (ev) => audio.ghostGathers(JUMP.tell, heard(ev.pos, YOURS)),
    jumped: (ev) => audio.phaseblink(heard(ev.pos, YOURS)), // your own jump's
    broken: (ev) => audio.ghostForced(heard(ev.pos)),
    torn: (ev) => audio.ghostTears(heard(ev.pos)),
  };
  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen(sim) {
      const boss = sim.boss?.role === 'ghost' ? sim.boss : null;
      if (boss !== was) {
        if (was && !was.alive) audio.ghostEnds(heard(was.flight.position, YOURS));
        [was, mode, warned, kicking, next] = [boss, null, false, false, 0];
      }
      if (!boss || !sim.player.alive) return;
      const { ai } = boss, at = ai.falses.middle(boss, _at), // with false ghosts beside it, no sound says which it is
         yours = onYourTail(boss);
      if (ai.mode !== mode) {
        if (ai.mode === 'over' && mode === 'chase') audio.ghostPasses(heard(at));
        mode = ai.mode;
      }
      if (sim.time >= next && mode === 'dark') {
        audio.ghostHum(dim(at));
        next = sim.time + HUM;
      } else if (sim.time >= next && yours) {
        audio.ghostBehind(heard(at, YOURS));
        next = sim.time + ENGINES;
      }
      const kicks = mode === 'dark' && ai.kick > 0;
      if (kicks && !kicking) audio.ghostCough(dim(at));
      kicking = kicks;
      if (ai.lay <= 0) warned = false;
      else if (yours && !warned) {
        audio.ghostWarms(heard(at, YOURS));
        warned = true;
      }
    },
  };
}
