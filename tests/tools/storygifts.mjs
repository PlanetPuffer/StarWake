// What the story's gifts are worth to a pilot: runs flown sector after sector till the ship is lost, the same seeds with
// and without them. The gifts are the lit gate (src/sim/litgate.js), which mends 5% of the hull as you go through, and the
// wreck drones (src/sim/wreckcrews.js), who mend it near a wreck, the two guns (src/sim/twoguns.js, `guns`), which fire beside you, and the old guard's
// lamp (src/sim/guardhelp.js; `lamp`: as in the game, once a run, but sure to come; `lamp-chance`: one time in two, as in the game; `lamp-always`: sure, in every sector). The sectors are the run's own cards, flown as plain solo
// ones with no boss; the hull is carried from one to the next as the game does. The pilot is tests/handskit.js's hand,
// who flies his fight and takes what the drones give as he passes. `drones-stay`: with the fight won and still hurt, he
// flies to every wreck in turn before he leaves; `drones-seek`: he picks a wreck field whenever one is dealt, too: the most
// the drones can be worth. Prints, for each, the sectors won a run and that for every 100 won with none; and in how
// many of the sectors flown there were wrecks. He starts most sectors whole and is shot down within one, so a run hardly
// shows a small repair: --hurt 0.4 flies single wreck fields instead, sectors 4, 6 and 8 of each seed, each begun with
// that share of the hull (0.05 more past a lit gate): the fights where a repair can matter. `-hides`: under half his hull
// he breaks off for the nearest wreck with drones to spare, and fights on once he has 0.7; with and without the relic.
// For a change to either number.
//   node tests/tools/storygifts.mjs [--gifts none,gate,drones,both,story,guns,lamp,lamp-chance,lamp-always,drones-stay,drones-seek] [--hands average] [--from 4]
//     [--most 12] [--seeds 1-24] [--side compact] [--hurt 0.4]
import { Vector3 } from 'three';
import { seedFor } from '../../src/gen/scene.js';
import { GATE_MEND } from '../../src/sim/litgate.js';
import { DT, controls } from '../simkit.js';
import { HANDS, shooter, squadronSim } from '../handskit.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { advanceRun, atWarp, createRun, routeCards, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { MOST } from '../../src/sim/wreckcrews.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const FROM = +opt('from', 4), LAST = +opt('most', 12), SIDE = opt('side', 'compact'), HURT = +opt('hurt', 0), hands = opt('hands', 'average');
const [first, last] = opt('seeds', '1-24').split('-').map(Number);
const CAP = 900; // sim seconds a sector's fight is given: past it he has got away with his life, and flies on
const PLAIN = { planet: false, boss: null, twist: null, capital: null, battle: null, mix: SOLO, spaceWaves: null, leg: undefined };

const GIFTS = {
  none: {}, gate: { done: 1 }, drones: { done: 2, relic: 'wreckdrones', dark: true }, both: { done: 2, relic: 'wreckdrones' },
  'drones-stay': { done: 2, relic: 'wreckdrones', dark: true, stays: true }, 'drones-seek': { done: 2, relic: 'wreckdrones', dark: true, stays: true, seeks: true },
  'both-seek': { done: 2, relic: 'wreckdrones', stays: true, seeks: true }, 'none-seek': { seeks: true }, story: { done: 3, dark: true }, guns: { done: 3, relic: 'twoguns', dark: true }, lamp: { done: 4, relic: 'lamp', dark: true, sure: true }, 'lamp-always': { done: 4, relic: 'lamp', dark: true, sure: true, always: true }, 'lamp-chance': { done: 4, relic: 'lamp', dark: true },
  'drones-hides': { done: 2, relic: 'wreckdrones', dark: true, hides: true }, 'both-hides': { done: 2, relic: 'wreckdrones', hides: true }, 'none-hides': { hides: true },
};

/** Flown toward `to`, slowing by it with `stop`. */
const toward = (sim, to, stop) => {
  const f = sim.player.flight, far = to.distanceTo(f.position);
  return controls(sim, { aimDir: to.clone().sub(f.position).normalize(), throttle: stop && far < 90 ? 0 : 1 });
};

const _off = new Vector3();
/** Beside the first ball of wreck `w`, on his side of it. */
const beside = (w, p) => _off.subVectors(p.flight.position, w.spheres[0].pos).setLength(w.spheres[0].radius + 60).add(w.spheres[0].pos).clone();

/** One wreck field, sector `number` of `seed`, begun hurt: whether he wins it. */
function fight(seed, number, { done = 0, relic, dark = false, hides = false }) {
  const { level } = HANDS[hands], item = (id) => ({ id, level }), { ship } = squadronSim({ side: SIDE, number, wing: 0, level, seed });
  const run = { ...createRun(seed, [], 'wayfarer', SIDE), sector: number, sectorSeed: seedFor('wrecks', seed), ...PLAIN, voyage: relic ? { heard: 8, done, rank: 0, opened: 0, openedIn: 0, waiting: [], relic } : null };
  const sim = createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
  const pilot = shooter(HANDS[hands], seed * 100 + number, { hunts: true }), p = sim.player;
  p.dmg.hull = Math.min(1, HURT + (done && !dark ? GATE_MEND : 0)) * p.dmg.hullMax;
  let away = false, stayed = 0; // broken off, and for how long in all: 90 s at most, or without drones he would never fight again
  for (let i = 0; i < CAP / DT && p.alive && !sim.cleared; i++) {
    const share = p.dmg.hull / p.dmg.hullMax, open = sim.derelictHulks.filter((w, k) => !sim.wreckCrews || sim.wreckCrews.given[k] < MOST - 1e-6);
    away = hides && stayed < 90 && open.length > 0 && share < (away ? 0.7 : 0.5);
    let fly = pilot(sim);
    if (away) {
      stayed += DT;
      const near = open.reduce((a, b) => (a.spheres[0].pos.distanceTo(p.flight.position) < b.spheres[0].pos.distanceTo(p.flight.position) ? a : b));
      fly = toward(sim, beside(near, p), true);
    }
    sim.step(DT, fly);
    sim.drainEvents();
  }
  return p.alive;
}

/** One run of `seed`: how many sectors he won, and in how many flown there were wrecks. */
function flown(seed, { done = 0, relic, dark = false, stays = false, seeks = false, sure = false, always = false }) {
  const { level } = HANDS[hands], item = (id) => ({ id, level });
  const { ship } = squadronSim({ side: SIDE, number: FROM, wing: 0, level, seed });
  const voyage = done ? { heard: 4 * done, done, rank: 0, opened: 0, openedIn: 0, waiting: [], ...(relic && { relic }) } : null;
  let run = { ...createRun(seed, [], 'wayfarer', SIDE), sector: FROM, route: Array(FROM - 1).fill(0), ...PLAIN, voyage };
  const out = { won: 0, flown: 0, wrecks: 0, mended: 0, fought: 0, came: 0, his: 0, all: 0 };
  while (run.sector <= LAST) {
    const options = sectorOptions(run);
    if (dark) delete options.sector.lit;
    if (sure) Object.assign(options.sector.lamp, { sure, ...(always && { came: false }) });
    const sim = createSim({ ...options, ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
    const pilot = shooter(HANDS[hands], seed * 100 + run.sector, { hunts: true }), p = sim.player;
    out.flown++;
    if (sim.derelictHulks.length > 0) out.wrecks++;
    let came = false, his = 0, all = 0; // the old guard, and who shot down whom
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
        fly = hurt && at !== null ? toward(sim, beside(sim.derelictHulks[at], p), true) : toward(sim, sim.gate.pos, false);
      }
      const was = p.dmg.hull;
      sim.step(DT, fly);
      out.mended += Math.max(0, p.dmg.hull - was) / p.dmg.hullMax;
      came ||= sim.helper != null;
      for (const e of sim.drainEvents()) if (e.type === 'kill') { all++; if (e.by === 'wing') his++; }
    }
    if (came) { out.came++; out.his += his; out.all += all; }
    if (!p.alive) break;
    out.won++;
    out.fought += CAP - left;
    if (sim.phase !== 'warped' && sim.gate) { sim.player.flight.position.copy(sim.gate.pos).addScaledVector(sim.gate.normal, 3); sim.step(DT, controls(sim)); } // held up on the way: put through
    const warped = atWarp(run, sim), cards = routeCards(warped).filter((c) => !c.fight), card = (seeks && cards.find((c) => c.environment === 'wrecks')) || cards[0];
    run = { ...advanceRun(warped, sim, { ...card, ...PLAIN }), deadShip: false, snared: false, leg: 'space' };
  }
  return out;
}

let base = null;
for (const name of opt('gifts', 'none,gate,drones,both').split(',')) {
  const sum = { won: 0, flown: 0, wrecks: 0, mended: 0, fought: 0, came: 0, his: 0, all: 0 }, each = [];
  for (let seed = first; seed <= last; seed++) {
    if (HURT) {
      const won = [4, 6, 8].filter((n) => fight(seed, n, GIFTS[name])).length;
      sum.won += won;
      sum.flown += 3;
      each.push(won);
      continue;
    }
    const r = flown(seed, GIFTS[name]);
    for (const k of Object.keys(sum)) sum[k] += r[k];
    each.push(r.won);
  }
  base ??= sum.won;
  if (sum.came) console.log(`the old guard came in ${sum.came} sectors: ${sum.his} of the ${sum.all} shot down there were his`);
  console.log(`${name}, ${hands} from sector ${FROM}, seeds ${first}-${last}: won ${sum.won} of ${sum.flown}, ${(100 * sum.won / sum.flown).toFixed(1)}% (${(sum.won / each.length).toFixed(2)} a run), ${(100 * sum.won / base).toFixed(0)} for every 100 of the first; ${(sum.fought / Math.max(1, sum.won)).toFixed(0)} s a fight won; wrecks in ${sum.wrecks}, ${(sum.mended / each.length).toFixed(2)} hulls mended a run; ${each.join(' ')}`);
}
