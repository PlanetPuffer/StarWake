// How the fight above a planet goes with a navy's satellite over it (src/sim/rivalsat.js; the satellite's design §7 and §8), by what the pilot does about it, on the same sectors:
//   none: as if it were not there (the sector before it); alone: they never shoot at it; dish: at its dish till that is down, then at raiders; all: at it till it is broken, then raiders.
//
//   node tests/tools/satfight.mjs [--sectors 4,8,12] [--hands weak,average,good] [--ways none,alone,dish,all] [--stock] [--waves 2] [--seeds 24] [--from 1] [--ship wayfarer] [--late 0]
//
// Half the fights are over the Hegemony's planets, half over the Compact's. A line each: won (the way down opens), died, neither in `CAP` seconds; the middle win's hull left and the middle
// seconds; what all of them lost, in whole shields and hulls; how often the dish was broken before it called, and the whole thing broken (and the middle second it was). `--stock`: everything they carry at level 1. `--late`: they do nothing for so many
// seconds after arriving (these hands see and know it all at once, as nobody does).
// A set takes some seconds a fight; long ones: `npm run remote -- satfight`.
import { Vector3 } from 'three';
import { DT, controls } from '../simkit.js';
import { forwardOf } from '../../src/sim/flight.js';
import { HANDS, shooter, squadronSim } from '../handskit.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; }, list = (name, value) => String(opt(name, value)).split(',');
const SEEDS = +opt('seeds', 24), FROM = +opt('from', 1), STOCK = args.includes('--stock'), CAP = 600, LATE = +opt('late', 0);
const PILOTS = { weak: { level: 1, wander: 2.6, lag: 0.18, cone: 18, reach: 500 }, ...HANDS };
function fly(way, side, sector, hands, seed) {
  const level = STOCK ? 1 : PILOTS[hands].level, you = side === 'hegemony' ? 'compact' : 'hegemony', ship = opt('ship', 'wayfarer'), item = (id) => ({ id, level });
  const run = {
    ...createRun(seed, [], ship, you, {}, 0, [], []), sector, sectorSeed: seed * 7919, planet: true, leg: 'space', spaceWaves: +opt('waves', 2), boss: null, twist: null, capital: null, battle: null,
    territory: { kind: 'rival', sides: [side] }, mix: { kind: 'solo' },
  };
  const options = sectorOptions(run);
  if (way === 'none') delete options.sector.satellite;
  const sim = createSim({
    ...options, ship: squadronSim({ side: you, number: sector, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
  const theirs = (e) => e.mount?.host === sim.rivalSat && sim.rivalSat !== null, up = () => sim.rivalSat?.alive, dish = () => sim.rivalSat?.parts.find((q) => q.role === 'satdish').alive;
  const takes = (e) => (way === 'dish' && dish() ? e.role === 'satdish' : way === 'all' && up() ? (dish() ? e.role === 'satdish' : e.role === 'satheart') : !theirs(e));
  let worn = Infinity, since = 0, away = 0; // one who has done it no harm for 8 s, turning close round it, flies off 3 s and comes back
  const hand = shooter(PILOTS[hands], seed, { hunts: true, takes }), pilot = (at) => {
    const c = hand(at), left = theirs(hand.foe() ?? {}) ? sim.rivalSat.parts.reduce((n, q) => n + Math.max(0, q.dmg.hull), 0) : Infinity;
    if (left < worn || left === Infinity) since = sim.time;
    worn = left;
    if (sim.time - since > 8) [away, since] = [sim.time + 3, sim.time + 3];
    return sim.time < away ? controls(sim, { aimDir: forwardOf(sim.player.flight.quaternion, new Vector3()), throttle: 1, boost: true }) : sim.time < LATE ? controls(sim, { throttle: 0.5 }) : c;
  };
  const p = sim.player, full = p.dmg.hullMax + p.dmg.shieldMax, r = { won: false, died: false, lost: 0, inTime: false, broke: false };
  for (let i = 0; i < CAP / DT && sim.phase !== 'descend' && p.alive; i++) {
    const had = p.dmg.hull + p.dmg.shield;
    sim.step(DT, pilot(sim));
    r.lost += Math.max(0, had - Math.max(0, p.dmg.hull) - p.dmg.shield) / full;
    for (const e of sim.drainEvents()) { if (e.type === 'satSilenced') r.inTime = e.inTime; if (e.type === 'cruiserDown') { r.broke = true; r.fell = sim.time; } }
  }
  return { ...r, won: sim.phase === 'descend' && p.alive, died: !p.alive, hull: p.dmg.hull / p.dmg.hullMax, time: sim.time };
}

const middle = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; }, pc = (x) => `${Math.round(100 * x)}%`.padStart(6);
console.log(`${STOCK ? 'stock gear' : 'usual gear'}, ${SEEDS} fights a line\nsector hands    way      won   died   open   hull  seconds   lost  in time  broken    at s`);
for (const sector of list('sectors', '4,8,12').map(Number)) for (const hands of list('hands', 'weak,average,good')) for (const way of list('ways', 'none,alone,dish,all')) {
  const runs = Array.from({ length: SEEDS }, (_, i) => fly(way, (FROM + i) % 2 ? 'hegemony' : 'compact', sector, hands, FROM + i)), won = runs.filter((r) => r.won), share = (f) => pc(runs.filter(f).length / runs.length);
  console.log(`${String(sector).padStart(6)} ${hands.padEnd(8)} ${way.padEnd(6)}${share((r) => r.won)} ${share((r) => r.died)} ${share((r) => !r.won && !r.died)} ${pc(middle(won.map((r) => r.hull)))} ${middle(won.map((r) => r.time)).toFixed(0).padStart(8)} ${(runs.reduce((n, r) => n + r.lost, 0) / runs.length).toFixed(2).padStart(6)} ${share((r) => r.inTime)}  ${share((r) => r.broke)} ${(middle(runs.filter((r) => r.broke).map((r) => r.fell)) || 0).toFixed(0).padStart(6)}`);
}
