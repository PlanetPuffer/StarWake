// The ships that come over a fight on the ground (the ground war design, §12): by the lot, drawn from the navy's mix, some of them
// raids that drop shells on what stands or drives there, the rest for whoever flies. An attack on your base (basefight.js) and
// a front line (warair.js) hand in what a raid goes for, how much it drops, how often a lot comes and where from.
import { extraGroup } from './run.js';

/**
 * `mix`: the roles they are drawn from; `most` of them at once; `first`, `every`: s till the first lot, and between two. `fly(role, count, raids)`: a lot made (`raids`: it is a raid), the ships that came (none: no clear spot this step).
 * `raid`: `{ roles, load (shells of a lot, shared over its ships), bomb ({ reach, every, flies, … }: see world.js lob), aim(e) (what raider `e` goes for: `e.raid.job`, how many raids came before it, `e.raid.port`), port() (whether a lot is sent at the trade port, asked once a lot; none without it), hidden(to), waits() (whether the next lot is no raid, though one is due; none without it) }`.
 * `came(ships, raid)`: a lot is here.
 */
export function createFlierLots({ sim, rng, mix, most, first, every, raid, fly, lob, came = () => {} }) {
  const fliers = [], some = mix.filter(([role]) => raid.roles.includes(role)), all = some.reduce((n, [, p]) => n + p, 0), raidMix = some.map(([role, p]) => [role, p / all]);
  let gap = first, next = null, sent = 0, due = 0;

  /** The next lot, once there is room for all of it. */
  function send() {
    const raids = due > 0 && !raid.waits?.();
    next ??= extraGroup(rng, raids ? raidMix : mix, fliers.map(({ role }) => ({ role, count: 1 })));
    if (fliers.length + next.count > most) return;
    const ships = fly(next.role, next.count, raids);
    if (ships.length === 0) return;
    fliers.push(...ships);
    next = null;
    if (raids) {
      const port = raid.port?.() ?? false;
      ships.forEach((e, i) => { e.raid = { job: sent, port, wait: 0, left: Math.floor((raid.load + i) / ships.length) }; }); // each its part, whole shells
      sent++;
      due--;
    }
    gap = raids && due > 0 ? 0 : rng.range(...every);
    came(ships, raids);
  }
  /** Raider `e` over `dt`: on to the next thing once its own is broken, and a shell for it whenever it is near enough and it shows. */
  function bomb(e, dt) {
    if (!e.raids?.alive) e.raids = raid.aim(e);
    const { reach, every: rest, flies } = raid.bomb, to = e.raids;
    e.raid.wait -= dt;
    if (!to || e.raid.wait > 0 || e.ai.quarry !== to || to.flight.position.distanceTo(e.flight.position) > reach || raid.hidden(to)) return;
    e.raid.wait = rest;
    if (--e.raid.left <= 0) e.raid = e.raids = null;
    lob(e, e.flight.position.clone(), to.flight.position.clone(), flies, raid.bomb);
  }

  return {
    /** Those that fly. */
    fliers,
    /** The next `n` lots are raids. */
    owe(n) { due += n; },
    /** They fight for `dt` more. */
    step(dt) {
      for (let i = fliers.length - 1; i >= 0; i--) if (!fliers[i].alive) fliers.splice(i, 1);
      for (const e of fliers) if (e.raid) bomb(e, dt);
    },
    /** …and the next lot is so much nearer. */
    next(dt) {
      gap -= dt;
      if (gap <= 0) send();
    },
    /** There is nothing left to raid. */
    leaveOff() { for (const e of fliers) e.raid = e.raids = null; },
  };
}
