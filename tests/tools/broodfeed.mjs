// What feeding a creature does to a Bloom pilot's sector, by stage and by number: the same sectors and seeds flown by
// tests/handskit.js's scripted pilots with broods of every size at every stage (or the mixes named), so each cell is
// compared to another flight by flight. For a change to the brood's numbers (src/sim/brood.js).
//
//   node tests/tools/broodfeed.mjs --out rows.jsonl [--part 1/3] [--broods h,g,e,hh,...] [--hands average,good]
//        [--sectors 5,8,12] [--seeds 24] [--seconds 300]
//   node tests/tools/broodfeed.mjs --report rows.jsonl [more.jsonl ...]
//
// A brood is its stages, a letter a creature (h hatchling, g grown, e elder; 'none' flies alone); the default is every
// size at each stage. Run the parts side by side and report over their files. The report, per brood and hands: the mean
// clear (a sector not cleared counted at --seconds), falls a sector, the brood's share of the kills, the hull and shield
// you lost a sector, and, against the same number of hatchlings, the paired differences of clear and of loss (mean and
// two standard errors, so "+3 ±5" is no difference to tell).
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { flySquadron } from '../handskit.js';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const TIER = { h: 'rookie', g: 'regular', e: 'veteran' };

function report(files) {
  const rows = files.flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)));
  const key = (r) => `${r.hands} ${r.sector} ${r.seed}`;
  const cells = new Map();
  for (const r of rows) {
    const k = `${r.hands} ${r.brood}`;
    (cells.get(k) ?? cells.set(k, new Map()).get(k)).set(key(r), r);
  }
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const two = (v) => (2 * Math.sqrt(v.reduce((a, b) => a + (b - mean(v)) ** 2, 0) / Math.max(1, v.length - 1) / v.length));
  const signed = (v) => `${mean(v) >= 0 ? '+' : ''}${mean(v).toFixed(1)} ±${two(v).toFixed(1)}`;
  for (const [k, cell] of cells) {
    const [hands, brood] = k.split(' '), all = [...cell.values()], n = brood === 'none' ? 0 : brood.length;
    const you = all.reduce((t, r) => t + r.you, 0), wing = all.reduce((t, r) => t + r.wing, 0);
    let line = `${hands.padEnd(7)} ${brood.padEnd(4)} clear ${mean(all.map((r) => r.clear)).toFixed(1).padStart(5)}s (${all.filter((r) => r.cleared).length}/${all.length})`
      + `  falls ${mean(all.map((r) => r.lost)).toFixed(2)}  share ${((100 * wing) / Math.max(1, you + wing)).toFixed(1)}%  lost ${mean(all.map((r) => r.taken)).toFixed(0)}`;
    const base = cells.get(`${hands} ${'h'.repeat(n)}`);
    if (base && base !== cell) {
      const paired = [...cell].filter(([id]) => base.has(id)).map(([id, r]) => [r, base.get(id)]);
      line += `  | against ${'h'.repeat(n)}: clear ${signed(paired.map(([a, b]) => a.clear - b.clear))}s, lost ${signed(paired.map(([a, b]) => a.taken - b.taken))}`;
    }
    console.log(line);
  }
}

if (args[0] === '--report') report(args.slice(1));
else {
  const broods = option('--broods', 'h,g,e,hh,gg,ee,hhh,ggg,eee,hhhh,gggg,eeee').split(',');
  const hands = option('--hands', 'average,good').split(','), sectors = option('--sectors', '5,8,12').split(',').map(Number);
  const seeds = Number(option('--seeds', 24)), seconds = Number(option('--seconds', 300));
  const [part, parts] = option('--part', '1/1').split('/').map(Number), out = option('--out', null);
  if (!out) throw new Error('--out <file> or --report <files>');
  writeFileSync(out, '');
  let i = 0;
  for (let seed = 1; seed <= seeds; seed++) for (const number of sectors) for (const h of hands) for (const brood of broods) {
    if (i++ % parts !== part - 1) continue;
    const tier = brood === 'none' ? 'rookie' : [...brood].map((c) => TIER[c]);
    const r = flySquadron({ side: 'bloom', number, wing: 0, brood: brood === 'none' ? 0 : brood.length, tier, hands: h, seed, seconds });
    appendFileSync(out, `${JSON.stringify({ brood, hands: h, sector: number, seed, clear: r.clear ?? seconds, cleared: r.clear !== null, you: r.you, wing: r.wing, lost: r.lost, taken: r.taken })}\n`);
  }
}
