// Can a sector's enemies fly in a dead ship (src/sim/wreckguide.js)? You are led through it, never firing, against the
// sector's own waves (see tests/wreckkit.js): how many die on its walls (limit: 1 in 20), how long any is stuck in it
// (limit: 3 s), and what they land on you, beside the same flight in open space. For a change to the guide, to the wreck's
// plan or to how a role flies; tests/wreckguide.test.js holds the limits.
//
//   node tests/tools/wreckflight.mjs [--sectors 4,8,12] [--sides compact,hegemony,none] [--space open,rival1,border,yours]
//     [--fields belt,wrecks] [--seeds 8] [--way through,hiding] [--speed 60] [--wing] [--flight 3] [--open] [--log]
import { flyWreck } from '../wreckkit.js';

const args = process.argv.slice(2), opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const list = (n, d) => opt(n, d).split(',');
const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
const tally = (roles) => Object.entries(roles.reduce((o, r) => ({ ...o, [r]: (o[r] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}`).join(', ');

for (const way of list('way', 'through')) for (const side of list('sides', 'compact')) for (const slot of list('space', 'open')) {
  for (const environment of list('fields', 'belt')) for (const number of list('sectors', '4,8,12').map(Number)) {
    for (const wreck of args.includes('--open') ? [true, false] : [true]) {
      const flights = Array.from({ length: +opt('seeds', 8) }, (_, i) => flyWreck({
        way, side: side === 'none' ? null : side, slot, environment, number, seed: i + 1, speed: +opt('speed', 60), wreck, wing: args.includes('--wing'), flight: +opt('flight', 0),
      }));
      const spawned = sum(flights, (x) => x.spawned), walls = flights.flatMap((x) => x.walls), worst = flights.reduce((a, b) => (b.stuck > a.stuck ? b : a));
      console.log(`${way} s${number} ${side} ${slot} ${environment}${wreck ? '' : ' OPEN'}: walls ${walls.length} of ${spawned} (${((100 * walls.length) / spawned).toFixed(1)}%), other ${sum(flights, (x) => x.others)}, `
        + `stuck ${worst.stuck.toFixed(1)} s ${worst.stuckBy ?? ''}, landed ${(sum(flights, (x) => x.taken) / sum(flights, (x) => x.seconds)).toFixed(2)} a second, in its halls ${(100 * sum(flights, (x) => x.inside) / flights.length).toFixed(0)}% of the time, hull scraped off ${(sum(flights, (x) => x.scraped) / flights.length).toFixed(1)} a ship, step ${(sum(flights, (x) => x.ms) / flights.length).toFixed(3)} ms`
        + (args.includes('--wing') ? `, wing on walls ${sum(flights, (x) => x.matesOnWalls.length)} of ${sum(flights, (x) => x.mates)}` : '')
        + (args.includes('--log') && walls.length ? ` [${tally(walls.map((w) => w.role))}]` : ''));
    }
  }
}
