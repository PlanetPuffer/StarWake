// How many wrecks a sector with your capital in it really holds, for its salvage tug (the capital tab's design, "A third improvement for each part"): squadron
// sectors under each sky (a route draws the five evenly) flown by tests/handskit.js's average hand with a wing of three, and
// whole fleet battles. An attack and a defence are flown alike by the sim, so they are one row.
//
//   node tests/tools/wreckcount.mjs [--kinds squadron,battle] [--skies belt,ringed,corona,nebula,wrecks] [--sectors 4,8,12]
//                                   [--sides compact,hegemony] [--seeds 2] [--hands average] [--reach 900]
//
// Every flight has a seed of its own. A row a kind and sky, a sector's mean and in brackets the share of sectors with any: the
// field's dead capitals (`field`, scenery tens of units thick) and derelict satellites (`satellites`, yours to shoot); every
// ship destroyed (`ships`) and those within `--reach` of your capital's middle (`close`); the big ones, a missile frigate
// and up (`big`), and those of them as near (`near`); the share of the fight with a piece of one adrift (`adrift`); when
// the first big one went down; and what the tug itself (src/sim/salvagetug.js) did: the `loads` it was paid for, the least of
// any flight, their credits, and those as a share of the sector's own pay (score / 10 + SECTOR_CREDITS and its chips): the
// mean, and the most of any flight.
import { ENVIRONMENTS } from '../../src/gen/scene.js';
import { SECTOR_CREDITS } from '../../src/sim/run.js';
import { wreckClass } from '../../src/sim/wreck.js';
import { flyBattle } from '../battlepilots.js';
import { HANDS, PILOTS, squadronSim } from '../handskit.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const kinds = option('--kinds', 'squadron,battle').split(','), sectors = option('--sectors', '4,8,12').split(',').map(Number);
const skies = option('--skies', ENVIRONMENTS.join(',')).split(','), sides = option('--sides', 'compact,hegemony').split(',');
const hands = option('--hands', 'average'), reach = Number(option('--reach', 900)), seeds = Number(option('--seeds', 2));
const DESIGN = { compact: 'meridian', hegemony: 'bastion' };
const DECKS = { decks: 3 };

/** A count of `sim`'s wrecks: `see(events)` after each step, `out()` what it came to. */
function counting(sim) {
  const roles = new Map(), n = { field: sim.derelictHulks.length, satellites: sim.asteroids.filter((a) => a.satellite).length, ships: 0, close: 0, big: 0, near: 0, adrift: 0, first: null, loads: 0, paid: 0 };
  let steps = 0, from = null;
  return {
    see(events) {
      from ??= sim.time;
      steps++;
      if (sim.wreckHulks.length) n.adrift++;
      for (const s of [...sim.enemies, ...sim.wing]) if (!s.mount) roles.set(s.id, s);
      const cap = sim.capitals.find((c) => c.side === sim.ship.side), t = sim.time - from;
      for (const e of events) {
        if (e.type === 'salvaged') {
          n.loads++;
          n.paid += e.credits;
        }
        const ship = e.type === 'explode' && e.wreck ? roles.get(e.id) : null;
        if (!ship) continue;
        n.ships++;
        const near = cap && e.pos.distanceTo(cap.flight.position) < reach;
        if (near) n.close++;
        if (wreckClass(ship, true) === 'small') continue;
        n.big++;
        n.first ??= t;
        if (near && (e.wreck.stays || e.wreck.cells.some((c) => c.hulk))) n.near++;
      }
    },
    out() {
      const pay = Math.floor(sim.score / 10) + SECTOR_CREDITS + sim.chips - n.paid;
      return { ...n, adrift: n.adrift / Math.max(1, steps), length: sim.time - from, pay, share: n.paid / pay };
    },
  };
}

function squadron({ side, number, seed, sky }) {
  const sim = squadronSim({ side, number, wing: 3, seed, sky, level: HANDS[hands].level, capital: DESIGN[side], levels: DECKS }), pilot = PILOTS[hands](seed), p = sim.player, count = counting(sim);
  for (let i = 0; i < 300 / DT && !sim.cleared; i++) {
    sim.step(DT, pilot(sim));
    p.dmg.hull = p.dmg.hullMax;
    count.see(sim.drainEvents());
  }
  return count.out();
}
function battle({ side, number, seed }) {
  let count = null;
  flyBattle({ side, number, seed, hands, levels: DECKS, each: (sim, t, events) => (count ??= counting(sim)).see(events) });
  return count.out();
}

let seed = 0;
for (const kind of kinds) for (const sky of kind === 'battle' ? ['belt'] : skies) {
  const flown = [];
  for (const number of sectors) for (const side of sides) for (let i = 0; i < seeds; i++) {
    if (kind === 'battle' && number < 7) continue; // none comes before
    flown.push((kind === 'battle' ? battle : squadron)({ side, number, seed: ++seed, sky }));
  }
  const mean = (k) => { const has = flown.filter((r) => r[k] !== null); return has.reduce((a, r) => a + r[k], 0) / Math.max(1, has.length); };
  const share = (k) => `${Math.round((100 * flown.filter((r) => r[k]).length) / flown.length)}%`;
  console.log(`${`${kind} ${sky}`.padEnd(16)} ${flown.length} flown, ${mean('length').toFixed(0)} s: ${['field', 'satellites', 'ships', 'close', 'big', 'near'].map((k) => `${k} ${mean(k).toFixed(1)} (${share(k)})`).join('  ')}  adrift ${(100 * mean('adrift')).toFixed(0)}%  first big ${mean('first').toFixed(0)} s  loads ${mean('loads').toFixed(1)} (${share('loads')}, least ${Math.min(...flown.map((r) => r.loads))}), ${mean('paid').toFixed(0)} credits of ${mean('pay').toFixed(0)}: ${(100 * mean('share')).toFixed(0)}%, at most ${(100 * Math.max(...flown.map((r) => r.share))).toFixed(0)}%`);
}
