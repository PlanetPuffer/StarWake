// The sim's step time, headless (see tests/benchkit.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md
// §4): each boss's sector at its boss fight, the busiest of them as the baseline; then a sector with the Meridian
// carrier in it, and one with the Bastion, against that baseline, a capital raid of each (its parts and fighters)
// against it, and what the carrier adds on top of the busiest fight; and the busiest sector at a fleet battle's arena
// size against it at the normal size; and a Meridian and a Bastion trading broadsides in a battle-size sector, and
// each of them breaking up, against the baseline and the same sector without them; and a full fleet battle, both
// fleets out, against the baseline; and a city's surface (its buildings' spheres) against it. `npm run bench`.
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { BENCH_BOSSES, BUSIEST_BOSS, benchInTurn, bossFight, capitalExchange, capitalRaid, capitalSector, citySurface, fleetBattle } from '../tests/benchkit.js';

const { ms: each, sims: fights } = benchInTurn(BENCH_BOSSES.map((boss) => () => bossFight(boss)), 10, 60);
BENCH_BOSSES.forEach((boss, i) => console.log(`${boss.padEnd(12)} ${each[i].toFixed(3)} ms/step  (${fights[i].enemies.length} ships)`));
const busiest = BENCH_BOSSES[each.indexOf(Math.max(...each))];
console.log(`busiest: ${busiest}${busiest === BUSIEST_BOSS ? '' : ` (tests/benchkit.js names ${BUSIEST_BOSS})`}`);
const pct = (a, b) => `${((a / b - 1) * 100).toFixed(1)}%`;
const { ms: [base, sector, bastion, without] } = benchInTurn([() => bossFight(BUSIEST_BOSS), () => capitalSector(), () => capitalSector({ design: 'bastion' }), () => capitalSector({ capital: false })], 20, 60);
console.log(`baseline (${BUSIEST_BOSS}'s fight) ${base.toFixed(3)} ms/step; a sector with the Meridian carrier ${sector.toFixed(3)} ms/step (${pct(sector, base)}), with the Bastion ${bastion.toFixed(3)} (${pct(bastion, base)}), ${without.toFixed(3)} without either (they add ${(sector - without).toFixed(3)} and ${(bastion - without).toFixed(3)}, ${((sector - without) / base * 100).toFixed(0)}% and ${((bastion - without) / base * 100).toFixed(0)}% of the baseline)`);
const { ms: [base3, raid, raidB] } = benchInTurn([() => bossFight(BUSIEST_BOSS), () => capitalRaid(), () => capitalRaid({ holder: 'hegemony' })], 20, 60);
console.log(`a capital raid (every part, its fighters out): the Meridian's ${raid.toFixed(3)} ms/step (${pct(raid, base3)}), the Bastion's ${raidB.toFixed(3)} (${pct(raidB, base3)}) against the baseline's ${base3.toFixed(3)}`);
const { ms: [alone, stacked, stackedB] } = benchInTurn([() => bossFight(BUSIEST_BOSS), () => bossFight(BUSIEST_BOSS, { capital: 'meridian' }), () => bossFight(BUSIEST_BOSS, { capital: 'bastion' })], 20, 60);
console.log(`a capital on top of the ${BUSIEST_BOSS}'s fight: ${alone.toFixed(3)} → the Meridian ${stacked.toFixed(3)} ms/step (${pct(stacked, alone)}), the Bastion ${stackedB.toFixed(3)} (${pct(stackedB, alone)})`);
const { ms: [normal, battle] } = benchInTurn([() => bossFight(BUSIEST_BOSS), () => bossFight(BUSIEST_BOSS, { arena: BATTLE_ARENA_RADIUS })], 20, 60);
console.log(`the ${BUSIEST_BOSS}'s sector at the battle arena's size (fleet battles): ${normal.toFixed(3)} → ${battle.toFixed(3)} ms/step (${pct(battle, normal)})`);
const { ms: [base2, exchange, breakUp, breakB, bare] } = benchInTurn([() => bossFight(BUSIEST_BOSS), () => capitalExchange(), () => capitalExchange({ breakUp: true }), () => capitalExchange({ breakUp: true, near: 'hegemony' }), () => capitalExchange({ capitals: false })], 20, 60);
console.log(`a Meridian and a Bastion trading broadsides: ${exchange.toFixed(3)} ms/step (${pct(exchange, base2)} against the baseline's ${base2.toFixed(3)}), the Meridian breaking up ${breakUp.toFixed(3)} (${pct(breakUp, base2)}), the Bastion ${breakB.toFixed(3)} (${pct(breakB, base2)}); the sector without them ${bare.toFixed(3)} (they add ${(exchange - bare).toFixed(3)}, ${(breakUp - bare).toFixed(3)} and ${(breakB - bare).toFixed(3)}: ${((exchange - bare) / base2 * 100).toFixed(0)}%, ${((breakUp - bare) / base2 * 100).toFixed(0)}% and ${((breakB - bare) / base2 * 100).toFixed(0)}% of the baseline)`);
const { ms: [base4, fleet] } = benchInTurn([() => bossFight(BUSIEST_BOSS), () => fleetBattle()], 20, 60);
console.log(`a full fleet battle, both fleets out (fleet battles PR 3): ${fleet.toFixed(3)} ms/step (${pct(fleet, base4)} against the baseline's ${base4.toFixed(3)})`);
const { ms: [base5, city] } = benchInTurn([() => bossFight(BUSIEST_BOSS), () => citySurface()], 20, 60);
console.log(`a city surface: ${city.toFixed(3)} ms/step (${pct(city, base5)} against the baseline's ${base5.toFixed(3)})`);
