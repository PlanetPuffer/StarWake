// What the Gate's fight is like, stage by stage: how long each lasts, what it takes of you, and how often each of its attacks came, landed and
// what it took, by hands. For a change to its attacks (src/sim/gateattacks.js), its small guns (gateguns.js) or its body.
//
//   node tests/tools/gatefight.mjs [--hands average,good] [--dodge] [--stages 1,2] [--sector 12] [--seeds 6] [--from 1] [--ship wayfarer] [--wing 0] [--seconds 300] [--held] [--brief]
//
// A fight begins in the first of `--stages` and ends with the last, or after `--seconds`; you are refilled and flown on when you would have died (`fell`, with when). `--dodge`: the
// hands take the way out of what they see coming, on the screen or by its mark at the edge (tests/gateways.js `heeder`), where the bare ones never do. `--held`: its hull never goes past its stage, for a long look at one.
// `took`: hull and shield, in points; `guns`: its small guns' bolts; `bump`: its hull flown into.
import { flyBoss } from '../bossquarrykit.js';
import { ATTACKS, heeder } from '../gateways.js';
import { BOSS_PHASES } from '../../src/sim/boss.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const seeds = Number(option('--seeds', 6)), from = Number(option('--from', 1)), seconds = Number(option('--seconds', 300)), wing = Number(option('--wing', 0)), stages = option('--stages', '1,2').split(',').map(Number), held = args.includes('--held');
const marks = BOSS_PHASES.greatgate, last = Math.max(...stages);
for (const hands of option('--hands', 'average,good').split(',')) {
  const by = {}, at = Object.fromEntries(stages.map((s) => [s, { time: 0, took: 0, n: 0, over: 0 }])), fell = [], rows = [];
  const row = (stage, what) => ((by[stage] ??= {})[what] ??= { n: 0, landed: 0, took: 0 });
  for (let seed = from; seed < from + seeds; seed++) {
    let set = false, end = false;
    const hurt = new Set(), ends = new Set(), t0 = {};
    const fly = args.includes('--dodge') ? heeder(hands) : hands;
    rows.push(flyBoss({ boss: 'greatgate', number: Number(option('--sector', 12)), hull: option('--ship', 'wayfarer'), wing, mates: wing, tier: 'regular', hands: fly, seed, roster: seed, seconds, level: hands === 'good' ? 5 : 3, watch(sim, events, lost) {
      const boss = sim.boss, me = sim.player;
      if (!boss?.alive || end) return;
      if (!set) { set = true; if (stages[0] > 1) sim.wearGate(stages[0], true); }
      const { ai } = boss, stage = ai.at;
      if (held) { const least = (marks[stage]?.at ?? 0) * boss.dmg.hullMax + 60; if (boss.dmg.hull < least) boss.dmg.hull = least; }
      if (ai.change !== null && !ends.has(stage)) { ends.add(stage); at[stage].over++; }
      if (stage > last || (ai.change !== null && stage === last)) { end = true; boss.dmg.hull = 0; boss.alive = false; return; }
      const s = at[stage];
      if (!s) return;
      s.time += 1 / 60;
      if (!(stage in t0)) { t0[stage] = sim.time; s.n++; }
      for (const e of events) if (e.type === 'greatgate' && e.what === 'sign' && !e.mate) row(stage, e.of === 'barrel' ? e.kind : e.of).n++;
      const burnt = ai.fire.find((f) => f.of && f.struck.get(me.id) === f.t), what = burnt ? (burnt.of === 'barrel' ? burnt.kind : burnt.of) : events.some((e) => e.type === 'playerHit') ? 'guns' : 'bump';
      if (lost <= 0) return;
      s.took += lost;
      const r = row(stage, what);
      r.took += lost;
      if (burnt && !hurt.has(burnt)) { hurt.add(burnt); r.landed++; }
    } }));
    if (rows.at(-1).fell !== null) fell.push(rows.at(-1).fell);
  }
  console.log(`${hands}${args.includes('--dodge') ? ' dodging' : ''}, ${option('--ship', 'wayfarer')}, wing ${wing}: you would die in ${fell.length} of ${seeds}${fell.length ? ` (after ${fell.map((t) => t.toFixed(0)).join(', ')} s)` : ''}`);
  for (const stage of stages) {
    const s = at[stage];
    if (!s.n) continue;
    console.log(`  stage ${stage}: ${(s.time / s.n).toFixed(0)} s, gone through in ${s.over} of ${s.n}; takes ${((60 * s.took) / s.time).toFixed(0)} a minute, ${(Object.entries(by[stage] ?? {}).reduce((n, [, r]) => n + r.n, 0) / (s.time / 60)).toFixed(1)} attacks a minute`);
    if (!args.includes('--brief')) for (const [what, r] of Object.entries(by[stage] ?? {}).sort((a, b) => b[1].took - a[1].took)) console.log(`    ${what.padEnd(9)} ${r.n ? `${(r.n / s.n).toFixed(1)} a fight, ${((100 * r.landed) / r.n).toFixed(0)}% land, ` : ''}${(r.took / s.n).toFixed(0)} taken a fight`);
  }
}
