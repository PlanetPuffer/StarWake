// A battle fleet's commander, one brain for each capital (the fleet war design, §6; its "Built", build 3): what it saw ten
// seconds ago in, the job of the next group out. It looks across once a second (viewOf), acts on the look that is SEE_LATE
// old (watch), and with a group due (see the world's stepLaunches) scores every job on it and sends the best that fits
// (order), but never lets its bombers run out; it decides when its last twelve go, and answers your breaking its capital
// with a group sent after you. Two tempers, one set of rules. Pure: it reads what it is handed and writes only itself.
import { BAY, ENGINE, behindDoor, dark, open, silenced, works } from './capitalraid.js';
import { ATTACKS, GUARD_REACH, HEAVY, JOBS, groupFor, manned } from './fleetjobs.js';

/** It looks this often (s), and acts on what it saw this long ago. */
export const LOOK_EVERY = 1;
export const SEE_LATE = 10;
/** With a group due and nothing fit to send, it thinks again after this. */
export const THINK_EVERY = 0.5;

/** The turning point: the first hull bar down to this share. Neither side spends its last twelve before it, unless its bays are going. */
export const TURNING_POINT = 0.5;
/** A side that answers spends its last twelve this far behind (a share of a bar)… */
export const BEHIND = 0.05;
/** …or with either bar this low. */
export const LAST_CALL = 0.3;
/** Either side spends them once no more than this many of its bays stand (two and their twins, of eight): with none they never leave. */
export const LAST_BAYS = 4;

/** Bombers never go to zero: with fewer than this many of its ships that break parts out, the next group is an attack. */
export const BOMBERS_LEAST = 2;
/** …and with no more than that out, no other job takes the last of the room: this many places are kept for the next run. */
export const RUN_ROOM = JOBS.bombing.length;
/** No job is over half of what is out once its group has left, or this many if that is more. */
export const JOB_LEAST = 4;

/** You break this many of its capital's parts within this long, and its next interceptors hunt you. */
export const HUNT_PARTS = 3;
export const HUNT_WITHIN = 30;
/** It remembers you landed for this long. */
const LANDED_FOR = 60;
/** Its own warship goes with a bombing run, or to one that is out, after this (s into the sector)… */
export const NAVY_AFTER = 60;
/** …and a group waits this long, at most, for room for it. */
export const NAVY_WAIT = 15;

/**
 * What a side adds to a job's score, and whether it spends its last twelve `first`, at the turning point: the Hegemony
 * hits first, its breakers and runs before anything; the Compact answers, sending breakers only to keep its bombers out.
 * The breakers' numbers even the unaided battle (see tests/battlemodel.test.js): a gunboat at a part does the most, and
 * a Bastion's guns stand open to one where a Meridian's are under its rings.
 */
export const TEMPERS = Object.freeze({
  compact: Object.freeze({ interceptors: 0.2, guards: 0.2, breakers: -1.5, first: false }),
  hegemony: Object.freeze({ bombing: 0.4, breakers: 1.5, first: true }),
});

/** The commander of a capital of `side`: its `seen` looks, oldest first, the times you broke a part of its capital, whether it owes you a `hunt`, whether its last twelve are `spent`, since when a group has `waited` for its warship. */
export const createCommander = (side) => ({ temper: TEMPERS[side] ?? TEMPERS.compact, seen: [], broken: [], hunt: false, spent: false, waited: null });

/**
 * What `mine`'s commander sees at `now` (fleets of a war, see fleetjobs.js createWar): of `foe`'s ships out, those that
 * break parts (`heavy`) and the interceptors (`hunters`); its capital's standing parts `shut` and `open` to a bomber (a
 * bay behind its door two shut; an engine, or a gun gone dark, neither), its `bays` and its `bar`; of its own capital, the
 * bar (`mine`) and how many foes are `near` it; and when `you` last `landed` with the foe.
 */
export function viewOf(mine, foe, now, you, last = null) {
  const v = { at: now, heavy: 0, hunters: 0, near: 0, shut: 0, open: 0, bays: 0, bar: share(foe.cap), mine: share(mine.cap), landed: last?.landed ?? -Infinity };
  for (const e of foe.ships) {
    if (HEAVY.has(e.task.kind)) v.heavy++;
    else if (e.berth?.job === 'interceptors') v.hunters++;
  }
  const home = mine.cap.flight.position;
  for (const e of mine.foes) if (e.flight.position.distanceToSquared(home) < GUARD_REACH * GUARD_REACH) v.near++;
  for (const p of foe.cap.parts) {
    if (!works(p) || p.hidden || p.role === ENGINE) continue;
    if (p.role === BAY) v.bays++;
    if (silenced(p) || dark(p)) continue;
    if (open(p)) v.open++;
    else v.shut += behindDoor(p) ? 2 : 1;
  }
  if (you?.landing?.cap === foe.cap) v.landed = now;
  return v;
}

const share = (cap) => cap.hullBar.hp / cap.hullBar.max;

/** Look `view` is taken: kept until a later one is SEE_LATE old. */
export function watch(c, view) {
  c.seen.push(view);
  while (c.seen.length > 1 && c.seen[1].at <= view.at - SEE_LATE) c.seen.shift();
}

/** You broke a part of its capital at `now`: HUNT_PARTS within HUNT_WITHIN and it owes you a hunt. */
export function broke(c, now) {
  c.broken = [...c.broken.filter((t) => now - t < HUNT_WITHIN), now];
  if (c.broken.length < HUNT_PARTS) return;
  c.broken = [];
  c.hunt = true;
}

/** What each of their bombers, breakers and raiders is worth to the interceptors; you, owed a hunt, are worth HUNT_PARTS of them. */
const HUNTED = 0.5;
/** What each job is worth to a commander (the design, §4's table), by what it `saw`, less for each of its `own` out. */
const WORTH = Object.freeze({
  interceptors: (saw, own) => HUNTED * saw.heavy - 0.3 * own,
  swarm: (saw, own) => 1.5 - 0.3 * own,
  bombing: (saw, own) => 1.6 + 1.2 * (1 - shutShare(saw)) - 0.22 * own - 0.1 * saw.hunters,
  breakers: (saw, own) => 2 * shutShare(saw) - 0.6 * own,
  raiders: (saw, own, now) => (saw.bays > 5 ? 0.8 : 0.4) + (now - saw.landed < LANDED_FOR ? 0.6 : 0) - 0.6 * own,
  guards: (saw, own) => 0.25 * saw.near - 0.4 * own,
});
const shutShare = (saw) => saw.shut / Math.max(1, saw.shut + saw.open);

/** What job `job` scores with commander `c` at `now`, `own` of its ships out. */
export const scoreOf = (c, job, own, now) => WORTH[job](c.seen[0], own, now) + (c.temper[job] ?? 0);

/**
 * Whether commander `c`, `bays` of its own standing now, spends its last twelve: with its last bays going; else past the
 * turning point, at once if it hits first, or else once it is behind or the end is near.
 */
function spends(c, bays) {
  const { bar, mine } = c.seen[0];
  if (bays <= LAST_BAYS) return true;
  if (Math.min(bar, mine) > TURNING_POINT) return false;
  return c.temper.first || mine < bar - BEHIND || Math.min(bar, mine) <= LAST_CALL;
}

/**
 * The next group commander `c` sends at `now`: `groups`, the reserve aboard; `out`, its ships out by job, with `all` of
 * them and the `heavy` ones; `room` for how many more; `bays`, its own standing. `{ group, along, hunts }`: the group (one of `groups`); those that
 * go `along` with it while there is room, its side's own warship with a bombing run or to one, and any of repaired ships;
 * and whether it is sent after you (a whole group of interceptors). Null to send none yet. It marks its last twelve `spent`
 * as it lets them go, and a hunt sent.
 */
export function order(c, now, groups, out, room, bays) {
  c.spent ||= spends(c, bays);
  const navy = now >= NAVY_AFTER && !out.navy ? groups.find((g) => g.job === 'navy') : undefined;
  /** Whether `g` can go now, with `more` ships of its launch before it, `same` of them of its job. */
  const fits = (g, more = 0, same = 0) => more + g.ships.length <= room
    && (out[g.job] ?? 0) + same + g.ships.length <= Math.max(JOB_LEAST, (out.all + more + g.ships.length) / 2);
  /** Whether the side's own warship, aboard and due, goes with `g`: a bombing run, or the next group while one is out. */
  const joins = (g) => navy !== undefined && (g.job === 'bombing' || out.bombing > 0);
  /** Whether `g` is a hunt owed to you: a whole group of interceptors. */
  const hunting = (g) => c.hunt && g.job === 'interceptors' && g.ships.length === JOBS.interceptors.length;
  const send = (group) => {
    const hunts = hunting(group), along = [];
    if (hunts) c.hunt = false;
    let more = group.ships.length;
    for (const g of groups) {
      if (g === group || !(g === navy ? joins(group) : g.mended && g.job !== 'navy' && (manned(g) || g.job === group.job))) continue;
      if (!fits(g, more, [group, ...along].reduce((n, x) => n + (x.job === g.job ? x.ships.length : 0), 0))) continue;
      along.push(g);
      more += g.ships.length;
    }
    if (along.includes(navy)) c.waited = null;
    return { group, along, hunts };
  };

  const saw = c.seen[0], jobs = saw.shut > saw.open ? ['breakers', ...ATTACKS] : ATTACKS;
  const attacks = (spent) => jobs.map((job) => groupFor(groups, job, spent)).filter(Boolean);
  let ready = attacks(c.spent);
  if (ready.length === 0) ready = attacks(true); // none but those held back: one of them, no more
  if (out.heavy < BOMBERS_LEAST && ready.length > 0) {
    const group = ready.find((g) => fits(g));
    if (group) return send(group);
    if (ready.every((g) => g.ships.length > room)) return null; // it keeps the room for one
  }
  const spare = out.heavy <= BOMBERS_LEAST && ready.length > 0 ? room - RUN_ROOM : room;
  let best = null, most = 0;
  for (const job of Object.keys(WORTH)) {
    const g = groupFor(groups, job, c.spent);
    if (!g || !fits(g) || (best?.last && !g.last) || (g.ships.length > spare && !ATTACKS.includes(job))) continue;
    if (joins(g) && !fits(navy, g.ships.length)) { // it waits a while for room for the warship too
      c.waited ??= now;
      if (now - c.waited < NAVY_WAIT) continue;
    }
    const worth = scoreOf(c, job, out[job] ?? 0, now) + (hunting(g) ? HUNTED * HUNT_PARTS : 0);
    if (g.last && !best?.last) [best, most] = [g, worth]; // the last twelve, let go, leave before any other
    else if (worth > most) [best, most] = [g, worth];
  }
  return best && send(best);
}
