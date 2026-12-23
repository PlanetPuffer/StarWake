// Your side's capital in squadron sectors (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §3 and
// "Built: PR 4"): when a route card holds it, the numbers of its cover (its point-defence turrets firing for you near
// its hull), how its allies come and go, and when your Bastion's bay doors stand open. The world flies it (see world.js); the run draws the cards (see run.js).
// Pure: every draw is from the stream it is handed.
import { RAIDED } from './capitalraid.js';
import { hullGap, nearHull } from './boss.js';
import { arriving } from './hyperspace.js';
import { hostile } from './sides.js';
import { MAX_WING } from './wing.js';
import { isSquadron } from './sectormix.js';

/**
 * A squadron card holds your side's capital with these odds, by its role: a defence of your own space more often than
 * an attack into the rival's (it holds your line; an attack goes out ahead of it). With the line in the middle about
 * 72% of squadron sectors (the hangar command design, §5: the bay is the one place for orders).
 */
export const YOUR_CAPITAL_ODDS = Object.freeze({ defence: 0.85, attack: 0.6 });

/**
 * Whether a route card of `mix` (see sectormix.js) for a pilot of `side` holds your side's capital, and whose: its
 * design (see capitalraid.js RAIDED: a Bloom pilot's is the Hive-ark), or null. Only a squadron's, never a planet's (a planet sector's legs are
 * separate sims, and its space leg is one wave), only for a side with a capital, with YOUR_CAPITAL_ODDS of its role,
 * from `rng`, always one draw, so one card's never shifts another's.
 */
export function yourCapital(rng, { side, mix, planet }) {
  const roll = rng.next();
  if (!isSquadron(mix) || planet || !RAIDED[side]) return null;
  return roll < YOUR_CAPITAL_ODDS[mix.role] ? RAIDED[side] : null;
}

/** Your capital lies broadside this far ahead of you as the sector opens, already there: it holds the line you jump to. */
export const YOURS_AHEAD = 450;

/**
 * Its cover: each point-defence mount (and a Bastion's terrace mount), and a gun in each bay's mouth facing out of it,
 * fires a bolt of your side's kind every COVER_EVERY at the nearest enemy within COVER_REACH of it, inside COVER_CONE
 * of the way it faces, with no hull in the way, led, of COVER_DAMAGE grown as the wing's guns are (see wing.js
 * wingGrowth). With none to fire at, a gun looks again after COVER_IDLE. It reaches only the space near its hull: a
 * fight a few hundred off it is yours. The bay guns keep the bays' mouths clear: a Bastion's mounts all face up or
 * down and its terraces shade its bays, so none of them sees a ship waiting off a bay (see the camping test).
 */
export const COVER_REACH = 250;
export const COVER_EVERY = 0.9;
export const COVER_DAMAGE = 6;
export const COVER_CONE = (80 * Math.PI) / 180;
export const COVER_IDLE = 0.25;

/** An enemy this near a capital's hull puts it at battle stations (see render/capitallife.js). */
export const STATION_RANGE = 200;
/** Whether ship `e` is an enemy of `cap`'s to count: alive, here, no part or mount, of a hostile side. */
export const threatens = (cap, e) => e.alive && !arriving(e) && !e.mount && hostile(cap.side, e.side);

/** Whether `e` is an enemy of `cap`'s within STATION_RANGE of its hull. */
const atStations = (cap, e) => threatens(cap, e) && nearHull(cap, e.flight.position, STATION_RANGE) && hullGap(cap, e.flight.position) <= STATION_RANGE;

/**
 * Whether no enemy is within STATION_RANGE of `cap`'s hull: what holds your Bastion's bay doors open in a squadron
 * sector (the living capitals design, §5.4), by the test that calls the ship to battle stations.
 */
export function clearOfEnemies(cap, sim) {
  for (const e of sim.enemies) if (atStations(cap, e)) return false;
  for (const w of sim.wing) if (atStations(cap, w)) return false;
  return !atStations(cap, sim.player);
}

/** A General's extra squad (ranks.js `extraSquads`): this many allies held aboard, each launched in place of one lost. */
export const SQUAD = 2;

/** `mix` with your capital `design` in it (null: `mix` as it is). */
export const withCapital = (mix, design) => (design ? { ...mix, capital: design } : mix);

/** The design of your side's capital in a sector of `mix` (null: none, a sim with no run), or null. */
export const capitalOf = (mix) => (isSquadron(mix) ? mix.capital ?? null : null);

/** The call for every hurt ship takes each under this share of its hull (the hangar command design, §2). */
export const CALL_HOME = 0.7;
/** A repair aboard with the crews hurried (in place of capitalraid.js REPAIR_TIME). */
export const HURRIED_REPAIR = 4;

/** The bay lists so many of your wing: a whole one, and a downed pilot's pod. */
export const ROWS_MOST = MAX_WING + 1;
const NO_RESCUE = Object.freeze({ pods: [], canFetch: () => null });
/** A pod's state (rescue.js) in its row. */
const POD_STATES = Object.freeze({ adrift: 'pod adrift', called: 'fetching', aboard: 'pod aboard', home: 'safe' });

/**
 * Your wing as the bay lists it, a row each in the order they first flew: `roll` (each place's latest ship), `wing` (the
 * live wing), `stowed` (aboard: `{ spec, ship, repair }`), `bays` (whether one stands) and `callable(w)`; `rescue`, the pods of your downed and whether a shuttle may go for one's (rescue.js: `{ pods, canFetch(id) }`). A row is its
 * `key` (its place), `id`, `callsign`, `tier` (a mate's record, or 'elite'; '' for a plain wingman), `hull` (a share),
 * `state` ('fighting', 'coming home', 'aboard' with the `seconds` left, 'no bay' for one hurt with nowhere to go, 'away'
 * pulling out, 'down', or of a downed one's pod 'pod adrift', 'fetching', 'pod aboard' or 'safe') and `act` ('call', 'stay',
 * 'fetch' or null). A ship on a timer (a beacon's, an ability's) has no act, and
 * no row once gone. At most ROWS_MOST: past that, those with nothing left to do for them give way, the first flown first,
 * then the last of the pods, which has its row as another's is settled.
 */
export function homeRows(roll, wing, stowed, bays, callable, rescue = NO_RESCUE) {
  const rows = [];
  roll.forEach((w, key) => {
    const aboard = stowed.find((s) => s.spec === w.spec);
    const flies = !aboard && w.alive && !w.fusion && wing.includes(w);
    const timed = w.beacon || Boolean(w.called);
    if (!aboard && !flies && timed) return;
    const share = aboard || flies ? Math.max(0, w.dmg.hull) / w.dmg.hullMax : 0;
    const pod = rescue.pods.find((p) => p.ship === w.id);
    let state = POD_STATES[pod?.state] ?? 'down', act = pod && rescue.canFetch(w.id) ? 'fetch' : null;
    if (aboard) state = 'aboard';
    else if (flies && w.dock) {
      state = 'coming home';
      if (w.dock.phase === 'approach') act = 'stay';
    } else if (flies && w.taken?.turned) state = 'turned';
    else if (flies) {
      state = w.leaving ? 'away' : !bays && !timed && share < CALL_HOME ? 'no bay' : 'fighting';
      if (callable(w)) act = 'call';
    }
    rows.push({ key, id: w.id, callsign: w.callsign, tier: w.mate?.tier ?? (w.kit ? 'elite' : ''), hull: share, state, ...(aboard ? { seconds: Math.ceil(aboard.repair) } : {}), act });
  });
  const over = (goes) => rows.length > ROWS_MOST && goes >= 0 && rows.splice(goes, 1);
  while (over(rows.findIndex((r) => r.state === 'down' || r.state === 'safe')));
  while (over(rows.findLastIndex((r) => r.state === 'pod adrift')));
  return rows;
}
