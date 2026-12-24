// The raiders a sector is known to bring, so their ships are built in the jump and not as they come (kitbuild.js
// wantRaiders): its waves, an escort's attackers, a landing's dropships, a raided capital's scramble and a battle's
// fleets.
import { BATTLE_ESCORT } from '../sim/battle.js';
import { FOLLOWER, HIVE_FOLLOWER, HIVE_SCRAMBLE, SCRAMBLE } from '../sim/capitalraid.js';
import { FLEET, JOBS } from '../sim/fleetjobs.js';
import { SIDE_IDS } from '../sim/sides.js';

/** `{ role, side, host }` of each kind `sim`'s sector brings, `opened` the events its first step gave (no side: its holder's; `host`: who built what the Bloom flies). */
export function raidersAhead(sim, opened) {
  const groups = [...sim.waves.flat(), ...(sim.mission?.attacks ?? []).flatMap((a) => a.groups)];
  groups.push({ role: 'dart' }); // a carrier's fighters, and what a relay calls
  if (sim.landing) groups.push({ role: 'dropship' });
  for (const ev of opened) {
    if (ev.type === 'battleOpen') {
      const roles = new Set([...Object.keys(FLEET).flatMap((job) => JOBS[job]), ...BATTLE_ESCORT].map((s) => s.role));
      for (const side of SIDE_IDS) for (const role of roles) groups.push({ role, side });
    } else if (ev.type === 'capitalRaid') {
      const living = ev.side === 'bloom', host = SIDE_IDS.find((id) => id !== sim.ship.side); // the Bloom's fusions are your rival's ships (world.js openRaid)
      for (const g of living ? [...HIVE_SCRAMBLE.flat(), HIVE_FOLLOWER] : [...SCRAMBLE.flat(), FOLLOWER]) groups.push({ role: g.role, side: ev.side, ...(g.fusion && { host }) });
    }
  }
  return groups;
}
