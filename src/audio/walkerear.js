// When a planet's great walker is heard (its sounds: walker.js): what it does by its events, and by how it stands, frame by
// frame: its feet coming down near you, and its red lines stopping, which is when to be out of them.
import { FALL, GROAN } from '../gen/walkergait.js';
import { Vector3 } from 'three';

const STEPS = 700;                             // a foot of it this near you is heard
const YOURS = Object.freeze({ least: 0.35 });  // how loud, at the least, a warning of something meant for you is
const WOKEN = Object.freeze({ siege: 'walkerWakes', keep: 'walkerTolls', gantry: 'walkerRails' }); // each turning on you…
const OVER = Object.freeze({ gun: 'walkerShot', flak: 'walkerFlak', beam: 'walkerSweeps' });        // …and its gun over the horizon

/** `heard` is createHearing's. `told(ev)`: a 'walker' event heard; `listen(sim)`, every frame. */
export function createWalkerEar(audio, heard) {
  const at = new Vector3(), up = []; // where a foot is, and which are in the air
  let stopped = false;
  const warned = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const FIRED = {
    shell: (ev) => audio.walkerShot(heard(ev.pos)),
    cone: (ev) => audio.walkerCone(heard(ev.pos)),
    guns: (ev) => audio.walkerGuns(heard(ev.pos)),
    flak: (ev) => audio.walkerFlak(heard(ev.pos)),
    salvo: (ev) => audio.walkerSends(heard(ev.pos)),
    wheel: (ev) => audio.walkerWheel(heard(ev.pos)),
    sweep: (ev) => audio.walkerSweeps(heard(ev.pos)),
    rockets: (ev) => audio.walkerRocket(heard(ev.pos)),
  };
  const LAYS = {
    siege: (ev) => audio.walkerLays(ev.warn, heard(ev.pos)),
    keep: (ev) => audio.walkerCrown(ev.warn, heard(ev.pos)),
    gantry: (ev) => audio.walkerCharges(ev.warn, heard(ev.pos)),
  };
  const HEARD = {
    woken: (ev) => audio[WOKEN[ev.walker]](heard(ev.pos, YOURS)),
    horizon: (ev) => audio[OVER[ev.gun]](heard(ev.pos)),
    shell: (ev) => audio.walkerLays(ev.warn, warned(ev)),
    cone: (ev) => audio.walkerShutters(ev.warn, warned(ev)),
    stamp: (ev) => audio.walkerLifts(ev.warn, warned(ev)),
    missiles: (ev) => audio.walkerHatches(warned(ev)),
    flak: (ev) => audio.walkerFinds(ev.warn, warned(ev)),
    salvo: (ev) => audio.walkerCrown(ev.warn, warned(ev)),
    wheel: (ev) => audio.walkerWinds(ev.warn, warned(ev)),
    sweep: (ev) => audio.walkerCharges(ev.warn, warned(ev)),
    curtain: (ev) => audio.walkerBelly(ev.warn, warned(ev)),
    rockets: (ev) => audio.walkerRacks(ev.warn, warned(ev)),
    poured: (ev) => audio.walkerPours(heard(ev.pos)),
    vents: (ev) => audio.walkerSwells(ev.warn, warned(ev)),
    lays: (ev) => LAYS[ev.gun](ev), // …for your army
    fired: (ev) => FIRED[ev.gun]?.(ev),
    stamped: (ev) => audio.walkerStamps(heard(ev.pos)),
    vented: (ev) => audio.walkerVents(heard(ev.pos)),
    gun: (ev) => audio.walkerGunOut(heard(ev.pos)),
    knee: (ev) => audio.walkerKnee(heard(ev.pos)),
    open: (ev) => audio.walkerOpens(heard(ev.pos)),
    felled: (ev) => audio.walkerFalls(GROAN + FALL, heard(ev.pos, YOURS)),
  };
  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen(sim) {
      const { walker, player } = sim;
      if (!walker) { up.length = 0; stopped = false; return; }
      const { gait, attacks } = walker, you = player.flight.position, still = attacks.lines[0]?.stopped === true;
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
