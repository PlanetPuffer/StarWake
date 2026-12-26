// When a planet's great walker is heard (its sounds: walker.js): what it does by its events, and by how it stands, frame by
// frame: its feet coming down near you, and its great gun's line stopping, which is when to be out of it.
import { FALL, GROAN } from '../gen/walkergait.js';
import { ATTACKS } from '../sim/walkerattacks.js';
import { Vector3 } from 'three';

const STEPS = 700;                             // a foot of it this near you is heard
const YOURS = Object.freeze({ least: 0.35 });  // how loud, at the least, a warning of something meant for you is

/** `heard` is createHearing's. `told(ev)`: a 'walker' event heard; `listen(sim)`, every frame. */
export function createWalkerEar(audio, heard) {
  const at = new Vector3(), up = []; // where a foot is, and which are in the air
  let stopped = false;
  const warned = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const FIRED = {
    shell: (ev) => audio.walkerShot(heard(ev.pos)),
    cone: (ev) => audio.walkerCone(heard(ev.pos)),
    guns: (ev) => audio.walkerGuns(heard(ev.pos)),
  };
  const HEARD = {
    woken: (ev) => audio.walkerWakes(heard(ev.pos, YOURS)),
    horizon: (ev) => audio.walkerShot(heard(ev.pos)),
    shell: (ev) => audio.walkerLays(ATTACKS.shell.warn, warned(ev)),
    cone: (ev) => audio.walkerShutters(ATTACKS.cone.warn, warned(ev)),
    stamp: (ev) => audio.walkerLifts(ATTACKS.stamp.warn, warned(ev)),
    missiles: (ev) => audio.walkerHatches(warned(ev)),
    vents: (ev) => audio.walkerSwells(ATTACKS.vents.warn, warned(ev)),
    fired: (ev) => FIRED[ev.gun]?.(ev),
    stamped: (ev) => audio.walkerStamps(heard(ev.pos)),
    vented: (ev) => audio.walkerVents(heard(ev.pos)),
    knee: (ev) => audio.walkerKnee(heard(ev.pos)),
    open: (ev) => audio.walkerOpens(heard(ev.pos)),
    felled: (ev) => audio.walkerFalls(GROAN + FALL, heard(ev.pos, YOURS)),
  };
  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen(sim) {
      const { walker, player } = sim;
      if (!walker) { up.length = 0; stopped = false; return; }
      const { gait, attacks } = walker, you = player.flight.position, still = attacks.still();
      for (let i = 0; i < gait.legs.length; i++) {
        const { t, foot } = gait.legs[i];
        if (t >= 1 && up[i] && at.set(foot[0], foot[1], foot[2]).distanceTo(you) < STEPS) audio.walkerStep(heard(at));
        up[i] = t < 1;
      }
      if (still && !stopped && attacks.prey === player) audio.walkerStops(heard(you));
      stopped = still;
    },
  };
}
