// How often a stalker is met in the attack on your base (src/sim/stalkers.js), by scripted hands (tests/basepilots.js): how many a fight
// are shot down in their dropship and get out of it in the air, how many come out of one that has landed, crouch before a wall and leap it,
// how long they live once out, and what each breaks or shoots at. For a change to when they come, their numbers or their leap. What they do
// to the fight itself: basefight.mjs.
//
//   node tests/tools/stalkerseen.mjs [--hands weak,average,good,away] [--sectors 8,12] [--bases usual] [--seeds 8]
import { BASES, usualAt } from '../basefightkit.js';
import { flyBaseFight } from '../basepilots.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const opts = { hands: 'weak,average,good,away', sectors: '8,12', bases: 'usual', seeds: '8' }, args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  if (!args[i].startsWith('--') || !Object.hasOwn(opts, args[i].slice(2)) || !args[i + 1]) throw new Error(`not understood: ${args[i]}`);
  opts[args[i].slice(2)] = args[i + 1];
}
for (const base of opts.bases.split(',')) for (const sector of opts.sectors.split(',').map(Number)) for (const hands of opts.hands.split(',')) {
  let met = 0, over = 0;
  const n = Number(opts.seeds), out = { sent: 0, bailed: 0, landed: 0, out: 0, crouched: 0, leapt: 0, inside: 0, lost: 0, lay: 0, lived: 0, shots: 0 };
  for (let seed = 1; seed <= n; seed++) {
    const all = new Map(), loads = new Set();
    flyBaseFight({ hands, sector, seed, base: base === 'usual' ? usualAt(sector) : BASES[base], watch({ baseFight: { vehicles, landings } }) {
      for (const { ship } of landings) if (ship.lander.cargo?.all.length === 1) loads.add(ship.id);
      for (const v of vehicles) {
        if (!v.walker) continue;
        const s = all.get(v) ?? { lived: 0 };
        all.set(v, s);
        s.lived += DT;
        if (v.fall) s.bailed = true;
        else if (s.bailed) s.landed = true;
        if (!v.fall && v.next > v.exits) s.out = true;
        if (v.leap?.t > 0) s.crouched = true;
        if (v.leap && v.walker.air) s.leapt = true;
        if (v.next > v.lane.breach && !v.leap) s.inside = true;
        if (v.walker.off.size) s.lost = true;
        if (v.walker.off.size > 1) s.lay = true;
        s.shots = v.ship.ai.shots;
      }
    } });
    out.sent += loads.size;
    met += [...all.values()].some((s) => s.bailed);
    over += [...all.values()].some((s) => s.leapt);
    for (const s of all.values()) for (const k of Object.keys(s)) out[k] += Number(s[k]);
  }
  const a = (k) => (out[k] / n).toFixed(2), each = (k) => (out.out ? (out[k] / out.out).toFixed(0) : '-');
  console.log(`${hands.padEnd(7)} sector ${sector} ${base}: a fight, sent ${a('sent')}, bailed out ${a('bailed')} (${a('landed')} down alive), out ${a('out')}, crouched ${a('crouched')}, leapt ${a('leapt')}, inside ${a('inside')}, lost a leg ${a('lost')}, lay ${a('lay')}; in ${met} of ${n} one bailed out, in ${over} one leapt; one out lived ${each('lived')} s, ${each('shots')} shots`);
}
