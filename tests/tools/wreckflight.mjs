// Can a sector's enemies fly in a dead ship (src/sim/wreckguide.js)? You are led through it, never firing, against the
// sector's own waves (see tests/wreckkit.js): how many die on its walls (limit: 1 in 20), how long any is stuck in it
// (limit: 3 s), and what they land on you, beside the same flight in open space. For a change to the guide, to the wreck's
// plan or to how a role flies; tests/wreckguide.test.js holds the limits.
//
//   node tests/tools/wreckflight.mjs [--sectors 4,8,12] [--sides compact,hegemony,none] [--space open,rival1,border,yours]
//     [--fields belt,wrecks] [--seeds 8] [--way through,hiding] [--speed 60] [--wing] [--flight 3] [--open] [--log]
//
// And what is inside it (src/sim/wreckinside.js), for a change to its guns or crates:
//   node tests/tools/wreckflight.mjs --once [--sectors 4,8] [--seeds 40] [--hands weak,average,good]   one flight through it with nobody else there,
//     past its guns or shooting them and the crates: the shield and hull lost, the guns broken and the consumables got
//   node tests/tools/wreckflight.mjs --camp [--sectors 4,8] [--seeds 8] [--hands average,good]   a sector fought from its middle hall, out round it, and with none there
import { fightThere, flyThrough, flyWreck } from '../wreckkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const list = (n, d) => opt(n, d).split(',');
const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
const tally = (roles) => Object.entries(roles.reduce((o, r) => ({ ...o, [r]: (o[r] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}`).join(', ');

const mean = (a, f) => sum(a, f) / a.length, share = (n) => `${(100 * n).toFixed(0)}%`;

if (args.includes('--once')) once();
else if (args.includes('--camp')) camp();
else chased();

function once() {
  for (const number of list('sectors', '4,8').map(Number)) for (const hands of list('hands', 'weak,average,good')) for (const shoots of [false, true]) {
    const a = Array.from({ length: +opt('seeds', 40) }, (_, i) => flyThrough({ hands, shoots, number, seed: i + 1 }));
    console.log(`s${number} ${hands} ${shoots ? 'shooting' : 'past them'}: lost ${share(mean(a, (r) => r.lost))} of shield and hull (worst ${share(Math.max(...a.map((r) => r.lost)))}), hull ${share(mean(a, (r) => r.hull))} (worst ${share(Math.max(...a.map((r) => r.hull)))}), `
      + `died ${a.filter((r) => r.died).length} of ${a.length}, broke ${mean(a, (r) => r.broke).toFixed(1)} of ${mean(a, (r) => r.guns).toFixed(1)} guns, got ${mean(a, (r) => r.got).toFixed(1)} of ${mean(a, (r) => r.crates).toFixed(1)} crates, ${mean(a, (r) => r.seconds).toFixed(0)} s`);
  }
}

function camp() {
  for (const number of list('sectors', '4,8').map(Number)) for (const hands of list('hands', 'average,good')) for (const where of ['none', 'out', 'hall']) {
    const a = Array.from({ length: +opt('seeds', 8) }, (_, i) => fightThere({ where, hands, number, seed: i + 1 }));
    console.log(`s${number} ${hands} ${where}: cleared ${a.filter((r) => r.clear).length} of ${a.length} within 400 s, mean ${mean(a, (r) => r.clear ?? 400).toFixed(0)} s, at wave ${mean(a, (r) => r.wave + 1).toFixed(1)}, lost ${mean(a, (r) => r.taken).toFixed(2)} full ships, ${(sum(a, (r) => r.taken) / sum(a, (r) => r.wave + 1)).toFixed(2)} a wave`);
  }
}

function chased() {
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
}
