// How a planet's mini-boss takes turns with its attacks (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1),
// its great walkers and its diving warship alike: each rests, picks whom it is for by the bosses' own rule (bossquarry.js), shows
// itself for its whole warning, and goes off. Parts broken shorten the rests (`pace`), never the showing.
import { markFor, restAfter, showsTill, spend } from './bossquarry.js';

const ANY = () => true;
const AGAIN = 0.4; // seconds till one that could not be laid looks again

/**
 * The turns of the attacks in `table` ({ name: { rest, warn, ... } }), whose marks are kept on `core`; `may` ({ name: a test of a ship's flight }) says
 * whom each reaches, `tell(name, pos, who, more)` that one has begun. `rests`, seconds left of each's rest, and `lit`, seconds into its warning, -1 none;
 * `pace` how fast its rests go by and `seen` whether it can see you are its owner's to set each step.
 */
export function createTurns(core, sim, table, may, tell) {
  const names = Object.keys(table), rests = Object.fromEntries(names.map((k) => [k, 0])), lit = Object.fromEntries(names.map((k) => [k, -1]));
  const turns = {
    rests, lit, pace: 1, seen: false,
    /** Woken, each has `ready` (a share) of its rest behind it. */
    begin(ready) { for (const k of names) rests[k] = table[k].rest * (1 - ready); },
    /** `name` rests for `dt`, and with somebody it may go for begins, while `free` to and `lays(who)` finds it a place: whom, or null. */
    begins(name, dt, free = true, lays = ANY) {
      rests[name] = Math.max(0, rests[name] - dt * turns.pace);
      if (rests[name] > 0 || !free) return null;
      const who = markFor(core, sim, name, { seen: turns.seen, may: may[name], squad: true });
      if (!who) return null;
      if (!lays(who)) {
        spend(core, name);
        rests[name] = AGAIN;
        return null;
      }
      lit[name] = 0;
      tell(name, who.flight.position, who, { warn: table[name].warn });
      return who;
    },
    /** Whom `name`, under way, is for: null once they are gone or cloaked, and it goes off where it was laid. */
    meant: (name) => markFor(core, sim, name, { seen: turns.seen, may: ANY, held: true, squad: true }),
    /** `name` has gone off, and is seen `till` seconds more. */
    done(name, till = 0) {
      if (till > 0) showsTill(core, name, sim.time + till);
      rests[name] = restAfter(core, name, table[name].rest, sim.time, table[name].warn, turns.pace);
      spend(core, name);
      lit[name] = -1;
    },
    /** All of it over. */
    end() {
      for (const k of names) {
        lit[k] = -1;
        spend(core, k);
      }
    },
  };
  return turns;
}
