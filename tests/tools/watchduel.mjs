// The last watch's duel (src/sim/lastwatch.js): how long the old guard stands against a plain pilot, and what he lands on them, by
// ship and by gun, for tuning him; tests/watchduel.test.js holds the terms.
//
//   node tests/tools/watchduel.mjs [ships|guns|sectors] [--level 1|3|5] [--seeds N] [--sector N]
import { ITEMS } from '../../src/sim/arsenal.js';
import { SHIPS } from '../../src/sim/progress.js';
import { watchDuel } from '../watchkit.js';

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : or);
const level = option('--level', 3), number = option('--sector', 7), seeds = Array.from({ length: option('--seeds', 6) }, (_, i) => i + 1);
const rows = args[0] === 'guns' ? Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'primary').map((primary) => [primary, { primary }])
  : args[0] === 'sectors' ? [6, 8, 10, 12, 15].map((n) => [`sector ${n}`, { number: n }]) : Object.keys(SHIPS).map((ship) => [ship, { ship }]);
const mid = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
for (const [name, of] of rows) {
  const got = seeds.map((seed) => watchDuel({ level, number, seed, ...of })), won = got.map((g) => g.won ?? Infinity);
  console.log(`${name}: ${mid(won).toFixed(0)} s (${won.map((w) => w.toFixed(0)).join(' ')}), he lands ${mid(got.map((g) => g.lands)).toFixed(1)} a second, ${mid(got.map((g) => g.share)).toFixed(1)} of all you have`);
}
