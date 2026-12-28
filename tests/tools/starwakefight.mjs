// The last duel (src/sim/starwakefight.js), for tuning the Starwake: how many of `--seeds` fights (20) each of `--hands` (weak, average, good; straight, who
// flies straight on; circles, who turns one way for good; far, who hangs far off; hides, who keeps behind the wreck's pieces; sits, a good one who strikes nothing in Communion) wins, how long it lasts, what is left of its hull, how large it is on the screen and how much of the time, how often and why it boosts, what it answers with, and what each
// of its guns takes from you a second it is on. `--each ships`, `guns` or `seconds`: that for each of those (`--only a,b`: for these of them; `--from` the first seed). `--saves`: the share of a pilot's harm its answers save it, `--time` seconds
// flown with them and without, you unable to die. `--with primary=rail,secondary=lance,ship=mattock`: that on you in every one of them. By attack: what each takes a fight,
// and what struck last; and what your gun does. `--noboost`: you never boost. tests/starwakebalance.test.js holds the terms. Six to 24 fights say little: 60 a cell, on GitHub:
//
//   npm run remote -- starwakefight --branch b -- --hands good --each guns --seeds 60 -- --hands good --each ships --seeds 60
//   node tests/tools/starwakefight.mjs [--hands weak,average,good] [--each ships|guns|seconds [--only a,b]] [--with ...] [--from 1] [--level 1-5] [--seeds N] [--saves] [--time 120] [--hull 9000,0.008,0.003,4]
import { ITEMS } from '../../src/sim/arsenal.js';
import { ANSWERS } from '../../src/sim/starwakeanswers.js';
import { SHARED_SHIPS } from '../../src/sim/progress.js';
import { middle, starwakeFight } from '../starwakekit.js';

const args = process.argv.slice(2), word = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const n = +word('--seeds', 20), level = +word('--level', 3), each = word('--each', null), time = +word('--time', 120);
const kinds = (kind) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === kind);
const whose = each === 'ships' ? SHARED_SHIPS.map((ship) => ({ ship })) : each === 'guns' ? kinds('primary').map((primary) => ({ primary })) : each === 'seconds' ? kinds('secondary').map((secondary) => ({ secondary })) : [{}], only = word('--only', null)?.split(','), first = +word('--from', 1);
const own = Object.fromEntries((word('--with', null) ?? '').split(',').filter(Boolean).map((kv) => kv.split('=')));
const sum = (list, of) => list.reduce((s, g) => s + of(g), 0), mid = (list) => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1].toFixed(0) : '-');
const hull = word('--hull', null)?.split(',').map(Number) ?? null; // another hull for it: points, knee, free, keeps (staying.js)
const fly = (of) => Array.from({ length: n }, (_, i) => starwakeFight({ level, seed: first + i, hull, boosts: !args.includes('--noboost'), ...own, ...of }));
for (const hands of word('--hands', 'weak,average,good').split(',')) for (const of of whose.filter((w) => !only || only.includes(Object.values(w)[0]))) {
  const name = [hands, ...Object.values(own), ...Object.values(of)].join(' ');
  if (args.includes('--saves')) {
    const does = (answers) => { const got = fly({ hands, seconds: time, invincible: true, answers, ...of }); return sum(got, (g) => g.done) / sum(got, (g) => g.seconds); }, off = does([]), saved = (ids) => `${(100 * (1 - does(ids) / off)).toFixed(0)}%`;
    console.log(`${name}: does it ${off.toFixed(1)} a second when it answers nothing; saved by all ${saved(null)}, by one alone: ${ANSWERS.map((a) => `${a.id} ${saved([a.id])}`).join(', ')}`);
    continue;
  }
  const got = fly({ hands, ...of }), won = got.filter((g) => g.won), died = got.filter((g) => g.died), secs = sum(got, (g) => g.seconds), per = (x) => (60 * x / secs).toFixed(1);
  const all = (key) => got.reduce((o, g) => { for (const [k, v] of Object.entries(g[key])) o[k] = (o[k] ?? 0) + v; return o; }, {});
  console.log(`${name}: won ${won.length} of ${n}, out of time ${n - won.length - died.length}; won in ${mid(won.map((g) => g.seconds))} s, lost in ${mid(died.map((g) => g.seconds))} s with ${((100 * sum(died, (g) => g.left)) / Math.max(1, died.length)).toFixed(0)}% of it left; ${(sum(got, (g) => g.done) / secs).toFixed(1)} a second done to it; within 150 ${((100 * sum(got, (g) => g.close * g.seconds)) / secs).toFixed(0)}% of the time`);
  const rounds = [-1, 0, 1, 2, 3, 4].map((r) => got.filter((g) => !g.won && g.round === r).length);
  console.log(`  lost before the road ${rounds[0]}, in its rounds ${rounds.slice(1).join(' ')}; on it ${mid(got.filter((g) => g.half !== null).map((g) => g.half))} s in; the won ${mid(won.map((g) => g.seconds - g.half))} s of it; your violet self flew ${(sum(got, (g) => g.twins.length) / n).toFixed(1)} times a fight, for ${mid(got.flatMap((g) => g.twins))} s`);
  const put = (key) => got.flatMap((g) => g[key]), pc = (x) => `${(100 * x).toFixed(1)}%`;
  console.log(`  on the screen ${pc(sum(got, (g) => g.seen * g.seconds) / secs)} of the time, there ${pc(middle(put('sizes')))} of its height (a quarter of the time over ${pc(middle(put('sizes'), 0.75))}), ${middle(put('offs')).toFixed(0)} off; gone for ${middle(put('gone')).toFixed(1)} s, one in ten over ${middle(put('gone'), 0.9).toFixed(1)}; found ${middle(put('found')).toFixed(1)} s after a boost, one in ten over ${middle(put('found'), 0.9).toFixed(1)}`);
  const hits = [0, 1, 2].map((k) => got.filter((g) => g.communion.length > k).map((g) => g.communion[k]));
  console.log(`  Communion, the hits after (s, the middle one, and three quarters of them within): ${hits.map((l, k) => `${k + 1}: ${middle(l).toFixed(1)}, ${middle(l, 0.75).toFixed(1)} (${l.length})`).join('; ')}`);
  console.log(`  boosts a minute ${Object.entries(all('boosts')).map(([k, v]) => `${k} ${per(v)}`).join(', ')}; on ${((100 * sum(got, (g) => g.boosted)) / secs).toFixed(0)}%, spent ${((100 * sum(got, (g) => g.spent)) / secs).toFixed(0)}%; answers a minute ${Object.entries(all('answers')).map(([k, v]) => `${k} ${per(v)}`).join(', ')}; it takes a minute ${Object.entries(all('took')).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${per(v)}`).join(', ')}`);
  const share = (list, total) => Object.entries(list).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / total).toFixed(0)}`).join(', ') || '-', blows = all('by'), last = died.reduce((o, g) => ({ ...o, [g.last]: (o[g.last] ?? 0) + 1 }), {});
  console.log(`  by attack, of what it takes a fight (%): ${share(blows, sum(got, (g) => sum(Object.values(g.by), (x) => x)))}; struck last (% of deaths): ${share(last, died.length)}; your hull's worth a minute ${(60 * sum(got, (g) => sum(Object.values(g.by), (x) => x) / g.yours) / secs).toFixed(2)}`);
  console.log(`  you: trigger down ${pc(sum(got, (g) => g.firing) / secs)}, of that it in your gun's reach ${pc(sum(got, (g) => g.inReach) / Math.max(1, sum(got, (g) => g.firing)))}, hurting it ${pc(sum(got, (g) => g.hurting) / secs)} of the time, ${middle(put('offs'), 0.25).toFixed(0)} to ${middle(put('offs'), 0.75).toFixed(0)} off for half of it; its hull refuses ${pc(sum(got, (g) => g.refused) / Math.max(1, sum(got, (g) => g.landed)))} of all you land, and at the last of a burst ${pc(sum(got, (g) => g.hard) / Math.max(1, sum(got, (g) => g.hurting)))} of a hit; the shortest win ${won.length ? Math.min(...won.map((g) => g.seconds)).toFixed(0) : '-'} s`);
}
