// When the Gate is heard (its sounds: gate.js): what it does by its events (sim/gateattacks.js, gateguns.js, gatebody.js), and what goes on
// between them by how it stands, frame by frame. What is for a wingman is as loud as it is near.
import { Quaternion, Vector3 } from 'three';
import { ATTACKS } from '../sim/gateattacks.js';
import { THROWN } from '../sim/gatebroken.js';
import { changeOf, thrownOff } from '../sim/gatebody.js';
import { deadArc } from '../sim/gateheart.js';
import { FIRE, lasts, wallAt } from '../sim/gateshapes.js';
import { STRAY, seatOf } from '../sim/gatestray.js';
import { PARTS } from '../gen/warships/gate/body.js';
import { forwardOf, upOf } from '../sim/flight.js';
import { BED, ENDS } from './gate.js';

const LEAST = 0.35;                      // how loud, at the least, a warning of something meant for you is…
const POINTS = 0.6;                      // …and what only says which side
const THERE = Object.freeze({ least: 0.5 }); // a change of it, wherever you are
const SIDE = 300;                        // units off you that a sound is put which only says which side
const OPEN = 0.5, SOON = 0.3;            // seconds from one call of the wall's open side to the next, and from its sign to the first
const STILL = 0.6;                       // seconds of nothing between its end and the one blow as it stands open
const HUSK = 9;                          // seconds between two groans of its dead ring
const SHE = 'the ship it threw';         // whose sounds hers are: she comes on through a change of stage, and stops only with the Gate dead
/** What each change of stage sounds like, by the stage it ends in. */
const CHANGES = { 2: 'gateWakes', 3: 'gateUnfolds', 4: 'gateBreaks', 5: 'gateBares' };
const PLAIN = { lid: 'gateSignLid', hollow: 'gateSignHollow', filled: 'gateSignFilled', face: 'gateSignDoor', war: 'gateSignWar', slot: 'gateSignFuses', wheel: 'gateSignStar', rope: 'gateSignRope', cut: 'gateSignBlade', ship: 'gateSignThreads', geysers: 'gateSignKnocks', petals: 'gateSignPetals', whole: 'gateSignWhole' };

const _at = new Vector3(), _fwd = new Vector3(), _to = new Vector3(), _turn = new Quaternion(), _wall = {};
const TAU = Math.PI * 2, clamp = (x, least, most) => Math.min(most, Math.max(least, x));

/** From `who` to the wall `f`'s open slice as it will be when it comes by them, into `out`: nothing in it, or as it has gone by. Whether it is still to come. */
export function toOpen(f, who, out) {
  out.copy(who.position).sub(f.at).applyQuaternion(_turn.copy(f.turn).conjugate());
  const { x, y } = out, far = -out.z, r = Math.hypot(x, y), { warns, from, speed, turns, open } = FIRE.wall;
  if (wallAt(f.t, _wall).ahead > far) return false;
  const a = turns * (warns + Math.max(0, far - from) / speed), off = Math.atan2(y, x) - a, most = Math.max(r, 200);
  if (r > 20 && Math.abs(off - TAU * Math.round(off / TAU)) < 0.7 * open) out.set(0, 0, 0);
  else out.set(Math.cos(a) * most - x, Math.sin(a) * most - y, 0).applyQuaternion(f.turn);
  return true;
}
/** The way the arms of pinwheel `f` go by point `at`, into `out`: they turn about its axis as its ring does. */
export const armsGo = (f, at, out) => out.set(0, 0, 1).applyQuaternion(f.turn).cross(_to.copy(at).sub(f.at)).normalize();

/** `heard` is createHearing's. `told(ev, sim)`: a 'greatgate' event heard; `ends(ev, sim)`, its hull gone; `listen(sim)`, every frame: how it stands. */
export function createGateEar(audio, heard) {
  let was = null, whole = null, husk = null, torn = [], next = { bed: 0, open: 0, husk: 0 };
  let last = null; // the blow still to come once it is dead: `{ sim, at, pos }`
  let lit = 0;     // sheets of its fire heard so far
  const shut = new WeakSet(); // the fires whose door was heard to shut
  const burning = []; // its sheets of fire still heard, `{ fire, id }`: each is over as its fire is, and not before, whatever the Gate does meanwhile
  const at = (f, id, place = f.at) => heard(place, { least: f.who?.wing ? 0 : LEAST, of: id });

  /** Seconds till what comes at whoever fire `f` is for is by them. */
  function due(f) {
    const far = Math.max(0, _to.copy(f.who.flight.position).sub(f.at).dot(forwardOf(f.turn, _fwd)));
    const late = f.kind === 'face' ? ATTACKS.door.late(far) - FIRE.face.warns : f.kind === 'wheel' ? ATTACKS.cartwheel.late(far) - FIRE.wheel.warns : f.kind === 'ship' ? 0.45 + far / THROWN.pace : 0.12 + far / ATTACKS.spring.pace;
    return clamp(late, 0.4, 3.5);
  }
  const SIGN = {
    wall(f, id) { audio.gateSignWall(FIRE.wall.warns, at(f, id)); next.open = 0; },
    arms(f, id, { player }) { // from the side its arms come from
      if (f.who !== player) { audio.gateSignWheel(FIRE.arms.warns, at(f, id)); return; }
      _at.copy(player.flight.position).addScaledVector(armsGo(f, player.flight.position, _fwd), -SIDE);
      audio.gateSignWheel(FIRE.arms.warns, heard(_at, { least: POINTS, of: id }));
    },
    mill(f, id) { // from where each of the two will stand
      audio.gateSignStones(FIRE.mill.warns, 0, at(f, id));
      audio.gateSignStones(FIRE.mill.warns, 1, at(f, id, _at.copy(f.at).addScaledVector(forwardOf(f.turn, _fwd), f.wide)));
    },
    lane(f, id, { boss }) { // from its heart, and from the wreck it goes for
      audio.gateSignLeap(FIRE.lane.warns, at(f, id));
      if (f.wreck !== null) audio.gateWreckAnswers(FIRE.lane.warns, at(f, id, deadArc(boss.ai, f.wreck, _at)));
    },
  };
  const rush = (weight) => (f, id) => audio.gateRush(due(f), weight, at(f, id));
  /** What sounds for as long as fire `f` burns: its id. */
  const sheet = (f) => { const id = `fire ${++lit}`; burning.push({ fire: f, id }); return id; };
  const burns = (seconds, high) => (f) => audio.gateFire(seconds, high, at(f, sheet(f)));
  const FIRES = {
    wall: burns(2.6, 0), arms: burns(FIRE.arms.ends - FIRE.arms.warns, 0.25), lid: burns(FIRE.lid.falls + FIRE.lid.closes, 0.45),
    hollow: burns(lasts('hollow') - FIRE.hollow.warns, 1), filled: burns(lasts('filled') - FIRE.filled.warns, 0), petals: burns(FIRE.petals.ends - FIRE.petals.warns, 0.8),
    face: rush(0.8), wheel: rush(1), lane: rush(0),
    ship(f) { audio.gateRush(due(f), 0.7, at(f, SHE)); audio.gateBattery(due(f) + 0.5, 0, at(f, SHE)); },
    war: (f) => audio.gateBattery(FIRE.war.ends - FIRE.war.warns, 0, at(f, sheet(f))), slot: (f) => audio.gateBattery(FIRE.slot.ends - FIRE.slot.warns, 1, at(f, sheet(f))),
    rope: (f, id) => audio.gateWrings(FIRE.rope.wrings, at(f, id)), cut: (f) => audio.gateSlash(at(f, sheet(f))), mill: (f) => audio.gateClaps(FIRE.mill.shuts, at(f, sheet(f))),
    geysers: (f, id) => audio.gateSpouts(FIRE.geysers.many, FIRE.geysers.every, at(f, id)),
    whole: (f, id) => audio.gateIsWhole(FIRE.whole.shut - FIRE.whole.warns, FIRE.whole.bursts - FIRE.whole.warns, at(f, id)),
  };
  const HEARD = {
    sign(ev, sim) {
      const f = sim.boss?.ai.act?.fire;
      if (f?.kind !== ev.kind) return;
      if (SIGN[ev.kind]) SIGN[ev.kind](f, ev.id, sim); else audio[PLAIN[ev.kind]](FIRE[ev.kind].warns, at(f, ev.id));
    },
    fires(ev, sim) {
      const f = sim.boss?.ai.fire.findLast((o) => o.kind === ev.kind && o.burning);
      if (f) FIRES[ev.kind](f, ev.id);
    },
    change(ev, { boss }) { // whatever it was at is off, but for what it had let go
      audio.cut(ev.id);
      next.bed = 0;
      if (boss) audio[CHANGES[ev.stage]](changeOf(ev.stage - 1), heard(boss.flight.position, { ...THERE, of: ev.id }));
    },
    homing: (ev) => audio.gateStrayTurns(STRAY.lights, heard(ev.pos, { least: LEAST, of: ev.id })),
    gun: (ev) => audio.gateGun(heard(ev.pos)),
    dies: (ev) => audio.gateShipDies(THROWN.burns, heard(ev.pos)),
    open(ev, sim) { if (last?.sim === sim) last.pos = ev.pos; },
  };

  /** What was shot off it since the last frame: what died with its ring, or went with a ship it threw, was not. */
  function tears(boss) {
    const { ai } = boss, { gaps } = ai;
    for (let n = 0; n < gaps.length; n++) {
      const { state } = gaps[n], { arc } = PARTS[n];
      if (torn[n] === 'whole' && state !== 'whole' && ai.husk === husk && !(arc !== undefined && thrownOff(ai, arc))) audio.gateTears(heard(seatOf(boss, n, _at, _turn), { least: 0.2 }));
      torn[n] = state;
    }
    husk = ai.husk;
  }
  /** Each sheet of fire that is out is heard no more: all of them, with it gone. */
  function outs(fires) {
    for (let k = burning.length - 1; k >= 0; k--) {
      if (fires?.includes(burning[k].fire)) continue;
      audio.cut(burning[k].id);
      burning.splice(k, 1);
    }
  }
  /** The side wall `f`, coming at you, is open to, called till it is by. */
  function opens(f, { player, time }) {
    if (f.t <= SOON || time < next.open || !toOpen(f, player.flight, _at)) return;
    next.open = time + OPEN;
    const off = _at.length(), up = off > 0 ? (_at.dot(upOf(player.flight.quaternion, _fwd)) / off) * Math.min(1, off / 200) : 0;
    audio.gateOpenSide(up, heard(_at.add(player.flight.position), { least: POINTS }));
  }
  return {
    told: (ev, sim) => { HEARD[ev.what]?.(ev, sim); },
    ends(ev, sim) {
      last = { sim, at: sim.time + ENDS + STILL, pos: ev.pos };
      audio.gateDies(heard(ev.pos, THERE));
    },
    listen(sim) {
      const boss = sim.boss?.role === 'greatgate' ? sim.boss : null;
      if (boss !== was) {
        if (was) audio.cut(SHE);
        [was, whole, husk, torn] = [boss, null, null, []];
        next = { bed: 0, open: 0, husk: 0 };
      }
      outs(boss?.ai.fire);
      if (last && (last.sim !== sim || sim.time >= last.at)) {
        if (last.sim === sim) audio.gateStands(heard(last.pos, THERE));
        last = null;
      }
      if (!boss || !sim.player.alive) return;
      const { ai } = boss, { time } = sim, place = boss.flight.position;
      tears(boss);
      for (const f of ai.fire) {
        if (f.kind === 'wall' && f.who === sim.player) opens(f, sim);
        else if (f.kind === 'face' && f.door < 0.5 && !shut.has(f)) { shut.add(f); audio.gateShuts(at(f, boss.id, place)); }
      }
      if (ai.whole !== whole) { whole = ai.whole; if (whole === 'due') audio.gateLast(heard(place, { least: 0.7, of: boss.id })); }
      if (time >= next.bed) { next.bed = time + BED; audio.gateBed(ai.change === null ? ai.at : Math.min(5, ai.at + 1), heard(place, { ...THERE, of: boss.id })); }
      if (ai.husk && time >= next.husk) { if (next.husk > 0) audio.gateHusk(heard(ai.husk.flight.position, { least: 0.3, of: boss.id })); next.husk = time + HUSK; }
    },
  };
}
