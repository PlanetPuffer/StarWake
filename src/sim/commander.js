// A battle fleet's commander, one brain for each capital (the fleet war design, §6; its "Built", build 3): what it saw ten
// seconds ago in, the job of the next group out. It looks across once a second (viewOf), acts on the look that is SEE_LATE
// old (watch), and with a group due (see the world's stepLaunches) scores every job on it and sends the best that fits
// (order), but never lets its bombers run out; it decides when its last twelve go, and answers your breaking its capital
// with a group sent after you. Two tempers, one set of rules. Pure: it reads what it is handed and writes only itself.
import { BAY, ENGINE, behindDoor, dark, open, silenced } from './capitalraid.js';
import { ATTACKS, GUARD_REACH, HEAVY, groupFor } from './fleetjobs.js';

/** It looks this often (s), and acts on what it saw this long ago. */
export const LOOK_EVERY = 1;
export const SEE_LATE = 10;
/** With a group due and nothing fit to send, it thinks again after this. */
export const THINK_EVERY = 0.5;

/** The turning point: the first hull bar down to this share. Neither side's last twelve go before it, but to keep bombers out. */
export const TURNING_POINT = 0.5;
/** A side that answers spends its last twelve this far behind (a share of a bar)… */
export const BEHIND = 0.05;
/** …or with either bar this low, if the other side's are not out before. */
export const LAST_CALL = 0.3;

/** Bombers never go to zero: with fewer than this many of its ships that break parts out, the next group is an attack. */
export const BOMBERS_LEAST = 2;
/** No job is over half of what is out once its group has left, or this many if that is more. */
export const JOB_LEAST = 4;

/** You break this many of its capital's parts within this long, and its next interceptors hunt you. */
export const HUNT_PARTS = 3;
export const HUNT_WITHIN = 30;
/** It remembers you landed for this long. */
const LANDED_FOR = 60;
/** Its own warship goes with the first bombing run after this (s into the sector). */
export const NAVY_AFTER = 60;

/** What a side adds to a job's score, and whether it spends its last twelve at the turning point or waits to answer. */
export const TEMPERS = Object.freeze({
  compact: Object.freeze({ interceptors: 0.2, guards: 0.2, first: false }),
  hegemony: Object.freeze({ bombing: 0.4, first: true }),
});

/** The commander of a capital of `side`: its `seen` looks, oldest first, the times you broke a part of its capital, whether it owes you a `hunt`, whether its last twelve are `spent`. */
export const createCommander = (side) => ({ temper: TEMPERS[side] ?? TEMPERS.compact, seen: [], broken: [], hunt: false, spent: false });

/**
 * What `mine`'s commander sees at `now` (fleets of a war, see fleetjobs.js createWar): of `foe`'s ships out, those that
 * break parts (`heavy`), the interceptors (`hunters`) and whether an elite is among them (`elites`: its last twelve); its
 * capital's standing parts `shut` and `open` to a bomber (a bay behind its door two shut; an engine, or a gun gone dark,
 * neither), its `bays`, its `bar`, and `mine`; whoever is `near` its own capital; and when `you` last `landed` with the foe.
 */
export function viewOf(mine, foe, now, you, last = null) {
  const v = { at: now, heavy: 0, hunters: 0, elites: false, near: 0, shut: 0, open: 0, bays: 0, bar: share(foe.cap), mine: share(mine.cap), landed: last?.landed ?? -Infinity };
  for (const e of foe.ships) {
    if (HEAVY.has(e.task.kind)) v.heavy++;
    else if (e.berth?.job === 'interceptors') v.hunters++;
    if (e.elite) v.elites = true;
  }
  const home = mine.cap.flight.position;
  for (const e of mine.foes) if (e.flight.position.distanceToSquared(home) < GUARD_REACH * GUARD_REACH) v.near++;
  for (const p of foe.cap.parts) {
    if (!p.alive || p.hidden || p.role === ENGINE) continue;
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

/** What each job is worth to commander `c` (the design, §4's table), by what it `saw`, less for each of its `own` out. */
const WORTH = Object.freeze({
  interceptors: (saw, own, now, c) => 0.5 * (saw.heavy + (c.hunt ? HUNT_PARTS : 0)) - 0.3 * own, // you, owed a hunt, as so many breakers
  swarm: (saw, own) => 1.5 - 0.3 * own,
  bombing: (saw, own) => 1.6 + 1.2 * (1 - shutShare(saw)) - 0.22 * own - 0.1 * saw.hunters,
  breakers: (saw, own) => 2 * shutShare(saw) - 0.6 * own,
  raiders: (saw, own, now) => (saw.bays > 5 ? 0.8 : 0.4) + (now - saw.landed < LANDED_FOR ? 0.6 : 0) - 0.6 * own,
  guards: (saw, own) => 0.25 * saw.near - 0.4 * own,
});
const shutShare = (saw) => saw.shut / Math.max(1, saw.shut + saw.open);

/** What job `job` scores with commander `c` at `now`, `own` of its ships out. */
export const scoreOf = (c, job, own, now) => WORTH[job](c.seen[0], own, now, c) + (c.temper[job] ?? 0);

/** Whether commander `c` spends its last twelve now: past the turning point at once, or, if it answers, once theirs are out, it is behind, or the end is near. */
function spends(c) {
  const { bar, mine, elites } = c.seen[0];
  if (Math.min(bar, mine) > TURNING_POINT) return false;
  return c.temper.first || elites || mine < bar - BEHIND || Math.min(bar, mine) <= LAST_CALL;
}

/**
 * The next group commander `c` sends at `now`: `groups`, the reserve aboard; `out`, its ships out by job, with `all` of
 * them and the `heavy` ones; `room` for how many more. `{ group, along, hunts }`, the group (one of `groups`), those that go
 * `along` with it while there is room (its side's own warship with a bombing run; the escort's ships, repaired, with
 * any), and whether it is sent after you; or null to send none yet. It marks its last twelve `spent` as it lets them go.
 */
export function order(c, now, groups, out, room) {
  if (!c.spent && spends(c)) c.spent = true;
  const fits = (g) => g.ships.length <= room && (out[g.job] ?? 0) + g.ships.length <= Math.max(JOB_LEAST, (out.all + g.ships.length) / 2);
  const send = (group) => {
    const hunts = c.hunt && group.job === 'interceptors', along = [];
    if (hunts) c.hunt = false;
    let left = room - group.ships.length;
    const join = (job) => {
      const g = groups.find((x) => x.job === job);
      if (g && g.ships.length <= left) { along.push(g); left -= g.ships.length; }
    };
    if (group.job === 'bombing' && now >= NAVY_AFTER && !(out.navy > 0)) join('navy');
    join('escort');
    return { group, along, hunts };
  };
  if (out.heavy < BOMBERS_LEAST) {
    const saw = c.seen[0], jobs = saw.shut > saw.open ? ['breakers', ...ATTACKS] : ATTACKS;
    const attack = () => jobs.map((job) => groupFor(groups, job, c.spent)).filter(Boolean);
    let ready = attack();
    if (!ready.length && !c.spent && groups.some((g) => g.last)) { // none left but those held back
      c.spent = true;
      ready = attack();
    }
    if (ready.length) {
      const group = ready.find(fits);
      return group ? send(group) : null; // it keeps the room for one
    }
  }
  let best = null, most = 0, urgent = false;
  for (const job of Object.keys(WORTH)) {
    const g = groupFor(groups, job, c.spent);
    if (!g || !fits(g) || (urgent && !g.last)) continue;
    const worth = scoreOf(c, job, out[job] ?? 0, now);
    if (g.last && !urgent) [urgent, best] = [true, null]; // the last twelve, let go, leave before any other
    if (best === null ? g.last || worth > 0 : worth > most) [best, most] = [g, worth];
  }
  return best && send(best);
}

