// How often a run meets rogue space's card (src/sim/roguecard.js), by sector and by who flies, and whether anything else on
// the routes moved: the rogue sector design, §1.
//
//   node tests/tools/rogueruns.mjs [--runs 1500] [--sectors 12] [--sides compact,hegemony,bloom,none] [--base <another checkout>]
//
// Runs of each side, a card taken at random at every warp, nothing flown. A run "meets" the card when a route deals it, taken or
// passed. `--base`: every deal beside that checkout's (one with the card or without): it says how many deals differ in anything but the card
// itself, and shows the first.
import { isDeepStrictEqual } from 'node:util';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const bare = ({ rogueOffered, ...rest }) => rest; // (what a card carries of the offer itself)
const opts = { runs: '1500', sectors: '12', sides: 'compact,hegemony,bloom,none', base: '' }, args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const name = args[i].slice(2);
  if (!Object.hasOwn(opts, name) || args[i + 1] === undefined) throw new Error(`not understood: ${args[i]}`);
  opts[name] = args[i + 1];
}
const load = (root) => import(pathToFileURL(join(root, 'src/sim/run.js')).href);
const here = await load(resolve(import.meta.dirname, '../..')), base = opts.base ? await load(resolve(opts.base)) : null;
const RUNS = Number(opts.runs), SECTORS = Number(opts.sectors), rogue = (c) => c.territory.kind === 'rogue';
const met = {}, first = Array(SECTORS + 1).fill(0);
let dealt = 0, could = 0, moved = 0, runs = 0;
for (const name of opts.sides.split(',')) for (let seed = 1; seed <= RUNS; seed++) {
  const side = name === 'none' ? null : name;
  let run = here.createRun(seed, [], 'wayfarer', side, {}, 0), at = 0;
  runs++;
  if (base && !isDeepStrictEqual(base.createRun(seed, [], 'wayfarer', side, {}, 0).sectorSeed, run.sectorSeed)) moved++;
  while (run.sector < SECTORS) {
    const k = run.sector + 1, cards = here.routeCards(run), card = cards.find(rogue), i = (seed * 7919 + k * 104729) % 97 % cards.length, pick = cards[i];
    dealt++;
    if (k >= 5 && !at) could++;
    if (card) { at = k; first[k]++; (met[name] ??= Array(SECTORS + 1).fill(0))[k]++; }
    if (base) {
      const was = base.routeCards(run), same = cards.length === was.length && cards.every((c, j) => {
        if (rogue(c)) return true;
        return isDeepStrictEqual(bare(c), bare(was[j]));
      });
      if (!same && moved++ === 0) console.log(`moved: ${name} run ${seed} sector ${k}`, JSON.stringify(cards), JSON.stringify(was));
    }
    run = { ...run, ...pick, rogue: rogue(pick), front: pick.front ?? null, sector: k, route: [...run.route, i], bossless: here.isOrdinary(pick) ? (pick.boss ? 0 : run.bossless + 1) : run.bossless,
      lastPlanet: run.planet ? run.sector : run.lastPlanet, lastBattle: pick.battleOffered ? k : run.lastBattle, capitalRaids: run.capitalRaids + (pick.capital && pick.capital !== 'hiveark' ? 1 : 0) };
  }
}
const share = (list, k, of) => `${Math.round((100 * list.slice(0, k + 1).reduce((a, b) => a + b, 0)) / of)}%`;
console.log(`${runs} runs of ${SECTORS} sectors, ${dealt} routes`);
for (const [who, list, of] of [...Object.entries(met).map(([n, l]) => [n, l, RUNS]), ['all', first, runs]]) console.log(`${who.padEnd(9)} offered by sector ${[5, 6, 8, 10, 12].filter((k) => k <= SECTORS).map((k) => `${k}: ${share(list, k, of)}`).join('  ')}`);
console.log(`of the ${could} routes from sector 5 in a run not yet offered one, ${Math.round((100 * first.reduce((a, b) => a + b, 0)) / could)}% held it`);
if (base) console.log(`${moved} deals differ from the base's in anything but the card itself`);
