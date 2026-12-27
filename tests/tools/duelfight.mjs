// Squadron duels fought in the sim, for tuning (the squadron duel design, §4.1): win rates by roster and pilot, the
// pilots shot down and pulled out (and how many of theirs ran before it ended), and how long they last. `node tests/tools/duelfight.mjs [--n 24] [--side compact]
// [--hands average] [--roster 0] [--from 1] [--sworn]` (their leader and your first mate each with a score to settle), or one duel's events with `--log --seed 3`.
import { parseArgs } from 'node:util';
import { DUEL } from '../../src/sim/duel.js';
import { DUEL_HANDS, DUEL_ROSTERS, fightDuel } from '../duelkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const { values: v } = parseArgs({ options: {
  n: { type: 'string', default: '24' }, from: { type: 'string', default: '1' }, side: { type: 'string' }, hands: { type: 'string' },
  roster: { type: 'string' }, seed: { type: 'string', default: '1' }, log: { type: 'boolean', default: false }, sworn: { type: 'boolean', default: false },
} });
const sides = v.side ? [v.side] : ['compact', 'hegemony'];
const hands = v.hands ? [v.hands] : Object.keys(DUEL_HANDS);
const rosters = v.roster === undefined ? Object.entries(DUEL_ROSTERS) : [Object.entries(DUEL_ROSTERS)[Number(v.roster)]];

if (v.log) {
  const shown = new Set(['waveStart', 'formUp', 'gateOpen', 'pilotArrive', 'pilotPulls', 'pilotDown', 'pilotOut', 'wingDown', 'wingOut', 'callout', 'radio', 'flightBreaks', 'wingBreaks', 'duelOver', 'sectorClear', 'playerDestroyed']);
  const { sim, ...r } = fightDuel({ ...rosters[0][1], side: sides[0], hands: hands[0], seed: Number(v.seed), sworn: v.sworn, log: (ev, t) => {
    if (shown.has(ev.type)) console.log(`${t.toFixed(1).padStart(6)}  ${ev.type.padEnd(16)} ${[ev.callsign, ev.line ?? ev.text, ev.how, ev.result].filter(Boolean).join('  ')}`);
  } });
  console.log(r);
} else {
  const n = Number(v.n), from = Number(v.from);
  console.log('| Roster | Pilot | Duels | Won | Drawn | You died | Yours down / pulled / out | Theirs down / pulled / out | Theirs ran before the end | Lasts (min, mid, max) | Under 60 s | Under 30 s | To the limit | Under 60 s, you alive |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [name, roster] of rosters) {
    for (const h of hands) {
      const all = [];
      for (const side of sides) {
        for (let seed = from; seed < from + n; seed++) {
          const { sim, ...r } = fightDuel({ ...roster, side, hands: h, seed, sworn: v.sworn });
          all.push(r);
        }
      }
      const share = (f) => `${Math.round((100 * all.filter(f).length) / all.length)}%`;
      const mean = (f) => (all.reduce((s, o) => s + f(o), 0) / all.length).toFixed(2);
      const t = all.map((o) => o.seconds).sort((a, b) => a - b), side = (k) => `${mean((o) => o[k].down)} / ${mean((o) => o[k].pulled)} / ${mean((o) => o[k].booked)}`;
      console.log(`| ${name} | ${h} | ${all.length} | ${share((o) => o.result === 'won')} | ${share((o) => o.result === 'drawn')} | ${share((o) => o.died)} | ${side('yours')} | ${side('theirs')} | ${mean((o) => o.theirs.ran)} | ${[t[0], t[t.length >> 1], t[t.length - 1]].map(Math.round).join(', ')} s | ${share((o) => o.seconds < 60)} | ${share((o) => o.seconds < 30)} | ${share((o) => o.seconds >= DUEL.limit - 0.1)} | ${share((o) => o.seconds < 60 && !o.died)} |`);
    }
  }
}
