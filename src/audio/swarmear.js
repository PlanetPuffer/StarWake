// When the Swarm is heard (its sounds: swarm.js): what it does by its events, and how it stands, frame by frame: its hum, the
// spear drawing back and charging, the cage closing. What is held is played in pieces, each run into the next, so it moves
// and changes with the drones and is gone a piece after they are.
import { Vector3 } from 'three';
import { SWARM } from '../sim/droneswarm.js';
import { SWARM_SOUNDS } from './swarm.js';

const YOURS = Object.freeze({ least: 0.3 }), FAINT = Object.freeze({ least: 0.05 }); // how loud, at the least: a warning of something meant for you; the hum, however far off
const PIECE = 1, HALF = 0.5;     // s: the hum is begun again so often; the roar and the cage's closing
const LEAST = 0.15;              // s, the shortest piece of the hum
const SNAPS = 4;                 // drones heard hit at once, at most
const TORN = 3;                  // so many down to one blow is a hole, and rips
const BEND = 1.5, TURN = 0.55;   // as they change shape the hum bends up to so many times its note, over this share of the change, and settles over the rest
/** Its pitch, times its note, once they have locked into each shape. */
const SETTLES = Object.freeze({ arrive: 1, wall: 1, guns: 1.19, run: 0.89, spear: 1, cage: 1, drill: 1, defend: 1.33, loose: 0.75, wake: 0.75, ship: 0.67 });

/** How many of its drones fly to its orders. */
function flying({ state, N }) {
  let n = 0;
  for (let i = 0; i < N; i++) if (state[i] === 1) n++;
  return n;
}

/** `heard` is createHearing's. `told(ev)`: a 'swarm' event heard; `listen(sim)`, every frame: how the Swarm stands. */
export function createSwarmEar(audio, heard) {
  let was = null;                           // the swarm of the last frame
  let held = null, next = 0, pitch = 1;     // what is held now, when its next piece begins, and the pitch the last one ends on
  let now = 0;
  const snaps = new Float64Array(SNAPS);    // when each of the last snaps is over
  const nearest = new Vector3();
  const warned = (ev) => heard(ev.pos, ev.mate === undefined ? YOURS : undefined);
  const HEARD = {
    jumpIn: (ev) => audio.launchShipIn(heard(ev.pos, YOURS)),
    rack: (ev) => audio.rackEmpties(ev.lasts, heard(ev.pos, YOURS)),
    jumpOut: (ev) => audio.launchShipOut(heard(ev.pos, YOURS)),
    lightsOut: (ev) => audio.swarmStops(ev.last, heard(ev.pos, YOURS)),
    fell: (ev) => audio.swarmStops(false, heard(ev.pos, YOURS)), // a command drone down: the hum sags
    change(ev) {
      if (ev.shape === 'defend') audio.swarmRallies(heard(ev.pos, YOURS));
      else audio.swarmOrders(heard(was?.commands.find((c) => c.ship.id === ev.id)?.pos ?? ev.pos, YOURS)); // from the one that gives it
    },
    lights: (ev) => audio.wallLights(SWARM.wall.tell, warned(ev)),
    wakes: (ev) => audio.swarmRallies(heard(ev.pos, YOURS)), // the fourth
    more: (ev) => audio.swarmRallies(heard(ev.pos, YOURS)), // the last of three calls others in
    lays: (ev) => audio.wallLights(SWARM.ship.tell, warned(ev)), // the warship's side, bow to stern
    salvo: (ev) => { audio.broadside('rogue', warned(ev)); audio.wallCracks(warned(ev)); },
    charges: (ev) => audio.spearDraws(SWARM.ship.bow.tell, warned(ev)), // its bow gun
    slug: (ev) => { audio.cageShuts(warned(ev)); audio.wallCracks(warned(ev)); },
    draws: (ev) => audio.cannonDraws(ev.lasts, warned(ev)), // its drone cannon
    gathers: (ev) => audio.wallLights(ev.lasts, warned(ev)),
    thrown: (ev) => audio.cannonThrows(warned(ev)),
    quickens: (ev) => audio.clampsBlink(warned(ev)),
    shock: (ev) => audio.shockBursts(heard(ev.pos, YOURS)),
    scatters: (ev) => audio.droneRip(heard(ev.pos, YOURS)),
    comes: (ev) => audio.drillWinds(ev.lasts, warned(ev)), // it means to drive through you
    drives: (ev) => audio.spearRoars(true, warned(ev)),
    volley: (ev) => audio.wallCracks(warned(ev)),
    light: (ev) => audio.droneTap(warned(ev)),
    shot: (ev) => audio.droneShot(heard(ev.pos)),
    dive: (ev) => audio.streamDives(warned(ev)),
    drop: (ev) => audio.rackDrops(heard(ev.pos)),
    gore: (ev) => { if (ev.mate === undefined) audio.hitYou(false); },
    burst: (ev) => audio.burstLights(warned(ev)), // a fallen command drone's drones, about to ram you or a wingman
    ram: (ev) => audio.burstDives(ev.struck, heard(ev.pos)),
    bites: (ev) => { if (ev.mate === undefined) audio.hitYou(false); }, // the drill
    snaps: (ev) => audio.droneRip(heard(ev.pos, YOURS)),
    peels: (ev) => audio.clampsBlink(warned(ev)),
    clamps: (ev) => audio.clampTakes(warned(ev)),
    shaken: (ev) => audio.clampsOff(warned(ev)),
    shut: (ev) => audio.cageShuts(heard(ev.pos)),
    bump: () => audio.hitYou(false, { level: 0.5 }),
    hit(ev) {
      const free = snaps.findIndex((end) => end <= now);
      if (free >= 0) {
        audio.droneSnap(heard(ev.pos));
        snaps[free] = now + SWARM_SOUNDS.droneSnap.dur;
      }
      if (ev.downed >= TORN) audio.droneRip(heard(ev.pos));
    },
  };

  // Each begins a piece of what is held, and says how long till the next.
  const HOLDS = {
    /** From the middle of the drones, as near as the nearest of them. */
    hum(s, you) {
      const out = flying(s); // those still in their cells make no sound
      if (out === 0) return LEAST;
      let seconds = PIECE, to = SETTLES[s.shape];
      if (s.act === 'form' && s.shape !== 'loose' && s.shape !== 'arrive') { // up, then down to where it settles as they lock in, and no longer: what comes then may be silence
        const left = Math.max(LEAST, s.over - s.t), turn = TURN * s.over - s.t;
        if (turn > LEAST) [seconds, to] = [turn, BEND];
        else if (left > PIECE) [seconds, to] = [left / 2, (pitch + to) / 2];
        else seconds = left;
      }
      const i = s.nearestDrone(you), near = i < 0 ? 0 : heard(nearest.set(s.px[i], s.py[i], s.pz[i])).near, place = heard(s.bound, FAINT);
      place.near = Math.max(place.near, near);
      audio.swarmHum({ seconds, share: out / s.N, from: pitch, to }, place);
      pitch = to;
      return seconds;
    },
    draws(s, you, yours) {
      audio.spearDraws(SWARM.spear.tell, heard(s.at, yours ? YOURS : undefined));
      return Infinity;
    },
    roars(s, you, yours, opens) {
      audio.spearRoars(opens, heard(s.at, yours ? YOURS : undefined));
      pitch = 1;
      return HALF;
    },
    winds(s, you, yours) {
      audio.drillWinds(SWARM.drill.tell, heard(s.at, yours ? YOURS : undefined));
      return Infinity;
    },
    turns(s, you, yours) {
      audio.drillTurns(Boolean(s.chews), heard(s.at, yours ? YOURS : undefined));
      pitch = 1;
      return HALF;
    },
    /** From both sides of you at once, drawn in to the middle as it shuts. */
    cage(s, you) {
      const C = SWARM.cage, shut = Math.min(1, s.t / (C.hold - 0.8)), lit = s.t > C.hold - C.all;
      for (const side of [-1, 1]) audio.cageCloses(shut, lit, Object.assign(heard(you), { near: 0.9, side: side * (1 - 0.6 * shut) }));
      pitch = BEND;
      return HALF;
    },
  };
  const HELD = { spear: ['draws', 'roars'], drill: ['winds', 'turns'] }; // through its warning, and then
  const holding = (s) => (s.act !== 'hold' ? 'hum' : s.shape === 'cage' ? 'cage' : HELD[s.shape]?.[s.t < SWARM[s.shape].tell ? 0 : 1] ?? 'hum');

  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen(sim) {
      const s = sim.swarm, you = sim.player.flight.position;
      now = sim.time;
      if (s !== was) {
        [was, held, next, pitch] = [s, null, 0, 1];
        snaps.fill(0);
      }
      if (!s || s.done || s.boss.arrival > 0 || !sim.player.alive) return;
      const what = holding(s), opens = what !== held;
      if (!opens && now < next) return;
      held = what;
      next = now + HOLDS[what](s, you, s.mark === sim.player, opens);
    },
  };
}
