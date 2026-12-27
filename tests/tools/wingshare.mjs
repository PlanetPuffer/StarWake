// How much of a squadron sector's killing the wing does, and how long the sector takes (the squadron duel design, §1 and
// §2), flown by tests/handskit.js's scripted pilots, for tuning what the wing does; tests/winghelps.test.js holds the
// terms and stays the authority.
//
//   node tests/tools/wingshare.mjs [<hands>,...] [--sectors 5,8,12] [--sides compact,hegemony] [--tier regular] [--mates 4] [--wing 4] [--seeds 3] [--seconds 300] [--roster n] [--brood n[,n]] [--kinds kind[,kind]]
//   e.g. node tests/tools/wingshare.mjs average,good --seeds 12
//
// Hands: idle, nothing (fires at nothing), trigger (still, the trigger held), average, good. --wing 0 flies it
// alone; --roster flies one campaign's mates in every seed (each seed its own by default: who they are moves the figures
// a lot; the design's §1 flew campaign 8's).
// --sides bloom flies a Bloom pilot's sector (no squadron) with --brood creatures, at the stage --tier stands for
// (rookie hatchlings, regular grown, veteran elders); several counts (--brood 0,1,2,3) are each flown, --kinds builds
// the brood of those kinds only, and each count ends on its line over all the sectors: falls a sector, the brood's share
// of the kills and the mean clear (a sector not cleared counted at --seconds).
// Each row: the seconds each seed took ('-' past --seconds, with the wave it was on), the kills yours and the wing's, the
// pilot's time on target, and the mates shot down a flight. Another checkout's sim: run that checkout's copy of this.
import { flySquadron } from '../handskit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const hands = (args[0] && !args[0].startsWith('--') ? args[0] : 'idle,average,good').split(',');
const sectors = option('--sectors', '5,8,12').split(',').map(Number), sides = option('--sides', 'compact').split(',');
const tier = option('--tier', 'regular'), wing = Number(option('--wing', 4)), mates = Number(option('--mates', wing));
const seeds = Array.from({ length: Number(option('--seeds', 3)) }, (_, i) => i + 1), seconds = Number(option('--seconds', 300));
const broods = String(option('--brood', 0)).split(',').map(Number), kinds = option('--kinds', null)?.split(',');
for (const side of sides) for (const h of hands) for (const brood of side === 'bloom' ? broods : [0]) {
  const every = [];
  for (const number of sectors) {
    const flown = seeds.map((seed) => flySquadron({ side, number, wing: side === 'bloom' ? 0 : wing, mates, brood, ...(kinds && { kinds }), tier, hands: h, seed, seconds, roster: Number(option('--roster', seed)) }));
    every.push(...flown);
    const you = flown.reduce((n, r) => n + r.you, 0), theirs = flown.reduce((n, r) => n + r.wing, 0), all = Math.max(1, you + theirs);
    const times = flown.map((r) => (r.clear === null ? `-(w${r.wave + 1})` : r.clear.toFixed(0))).join(' ');
    const mean = (k) => flown.reduce((n, r) => n + r[k], 0) / flown.length;
    console.log(`${side} ${h}${side === 'bloom' ? ` brood ${brood}` : ''} s${number}: ${((100 * you) / all).toFixed(0)} / ${((100 * theirs) / all).toFixed(0)}%  clears ${times}  on target ${(100 * mean('onTarget')).toFixed(0)}%  lost ${mean('lost').toFixed(1)}`);
  }
  if (side !== 'bloom') continue;
  const sum = (of) => every.reduce((n, r) => n + of(r), 0);
  console.log(`${side} ${h} brood ${brood} in all: falls ${(sum((r) => r.lost) / every.length).toFixed(2)} a sector, share ${((100 * sum((r) => r.wing)) / Math.max(1, sum((r) => r.you + r.wing))).toFixed(1)}%, clear ${(sum((r) => r.clear ?? seconds) / every.length).toFixed(0)}s`);
}
