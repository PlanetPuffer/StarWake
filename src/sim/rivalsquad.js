// A rival flight's one mind in the sim (the squadron duel design, §3): builds squad.js's view of the fight from the
// sim and puts its orders on the flight's ships, where wing.js rivalThink reads them (`ship.order`): whom to go for,
// whether to leave you alone, and pulling out. It reads the sim and writes only its own ships; the world says when one
// is shot down or downs one of yours, and takes away those that jump.
import { DODGE } from './wing.js';
import { Vector3 } from 'three';
import { createSide, fallingBack, gain, lose, recover, stepSide } from './squad.js';
import { arriving } from './hyperspace.js';
import { swornFoe } from './ai.js';

/** The flight of rival ships `ships`, the leader first. */
export const createRivalSquad = (ships) => ({ ships, side: createSide(ships.map((e) => e.id)) });

/** A pilot falling back (see squad.js) makes for this far behind the middle of those of theirs still fighting. */
const RALLY_BEHIND = 200;
const _friends = new Vector3(), _foes = new Vector3();
const _own = [], _other = []; // gathered afresh for each pilot falling back

/** The middle of `ships` into `out`, or `alone` with none. */
function middle(ships, alone, out) {
  if (ships.length === 0) return out.copy(alone);
  out.set(0, 0, 0);
  for (const s of ships) out.add(s.flight.position);
  return out.divideScalar(ships.length);
}

/** Where `ship`, falling back, makes for, into `out`: behind its `friends` still fighting, on the far side from their `foes`. */
export function rallyPoint(ship, friends, foes, out) {
  middle(friends, ship.flight.position, _friends);
  middle(foes, _friends, _foes);
  out.copy(_friends).sub(_foes);
  if (out.lengthSq() < 1e-6) out.set(0, 0, 1);
  return out.setLength(RALLY_BEHIND).add(_friends);
}

/** Whether `e` still flies for its flight: not turned, fused or taken, nor on terms of their own with you (parley.js). */
const own = (e) => e.alive && !arriving(e) && e.side === e.pilot.side && !e.fusion && !e.taken && !e.friendly && !e.terms;

/**
 * A step of `squad` in `sim`: its orders on its ships. Returns `{ pulled, broke, gone }`: the ships that began to pull
 * out or fall back hurt, whether the flight broke this step, and those that jump away now.
 */
export function stepRivalSquad(squad, sim, dt) {
  const p = sim.player, members = [], yours = [];
  for (const e of squad.ships) {
    if (e.order) e.order = null;
    e.rally = null;
    if (!own(e)) continue;
    const { hitAt, hurtBy, habit } = e.flying, foe = swornFoe(e, sim);
    members.push({
      id: e.id, pos: e.flight.position, hull: e.dmg.hull / e.dmg.hullMax, stubborn: habit === 'stubborn' || Boolean(e.pilot.sworn), hunter: habit === 'hunter', ...(foe ? { sworn: foe.id } : {}),
      hitByYou: hurtBy === p.id && sim.time - hitAt <= DODGE.hit, chaser: hurtBy,
    });
  }
  if (members.length === 0) return { pulled: [], broke: false, gone: [] };
  for (const w of sim.wing) {
    if (w.alive && w.side === p.side && !w.leaving && !w.rally && !arriving(w)) yours.push({ id: w.id, pos: w.flight.position, health: (w.dmg.hull + w.dmg.shield) / (w.dmg.hullMax + w.dmg.shieldMax) });
  }
  const out = stepSide(squad.side, { members, yours, you: { id: p.id, pos: p.flight.position, seen: p.alive && !p.unseen } }, dt);
  const ship = (id) => squad.ships.find((e) => e.id === id);
  for (const [id, o] of out.orders) {
    const e = ship(id);
    if (o.back) { // behind their own, holding fire (see wing.js)
      _own.length = _other.length = 0;
      for (const x of squad.ships) if (own(x) && !squad.side.leaving.has(x.id) && !fallingBack(squad.side, x.id)) _own.push(x);
      if (p.alive) _other.push(p);
      for (const w of sim.wing) if (w.alive && w.side === p.side) _other.push(w);
      e.rally = rallyPoint(e, _own, _other, e.rallyAt ??= new Vector3());
      e.pilot.breakT = squad.side.fallen.get(id).left; // one clock for both: stunned or not, fire is held as long as they are back
      recover(squad.side, e.dmg, dt);
      continue;
    }
    if (o.leave !== undefined) { // turned away, holding fire, till they jump
      if (!(e.pilot.breakT > 0)) e.pilot.shaken = true; // pulling out as of now: they may ask for quarter (parley.js)
      Object.assign(e.pilot, { broke: true, breakT: o.leave });
      continue;
    }
    const quarry = o.quarry === undefined ? null : o.quarry === p.id ? p : sim.wing.find((w) => w.id === o.quarry) ?? null;
    e.order = { quarry, spare: o.spare === true, on: o.quarry !== undefined && o.quarry === out.focus ? quarry.callsign : null };
  }
  for (const id of squad.side.fallen.keys()) if (!fallingBack(squad.side, id) && !squad.side.leaving.has(id)) ship(id).pilot.breakT = 0; // in again
  return { pulled: [...out.fell, ...out.pulled].map(ship), broke: out.broke, gone: out.gone.map(ship) }; // one falling back is told as one pulling out, their `rally` set
}

/** Rival ship `e` is shot down: its flight, if it has one of `squads`, loses the nerve. */
export function squadLost(squads, e) {
  for (const s of squads) if (s.ships.includes(e)) lose(s.side, e.id);
}

/** The ship of id `id` has downed one of yours: its flight, if it has one of `squads`, gets nerve back. */
export function squadScored(squads, id) {
  for (const s of squads) if (s.ships.some((e) => e.id === id)) gain(s.side);
}
