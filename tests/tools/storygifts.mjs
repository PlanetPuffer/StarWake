// What the story's gifts are worth to a pilot: runs flown sector after sector till the ship is lost, the same seeds with
// and without them. The gifts are the lit gate (src/sim/litgate.js), which mends 5% of the hull as you go through, and the
// wreck drones (src/sim/wreckcrews.js), who mend it near a wreck. The sectors are the run's own cards, flown as plain solo
// ones with no boss; the hull is carried from one to the next as the game does. The pilot is tests/handskit.js's hand,
// who flies his fight and takes what the drones give as he passes. `drones-stay`: with the fight won and still hurt, he
// flies to every wreck in turn before he leaves; `drones-seek`: he picks a wreck field whenever one is dealt, too: the most
// the drones can be worth. Prints, for each, the sectors won a run and that for every 100 won with none; and in how
// many of the sectors flown there were wrecks. For a change to either number.
//   node tests/tools/storygifts.mjs [--gifts none,gate,drones,both,drones-stay,drones-seek] [--hands average] [--from 4]
//     [--most 12] [--seeds 1-24] [--side compact]
import { Vector3 } from 'three';
import { DT, controls } from '../simkit.js';
import { HANDS, shooter, squadronSim } from '../handskit.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { advanceRun, atWarp, createRun, routeCards, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { MOST } from '../../src/sim/wreckcrews.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const FROM = +opt('from', 4), LAST = +opt('most', 12), SIDE = opt('side', 'compact'), hands = opt('hands', 'average');
const [first, last] = opt('seeds', '1-24').split('-').map(Number);
const CAP = 900; // sim seconds a sector's fight is given: past it he has got away with his life, and flies on
const PLAIN = { planet: false, boss: null, twist: null, capital: null, battle: null, mix: SOLO, spaceWaves: null, leg: undefined };

const GIFTS = {
  none: {}, gate: { done: 1 }, drones: { done: 2, relic: 'wreckdrones', dark: true }, both: { done: 2, relic: 'wreckdrones' },
  'drones-stay': { done: 2, relic: 'wreckdrones', dark: true, stays: true }, 'drones-seek': { done: 2, relic: 'wreckdrones', dark: true, stays: true, seeks: true },
  'both-seek': { done: 2, relic: 'wreckdrones', stays: true, seeks: true }, 'none-seek': { seeks: true },
};

/** Flown toward `to`, slowing by it with `stop`. */
const toward = (sim, to, stop) => {
  const f = sim.player.flight, far = to.distanceTo(f.position);
  return controls(sim, { aimDir: to.clone().sub(f.position).normalize(), throttle: stop && far < 90 ? 0 : 1 });
};

/** One run of `seed`: how many sectors he won, and in how many flown there were wrecks. */
function flown(seed, { done = 0, relic, dark = false, stays = false, seeks = false }) {
  const { level } = HANDS[hands], item = (id) => ({ id, level });
  const { ship } = squadronSim({ side: SIDE, number: FROM, wing: 0, level, seed });
  const voyage = done ? { heard: 4 * done, done, rank: 0, opened: 0, openedIn: 0, waiting: [], ...(relic && { relic }) } : null;
  let run = { ...createRun(seed, [], 'wayfarer', SIDE), sector: FROM, route: Array(FROM - 1).fill(0), ...PLAIN, voyage };
  const out = { won: 0, flown: 0, wrecks: 0, mended: 0 };
  while (run.sector <= LAST) {
    const options = sectorOptions(run);
    if (dark) delete options.sector.lit;
    const sim = createSim({ ...options, ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
    const pilot = shooter(HANDS[hands], seed * 100 + run.sector, { hunts: true }), p = sim.player;
    out.flown++;
    if (sim.derelictHulks.length > 0) out.wrecks++;
    let left = CAP, wait = 240, at = null; // of the fight, and of all he does after it; the wreck he is at
    const spent = new Set();
    while (p.alive && sim.phase !== 'warped' && left > 0 && wait > 0) {
      let fly;
      if (!sim.gate) { fly = pilot(sim); left -= DT; } else {
        wait -= DT;
        const hurt = stays && p.dmg.hull < p.dmg.hullMax - 1 && sim.wreckCrews;
        if (hurt && (at === null || sim.wreckCrews.given[at] >= MOST - 1e-6)) {
          if (at !== null) spent.add(at);
          const open = sim.derelictHulks.map((w, i) => [i, w.spheres[0].pos.distanceTo(p.flight.position)]).filter(([i]) => !spent.has(i) && sim.wreckCrews.given[i] < MOST - 1e-6).sort((a, b) => a[1] - b[1]);
          at = open.length ? open[0][0] : null;
        }
        const ball = hurt && at !== null ? sim.derelictHulks[at].spheres[0] : null;
        fly = ball ? toward(sim, ball.pos.clone().add(new Vector3().subVectors(p.flight.position, ball.pos).setLength(ball.radius + 60)), true) : toward(sim, sim.gate.pos, false);
      }
      const was = p.dmg.hull;
      sim.step(DT, fly);
      out.mended += Math.max(0, p.dmg.hull - was) / p.dmg.hullMax;
      sim.drainEvents();
    }
    if (!p.alive) break;
    out.won++;
    if (sim.phase !== 'warped' && sim.gate) { sim.player.flight.position.copy(sim.gate.pos).addScaledVector(sim.gate.normal, 3); sim.step(DT, controls(sim)); } // held up on the way: put through
    const warped = atWarp(run, sim), cards = routeCards(warped).filter((c) => !c.fight), card = (seeks && cards.find((c) => c.environment === 'wrecks')) || cards[0];
    run = { ...advanceRun(warped, sim, { ...card, ...PLAIN }), deadShip: false, snared: false, leg: 'space' };
  }
  return out;
}

let base = null;
for (const name of opt('gifts', 'none,gate,drones,both').split(',')) {
  const sum = { won: 0, flown: 0, wrecks: 0, mended: 0 }, each = [];
  for (let seed = first; seed <= last; seed++) {
    const r = flown(seed, GIFTS[name]);
    for (const k of Object.keys(sum)) sum[k] += r[k];
    each.push(r.won);
  }
  base ??= sum.won;
  console.log(`${name}, ${hands} from sector ${FROM}, seeds ${first}-${last}: won ${sum.won} of ${sum.flown} (${(sum.won / each.length).toFixed(2)} a run), ${(100 * sum.won / base).toFixed(0)} for every 100 of the first; wrecks in ${sum.wrecks}, ${(sum.mended / each.length).toFixed(2)} hulls mended a run; ${each.join(' ')}`);
}
