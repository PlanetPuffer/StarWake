// The great walker that leads an army in the ground war (src/sim/warwalker.js) fought by scripted hands with the battle going on round them, beside the same one alone on its beat.
//
//   node tests/tools/warwalkerhands.mjs [--who weak,average,good] [--walkers siege,keep,gantry] [--seeds 1-8] [--sectors 5,8] [--from 150] [--alone]
//
// The battle runs `--from` seconds first, with nobody but the armies in it; then the hand comes in at the walker and at nothing else. A line a hand: the share of fights won and lost, the lowest a middle won fight fell to (shield and hull),
// how long it took, and who did what of the harm: the walker, their army on the ground, their fliers. `--alone`: the same hands on the walkers' own ground (walkerfight.mjs has more of that).
import { fitted, warSim } from '../groundwarkit.js';
import { DT, controls } from '../simkit.js';
import { fightWalker, levelIn } from '../walkerkit.js';

const arg = (name, usual) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? usual : process.argv[i + 1]; };
const [first, last = first] = arg('seeds', '1-8').split('-').map(Number), from = Number(arg('from', 150)), alone = process.argv.includes('--alone');
const middle = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? NaN;

for (const sector of arg('sectors', '5,8').split(',').map(Number)) for (const walker of arg('walkers', 'siege,keep,gantry').split(',')) for (const who of arg('who', 'weak,average,good').split(',')) {
  const out = [], harm = {};
  for (let seed = first; seed <= last; seed++) {
    const ground = () => {
      const sim = warSim({ seed, sector, walker, ...fitted(levelIn(who, sector)) });
      sim.invincible = true;
      for (let t = 0; t < from; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); }
      sim.invincible = false;
      const { dmg } = sim.player;
      [dmg.hull, dmg.shield] = [dmg.hullMax, dmg.shieldMax];
      return sim;
    };
    const log = (sim, lost) => {
      const { by } = sim.hurtYou, e = sim.enemies.find((o) => o.id === by), what = sim.walker.core.id === by || sim.walker.has(e) ? 'walker' : !e ? 'gone' : e.grounded ? 'ground' : 'air';
      harm[what] = (harm[what] ?? 0) + lost;
    };
    const fight = fightWalker({ who, seed, sector, walker, ground: alone ? null : ground, log });
    if (fight) out.push(fight);
  }
  const won = out.filter((f) => f.won), all = Object.values(harm).reduce((a, b) => a + b, 0);
  console.log(`sector ${sector} ${walker} ${who}: won ${won.length}, died ${out.filter((f) => f.died).length} of ${out.length}  lowest ${(100 * middle(won.map((f) => f.low))).toFixed(0)}%  ${middle(won.map((f) => f.time)).toFixed(0)} s  harm ${Object.entries(harm).map(([k, x]) => `${k} ${((100 * x) / all).toFixed(0)}%`).join(', ')}`);
}
