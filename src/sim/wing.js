// The wing: friendly ships on your side. A wingman flies a player ship in the ally livery and fights on its own, by
// the owner's rule: the enemy that last shot it first; else hunting the nearest fair enemy within its roam of you,
// your target counted nearer (a nudge, not an order); and only with nothing to fight, a loose spot on your wing.
// Each has a temperament (how far it roams, how soon it reconsiders, how long it holds a spot, its favourite spot),
// so no two act alike and none is glued to a station. In a squadron sector they wait for you and hunt by turns (see
// pairs.js and dutyOf). This module is pure: it plans an arrival from the wing's own
// stream and turns a picture of the fight into a wingman's controls. The world builds, flies, arms and hurts them.
import { Vector3 } from 'three';
import { SHIPS, SHARED_SHIPS } from './progress.js';
import {
  ALLY_RANGE, GUARD_TIME, JINK, JINK_CONE, JINK_RANGE, JINK_RATE, LOW_CLEARANCE, PILOT_BREAK, QUARRY_EVERY, avoidance, leadTarget, pickQuarry, pullUp, quarry, sideQuarry,
  steerToward,
} from './ai.js';
import { FACING_AWAY, facing, sound } from './targeting.js';
import { forwardOf, throttleFor } from './flight.js';
import { bodily, hullGap, hullPoint } from './boss.js';
import { warned } from './bossquarry.js';
import { inLane } from './broadside.js';
import { inTheWay } from './crescentcharge.js';
import { wayOutOf } from './organfront.js';
import { massFoe } from './droneswarm.js';
import { planKit } from './kits.js';
import { inSquad, leading } from './pairs.js';
import { AMBUSH_REACH } from './brood.js';
import { wayRound } from './warden.js';
import { GUARD_REACH as COVER_CAPITAL_REACH } from './fleetjobs.js';

export const MAX_WING = 4;            // wingmen out at once, whatever called them
export const WING_HULL = 80;          // a wingman's hull, whatever its ship…
export const WING_SHIELD = 40;        // …its shield…
export const WING_REGEN = 12;         // …recharging at this a second (a standard shield's rate, for 40 of its 50)…
export const WING_REGEN_DELAY = 3;    // …this long after the last hit
export const ELITE_WING_HULL = 1.5;   // an elite wingman's hull is this many times a plain one's
/** An elite's shield: its kit shield's capacity and regen at its level times this (a plain wingman's 40 to a standard shield's 50). */
export const ELITE_WING_SHIELD = 0.8;
const ELITE_ODDS = 0.25;              // an arrival is elite this often in sector 1…
const ELITE_ODDS_STEP = 0.05;         // …this much more often each sector after…
const ELITE_ODDS_MAX = 0.5;           // …up to this, reached at sector 6
/** A wingman's guns: bolts this many a second, of this damage, fired at an enemy this close inside this cone. */
export const WING_GUN = Object.freeze({ rate: 4, damage: 6, reach: 450, cone: (6 * Math.PI) / 180 });
export const ATTACKER_TIME = 3;       // a wingman turns on the enemy that hurt it within this long…
const ATTACKER_RANGE = 600;    // …while it is this close
export const NUDGE = 0.6;             // your target counts as this much as far away for a hunting wingman
export const CROWD = 1.25;            // an enemy another wingman is on counts as this much farther
const RESCUE = 0.8;            // an enemy on a freighter (a distress call's, a convoy's) counts as this much as far
export const LEASH = 300;             // past its roam plus this from you, a wingman drops its fight and comes back
export const MATE_ROAM = 0.5;         // a wingmate squadron mate (see squadron.js) hunts within this share of its roam
export const GUARD_REACH = 400;       // a guardian mate, with no one shooting at you, takes an enemy closing on you this near you
export const SWITCH = 0.7;            // a hunting wingman changes enemy only for one this much nearer (its weighted distance)
/** Temperament ranges: roam (how far from you it hunts), re-pick (how soon it reconsiders), linger (on a spot). */
export const TEMPER = Object.freeze({ roam: [500, 1000], repick: [0.4, 1], linger: [3, 8] });
/** The spots on your wing, in your ship's frame (forward is -z). */
const SPOTS = Object.freeze({ ahead: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], behind: [0, 0, 1], above: [0, 1, 0] });
const SPOT_IDS = Object.freeze(Object.keys(SPOTS));
const SPOT_RANGE = [40, 90];   // a spot is this far from you…
const MAW_STANDOFF = 220;             // with you in the Hive-ark's maw, the wing keeps its spots this far out of it, clear of its prows
const SPOT_LEAD = 0.6;                // …led by this many seconds of your velocity, so it banks and lags like a ship
const FAVOURITE = 0.5;                // the share of spot picks that take its favourite
const CALLSIGNS = Object.freeze(['WREN', 'DUSK', 'HALYARD', 'TEAL', 'KESTREL', 'EMBER', 'SLATE', 'MOTH', 'TALLOW', 'BRINE', 'FLINT', 'SORREL']);
const PASS_NEAR = 60;                 // a wingman this close to its enemy flies on past it…
const PASS_TIME = 1.5;                // …for this long, then turns back
const PASS_FAR = 250;                 // (or until this far out)
const KEEP_APART = 15;                // wingmen and you push apart this close
const CLOSE_MARGIN = 25;              // it closes on its enemy at this much over the enemy's speed
const BOOST_FAR = 350;                // it boosts toward an enemy or a spot this far off, nose on
const CLOSE_FAR = 120;                // your squadron's wing boosts to its spot from this far off: they keep on your shoulders
const BOOST_CONE = (25 * Math.PI) / 180;
const AVOID_WEIGHT = 1.5;
const COVER_REACH = 300;              // covering you, a wingman goes for an enemy this near you at most
const SPOT_REACH = 10;                // a spot is met this close, for the pull-up

const _a = new Vector3();
const _b = new Vector3();
const _aim = new Vector3();
const _rel = new Vector3();
const _desired = new Vector3();
const _avoid = new Vector3();
const _fwd = new Vector3();
const _spot = new Vector3();
const _bulk = [];
const _gun = { speed: 0, reach: 0 };
const _line = new Vector3();
const _across = new Vector3();
const _over = new Vector3();
const _up = new Vector3();
const _seek = new Vector3(), _round = new Vector3(), _post = new Vector3();

/**
 * An arrival of `count` wingmen from the wing's stream `rng`: each one's ship (evenly over SHARED_SHIPS), look (a seed for
 * its plan and paint), callsign and temperament. `taken` (`{ callsigns, spots }`) is what the wing already out
 * holds, so no two wingmen share a callsign or a favourite spot.
 */
export function planArrival(rng, count, taken = { callsigns: [], spots: [] }) {
  const callsigns = CALLSIGNS.filter((c) => !taken.callsigns.includes(c));
  const spots = SPOT_IDS.filter((s) => !taken.spots.includes(s));
  const out = [];
  for (let i = 0; i < count; i++) {
    const ship = SHARED_SHIPS[rng.int(0, SHARED_SHIPS.length - 1)];
    const look = rng.int(0, 0xffffffff);
    const callsign = callsigns.splice(rng.int(0, callsigns.length - 1), 1)[0];
    const spot = spots.splice(rng.int(0, spots.length - 1), 1)[0];
    const temper = {
      roam: rng.range(...TEMPER.roam), repick: rng.range(...TEMPER.repick), linger: rng.range(...TEMPER.linger), spot,
    };
    out.push({ ship, look, callsign, temper });
  }
  return out;
}

/**
 * A squadron mate's temperament (see squadron.js), drawn from their own stream `rng` as an anonymous wingman's is, their
 * favourite spot any: it is who they are, so they fly alike in every sector.
 */
export function mateTemper(rng) {
  return {
    roam: rng.range(...TEMPER.roam), repick: rng.range(...TEMPER.repick), linger: rng.range(...TEMPER.linger),
    spot: SPOT_IDS[rng.int(0, SPOT_IDS.length - 1)],
  };
}

/**
 * How often an arrival of allies is elite in `sector`: 1 in 4 in sector 1, rising to 1 in 2 by sector 6; `lift` (your
 * rank's, see ranks.js ALLY_ELITE_LIFT) raises the odds and their cap alike.
 */
export const eliteOdds = (sector, lift = 0) => Math.min(ELITE_ODDS_MAX, ELITE_ODDS + ELITE_ODDS_STEP * (sector - 1)) + lift;

/** How many elites an arrival of `count` wingmen brings: one elite for two, rounded up (so one for one, none for none). */
export const eliteCount = (count) => Math.ceil(count / 2);

/**
 * An arrival of allies, as every caller brings one: it rolls elite at eliteOdds(`sector`) from the wing's stream `rng`
 * (`elite`, true or false, overrides the roll but the roll is still drawn, so forcing shifts nothing), then plans
 * `count` wingmen (eliteCount of them for an elite arrival; see planArrival). Each spec carries `kit`: for an elite, its
 * kit from `kitRng` (the wing kits' own stream, so a kit never shifts a plain wingman's draws), else null. `lift` is your
 * rank's lift to the odds (see eliteOdds); it draws nothing. An elite that comes only of the lift (the roll falls between
 * the plain odds and the lifted ones) keeps the arrival's count, every wingman an elite: the owner's rule, so a rank's
 * elites add to the wing rather than halve it (the rank perks design, "Built"). A forced elite arrival halves.
 * `regulars` (a Colonel's capital's allies, see ranks.js `squadTier`) makes every wingman an elite and keeps the count,
 * the roll still drawn. `open`: the new primaries an elite's kit may take (kits.js gunsAtRank of your rank; see planKit),
 * whose two draws on the kits' stream shift the kits after it.
 */
export function planWing(rng, kitRng, count, sector, taken, elite = null, lift = 0, regulars = false, open = []) {
  const roll = rng.next();
  const isElite = regulars || (elite ?? roll < eliteOdds(sector, lift));
  const halved = !regulars && isElite && (elite !== null || roll < eliteOdds(sector));
  return planArrival(rng, halved ? eliteCount(count) : count, taken).map((s) => ({ ...s, kit: isElite ? planKit(kitRng, 'wingman', null, open) : null }));
}

/** The wing's growth with the sector: half the enemies' (`k`, a difficulty multiplier), so 1 stays 1. */
export const wingGrowth = (k) => 1 + (k - 1) / 2;

/** A wingman's flight multipliers: its ship's (see progress.js SHIPS), not your upgrades, so no Afterburner. */
export const wingShip = (shipId) => {
  const s = SHIPS[shipId];
  return { speed: s.speed, turn: s.turn, boost: s.boost, boostSpeed: 1, boostRefill: 1 };
};

/** A wingman's mind at arrival: what it is doing, and when it next reconsiders. */
export const createMind = () => ({ doing: 'escort', foe: null, think: 0, spot: null, range: 0, linger: 0, pass: 0, duty: null });

/**
 * Whom the wing flies with: an escort's convoy (the first of its freighters still out, see escort.js) while it is
 * out, a defend's station (see defend.js) while it stands, else you. In an escort or a defend the wing guards its
 * charge (see guardThink), whoever its wingmen are: the sector's kind decides it.
 */
export const homeOf = (sim) => sim.freighters.find((f) => f.alive && f.convoy !== undefined) ?? (sim.station?.alive ? sim.station : sim.player);
/** …and `w` of it: the old guard with you alone (see guardianThink). */
const chargeOf = (w, sim) => (w.guard ? sim.player : homeOf(sim));
/** In an escort a wingman's station is this far off the convoy freighter's hull (its spot, out past the radius)… */
export const CONVOY_STATION = 30;
/** …and it engages only an enemy this close to a freighter of the convoy… */
export const CONVOY_GUARD = 220;
/** …and to itself: what comes at its charge near it (a convoy's or a station's). */
export const CONVOY_REACH = 300;
/** In a defend a wingman's post is this far off the station (out past its radius)… */
export const STATION_POST = 60;
/** …and it engages only an enemy this close to the station's middle: inside its turrets' cover, about. */
export const STATION_GUARD = 320;

/** Whether enemy `e` comes at the wing's charge (see homeOf): within CONVOY_GUARD of a convoy freighter or STATION_GUARD of a station. */
const atCharge = (sim, e) => (sim.station?.alive && sim.station.flight.position.distanceTo(e.flight.position) <= STATION_GUARD)
  || sim.freighters.some((f) => f.alive && f.convoy !== undefined && f.flight.position.distanceTo(e.flight.position) <= CONVOY_GUARD);

/**
 * Fair game for a wingman: alive, targetable (never hidden, nor a jammed gear: see targeting.js sound), flying (never a ground target, but one you have just hit in a battle on the ground: groundwar.js `forWing`; nor a boss's pinned part), and
 * not of your side (a fleet battle's fighters of your capital, see the world's makeShip `friendly`), nor a rival you have
 * agreed terms with (`terms`, see parley.js).
 */
export const fair = (e) => (!e.grounded || e.forWing) && !e.friendly && !e.terms && sound(e); // (the dearest last)

/**
 * Whether wingman `w` leaves `e` alone: an ally your side's capital launched (its `carrier`, see the world's
 * launchAlly) never goes for a fenced ship (the sector's boss, its parts and adds, a caller's pack): the capital covers
 * you, it never wins the sector for you (the capital ships design, §3).
 */
export const spares = (w, e) => e.fenced && (w.carrier ?? null) !== null;
/** Fair game for wingman `w`: fair, not a ship it spares, nor one it `leaves` (the Shepherd's pack: see pack.js), nor a Swarm's command drone while you do not fight the Swarm (`unled`, see droneswarm.js). */
const fairFor = (w, e) => !(w.bought && e.mount?.host.capital) && fair(e) && !spares(w, e) && !e.unled && !w.leaves?.(e); // a bought ship can break no part of a capital's

/**
 * Whether `e` is yours to take: a bounty's ace or an intercept's courier (see intercept.js). A wingman goes for one only
 * as your target or when it shot the wingman (see huntable); a called strike and a formation wingman's shots pass it by.
 */
export const yoursToTake = (e) => Boolean(e.ace) || e.role === 'courier' || e.mount?.host.unspoken === true;

/**
 * May wingman `w` go for `e` (`sim`'s): fair game, and if it is yours to take (see yoursToTake), your target or the one
 * that shot `w`. What it hunts (see weighed) and what its swarm paints.
 */
export const huntable = (w, e, sim) => fairFor(w, e) && (!yoursToTake(e) || e === sim.player.target || e.id === w.attacker);

/** The enemy `w` fights now (its attacker or its hunt), while it is fair game; null while it flies with you. */
export const foeOf = (w) => (w.mind.foe && fairFor(w, w.mind.foe) ? w.mind.foe : null);

const FLIERS_FIRST = 400; // units: what is on the ground (see fair) counts as so much farther than whoever flies
/**
 * How far `e` counts as from wingman `w`, hunting (see hunt), or Infinity when `w` would not hunt it: out of its roam
 * of you, or an ace that is neither your target nor its attacker. Your target counts nearer, and so does an enemy on
 * a freighter (its side quarry, see ai.js sideQuarry); one another wingman is on, farther. The Shepherd's pack weighs
 * with its own `crew`, an enemy counting farther for each drone on it, and the ship it takes as yours (`mark`).
 */
function weighed(w, e, sim, crew = sim.wing, mark = sim.player.target) {
  const p = sim.player, habit = w.flying?.habit;
  if (!huntable(w, e, sim) || e.flight.position.distanceTo(p.flight.position) > w.temper.roam * (habit === 'wingmate' ? MATE_ROAM : 1)) return Infinity;
  let d = e.flight.position.distanceTo(w.flight.position);
  if (!facing(e, w.flight.position)) d *= FACING_AWAY; // its hull is in the way from here
  if (e === mark) d *= habit === 'hunter' ? NUDGE * NUDGE : NUDGE;
  if (e.grounded) d += FLIERS_FIRST;
  if (sideQuarry(e, sim)?.freighter) d *= RESCUE; // not while a decoy has it
  for (const o of crew) {
    if (o === w || !o.alive || o.mind.foe !== e) continue;
    d *= CROWD;
    if (crew === sim.wing) break;
  }
  return d;
}

/** Whether `w` is out past its roam and LEASH from you, so comes back whatever it was doing. */
const strayed = (w, sim) => w.flight.position.distanceTo(sim.player.flight.position) > w.temper.roam + LEASH;

/** Whether `w` has anyone to hunt from where they are (see weighed): who an empty-handed hunter's turn may go to (pairs.js). */
export const hasPrey = (w, sim) => !strayed(w, sim) && sim.enemies.some((e) => weighed(w, e, sim) < Infinity);

/** The enemy that shot `w` lately, while it is fair and near enough to fight; else null. */
function attackerOf(w, sim) {
  if (sim.time - w.attackedAt > (w.flying?.habit === 'grudge' ? Infinity : ATTACKER_TIME)) return null;
  const e = sim.enemies.find((x) => x.id === w.attacker);
  return e && fairFor(w, e) && e.flight.position.distanceTo(w.flight.position) <= ATTACKER_RANGE ? e : null;
}

/**
 * Who fired the shot `h` (`{ by, at }`: the world's `hurtYou`, the last at you) if it was within GUARD_TIME, while `w`
 * may go for them (see huntable) and they are within `w`'s roam of you, as a hunt is; else null.
 */
export function shooterOf(w, sim, h = sim.hurtYou) {
  if (sim.time - h.at > GUARD_TIME) return null;
  const e = sim.enemies.find((x) => x.id === h.by);
  return e && huntable(w, e, sim) && e.flight.position.distanceTo(sim.player.flight.position) <= w.temper.roam ? e : null;
}

/**
 * The enemy guardian mate `w` (squadron.js) guards you from, while it may go for it (see huntable): the one that shot
 * you (see shooterOf), else the one nearest you within GUARD_REACH closing on you; else null.
 */
export function guardOf(w, sim) {
  const you = sim.player.flight.position, shooter = shooterOf(w, sim);
  if (shooter) return shooter;
  let best = null, bestD = GUARD_REACH;
  for (const e of sim.enemies) {
    if (!huntable(w, e, sim)) continue;
    _b.copy(you).sub(e.flight.position);
    const d = _b.length();
    if (d < bestD && e.flight.velocity.dot(_b) > 0) [best, bestD] = [e, d]; // it flies at you
  }
  return best;
}

/** The rival squadron mate `w` is sworn to (story.js; `pilot.sworn`), while they may hunt them (see weighed); else null. */
function swornOf(w, sim) {
  const to = w.pilot?.sworn?.to, e = to && sim.enemies.find((x) => x.alive && x.pilot?.id === to);
  return e && weighed(w, e, sim) < Infinity ? e : null;
}

/** Whom of `foes` ship `w` of a ground fight goes for: the nearest by `far(w, e, sim, most)` (Infinity: not for it, or not within `most`, which it may leave unasked), or the one it `was` on unless another is SWITCH as near; null with none. */
export function nearestFoe(was, foes, w, far, sim) {
  const still = was ? far(w, was, sim) : Infinity; // (Infinity: dead, or no longer one for it)
  let foe = still < Infinity ? was : null, near = SWITCH * still; // another only when it is this much nearer
  for (const e of foes) {
    const d = far(w, e, sim, near);
    if (d < near) {
      foe = e;
      near = d;
    }
  }
  return foe;
}

/** The enemy a hunting `w` goes for: the one weighed nearest (see weighed), keeping its current one unless another is SWITCH × nearer. */
export function hunt(w, sim, crew, mark) {
  let best = null, bestD = Infinity;
  for (const e of sim.enemies) {
    const d = weighed(w, e, sim, crew, mark);
    if (d < bestD) [best, bestD] = [e, d];
  }
  const cur = w.mind.doing === 'hunt' ? w.mind.foe : null;
  if (cur && best !== cur) {
    const curD = weighed(w, cur, sim, crew, mark);
    if (curD < Infinity && bestD >= SWITCH * curD) return cur;
  }
  return best;
}

/**
 * What `w` of your squadron's wing is on: `'guard'` come for you as your hull goes (see aid.js), in any sector; else, in
 * a squadron sector (see pairs.js), `'hunt'` in their turn, `'cover'` beside you while another hunts, `'hold'` while you do
 * not fight; null in any other, and for a wingman a beacon or an ability brought: they fight on their own as ever.
 */
export function dutyOf(w, sim) {
  if (sim.aid?.guard?.w === w) return 'guard';
  if (!sim.lead || !inSquad(w, sim)) return null;
  return w.turn.hunting ? 'hunt' : leading(sim) ? 'cover' : 'hold';
}

/** Whether enemy `e` is on you: the one that last shot you, within GUARD_TIME, or one latched onto your hull. */
const onYou = (e, sim) => (e.id === sim.hurtYou.by && sim.time - sim.hurtYou.at <= GUARD_TIME) || e.latch?.host === sim.player;
/** Whether enemy `e` is on one of your squadron's wing: the one that last shot them, within ATTACKER_TIME, or one latched onto them. */
const onWing = (e, sim) => sim.wing.some((o) => inSquad(o, sim) && ((o.attacker === e.id && sim.time - o.attackedAt <= ATTACKER_TIME) || e.latch?.host === o));

/**
 * The enemy `w` takes while they guard you, cover you or hold (see dutyOf), within COVER_REACH of you: one shooting at you
 * or, but for holding, on your tail; else one shooting at them or, holding, at any of the wing. The nearest you, one another of the wing is on
 * only with no other; else null. (A guardian covering guards you by their habit first: see guardOf.)
 */
function coverFoe(w, sim, duty) {
  const you = sim.player.flight;
  let best = null, bestRank = Infinity;
  for (const e of sim.enemies) {
    if (!huntable(w, e, sim)) continue;
    const d = e.flight.position.distanceTo(you.position);
    if (d > COVER_REACH) continue;
    forwardOf(you.quaternion, _fwd);
    const yours = onYou(e, sim) || (duty !== 'hold' && behind(you, e));
    if (!yours && !(duty === 'hold' ? onWing(e, sim) : e.id === w.attacker && sim.time - w.attackedAt <= ATTACKER_TIME)) continue;
    const taken = sim.wing.some((o) => o !== w && o.alive && o.mind.foe === e);
    const rank = d + (yours ? 0 : COVER_REACH) + (taken ? 2 * COVER_REACH : 0);
    if (rank < bestRank) [best, bestRank] = [e, rank];
  }
  return best;
}

/** A wingman's spot beside you while they cover you or hold: a shoulder each, then behind and above, by their place among those there. */
const SHOULDERS = Object.freeze(['left', 'right', 'behind', 'above']);
function shoulder(w, sim) {
  let i = 0;
  for (const o of sim.wing) {
    if (o === w) break;
    if (inSquad(o, sim) && !o.turn?.hunting) i++;
  }
  return SHOULDERS[i % SHOULDERS.length];
}

/**
 * A fresh spot on your wing for `w` from `rng`, held for its temperament's linger: its favourite half the time, else
 * any; at a range in SPOT_RANGE.
 */
function pickSpot(w, rng) {
  const m = w.mind;
  m.spot = rng.chance(FAVOURITE) ? w.temper.spot : SPOT_IDS[rng.int(0, SPOT_IDS.length - 1)];
  m.range = rng.range(...SPOT_RANGE);
  m.linger = w.temper.linger;
}

/**
 * `w` reconsiders, every its temperament's re-pick (at once if its enemy is gone): its attacker first (a guardian
 * mate whoever is shooting at you before it, see guardOf; then the rival they are sworn to, see swornOf), then hunting, then your wing. Past its roam plus LEASH
 * from you it comes back whatever it was doing. In an escort or a defend it guards the convoy or the station instead
 * (see guardThink). One come for you guards you as a guardian does, sworn or not, their fight dropped, and keeps to your
 * shoulder with nobody on you. In a squadron sector, only a hunter in their turn does all that; one covering you or holding
 * keeps to your shoulder but for coverFoe's enemy (see dutyOf). Draws from `rng` (the wing's stream) only for spots.
 */
export function think(w, sim, rng, dt) {
  if (w.guard) {
    guardianThink(w, sim);
    return;
  }
  if (w.side !== sim.player.side) { // a rider's, before any job of yours
    turnedThink(w, sim);
    return;
  }
  // A bought ship sent to Attack takes turns in a squadron sector as the wing does (pairs.js), but never waits for your
  // shot: while another has the turn and you fight, it covers you as any of them; with you aboard there is nobody to cover.
  if (w.job && !(w.bought && !sim.player.landing && dutyOf(w, sim) === 'cover')) {
    jobThink(w, sim);
    return;
  }
  if (homeOf(sim) !== sim.player) {
    guardThink(w, sim);
    return;
  }
  const m = w.mind;
  if (w.leaving) { // pulling out of a squadron duel (see duelfight.js): away, holding fire, until they jump
    breaking(w, dt);
    m.doing = 'break';
    m.foe = null;
    return;
  }
  if (nerveOf(w) && breaking(w, dt)) {
    if (m.doing !== 'escort' || m.spot === null) pickSpot(w, rng);
    m.doing = 'escort';
    m.foe = null;
    m.think = 0;
    return;
  }
  m.think -= dt;
  if (m.doing === 'escort') m.linger -= dt;
  if (m.foe && !fairFor(w, m.foe)) m.think = 0;
  const duty = dutyOf(w, sim);
  if (duty !== m.duty) [m.duty, m.think] = [duty, 0];
  if (m.think > 0) return;
  m.think = w.temper.repick * (w.flying?.fly.repick ?? 1);
  if (duty === 'guard' || duty === 'cover' || duty === 'hold') {
    const guards = duty === 'guard' || w.flying?.habit === 'guardian';
    const foe = (guards && duty !== 'hold' ? guardOf(w, sim) : null) ?? coverFoe(w, sim, duty);
    if (foe !== m.foe) m.pass = 0;
    m.foe = foe;
    m.doing = !foe ? 'escort' : guards && onYou(foe, sim) ? 'guard' : 'attacker';
    if (foe) return;
    if (m.spot === null || m.linger <= 0) pickSpot(w, rng);
    m.spot = shoulder(w, sim);
    return;
  }
  const leashed = strayed(w, sim);
  const guard = leashed || w.flying?.habit !== 'guardian' ? null : guardOf(w, sim);
  const sworn = leashed || guard ? null : swornOf(w, sim);
  const attacker = leashed || guard || sworn ? null : attackerOf(w, sim);
  const foe = guard ?? sworn ?? attacker ?? (leashed ? null : hunt(w, sim));
  if (foe) {
    if (foe !== m.foe) m.pass = 0;
    m.doing = guard ? 'guard' : attacker ? 'attacker' : 'hunt';
    m.foe = foe;
    return;
  }
  if (m.doing !== 'escort' || m.spot === null || m.linger <= 0) pickSpot(w, rng);
  m.doing = 'escort';
  m.foe = null;
}

/** The old guard comes back to you from this far off, till he is this near. */
const GUARD_LEASH = 260, GUARD_BACK = 90;
/** His place beside you is his own, before your wing where you see him: the way to it in your frame, and how far. And holding his post for you he stands so far from you toward whom he holds it against, till he is within the last of these of it. */
const GUARD_SPOT = Object.freeze([0.6, 0.25, -0.76]), GUARD_OFF = 28, GUARD_STANDS = 50, GUARD_THERE = 25;
/** Within so far of his place he flies in formation with you, his nose on a point so far on along your way. */
const GUARD_FORMS = 90, GUARD_LOOKS = 60;
/**
 * The old guard's mind while he helps you (see guardhelp.js), in any sector: he goes for whoever is on you (see guardOf), else for what
 * you aim at, never past GUARD_LEASH from you; and with neither, or while you hit nothing (`quiet`), he flies his place beside you. While he
 * holds the post he stands between you and them (see postWay).
 */
function guardianThink(w, sim) {
  const m = w.mind, you = sim.player, off = w.flight.position.distanceTo(you.flight.position), mark = you.target;
  m.back = off > (m.back ? GUARD_BACK : GUARD_LEASH);
  const foe = w.leaving || (w.quiet && !holding(w)) || m.back ? null : guardOf(w, sim) ?? (mark && huntable(w, mark, sim) && mark.flight.position.distanceTo(you.flight.position) < w.temper.roam ? mark : null);
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = w.leaving ? 'break' : foe ? 'guard' : 'escort';
}

/** Whether `w` is the old guard, his star up for you. */
const holding = (w) => Boolean(w.guard) && w.guarding.left > 0;
/** The way from the old guard `w`, holding the post for you against `foe`, to where he stands to do it, into `out` (a unit vector); null once he is there. */
function postWay(w, foe, sim, out) {
  const you = sim.player.flight.position, gap = foe.flight.position.distanceTo(you);
  out.subVectors(foe.flight.position, you).multiplyScalar(Math.min(GUARD_STANDS, gap / 2) / Math.max(1, gap)).add(you).sub(w.flight.position);
  return out.length() > GUARD_THERE ? out.normalize() : null;
}

/**
 * A wingman a rider has turned to the Bloom (see the world's turn), or one it fused: every step it fights the nearest
 * ship of a side hostile to its own, as a raider picks its quarry (see ai.js pickQuarry), you first; with none it flies
 * its spot on your wing.
 */
function turnedThink(w, sim) {
  const m = w.mind, foe = pickQuarry(w, sim);
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = foe ? 'hunt' : 'escort';
  if (!foe && m.spot === null) {
    m.spot = w.temper.spot;
    m.range = SPOT_RANGE[0];
  }
}

/**
 * A named rival's mind (the rival flights design, §4: an enemy of the role `rival`, see the world's addRival), every
 * step: the turned wingman's (see turnedThink), made to serve an enemy. Their quarry is picked as a raider's is (ai.js
 * pickQuarry: you first, then the nearest ship hostile to their side, a grudge-holder's, a guardian's and a hunter's
 * by their habit), every QUARRY_EVERY times their reflexes' `repick` and at once when the ship it was is gone; it is
 * kept as a raider's (`ai.quarry`), so a decoy draws them (ai.js sideQuarry) and their kit fires on it. They fight it
 * while it shows, else seek where you were last seen (see wingControls). Hurt past their nerve they break off once a
 * sector (see breaking), flying away from it holding fire. One who owes you keeps off you until `holdUntil`, and one you
 * are one on one with fights only you (parley.js).
 */
export function rivalThink(e, sim, dt) {
  const m = e.mind, ai = e.ai, p = sim.player;
  if (breaking(e, dt)) {
    m.foe = null;
    m.doing = 'break';
    return;
  }
  const order = e.order, spare = order?.spare === true || sim.time < e.holdUntil ? p : null;
  if (e.terms === 'single' && p.alive) {
    ai.quarry = p;
    m.think = 0;
  } else if (order?.quarry && order.quarry !== spare) { // their flight's (see squad.js)
    ai.quarry = order.quarry;
    m.think = 0;
  } else {
    m.think -= dt;
    if (m.think <= 0 || (ai.quarry && ai.quarry !== p && !ai.quarry.alive) || (spare && ai.quarry === p)) {
      m.think = QUARRY_EVERY * e.flying.fly.repick;
      ai.quarry = pickQuarry(e, sim, spare);
    }
  }
  const foe = sideQuarry(e, sim) ?? (ai.quarry === p && !spare && p.alive && !p.unseen ? p : null);
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = foe ? 'hunt' : spare && p.alive ? 'hold' : 'seek';
}

/** A rival breaking off flies for a point this far out from what they fly from (see rivalPoint). */
const BREAK_OFF = 400;
/** One held off you with no one else to go for circles this far off you, this far round it (radians) ahead of where they are. */
const HOLD_RANGE = 420, HOLD_AHEAD = 0.6;
const UP = new Vector3(0, 1, 0);

/**
 * Where rival `w` with no foe flies, into `out`: held off you (see squad.js), round you at HOLD_RANGE; breaking off,
 * BREAK_OFF straight out from its quarry (ai.js quarry); else to it (where you were last seen, or the start with you
 * down), as any enemy does.
 */
function rivalPoint(w, sim, out) {
  const t = quarry(w, sim).position;
  if (w.rally) return out.copy(w.rally); // falling back in a duel (see rivalsquad.js)
  if (w.mind.doing === 'hold') return out.copy(w.flight.position).sub(t).setLength(HOLD_RANGE).applyAxisAngle(UP, HOLD_AHEAD).add(t);
  if (w.mind.doing !== 'break') return out.copy(t);
  out.copy(w.flight.position).sub(t);
  if (out.lengthSq() < 1e-6) forwardOf(w.flight.quaternion, out);
  return out.normalize().multiplyScalar(BREAK_OFF).add(w.flight.position);
}

/** Where a mate pulling out flies: straight away from who last hit them, else from you. */
function fleePoint(w, sim, out) {
  const from = sim.enemies.find((e) => e.alive && e.id === w.attacker) ?? sim.player;
  out.copy(w.flight.position).sub(from.flight.position);
  if (out.lengthSq() < 1e-6) forwardOf(w.flight.quaternion, out);
  return out.normalize().multiplyScalar(BREAK_OFF).add(w.flight.position);
}

/**
 * A wingman's mind in an escort or a defend, every step, in place of its hunting: it holds a close station on its
 * charge (its favourite spot, CONVOY_STATION off the convoy's lead or STATION_POST off the station, see homeOf and
 * spotPoint) and engages only what comes at the charge near it: the fair enemy nearest it within CONVOY_REACH of it
 * and at the charge (see atCharge). It drops its fight once that enemy leaves the charge, so it never roams off after one.
 */
function guardThink(w, sim) {
  const m = w.mind;
  let foe = null, bestD = Infinity;
  for (const e of sim.enemies) {
    if (!huntable(w, e, sim)) continue;
    const d = e.flight.position.distanceTo(w.flight.position);
    if (d > CONVOY_REACH || d >= bestD) continue;
    if (atCharge(sim, e)) [foe, bestD] = [e, d];
  }
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = foe ? 'hunt' : 'escort';
  if (foe) return;
  m.spot = w.temper.spot;
  m.range = homeOf(sim) === sim.station ? STATION_POST : CONVOY_STATION;
  m.linger = Infinity;
}

/** Named pilot `w` (a squadron mate or a rival) is hurt past their nerve and breaks off as they next think (see breaking): not yet this sector, nor ever a stubborn one, a rival with a score to settle (story.js) or one you are one on one with (parley.js). */
const nerveOf = (w) => w.pilot ?? w.brood; // whose nerve a named ship flies on: a pilot's, or a creature's own
export const nerveGone = (w) => !nerveOf(w).broke && w.flying.habit !== 'stubborn' && w.terms !== 'single' && !(w.role === 'rival' && w.pilot?.sworn) && w.dmg.hull < w.flying.fly.breakAt * w.dmg.hullMax;

/**
 * Named pilot `w` (a squadron mate, see squadron.js, or a rival) is breaking off hurt: below their nerve's `breakAt` of
 * their hull, once a sector (never one of nerveGone's exceptions), for PILOT_BREAK holding fire, a mate flying back to your wing and a
 * rival away from their quarry (see rivalThink). Runs their time down by `dt`.
 */
function breaking(w, dt) {
  const p = nerveOf(w);
  if (nerveGone(w)) {
    p.broke = true;
    p.breakT = PILOT_BREAK;
    p.shaken = true; // a rival pulling out may ask for quarter (parley.js); rivalsquad.js says so for their flight's order
  }
  if (p.breakT <= 0) return false;
  p.breakT = Math.max(0, p.breakT - dt);
  return true;
}

/** A called side fighter's spot on your wing is this far off: close formation. */
export const FORMATION_RANGE = 35;

/**
 * A called side fighter's mind (see abilities.js CALLS), every step, in place of a wingman's judgement: on a `'screen'`
 * it holds its spot on your wing, close, and never fights (its gun takes only what crosses its nose); on a `'strike'`
 * it goes for your target wherever it is, else the enemy nearest you, and flies its spot only with neither.
 */
function jobThink(w, sim) {
  if (w.job === 'cover' && (!sim.home?.fleet || !sim.home.cap.alive || sim.home.cap.core)) w.job = null; // no capital left to cover
  const m = w.mind, foe = w.job === 'strike' ? strikeFoe(w, sim) : w.job === 'cover' ? capitalFoe(w, sim) : null;
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = foe ? 'hunt' : 'escort';
  if (foe) return;
  m.spot = w.temper.spot;
  m.range = FORMATION_RANGE;
  m.linger = Infinity;
}

/** What a striking fighter `w` goes for: your target while it may (see huntable), else the fair enemy nearest you (not one yours to take, see yoursToTake). */
function strikeFoe(w, sim) {
  const p = sim.player, t = p.target;
  if (t && huntable(w, t, sim)) return t;
  let best = null, bestD = Infinity;
  for (const e of sim.enemies) {
    const d = e.flight.position.distanceTo(p.flight.position);
    if (d < bestD && fairFor(w, e) && !yoursToTake(e)) [best, bestD] = [e, d]; // the cheap test first
  }
  return best;
}

/**
 * What a fighter covering your capital goes for: the fair enemy within your guards' reach of it (fleetjobs.js
 * GUARD_REACH), its bombers first, the nearest the fighter; it keeps the one it has but for a bomber.
 */
function capitalFoe(w, sim) {
  const at = sim.home.cap.flight.position, cur = w.mind.foe;
  const here = (e) => fairFor(w, e) && !yoursToTake(e) && e.flight.position.distanceTo(at) <= COVER_CAPITAL_REACH;
  if (cur?.bomber && here(cur)) return cur;
  let best = null, bestD = Infinity, bomber = false;
  for (const e of sim.enemies) {
    if (!here(e)) continue;
    const b = Boolean(e.bomber), d = e.flight.position.distanceTo(w.flight.position);
    if ((b && !bomber) || (b === bomber && d < bestD)) [best, bestD, bomber] = [e, d, b];
  }
  return !bomber && cur && here(cur) ? cur : best;
}

/**
 * Where `w`'s spot on the wing of whom it flies with (see chargeOf) is now, into `out`: in that ship's frame, `range` out
 * (and a freighter's radius more off a convoy's), led by its velocity. On a surface a spot that would lie in the
 * ground (beside you on a slope) is lifted to LOW_CLEARANCE over it. While you are in the Hive-ark's maw (between its
 * prows, no room to fly) their spots are round a point MAW_STANDOFF out of it instead.
 */
function spotPoint(w, sim, out) {
  const home = chargeOf(w, sim), f = home.flight, s = w.guard ? GUARD_SPOT : SPOTS[w.mind.spot];
  const range = (w.guard ? GUARD_OFF : w.mind.range) + (home === sim.player ? 0 : home.radius);
  const host = home === sim.player && sim.player.landing?.cap.plan.maw ? sim.player.landing.cap : null;
  if (host) {
    const { center, open } = host.plan.maw;
    hullPoint(host, _b.set(...center).addScaledVector(_a.set(...open), MAW_STANDOFF), _b);
    out.set(s[0], s[1], s[2]).applyQuaternion(host.flight.quaternion).multiplyScalar(range).add(_b).addScaledVector(host.flight.velocity, SPOT_LEAD);
  } else out.set(s[0], s[1], s[2]).applyQuaternion(f.quaternion).multiplyScalar(range).add(f.position).addScaledVector(f.velocity, SPOT_LEAD);
  if (sim.terrain) out.y = Math.max(out.y, (sim.terrain.air ?? sim.terrain).surfaceAt(out.x, out.z) + w.radius + LOW_CLEARANCE);
  return out;
}

/** A push away from the other wingmen and you within KEEP_APART, added to `out`. */
function keepApart(w, sim, out) {
  const push = (pos) => {
    _b.copy(w.flight.position).sub(pos);
    const d = _b.length();
    if (d > 1e-6 && d < KEEP_APART) out.addScaledVector(_b, (KEEP_APART - d) / (KEEP_APART * d));
  };
  for (const o of sim.wing) if (o !== w && o.alive) push(o.flight.position);
  if (sim.player.alive) push(sim.player.flight.position);
  return out;
}

/**
 * The big ships' bulk, for a wingman to fly round as it does a rock: each freighter (a distress call's, a convoy's)
 * by its radius; a defend's station by its hull's reach; the boss's hull out to its reach (its radius, with no hull) while it has a body (see boss.js bodily),
 * and each part a ship is pushed out of too (a body of a boss in several by its hull or its
 * radius). Never `w`, the ship that asks (the rescue shuttle flies as a freighter: see rescue.js). Empty with none.
 */
export function bulk(sim, w = null) {
  _bulk.length = 0;
  for (const fr of sim.freighters) if (fr.alive && fr !== w) _bulk.push({ pos: fr.flight.position, radius: fr.radius });
  if (sim.station?.alive) _bulk.push({ pos: sim.station.flight.position, radius: sim.station.hull.reach });
  const b = sim.boss;
  if (!b?.alive || b.hidden) return _bulk; // they cannot see one gone dark
  if (bodily(b)) _bulk.push({ pos: b.flight.position, radius: b.hull?.reach ?? b.radius, velocity: b.flight.velocity }); // it may bear down on them
  for (const p of b.parts) {
    if (!p.alive) continue;
    if (p.hull) _bulk.push({ pos: p.flight.position, radius: p.hull.reach });
    else if (b.split?.bodies.includes(p)) _bulk.push({ pos: p.flight.position, radius: p.radius });
  }
  return _bulk;
}

/** Steer `w` along `seek` (a unit direction), around what is ahead (the big ships' bulk too) and apart from the wing; a wingmate rival pulled toward their side (see matePull). */
function steerFor(w, sim, seek) {
  _desired.copy(seek).addScaledVector(avoidance(w, sim, _avoid, bulk(sim, w)), AVOID_WEIGHT);
  keepApart(w, sim, _desired);
  if (w.role === 'rival' && w.flying?.habit === 'wingmate') matePull(w, sim, _desired);
  if (_desired.lengthSq() < 1e-12) _desired.copy(seek);
  return steerToward(w.flight, _desired.normalize());
}

/**
 * `w`'s controls this step, from its mind (see think). Fighting, it flies at its enemy's lead point and fires when it
 * sits in its cone within reach, and past PASS_NEAR flies on through for PASS_TIME so it never rams; on your wing it
 * flies its spot and fires only at a fair enemy that crosses its nose. Controls carry `aim` (the bolt's direction)
 * when they fire. On a surface the pull-up has the last word, with the fight or the spot as its goal.
 */
export function wingControls(w, sim, dt) {
  const f = w.flight, p = w.params, m = w.mind, { speed, reach } = gunOf(w, sim), fly = w.flying?.fly;
  let c;
  let goal = null;
  forwardOf(f.quaternion, _fwd);
  const foe = m.foe ?? massFoe(w, sim); // with no ship to go for, a Swarm's drones (see droneswarm.js)
  if (w.strike && m.foe?.mount?.host.capital) {
    c = partRun(w, sim, dt, speed, reach);
    goal = { position: m.foe.flight.position, reach: m.foe.radius, floor: LOW_CLEARANCE };
  } else if (foe) {
    const e = foe, to = _a.copy(e.flight.position).sub(f.position), dist = to.length();
    _rel.copy(e.flight.velocity).sub(f.velocity).multiplyScalar(fly?.lead ?? 1); // a mate leads by their accuracy
    if (!leadTarget(f.position, e.flight.position, _rel, speed, _aim)) _aim.copy(e.flight.position);
    const dir = _aim.sub(f.position).normalize();
    const press = fly?.press ?? 1; // a cautious mate passes wider and longer
    const host = e.onStrip?.host ?? e.mount?.host, body = host && host === sim.boss && host.plan.warship ? host : e; // what stands on a great boss, a gun or a fighter on its deck, is met as its hull is
    const great = body.hull && body.hull.reach > RUN_BREAK; // so long that its hull is met well before its middle is near
    const off = great ? hullGap(body, f.position) : dist;
    if (m.pass > 0) m.pass = off > PASS_FAR ? 0 : m.pass - dt;
    else if (off < (great ? RUN_BREAK : PASS_NEAR) * press) m.pass = PASS_TIME * press;
    const round = e.role === 'warden' ? wayRound(e, w, m.round, _round) : null; // its plough stops what they shoot from here
    m.round = round !== null;
    const holds = holding(w), post = holds ? postWay(w, e, sim, _post) : null;
    if (round || holds) m.pass = 0;
    const passing = m.pass > 0;
    // Flying on past a small ship is clear; off a great one it breaks away from its middle, before the hull is close.
    const steer = steerFor(w, sim, round ?? post ?? (!passing ? dir : great ? _seek.copy(f.position).sub(body.flight.position).normalize().addScaledVector(_fwd, 0.4).normalize() : _fwd));
    const angle = _fwd.angleTo(dir);
    const throttle = holds ? throttleFor(f, p, sim.player.flight.velocity.length() + (post ? p.maxSpeed / 2 : 0)) : round || dist > BOOST_FAR ? 1 : throttleFor(f, p, e.flight.velocity.length() + (e.role === 'warden' ? 0 : CLOSE_MARGIN));
    const fire = !round && !passing && dist < reach && angle < WING_GUN.cone;
    c = { ...steer, throttle, boost: holds ? false : round ? _fwd.angleTo(round) < BOOST_CONE : dist > BOOST_FAR && angle < BOOST_CONE, fire, aim: fire ? dir.clone() : null };
    goal = { position: e.flight.position, reach: e.radius, floor: LOW_CLEARANCE };
  } else {
    const rival = w.role === 'rival';
    const cover = w.job === 'cover'; // it waits at your capital's guard post
    const at = rival ? rivalPoint(w, sim, _spot) : cover ? sim.home.fleet.post.position : w.rally ?? (w.leaving ? fleePoint(w, sim, _spot) : spotPoint(w, sim, _spot));
    const to = _a.copy(at).sub(f.position), d = to.length(), formed = w.guard && !w.leaving && d < GUARD_FORMS;
    const along = formed ? to.dot(forwardOf(sim.player.flight.quaternion, _post)) : 0;
    if (formed) to.addScaledVector(_post, GUARD_LOOKS).normalize(); // near his place he flies as you do, ahead or behind it by his throttle alone, and never turns back for it
    else if (d > 1e-6) to.divideScalar(d);
    else to.copy(_fwd);
    const steer = steerFor(w, sim, to);
    const away = rival || w.leaving || Boolean(w.rally);
    const faced = w.guard ? Math.max(0, _fwd.dot(to)) : 1; // the old guard slows to turn to his place beside you, not to circle it
    const want = away ? p.maxSpeed : formed ? Math.max(0, sim.player.flight.velocity.length() + along * 0.8) : ((cover ? sim.home.cap : chargeOf(w, sim)).flight.velocity.length() + Math.min(d * 0.8, p.maxSpeed)) * faced;
    const e = away ? null : crossing(w, sim, reach); // a rival fires only on what they fight
    c = {
      ...steer, throttle: throttleFor(f, p, want), boost: d > (w.mind.duty ? CLOSE_FAR : BOOST_FAR) && _fwd.angleTo(to) < BOOST_CONE,
      fire: e !== null, aim: e ? _fwd.clone() : null,
    };
    goal = { position: at, reach: SPOT_REACH, floor: LOW_CLEARANCE };
  }
  if (w.brood || (w.pilot && (w.side === sim.player.side || w.role === 'rival'))) c = mateControls(w, sim, c);
  if (w.flying?.dodge) dodgeControls(w, sim, c, dt); // a rival's, or a mate's in a squadron sector (see the world's seatMate)
  if (sim.boss?.role === 'organ' && w.side === sim.player.side) leaveSound(w, sim, c, dt);
  return sim.terrain ? pullUp(w, sim, c, { params: p, goal }) : c;
}

const HEARS = 0.6; // seconds till a wingman breaks from sound meant for them or on its way to them
/** The controls `c` of wingman `w` (changed in place) as an Organ's sound is for them or about to cross them: once they have heard it, flat out square off its line until it has gone by (organfront.js wayOutOf), with no boost and holding their fire. */
function leaveSound(w, sim, c, dt) {
  const s = (w.mind.sound ??= { heard: 0, until: 0, way: new Vector3() }), left = wayOutOf(sim.boss, w, _seek);
  if (left > 0) {
    s.heard += dt;
    if (s.heard >= HEARS) {
      s.until = sim.time + left;
      s.way.copy(_seek);
    }
  } else if (sim.time >= s.until) s.heard = 0;
  if (sim.time >= s.until) return;
  const { pitch, yaw, roll } = steerFor(w, sim, s.way);
  Object.assign(c, { pitch, yaw, roll, throttle: 1, boost: false, fire: false, aim: null });
}

/** A run at a capital's part comes in from this far off along its face, and breaks away this far off it. */
const RUN_FROM = 260, RUN_BREAK = 130;

/**
 * A rival striker's controls on a capital's part (see enemysquad.js): the part stands on a hull, so it comes at it from
 * in front of its face, fires while it bears, and breaks away outward before the hull is close.
 */
function partRun(w, sim, dt, speed, reach) {
  const f = w.flight, p = w.params, m = w.mind, e = m.foe, up = e.mount.up;
  const to = _a.copy(e.flight.position).sub(f.position), dist = to.length();
  _rel.copy(e.flight.velocity).sub(f.velocity);
  if (!leadTarget(f.position, e.flight.position, _rel, speed, _aim)) _aim.copy(e.flight.position);
  const dir = _aim.sub(f.position).normalize();
  const faces = -up.dot(to) > 0.35 * dist; // in front of its face
  if (m.pass > 0) m.pass = dist > PASS_FAR ? 0 : m.pass - dt;
  else if (dist < RUN_BREAK + e.radius) m.pass = PASS_TIME;
  const seek = m.pass > 0 ? _seek.copy(up).addScaledVector(_fwd, 0.4).normalize()
    : faces ? dir : _seek.copy(e.flight.position).addScaledVector(up, RUN_FROM).sub(f.position).normalize();
  const steer = steerFor(w, sim, seek);
  const fire = m.pass <= 0 && faces && dist < reach && _fwd.angleTo(dir) < Math.max(WING_GUN.cone, Math.atan(e.radius / dist));
  return { ...steer, throttle: dist > BOOST_FAR ? 1 : throttleFor(f, p, e.flight.velocity.length() + CLOSE_MARGIN), boost: dist > BOOST_FAR && _fwd.angleTo(seek) < BOOST_CONE, fire, aim: fire ? dir.clone() : null };
}

/** Whether a mimic of your brood lies shut: nothing to spring on within AMBUSH_REACH of it. */
const shut = (w, sim) => !sim.enemies.some((e) => fairFor(w, e) && e.flight.position.distanceTo(w.flight.position) - e.radius < AMBUSH_REACH);

/** Named pilot `w`'s controls `c` as they fly them (a squadron mate's, a rival's): no fire while breaking off (see breaking); a jinker weaves while chased. A mimic of your brood holds its fire shut. */
function mateControls(w, sim, c) {
  if (w.brood?.kind === 'mimic' && (w.brood.shut = shut(w, sim))) return { ...c, fire: false, aim: null };
  if (nerveOf(w).breakT > 0) return { ...c, fire: false, aim: null };
  if (w.flying.habit !== 'jinker' || !chased(w, sim)) return c;
  return { ...c, yaw: Math.max(-1, Math.min(1, c.yaw + JINK * Math.sin(JINK_RATE * sim.time + w.id))) };
}

// Dodging (the rival flights design, §4, the owner's of 2026-12-08): a named pilot lined up in a foe's sights, or hit,
// dodges, each by their own traits and in their habit's style. One mechanism for every named pilot (`flying.dodge`, see
// createFlying): the rivals, the bounty's ace, and your squadron's mates in a squadron sector (the squadron duel
// design, §2: the bands of the sectors they fly elsewhere stand on mates who do not).

/**
 * How a ship flown by someone flies (`ship.flying`: a rival's, a squadron mate's, a bounty ace's; null for any other):
 * their `traits` and `habit` (pilots.js), `fly` (the multipliers their traits give on their map: pilots.js rivalFlying,
 * pilotFlying), their `dodge` state at `pace`, by `ways` (see createDodge; null, at a null pace, for one who does not dodge), when a
 * shot last hit them (`hitAt`) and who last did (`hurtBy`, a ship's id; -1 for none). Who a named pilot is stays on
 * `ship.pilot`: an ace has none.
 */
export const createFlying = ({ traits, habit }, map, pace, ways) => ({ traits, habit, fly: map(traits), dodge: pace ? createDodge(pace, ways) : null, hitAt: -Infinity, hurtBy: -1 });

/**
 * The dodge's numbers: a pilot is lined up while a foe has them in their sights (see linedUpBy: yours, you with your
 * lead within `cone`, in radians), or was hit within `hit` seconds; they start a dodge once lined up for `react` seconds times their reflexes' react
 * (pilots.js rivalFlying), and on an attack run (firing on their foe) `hold` seconds more times their nerve (a steady
 * pilot holds the run, a nervous one breaks away early); a dodge lasts `time` seconds times their aggression's press
 * (a pushy pilot turns back in sooner), then they rest `rest` times press (and the dodge's `pace`) before the next.
 * `rate`: a jink's or a roll's turns a second (radians).
 */
export const DODGE = Object.freeze({ cone: (4 * Math.PI) / 180, hit: 0.5, react: 0.5, hold: 0.6, time: 0.9, rest: 1.5, rate: 4.5, kick: 0.4 });
/**
 * How a rookie against you in a squadron duel dodges (the squadron duel design, "Built: tougher rookies"): green and
 * jumpy. They break nearly as soon as you settle on them, an attack run dropped with it, where a pilot with DODGE's
 * delay is still in a good hand's sights when they are shot down; and they run on longer before they turn back in
 * (DODGE_STYLE: most on one line, their guns silent). Only your nose held on them does it: they notice neither you further off it nor a hit.
 */
export const DODGE_GREEN = Object.freeze({ ...DODGE, cone: (2.5 * Math.PI) / 180, hit: -1, react: 0.15, hold: 0, time: 1.8 });
/**
 * The style of a dodge by habit: a jinker jinks (a hard weave, guns still on you), a hunter rolls (a corkscrew about
 * your line of fire), the rest break hard across it, boosting, holding fire.
 */
export const DODGE_STYLE = Object.freeze({ jinker: 'jink', hunter: 'roll', guardian: 'break', grudge: 'break', stubborn: 'break', wingmate: 'break' });
/**
 * A dodge's state (`flying.dodge`, see createFlying): how long lined up, the dodge's time left and the rest after, its
 * side (±1) and count, `by` whose fire it is (a mate's foe's id); and its `pace`, how many times DODGE's rest it takes: 1 a rival's, an ace's longer in the early
 * sectors (pilots.js aceDodgeAt); and its numbers, `ways`, DODGE's or DODGE_GREEN's.
 */
export const createDodge = (pace = 1, ways = DODGE) => ({ lined: 0, left: 0, rest: 0, sign: 1, n: 0, t: 0, by: -1, pace, ways });

/**
 * Who has `w` in their sights: for a rival, an ace or a mate turned against you, you, with them as your target and your
 * lead on them within their dodge's `cone`; for a mate of yours, the first enemy hunting them (ai.js sideQuarry) within JINK_RANGE
 * with its nose within DODGE.cone of them, or a boss whose attack under way is for them (see bossquarry.js warned), or a wave's cruiser whose charge or lane they are in the way of. Else null.
 */
function linedUpBy(w, sim) {
  const p = sim.player;
  if (!(w.wing && w.side === p.side)) return p.alive && p.target === w && p.leadAngle <= w.flying.dodge.ways.cone ? p : null;
  const c = sim.waveCruiser;
  if (c?.alive && (warned(c, w, sim.time) || (c === sim.crescent ? inTheWay(c, w.flight.position) : inLane(sim.cruisers, w.flight.position, w.radius)))) return c;
  for (const e of sim.enemies) {
    if (!fair(e)) continue;
    if (warned(e, w, sim.time)) return e;
    if (sideQuarry(e, sim) !== w) continue;
    const d = _b.copy(w.flight.position).sub(e.flight.position).length();
    if (d < JINK_RANGE && forwardOf(e.flight.quaternion, _fwd).angleTo(_b) <= DODGE.cone) return e;
  }
  return null;
}

/** Where the fire `w` dodges comes from: you (your last seen place with you down), or for a mate of yours the enemy they dodge, if it still flies, else straight ahead of them. */
function fireFrom(w, sim) {
  const p = sim.player;
  if (!(w.wing && w.side === p.side)) return p.alive ? p.flight.position : sim.lastSeen;
  const { by } = w.flying.dodge, e = sim.waveCruiser?.alive && sim.waveCruiser.id === by ? sim.waveCruiser : sim.enemies.find((x) => x.id === by && x.alive);
  return e ? e.flight.position : _b.copy(w.flight.position).addScaledVector(forwardOf(w.flight.quaternion, _fwd), 1);
}

/**
 * The controls `c` of `w` (a named pilot or an ace, changed in place) with their dodge a step on (see DODGE, DODGE_GREEN, DODGE_STYLE): out of a
 * dodge, the time they have been lined up (or hit) runs, and once it passes their delay a dodge starts, to
 * the side of the line of fire (yours, or for a mate their foe's: see linedUpBy) they draw by turns (each dodge the other way, its first by their ship's id); in one,
 * the style steers. Draws nothing.
 */
export function dodgeControls(w, sim, c, dt) {
  const { dodge: d, fly, traits, habit, hitAt } = w.flying, { ways } = d, p = sim.player;
  if (d.left <= 0) {
    d.rest = Math.max(0, d.rest - dt);
    const by = linedUpBy(w, sim), hit = sim.time - hitAt <= ways.hit;
    if (by) d.by = by.id;
    else if (hit) d.by = w.flying.hurtBy;
    d.lined = by || hit ? d.lined + dt : 0;
    const delay = ways.react * fly.react + (c.fire ? ways.hold * traits.nerve : 0);
    if (d.rest > 0 || d.lined < delay) return c;
    d.n++;
    d.sign = (d.n + w.id) % 2 === 0 ? 1 : -1;
    d.left = ways.time * fly.press;
    d.rest = ways.rest * d.pace * fly.press;
    d.t = 0;
    d.lined = 0;
  }
  d.left -= dt;
  d.t += dt;
  const f = w.flight, style = DODGE_STYLE[habit] ?? 'break';
  if (style === 'jink') {
    c.yaw = d.sign * Math.sin(ways.rate * d.t);
    c.pitch = Math.cos(ways.rate * d.t * 0.7);
    c.throttle = 1;
    c.boost = d.t <= ways.kick; // a kick of boost to start it
    return c;
  }
  _line.copy(f.position).sub(fireFrom(w, sim)); // the line of fire, out to them
  if (_line.lengthSq() < 1e-6) forwardOf(f.quaternion, _line);
  _line.normalize();
  _up.set(0, 1, 0);
  _across.crossVectors(_line, Math.abs(_line.y) > 0.9 ? _up.set(1, 0, 0) : _up).normalize().multiplyScalar(d.sign);
  if (style === 'roll') {
    _over.crossVectors(_line, _across);
    const a = ways.rate * d.t * 0.5;
    _desired.copy(_across).multiplyScalar(Math.cos(a)).addScaledVector(_over, Math.sin(a)).addScaledVector(_line, 0.3).normalize();
  } else _desired.copy(_across).addScaledVector(_line, 0.2).normalize();
  const s = steerFor(w, sim, _seek.copy(_desired)); // its own: steerFor writes into _desired
  c.pitch = s.pitch;
  c.yaw = s.yaw;
  c.roll = s.roll;
  c.throttle = 1;
  c.boost = true;
  c.fire = false;
  c.aim = null;
  return c;
}

/**
 * A foe sits on `w`'s tail: within JINK_RANGE and inside JINK_CONE of straight behind it. A mate's foes are the fair
 * enemies; a rival's, you (alive) and your wing.
 */
function chased(w, sim) {
  const f = w.flight;
  forwardOf(f.quaternion, _fwd);
  if (w.role !== 'rival') {
    for (const e of sim.enemies) if (fair(e) && behind(f, e)) return true;
    return false;
  }
  if (sim.player.alive && behind(f, sim.player)) return true;
  for (const o of sim.wing) if (o.alive && behind(f, o)) return true;
  return false;
}

/** Ship `s` sits within JINK_RANGE and JINK_CONE of straight behind flight `f` (its forward in `_fwd`). */
function behind(f, s) {
  _b.copy(s.flight.position).sub(f.position);
  const d = _b.length();
  return d > 1e-6 && d < JINK_RANGE && -_fwd.dot(_b) >= d * JINK_CONE;
}

/** A wingmate rival pulls toward the nearest live, showing ship of their side within ALLY_RANGE, beyond MATE_GAP, at MATE_PULL: into `out`. */
const MATE_PULL = 0.6, MATE_GAP = 60;
function matePull(w, sim, out) {
  const pos = w.flight.position;
  let mate = null, near = ALLY_RANGE;
  for (const e of sim.enemies) {
    if (e === w || !e.alive || e.hidden || e.side !== w.side) continue;
    const d = e.flight.position.distanceTo(pos);
    if (d < near) [mate, near] = [e, d];
  }
  if (mate && near > MATE_GAP) out.addScaledVector(_b.copy(mate.flight.position).sub(pos).divideScalar(near), MATE_PULL);
}

/**
 * `w`'s controls making for its capital's bay (`w.dock`, see the world's dockAlly): for its `point` (out in front of
 * the mouth, then in), closing on it at the capital's speed and a little more, holding its fire, flying round what is
 * ahead on the way out front but not once it turns in, where the slot's walls would turn it off its line. `dock.boosts`: till it is so near its point it boosts (to your satellite's berths: baseshipsup.js).
 */
export function dockControls(w, sim) {
  const d = w.dock;
  const by = makeFor(w, sim, d.point, d.cap.flight.velocity.length(), d.phase === 'approach');
  if (d.boosts) by.boost = w.flight.position.distanceTo(d.point) > d.boosts;
  return by;
}

/** `w`'s controls making for `point`, closing on it at `pace` and a little more, its fire held; `round` what is ahead, or straight at it. */
export function makeFor(w, sim, point, pace, round) {
  const f = w.flight;
  forwardOf(f.quaternion, _fwd);
  const to = _a.copy(point).sub(f.position), dist = to.length();
  if (dist > 1e-6) to.divideScalar(dist);
  else to.copy(_fwd);
  const steer = round ? steerFor(w, sim, to) : steerToward(f, to);
  const want = pace + Math.min(dist * 0.8, w.params.maxSpeed);
  return { ...steer, throttle: throttleFor(f, w.params, want), boost: false, fire: false, aim: null };
}

/**
 * `w`'s gun: how fast its shots fly, and how near an enemy must be for it to fire: WING_GUN's reach, or an elite's kit
 * gun's own where that is shorter (a scatter gun's). Shared, never built per call.
 */
function gunOf(w, sim) {
  const shot = w.kit?.primary?.shot;
  _gun.speed = shot ? shot.speed : sim.tuning.boltSpeed;
  _gun.reach = shot ? Math.min(WING_GUN.reach, shot.speed * shot.life) : WING_GUN.reach;
  return _gun;
}

/** A fair enemy (not one yours to take, see yoursToTake) within `reach` across `w`'s nose cone, or null: the one a wingman flying your wing fires at; holding (see dutyOf), only one shooting at you or at them. */
function crossing(w, sim, reach) {
  const f = w.flight, holds = w.mind.duty === 'hold';
  for (const e of sim.enemies) {
    if (!fairFor(w, e) || yoursToTake(e) || (holds && !onYou(e, sim) && !onWing(e, sim))) continue;
    _rel.copy(e.flight.position).sub(f.position);
    if (_rel.length() < reach && _fwd.angleTo(_rel) < WING_GUN.cone) return e;
  }
  return null;
}
