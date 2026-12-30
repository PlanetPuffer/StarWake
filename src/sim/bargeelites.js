// The prison barge's elites (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 5): two of the rogues' own, three from sector 8, out of
// her hatch side by side and away as a pair. Which ships they fly is drawn each time, each with an elite's hull and kit. They go for one ship
// together, whoever hits one of them has the other on their tail, and they keep by each other. bargewaves.js calls them out; ai.js
// flies each by its role, asking `pairMark` whom it is on and `straysFrom` whether it has to close up first.
import { fairGame, harmer, spend } from './bossquarry.js';
import { RIDES, callOut, createWave, rideOut, riding, row } from './bargehatch.js';

/** `many` of them (by the sector: [from it, so many]). One comes for whoever hit another of them within `covers` seconds; one over `keeps` from the first of them closes up on it, unless whom it is on is nearer than `on`. */
export const ELITES = Object.freeze({ many: Object.freeze([[1, 2], [8, 3]]), covers: 4, keeps: 320, on: 450 });

/** `mode` rest, opens, comes; `t` seconds into it; `who` they are called out for. */
export const createElites = () => ({ ...createWave(), mode: 'rest', t: 0, who: null });

/** They are called out for `mark`, `size` of them. */
export const callElites = (elites, mark, size) => Object.assign(callOut(elites, size), { mode: 'opens', t: 0, who: mark });

/** Her elites a step on: only their way out of her is hers. `io.elite(ship, pos)`: one of them. */
export function stepElites(ship, sim, dt, io, { told }) {
  const { elites } = ship.ai;
  if (elites.mode === 'rest') return;
  elites.t += dt;
  if (elites.mode === 'opens') {
    if (elites.t < RIDES.opens) return;
    Object.assign(elites, { mode: 'comes', t: 0 });
  }
  if (elites.out < elites.size && (elites.next -= dt) <= 0) {
    row(ship, sim, elites, elites.who, (i, pos) => Object.assign(io.elite(ship, pos), { pair: { wave: elites, boss: ship, by: -1, at: -Infinity } }));
    told(ship.ai, 'launch', elites.ships.at(-1).flight.position, null);
  }
  rideOut(ship, elites, dt);
  if (elites.out < elites.size || riding(elites)) return;
  spend(ship, 'elites');
  elites.mode = 'rest'; // they fly themselves from here
}

/** You or the wingman of id `id`, while an enemy may go for them; or null. */
function foeOf(id, sim) {
  if (sim.player.id === id) return sim.player.alive && !sim.player.unseen ? sim.player : null;
  for (const w of sim.wing) if (w.id === id) return fairGame(w, sim) ? w : null;
  return null;
}
/** Whom `ship`, one of them, goes for: whoever lately hit another of them; else whom the first of them does, who turns on whoever hurts the barge most, or picks as any rogue does. */
export function pairMark(ship, sim) {
  const { pair, ai } = ship;
  let first = null, last = sim.time - ELITES.covers, on = null;
  for (const s of pair.wave.ships) {
    if (!s.alive) continue;
    first ??= s;
    const by = s !== ship && s.pair.at > last ? foeOf(s.pair.by, sim) : null;
    if (by) [on, last] = [by, s.pair.at];
  }
  if (on) return on;
  return first !== null && first !== ship ? first.ai.quarry : harmer(pair.boss, sim) ?? ai.quarry;
}
/** The first of them, where `ship` is so far from it that it closes up before it goes on; or null. */
export function straysFrom(ship, sim) {
  const { pair: { wave }, ai: { quarry }, flight: { position } } = ship;
  for (const s of wave.ships) {
    if (!s.alive || s.mount) continue;
    if (s === ship || position.distanceTo(s.flight.position) < ELITES.keeps) return null;
    return position.distanceTo((quarry ?? sim.player).flight.position) < ELITES.on ? null : s;
  }
  return null;
}
