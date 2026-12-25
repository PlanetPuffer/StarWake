// When a Ghost is heard (its sounds: ghost.js): what it does by its events, and by how it stands, frame by frame. In the dark
// it is heard and nothing else: a hum from where it is, quiet, that says which way to turn and no more.
import { STRIKE, onYourTail } from '../sim/ghostfight.js';

const HUM = 1.2, ENGINES = 0.6;               // a held sound of its is begun again so often
const HUSHED = Object.freeze({ least: 0.12 }); // its hum and its coughs are heard, however far it has gone
const YOURS = Object.freeze({ least: 0.3 });  // how loud, at the least, a warning of something meant for you is

/** `heard` is createHearing's. `told(ev)`: a 'ghost' event; `listen(sim)`, every frame: how a Ghost stands. */
export function createGhostEar(audio, heard) {
  let was = null, mode = null, lit = false, kicking = false, next = 0; // the Ghost of the last frame, what it was at, whether its nose guns were warming and its cold engines kicking, and when a held sound of its is next begun
  const HEARD = {
    fade: (ev) => audio.ghostFades(heard(ev.pos, YOURS)),
    strike: (ev) => audio.ghostRises(STRIKE.tell, heard(ev.pos, ev.mate ? undefined : YOURS)),
    wall: (ev) => audio.ghostWall(heard(ev.pos)),
    forced: (ev) => audio.ghostForced(heard(ev.pos)),
  };
  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen(sim) {
      const boss = sim.boss?.role === 'ghost' ? sim.boss : null;
      if (boss !== was) {
        if (was && !was.alive) audio.ghostEnds(heard(was.flight.position, YOURS));
        [was, mode, lit, kicking, next] = [boss, null, false, false, 0];
      }
      if (!boss || !sim.player.alive) return;
      const { ai } = boss, at = boss.flight.position, yours = onYourTail(boss);
      if (next > sim.time + HUM) next = 0; // a new sector's clock
      if (ai.mode !== mode) {
        if (ai.mode === 'over' && mode === 'chase') audio.ghostPasses(heard(at));
        if (ai.mode === 'dark' || ai.mode === 'chase') next = 0;
        mode = ai.mode;
      }
      if (sim.time >= next) {
        if (mode === 'dark') audio.ghostHum(heard(at, HUSHED));
        else if (yours) audio.ghostBehind(heard(at, YOURS));
        next = sim.time + (mode === 'dark' ? HUM : ENGINES);
      }
      const kicks = mode === 'dark' && ai.kick > 0, warm = ai.lay > 0;
      if (kicks && !kicking) audio.ghostCough(heard(at, HUSHED));
      kicking = kicks;
      if (warm && !lit && yours) audio.ghostWarms(heard(at, YOURS));
      lit = warm;
    },
  };
}
