// How many wrecks a sector with your capital in it really holds, for its salvage tug (the capital tab's design, §4): squadron
// sectors under each sky (a route draws the five evenly) flown by tests/handskit.js's average hand with a wing of three, and
// whole fleet battles. An attack and a defence are flown alike by the sim, so they are one row.
//
//   node tests/tools/wreckcount.mjs [--kinds squadron,battle] [--skies belt,ringed,corona,nebula,wrecks] [--sectors 4,8,12]
//                                   [--sides compact,hegemony] [--seeds 2] [--hands average] [--reach 900] [--speed 45]
//
// Every flight has a seed of its own. A row a kind and sky, a sector's mean and in brackets the share of sectors with any: the
// field's dead capitals (`field`, scenery tens of units thick) and derelict satellites (`satellites`, yours to shoot); every
// ship destroyed (`ships`) and those within `--reach` of your capital's middle (`close`); the big ones, a missile frigate
// and up (`big`), and those of them as near (`near`); the share of the fight with a piece of one adrift (`adrift`); when the first big one went down; and the
// loads a tug at `--speed` brings home, one at a time, nearest first (`trips`): of wrecks as they last today, and with the
// one it is after lasting until it has it (`kept`); and with fighters' wrecks as near waiting for it too, the newest
// WAIT_MOST at once for WAIT each, the big ones first (`all`).
import { ENVIRONMENTS } from '../../src/gen/scene.js';
import { HULK_LIFE } from '../../src/sim/wreck.js';
import { wreckClass } from '../../src/sim/wreck.js';
import { flyBattle } from '../battlepilots.js';
import { HANDS, PILOTS, squadronSim } from '../handskit.js';
import { DT } from '../simkit.js';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const kinds = option('--kinds', 'squadron,battle').split(','), sectors = option('--sectors', '4,8,12').split(',').map(Number);
const skies = option('--skies', ENVIRONMENTS.join(',')).split(','), sides = option('--sides', 'compact,hegemony').split(',');
const hands = option('--hands', 'average'), reach = Number(option('--reach', 900)), speed = Number(option('--speed', 45)), seeds = Number(option('--seeds', 2));
const DESIGN = { compact: 'meridian', hegemony: 'bastion' };
const HANDLING = 8;  // seconds to take hold of a wreck and to put it down
const WAIT = 60, WAIT_MOST = 3;
const STAYING = 12;  // a battle's big wrecks stay, the last so many (render/fallen.js MAX_FALLEN)

/** The loads a tug brings home of `wrecks` (`{ t, far, life }`, by when they fell) in `length` seconds; `kept`: the one it is after lasts until it has it. */
function trips(wrecks, length, kept) {
  let free = 0, n = 0;
  const left = [...wrecks];
  while (left.length) {
    const here = left.filter((w) => w.t <= free && w.t + w.life > free + (kept ? 0 : w.far / speed));
    if (!here.length) {
      const next = left.find((w) => w.t > free);
      if (!next) break;
      free = next.t;
      continue;
    }
    const w = here.reduce((a, b) => (b.big === a.big ? b.far < a.far : b.big) ? b : a);
    left.splice(left.indexOf(w), 1);
    free += (2 * w.far) / speed + HANDLING;
    if (free <= length) n++;
  }
  return n;
}

/** A count of `sim`'s wrecks: `see(events)` after each step, `out()` what it came to. */
function counting(sim) {
  const roles = new Map(), n = { field: sim.derelictHulks.length, satellites: sim.asteroids.filter((a) => a.satellite).length, ships: 0, close: 0, big: 0, near: 0, adrift: 0, first: null }, wrecks = [], small = [];
  let steps = 0, from = null;
  return {
    see(events) {
      from ??= sim.time;
      steps++;
      if (sim.wreckHulks.length) n.adrift++;
      for (const s of [...sim.enemies, ...sim.wing]) if (!s.mount) roles.set(s.id, s);
      const cap = sim.capitals.find((c) => c.side === sim.ship.side), t = sim.time - from;
      for (const e of events) {
        const ship = e.type === 'explode' && e.wreck ? roles.get(e.id) : null;
        if (!ship) continue;
        n.ships++;
        const far = cap ? e.pos.distanceTo(cap.flight.position) : Infinity, stays = e.wreck.stays;
        if (far < reach) n.close++;
        if (wreckClass(ship, true) === 'small') {
          if (far >= reach) continue;
          if (small.length >= WAIT_MOST) small.at(-WAIT_MOST).life = Math.min(WAIT, t - small.at(-WAIT_MOST).t);
          small.push({ t, far, life: WAIT, big: false });
          continue;
        }
        n.big++;
        n.first ??= t;
        if (far >= reach || !(stays || e.wreck.cells.some((c) => c.hulk))) continue;
        n.near++;
        if (stays && wrecks.length >= STAYING) wrecks.at(-STAYING).life = t - wrecks.at(-STAYING).t;
        wrecks.push({ t, far, life: stays ? Infinity : HULK_LIFE.big, big: true });
      }
    },
    out() {
      const length = sim.time - from;
      return { ...n, adrift: n.adrift / Math.max(1, steps), length, today: trips(wrecks, length, false), kept: trips(wrecks, length, true), all: trips([...wrecks, ...small].sort((a, b) => a.t - b.t), length, true) };
    },
  };
}

function squadron({ side, number, seed, sky }) {
  const sim = squadronSim({ side, number, wing: 3, seed, sky, level: HANDS[hands].level, capital: DESIGN[side] }), pilot = PILOTS[hands](seed), p = sim.player, count = counting(sim);
  for (let i = 0; i < 300 / DT && !sim.cleared; i++) {
    sim.step(DT, pilot(sim));
    p.dmg.hull = p.dmg.hullMax;
    count.see(sim.drainEvents());
  }
  return count.out();
}
function battle({ side, number, seed }) {
  let count = null;
  flyBattle({ side, number, seed, hands, each: (sim, t, events) => (count ??= counting(sim)).see(events) });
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
  console.log(`${`${kind} ${sky}`.padEnd(16)} ${flown.length} flown, ${mean('length').toFixed(0)} s: ${['field', 'satellites', 'ships', 'close', 'big', 'near'].map((k) => `${k} ${mean(k).toFixed(1)} (${share(k)})`).join('  ')}  adrift ${(100 * mean('adrift')).toFixed(0)}%  first big ${mean('first').toFixed(0)} s  trips ${mean('today').toFixed(1)} (${share('today')}), kept ${mean('kept').toFixed(1)} (${share('kept')}), all ${mean('all').toFixed(1)} (${share('all')}, least ${Math.min(...flown.map((r) => r.all))})`);
}
