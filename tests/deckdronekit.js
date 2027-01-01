// The racks of the Compact's destroyer by themselves (deckdrones.test.js, deckdronebytes.js).
import { Quaternion, Vector3 } from 'three';
import { createRacks, letsOut } from '../src/sim/deckdrones.js';
import { DT } from './simkit.js';

/** A ship and its racks by themselves, all six let out at someone 260 off. */
export function sixOut() {
  const flight = () => ({ position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() }), mark = flight();
  mark.position.set(0, 60, 260);
  const ship = { id: 1, side: 'compact', flight: flight(), pieces: { list: [] }, plates: [], attacks: { racks: createRacks() } };
  for (const name of ['rack-r', 'rack-l']) ship.pieces.list.push({ name, off: false });
  const io = {
    shots: 0, draw: () => 0.5, close: () => true, glows() {}, leaves() {}, nearest: () => mark, clear: () => true, shoots() { io.shots++; },
    leads: (from, at, vel, speed, out) => out.copy(at), drone: (of, at, q) => ({ alive: true, stun: 0, flight: { position: at.clone(), quaternion: q.clone(), velocity: new Vector3() } }),
  };
  for (let i = 0; i < 2; i++) { letsOut.starts(ship, mark, io); while (!letsOut.step(ship, mark, DT, io)); }
  return { ship, io, out: ship.attacks.racks.list.flatMap((r) => r.out) };
}
