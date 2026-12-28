// Many of the Gate's fights put together (tests/tools/gatefight.mjs, whose arguments it hands on), for its bands: the share that would die, the seconds and hull of each
// stage, and of each attack how many land and what it takes. It flies them on GitHub, on the branch as pushed; or adds up what was flown already.
//
//   node tests/tools/gatefights.mjs [--seeds 48] [--parts 4] [--hands average,good] [gatefight's own: --stages 1,2,3 --ship mattock ...]     (in the background: some minutes)
//   node tests/tools/gatefights.mjs --sum <file of gatefight's output> ...
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
/** `name`'s value, taken out of the arguments. */
const taken = (name, or) => { const i = args.indexOf(name); return i < 0 ? or : args.splice(i, 2)[1]; };

/** Every hand's fights in `text`, put together, printed. */
function sum(text) {
  const hands = {};
  let hand = null, stage = null, fights = 0;
  for (const line of text.split('\n')) {
    let m = line.match(/(\w+)(?: dodging)?, \w+, wing \d+: you would die in (\d+) of (\d+).*gone (\d+)% on average, the middle one (\d+)/);
    if (m) { hand = hands[m[1]] ??= { died: 0, n: 0, gone: 0, middle: [], stages: {} }; hand.died += +m[2]; hand.n += +m[3]; hand.gone += m[3] * m[4]; hand.middle.push(+m[5]); continue; }
    m = line.match(/stage (\d): (\d+) s, gone through in (\d+) of (\d+); takes \d+ a minute, ([\d.]+) attacks a minute, ([\d.]+) s to get into place for one, (\d+)%/);
    if (m && hand) { stage = hand.stages[m[1]] ??= { time: 0, over: 0, n: 0, rate: 0, place: 0, two: 0, by: {} }; fights = +m[4]; stage.time += fights * m[2]; stage.over += +m[3]; stage.n += fights; stage.rate += fights * m[5]; stage.place += fights * m[6]; stage.two += fights * m[7]; continue; }
    m = line.match(/^.*?\s{2,}(\w+)\s+(?:[\d.]+ a fight, (\d+)% of (\d+) land, )?(\d+) taken a fight, (\d+) deep/);
    if (m && stage) { const a = stage.by[m[1]] ??= { n: 0, landed: 0, took: 0, deep: 0 }; a.n += +(m[3] ?? 0); a.landed += (m[3] ?? 0) * (m[2] ?? 0) / 100; a.took += fights * m[4]; a.deep += fights * m[5]; }
  }
  for (const [name, h] of Object.entries(hands)) {
    console.log(`${name}: would die in ${h.died} of ${h.n}, hull gone ${(h.gone / h.n).toFixed(0)}% (the middle one of each part ${h.middle.sort((a, b) => a - b).join(', ')})`);
    for (const [k, s] of Object.entries(h.stages)) {
      console.log(`  stage ${k}: ${(s.time / s.n).toFixed(0)} s, gone through in ${s.over} of ${s.n}, ${(s.rate / s.n).toFixed(1)} attacks a minute, ${(s.place / s.n).toFixed(1)} s to get into place, ${(s.two / s.n).toFixed(0)}% as another still burns`);
      console.log(`    ${Object.entries(s.by).sort((a, b) => b[1].took - a[1].took).map(([what, a]) => `${what} ${a.n ? `${(100 * a.landed / a.n).toFixed(0)}% of ${a.n}, ` : ''}${(a.took / s.n).toFixed(0)} (${(a.deep / s.n).toFixed(0)} deep)`).join(' | ')}`);
    }
  }
}

if (args[0] === '--sum') sum(args.slice(1).map((f) => readFileSync(f, 'utf8')).join('\n'));
else {
  const seeds = +taken('--seeds', 48), parts = +taken('--parts', 4), hands = taken('--hands', 'average,good').split(','), each = Math.ceil(seeds / parts);
  const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
  const sets = hands.flatMap((h) => Array.from({ length: parts }, (_, k) => ['--', '--dodge', '--hands', h, '--seeds', `${each}`, '--from', `${k * each + 1}`, ...(args.includes('--seconds') ? [] : ['--seconds', '450']), ...args]));
  sum(execFileSync('node', ['scripts/remote.mjs', 'gatefight', '--branch', branch, ...sets.flat()], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'inherit'] }));
}
