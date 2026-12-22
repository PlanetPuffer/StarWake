// How long a boss lasts (the boss presence design, §3 and §5): flown in the sim by the survey's scripted pilot
// (bosstimekit.js), the quicker of straight at the hull and guards first, at the first sector of 1, 4, 8 and 12 each
// boss can come at and at 12. The tool tests/tools/bossfights.mjs prints the same table over three seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOADOUTS, SURVEY_FROM, loadFights, spreadOf } from './bosstimekit.js';

/** The owner's band (2026-12-21): every boss lasts a fully upgraded ship this long at least… */
const BOSS_FLOOR = 30;
/** …and this long at most, whatever it carries. */
const BOSS_CEILING = 60;
/** A loadout must go on mattering: the poorest takes at least this many times as long as the best. */
const SPREAD = 1.2;
/** A boss whose own shape spreads the loadouts wider than the band, so its limits are its own (§3, "Where it lands"). */
const OWN = { leviathan: [28, 62] };
/** The most a stock ship may take: at sector 1, and at a boss first met later; the leviathan's own. */
const STOCK_FIRST = 90, STOCK_LATER = 150, STOCK_OWN = { leviathan: 210 };
/** Fights that turn on when a ring's gap or a coil's pass comes round are the median of this many seeds; the rest, one. */
const SEEDS = { ringfort: 3, leviathan: 3 };

const { quickest } = await loadFights((path) => import(`../src/${path}`));
const lasts = (role, name, sector) => {
  const times = Array.from({ length: SEEDS[role] ?? 1 }, (_, k) => quickest(role, name, { sector, seed: k + 1 }).time).sort((a, b) => a - b);
  return times[times.length >> 1];
};

for (const [role, from] of Object.entries(SURVEY_FROM)) {
  test(`the ${role} lasts every fully upgraded loadout its band, the poorest longer than the best, and a stock ship its limit`, (t) => {
    const [floor, ceiling] = OWN[role] ?? [BOSS_FLOOR, BOSS_CEILING];
    for (const sector of [from, 12]) {
      const times = Object.keys(LOADOUTS).map((name) => [name, lasts(role, name, sector)]);
      t.diagnostic(`sector ${sector}: ${times.map(([name, s]) => `${name} ${s.toFixed(1)}`).join(', ')}`);
      for (const [name, s] of times) assert.ok(s >= floor && s <= ceiling, `sector ${sector}, ${name}: ${s.toFixed(1)} s, not ${floor} to ${ceiling}`);
      const spread = spreadOf(times.map(([, s]) => s));
      assert.ok(spread >= SPREAD, `sector ${sector}: the poorest only ×${spread.toFixed(2)} the best`);
    }
    const stock = lasts(role, 'stock', from), most = STOCK_OWN[role] ?? (from === 1 ? STOCK_FIRST : STOCK_LATER);
    t.diagnostic(`stock at sector ${from}: ${stock.toFixed(1)}`);
    assert.ok(stock <= most, `a stock ship at sector ${from}: ${stock.toFixed(1)} s, over ${most}`);
  });
}
