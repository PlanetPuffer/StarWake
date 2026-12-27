// When an ocean's diving warship is heard (its sounds: diver.js): what it does by its events, and its ping while it hunts you from under the sea.
import { ROUND } from '../sim/diverfight.js';

const YOURS = Object.freeze({ least: 0.35 }); // how loud, at the least, a warning of something meant for you is
const PING = 2.7;                             // seconds from one ping to the next…
const LAST = 1.2;                             // …and none so soon before the sea boils

/** `heard` is createHearing's. `told(ev)`: a 'diver' event heard; `listen(sim)`, every frame. */
export function createDiverEar(audio, heard) {
  let next = 0; // when it pings again
  const warned = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const FIRED = {
    missiles: (ev) => audio.diverSends(heard(ev.pos)),
    shells: (ev) => audio.diverShot(heard(ev.pos)),
    guns: (ev) => audio.diverGuns(heard(ev.pos)),
  };
  const HEARD = {
    woken: (ev) => audio.diverWakes(heard(ev.pos, YOURS)),
    horizon: (ev) => audio.diverShot(heard(ev.pos)),
    dives: (ev) => audio.diverDives(heard(ev.pos)),
    boil: (ev) => audio.diverBoils(ROUND.rises, heard(ev.pos)),
    up: (ev) => audio.diverRises(heard(ev.pos)),
    opens: (ev) => audio.diverOpens(heard(ev.pos)),
    missiles: (ev) => audio.diverDoors(ev.warn, warned(ev)),
    spout: (ev) => audio.diverSwells(ev.warn, warned(ev)),
    spouted: (ev) => audio.diverSpouts(heard(ev.pos)),
    shells: (ev) => audio.diverLays(ev.warn, warned(ev)),
    guns: (ev) => audio.diverTurns(warned(ev)),
    fired: (ev) => FIRED[ev.gun](ev),
    steam: (ev) => audio.diverShuts(ev.warn, heard(ev.pos)),
    steamed: (ev) => audio.diverSteams(heard(ev.pos)),
    gun: (ev) => audio.diverHouse(heard(ev.pos)),
    sunk: (ev) => audio.diverSinks(heard(ev.pos, YOURS)),
  };
  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen({ diver, time }) {
      if (!diver || diver.mode !== 'fight' || diver.stage !== 'under' || !diver.under) { next = 0; return; }
      if (time < next || diver.clock > ROUND.under - ROUND.rises - LAST) return;
      next = time + PING;
      audio.diverPings(heard(diver.body.flight.position));
    },
  };
}
