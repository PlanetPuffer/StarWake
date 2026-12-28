// What a minute against a Devilfish held in each stage costs the scripted pilots of its harness (tests/raypilots.js), over as many
// seeds as you like: the harness flies six, and six jump about. For a change to how often or where it does its attacks.
//
//   node tests/tools/devilfishminute.mjs [--pilots strafer,ace] [--seeds 18] [--from 1] [--stages 1,2,3] [--sector 3] [--with horns.damage=70] (as devilfishfight.mjs has it)
//
// A row a pilot and stage: the hull lost and all taken a minute, how the boss spends the minute (resting, getting into place,
// showing, doing), then of each attack: begun a minute / those that hurt / what they took a minute.
import { averaged } from '../fightkit.js';
import { withFigures } from '../raykit.js';
import * as PILOTS from '../raypilots.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
withFigures(args);
const sector = args.includes('--sector') ? Number(option('--sector')) : undefined, from = Number(option('--from', 1)), seeds = Array.from({ length: Number(option('--seeds', 18)) }, (_, i) => from + i);
for (const who of option('--pilots', 'strafer,ace').split(',')) for (const stage of option('--stages', '1,2,3').split(',').map(Number)) {
  const by = {}, secs = { rest: 0, set: 0, tell: 0, do: 0 };
  let now = null, was = null, last = null, fired = null, steps = 0;
  const row = (what) => (by[what] ??= { begun: 0, hurt: 0, took: 0, by: null });
  const fly = (sim, boss, mind) => {
    if (sim !== now) [now, was, last, fired] = [sim, null, null, null];
    const { act, caught } = boss.ai, { dmg } = sim.player, whole = dmg.hull + dmg.shield;
    steps++;
    secs[act ? act.mode : 'rest']++;
    if (act && act !== last && act.mode !== 'set') row((last = act).what).begun++;
    if (act?.mode === 'do' && act.what !== 'noose') fired = act.what;
    if (was !== null && whole < was - 0.5) {
      const r = row(caught ? 'horns' : fired ?? 'bump');
      r.took += was - whole;
      if (r.by !== last) [r.by, r.hurt] = [last, r.hurt + 1];
    }
    was = whole;
    return PILOTS[who](sim, boss, mind);
  };
  const { hull, taken } = averaged('devilfish', stage, { loadout: {}, fly }, undefined, sector, seeds), minutes = steps / 3600, a = (n) => (n / minutes).toFixed(1);
  console.log(`${who}, stage ${stage}: hull ${hull.toFixed(0)}, taken ${taken.toFixed(0)} a minute | ${Object.entries(secs).map(([k, n]) => `${k} ${(n / 60 / minutes).toFixed(0)}`).join(', ')} s`);
  console.log(`  ${Object.entries(by).sort((x, y) => y[1].took - x[1].took).map(([what, r]) => `${what} ${a(r.begun)}/${a(r.hurt)}/${(r.took / minutes).toFixed(0)}`).join('  ')}`);
}
