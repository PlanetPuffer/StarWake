// How often a run meets a battle on a planet's ground (src/sim/fronts.js) and a great walker, by sector and by what the
// pilot does there, and what its sectors are worth: the ground war design, §9.
//
//   node tests/tools/groundruns.mjs [--runs 1500] [--sectors 10] [--sides compact,hegemony] [--root <another checkout>]
//
// Runs of each navy of `--sectors` sectors, a card drawn at random at every warp, nothing flown: `--root` deals them by another
// checkout's cards (the base's, for before and after). A sector is worth its clear, its boss, its walker, and of a planet's ground
// the targets and their bonus (`TARGETS`, measured: surfaces built), or a battle: what an average pilot was paid for one
// (`BATTLES`, by `warfight.mjs`). Kills in space, chips and twists are left out: nothing here moves them.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const opts = { runs: '1500', sectors: '10', sides: 'compact,hegemony', root: resolve(import.meta.dirname, '../..') }, args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const name = args[i].slice(2);
  if (!Object.hasOwn(opts, name) || args[i + 1] === undefined) throw new Error(`not understood: ${args[i]}`);
  opts[name] = args[i + 1];
}
const from = (file) => import(pathToFileURL(join(resolve(opts.root), file)).href);
const { SECTOR_CREDITS, createRun, routeCards } = await from('src/sim/run.js'), { bossPay } = await from('src/sim/bosspay.js'), { walkerPay } = await from('src/sim/walkerfight.js');
const { createSim } = await from('src/sim/world.js'), { hasWalker } = await from('src/gen/walkerpath.js');
const RUNS = Number(opts.runs), SECTORS = Number(opts.sectors), sides = opts.sides.split(','), CLEAR = 50, BATTLE_GROUND = (await from('src/sim/fronts.js')).FRONT_GROUNDS;

/** What an average pilot was paid for a battle over 24 attacks (`warfight --roles attack --hands average`), won or not, the fliers in it counted, the sector's clear and the walker (they leave it alone) not: by sector, the nearest below. */
const BATTLES = { 3: 526, 5: 684, 8: 1113, 12: 1473 };
/** The share of the walkers there are that a pilot is reckoned to fight and fell. */
const WALKED = 0.5;
const nearest = (table, k) => table[Object.keys(table).map(Number).filter((s) => s <= k).at(-1)];

/** The mean worth of a planet's targets and their bonus on the ground of `biome` in sector `k`, over a few surfaces. */
const targets = new Map();
function targetsPay(biome, k) {
  const key = `${biome} ${k}`;
  if (!targets.has(key)) {
    let sum = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const sim = createSim({ seed: 77 * seed + k, surface: { biome }, sector: { number: k, curve: k, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0, territory: { kind: 'rival', sides: ['hegemony'] } } });
      sum += sim.objective ? (sim.objective.total * 300 + 400 * k) / 10 : 0;
    }
    targets.set(key, sum / 4);
  }
  return targets.get(key);
}

const count = { sectors: {}, roles: {}, planets: 0, ground: 0, fronts: 0, alone: 0, led: 0, some: 0, bosses: 0, worth: 0, by: {} };
for (const side of sides) for (let seed = 1; seed <= RUNS; seed++) {
  let run = createRun(seed, [], 'wayfarer', side, {}, 0), met = 0;
  while (run.sector < SECTORS) {
    const k = run.sector + 1, cards = routeCards(run), card = cards[(seed * 7919 + k * 104729) % 97 % cards.length], { planet, front = null, boss, mix, territory, battle, capital, biome } = card, row = (count.sectors[k] ??= { planets: 0, fronts: 0, attack: 0, push: 0, defend: 0 });
    const ordinary = !battle && !capital && !mix.duel && ['solo', 'squadron'].includes(mix.kind) && !front, has = ordinary && boss;
    count.worth += SECTOR_CREDITS + CLEAR * k + (has ? bossPay(boss, k) : 0);
    if (has) count.bosses++;
    if (planet) {
      row.planets++; count.planets++;
      const where = (count.by[territory.kind === 'rival' && territory.sides[0] === 'bloom' ? 'bloom' : territory.kind] ??= [0, 0, 0]);
      where[0]++;
      if (BATTLE_GROUND.includes(biome)) { count.ground++; where[1]++; }
      if (front) {
        met++; row.fronts++; row[front.role]++; count.fronts++; where[2]++;
        count.worth += nearest(BATTLES, k);
        if (k >= 5) { count.led++; count.worth += WALKED * walkerPay(k); }
      } else {
        count.worth += targetsPay(biome, k);
        if (hasWalker(card.sectorSeed, k, biome)) { count.alone++; count.worth += WALKED * walkerPay(k); }
      }
    }
    const bossless = ordinary ? (boss ? 0 : (run.bossless ?? 0) + 1) : capital || battle ? 0 : run.bossless;
    run = { ...run, planet, front, boss, mix, territory, battle, capital, bossless, sectorSeed: card.sectorSeed, lastPlanet: run.planet ? run.sector : run.lastPlanet, lastBattle: card.battleOffered ? k : run.lastBattle, lastDuel: mix.duel ? k : run.lastDuel, route: [...run.route, card.index], sector: k };
  }
  if (met) count.some++;
}
const all = RUNS * sides.length, of = (n, m) => `${((100 * n) / Math.max(1, m)).toFixed(1)}%`, each = (n) => (n / all).toFixed(3);
console.log(`${all} runs of ${SECTORS} sectors, ${sides.join(' and ')}: a run has ${each(count.planets)} planets, ${each(count.ground)} with ground for a battle, ${each(count.fronts)} battles (${of(count.fronts, count.planets)} of its planets; one run in ${(all / Math.max(1, count.some)).toFixed(1)} has one)`);
console.log(`walkers a run: ${each(count.alone)} on their own, at most (some of that ground has no way for one), ${each(count.led)} at the head of an army; bosses a run ${each(count.bosses)}; worth ${Math.round(count.worth / all)} credits a run, a pilot who fights ${WALKED * 100}% of the walkers`);
for (const [where, [planets, ground, fronts]] of Object.entries(count.by)) console.log(`  ${where.padEnd(7)} ${of(planets, count.planets)} of the planets, ${of(ground, planets)} with the ground, ${of(fronts, planets)} with a battle`);
for (const [k, r] of Object.entries(count.sectors)) if (r.planets) console.log(`  sector ${k.padStart(2)}: ${of(r.planets, all)} of the runs on a planet, ${of(r.fronts, all)} in a battle: attack ${of(r.attack, all)}, both attack ${of(r.push, all)}, defend ${of(r.defend, all)}`);
