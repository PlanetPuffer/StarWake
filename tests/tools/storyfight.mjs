// The story's missions flown whole by the harness's hands (tests/duelkit.js DUEL_HANDS: weak, average and good, each in the
// gear it is given there and a level more for every three sectors past the fifth): how often each wins the first beacon
// (chapter 1, src/sim/beacon.js), the wound (2, wound.js) and the standoff (3, standoff.js), with which ship and main gun,
// alone or with mates, at which sector and for whom. `idle` lies where it starts, `far` flies off and stays away: both must
// lose. For each: won of flown, how often the pilot was shot down and their hull at its worst (the median), what was left of what they guard (the median, 0 to 1: the
// tender's or the hull's health, what the angrier ship had left of its temper; at its worst), when it was lost (the median, s),
// and the rogues shot down of those that came. For a change to any of the three.
//   node tests/tools/storyfight.mjs [--chapter 1|2|3] [--hands weak,average,good,idle,far] [--ships wayfarer,...|all]
//     [--primary pulse,...|all] [--sectors 5,8,12] [--mates 0] [--sides none] [--seeds 1-20] [--level n (all in that gear)]
//     [--set temper=2150,... (standoff.js ANGER's and GROWS'; in the first two chapters a strike's: 5.at=1.3, 3.2.count=3 its second group's)] [--each] [--why] [--hits]
// `--each`: a line a fight besides. `--why` (chapters 1 and 2): under each line, by strike, the mean share of its health the tender or the hull lost
// while that strike was the last one in, what the pilot lost to which rogues, and how many fights were lost then, to which end. `--hits`
// (chapter 3): a line of JSON a fight instead, with every rogue's hit on a ship ([when, which ship, by what, its damage on Normal]); with a `temper` out of reach, other rules of anger can be tried on the same fights unflown.
import { PRIMARY_IDS } from '../../src/sim/arsenal.js';
import { SHIP_IDS } from '../../src/sim/progress.js';
import { ANGER, GROWS } from '../../src/sim/standoff.js';
import { STRIKES as BEACON } from '../../src/sim/beacon.js';
import { STRIKES as WOUND } from '../../src/sim/wound.js';
import { flyStory, middle } from '../storykit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const [first, last] = opt('seeds', '1-20').split('-').map(Number), MATES = +opt('mates', 0), HITS = args.includes('--hits'), EACH = args.includes('--each'), WHY = args.includes('--why'), LEVEL = +opt('level', 0);
const CHAPTER = +opt('chapter', 3);
for (const [k, v] of opt('set', '').split(',').filter(Boolean).map((p) => p.split('='))) {
  const [strike, ...path] = k.split('.'), at = path.length && { 1: BEACON, 2: WOUND }[CHAPTER]?.[strike - 1], last = path.at(-1);
  const of = at ? (path.length > 1 ? at.groups[path[0] - 1] ??= { count: 1 } : at) : [ANGER, GROWS].find((o) => k in o);
  if (!of) throw new Error(`no such number: ${k}`);
  of[at ? last : k] = Number.isNaN(+v) ? v : +v;
}

for (const hands of list('hands', 'weak,average,good')) for (const hull of opt('ships', 'wayfarer') === 'all' ? SHIP_IDS : list('ships', 'wayfarer')) for (const name of list('sides', 'none')) for (const number of list('sectors', '5,8,12').map(Number)) for (const primary of opt('primary', 'pulse') === 'all' ? PRIMARY_IDS : list('primary', 'pulse')) {
  const flown = [];
  for (let seed = first; seed <= last; seed++) {
    const hits = HITS || WHY ? [] : null, what = { chapter: CHAPTER, hands, hull, side: name === 'none' ? null : name, number, seed, mates: MATES, primary }, f = flyStory({ ...what, level: LEVEL, hits });
    if (HITS) console.log(JSON.stringify({ ...what, died: f.died ? f.at : null, hits }));
    else if (EACH) console.log(JSON.stringify({ seed, ...f }));
    flown.push({ ...f, hits });
  }
  if (HITS) continue;
  const sum = (of) => flown.reduce((n, f) => n + of(f), 0);
  const lost = flown.filter((f) => !f.won);
  console.log(`${hands.padEnd(8)} ${hull.padEnd(12)} ${name.padEnd(8)} sector ${String(number).padEnd(3)} ${primary.padEnd(8)} won ${String(sum((f) => +f.won)).padStart(2)}/${flown.length}  shot down ${sum((f) => +f.died)}  own hull ${middle(flown.map((f) => f.hull)).toFixed(2)}  least left ${middle(flown.map((f) => f.least)).toFixed(2)}  took ${middle(flown.filter((f) => f.won).map((f) => f.took))?.toFixed(0) ?? '-'}  lost at ${middle(lost.map((f) => f.at))?.toFixed(0) ?? '-'}  kills ${(sum((f) => f.kills) / flown.length).toFixed(1)} of ${(sum((f) => f.came) / flown.length).toFixed(1)}`);
  if (!WHY) continue;
  for (let strike = 1; strike <= 5; strike++) {
    const by = new Map(), ends = lost.filter((f) => (f.hits.at(-1)?.[1] ?? 0) === strike);
    for (const f of flown) for (const [, s, who, share] of f.hits) if (s === strike) by.set(who, (by.get(who) ?? 0) + share / flown.length);
    console.log(`  strike ${strike}: ${[...by].sort((a, b) => (b[0] === 'it') - (a[0] === 'it') || b[1] - a[1]).map(([who, share]) => `${who} ${share.toFixed(2)}`).join('  ')}  lost ${ends.length} (shot down ${ends.filter((f) => f.died).length})`);
  }
}
