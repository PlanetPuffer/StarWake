// Whether a grazer ever flies into a hill, and how low it keeps: pairs flown over many planets' ground (tests/grazerkit.js), with
// who they go for circling, high and low, and then close on their tails, by biome. For any change to src/sim/grazer.js, a planet's
// ground, or the pull-up (ai.js). Exits 1 if one touched the ground.
//
//   node tests/tools/grazerflight.mjs [--biomes rocky,ice,desert,lava,ocean,alien] [--planets 35] [--from 1] [--seconds 60]
import { GRAZED, flyPair } from '../grazerkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const planets = Number(opt('planets', 35)), from = Number(opt('from', 1)), seconds = Number(opt('seconds', 60));
let hit = 0;
for (const biome of opt('biomes', GRAZED.join()).split(',')) for (const how of ['round', 'after']) {
  const all = Array.from({ length: planets }, (_, i) => flyPair({ biome, seed: from + i, seconds, how })), sum = (of) => all.reduce((n, r) => n + of(r), 0);
  const least = all.reduce((a, b) => (b.min < a.min ? b : a)), gaps = Float64Array.from(all.flatMap((r) => r.gaps)).sort(), at = (s) => gaps[Math.floor(gaps.length * s)].toFixed(0);
  const minutes = sum((r) => r.time) / 60;
  hit += sum((r) => r.lost) + (least.min <= 0 ? 1 : 0);
  console.log(`${biome.padEnd(7)} ${how.padEnd(6)} ${planets} planets (${all.filter((r) => r.gaps.length === 0).length} with no ground for a pair), ${minutes.toFixed(0)} ship-minutes: flew into the ground ${sum((r) => r.lost)}, least room ${least.min.toFixed(1)} (${least.at}), half the time under ${at(0.5)}, nine tenths under ${at(0.9)}, `
    + `over 60 ${(100 * gaps.filter((g) => g > 60).length / gaps.length).toFixed(1)}%; hurt by rock or spout ${(sum((r) => r.scrapes) / minutes).toFixed(2)} steps a minute; pops ${(sum((r) => r.pops) / minutes).toFixed(1)} a minute, shots ${(sum((r) => r.shots) / (sum((r) => r.pops) || 1)).toFixed(1)} a pop; somebody on its tail ${(100 * sum((r) => r.chased) / 60 / minutes).toFixed(0)}% of the time`);
}
process.exitCode = hit ? 1 : 0;
