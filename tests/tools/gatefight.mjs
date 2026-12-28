// What the Gate's fight is like, stage by stage: how long each lasts, what it takes of you, and how often each of its attacks came, landed and
// what it took, by hands. For a change to its attacks (src/sim/gateattacks.js), its small guns (gateguns.js) or its body.
//
//   node tests/tools/gatefight.mjs [--hands average,good] [--dodge] [--stages 1,2] [--sector 12] [--seeds 6] [--from 1] [--ship wayfarer] [--wing 0] [--seconds 400] [--held] [--only wall] [--brief]
//
// It is fought in a sector as large as a fleet battle's, as its own is to be. A fight begins in the first of `--stages` and ends with the last, or after `--seconds`; you are refilled and flown on when you would have died (`fell`, with when). `--dodge`: the
// hands take the way out of what they see coming, on the screen or by its mark at the edge (tests/gateways.js `heeder`), where the bare ones never do. `--held`: its hull never goes past its stage, for a long look at one.
// `--only`: it makes that attack and no other, for many of one in a short while (with `--held`). A stage's seconds are without its change. `hull`: the share of yours gone by its end, shield apart, as if none were made good;
// of each attack what it `took`, hull and shield, in points, and `deep`, the hull's share of that; `guns`: its small guns' bolts; `as another still burns`: how many of its signs lit then; `bump`: rocks and hulks flown into (its own hull only shoves).
import { flyBoss } from '../bossquarrykit.js';
import { heeder } from '../gateways.js';
import { BOSS_PHASES } from '../../src/sim/boss.js';
import { BATTLE_ARENA_RADIUS } from '../../src/gen/scene.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const seeds = Number(option('--seeds', 6)), from = Number(option('--from', 1)), seconds = Number(option('--seconds', 400)), wing = Number(option('--wing', 0)), stages = option('--stages', '1,2').split(',').map(Number), held = args.includes('--held'), only = option('--only', null);
const marks = BOSS_PHASES.greatgate, last = Math.max(...stages), mean = (list) => list.reduce((n, x) => n + x, 0) / (list.length || 1);
for (const hands of option('--hands', 'average,good').split(',')) {
  const by = {}, at = Object.fromEntries(stages.map((s) => [s, { times: [], took: 0, n: 0, over: 0, set: 0, sets: 0, two: 0 }])), fell = [], gone = [];
  const row = (stage, what) => ((by[stage] ??= {})[what] ??= { n: 0, landed: 0, took: 0, deep: 0 });
  for (let seed = from; seed < from + seeds; seed++) {
    let set = false, end = false, lostHull = 0, time = 0, was = null;
    const hurt = new Set(), t = {};
    const fly = args.includes('--dodge') ? heeder(hands) : hands;
    flyBoss({ boss: 'greatgate', arena: BATTLE_ARENA_RADIUS, number: Number(option('--sector', 12)), hull: option('--ship', 'wayfarer'), wing, mates: wing, tier: 'regular', hands: fly, seed, roster: seed, seconds, level: hands === 'good' ? 5 : 3, watch(sim, events, lost, deep) {
      const boss = sim.boss, me = sim.player;
      if (!boss?.alive || end) return;
      if (!set) { set = true; if (stages[0] > 1) sim.wearGate(stages[0], true); }
      const { ai } = boss, stage = ai.at, s = at[stage];
      if (held) { const least = (marks[stage]?.at ?? 0) * boss.dmg.hullMax + 60; if (boss.dmg.hull < least) boss.dmg.hull = least; }
      if (only) ai.next = only;
      time += 1 / 60;
      const before = lostHull;
      lostHull += deep / me.dmg.hullMax;
      if (before < 1 && lostHull >= 1) fell.push(`${time.toFixed(0)} (stage ${stage})`);
      if (ai.change !== null && was === null && s) s.over++;
      was = ai.change;
      if (stage > last || (ai.change !== null && stage === last)) { end = true; boss.dmg.hull = 0; boss.alive = false; return; }
      if (!s) return;
      if (ai.change === null) t[stage] = (t[stage] ?? 0) + 1 / 60;
      if (ai.act?.mode === 'set') s.set += 1 / 60;
      for (const e of events) if (e.type === 'greatgate' && e.what === 'sign' && !e.mate) { row(stage, e.of === 'barrel' ? e.kind : e.of).n++; s.sets++; if (ai.fire.some((f) => f.of !== e.of)) s.two++; }
      const burnt = ai.fire.find((f) => f.of && f.struck.get(me.id) === f.t), what = burnt ? (burnt.of === 'barrel' ? burnt.kind : burnt.of) : events.some((e) => e.type === 'greatgate' && e.of === 'stray' && !e.mate) ? 'stray' : events.some((e) => e.type === 'hit' && e.targetId === me.id) ? 'guns' : 'bump';
      if (lost <= 0) return;
      s.took += lost;
      const r = row(stage, what);
      r.took += lost;
      r.deep += deep;
      if (burnt && !hurt.has(burnt)) { hurt.add(burnt); r.landed++; }
    } });
    for (const stage in t) { at[stage].times.push(t[stage]); at[stage].n++; }
    gone.push(lostHull);
  }
  const each = gone.map((g) => Math.round(100 * g)).sort((a, b) => a - b);
  console.log(`${hands}${args.includes('--dodge') ? ' dodging' : ''}, ${option('--ship', 'wayfarer')}, wing ${wing}: you would die in ${fell.length} of ${seeds}${fell.length ? ` (after ${fell.join(', ')} s)` : ''}; hull gone ${(100 * mean(gone)).toFixed(0)}% on average, the middle one ${each[seeds >> 1]}, from ${each[0]} to ${each.at(-1)}`);
  for (const stage of stages) {
    const s = at[stage];
    if (!s.n) continue;
    const time = mean(s.times) * s.n;
    console.log(`  stage ${stage}: ${(time / s.n).toFixed(0)} s, gone through in ${s.over} of ${s.n}; takes ${((60 * s.took) / time).toFixed(0)} a minute, ${(60 * s.sets / time).toFixed(1)} attacks a minute, ${(s.set / (s.sets || 1)).toFixed(1)} s to get into place for one, ${(100 * s.two / (s.sets || 1)).toFixed(0)}% as another still burns`);
    if (!args.includes('--brief')) for (const [what, r] of Object.entries(by[stage] ?? {}).sort((a, b) => b[1].took - a[1].took)) console.log(`    ${what.padEnd(9)} ${r.n ? `${(r.n / s.n).toFixed(1)} a fight, ${((100 * r.landed) / r.n).toFixed(0)}% of ${r.n} land, ` : ''}${(r.took / s.n).toFixed(0)} taken a fight, ${(r.deep / s.n).toFixed(0)} deep`);
  }
}
