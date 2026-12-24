// How often a jump trap would happen (the jump trap spec): whole routes picked at random, the draw rules of the spec.
import { createRun, routeCards, isOrdinary } from '../../../src/sim/run.js';
import { createRng, hashSeed } from '../../../src/core/rng.js';
import { ARENA_RADIUS, BATTLE_ARENA_RADIUS } from '../../../src/gen/scene.js';
const N = +(process.argv[2] ?? 400), LAST = 12;
const adv = (run, c) => ({ ...run, planet: c.planet, spaceWaves: c.spaceWaves, boss: c.boss, twist: c.twist, mix: c.mix, territory: c.territory, capital: c.capital,
  capitalRaids: run.capitalRaids + (c.capital ? 1 : 0), battle: c.battle ?? null, lastBattle: c.battleOffered ? run.sector + 1 : run.lastBattle,
  lastDuel: c.mix?.duel ? run.sector + 1 : run.lastDuel, route: [...run.route, c.index], lastPlanet: run.planet ? run.sector : run.lastPlanet,
  bossless: isOrdinary(c) ? (c.boss ? 0 : run.bossless + 1) : (c.battle || c.capital ? 0 : run.bossless), sector: run.sector + 1, curveLag: run.curveLag + (run.battle ? 1 : 0), sectorSeed: c.sectorSeed });
const big = (r) => r.capital || r.battle || r.mix.duel;
const kinds = {
  strict: (c, r) => c.mix.kind === 'solo' && !c.capital && !c.battle && !c.planet && !c.boss,
  boss: (c, r) => c.mix.kind === 'solo' && !c.capital && !c.battle && !c.planet,
};
for (const side of ['compact', null, 'bloom']) for (const [name, fits] of Object.entries(kinds)) for (const bloom of [false, true]) {
  let ok = 0, all = 0, per6 = 0, per8 = 0, per10 = 0; const met = { 6: [], 8: [], 10: [], 12: [] };
  for (let s = 1; s <= N; s++) {
    let run = createRun(s * 7919, [], 'wayfarer', side, {}, 0); const rng = createRng(s); let last = 0; const traps = [];
    while (run.sector < LAST) {
      const cards = routeCards(run), c = rng.pick(cards), k = run.sector + 1;
      all += k >= 4; const held = c.territory.kind === 'rival' && c.territory.sides[0] === 'bloom';
      const fit = k >= 4 && fits(c, run) && !big(run) && (bloom || !held);
      ok += fit;
      if (fit && k - Math.max(last, 3) >= (last ? 4 : 1)) {
        const wait = k - Math.max(last, 3);
        if (createRng(hashSeed(run.seed, 'trap', k)).chance(+(process.argv[3] ?? 0.5))) { traps.push(k); last = k; }
      }
      run = adv(run, c);
    }
    for (const L of Object.keys(met)) met[L].push(traps.filter((k) => k <= +L).length);
  }
  console.log(String(side), name, bloom ? 'with bloom' : 'no bloom', `fit ${(100 * ok / all).toFixed(0)}% of jumps from 4;`, Object.entries(met).map(([L, a]) => `to ${L}: mean ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2)}, any ${(100 * a.filter(Boolean).length / a.length).toFixed(0)}%`).join('; '));
}
