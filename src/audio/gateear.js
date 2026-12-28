// When the Gate is heard, by its events (sim/gateattacks.js, gateguns.js). It has no sounds of its own yet: each sign and each fire
// is played by one the game has, of its length and as near its kind as there is. What is for a wingman is as loud as it is near.
import { ATTACKS } from '../sim/gateattacks.js';
import { FIRE } from '../sim/gateshapes.js';
import { STRAY } from '../sim/gatestray.js';

const LEAST = 0.35; // how loud, at the least, a warning of something meant for you is

/** `heard` is createHearing's. `told(ev)`: a 'greatgate' event heard. */
export function createGateEar(audio, heard) {
  const at = (ev) => heard(ev.pos, { least: ev.mate ? 0 : LEAST, of: ev.id });
  const tell = (what) => ATTACKS[what].tell;
  const SIGN = {
    wall: (ev) => audio.rayCalls(tell('wall'), at(ev)), pinwheel: (ev) => audio.rayRolls(tell('pinwheel'), at(ev)), lid: (ev) => audio.rayBurns(tell('lid'), at(ev)),
    hollow: (ev) => audio.rayWings(FIRE.hollow.warns, at(ev)), filled: (ev) => audio.rayEye(FIRE.filled.warns, 0.8, at(ev)),
    door: (ev) => audio.rayOpens(tell('door'), at(ev)), oldwar: (ev) => audio.rayWhets(tell('oldwar'), at(ev)), slot: (ev) => audio.rayCoils(tell('slot'), at(ev)),
    cartwheel: (ev) => audio.rayRolls(tell('cartwheel'), at(ev)), rope: (ev) => audio.rayWhets(tell('rope'), at(ev)), cuts: (ev) => audio.rayWings(tell('cuts'), at(ev)),
    letgo: (ev) => audio.rayCoils(tell('letgo'), at(ev)), millstones: (ev) => audio.rayOpens(tell('millstones'), at(ev)), geysers: (ev) => audio.rayBurns(tell('geysers'), at(ev)),
    spring: (ev) => audio.rayCalls(tell('spring'), at(ev)), flower: (ev) => audio.rayEye(tell('flower'), 0.8, at(ev)), whole: (ev) => audio.rayRolls(tell('whole'), at(ev)),
  };
  const FIRES = {
    wall: (ev) => audio.section(at(ev)), pinwheel: (ev) => audio.rayShears(ATTACKS.pinwheel.does, at(ev)), lid: (ev) => audio.rayTightens(FIRE.lid.falls + FIRE.lid.closes, at(ev)),
    hollow: (ev) => audio.rayShears(FIRE.hollow.comes + FIRE.hollow.stands, at(ev)), filled: (ev) => audio.rayLance(at(ev)),
    door: (ev) => audio.section(at(ev)), oldwar: (ev) => audio.broadside(at(ev)), slot: (ev) => audio.broadside(at(ev)),
    cartwheel: (ev) => audio.section(at(ev)), rope: (ev) => audio.rayTightens(FIRE.rope.wrings, at(ev)), cuts: (ev) => audio.rayLance(at(ev)),
    letgo: (ev) => audio.broadside(at(ev)), millstones: (ev) => audio.rayTightens(FIRE.mill.shuts, at(ev)), geysers: (ev) => audio.section(at(ev)),
    spring: (ev) => audio.rayLance(at(ev)), flower: (ev) => audio.rayTightens(FIRE.petals.opens, at(ev)), whole: (ev) => audio.section(at(ev)),
  };
  const of = (ev) => (ev.of === 'barrel' ? ev.kind : ev.of);
  return { told(ev) {
    if (ev.what === 'sign') SIGN[of(ev)]?.(ev);
    else if (ev.what === 'fires') FIRES[of(ev)]?.(ev);
    else if (ev.what === 'dies' || ev.what === 'gone' || ev.what === 'open') audio.section(heard(ev.pos)); // a warship it threw, or it, breaking up
    else if (ev.what === 'homing') audio.rayBurns(STRAY.lights, heard(ev.pos, { least: LEAST }));
    else if (ev.what === 'gun') audio.rayGun(heard(ev.pos));
  } };
}
