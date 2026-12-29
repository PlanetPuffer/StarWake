// How long a boss lasts (the boss presence design, §3 and §5): flown in the sim by the survey's scripted pilot
// (bosstimekit.js), the quicker of straight at the hull and guards first, at the first sector of 1, 4, 8 and 12 each
// boss can come at and at 12 (a warship's fight grows with the sector: at all of them). The tool tests/tools/bossfights.mjs prints the same table over three seeds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOADOUTS, SURVEY_FROM, killOrders, loadFights, spreadOf } from './bosstimekit.js';
import { WAYS } from '../src/sim/droneswarm.js';

/** The owner's band (2026-12-21): every boss lasts a fully upgraded ship this long at least… */
const BOSS_FLOOR = 30;
/** …and this long at most, whatever it carries. */
const BOSS_CEILING = 60;
/** A loadout must go on mattering: the poorest takes at least this many times as long as the best. */
const SPREAD = 1.2;
/** A boss whose own shape spreads the loadouts wider than the band, so its limits are its own (§3, "Where it lands"). */
const OWN = { devilfish: [28, 62], droneswarm: [30, 80], stormfort: [30, 80] }; // the last two by the owner (29 December 2026): the Swarm's "Allow increase for 80": its last stage, the fourth command drone and the warship built round it, is most of what is over the 60; the Storm Fort's "Storm fort yes to 80s": its last stage is all under its cloud, its great strike more than once
/** A fight that grows (the warship bosses design, §10, approved 2026-12-24): its band from each sector on. */
const GROWS = { dreadnought: [[1, 30, 60], [4, 45, 80], [8, 60, 110]], carrier: [[1, 30, 60], [4, 45, 80], [8, 60, 110]], organ: [[1, 30, 60], [8, 60, 110]] };
const bandOf = (role, sector) => GROWS[role]?.findLast(([at]) => sector >= at).slice(1) ?? OWN[role] ?? [BOSS_FLOOR, BOSS_CEILING];
/** Of the ten full kits, this many at least must find its guards first the quicker way, in a fight that grows and has guards. */
const GUARDS_FIRST = 8;
/** The most a stock ship may take: at sector 1, and at a boss first met later; the Devilfish's own. */
const STOCK_FIRST = 90, STOCK_LATER = 150, STOCK_OWN = { devilfish: 210 };
/** Fights that turn on when a coil's pass comes round are the median of this many seeds; the rest, one. */
const SEEDS = { devilfish: 3, arsenal: 3, ghost: 3, prism: 3, droneswarm: 15 }; // (the Arsenal's design asks three tries, the Ghost draws its own times, a Prism's three fly about, and the Swarm chooses its shapes as it goes: the middle of five still moves by up to eight seconds)
/** The sectors a boss is measured at, where not its first and 12: the Swarm's design (§10) holds it at all three, and the Organ's (§5). */
const AT = { droneswarm: [5, 8, 12], organ: [6, 8, 12] };

const { fight, quickest } = await loadFights((path) => import(`../src/${path}`));
/** The middle one of its fights, by time, each flown by `fly` (fight or quickest). */
const fought = (role, name, sector, fly = quickest, options = {}) => {
  const fights = Array.from({ length: SEEDS[role] ?? 1 }, (_, k) => fly(role, name, { ...options, sector, seed: k + 1 })).sort((a, b) => a.time - b.time);
  return fights[fights.length >> 1];
};
/** The ways a boss's fight may go, each held to all of this: a Swarm's (droneswarm.js WAYS); any other's one. */
const WAYS_OF = { droneswarm: Object.keys(WAYS) };

for (const [role, from] of Object.entries(SURVEY_FROM)) for (const way of WAYS_OF[role] ?? [null]) {
  test(`the ${role}${way ? ` (its ${way})` : ''} lasts every fully upgraded loadout its band, the poorest longer than the best, and a stock ship its limit`, (t) => {
    for (const sector of AT[role] ?? (GROWS[role] ? [1, 4, 8, 12] : [from, 12])) {
      const [floor, ceiling] = bandOf(role, sector), fights = Object.keys(LOADOUTS).map((name) => [name, fought(role, name, sector, quickest, { way })]);
      const times = fights.map(([name, { time }]) => [name, time]);
      t.diagnostic(`sector ${sector}: ${times.map(([name, s]) => `${name} ${s.toFixed(1)}`).join(', ')}`);
      for (const [name, s] of times) assert.ok(s >= floor && s <= ceiling, `sector ${sector}, ${name}: ${s.toFixed(1)} s, not ${floor} to ${ceiling}`);
      const spread = spreadOf(times.map(([, s]) => s));
      assert.ok(spread >= SPREAD, `sector ${sector}: the poorest only ×${spread.toFixed(2)} the best`);
      const first = fights.filter(([, f]) => f.way === 'guards').length;
      if (GROWS[role] && fights.some(([, f]) => f.guarded)) assert.ok(first >= GUARDS_FIRST, `sector ${sector}: its guards first is the quicker way for ${first} of ${fights.length}`);
    }
    for (const sector of AT[role] ?? [from]) {
      const stock = fought(role, 'stock', sector, quickest, { way }).time, most = STOCK_OWN[role] ?? (sector === 1 ? STOCK_FIRST : STOCK_LATER);
      t.diagnostic(`stock at sector ${sector}: ${stock.toFixed(1)}`);
      assert.ok(stock <= most, `a stock ship at sector ${sector}: ${stock.toFixed(1)} s, over ${most}`);
    }
  });
}

for (const sector of [SURVEY_FROM.prism, 12]) test(`the prism lasts its band at sector ${sector} whichever of its three ships goes first, second and last`, (t) => {
  for (const order of killOrders(['lancer', 'guard', 'splinter'])) {
    const times = Object.keys(LOADOUTS).map((name) => [name, fought('prism', name, sector, fight, { order }).time]);
    t.diagnostic(`${order.join(', ')}: ${times.map(([name, s]) => `${name} ${s.toFixed(1)}`).join(', ')}`);
    for (const [name, s] of times) assert.ok(s >= BOSS_FLOOR && s <= BOSS_CEILING, `${order.join(', ')}, ${name}: ${s.toFixed(1)} s, not ${BOSS_FLOOR} to ${BOSS_CEILING}`);
    const stock = fought('prism', 'stock', sector, fight, { order }).time;
    assert.ok(stock <= STOCK_LATER, `${order.join(', ')}, a stock ship: ${stock.toFixed(1)} s, over ${STOCK_LATER}`);
  }
});
