// The yards of the Breaking Shore (gen/shore.js `yards`): the surface's targets there (docs/superpowers/specs/2026-12-29-rogue-sector-design.md,
// section 6). On the sand before the bow of a whole hull stands the ship's own reactor, dragged out and set running: it feeds the
// guns the rogues have bolted along her back, taken from one navy or the other. Its reactor broken, a yard is done for: its
// guns go dead one after another. They may be shot off first, or left. Like any ground gun they are for you or one of your wing,
// and none fires at whom a hull hides from it.
import { arriving } from './hyperspace.js';
import { hidden } from './greatguide.js';
import { GUARD_FROM, STAND_INS } from '../gen/sites.js';

/** The yards' reactors have this much hull between them, before the sector's own growth: more than an ordinary surface's targets (some 1300), as they stand in the open with no dome over them. */
const REACTORS_HULL = 3000;
/** How many guns the yards have between them at `sector`, four to a yard at most. */
export const gunsOf = (sector, yards) => Math.min(4 * yards, 5 + Math.floor(sector * 0.4));
/** What stands on a mount besides flak, each from the sector it first stands guard anywhere: those that turn on a fixed foot and see what a hull hides. */
const BOLTED = Object.freeze({ battery: GUARD_FROM.battery, popup: STAND_INS.popup.from, flakbattery: STAND_INS.flakbattery.from });
const DIES = Object.freeze([0.5, 0.55]); // the first gun goes dead so long after its reactor, and each other so long after the last (s)
const PICKS = new Set(['popup', 'flakbattery']);
const LOOKS = 0.25;    // a gun looks for whom it can see this often (s)
const REACH = 700;     // …no farther off than this
const YOU = 0.6;       // …counting you as this much of your distance, as a raider does (ai.js QUARRY_YOU)…
const STUNG = 0.4, STINGS = 5; // …and whoever hurt its yard in the last so many seconds as this much of theirs

/** The yard farthest out has a battery over its reactor in these sectors only: before them another gun stands there, after them a flak battery. */
const ALL_BATTERIES = Object.freeze([7, 9]);
/**
 * Who stands on the mounts of `count` yards at `sector`, `[[role, …], …]` by yard, from `r`: flak amidships on each, a battery on the second
 * mount, over its reactor, where it reaches whoever comes for that (but see ALL_BATTERIES), and any of them on the rest.
 */
export function dealGuns(count, sector, r) {
  const kinds = [...Object.keys(BOLTED).filter((role) => sector >= BOLTED[role]), 'flak'], drawn = () => r.pick(kinds), [first, last] = ALL_BATTERIES;
  const farthest = sector < first ? r.pick(kinds.filter((role) => role !== 'battery')) : sector > last ? 'flakbattery' : 'battery', out = Array.from({ length: count }, () => []);
  for (let k = 0; k < gunsOf(sector, count); k++) out[k % count].push(k < count ? 'flak' : k < 2 * count - 1 ? 'battery' : k < 2 * count ? farthest : drawn());
  return out;
}

/**
 * The yards of `plans` (gen/shore.js) at `sector`. `world`: `{ sim, solids, reactor(yard, hull), gun(role, seat, navy) (each stood there),
 * drop(ship) (one gone dead), emit, rng }`. `list`: `{ plan, e, guns, seats, hurt, down }` each: `e` its reactor, `seats` when
 * the gun of each was lost (Infinity: it stands, or there was none), `down` when its reactor was; the drawing reads them.
 */
export function createYards({ sim, solids, reactor, gun, drop, emit, rng }, plans, sector) {
  const near = [], dealt = dealGuns(plans.length, sector, rng);
  const list = plans.map((plan, i) => {
    const yard = { plan, e: reactor(plan, REACTORS_HULL / plans.length), guns: dealt[i].map((role, k) => gun(role, plan.seats[k], plan.navy)), seats: plan.seats.map(() => Infinity), hurt: { by: -1, at: -Infinity }, down: Infinity };
    for (const g of [yard.e, ...yard.guns]) g.stoodOn = yard; // whoever hurts one of it has hurt the yard (worksguard.js hurtOn)
    yard.guns.forEach((g, k) => {
      const mine = { yard, blind: true, look: k * (LOOKS / 4), hides: (from, to) => hidden(solids, from, to, 0, near) };
      mine.inWay = mine.hides;
      g.field = mine;
    });
    return yard;
  });

  /** Gun `g` looks about: whom it may fire at, and whether there is anybody. One that picks its own mark for each attack (groundguns.js preyOf) needs only what `hides`. */
  function look(g) {
    if (PICKS.has(g.role)) return void (g.field.blind = false);
    const { yard } = g.field, p = g.flight.position;
    let best = null, least = Infinity;
    for (const s of [sim.player, ...sim.wing]) {
      if (!s.alive || arriving(s) || s.hidden || (s === sim.player && s.unseen)) continue;
      const d = s.flight.position.distanceTo(p);
      if (d > REACH) continue;
      const counts = d * (s === sim.player ? YOU : 1) * (s.id === yard.hurt.by && sim.time - yard.hurt.at < STINGS ? STUNG : 1);
      if (counts < least && !g.field.hides(p, s.flight.position)) [best, least] = [s, counts];
    }
    g.field.blind = best === null;
    g.ai.quarry = best === sim.player ? null : best;
  }

  return {
    list,
    get left() { return list.filter((y) => y.e.alive).length; },
    /** Reactor `e` is down, and its guns have nothing left to run on. */
    fell(e) {
      const yard = list.find((y) => y.e === e);
      yard.down = sim.time;
      for (const g of yard.guns) [g.field.blind, g.ai.quarry] = [true, null];
      emit({ type: 'yardDown', id: e.id, pos: e.flight.position.clone(), left: list.filter((y) => y.e.alive).length });
    },
    step(dt) {
      for (const yard of list) {
        const dead = sim.time - yard.down;
        let k = 0;
        for (const [i, g] of yard.guns.entries()) {
          if (g.alive && dead >= DIES[0] + DIES[1] * k++) drop(g);
          if (!g.alive) yard.seats[i] = Math.min(yard.seats[i], sim.time);
          else if (dead === -Infinity && (g.field.look -= dt) <= 0) {
            g.field.look = LOOKS;
            look(g);
          }
        }
      }
    },
  };
}
