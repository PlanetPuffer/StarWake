// What a wing lands by the gun it carries, for the difficulty model's ELITE_WING_FIRE and MATE_FIRE (tests/curvekit.js)
// when a gun joins the wingmen's kits (the new primaries design, §7). A squadron attack of three places, pilot
// invincible and still, so what the enemies lose is the wing's doing; each seed flown once with every wingman on each
// gun (the same kit otherwise), so the guns are compared on the same fights. In the first `--seconds`: the hull and
// shields of the ships shot down (what thins a wave, the figure to judge by) and all that was taken off (which counts a
// shield chipped and recharged again and again, so it flatters a gun that spreads its fire), each beside the roster
// guns' average. tests/allyelites.test.js holds the rules.
//
//   node tests/tools/wingfire.mjs [--guns a,b] [--tier elite|rookie|regular|veteran] [--sectors 4,8,12] [--seeds 12] [--seconds 90]
import { createRng } from '../../src/core/rng.js';
import { ALLY_KIT, planKit } from '../../src/sim/kits.js';
import { squadronSim } from '../handskit.js';
import { DT, controls } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const tier = option('--tier', 'elite'), sectors = option('--sectors', '4,8,12').split(',').map(Number);
const seeds = Number(option('--seeds', 12)), seconds = Number(option('--seconds', 90));
const SIDES = ['compact', 'hegemony']; // the two with a roster to fly mates from, as the figures were measured
const roster = ALLY_KIT.primary, guns = [...roster, ...option('--guns', 'needlegun,arccaster').split(',')];

function landed(side, number, seed, gun) {
  const sim = squadronSim({ side, number, wing: 3, mates: tier === 'elite' ? 0 : 3, tier: tier === 'elite' ? 'regular' : tier, level: 5, seed });
  sim.invincible = true;
  const hp = (e) => Math.max(0, e.dmg.hull) + Math.max(0, e.dmg.shield);
  const armed = new Set(), seen = new Map();
  let taken = 0, downed = 0;
  for (let t = 0; t < seconds; t += DT) {
    for (const w of sim.wing) {
      if (!w.alive || armed.has(w)) continue;
      armed.add(w);
      sim.armKit(w, { ...planKit(createRng(seed).fork(`wingfire:${armed.size}`), 'wingman'), primary: gun }); // the same kit whatever the gun
    }
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const e of sim.enemies) if (e.alive && !e.friendly && !seen.has(e)) seen.set(e, hp(e));
    for (const [e, was] of seen) {
      const now = hp(e);
      if (now < was) taken += was - now;
      seen.set(e, now);
      if (!e.alive) {
        if (e.dmg.hull <= 0) downed += e.dmg.hullMax + e.dmg.shieldMax; // one that fled or left is no kill
        seen.delete(e);
      }
    }
  }
  if (!armed.size) throw new Error(`no wing came: ${side} sector ${number} seed ${seed}`);
  return [taken, downed];
}

const totals = new Map(guns.map((g) => [g, [0, 0]]));
for (const side of SIDES) for (const number of sectors) {
  for (let seed = 1; seed <= seeds; seed++) for (const gun of guns) landed(side, number, seed, gun).forEach((v, i) => { totals.get(gun)[i] += v; });
  console.error(`${side} sector ${number} flown`);
}
const average = [0, 1].map((i) => roster.reduce((n, g) => n + totals.get(g)[i], 0) / roster.length);
const flights = SIDES.length * sectors.length * seeds;
const figure = (gun, i) => `${(totals.get(gun)[i] / flights / seconds).toFixed(2)} a second (x${(totals.get(gun)[i] / average[i]).toFixed(2)})`;
for (const gun of guns) console.log(`${tier} ${gun.padEnd(12)} shot down ${figure(gun, 1)}, taken off ${figure(gun, 0)}`);
