// What calling your hurt wingmen home does to a squadron sector with your capital in it (the hangar command design,
// §8), flown by tests/handskit.js's scripted pilots, the same seeds with and without: `nothing` pressed (the wing breaks
// off by itself at the 40% hull it always has), and `habit`: every ship under 70% called at the start of each wave, the
// crews hurried. For a change to CALL_HOME, the repair times or how often the capital is there.
//
//   node tests/tools/callhome.mjs [--hands average,good] [--sectors 4,8,12] [--sides compact,hegemony] [--wing 3] [--seeds 6] [--seconds 300]
//
// Each row, over the waves and all seeds: the share of the time a wingman's place is out (flying, coming home
// included), fighting, aboard and down; mates shot down a sector; the hull and shield you lose a second (what the wing
// draws off you); and the seconds the sector takes (of those that ended).
import { PILOTS, HANDS, squadronSim } from '../handskit.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const hands = option('--hands', 'average,good').split(',');
const sectors = option('--sectors', '4,8,12').split(',').map(Number), sides = option('--sides', 'compact,hegemony').split(',');
const wing = Number(option('--wing', 3)), seconds = Number(option('--seconds', 300));
const seeds = Array.from({ length: Number(option('--seeds', 6)) }, (_, i) => i + 1);
const CAPITALS = { compact: 'meridian', hegemony: 'bastion' };

function fly({ side, number, hand, seed }, habit) {
  const sim = squadronSim({ side, number, wing, seed, level: HANDS[hand].level, capital: CAPITALS[side] });
  const pilot = PILOTS[hand](seed), p = sim.player;
  const sum = { out: 0, fighting: 0, aboard: 0, down: 0, places: 0, lost: 0, taken: 0, time: 0 };
  let wave = -1;
  for (let i = 0; i < Math.round(seconds / DT) && !sim.cleared; i++) {
    sim.step(DT, pilot(sim));
    const waving = sim.phase === 'wave';
    if (habit && waving && sim.waveIndex !== wave) {
      wave = sim.waveIndex;
      if (sim.home) sim.home.hurried = true;
      sim.callHurt();
    }
    if (waving) {
      sum.time += DT;
      sum.taken += p.dmg.hullMax - p.dmg.hull + (p.dmg.shieldMax - p.dmg.shield);
      for (const row of sim.homeStatus()?.rows ?? []) {
        sum.places++;
        if (row.state === 'aboard') sum.aboard++;
        else if (row.state === 'down') sum.down++;
        else {
          sum.out++;
          if (row.state === 'fighting') sum.fighting++;
        }
      }
    }
    p.dmg.hull = p.dmg.hullMax;
    p.dmg.shield = p.dmg.shieldMax;
    for (const ev of sim.drainEvents()) if (ev.type === 'wingDown') sum.lost++;
  }
  return { ...sum, clear: sim.cleared ? sim.time : null };
}

for (const side of sides) for (const hand of hands) for (const number of sectors) {
  for (const habit of [false, true]) {
    const flown = seeds.map((seed) => fly({ side, number, hand, seed }, habit));
    const total = (k) => flown.reduce((n, r) => n + r[k], 0), of = (k) => ((100 * total(k)) / total('places')).toFixed(1);
    const cleared = flown.filter((r) => r.clear !== null);
    const clear = cleared.length ? (cleared.reduce((n, r) => n + r.clear, 0) / cleared.length).toFixed(0) : '-';
    console.log(`${side} ${hand} s${number} ${habit ? 'habit  ' : 'nothing'}: out ${of('out')}% fighting ${of('fighting')}% aboard ${of('aboard')}% down ${of('down')}%  lost ${(total('lost') / seeds.length).toFixed(2)}  you take ${(total('taken') / total('time')).toFixed(2)}/s  ${clear} s (${cleared.length}/${seeds.length})`);
  }
}
