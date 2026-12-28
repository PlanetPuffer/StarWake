// What Regrow, bought in the Hive-ark's maw (src/sim/bayorders.js), does in flight: a Bloom pilot's home sectors flown by
// tests/handskit.js's scripted pilots, the same seeds with nothing bought and with the first creature to fall bought back
// the moment it falls (as no pilot could: they must reach the maw), so what it reads is the most a refill gives.
//
//   node tests/tools/regrowth.mjs [--broods h,hh,...] [--hands average,good] [--sectors 5,8,12] [--attackers compact,hegemony]
//        [--seeds 12] [--from 1] [--seconds 300]
//
// A row a brood (a letter a creature: h hatchling, g grown, e elder), over the waves of every flight and then of those in
// which one fell: `out`, the share of the time its creatures are flying; falls a sector; its share of the kills; what you
// lose a second; the seconds a sector takes. Last, how much more a refill keeps the brood out: the most of it is what the
// bands are held with (tests/broodbands.js REGROWN_PRESENCE). For a change to the order, the brood's hull or its mending.
import { HANDS, PILOTS, squadronSim } from '../handskit.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const TIER = { h: 'rookie', g: 'regular', e: 'veteran' };
const broods = option('--broods', 'h,g,e,hh,gg,ee,hhh,ggg,eee,hhhh,gggg,eeee').split(',');
const hands = option('--hands', 'average,good').split(','), sectors = option('--sectors', '5,8,12').split(',').map(Number);
const attackers = option('--attackers', 'compact,hegemony').split(',');
const seeds = Number(option('--seeds', 12)), from = Number(option('--from', 1)), seconds = Number(option('--seconds', 300));

function fly({ brood, hand, number, attacker, seed }, buys) {
  const sim = squadronSim({ side: 'bloom', number, wing: 0, attacker, seed, level: HANDS[hand].level, brood: brood.length, tier: [...brood].map((c) => TIER[c]) });
  const pilot = PILOTS[hand](seed), p = sim.player;
  const sum = { out: 0, places: 0, time: 0, taken: 0, you: 0, brood: 0, clear: seconds };
  for (let i = 0; i < Math.round(seconds / DT) && !sim.cleared; i++) {
    sim.step(DT, pilot(sim));
    if (buys && sim.brood.fell.length > 0) {
      p.landing = { phase: 'aboard', bay: sim.home.cap.plan.maw };
      sim.send('regrow', 'with', 0);
      p.landing = null;
    }
    if (sim.phase === 'wave') {
      sum.time += DT;
      sum.places += brood.length;
      sum.out += sim.wing.filter((w) => w.brood && w.alive).length;
      sum.taken += p.dmg.hullMax - p.dmg.hull + (p.dmg.shieldMax - p.dmg.shield);
    }
    p.dmg.hull = p.dmg.hullMax;
    p.dmg.shield = p.dmg.shieldMax;
    for (const ev of sim.drainEvents()) if (ev.type === 'kill') sum[ev.by === 'wing' ? 'brood' : 'you']++;
  }
  if (sim.cleared) sum.clear = sim.time;
  return { ...sum, falls: sim.brood.fell.length, back: sim.brood.regrown.length };
}

const more = [];
for (const brood of broods) {
  const flights = [];
  for (let seed = from; seed < from + seeds; seed++) for (const number of sectors) for (const attacker of attackers) for (const hand of hands) {
    const of = { brood, hand, number, attacker, seed };
    flights.push([fly(of, false), fly(of, true)]);
  }
  const report = (which, pairs) => {
    const read = [0, 1].map((k) => {
      const total = (key) => pairs.reduce((n, pair) => n + pair[k][key], 0);
      return { out: total('out') / total('places'), text: `out ${((100 * total('out')) / total('places')).toFixed(1)}%  falls ${(total('falls') / pairs.length).toFixed(2)}  kills ${((100 * total('brood')) / Math.max(1, total('brood') + total('you'))).toFixed(1)}%  you lose ${(total('taken') / total('time')).toFixed(2)}/s  ${(total('clear') / pairs.length).toFixed(0)} s` };
    });
    console.log(`${brood.padEnd(4)} ${which.padEnd(8)} (${String(pairs.length).padStart(3)})  nothing: ${read[0].text}  |  regrown: ${read[1].text}`);
    return read;
  };
  const all = report('all', flights), fallen = flights.filter(([a]) => a.falls > 0);
  if (fallen.length > 0) {
    const [, bought] = report('one fell', fallen), times = bought.out / all[0].out;
    more.push(`${brood} ×${times.toFixed(3)}`);
  }
}
console.log(`A sector with a refill keeps the brood out, against the average sector with nothing bought: ${more.join(', ')}`);
