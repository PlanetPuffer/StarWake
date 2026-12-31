// The ships that come over a fight on the ground (the ground war design, §12): by the lot, drawn from the navy's mix, some of them
// raids that drop shells on what stands or drives there, the rest for whoever flies. An attack on your base (basefight.js) and
// a front line (warair.js) hand in what a raid goes for, how much it drops, how often a lot comes and where from.
import { extraGroup } from './run.js';

const ABOVE = 20; // units: what is sent at a place on a hill drops from so high over it at least, or its shells would meet the hill
export const SOON = 15; // s: ships that come beside a dropship are the next lot for whoever flies, if that was no further off

/**
 * `mix`: the roles they are drawn from; `most` of them at once; `first`, `every`: s till the first lot, and between two. `fly(role, count, far, raids)`: a lot made, at `far.from` if it is sent at a place far off (`raids`: it is a raid), the ships that came (none: no clear spot this step).
 * `raid`: `{ roles, load (shells of a lot, shared over its ships), bomb ({ reach, every, flies, … }: see world.js lob), aim(e) (what raider `e` goes for: `e.raid.job`, how many raids came before it, `e.raid.port`), port() (whether a lot is sent at the trade port, asked once a lot; none without it), hidden(to), gone(to) (whether `to` is no longer to be gone for, though it stands; none without it), waits() (whether the next lot is no raid, though one is due; none without it) }`.
 * `soon(job)`, for one who is told of raids: the next is `tell` s off, and goes for `job` (none said of one at another's heels). `far()`, asked from `tell` s before a lot for whoever flies comes: null, or `{ from, to, shells }`,
 * for that lot to be raiders sent at the place `to` in its stead, for whom `aim` is asked with `e.raid.far`. `came(ships, raid, far)`: a lot is here. `from`: how another left off (`owed`), to go on from there.
 * `roster`: who the next lot is (baseroster.js); none: as `mix` has them. `room(ships)`: the room they take of `most`, a ship each unless given.
 */
export function createFlierLots({ sim, rng, mix, most, first, every, raid, fly, lob, came = () => {}, far = () => null, soon = null, tell = 0, from = null, roster = null, room = (ships) => ships.length }) {
  const fliers = [], some = mix.filter(([role]) => raid.roles.includes(role)), all = some.reduce((n, [, p]) => n + p, 0), raidMix = some.map(([role, p]) => [role, p / all]);
  let held = false, gap = first, next = null, away = null, taken = false, sent = from?.sent ?? 0, due = from?.due ?? 0, port = null, said = false;
  const loads = [...(from?.loads ?? [])]; // shells, of those that were here as another left off
  /** Whether the next raid goes for the trade port: drawn once a raid, as it is told of or sets out. */
  const atPort = () => (port ??= raid.port?.() ?? false);

  /** The next raid told of, once, as it is to come within `tell` s; a lot sent far off comes before it. */
  function tellOf(wait) {
    if (!soon || due === 0 || said || away || wait > tell) return;
    said = true;
    soon(sent, atPort());
  }

  /** The next lot, once there is room for all of it. */
  function send() {
    const waits = raid.waits?.() ?? false, raids = due > 0 && !away && !waits;
    if (waits !== held) [held, next] = [waits, null]; // (what was drawn for the other kind of lot is not sent as this one)
    const job = raids || away ? 'raid' : 'hunt';
    next ??= roster ? roster.next(job, fliers) : extraGroup(rng, raids || away ? raidMix : mix, fliers.map(({ role }) => ({ role, count: 1 })));
    if (room(fliers) + (next.room ?? next.count) > most) return;
    const ships = fly(next.role, next.count, away, raids);
    if (ships.length === 0) return;
    fliers.push(...ships);
    roster?.came(next);
    next = null;
    if (raids) {
      const toPort = atPort(), load = loads.shift() ?? raid.load, of = Math.min(ships.length, Math.floor(load));
      ships.forEach((e, i) => { if (i < of) e.raid = { job: sent, port: toPort, of, wait: 0, left: Math.floor((load + i) / of) }; }); // each its part, whole shells
      port = null;
      sent++;
      due--;
    }
    if (away) ships.forEach((e, i) => { e.raid = { far: true, wait: 0, left: Math.floor((away.shells + i) / ships.length) }; });
    gap = raids && due > 0 ? 0 : rng.range(...every);
    came(ships, raids, away);
    away = null;
  }
  /** Raider `e` over `dt`: on to the next thing once its own is broken, and a shell for it whenever it is near enough and it shows. */
  function bomb(e, dt) {
    if (!e.raids?.alive || raid.gone?.(e.raids)) e.raids = raid.aim(e);
    const { reach, every: rest, flies } = raid.bomb, to = e.raids;
    e.raid.wait -= dt;
    if (!to || e.raid.wait > 0 || e.ai.quarry !== to || to.flight.position.distanceTo(e.flight.position) > reach || raid.hidden(to) || (e.raid.far && e.flight.position.y < to.flight.position.y + ABOVE)) return;
    e.raid.wait = rest;
    if (--e.raid.left <= 0) e.raid = e.raids = null;
    lob(e, e.flight.position.clone(), to.flight.position.clone(), flies, raid.bomb);
  }

  const raiding = (e) => Boolean(e.alive && e.raid && !e.raid.far) && fliers.reduce((n, o) => n + (o.alive && o.raid?.job === e.raid.job ? 1 : 0), 0) === e.raid.of;

  return {
    /** Those that fly. */
    fliers,
    /** The raids still owed, plain: how many are `due`, those here among them, how many were `sent` before them, and the `loads` of shells that those here have left; and whether `e` is of one. Once it has lost a ship, or one has no shells left, it is a raid no more: whoever is left of it is a raider as any (baseboth.js). */
    get owed() {
      const here = new Map();
      for (const e of fliers.filter(raiding)) here.set(e.raid.job, (here.get(e.raid.job) ?? 0) + e.raid.left);
      return { due: due + here.size, sent: sent - here.size, loads: [...here.values(), ...loads] };
    },
    raiding,
    /** `ships` fly with the rest. */
    join(ships) { fliers.push(...ships); },
    /** …and `ships` come beside a dropship (baseroster.js). They are the next lot for whoever flies, a little early, where that is due SOON: its place on the clock is `taken`. Else, or if a raid is to come in that place, they are one more. The clock runs on as it did. */
    beside(ships) {
      fliers.push(...ships);
      if (due === 0 && !away && gap <= SOON) taken = true;
    },
    /** How many raids are still to come, one told of far off among them. */
    get owing() { return due + (away ? 1 : 0); },
    /** The next `n` lots are raids. */
    owe(n) { due += n; said = false; },
    /** They fight for `dt` more. */
    step(dt) {
      for (let i = fliers.length - 1; i >= 0; i--) if (!fliers[i].alive) fliers.splice(i, 1);
      for (const e of fliers) if (e.raid) bomb(e, dt);
    },
    /** Whether a group that is to go for a place far off has been told of and is still to come. */
    get pending() { return away !== null; },
    /** …and the next lot is so much nearer. */
    next(dt) {
      gap -= dt;
      if (!next && !away && due === 0 && gap <= tell) away = far();
      tellOf(gap);
      if (gap > 0) return;
      if (taken && due === 0 && !away) [gap, next] = [rng.range(...every), null];
      else send();
      taken = false;
    },
    /** None comes for `wait` s yet, and what was left of the time till the next runs on after. */
    hold(wait) { tellOf(wait + Math.max(0, gap)); },
    /** There is nothing left to raid. */
    leaveOff() { for (const e of fliers) e.raid = e.raids = null; },
  };
}
