// The last watch's duel (src/sim/lastwatch.js), for tuning the old guard: how many of `--seeds` fights (20) a weak, an average and a good hand
// (tests/watchkit.js WATCH_HANDS) win with their own hull, half improved (`--level 3`), in each of `--sectors`, how long it lasts and what he lands;
// with `--each ships` or `guns`, that for each of those. `--gun 1`: the gun's level alone. tests/watchduel.test.js holds the terms.
//
//   node tests/tools/watchduel.mjs [--hands weak,average,good] [--sectors 8] [--each ships|guns] [--level 1-5] [--gun 1-5] [--seeds N]
import { ITEMS } from '../../src/sim/arsenal.js';
import { SHIPS } from '../../src/sim/progress.js';
import { WATCH_HANDS, watchFight } from '../watchkit.js';

const args = process.argv.slice(2), word = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const n = +word('--seeds', 20), level = +word('--level', 3), gunLevel = +word('--gun', level), each = word('--each', null);
const whose = each === 'ships' ? Object.keys(SHIPS).map((ship) => ({ ship })) : each === 'guns' ? Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'primary').map((primary) => ({ primary })) : [{}];
const mid = (list) => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1].toFixed(0) : '-');
for (const number of word('--sectors', '8').split(',').map(Number)) for (const hands of word('--hands', Object.keys(WATCH_HANDS).join()).split(',')) for (const of of whose) {
  const got = Array.from({ length: n }, (_, i) => watchFight({ level, gunLevel, number, hands, seed: i + 1, ...of })), won = got.filter((g) => g.won), died = got.filter((g) => g.died);
  const does = (k) => (got.reduce((s, g) => s + (g.took[k] ?? 0) / g.seconds, 0) / n).toFixed(1), left = (100 * died.reduce((s, g) => s + g.his, 0)) / Math.max(1, died.length);
  console.log(`sector ${number} ${[hands, ...Object.values(of)].join(' ')}: won ${won.length} of ${n}, out of time ${n - won.length - died.length}; won in ${mid(won.map((g) => g.seconds))} s, lost in ${mid(died.map((g) => g.seconds))} s with ${left.toFixed(0)}% of him left; he does ${does('big')} a second by great blows, ${does('small')} by small ones, of your ${got[0].yours.toFixed(0)}`);
}
