// What you see from the seat of each of a Devilfish's attacks at you, over many fights: whether its sign and its fire read, how far
// off it is, how much of the screen it takes, how much of it, of what is lit on it and of its bolts you see (tests/rayseen.js). For a change
// to where or when it begins one (src/sim/devilfishmind.js, `near` and `far` in devilfishattacks.js).
//
//   node tests/tools/devilfishseen.mjs [--hands average,good] [--dodge] [--sector 10] [--seeds 6] [--from 1] [--stage 3] [--json]
//
// `--dodge`: by hands that take the way out of what they see coming (raypilots.js). Its horns' sign as they come again is a row of its own. `on the screen`: the middle of it; out of it the HUD's arrow blinks (devilfishseen.test.js).
// `--stage`: held in that stage (its hull refilled) for `--seconds` (90); otherwise the fight as it goes.
import { flyBoss } from '../bossquarrykit.js';
import { heeder } from '../raypilots.js';
import { seenBy, summed } from '../rayseen.js';

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const seeds = Number(option('--seeds', 6)), from = Number(option('--from', 1)), number = Number(option('--sector', 10)), stage = Number(option('--stage', 0)), seconds = Number(option('--seconds', stage ? 90 : 300));
const all = [];
for (const hands of option('--hands', 'average,good').split(',')) for (let seed = from; seed < from + seeds; seed++) {
  const eye = seenBy();
  flyBoss({ boss: 'devilfish', number, wing: 0, mates: 0, tier: 'regular', hands: args.includes('--dodge') ? heeder(hands) : hands, seed, roster: seed, seconds, level: hands === 'good' ? 5 : 3, watch(sim) {
    const b = sim.boss;
    if (stage && b?.alive) [b.phase, b.dmg.hull] = [stage, b.dmg.hullMax * [1, 0.55, 0.25][stage - 1]];
    eye.watch(sim);
  } });
  all.push(...eye.done());
}
const pc = (x) => (Number.isNaN(x) ? '-' : `${Math.round(100 * x)}`).padStart(5), say = (s) => [pc(s.reads), Math.round(s.off).toString().padStart(5), pc(s.wide), pc(s.body), pc(s.sign), pc(s.fire)].join('');
console.log(`${'percent, and units off'.padEnd(24)}|  reads  off wide body sign fire`);
for (const what of ['ripple', 'drill', 'horns', 'lance', 'whip', 'cross', 'breach', 'noose', 'shears', 'wrap']) {
  const mine = all.filter((a) => a.what === what);
  if (!mine.length) { console.log(`${what}: none`); continue; }
  for (const again of [...new Set(mine.map((a) => a.again))].sort()) {
    const { tell, does } = summed(mine.filter((a) => a.again === again));
    console.log(`${(again ? `  again ${again}` : what).padEnd(9)}${String(tell.n).padStart(4)}  sign ${say(tell)} | fire ${say(does)} | on the screen as its sign begins ${pc(tell.begins)}, of all of it ${pc(tell.there)}`);
  }
}
