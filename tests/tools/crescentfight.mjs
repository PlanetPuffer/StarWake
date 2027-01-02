// The wave a cruiser leads, the last of a rival's sector with no boss (the Crescent's, or with --rival a navy's: sim/cruiserwave.js), flown by a scripted pilot with its own hull
// (tests/handskit.js): how often it is won, how long it takes and what is lost to it; and of the ship itself, how long
// it stood, what broke it (its hull or its last winch), how many it threw a line to, how many came out awake and how
// many of its wrecks were shot on their lines. For a change to its hull, its lines or its wave. In a checkout without
// it the same wave as it was, led by an elite: run both side by side.
//   node tests/tools/crescentfight.mjs [--rival bloom|compact|hegemony] (whose space, and so which cruiser) [--sides none,compact,hegemony] [--sectors 3,6,10] [--hands weak,average,good,full]
//     [--gear half|full] (a whole outfit of tests/gearkit.js, all of it used, in place of the hand's own) [--unheld] (the parts as if none hardened)
//     [--ships wayfarer] (or `all`: every stock ship in turn, each with this loadout) [--wing 0] [--seeds 24] [--whole] (every wave of the sector, not the last alone) [--alone] (the ship by itself)
//     [--at hull] (they fire at the ship's own hull and nothing else) [--hull 1] (its hull and its winches' times this) [--taken] (what each pilot took a fight, by what dealt it: `thorns`, `spitters`, `beam`, `guns`, `lamps` and `great shot` are the ship's own, `brood` the pack it bears; and how many charges and packs there were, and how many charges hit; and of the harm done to a Vigil's ships, the share done under a lamp)
import { Vector3 } from 'three';
import { rightOf } from '../../src/sim/flight.js';
import { hullGap, shipHit } from '../../src/sim/boss.js';
import { DT } from '../simkit.js';
import { boltOf, geared, unheld, usesAll } from '../gearkit.js';
import { HANDS, matesAt, shooter, squadronSim } from '../handskit.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { SHIP_IDS } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const RIVAL = opt('rival', 'bloom'), cruiserOf = (sim) => sim.crescent ?? sim.waveCruiser ?? null;
const SEEDS = +opt('seeds', 24), WING = +opt('wing', 0), WHOLE = args.includes('--whole'), ALONE = args.includes('--alone'), TAKEN = args.includes('--taken'), AT_HULL = opt('at', '') === 'hull', HULL = +opt('hull', 1);
const GEAR = opt('gear', null), NOBODY = [];
if (args.includes('--unheld')) unheld();
const CAP = 900; // sim seconds a fight is given
const PILOTS = {
  weak: { ...HANDS.average, level: 1, wander: 2, lag: 0.16, reach: 500 }, average: HANDS.average, good: HANDS.good,
  full: { ...HANDS.good, full: true },
};

const CLEAR = 45, LOOK = 1.6, AWAY = 2; // a hand turns off a hull it would come within CLEAR of in LOOK seconds, for AWAY of them
/** `pilot` with its eyes open: it does not fly into the big ship it is shooting at. */
function clearOf(pilot) {
  const ahead = new Vector3(), off = new Vector3();
  let away = 0, hull = null;
  return (sim) => {
    const c = cruiserOf(sim), f = sim.player.flight;
    if (AT_HULL && c?.alive && c.dmg) hull ??= { alive: true, role: 'gunboat', flight: c.flight, radius: c.radius, dmg: c.dmg };
    const does = pilot(hull && c.alive ? Object.create(sim, { enemies: { value: [hull] } }) : sim);
    away -= DT;
    if (!c?.hull || c.apart) return does;
    ahead.copy(f.position).addScaledVector(f.velocity, LOOK);
    if (away <= 0 && shipHit(c, f.position, ahead, CLEAR, 1) !== null) {
      away = AWAY;
      off.copy(f.position).sub(c.flight.position).normalize().addScaledVector(rightOf(f.quaternion, ahead), 0.8).normalize();
    }
    return away > 0 ? { ...does, aimDir: off, fire: false, throttle: 1 } : does;
  };
}

function fly(side, number, hands, seed, hull) {
  const who = PILOTS[hands], { level } = who, mates = WING ? matesAt(side, 'regular', WING, seed) : [];
  const run = {
    ...createRun(seed, [], hull, side, {}, 0, [], mates), sector: number, boss: null, planet: false, twist: null, capital: null, battle: null,
    territory: { kind: 'rival', sides: [RIVAL] }, mix: WING ? { kind: 'squadron', role: 'attack', wing: WING } : { kind: 'solo' },
  };
  const item = (id) => ({ id, level });
  const sim = createSim({
    ...sectorOptions(run), ship: squadronSim({ side: side ?? 'compact', number, wing: 0, level, seed, hull }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout(who.full
      ? { primary: item('rail'), secondarySlots: 2, secondaries: [item('penetrator'), item('flak')], shield: item('bulwark'), moduleSlots: 2, modules: [item('repair'), item('overdrive')] }
      : { primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
    ...(GEAR && geared(GEAR, { seed, side: side ?? 'compact' })),
  });
  const hand = shooter(who, seed, { hunts: true, ...(GEAR && { bolt: boltOf(GEAR) }) }), pilot = clearOf(GEAR ? usesAll(hand) : hand), p = sim.player, r = { won: false, out: 0, thrown: 0, saved: 0, runs: 0, hits: 0, packs: 0, taken: {}, done: 0, lit: 0, came: null, down: null, hullLeft: null };
  const own = new Set(); // its spitters
  let from = null, scaled = false, hit = false;
  for (let i = 0; i < CAP / DT && !sim.cleared && p.alive; i++) {
    if (!WHOLE && from === null) {
      if (sim.phase === 'wave' && sim.waveIndex === sim.waveTotal - 1) from = sim.time;
      else sim.skipWave();
    }
    const before = p.dmg.hull + p.dmg.shield, roles = TAKEN && new Map(sim.enemies.map((e) => [e.id, e.borne ? 'brood' : e.role])), runs = sim.crescent?.beam?.phase === 'fire';
    sim.hurtYou.by = -1;
    const its = TAKEN && sim.waveCruiser?.leads ? sim.enemies.filter((e) => e.alive && !e.mount).map((e) => [e, e.dmg.hull + e.dmg.shield, e.wardedBy !== null]) : NOBODY;
    const standing = cruiserOf(sim)?.vital.filter((v) => v.alive).length ?? 0;
    sim.step(DT, pilot(sim));
    const hurt = before - p.dmg.hull - p.dmg.shield;
    for (const [e, had, lit] of its) {
      const lost = Math.max(0, had - Math.max(0, e.dmg.hull) - e.dmg.shield);
      r.done += lost;
      if (lit) r.lit += lost;
    }
    if (cruiserOf(sim) && !own.size) for (const s of cruiserOf(sim).parts) if (s.role === 'pdturret') own.add(s.id);
    if (TAKEN && hurt > 1e-6) {
      const by = sim.hurtYou.by < 0 ? (cruiserOf(sim)?.hull && !cruiserOf(sim).apart && hullGap(cruiserOf(sim), p.flight.position, 60) < 20 ? 'its hull' : 'a rock, a blast or a ring') : sim.hurtYou.by === cruiserOf(sim)?.id ? (sim.waveCruiser?.leads ? 'great shot' : runs ? 'beam' : 'thorns') : own.has(sim.hurtYou.by) ? (sim.waveCruiser?.leads ? 'guns' : 'spitters') : roles.get(sim.hurtYou.by) === 'lampgun' ? 'lamps' : roles.get(sim.hurtYou.by) ?? 'gone';
      r.taken[by] = (r.taken[by] ?? 0) + hurt;
      if (by === 'beam') hit = true;
    }
    const c = cruiserOf(sim);
    if (c && !scaled) {
      scaled = true;
      for (const d of [...(c.dmg ? [c.dmg] : []), ...c.vital.map((v) => v.dmg)]) d.hull = d.hullMax *= HULL;
    }
    if (ALONE && c?.alive) for (const e of sim.enemies) if (e.alive && !e.mount && !e.woken && e.role !== 'husk') e.alive = false;
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'crescentIn' || ev.type === 'cruiserIn') r.came = sim.time;
      if (ev.type === 'crescentSpent') { r.runs++; r.hits += hit; hit = false; }
      if (ev.type === 'cruiserCharge') r.runs++;
      if (ev.type === 'broodStirs') r.packs++;
      if (ev.type === 'raiderOut') r.out++;
      if (ev.type === 'lineThrown') r.thrown++;
      if (ev.type === 'wakeStop' && c?.alive) r.saved++;
      if (ev.type === 'cruiserDown') Object.assign(r, { down: sim.time, by: standing > 1 ? 'hull' : 'parts', at: r.out });
    }
    if (c?.alive && c.dmg) r.hullLeft = c.dmg.hull / c.dmg.hullMax;
  }
  const d = p.dmg;
  return { ...r, won: sim.cleared && p.alive, died: !p.alive, time: sim.time - (from ?? 0), left: p.alive ? d.hull / d.hullMax : 0, pay: sim.credits ?? sim.score };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN), mid = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN);
for (const given of list('sides', 'compact')) for (const number of list('sectors', '3,6,10').map(Number)) for (const hands of list('hands', 'average')) for (const hull of opt('ships', '') === 'all' ? SHIP_IDS : list('ships', 'wayfarer')) {
  const side = given === 'none' ? null : given, runs = Array.from({ length: SEEDS }, (_, i) => fly(side, number, hands, i + 1, hull));
  const down = runs.filter((r) => r.down !== null);
  console.log(`${given.padEnd(8)} s${String(number).padEnd(3)}${hands.padEnd(8)}${hull === 'wayfarer' ? '' : `${hull.padEnd(12)} `}wing ${WING} won ${String(Math.round((100 * runs.filter((r) => r.won).length) / SEEDS)).padStart(3)}% died ${String(Math.round((100 * runs.filter((r) => r.died).length) / SEEDS)).padStart(3)}%`
    + ` time ${mid(runs.filter((r) => r.won).map((r) => r.time)).toFixed(0).padStart(4)} s, hull left ${mean(runs.map((r) => r.left)).toFixed(2)}, pay ${mean(runs.filter((r) => r.won).map((r) => r.pay)).toFixed(0)}${TAKEN ? `, harm ${Math.round(mid(runs.map((r) => Object.values(r.taken).reduce((a, b) => a + b, 0))))}` : ''}`
    + (down.length ? ` | it: broken ${down.length}/${SEEDS}, stood ${mid(down.map((r) => r.down - r.came)).toFixed(0)} s, by hull ${down.filter((r) => r.by === 'hull').length}, lines ${mean(down.map((r) => r.thrown)).toFixed(1)}, out before it broke ${mean(down.map((r) => r.at)).toFixed(1)}, shot on a line ${mean(down.map((r) => r.saved)).toFixed(1)}` : ''));
  if (!TAKEN) continue;
  const taken = {};
  for (const r of runs) for (const [by, n] of Object.entries(r.taken)) taken[by] = (taken[by] ?? 0) + n / SEEDS;
  const each = (of) => mean(runs.map((r) => r[of])).toFixed(1), sum = (of) => runs.reduce((n, r) => n + r[of], 0);
  console.log(`   beams ${each('runs')} (${each('hits')} hit), packs ${each('packs')}; taken: ${Object.entries(taken).sort((a, b) => b[1] - a[1]).map(([by, n]) => `${by} ${Math.round(n)}`).join(', ')}`
    + (sum('lit') ? `; under a lamp: ${Math.round((100 * sum('lit')) / sum('done'))}% of the harm done to its ships` : ''));
}
