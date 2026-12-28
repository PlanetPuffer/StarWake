// How a cruiser that leads a wave (sim/ring.js wayOn) gets round what is in its way: flown among a dead ship's walls or a planet's
// side with you on the far side of it or inside (tests/cruiserclearkit.js), a line a flight: the least gap of its whole hull to the wreck
// and to a body's harm, the longest it stood still, how many of its lanes and lamps' lines were lit, stopped on the wreck or went on past a
// wall of it, its shells' hits on you, how far from you it was at the mean. Exits 1 if any ran into something, or stood 3 s. For a change to how they fly.
//   node tests/tools/cruiserclear.mjs [--designs vigil,bombard,crescent] [--ways through,hiding,round,over,planet] [--seeds 10] [--from 1] [--seconds 180] [--call wreck|away|nose] [--bare] (no dead ship)
import { DESIGNS, WAYS, flyClear } from '../cruiserclearkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const first = +opt('from', 1);
let bad = 0;
for (const design of opt('designs', DESIGNS.join()).split(',')) for (const way of opt('ways', Object.keys(WAYS).join()).split(',')) {
  for (let seed = first; seed < first + +opt('seeds', 10); seed++) {
    const r = flyClear({ design, way, seed, seconds: +opt('seconds', 180), from: opt('call', 'wreck'), wreck: !args.includes('--bare') });
    if (!r) continue;
    const wrong = !(r.gap > 0 && r.body > 0 && r.still < 3 && r.through === 0);
    bad += wrong;
    console.log(`${design} ${way} ${seed}: wreck ${r.gap.toFixed(0)}, body ${r.body.toFixed(0)}, still ${r.still.toFixed(1)} s, lit ${r.lit}, stopped ${r.stopped}, through ${r.through}, hits ${r.hits}, off ${r.off.toFixed(0)}${wrong ? '  <--' : ''}`);
  }
}
console.log(`${bad} of them wrong`);
process.exitCode = bad ? 1 : 0;
