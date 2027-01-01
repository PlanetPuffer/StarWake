// A battle fleet's ships and what each is for (see docs/superpowers/specs/2026-12-21-fleet-war-design.md §3 to §5, and
// its "Built": build 2). A capital carries sixty, in groups that each have a job; its bays send them out one group at a
// time as its commander chooses (see commander.js), the last twelve when it spends them. A ship with a goal holds it until
// something near shoots it, turns on that for a while, then takes its goal up again. What each group is and how the
// reserve keeps them, what each ship goes for (stepTasks) and where it waits; the world launches them, flies them and
// does the damage (see world.js stepLaunches and hurt). Pure: it reads the ships it is handed and writes only their
// tasks, quarries and posts, and the reserve.
import { Vector3 } from 'three';
import { QUARRY_EVERY, onDuty } from './ai.js';
import { BATTERY, BAY, COOLANT, EMITTER, ENGINE, NAVY } from './capitalraid.js';
import { harmShare } from './bossquarry.js';
import { vitalPart } from './cruiser.js';
import { atCapital } from './destroyer.js';
import { DESTROYERS_AT, stationOf } from './battle.js';
import { arriving } from './hyperspace.js';
import { FACING_AWAY, facing } from './targeting.js';

const ships = (...list) => Object.freeze(list.map(([role, kind]) => Object.freeze({ role, kind })));
/**
 * Each job's group, its ships in the order they leave, each `{ role, kind }`: the kind is what it does (see stepTasks).
 * `navy` stands for the side's own warship (see NAVY): an Aegis shelters a bombing run's frigate, a Tether drags the
 * nearest foe off its line.
 */
export const JOBS = Object.freeze({
  interceptors: ships(['strafer', 'hunt'], ['strafer', 'hunt'], ['strafer', 'hunt']),
  swarm: ships(['dart', 'swarm'], ['dart', 'swarm'], ['dart', 'swarm'], ['dart', 'swarm']),
  bombing: ships(['frigate', 'bomb'], ['dart', 'screen'], ['frigate', 'bomb'], ['dart', 'screen']),
  breakers: ships(['gunboat', 'break'], ['gunboat', 'break']),
  raiders: ships(['gunboat', 'raid'], ['dart', 'screen'], ['dart', 'screen']),
  guards: ships(['strafer', 'guard'], ['strafer', 'guard'], ['strafer', 'guard']),
  navy: ships(['navy', 'navy']),
});
/** The kinds that go for a capital's parts, and break them (see world.js hurt): they carry its missiles and heavy guns. */
export const HEAVY = Object.freeze(new Set(['bomb', 'break', 'raid']));

/** The jobs that go for a capital's parts, a run of any of them a bomber out (see commander.js order), the likeliest first. */
export const ATTACKS = Object.freeze(['bombing', 'breakers', 'raiders']);

/** How many groups of each job a capital carries, its commander's to send (see commander.js)… */
export const FLEET = Object.freeze({ interceptors: 3, swarm: 4, bombing: 2, breakers: 2, raiders: 1, guards: 2, navy: 2 });
/** …and the last twelve, an elite leading each group, held until it spends them. */
export const FLEET_LAST = Object.freeze(['bombing', 'breakers', 'raiders', 'interceptors']);

/** A group leaves this long after the one before at the quickest… */
export const GROUP_EVERY = 14;
/** …with room for all of it among this many of its fleet's ships out, this many from the turning point (the budget: see tests/fleetperf.test.js). */
export const FLEET_OUT = 14;
export const FLEET_OUT_MOST = 17;

/** A ship going for something turns on whoever hits it from within this… */
export const TURN_REACH = 350;
/** …for this long… */
export const TURN_TIME = 8;
/** …and, back on its goal, is turned by nobody for this long. */
export const DEAF_TIME = 10;

/** A run's darts, and the Aegis that shelters it, take whoever comes this near the ship they fly with. */
export const SCREEN_REACH = 350;
/** The guards take whoever comes this near their own capital, and wait this far off it toward the other. */
export const GUARD_REACH = 700;
export const GUARD_POST = 350;
/** The swarms hold the middle, between the two capitals: they take whoever is this near it. */
export const MIDDLE_REACH = 650;

/**
 * The groups a capital of `side` carries: each `{ job, ships, last }`, a ship its `role`, `kind`, `job` and place in it;
 * `extra` more swarms (a General's: see the rank perks' `extraSquads`).
 */
export function fleetGroups(side, extra = 0) {
  const group = (job, last = false) => ({
    job, last,
    ships: JOBS[job].map((s, i) => ({ ...s, job, role: s.role === 'navy' ? NAVY[side] ?? NAVY.compact : s.role, lead: i === 0, elite: last && i === 0, flank: (i >> 1) % 2 ? -1 : 1 })),
  });
  return [
    ...Object.entries(FLEET).flatMap(([job, n]) => Array.from({ length: n + (job === 'swarm' ? extra : 0) }, () => group(job))),
    ...FLEET_LAST.map((job) => group(job, true)),
  ];
}

/**
 * Takes `weight` of ships (each `weighs(role)`) out of the reserve `groups` for a destroyer: whole groups, never the last
 * twelve, those of gunboats and frigates first, then the heaviest, of the job with most groups aboard; what that frees
 * over `weight` comes back as darts.
 */
export function makeRoom(groups, weight, weighs) {
  const heft = (g) => g.ships.reduce((n, s) => n + weighs(s.role), 0), heavy = (g) => g.ships.some((s) => HEAVY.has(s.kind));
  const like = (g) => groups.reduce((n, x) => n + (x.job === g.job && !x.last), 0);
  const before = (a, b) => heavy(a) - heavy(b) || heft(a) - heft(b) || like(a) - like(b);
  const dart = groups.flatMap((g) => g.ships).find((s) => s.kind === 'swarm');
  let left = weight;
  while (left > 0) {
    const g = groups.reduce((best, x) => (!x.last && (!best || before(x, best) > 0) ? x : best), null);
    if (!g) return;
    groups.splice(groups.indexOf(g), 1);
    left -= heft(g);
  }
  if (left < 0) groups.push({ job: 'swarm', last: false, ships: Array.from({ length: -left }, (_, i) => ({ ...dart, lead: i === 0 })) });
}

/** Whether group `g` can go: an attack only with a ship to make it (not its darts alone). */
export const manned = (g) => !ATTACKS.includes(g.job) || g.ships.some((s) => HEAVY.has(s.kind));

/**
 * The group of `groups` that goes when job `job` is sent, or null with none: one of the last twelve first once they are
 * `spent`, never before; else the fullest.
 */
export function groupFor(groups, job, spent) {
  let best = null;
  for (const g of groups) {
    if (g.job !== job || !manned(g)) continue;
    if (g.last) {
      if (spent) return g;
    } else if (!best || g.ships.length > best.ships.length) best = g;
  }
  return best;
}

/**
 * Repaired ship `ship` is back in the reserve `groups` under its job (one sent after you, or of an extra wave, an interceptor again): in the
 * first `mended` group, one of repaired ships, short of one of its kind, else the first of a new one; the escort's
 * together.
 */
export function rejoin(groups, ship) {
  if (ship.kind === 'chase' || ship.kind === 'avenge') ship.kind = 'hunt';
  const seats = (list) => list.reduce((n, s) => n + (s.kind === ship.kind), 0), full = JOBS[ship.job] ? seats(JOBS[ship.job]) : Infinity;
  const g = groups.find((x) => x.job === ship.job && x.mended && seats(x.ships) < full);
  if (g) g.ships.push(ship);
  else groups.push({ job: ship.job, last: false, mended: true, ships: [ship] });
}

/** A bay lost takes this much of its share of the reserve with it. */
export const BAY_TAKES = 0.5;
/**
 * One of a capital's `bays` standing is lost with half its share of the reserve `groups`: one ship at a time from the job
 * with most aboard, the last twelve spared. Returns how many.
 */
export function loseShare(groups, bays) {
  const lost = Math.round((groups.reduce((n, g) => n + g.ships.length, 0) / bays) * BAY_TAKES);
  let n = 0;
  for (; n < lost; n++) {
    const aboard = {};
    for (const g of groups) if (!g.last) aboard[g.job] = (aboard[g.job] ?? 0) + g.ships.length;
    const job = Object.keys(aboard).reduce((a, b) => (a === null || aboard[b] > aboard[a] ? b : a), null);
    if (job === null) break;
    const at = groups.findLastIndex((g) => g.job === job && !g.last);
    groups[at].ships.pop();
    if (groups[at].ships.length === 0) groups.splice(at, 1);
  }
  return n;
}

/** How long after a group the next may leave, with `standing` of the `bays` it came with: the fewer, the slower. */
export const groupGap = (standing, bays) => (standing > 0 ? GROUP_EVERY * Math.sqrt(bays / standing) : Infinity);

/** What a fleet ship is about: its `kind`, the capital it flies from (`home`) and the other (`foe`), and its goal's state (see stepTasks). */
export const createTask = (kind, home, foe) => ({
  kind, home, foe,
  mark: null,       // what it holds: a part for the heavy kinds, a heavy ship for a hunter (one sent after you holds you)
  on: null,         // who it has turned on…
  until: -Infinity, // …and until when
  deaf: -Infinity,  // it is turned by nobody before this
  look: 0,          // when it next looks for someone to fight
  hitBy: null,      // the last ship to hit it, not yet answered (see wasHit)
  lure: null,       // a decoy a heavy ship goes for while it burns, before what it holds (see capitalguard.js)
  charge: null,     // whom a screen flies with, and an Aegis shelters
});

/** A fleet ship about `task` is hit by `ship` (never a capital's gun: they turn nobody). */
export function wasHit(task, ship) {
  task.hitBy = ship;
}

/** What opens a section (see capitalraid.js STEPS). */
const opens = (p) => p.role === EMITTER || p.role === BATTERY || p.role === COOLANT;
/** What each heavy kind goes for first, lowest first: a bombing run the open guns and nodes, then the bays, then what opens a section; breakers what opens one, then as a bombing run; raiders the bays. */
const ORDERS = Object.freeze({
  bomb: (p) => (p.role === ENGINE ? 3 : opens(p) && p.role !== BATTERY ? 2 : p.role === BAY ? 1 : 0),
  break: (p) => (opens(p) ? 0 : 1 + ORDERS.bomb(p)),
  raid: (p) => (p.role === BAY ? 0 : 1 + ORDERS.bomb(p)),
});

/**
 * What a heavy ship of `kind` at `from` goes for among capital `cap`'s parts: of the standing ones it can hurt (`open`,
 * the world's), the nearest of those its kind goes for first, one facing it before one facing away (its own hull
 * between: see targeting.js facing). Null with none.
 */
export function partFor(kind, cap, from, open) {
  let best = null, bestOrder = Infinity, bestD = Infinity;
  for (const p of cap.parts) {
    if (!p.alive || p.hidden || !open(p)) continue;
    const k = ORDERS[kind](p);
    if (k > bestOrder) continue;
    const d = p.flight.position.distanceToSquared(from) * (facing(p, from) ? 1 : FACING_AWAY ** 2);
    if (k < bestOrder || d < bestD) [best, bestOrder, bestD] = [p, k, d];
  }
  return best;
}

/**
 * The battle's war, for stepTasks: `fleets`, its two (each `{ cap, ships, foes }`: its ships out and whom they may
 * fight), the `middle` between their capitals, each one's guards' `post` and its destroyers' `stations`, all as a flight a ship may fly at.
 */
export function createWar(ours, theirs) {
  const spot = () => ({ position: new Vector3(), velocity: new Vector3() });
  for (const f of [ours, theirs]) Object.assign(f, { ships: [], foes: [], post: spot(), stations: DESTROYERS_AT.map(spot) });
  const war = { fleets: [ours, theirs], middle: spot() };
  setPosts(war);
  return war;
}

/** Sets where those with nobody to fight wait, and the destroyers' stations, by where the capitals are. */
function setPosts(war) {
  const [a, b] = war.fleets, from = a.cap.flight.position, to = b.cap.flight.position;
  war.middle.position.copy(from).add(to).multiplyScalar(0.5);
  a.post.position.copy(to).sub(from).normalize().multiplyScalar(GUARD_POST).add(from);
  b.post.position.copy(from).sub(to).normalize().multiplyScalar(GUARD_POST).add(to);
  for (let i = 0; i < DESTROYERS_AT.length; i++) {
    stationOf(a.cap, b.cap, i, a.stations[i].position);
    stationOf(b.cap, a.cap, i, b.stations[i].position);
  }
}

/** Where a fleet ship of `kind` from capital `home` waits with nobody to fight; a destroyer, the `place`th of its side, where it always fights. */
export function postOf(war, home, kind, place = 0) {
  const fleet = war.fleets.find((f) => f.cap === home);
  return kind === 'guard' ? fleet.post : kind === 'destroyer' ? fleet.stations[place] : war.middle;
}

export { onDuty };

/** Whether `ship` can be fought: flying and seen, neither in a bay nor making for one. */
const fair = (s) => s.alive && !s.dock && !s.landing && !s.unseen;

/** The nearest to `ship` of `foes` that can be fought within `reach` of `centre`, or null. */
function nearest(ship, foes, centre = null, reach = Infinity) {
  let best = null, bestD = Infinity;
  for (const f of foes) {
    if (!fair(f) || (centre && f.flight.position.distanceToSquared(centre) > reach * reach)) continue;
    const d = f.flight.position.distanceToSquared(ship.flight.position);
    if (d < bestD) [best, bestD] = [f, d];
  }
  return best;
}

/** The nearest to `ship` of `list` whose task's kind is `match`ed and that is not making for a bay, or null. */
function nearestOf(ship, list, match) {
  let best = null, bestD = Infinity;
  for (const f of list) {
    if (!f.task || !fair(f) || !match(f.task.kind)) continue;
    const d = f.flight.position.distanceToSquared(ship.flight.position);
    if (d < bestD) [best, bestD] = [f, d];
  }
  return best;
}

/**
 * Every fleet ship's task a step on, before it thinks: `now` the sim's time, `you` the player, `open` the world's word
 * on a part and `sees(e, part)` whether a shot of `e`'s comes to it. A ship on a goal (a heavy one's part, a hunter's bomber, breaker or raider) holds it (its `ai.quarry`, which
 * ai.js leaves to its task) until it is gone; a hunter sent after you (`chase`) holds you while you can be fought. Hit
 * from within TURN_REACH it turns on who hit it for TURN_TIME, or until they are down, docked or away; then it goes back,
 * deaf for DEAF_TIME. The rest fight whoever is near what they keep: a swarm the middle, the guards their capital, a run's
 * darts the ship they fly with. With nobody there each waits at its post (see postOf).
 */
export function stepTasks(war, now, you, open, sees) {
  setPosts(war);
  for (const fleet of war.fleets) for (const e of fleet.ships) {
    if (e.alive && !e.dock && !arriving(e)) e.ai.quarry = goal(e, war, fleet, now, you, open, sees);
  }
}

/** What fleet ship `e` goes for this step (see stepTasks): a ship, a part, you, or null for its post. */
function goal(e, war, fleet, now, you, open, sees) {
  const t = e.task, hit = t.hitBy;
  t.hitBy = null;
  if (t.kind === 'destroyer') { // on whom it began an attack till that is over; its turn at the capital come, a part, whoever hits it
    const q = e.ai.quarry;
    if (e.attacks.now !== null && q && (q.mount ? q.alive : fair(q))) return q;
    const at = atCapital(e.attacks) ? inSight(e, t, open, sees, now) : null;
    if (at) return at;
  }
  const on = stillOn(e, t, now);
  if (on) return on;
  const held = t.lure?.alive ? t.lure : HEAVY.has(t.kind) ? part(e, t, you, open) : t.kind === 'chase' && fair(you) ? you : t.kind === 'avenge' ? avenged(e, t, fleet, now) : t.kind === 'hunt' || t.kind === 'chase' ? heavy(e, t, fleet, now) : null;
  return turnOn(e, t, held || t.kind === 'destroyer' ? hit : null, now) ?? held ?? company(e, t, war, fleet, now);
}

/** Whom ship `e`, turned by state `t` (`{ on, until, deaf }`), is still on at `now`; null once done, when it goes back deaf for DEAF_TIME. */
export function stillOn(e, t, now) {
  if (!t.on) return null;
  if (now < t.until && fair(t.on) && near(e, t.on)) return t.on;
  t.on = null;
  t.deaf = now + DEAF_TIME;
  return null;
}

/** `e`, on a goal, is hit by `hit` (or null): from within TURN_REACH it turns on them for TURN_TIME, unless deaf. Returns whom, or null. */
export function turnOn(e, t, hit, now) {
  if (!hit || now < t.deaf || !fair(hit) || !near(e, hit)) return null;
  t.on = hit;
  t.until = now + TURN_TIME;
  return hit;
}

const near = (e, s) => e.flight.position.distanceToSquared(s.flight.position) <= TURN_REACH * TURN_REACH;

/** The kinds that go for the enemy's cruiser, while it stands, before its capital. */
const CRUISER_FIRST = Object.freeze(new Set(['break', 'raid']));

/**
 * The part heavy ship `e` holds: the one it has while it stands open, else its kind's next (see partFor), or null with
 * none; a breaker or a raider those that keep the enemy's cruiser alive before any other, the nearest first; then a raider
 * the bay you are docked in, while it can hurt it.
 */
function part(e, t, you, open) {
  const cap = t.foe;
  if (!cap.alive || cap.hullBar.hp <= 0) return (t.mark = null);
  if (CRUISER_FIRST.has(t.kind) && !e.extra && cap.cruiser?.alive) return t.mark?.alive && t.mark.mount.host === cap.cruiser ? t.mark : (t.mark = vitalPart(cap.cruiser, e.flight.position));
  const berth = t.kind === 'raid' && you?.landing?.cap === cap ? cap.parts.find((p) => p.role === BAY && p.alive && cap.plan.bays[p.mount.bay] === you.landing.bay) : null;
  if (berth && open(berth)) return (t.mark = berth);
  if (t.mark?.alive && open(t.mark)) return t.mark;
  return (t.mark = partFor(t.kind, cap, e.flight.position, open));
}

/**
 * The part destroyer `e`, which stands off and fires straight, holds: while it stands open in its sight, else the nearest
 * that does, as a breaker's are chosen, looked for every QUARRY_EVERY. Null with none.
 */
function inSight(e, t, open, sees, now) {
  const cap = t.foe;
  if (!cap.alive || cap.hullBar.hp <= 0) return null;
  if (t.mark?.mount && t.mark.alive && open(t.mark) && sees(e, t.mark)) return t.mark;
  if (now < t.look) return null;
  t.look = now + QUARRY_EVERY;
  return (t.mark = partFor('break', cap, e.flight.position, (p) => open(p) && facing(p, e.flight.position) && sees(e, p)));
}

/** The bomber, breaker or raider hunter `e` holds: until it is gone or makes for a bay, then the nearest, looked for every QUARRY_EVERY. */
function heavy(e, t, fleet, now) {
  if (t.mark && fair(t.mark)) return t.mark;
  if (now < t.look) return (t.mark = null);
  return (t.mark = nearestOf(e, fleet.foes, (kind) => HEAVY.has(kind)));
}

/**
 * Whom `e`, of an extra wave (see extrawave.js), goes for: whoever of its foes lately did its capital the most harm (you, a
 * squadmate, a named pilot or a ship of the fleet), held until they are gone or making for a bay; with none, as a hunter.
 */
function avenged(e, t, fleet, now) {
  if (t.mark && fair(t.mark)) return t.mark;
  if (now < t.look) return (t.mark = null);
  let most = 0;
  for (const f of fleet.foes) {
    if (!fair(f)) continue;
    const share = harmShare(fleet.cap, f.id, now);
    if (share > most) [t.mark, most] = [f, share];
  }
  return most > 0 ? t.mark : heavy(e, t, fleet, now);
}

/** Whom `e`, with no goal, fights: looked for every QUARRY_EVERY, and at once when the last is gone. */
function company(e, t, war, fleet, now) {
  if (t.kind === 'screen') {
    if (!t.charge || !fair(t.charge)) t.charge = nearestOf(e, fleet.ships, (kind) => HEAVY.has(kind));
    e.ai.guard = t.charge; // it flies off its flank with nobody near (see ai.js dart)
  } else if (e.role === 'aegis' && (!t.charge || !fair(t.charge))) t.charge = nearestOf(e, fleet.ships, (kind) => kind === 'bomb'); // see ai.js aegisStation
  const q = e.ai.quarry;
  if (now < t.look && (q === null || (fair(q) && !q.mount))) return q;
  t.look = now + QUARRY_EVERY;
  if (t.kind === 'swarm') return nearest(e, fleet.foes, war.middle.position, MIDDLE_REACH);
  if (t.kind === 'guard') return nearest(e, fleet.foes, t.home.flight.position, GUARD_REACH);
  if (t.charge) return nearest(e, fleet.foes, t.charge.flight.position, SCREEN_REACH);
  return nearest(e, fleet.foes);
}
