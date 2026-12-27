// The Crescent's wave, the last of a Bloom incursion with no boss, flown by a scripted pilot with its own hull
// (tests/handskit.js): how often it is won, how long it takes and what is lost to it; and of the ship itself, how long
// it stood, what broke it (its hull or its last winch), how many it threw a line to, how many came out awake and how
// many of its wrecks were shot on their lines. For a change to its hull, its lines or its wave. In a checkout without
// it the same wave as it was, led by an elite: run both side by side.
//   node tests/tools/crescentfight.mjs [--sides none,compact,hegemony] [--sectors 3,6,10] [--hands weak,average,good,full]
//     [--wing 0] [--seeds 24] [--whole] (every wave of the sector, not the last alone) [--alone] (the ship by itself)
//     [--hull 1] (its hull and its winches' times this)
import { DT } from '../simkit.js';
import { HANDS, matesAt, shooter, squadronSim } from '../handskit.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const SEEDS = +opt('seeds', 24), WING = +opt('wing', 0), WHOLE = args.includes('--whole'), ALONE = args.includes('--alone'), HULL = +opt('hull', 1);
const CAP = 900; // sim seconds a fight is given
const PILOTS = {
  weak: { ...HANDS.average, level: 1, wander: 2, lag: 0.16, reach: 500 }, average: HANDS.average, good: HANDS.good,
  full: { ...HANDS.good, full: true },
};

function fly(side, number, hands, seed) {
  const who = PILOTS[hands], { level } = who, mates = WING ? matesAt(side, 'regular', WING, seed) : [];
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], mates), sector: number, boss: null, planet: false, twist: null, capital: null, battle: null,
    territory: { kind: 'rival', sides: ['bloom'] }, mix: WING ? { kind: 'squadron', role: 'attack', wing: WING } : { kind: 'solo' },
  };
  const item = (id) => ({ id, level });
  const sim = createSim({
    ...sectorOptions(run), ship: squadronSim({ side: side ?? 'compact', number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout(who.full
      ? { primary: item('rail'), secondarySlots: 2, secondaries: [item('penetrator'), item('flak')], shield: item('bulwark'), moduleSlots: 2, modules: [item('repair'), item('overdrive')] }
      : { primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
  const pilot = shooter(who, seed, { hunts: true }), p = sim.player, r = { won: false, out: 0, thrown: 0, saved: 0, came: null, down: null, hullLeft: null };
  let from = null, scaled = false;
  for (let i = 0; i < CAP / DT && !sim.cleared && p.alive; i++) {
    if (!WHOLE && from === null) {
      if (sim.phase === 'wave' && sim.waveIndex === sim.waveTotal - 1) from = sim.time;
      else sim.skipWave();
    }
    sim.step(DT, pilot(sim));
    const c = sim.crescent;
    if (c && !scaled) {
      scaled = true;
      for (const d of [c.dmg, ...c.vital.map((v) => v.dmg)]) d.hull = d.hullMax *= HULL;
    }
    if (ALONE && c?.alive) for (const e of sim.enemies) if (e.alive && !e.mount && !e.woken && e.role !== 'husk') e.alive = false;
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'crescentIn') r.came = sim.time;
      if (ev.type === 'raiderOut') r.out++;
      if (ev.type === 'lineThrown') r.thrown++;
      if (ev.type === 'wakeStop' && c?.alive) r.saved++;
      if (ev.type === 'cruiserDown') Object.assign(r, { down: sim.time, by: c.vital.some((v) => v.alive) ? 'hull' : ev.by === null ? 'none' : 'parts', at: r.out });
    }
    if (c?.alive) r.hullLeft = c.dmg.hull / c.dmg.hullMax;
  }
  const d = p.dmg;
  return { ...r, won: sim.cleared && p.alive, died: !p.alive, time: sim.time - (from ?? 0), left: p.alive ? d.hull / d.hullMax : 0, pay: sim.credits ?? sim.score };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN), mid = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN);
for (const given of list('sides', 'compact')) for (const number of list('sectors', '3,6,10').map(Number)) for (const hands of list('hands', 'average')) {
  const side = given === 'none' ? null : given, runs = Array.from({ length: SEEDS }, (_, i) => fly(side, number, hands, i + 1));
  const down = runs.filter((r) => r.down !== null);
  console.log(`${given.padEnd(8)} s${String(number).padEnd(3)}${hands.padEnd(8)}wing ${WING} won ${String(Math.round((100 * runs.filter((r) => r.won).length) / SEEDS)).padStart(3)}% died ${String(Math.round((100 * runs.filter((r) => r.died).length) / SEEDS)).padStart(3)}%`
    + ` time ${mid(runs.filter((r) => r.won).map((r) => r.time)).toFixed(0).padStart(4)} s, hull left ${mean(runs.map((r) => r.left)).toFixed(2)}, pay ${mean(runs.filter((r) => r.won).map((r) => r.pay)).toFixed(0)}`
    + (down.length ? ` | it: broken ${down.length}/${SEEDS}, stood ${mid(down.map((r) => r.down - r.came)).toFixed(0)} s, by hull ${down.filter((r) => r.by === 'hull').length}, lines ${mean(down.map((r) => r.thrown)).toFixed(1)}, out before it broke ${mean(down.map((r) => r.at)).toFixed(1)}, shot on a line ${mean(down.map((r) => r.saved)).toFixed(1)}` : ''));
}
