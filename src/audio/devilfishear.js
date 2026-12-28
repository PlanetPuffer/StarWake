// When a Devilfish is heard, by its events (sim/devilfishattacks.js); what of, devilfish.js. What is for a wingman is no warning
// of yours: it is as loud as it is near.
import { RAY } from '../sim/devilfishattacks.js';

const LEAST = 0.35; // how loud, at the least, a warning of something meant for you is
/** Its guns, by the attack that fires them. */
const GUNS = Object.freeze({ ripple: 'rayGun', drill: 'rayGun', whip: 'rayLash', spit: 'rayGun' });

/** `heard` is createHearing's. `told(ev)`: a 'ray' event heard. */
export function createDevilfishEar(audio, heard) {
  const at = (ev) => heard(ev.pos, { least: ev.mate ? 0 : LEAST, of: ev.id }); // (shot down in it, it is heard no more)
  const sign = (sound) => (ev) => audio[sound](RAY[ev.what].tell, at(ev)), done = (sound) => (ev) => audio[sound](at(ev));
  const HEARD = {
    ripple: (ev) => audio.rayLights(RAY.ripple.tell, ev.dark, at(ev)), drill: sign('rayRolls'), horns: sign('rayOpens'), again: (ev) => audio.rayOpens(RAY.horns.tell, at(ev)), whip: sign('rayCoils'), cross: sign('rayWings'),
    noose: sign('rayBurns'), shears: sign('rayWhets'), wrap: sign('rayCalls'),
    lance: (ev) => audio.rayEye(RAY.lance.tell, RAY.lance.tell - RAY.lance.fix, at(ev)),
    breach: (ev) => audio.rayDives(RAY.breach.tell, RAY.breach.rises, at(ev)),
    gun: (ev) => audio[GUNS[ev.of]](heard(ev.pos)),
    walls: (ev) => audio.rayWalls(heard(ev.pos)),
    beam: done('rayLance'), snap: done('raySnaps'), held: done('rayHolds'), tight: done('rayTight'), shut: done('rayShuts'),
    cut: (ev) => audio.rayShears(RAY.shears.does, at(ev)),
    closed: (ev) => audio.rayTightens(RAY.noose.tight, at(ev)),
  };
  return { told: (ev) => { HEARD[ev.what]?.(ev); } };
}
