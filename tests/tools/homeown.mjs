// What the upgrades only the Bloom's Hive-ark has (src/sim/capitalown.js: Veil, Old codes), and its parts `grown` (capitalstate.js: all five improvements), do in the one place it stands with you:
// a home sector a navy attacks, flown to its end by scripted pilots on their own hull, the same seeds with each set of them.
//
//   node tests/tools/homeown.mjs [--own none,veil,oldcodes,veil+oldcodes,grown,veil+oldcodes+grown] [--hands average,weak] [--sectors 5,8,12]
//        [--attackers compact,hegemony] [--seeds 16] [--from 1] [--brood 1] [--near] [--seconds 420]
//
// A row a pilot and set: sectors cleared, times shot down (which ends the flight), the mean seconds to clear, the hull and shield lost a
// minute, missiles that lost you or your brood a flight, and how long into the sector the false order went out, over the flights in which it did.
// `average` is tests/handskit.js's, `weak` slower, on a level 2 ship, firing four tenths of the time; `--near` flies them as a pilot who comes back to the ark whenever over 600 off it.
import { HANDS, PILOTS, shooter, squadronSim } from '../handskit.js';
import { hullGap } from '../../src/sim/boss.js';
import { ARK_PARTS } from '../../src/sim/capitalparts.js';
import { LEVELS_MOST } from '../../src/sim/capitalstate.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const list = (name, or) => option(name, or).split(',');
const sets = list('--own', 'none,veil,oldcodes,veil+oldcodes'), hands = list('--hands', 'average,weak'), sectors = list('--sectors', '5,8,12').map(Number), attackers = list('--attackers', 'compact,hegemony');
const seeds = Number(option('--seeds', 16)), from = Number(option('--from', 1)), brood = Number(option('--brood', 1)), most = Number(option('--seconds', 420)), near = args.includes('--near');
const LEAVES = 600, BACK = 250; // `--near`: they turn back this far off the hull, and fight again this near it
const LEVEL = { average: HANDS.average.level, weak: 2 };

const GROWN = Object.fromEntries(ARK_PARTS.map((id) => [id, LEVELS_MOST[id]]));

/** The controls of pilot `hand` for `seed`. */
function pilotOf(hand, seed) {
  const fly = hand === 'weak' ? shooter({ ...HANDS.average, wander: 1.8 }, seed) : PILOTS[hand](seed);
  let back = false;
  return (sim) => {
    const c = fly(sim), f = sim.player.flight;
    if (hand === 'weak' && sim.time % 1 >= 0.4) c.fire = false;
    if (!near || !sim.home) return c;
    const gap = hullGap(sim.home.cap, f.position);
    back = gap > (back ? BACK : LEAVES);
    return back ? { ...c, fire: false, throttle: 1, boost: false, aimDir: sim.home.cap.flight.position.clone().sub(f.position).normalize() } : c;
  };
}

function flight({ own, hand, number, attacker, seed }) {
  const sim = squadronSim({ side: 'bloom', number, wing: 0, attacker, seed, level: LEVEL[hand], brood, own: own.split('+').filter((id) => id !== 'none' && id !== 'grown'), levels: own.includes('grown') ? GROWN : {} });
  const fly = pilotOf(hand, seed), { dmg } = sim.player, out = { taken: 0, lost: 0, order: null };
  while (sim.time < most && !sim.cleared && sim.player.alive) {
    const was = dmg.hull + dmg.shield;
    sim.step(DT, fly(sim));
    out.taken += Math.max(0, was - dmg.hull - dmg.shield);
    for (const e of sim.drainEvents()) {
      if (e.type === 'veiled') out.lost++;
      if (e.type === 'falseOrder') out.order = sim.time;
    }
  }
  return { ...out, cleared: sim.cleared, down: !sim.player.alive, time: sim.time };
}

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
for (const hand of hands) for (const own of sets) {
  const flown = [];
  for (let seed = from; seed < from + seeds; seed++) for (const number of sectors) for (const attacker of attackers) flown.push(flight({ own, hand, number, attacker, seed }));
  const cleared = flown.filter((f) => f.cleared), orders = flown.filter((f) => f.order !== null);
  console.log(`${hand.padEnd(8)} ${own.padEnd(14)} cleared ${cleared.length} of ${flown.length}, shot down ${flown.filter((f) => f.down).length}; clear ${mean(cleared.map((f) => f.time)).toFixed(0)} s; lost ${(60 * mean(flown.map((f) => f.taken / f.time))).toFixed(1)} a minute; missiles ${mean(flown.map((f) => f.lost)).toFixed(1)}; order in ${orders.length}, ${mean(orders.map((f) => f.order)).toFixed(0)} s in`);
}
