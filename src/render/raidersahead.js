// The raiders a sector is known to bring, so their ships are built in the jump and not as they come (kitbuild.js
// wantRaiders): its waves, an escort's attackers, the standoff's rogues, a landing's dropships, all that attacks your base, a raided capital's scramble, a sky fortress's launches, a battle's
// fleets, a distress call's freighter and your capital's rescue shuttle.
import { BATTLE_ESCORT } from '../sim/battle.js';
import { FOLLOWER, HIVE_FOLLOWER, HIVE_SCRAMBLE, NAVY, SCRAMBLE } from '../sim/capitalraid.js';
import { FLEET, JOBS } from '../sim/fleetjobs.js';
import { SIDE_IDS } from '../sim/sides.js';

/** The role a group of `side`'s flies, its own warship for 'navy'. */
const roleOf = (role, side) => (role === 'navy' ? NAVY[side] : role);

/** `{ role, side, host }` of each kind `sim`'s sector brings, `opened` the events its first step gave (no side: its holder's; `host`: who built what the Bloom flies). */
export function raidersAhead(sim, opened) {
  const groups = [...sim.waves.flat(), ...(sim.mission?.attacks ?? []).flatMap((a) => a.groups)];
  for (const { groups: strike } of sim.mission?.strikes ?? []) for (const g of strike) groups.push({ role: g.role, side: 'rogue' }); // the standoff's
  groups.push({ role: 'dart' }); // a carrier's fighters, and what a relay calls
  for (const { role, side } of sim.enemies) if (role === 'relay') groups.push({ role, side });
  if (sim.station?.role === 'station') groups.push({ role: 'station', side: sim.ship.side ?? 'compact' }); // the one you hold
  if (sim.fort) for (const role of sim.fort.brings) groups.push({ role, side: sim.fort.side }); // a sky fortress's launches
  if (sim.home) groups.push({ role: 'courier', side: sim.ship.side }); // your capital's rescue shuttle
  if (sim.distress) groups.push({ role: 'freighter' }); // a distress call's (a convoy's are there as the sector opens)
  if (sim.landing) groups.push({ role: 'dropship' }, { role: 'burner', side: sim.raiders });
  if (sim.groundFight) for (const what of sim.groundFight.brings) groups.push({ side: sim.groundFight.by, ...what });
  for (const ev of opened) {
    if (ev.type === 'battleOpen') {
      const roles = new Set([...Object.keys(FLEET).flatMap((job) => JOBS[job]), ...BATTLE_ESCORT].map((s) => s.role));
      for (const side of SIDE_IDS) for (const role of roles) groups.push({ role: roleOf(role, side), side });
    } else if (ev.type === 'capitalRaid') {
      const living = ev.side === 'bloom', host = SIDE_IDS.find((id) => id !== sim.ship.side); // the Bloom's fusions are your rival's ships (world.js openRaid)
      for (const g of living ? [...HIVE_SCRAMBLE.flat(), HIVE_FOLLOWER] : [...SCRAMBLE.flat(), FOLLOWER]) groups.push({ role: roleOf(g.role, ev.side), side: ev.side, ...(g.fusion && { host }) });
    }
  }
  return groups;
}
