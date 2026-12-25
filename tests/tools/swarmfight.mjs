// The Swarm's fight by scripted hands: what each of its shapes lands on a pilot who heeds it and one who does not, and how
// long the whole fight lasts against the boss survey's loadouts (tests/bosstimekit.js), in open space, wingless.
//   node tests/tools/swarmfight.mjs [landed|lasts] [--sectors 5,8,12] [--seeds n]
// `landed`: hull and shield lost a time the shape is flown (from its first drone leaving to its end). `still` holds its
// course at the shape; `heeds` leaves a wall's lit patch across its way, and weaves round a ring or a Defend.
import { Vector3 } from 'three';
import * as world from '../../src/sim/world.js';
import * as boss from '../../src/sim/boss.js';
import * as ai from '../../src/sim/ai.js';
import * as run from '../../src/sim/run.js';
import * as loadout from '../../src/sim/loadout.js';
import * as progress from '../../src/sim/progress.js';
import * as guns from '../../src/sim/weapons.js';
import * as flight from '../../src/sim/flight.js';
import * as tuning from '../../src/sim/tuning.js';
import * as stages from '../../src/sim/stages.js';
import { LIGHTER, LOADOUTS, bossFights } from '../bosstimekit.js';
import { DT, arena, controls } from '../simkit.js';

const args = process.argv.slice(2);
const opt = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const what = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const SECTORS = opt('sectors', '5,8,12').split(',').map(Number), SEEDS = Number(opt('seeds', 4));
const UP = new Vector3(0, 1, 0);

/** Where `hands` point and whether they boost, this step. */
const HANDS = {
  still: (sim, s, to) => ({ aimDir: to.copy(s.at).sub(sim.player.flight.position).normalize() }),
  heeds(sim, s, to) {
    const f = sim.player.flight;
    if (s.shape === 'wall') { // across its way, hard while a gun of it is lit
      const lit = s.tell.some((v) => v > 0);
      return { aimDir: to.copy(s.right), throttle: 1, boost: lit };
    }
    to.copy(f.position).sub(s.at).cross(UP).normalize(); // round it, weaving up and down
    to.y += Math.sin(sim.time * 2.4) * 0.8;
    return { aimDir: to.normalize(), throttle: 1, boost: Math.sin(sim.time * 1.7) > 0 };
  },
};

/** A Swarm arrived, 450 ahead, in sector `sector`. */
function swarmSim(seed, sector) {
  const sim = arena({}, {}, seed);
  sim.invincible = false;
  sim.sector = sector;
  sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  while (sim.boss.arrival > 0) sim.step(DT, controls(sim));
  return sim;
}

/** Hull and shield lost to one `shape` by `hands`, flown three times over from one start. */
function lands(shape, hands, seed, sector) {
  const sim = swarmSim(seed, sector), s = sim.swarm, p = sim.player, to = new Vector3();
  let lost = 0;
  for (let k = 0; k < 3; k++) {
    s.begin(shape, shape === 'defend' ? s.commands[k] : null);
    for (let t = 0; t < 14 && s.shape === shape; t += DT) {
      Object.assign(p.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
      sim.step(DT, controls(sim, HANDS[hands](sim, s, to)));
      lost += 1e6 - p.dmg.hull;
      sim.drainEvents();
    }
  }
  return lost / 3;
}

if (what !== 'lasts') {
  console.log('landed a shape (hull and shield), mean of', SEEDS, 'seeds; a stock ship has 100 hull and 100 shield');
  for (const sector of SECTORS) {
    for (const shape of ['wall', 'guns', 'defend']) {
      const row = Object.keys(HANDS).map((hands) => {
        let sum = 0;
        for (let seed = 1; seed <= SEEDS; seed++) sum += lands(shape, hands, seed, sector);
        return `${hands} ${(sum / SEEDS).toFixed(0)}`;
      });
      console.log(`sector ${sector} ${shape.padEnd(6)} ${row.join('   ')}`);
    }
  }
}
if (what !== 'landed') {
  const fights = bossFights({ world, boss, ai, run, loadout, progress, guns, flight, tuning, stages });
  console.log('seconds it lasts (null: still up at the limit)');
  for (const sector of SECTORS) {
    for (const [name, kit] of Object.entries({ ...LOADOUTS, ...LIGHTER })) {
      const out = fights.fight('droneswarm', name, { sector, seed: 1, limit: 420, ...kit });
      console.log(`sector ${sector} ${name.padEnd(13)} ${JSON.stringify(out)}`);
    }
  }
}
