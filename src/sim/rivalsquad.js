// A rival flight's one mind in the sim (the squadron duel design, §3): builds squad.js's view of the fight from the
// sim and puts its orders on the flight's ships, where wing.js rivalThink reads them (`ship.order`): whom to go for,
// whether to leave you alone, and pulling out. It reads the sim and writes only its own ships; the world says when one
// is shot down or downs one of yours, and takes away those that jump.
import { DODGE } from './wing.js';
import { createSide, gain, lose, stepSide } from './squad.js';
import { arriving } from './hyperspace.js';
import { swornFoe } from './ai.js';

/** The flight of rival ships `ships`, the leader first. */
export const createRivalSquad = (ships) => ({ ships, side: createSide(ships.map((e) => e.id)) });

/** Whether `e` still flies for its flight: not turned, fused or taken, nor on terms of their own with you (parley.js). */
const own = (e) => e.alive && !arriving(e) && e.side === e.pilot.side && !e.fusion && !e.taken && !e.friendly && !e.terms;

/**
 * A step of `squad` in `sim`: its orders on its ships. Returns `{ pulled, broke, gone }`: the ships that began to pull
 * out hurt, whether the flight broke this step, and those that jump away now.
 */
export function stepRivalSquad(squad, sim, dt) {
  const p = sim.player, members = [], yours = [];
  for (const e of squad.ships) {
    if (e.order) e.order = null;
    if (!own(e)) continue;
    const { hitAt, hurtBy, habit } = e.flying, foe = swornFoe(e, sim);
    members.push({
      id: e.id, pos: e.flight.position, hull: e.dmg.hull / e.dmg.hullMax, stubborn: habit === 'stubborn' || Boolean(e.pilot.sworn), hunter: habit === 'hunter', ...(foe ? { sworn: foe.id } : {}),
      hitByYou: hurtBy === p.id && sim.time - hitAt <= DODGE.hit, chaser: hurtBy,
    });
  }
  if (members.length === 0) return { pulled: [], broke: false, gone: [] };
  for (const w of sim.wing) {
    if (w.alive && w.side === p.side && !w.leaving && !arriving(w)) yours.push({ id: w.id, pos: w.flight.position, health: (w.dmg.hull + w.dmg.shield) / (w.dmg.hullMax + w.dmg.shieldMax) });
  }
  const out = stepSide(squad.side, { members, yours, you: { id: p.id, pos: p.flight.position, seen: p.alive && !p.unseen } }, dt);
  const ship = (id) => squad.ships.find((e) => e.id === id);
  for (const [id, o] of out.orders) {
    const e = ship(id);
    if (o.leave !== undefined) { // turned away, holding fire, till they jump
      if (!(e.pilot.breakT > 0)) e.pilot.shaken = true; // pulling out as of now: they may ask for quarter (parley.js)
      Object.assign(e.pilot, { broke: true, breakT: o.leave });
      continue;
    }
    const quarry = o.quarry === undefined ? null : o.quarry === p.id ? p : sim.wing.find((w) => w.id === o.quarry) ?? null;
    e.order = { quarry, spare: o.spare === true, on: o.quarry !== undefined && o.quarry === out.focus ? quarry.callsign : null };
  }
  return { pulled: out.pulled.map(ship), broke: out.broke, gone: out.gone.map(ship) };
}

/** Rival ship `e` is shot down: its flight, if it has one of `squads`, loses the nerve. */
export function squadLost(squads, e) {
  for (const s of squads) if (s.ships.includes(e)) lose(s.side, e.id);
}

/** The ship of id `id` has downed one of yours: its flight, if it has one of `squads`, gets nerve back. */
export function squadScored(squads, id) {
  for (const s of squads) if (s.ships.some((e) => e.id === id)) gain(s.side);
}
