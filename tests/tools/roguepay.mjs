// Rogue space's card (src/sim/roguecard.js) beside the ordinary card it takes the place of: the same route of the same run, both flown
// by scripted hands through the sector's space and, over a planet, its ground: how long, what they lose, and what is paid. The boss
// is flown by neither (no hand flies one as a player does): its pay is given apart. For a change to what rogue space sends, pays or is.
//
//   node tests/tools/roguepay.mjs [--sectors 5,8,12] [--hands average,good] [--side compact|hegemony|none] [--routes 24] [--from 1] [--alone] [--each]
//     [--like] [--only rogue|ordinary] [--set '{"run.js":{"ROGUE_WEIGHT":1.6}}']
//
// `--routes`: so many routes that deal it, from run `--from` on; `--alone`: just after a planet, so that it is its space alone and what it stands for
// has none either; `--each`: a line a flight, with its legs and who did the harm (`by`, role by role); `--like`: only routes whose ordinary card has a planet too (`--alone`: none has); `--only`: one of the two flown; `--set`: constants of `src/sim` by file, tried in a copy. A sector is worth its kills, its bounties, its clear. The hull is held up, so no flight ends early: `downs` is how often
// the hands would have died. Long (5 to 20 s a flight): many routes go to `npm run remote -- roguepay ...`.
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { bossPay } from '../../src/sim/bosspay.js';
import { SECTOR_CREDITS, createRun, foldLeg, routeCards, sectorOptions } from '../../src/sim/run.js';
import { rogueHeld } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { CLEAR_BONUS, createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';
import { HANDS, amongPieces, shooter, squadronSim } from '../handskit.js';
import { surfacePilot } from '../surfacekit.js';
import { DT } from '../simkit.js';
import { tuned } from './tuned.mjs';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
if (args.includes('--set')) { // flown by this same tool in a copy with those numbers in it
  const at = tuned(JSON.parse(opt('set'))), i = args.indexOf('--set');
  const { status } = spawnSync(process.execPath, [join(at, 'tests/tools/roguepay.mjs'), ...args.toSpliced(i, 2)], { stdio: 'inherit' });
  rmSync(at, { recursive: true, force: true });
  process.exit(status ?? 1);
}
await holdSlot();
const SIDE = opt('side', 'compact') === 'none' ? null : opt('side', 'compact'), ROUTES = +opt('routes', 24), FROM = +opt('from', 1), ALONE = args.includes('--alone'), EACH = args.includes('--each'), ONLY = opt('only', null), LIKE = args.includes('--like');
const POOL = 1e6, CAP = 900; // held over their own hull; sim seconds a leg is given
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; }, mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);

/** The sector `card` makes of `run`, flown: `{ time, taken, downs, credits, stuck, crashes }`. */
function fly(run, card, hands, seed) {
  const { level } = HANDS[hands], item = (id) => ({ id, level }), { ship } = squadronSim({ side: SIDE ?? 'compact', number: run.sector + 1, wing: 0, level, seed });
  const { territory, planet, boss, spaceWaves, sectorSeed, twist } = card, straight = planet && spaceWaves === 0, out = { time: 0, taken: 0, downs: 0, credits: 0, stuck: 0, crashes: 0, legs: [] };
  let at = { ...run, sector: run.sector + 1, territory, planet, boss, spaceWaves, sectorSeed, twist, rogue: rogueHeld(territory), capital: null, battle: null, front: null, leg: straight ? 'surface' : 'space' }, hull = null;
  for (;;) {
    const sim = createSim({ ...sectorOptions(at), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
    const p = sim.player, whole = p.dmg.hullMax, ground = at.leg === 'surface', pilot = ground ? surfacePilot(hands, seed) : amongPieces(shooter(HANDS[hands], seed, { hunts: true, tires: true })), was = sim.score;
    const over = () => (ground ? sim.objective?.done : sim.phase === 'descend' || sim.phase === 'boss' || sim.gate || sim.cleared);
    p.dmg.hullMax = whole + POOL;
    hull = whole;
    const trail = [], by = {}, leg = { taken: out.taken, downs: out.downs };
    let t = 0;
    for (; t < CAP && !over(); t += DT) {
      p.dmg.hull = hull + POOL;
      const shield = p.dmg.shield, had = p.dmg.hull;
      sim.step(DT, pilot(sim));
      sim.drainEvents();
      const lost = Math.max(0, had - p.dmg.hull) + Math.max(0, shield - p.dmg.shield);
      if (!p.alive || lost > 1000) { // into something at full speed: whole again, over it, or in space where they were two seconds before, at rest
        out.crashes++;
        Object.assign(p, { alive: true });
        if (sim.terrain) p.flight.position.y = sim.terrain.surfaceAt(p.flight.position.x, p.flight.position.z) + 120;
        else if (trail.length) {
          p.flight.position.copy(trail[0]);
          p.flight.velocity.set(0, 0, 0);
          trail.length = 1;
        }
        Object.assign(p.dmg, { shield, hull: had });
      } else {
        out.taken += lost;
        if (lost > 0) {
          const who = sim.hurtYou.at > sim.time - 2 * DT ? sim.enemies.find((e) => e.id === sim.hurtYou.by)?.role ?? 'gone' : 'knock';
          by[who] = Math.round((by[who] ?? 0) + lost);
        }
        if (trail.push(p.flight.position.clone()) > 2 / DT) trail.shift();
      }
      hull = Math.min(whole, p.dmg.hull - POOL);
      if (hull <= 0) { out.downs++; hull = whole; }
    }
    if (t >= CAP) out.stuck++;
    out.time += t;
    const paid = { kills: (sim.score - was) / 10, bounty: sim.bounty, rescue: sim.rescue };
    out.credits += paid.kills + paid.bounty + paid.rescue;
    out.legs.push({ leg: at.leg, time: Math.round(t), taken: Math.round(out.taken - leg.taken), downs: out.downs - leg.downs, ...paid, by });
    if (ground || !planet) break;
    p.dmg.hull = whole;
    p.dmg.hullMax = whole;
    at = foldLeg(at, sim, 'surface');
  }
  out.credits += SECTOR_CREDITS + (boss || planet ? (CLEAR_BONUS * at.sector) / 10 : 0); // (a final wave's clear is in the score)
  return out;
}

const show = (name, rows) => console.log(`  ${name.padEnd(9)} ${rows.length} flown  ${mean(rows.map((r) => r.time)).toFixed(0)} s  lost ${median(rows.map((r) => r.taken)).toFixed(0)}, mean ${mean(rows.map((r) => r.taken)).toFixed(0)}  died ${(100 * mean(rows.map((r) => +(r.downs > 0)))).toFixed(0)}%, ${mean(rows.map((r) => r.downs)).toFixed(2)} times  `
  + `credits ${mean(rows.map((r) => r.credits)).toFixed(0)}, ${(mean(rows.map((r) => r.credits)) / (mean(rows.map((r) => r.time)) / 60)).toFixed(0)} a minute; its boss pays ${mean(rows.map((r) => r.boss)).toFixed(0)}  crashes ${rows.reduce((n, r) => n + r.crashes, 0)}  never over ${rows.reduce((n, r) => n + r.stuck, 0)}`);
for (const number of opt('sectors', '5,8,12').split(',').map(Number)) for (const hands of opt('hands', 'average,good').split(',')) {
  const rogue = [], other = [];
  for (let seed = FROM, routes = 0; routes < ROUTES; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', SIDE, {}, 0), sector: number - 1, planet: ALONE }, card = routeCards(run).find((c) => rogueHeld(c.territory));
    if (!card) continue;
    const was = routeCards({ ...run, rogueOffered: true })[card.index];
    if (LIKE && was.planet !== card.planet) continue;
    routes++;
    for (const [to, c] of [[rogue, card], [other, was]]) {
      if (ONLY && (to === rogue) !== (ONLY === 'rogue')) continue;
      const r = { ...fly(run, c, hands, seed), boss: c.boss ? bossPay(c.boss, number) : 0 };
      to.push(r);
      if (EACH) console.log(JSON.stringify({ number, hands, seed, rogue: c === card, planet: c.biome, waves: c.spaceWaves, twist: c.twist, ...r }));
    }
  }
  console.log(`sector ${number}, ${hands}`);
  if (rogue.length) show('rogue', rogue);
  if (other.length) show('ordinary', other);
}
