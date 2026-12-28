// How often the war's stories happen (the radio voices design, §4.1 and §4.2) in the war's model (tests/warkit.js): the
// oaths sworn a run, to you, to a squadmate and back, and the nemesis: how many careers have one, the run they are named
// in, how often they are met and finished, and how long the wars of a whole career take with them in it.
//
//   node tests/tools/storyrates.mjs [--careers 40] [--runs 30]
//
// Three plays (weak, ordinary, strong), each alone and with three mates picked, so duels come.
import { ORDINARY, STRONG, WEAK, mates, stories } from '../warkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : or);
const careers = option('--careers', 40), length = option('--runs', 30);
const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

for (const [name, play] of [['weak', WEAK], ['ordinary', ORDINARY], ['strong', STRONG]]) for (const [wing, squadron] of [['alone', undefined], ['three mates', mates]]) {
  const r = stories(play, { careers, length, squadron }), a = (n) => (n / r.runs).toFixed(2);
  const named = r.first.filter((n) => n !== null).sort((x, y) => x - y);
  console.log(`${name}, ${wing}: fights with named rivals ${a(r.fights)} a run; sworn to you ${a(r.toYou)}, to a mate ${a(r.toMate)}, a mate swears ${a(r.back)}`);
  console.log(`  a nemesis in ${named.length} of ${careers} careers, first named at run ${named[Math.floor(named.length / 2)] ?? '-'} (median); met ${mean(r.met).toFixed(1)} and finished ${mean(r.ended).toFixed(2)} times in ${length} runs; ${r.wars.length} wars ended, ${mean(r.wars).toFixed(2)} runs each`);
}
