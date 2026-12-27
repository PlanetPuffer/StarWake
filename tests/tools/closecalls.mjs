// How often close calls happen in ordinary sectors flown by scripted hands (tests/handskit.js), and what they change:
// each sector flown with the boost they give and without it, paired seed by seed.
//   node tests/tools/closecalls.mjs [--hands average,good] [--sectors 4,8,12] [--seeds 8] [--wing 0,3]
// `plain` hands boost as a pilot closing on a foe does; `eager` ones boost whenever the gauge lets them, the most a
// close call can be had without flying for it.
import { DT } from '../simkit.js';
import { HANDS, matesAt, shooter, squadronSim } from '../handskit.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { CLOSE } from '../../src/sim/closecall.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const SEEDS = +opt('seeds', 8), LIMIT = 420, BACK = CLOSE.back;

function stage({ seed, number, hands, wing }) {
  const { level } = HANDS[hands], side = 'compact', item = (id) => ({ id, level });
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], wing ? matesAt(side, 'regular', wing, seed) : []), sector: number, boss: null, planet: false, twist: null, capital: null, battle: null,
    territory: fillTerritory('rival1', side, 'hegemony'), mix: wing ? { kind: 'squadron', role: 'attack', wing } : { kind: 'solo' },
  };
  return createSim({
    ...sectorOptions(run), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
}

function fly(o, style, back) {
  CLOSE.back = back;
  const sim = stage(o), p = sim.player, hand = shooter(HANDS[o.hands], o.seed, { hunts: true });
  const out = { s: 0, boost: 0, rock: 0, hull: 0, ship: 0, missile: 0, taken: 0, cleared: false };
  for (let i = 0; i < LIMIT / DT && !sim.cleared && p.alive; i++) {
    const c = hand(sim);
    if (style === 'eager') c.boost = p.flight.boosting || p.flight.boost >= 60; // let go when dry, pressed again at 60
    const h = p.dmg.hull, s = p.dmg.shield;
    sim.step(DT, c);
    out.taken += Math.max(0, h - p.dmg.hull) + Math.max(0, s - p.dmg.shield);
    if (p.alive) p.dmg.hull = p.dmg.hullMax;
    out.s += DT;
    if (p.flight.boosting) out.boost += DT;
    for (const ev of sim.drainEvents()) if (ev.type === 'closeCall') out[ev.kind]++;
  }
  out.cleared = sim.cleared;
  return out;
}

const sum = (all, key) => all.reduce((t, o) => t + o[key], 0);
console.log('calls a sector and a minute, by kind; boost share = time spent boosting without the reward -> with it');
for (const style of ['plain', 'eager']) for (const hands of list('hands', 'average,good')) for (const wing of list('wing', '0,3').map(Number)) for (const number of list('sectors', '4,8,12').map(Number)) {
  const [a, b] = [0, BACK].map((back) => Array.from({ length: SEEDS }, (_, i) => fly({ seed: i + 1, number, hands, wing }, style, back)));
  const calls = sum(b, 'rock') + sum(b, 'hull') + sum(b, 'ship') + sum(b, 'missile');
  const share = (t) => ((100 * sum(t, 'boost')) / sum(t, 's')).toFixed(0);
  console.log(`${style.padEnd(6)}${hands.padEnd(8)}wing ${wing} s${String(number).padEnd(3)} a sector ${(calls / SEEDS).toFixed(1)}, a minute ${((60 * calls) / sum(b, 's')).toFixed(1)}`
    + ` (rock ${sum(b, 'rock')}, hull ${sum(b, 'hull')}, ship ${sum(b, 'ship')}, missile ${sum(b, 'missile')}), boost ${share(a)}% -> ${share(b)}%`
    + `, clear ${(sum(a, 's') / SEEDS).toFixed(0)} -> ${(sum(b, 's') / SEEDS).toFixed(0)} s, taken ${(sum(a, 'taken') / SEEDS).toFixed(0)} -> ${(sum(b, 'taken') / SEEDS).toFixed(0)}`);
}
