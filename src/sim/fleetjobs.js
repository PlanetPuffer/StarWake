// A battle fleet's ships and what each is for (see docs/superpowers/specs/2026-12-21-fleet-war-design.md §3 to §5, and
// its "Built": build 2). A capital carries sixty, in groups that each have a job; its bays send them out one group at a
// time in its side's fixed order, the last twelve once a hull bar has passed half. A ship with a goal holds it until something
// near shoots it, turns on that for a while, then takes its goal up again. What each group is and when it may leave, what
// each ship goes for (stepTasks) and where it waits; the world launches them, flies them and does the damage (see
// world.js stepLaunches and hurt). Pure: it reads the ships it is handed and writes only their tasks, quarries and posts.
import { Vector3 } from 'three';
import { QUARRY_EVERY, onDuty } from './ai.js';
import { BATTERY, BAY, COOLANT, EMITTER, ENGINE, NAVY } from './capitalraid.js';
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

/**
 * The order each side's groups leave in, until a commander chooses (the design, §6): the Compact answers, its swarms and
 * interceptors first; the Hegemony hits first, its breakers and bombing runs. The same groups for both, and evenly
 * matched so (see tests/battlemodel.test.js): in one order for both the Compact won by about a seventh of a bar either
 * way round, since a Meridian's rings shield its guns while a Bastion's terraces stand open.
 */
export const FLEET_ORDER = Object.freeze({
  compact: Object.freeze([
    'swarm', 'interceptors', 'bombing', 'guards', 'interceptors', 'navy', 'swarm', 'interceptors', 'breakers', 'swarm', 'raiders',
    'bombing', 'breakers', 'swarm', 'guards', 'navy',
  ]),
  hegemony: Object.freeze([
    'breakers', 'bombing', 'swarm', 'bombing', 'navy', 'breakers', 'interceptors', 'swarm', 'interceptors', 'guards', 'raiders',
    'swarm', 'navy', 'interceptors', 'swarm', 'guards',
  ]),
});
/** …and the last twelve, an elite leading each group, held until a hull bar has passed half: then they leave next. */
export const FLEET_LAST = Object.freeze(['bombing', 'breakers', 'raiders', 'interceptors']);
/** The turning point: the first hull bar down to this share. */
export const TURNING_POINT = 0.5;

/** A group leaves this long after the one before at the quickest… */
export const GROUP_EVERY = 14;
/** …with room for all of it among this many of its fleet's ships out, this many from the turning point (the budget: see tests/fleetperf.test.js). */
export const FLEET_OUT = 14;
export const FLEET_OUT_MOST = 18;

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
/** Your distance counts as this many times itself to a fleet's ship choosing whom to fight. */
export const FLEET_YOU = 1;

/** The groups a capital of `side` carries, in the order they leave: each `{ job, ships, count, last }`; `extra` more swarms after the first (a General's: see the rank perks' `extraSquads`). */
export function fleetGroups(side, extra = 0) {
  const group = (job, last = false) => {
    const flown = JOBS[job].map((s, i) => ({ ...s, role: s.role === 'navy' ? NAVY[side] ?? NAVY.compact : s.role, lead: i === 0, elite: last && i === 0 }));
    return { job, ships: flown, count: flown.length, last };
  };
  const own = FLEET_ORDER[side] ?? FLEET_ORDER.compact, first = own.indexOf('swarm') + 1;
  const order = [...own.slice(0, first), ...Array(extra).fill('swarm'), ...own.slice(first)];
  return [...order.map((job) => group(job)), ...FLEET_LAST.map((job) => group(job, true))];
}

/** The next of `groups` (those still aboard, in order) to leave, or -1: the last twelve go first once `turned`, and never before. */
export function nextGroup(groups, turned) {
  const last = groups.findIndex((g) => g.last);
  return turned && last >= 0 ? last : groups.length > 0 && !groups[0].last ? 0 : -1;
}

/** How long after a group the next may leave, with `standing` of the `bays` it came with: the fewer, the slower. */
export const groupGap = (standing, bays) => (standing > 0 ? GROUP_EVERY * Math.sqrt(bays / standing) : Infinity);

/** What a fleet ship is about: its `kind`, the capital it flies from (`home`) and the other (`foe`), and its goal's state (see stepTasks). */
export const createTask = (kind, home, foe) => ({
  kind, home, foe,
  mark: null,       // what it holds: a part for the heavy kinds, a heavy ship for a hunter
  on: null,         // who it has turned on…
  until: -Infinity, // …and until when
  deaf: -Infinity,  // it is turned by nobody before this
  look: 0,          // when it next looks for someone to fight
  hitBy: null,      // the last ship to hit it, not yet answered (see wasHit)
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
 * between: see targeting.js facing); a raider the bay `berth` (by its slot) before any other. Null with none.
 */
export function partFor(kind, cap, from, open, berth = null) {
  let best = null, bestOrder = Infinity, bestD = Infinity;
  for (const p of cap.parts) {
    if (!p.alive || p.hidden || !open(p)) continue;
    const k = kind === 'raid' && berth !== null && p.role === BAY && p.mount.bay === berth ? -1 : ORDERS[kind](p);
    if (k > bestOrder) continue;
    const d = p.flight.position.distanceToSquared(from) * (facing(p, from) ? 1 : FACING_AWAY ** 2);
    if (k < bestOrder || d < bestD) [best, bestOrder, bestD] = [p, k, d];
  }
  return best;
}

/**
 * The battle's war, for stepTasks: `fleets`, its two (each `{ cap, ships, foes }`: its ships out and whom they may
 * fight), the `middle` between their capitals and each one's guards' `post`, both as a flight a ship may fly at.
 */
export function createWar(ours, theirs) {
  const spot = () => ({ position: new Vector3(), velocity: new Vector3() });
  for (const f of [ours, theirs]) Object.assign(f, { ships: [], foes: [], post: spot() });
  return { fleets: [ours, theirs], middle: spot() };
}

/** Where a fleet ship of `kind` from capital `home` waits with nobody to fight. */
export const postOf = (war, home, kind) => (kind === 'guard' ? war.fleets.find((f) => f.cap === home).post : war.middle);

export { onDuty };

/** Whether `ship` can be fought: flying and seen, neither in a bay nor making for one. */
const fair = (s) => s.alive && !s.dock && !s.landing && !s.unseen;

/** The nearest to `ship` of `foes` that can be fought within `reach` of `centre` (you at FLEET_YOU of your distance), or null. */
function nearest(ship, foes, you, centre = null, reach = Infinity) {
  let best = null, bestD = Infinity;
  for (const f of foes) {
    if (!fair(f) || (centre && f.flight.position.distanceToSquared(centre) > reach * reach)) continue;
    const d = f.flight.position.distanceTo(ship.flight.position) * (f === you ? FLEET_YOU : 1);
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
 * Every fleet ship's task a step on, before it thinks: `now` the sim's time, `you` the player and `open` the world's word
 * on a part. A ship on a goal (a heavy one's part, a hunter's bomber, breaker or raider) holds it (its `ai.quarry`, which
 * ai.js leaves to its task) until it is gone; hit from within TURN_REACH it turns on who hit it for TURN_TIME, or until
 * they are down, docked or away; then it goes back, deaf for DEAF_TIME. The rest fight whoever is near what they keep: a
 * swarm the middle, the guards their capital, a run's darts the ship they fly with. With nobody there each waits at its
 * post (see postOf).
 */
export function stepTasks(war, now, you, open) {
  const [a, b] = war.fleets, from = a.cap.flight.position, to = b.cap.flight.position;
  war.middle.position.copy(from).add(to).multiplyScalar(0.5);
  a.post.position.copy(to).sub(from).normalize().multiplyScalar(GUARD_POST).add(from);
  b.post.position.copy(from).sub(to).normalize().multiplyScalar(GUARD_POST).add(to);
  for (const fleet of war.fleets) for (const e of fleet.ships) {
    if (e.alive && !e.dock && !arriving(e)) e.ai.quarry = goal(e, war, fleet, now, you, open);
  }
}

/** What fleet ship `e` goes for this step (see stepTasks): a ship, a part, you, or null for its post. */
function goal(e, war, fleet, now, you, open) {
  const t = e.task, hit = t.hitBy;
  t.hitBy = null;
  if (t.on) {
    if (now < t.until && fair(t.on) && near(e, t.on)) return t.on;
    t.on = null;
    t.deaf = now + DEAF_TIME;
  }
  const held = HEAVY.has(t.kind) ? part(e, t, you, open) : t.kind === 'hunt' ? heavy(e, t, fleet, now) : null;
  if (held && hit && now >= t.deaf && fair(hit) && near(e, hit)) {
    t.on = hit;
    t.until = now + TURN_TIME;
    return hit;
  }
  return held ?? company(e, t, war, fleet, now, you);
}

const near = (e, s) => e.flight.position.distanceToSquared(s.flight.position) <= TURN_REACH * TURN_REACH;

/** The part heavy ship `e` holds: the one it has while it stands open, else its kind's next (see partFor), or null with none. */
function part(e, t, you, open) {
  const cap = t.foe;
  if (!cap.alive || cap.hullBar.hp <= 0) return (t.mark = null);
  const berth = t.kind === 'raid' && you?.landing?.cap === cap ? cap.plan.bays.indexOf(you.landing.bay) : null;
  if (t.mark?.alive && open(t.mark) && !(berth !== null && t.mark.mount.bay !== berth)) return t.mark;
  return (t.mark = partFor(t.kind, cap, e.flight.position, open, berth));
}

/** The bomber, breaker or raider hunter `e` holds: until it is gone or makes for a bay, then the nearest, looked for every QUARRY_EVERY. */
function heavy(e, t, fleet, now) {
  if (t.mark && fair(t.mark)) return t.mark;
  if (now < t.look) return (t.mark = null);
  return (t.mark = nearestOf(e, fleet.foes, (kind) => HEAVY.has(kind)));
}

/** Whom `e`, with no goal, fights: looked for every QUARRY_EVERY, and at once when the last is gone. */
function company(e, t, war, fleet, now, you) {
  if (t.kind === 'screen') {
    if (!t.charge || !fair(t.charge)) t.charge = nearestOf(e, fleet.ships, (kind) => HEAVY.has(kind));
    e.ai.guard = t.charge; // it flies off its flank with nobody near (see ai.js dart)
  } else if (e.role === 'aegis' && (!t.charge || !fair(t.charge))) t.charge = nearestOf(e, fleet.ships, (kind) => kind === 'bomb'); // see ai.js aegisStation
  const q = e.ai.quarry;
  if (now < t.look && (q === null || (fair(q) && !q.mount))) return q;
  t.look = now + QUARRY_EVERY;
  if (t.kind === 'swarm') return nearest(e, fleet.foes, you, war.middle.position, MIDDLE_REACH);
  if (t.kind === 'guard') return nearest(e, fleet.foes, you, t.home.flight.position, GUARD_REACH);
  if (t.charge) return nearest(e, fleet.foes, you, t.charge.flight.position, SCREEN_REACH);
  return nearest(e, fleet.foes, you);
}
