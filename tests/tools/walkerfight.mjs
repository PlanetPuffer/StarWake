// How a great walker's fight goes (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "How hard"), and whether there is a
// safe spot round it:
//
//   node tests/tools/walkerfight.mjs [--who never,average,good] [--sectors 5,8,12] [--fights 24] [--from 0] [--biomes desert,ice (the gantry's: desert,rocky)]
//     [--ships wayfarer,gunship] [--guns pulse,rail] [--launchers seeker,lance] [--seconds 300] [--by] [--hits 1.4] [--wing] [--walker keep] [--plan 2] [--set sweep.hold=1.9,sweep.damage=140]
//   node tests/tools/walkerfight.mjs --spots [--sectors 5] [--down] [--walker keep]
//
// The first flies scripted pilots at it (tests/walkerkit.js) and prints, a line for each kind of pilot, ship, gun and sector: the
// share they won, died in, and neither within `--seconds`; the middle win's lowest shield and hull; the middle fight's seconds.
// `--from`: the first fight flown; several (`2000,3000,4000`): `--fights` from each, pooled (a figure near a limit takes some 1,000 fights to settle, for 384 swing by 7 in 100).
// `--launchers`: the secondaries flown, the pilot turning from one that is empty to one that is loaded (a seeker alone; no ship takes two of a kind). `--walker`: which (the siege gun). `--plan`: so many of the Keep's guns shot out first, side by side; 1: the gantry's beam gun, 2: and a turret. `--hits`: its damage's scale tried in place of its own (walkerfight.js walkerHits). `--set`: numbers of its own attacks tried in place of its table's. `--wing`: with a wing called. `--by`: what a fight cost them by the walker and by crashes. `--spots`: what a ship circling at each of 28 places loses in a
// minute, in whole shields and hulls, standing or (`--down`) on its knees ('hill': one a gun of yours has no shot from). Long sets go on GitHub: `npm run remote -- walkerfight`.
import { GANTRY } from '../../src/sim/walkergantry.js';
import { GREAT_GUN } from '../../src/sim/walkergreatgun.js';
import { KEEP } from '../../src/sim/walkerkeep.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), has = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
for (const [, attack, what, to] of opt('set', '').matchAll(/(\w+)\.(\w+)=([\d.]+)/g)) { // before walkerattacks.js reads them
  const table = { siege: GREAT_GUN, keep: KEEP, gantry: GANTRY }[opt('walker', 'siege')];
  if (table[attack]?.[what] === undefined) throw new Error(`no ${attack}.${what} of its own`);
  table[attack][what] = Number(to);
}
const { GROUNDS, biomesOf, fightWalker, heldAt, shootsFrom } = await import('../walkerkit.js');
const list = (name, fallback) => opt(name, fallback).split(',');
const middle = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; }, mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const walker = opt('walker', 'siege');
const pc = (x) => `${Math.round(100 * x)}%`.padStart(5);

if (has('spots')) {
  for (const sector of list('sectors', '5').map(Number)) for (const down of has('down') ? [true] : [false]) {
    console.log(`sector ${sector}, ${down ? 'on its knees' : 'standing'}: whole shields and hulls lost a minute`);
    for (const [out, up] of [[30, 200], [150, 40], [150, 200], [400, 80], [800, 350], [1200, 80], [1100, 610]]) console.log(`  ${String(out).padStart(3)} out ${String(up).padStart(3)} up  ${[0, 90, 180, 270].map((d) => { const at = { out, up, round: (d * Math.PI) / 180, sector, walker }; return (shootsFrom(at) ? heldAt({ ...at, down }).toFixed(2) : 'hill').padStart(6); }).join('')}   (ahead, left, behind, right)`);
  }
} else {
  const biomes = list('biomes', biomesOf(walker).join()), fights = Number(opt('fights', 24)), froms = list('from', '0').map(Number);
  console.log('pilot    ship         gun          sector   won  died  open   lowest  seconds');
  for (const who of list('who', 'never,average,good')) for (const ship of list('ships', 'wayfarer')) for (const primary of list('guns', 'pulse')) for (const sector of list('sectors', '5,8,12').map(Number)) {
    const runs = [];
    for (const i of froms.flatMap((from) => Array.from({ length: fights }, (_, k) => from + k))) {
      const biome = biomes[i % biomes.length], seeds = GROUNDS[biome], n = Math.floor(i / biomes.length);
      const r = fightWalker({ who, sector, biome, seed: seeds[n % seeds.length], turn: n, ship, primary, launchers: list('launchers', 'seeker'), walker, seconds: Number(opt('seconds', 300)), hits: Number(opt('hits', 0)), wing: has('wing'), plan: Number(opt('plan', 0)) });
      if (r) runs.push(r);
    }
    const won = runs.filter((r) => r.won);
    console.log(`${who.padEnd(8)} ${ship.padEnd(12)} ${primary.padEnd(12)} ${String(sector).padStart(6)} ${pc(won.length / runs.length)} ${pc(runs.filter((r) => r.died).length / runs.length)} ${pc(runs.filter((r) => !r.won && !r.died).length / runs.length)}   ${pc(middle(won.map((r) => r.low)))}   ${middle(runs.map((r) => r.time)).toFixed(0).padStart(5)}   (${runs.length} fights)${has('by') ? `  ${JSON.stringify(Object.fromEntries(['walker', 'crash', 'hits'].map((k) => [k, Math.round(mean(runs.map((r) => r.by[k] ?? 0)))])))}` : ''}`);
  }
}
