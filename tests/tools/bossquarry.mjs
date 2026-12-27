// How a boss's fight goes in a squadron sector, for you and for your squadron: whether they can do it without you, how
// long it lasts, whom it shoots down and what lands on you. For a change to whom a boss's guns go for
// (src/sim/bossquarry.js) or to what its attacks do to the wing; tests/bossquarry.test.js holds the limits.
//
//   node tests/tools/bossquarry.mjs [<boss>,...] [--hands away,back,idle,average,good] [--sectors 5,8,12] [--wing 3] [--tier regular]
//                                   [--sides compact] [--seeds 3] [--from 1] [--seconds 240] [--each]
//
// Hands (tests/bossquarrykit.js, tests/handskit.js): `away` and `back` sit it out (far off, or just behind the wing, a shot
// wide of the boss now and then so the wing goes on hunting), `idle` sits still, `average` and `good` fight. --wing 0 flies it alone.
// Each row, the mean of its seeds: how many of them the boss fell in and the seconds it took (one that stood counts
// --seconds), the hull left on it, mates shot down a fight, hull and shield the wing lost, the same for you a minute, and
// in how many you would have died (your hull is refilled, so the fight goes on). --each prints every seed too.
import { flyBoss } from '../bossquarrykit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const bosses = (args[0] && !args[0].startsWith('--') ? args[0] : 'carrier,dreadnought,devilfish,maelstrom,ovarch,prism,ironmaw,arsenal,stormfort').split(',');
const sectors = option('--sectors', '5,8,12').split(',').map(Number), hands = option('--hands', 'away,back,idle,average,good').split(',');
const wing = Number(option('--wing', 3)), tier = option('--tier', 'regular'), sides = option('--sides', 'compact').split(',');
const seconds = Number(option('--seconds', 240)), from = Number(option('--from', 1));
const seeds = Array.from({ length: Number(option('--seeds', 3)) }, (_, i) => i + from);
const line = (name, r, n) => `${name.padEnd(34)} falls ${String(r.falls).padStart(2)}/${n}  ${r.time.toFixed(0).padStart(4)} s  hull left ${(100 * r.left).toFixed(0).padStart(3)}%  mates lost ${r.lost.toFixed(2)}  wing hurt ${r.hurt.toFixed(0).padStart(4)}  you ${r.rate.toFixed(0).padStart(4)}/min  you die ${r.dies}/${n}`;
const all = {};
for (const side of sides) for (const h of hands) for (const boss of bosses) for (const number of sectors) {
  const rows = seeds.map((seed) => {
    const r = flyBoss({ side, number, wing, mates: wing, tier, boss, hands: h, seed, roster: seed, seconds, level: h === 'good' ? 5 : 3 }), time = r.down ?? seconds;
    return { ...r, time, falls: r.down === null ? 0 : 1, rate: (60 * r.taken) / time, dies: r.fell === null ? 0 : 1 };
  });
  if (args.includes('--each')) rows.forEach((r, i) => console.log(line(`  seed ${seeds[i]}`, r, 1)));
  const mean = (list) => Object.fromEntries(['time', 'left', 'lost', 'hurt', 'rate'].map((k) => [k, list.reduce((n, r) => n + r[k], 0) / list.length]));
  const total = (list) => ({ ...mean(list), falls: list.reduce((n, r) => n + r.falls, 0), dies: list.reduce((n, r) => n + r.dies, 0) });
  console.log(line(`${side} ${h} ${boss} s${number} wing ${wing}`, total(rows), rows.length));
  (all[h] ??= []).push(...rows);
  if (boss === bosses.at(-1) && number === sectors.at(-1)) console.log(line(`== ${side} ${h}, all`, total(all[h]), all[h].length));
}
