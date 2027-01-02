// Proof that a change to the sim changes nothing that happens in it: the same fights flown in this checkout and in
// another, step for step, compared after every step (every ship's position, turn, speed, hull and shield, every drone
// and shot in the air, and every event), to the last bit. For a change meant only to make the step cheaper.
//   node tests/tools/simtrace.mjs <other checkout> [name filter] [--seeds n] [--seconds s] [--ignore type.field,type,...]
// --ignore: event fields, or all events of a type, left out of the comparison, for a change that tells the sim's events more.
// The six attacks on Cairn, each without a trade port and with one, the two on a base with its outposts, and the six fought in space or above and below fly 200 s each whatever --seconds says, or no vehicle of theirs drives, and the ten whole ones 500.
// The other checkout (a `git worktree` of the base, with `npm ci` run in it) flies its own sim, kits and pilot. It
// prints a line a scenario and exits 1 if any differs; a filter runs those whose name holds it, so parts can run at
// once. Three seeds of every scenario, 40 s each, take some twenty-five minutes in one process, a third of it the whole attacks.
//   node tests/tools/simtrace.mjs --save <file> [name filter] [--seeds n] [--seconds s]
// --save: flies this checkout alone and writes a hash of all that would be compared, every 10 s of each fight and at its
// end, to <file>. Save before a change and again after it: `diff` of the two is empty where nothing changed, and its first
// line says which fight parted and by when. For traces kept across several changes, with no second checkout.
// The front lines and the Bloom's attacks on Cairn end when the fight does.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { TRACED, fullAttack, nextFilling, tracedAttack } from '../baseattackkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const flag = (name, otherwise) => {
  const i = args.indexOf(name);
  const v = i < 0 ? otherwise : +args.splice(i, 2)[1];
  if (!(v > 0)) throw new Error(`${name} takes a number over 0`); // or nothing is flown, and everything is the same
  return v;
};
const SEEDS = flag('--seeds', 3), SECONDS = flag('--seconds', 40);
const ignoreAt = args.indexOf('--ignore');
const ignored = new Set(ignoreAt < 0 ? [] : args.splice(ignoreAt, 2)[1].split(','));
const saveAt = args.indexOf('--save');
const save = saveAt < 0 ? null : args.splice(saveAt, 2)[1];
if (save === undefined) throw new Error('--save takes a file');
if (save) args.unshift(null); // no other checkout
const [other, filter = ''] = args;
if (!other && !save) throw new Error('usage: node tests/tools/simtrace.mjs <other checkout> [name filter] [--seeds n] [--seconds s] [--ignore type.field,type,...]');

/** The sim, kits and pilot of the checkout at `root`. */
async function load(root) {
  const m = (p) => import(pathToFileURL(join(root, p)).href);
  const [battlekit, pilots, bench, simkit, bosskit, hands, rivals, bay, run, world, territory, loadout, progress, landings, ground, basekit, basepilots, { OUTPOSTS, SPOTS, LEVEL }, forts] = await Promise.all([
    'tests/battlekit.js', 'tests/battlepilots.js', 'tests/benchkit.js', 'tests/simkit.js', 'tests/bosskit.js', 'tests/handskit.js', 'tests/rivalkit.js', 'tests/baykit.js', 'src/sim/run.js',
    'src/sim/world.js', 'src/sim/territory.js', 'src/sim/loadout.js', 'src/sim/progress.js', 'tests/landingkit.js', 'tests/groundkit.js', 'tests/basefightkit.js', 'tests/basepilots.js', 'src/gen/baseplan.js', 'tests/fortkit.js'].map(m)), war = await m('tests/groundwarkit.js'), warpilots = await m('tests/warpilots.js');
  const { newWar, castFor } = await m('src/sim/campaign.js');
  const rivalKit = (seed) => castFor(newWar(seed).campaign, 'compact')[0].kit; // a rival's kit, as a war deals one
  return { battlekit, pilots, war, warpilots, forts, bench, simkit, bosskit, hands, rivals, bay, rivalKit, run, world, territory, loadout, progress, landings, ground, attack: { ...basekit, ...basepilots, ...simkit, ...loadout, ...progress, OUTPOSTS, SPOTS, LEVEL } };
}

/**
 * A sector of a run flying for `side`, as the run would build it: `mix` in `slot`'s space, `number` deep, with
 * `more` of the run's own fields over it (a boss, a planet's surface), and `mates` squadron mates of `tier`.
 */
function sector(k, seed, { side = 'compact', number = 8, mix = { kind: 'solo' }, slot = 'rival1', mates = 0, tier = 'regular', more = {}, biome = null, ship }) {
  const squad = mates ? k.hands.matesAt(side, tier, mates, seed) : [];
  const run = {
    ...k.run.createRun(seed, [], 'wayfarer', side, {}, 0, [], squad),
    sector: number, boss: null, planet: false, twist: null, territory: k.territory.fillTerritory(slot, side, side === 'compact' ? 'hegemony' : 'compact'), mix, ...more,
  };
  return k.world.createSim({ ...k.run.sectorOptions(run, { biome }), loadout: k.loadout.mergeLoadout({}), ...(ship && { ship }) });
}

/**
 * A squadron attack with `n` of the other side's named veterans met in it (rivals, as the world brings one), mates of
 * yours beside you; with `ace`, the sector's ace (see rivalkit.js aceOf) met alone in a solo sector instead.
 */
function named(k, seed, { side = 'compact', n = 2, ace = false }) {
  const sim = sector(k, seed, ace ? { side, number: 14 } : { side, number: 12, mix: { kind: 'squadron', role: 'attack', wing: 4 }, mates: 4 });
  const at = (i) => sim.player.flight.position.clone().set(i * 60, 0, -500).add(sim.player.flight.position);
  if (ace) {
    const foe = k.rivals.aceOf(14, seed);
    const e = sim.spawnEnemy(foe.role, at(0), undefined, undefined, { side: 'rogue' });
    sim.makeAce(e);
    sim.armKit(e, foe.kit);
  } else {
    for (let i = 0; i < n; i++) sim.spawnRival({ ...k.rivals.rivalOf({ tier: 'veteran', kit: k.rivalKit(seed + i), habit: HABITS[i % HABITS.length], seed: seed + i }), id: `rv${i}`, side: side === 'compact' ? 'hegemony' : 'compact' }, at(i));
  }
  return sim;
}
const HABITS = ['hunter', 'jinker', 'guardian', 'grudge', 'wingmate', 'stubborn'];

const WHOLE = 500; // s: as long as such an attack lasts, but for the longest sieges

/**
 * The `nth` attack at its fullest that fills here, and that same one in the other checkout (null where it never fills there).
 * Seeds are asked for in turn, this checkout's first.
 */
const filled = new Map();
function fullest(k, nth, posts) {
  const key = posts ? 'posts' : 'bare', seeds = filled.get(key) ?? filled.set(key, []).get(key), fill = (seed) => fullAttack(k.attack, seed, posts);
  if (k !== here) return fill(seeds[nth - 1]);
  const next = nextFilling(fill, seeds[nth - 2] ?? 0);
  seeds[nth - 1] = next.seed;
  return next.sim;
}

/** The scenarios: a name, `(k, seed) => sim` in the checkout `k`, and how long it flies at least (s). */
const SCENARIOS = [];
const add = (name, make, least = 0) => SCENARIOS.push([name, make, least]);
for (const side of ['compact', 'hegemony']) {
  for (const number of [2, 8, 12, 18]) add(`solo ${side} ${number}`, (k, seed) => sector(k, seed, { side, number }));
  for (const slot of ['rival2', 'border']) add(`solo ${side} ${slot}`, (k, seed) => sector(k, seed, { side, number: 12, slot }));
  for (const wing of [2, 3, 4]) add(`squadron ${side} wing ${wing}`, (k, seed) => sector(k, seed, { side, number: 12, mix: { kind: 'squadron', role: 'attack', wing } }));
  add(`squadron ${side} mates`, (k, seed) => sector(k, seed, { side, number: 12, mix: { kind: 'squadron', role: 'attack', wing: 4 }, mates: 4 }));
  add(`squadron ${side} veterans`, (k, seed) => sector(k, seed, { side, number: 18, mix: { kind: 'squadron', role: 'attack', wing: 4 }, mates: 4, tier: 'veteran' }));
  add(`squadron ${side} beside your capital`, (k, seed) => sector(k, seed, { side, number: 12, mix: { kind: 'squadron', role: 'attack', wing: 3, capital: side === 'compact' ? 'meridian' : 'bastion' }, mates: 3 }));
  add(`squadron ${side} defence`, (k, seed) => sector(k, seed, { side, number: 8, mix: { kind: 'squadron', role: 'defend', wing: 3 }, slot: 'yours' }));
  for (const [kind, slot] of [['escort', 'rival1'], ['defend', 'yours'], ['intercept', 'rival1']]) {
    for (const wing of [0, 3]) add(`${kind} ${side} wing ${wing}`, (k, seed) => sector(k, seed, { side, number: 10, mix: { kind, wing }, slot, mates: wing }));
  }
}
for (const side of ['compact', 'hegemony']) {
  add(`rivals ${side}`, (k, seed) => named(k, seed, { side, n: 3 }));
  add(`ace ${side}`, (k, seed) => named(k, seed, { side, ace: true }));
}
// Rival flights with their one mind (squad.js), which `spawnRival`'s lone pilots above never have.
for (const side of ['compact', 'hegemony']) {
  for (const n of [2, 4]) {
    add(`flight ${side} of ${n}`, (k, seed) => {
      const sim = sector(k, seed, { side, number: 12, mix: { kind: 'squadron', role: 'attack', wing: 4 }, mates: 4 });
      const pilots = Array.from({ length: n }, (_, i) => ({ ...k.rivals.rivalOf({ tier: 'veteran', kit: k.rivalKit(seed + i), habit: HABITS[(i + 1) % HABITS.length], seed: seed + i }), id: `rv${i}`, side: side === 'compact' ? 'hegemony' : 'compact' }));
      sim.spawnFlight(pilots, sim.player.flight.position.clone().set(0, 0, -500).add(sim.player.flight.position));
      return sim;
    });
  }
}
// Every ship but the Wayfarer, its tracks at 3, its module (the cloak) and secondary pressed as the seconds go by.
for (const [id, side] of [['interceptor', 'compact'], ['gunship', 'hegemony'], ['tendership', 'compact'], ['nightjar', 'hegemony'], ['mattock', 'hegemony'], ['shepherd', 'compact'], ['ironclad', 'hegemony']]) {
  add(`ship ${id}`, (k, seed) => {
    const run = { ...k.run.createRun(seed, [], id, side, {}, 0), sector: 8, boss: null, planet: false, twist: null, mix: { kind: 'solo' } };
    const tracks = Object.fromEntries(k.progress.trackIds(id).map((t) => [t, 3]));
    const ship = k.progress.shipStats({ ...k.progress.startingProgress(seed), side, ship: id, fleet: { [id]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, id);
    const sim = k.world.createSim({ ...k.run.sectorOptions(run), ship, loadout: k.loadout.mergeLoadout({}) });
    sim.benchPilot = (s) => {
      const c = k.bosskit.pilot(s), beat = Math.round(s.time / k.simkit.DT) % 300;
      if (beat < 180) c.fire = c.secondary = false; // three seconds held, two fired
      c.modules = [beat === 1, false, false];
      return c;
    };
    return sim;
  });
}
// A sky fortress and nothing else, met by the pilot, who goes for the nearest of its parts and of what it launches.
for (const sector of [5, 8, 12]) add(`sky fortress ${sector}`, (k, seed) => {
  const [biome, sky] = k.forts.SKIES[seed % k.forts.SKIES.length], sim = k.forts.openSky({ biome, seed: sky, sector });
  sim.fort.takes(sim.fort.fans[0], 'player'); // woken
  return sim;
});
add('reaver and its escorts', (k, seed) => {
  const sim = sector(k, seed, { number: 14, slot: 'open' });
  sim.spawnGroup('reaver', sim.player.flight.position.clone().set(0, 0, -600).add(sim.player.flight.position), Infinity, undefined, undefined, { side: 'rogue' });
  return sim;
});
add('squadron bloom space', (k, seed) => sector(k, seed, { number: 12, slot: 'rival2', mix: { kind: 'squadron', role: 'attack', wing: 3 } }));
for (const biome of ['rocky', 'ice', 'desert', 'lava', 'ocean', 'city', 'alien', 'forest']) {
  add(`surface ${biome}`, (k, seed) => sector(k, seed, { number: 10, biome, more: { planet: true, leg: 'surface' } }));
}
// A Bloom pilot's own ground: the first dropship is down 36 s in, the last not before 90 (give it --seconds 120).
for (const holder of ['compact', 'hegemony']) for (const number of [5, 8]) add(`home ground ${holder} ${number}`, (k, seed) => k.ground.groundSim({ seed, sector: number, territory: { kind: 'yours', sides: [holder] } }));
// Two armies on the ground, in the waves the game sends and with their great walker (give it --seconds 200 for that and the dropships).
for (const biome of ['desert', 'forest', 'lava', 'ice', 'rocky']) for (const sector of [4, 8]) add(`ground battle ${biome} ${sector}`, (k, seed) => k.war.warSim({ seed, sector, biome, role: sector === 4 ? 'attack' : 'push', side: seed % 2 ? 'compact' : 'hegemony', walker: true, forces: null }));
// Your base attacked, from its start (give it --seconds 200 for both dropships' and vehicles' part of it) and at its fullest.
for (const [side, by] of [['compact', 'hegemony'], ['hegemony', 'compact'], ['bloom', 'compact']]) add(`your base ${side}`, (k, seed) => k.attack.baseSim({ seed, sector: 12, side, by, base: k.attack.BASES.full }));
add('your base at its fullest', (k, seed) => fullest(k, seed));
// With its four outposts at IV: at its fullest, a flier over each, so that all their guns fire and their ships are up (as tests/baseperf.test.js times it); and a siege as it goes.
const POSTS = Object.fromEntries(['west', 'north', 'east', 'south'].map((id) => [id, { level: 4 }]));
add('your base at its fullest, its outposts awake', (k, seed) => {
  const sim = fullest(k, seed, POSTS);
  if (!sim) return null;
  const over = k.attack.OUTPOSTS.map((o, i) => ({ o, e: sim.baseFight.fliers[i] }));
  for (const { e } of over) e.dmg.hull = e.dmg.hullMax = 1e9;
  sim.benchPilot = (s) => { for (const { o, e } of over) e.flight.position.set(o.x + 120, o.top + 160, o.z); return k.simkit.controls(s); };
  return sim;
});
for (const [side, by] of [['compact', 'hegemony'], ['hegemony', 'compact']]) add(`your base and its outposts ${side}`, (k, seed) => k.attack.baseSim({ seed, sector: 12, side, by, size: 'siege', base: { ...k.attack.BASES.full, posts: POSTS } }), TRACED.seconds);
// And from its start as it goes: squads ashore, a wall down, the base's guns on whom you hit (tests/simtrace.test.js counts them).
// The attack fought in space, and one above and below from where you come out over it: every ship of the base's up, the raiders, the dropships and the cruiser that fires on it.
for (const [kind, words] of [['space', 'in space'], ['both', 'above and below']]) for (const [side, by, sector, size] of [['compact', 'hegemony', 8, 'assault'], ['hegemony', 'compact', 12, 'siege'], ['compact', 'hegemony', 12, 'raid']]) {
  add(`attack on Cairn ${words} ${by} ${sector}`, (k, seed) => k.attack.baseSim({ seed, sector, side, by, size, kind, above: kind === 'both', base: k.attack.BASES.full }), TRACED.seconds);
}
for (const [port, words] of [[0, ''], [4, ' and its port']]) for (const a of TRACED.attacks) add(`attack on Cairn${words} ${a.by} ${a.sector}`, (k, seed) => tracedAttack(k.attack, { ...a, port }, seed), TRACED.seconds);
// Whole attacks in all three sizes, nobody firing for the base, as the longest samples of tests/basebandsships.test.js fly them: on everything built (all twelve kinds of gun, sixteen ships, the trade port) and on a flak gun on every spot.
for (const size of ['raid', 'assault', 'siege']) for (const built of ['everything', 'flak']) add(`whole ${size} on ${built}`, (k, seed) => {
  const { PILOTS, BASES, allOf, baseSim, LEVEL } = k.attack, [side, by] = PILOTS[seed % PILOTS.length];
  const sim = baseSim({ seed, sector: 12, side, by, size, base: built === 'flak' ? allOf('flak') : { ...BASES.full, port: { level: 5 } } });
  sim.benchPilot = (s) => { s.player.flight.position.set(0, LEVEL + 640, 0); return k.simkit.controls(s); };
  return sim;
}, WHOLE);
// …and in space over it with a satellite at IV, and above it with the ground fought over too, from above to its end, an average hand firing: everything built, its outposts too.
for (const [kind, words] of [['space', 'in space, with a satellite'], ['both', 'above and below at once']]) for (const size of ['assault', 'siege']) add(`whole ${size} ${words}`, (k, seed) => {
  const { PILOTS, HANDS, BASES, baseSim, defender, skyDefender } = k.attack, [side, by] = PILOTS[seed % PILOTS.length], base = { ...BASES.full, posts: POSTS, ...(kind === 'space' && { sat: { level: 4 } }) };
  const sim = baseSim({ seed, sector: 12, side, by, size, kind, base, above: kind === 'both' }), up = skyDefender(HANDS.average, seed), below = defender(HANDS.average, seed);
  sim.benchPilot = (s) => (s.baseFight.inSpace ? up : below)(s);
  return sim;
}, WHOLE);
// The two that go on above and below at once, whose ground goes on by itself while you are over it (baseboth.js): the navies' with a Garage's vehicles on it, the Bloom's on a base with none; from above, and from below.
for (const [by, words] of [['navy', "a navy's on a Garage"], ['bloom', "the Bloom's"]]) for (const above of [true, false]) for (const size of ['assault', 'siege']) add(`both ${size}, ${words}, from ${above ? 'above' : 'below'}`, (k, seed) => {
  const { PILOTS, HANDS, BASES, baseSim, withLoad, defender, skyDefender } = k.attack, [side, navy] = PILOTS[seed % PILOTS.length], hands = (above ? skyDefender : defender)(HANDS.average, seed);
  const sim = baseSim({ seed, sector: 8, side, by: by === 'navy' ? navy : by, size, kind: 'both', above, base: by === 'navy' ? withLoad(BASES.full, 'light') : BASES.full });
  sim.benchPilot = hands;
  return sim;
}, WHOLE);
// A navy's front line to its end, as tests/frontbands.js flies it (warpilots.js): both roles, for both navies.
for (const role of ['attack', 'push']) for (const side of ['compact', 'hegemony']) for (const sector of [3, 5, 8, 12]) add(`front line ${role} ${side} ${sector}`, (k, seed) => {
  const hands = k.attack.HANDS.average, { warrior } = k.warpilots;
  const sim = k.war.warSim({ seed, sector, side, role, walker: sector >= 5, forces: null, ...k.war.fitted(hands.level) });
  sim.benchPilot = warrior(hands, seed);
  return sim;
}, WHOLE);
// The Bloom's siege of Cairn to its end, on the ground, above, and both (from below and from above), the walls worn so that some fall; at sector 12 with a Garage and its vehicles, which the soldiers go round.
for (const [words, kind, above] of [['ground', 'ground', false], ['space', 'space', false], ['both from below', 'both', false], ['both from above', 'both', true]]) for (const sector of [5, 8, 12]) add(`bloom on Cairn ${words} ${sector}`, (k, seed) => {
  const { HANDS, baseSim, usualAt, withLoad, defender, skyDefender } = k.attack, side = sector === 8 ? 'hegemony' : 'compact';
  const sim = baseSim({ seed, sector, side, by: 'bloom', size: 'siege', kind, above, base: sector === 12 ? withLoad(usualAt(sector), 'light') : usualAt(sector) }), up = skyDefender(HANDS.average, seed), below = defender(HANDS.average, seed);
  for (const { stand, dmg: d } of sim.standing) if (stand.kind === 'wall') d.hull /= 4;
  sim.benchPilot = (s) => (s.baseFight.inSpace ? up : below)(s);
  return sim;
}, WHOLE);
add('surface squadron', (k, seed) => sector(k, seed, { number: 12, biome: 'rocky', mix: { kind: 'squadron', role: 'attack', wing: 3 }, mates: 3, more: { planet: true, leg: 'surface' } }));
for (const environment of ['belt', 'ringed', 'corona', 'nebula', 'wrecks']) {
  add(`sector ${environment}`, (k, seed) => k.world.createSim({ seed, environment, sector: { number: 12, boss: null, hull: null, score: 0, slot: 0 } }));
}
for (const boss of ['carrier', 'dreadnought', 'devilfish', 'stormfort', 'ovarch', 'ironmaw', 'maelstrom', 'prism', 'organ']) {
  add(`boss ${boss}`, (k, seed) => k.bench.bossFight(boss, { seed }));
}
// The prism taken to where it parts, which no 40 s fight comes to: three ships that lock again and part again (give it
// --seconds 80), and shot down one after another till it falls.
const shattering = (k, seed) => {
  const sim = k.bench.bossFight('prism', { seed }), b = sim.boss;
  b.dmg.hull = 0.59 * b.dmg.hullMax;
  sim.updateBossPhase();
  return sim;
};
// The dreadnought's first form, which bench's sector is past, taken to each of its stages.
for (const number of [1, 3]) for (const [stage, share] of [[1, 1], [2, 0.65], [3, 0.3]]) add(`first dreadnought ${number} stage ${stage}`, (k, seed) => {
  const sim = k.simkit.arena({}, {}, seed, { sector: { number, boss: 'dreadnought' } }), V = sim.player.flight.position.constructor;
  const b = k.simkit.landed(sim.spawnBoss(new V(0, 0, -700), 'dreadnought'));
  b.dmg.hull = share * b.dmg.hullMax;
  sim.updateBossPhase();
  return sim;
});
add('boss prism apart', shattering);
add('boss prism losing ships', (k, seed) => {
  const sim = shattering(k, seed);
  let next = sim.time + 8;
  sim.benchPilot = (s) => {
    if (s.time >= next) {
      next += 8;
      const ship = s.boss?.split?.bodies.find((e) => e.alive);
      if (ship) s.wakeWreck(ship);
    }
    return k.bosskit.pilot(s);
  };
  return sim;
});
// The Bloom's great ship in a sector of its own, alone and with mates: its hauling, its pack and its charges.
for (const mates of [0, 3]) add(`the Crescent${mates ? ', mates beside you' : ''}`, (k, seed) => {
  const sim = sector(k, seed, { number: 12, mates, ...(mates && { mix: { kind: 'squadron', role: 'attack', wing: mates } }), more: { territory: { kind: 'rival', sides: ['bloom'] } } });
  sim.callCrescent(new sim.player.flight.position.constructor(0, 0, -1));
  return sim;
}, 150);
add('boss with a capital', (k, seed) => k.bench.bossFight('carrier', { seed, capital: true }));
for (const holder of ['compact', 'hegemony']) add(`raid ${holder}`, (k, seed) => k.bench.capitalRaid({ seed, holder }));
add('capital sector', (k, seed) => k.bench.capitalSector({ seed }));
add('capital exchange', (k, seed) => k.bench.capitalExchange({ seed, breakUp: true }));
add('fleet battle', (k, seed) => k.bench.fleetBattle({ seed }));
add('fleet battle, everything bought', (k, seed) => { // as tests/fleetperf.test.js times it
  const sim = k.bench.fleetBattle({ seed, ship: k.battlekit.flying('compact', 3), levels: { bays: 2 } });
  k.pilots.sendOrders(sim, ['elite', 'fighters', 'bombers'], 'attack');
  return sim;
});
// The Shepherd with none of its perks: the pack at home, on what you fire at and shot down.
for (const wing of [0, 3]) for (const number of [4, 12]) add(`shepherd ${number} wing ${wing}`, (k, seed) => k.hands.squadronSim({ hull: 'shepherd', number, wing, level: 3, seed }));
for (const side of ['compact', 'hegemony']) add(`your squadron ${side}`, (k, seed) => k.bench.yourSquadron({ seed, side }));
for (const side of ['compact', 'hegemony']) add(`your squadron ${side}, its boss`, (k, seed) => k.bench.yourSquadron({ seed, side, boss: true }));

// Ships sent out from your capital's bay (bayorders.js), in a squadron defence and a fleet battle, and the fight after.
for (const side of ['compact', 'hegemony']) {
  for (const buys of [['fighters', 'elite'], ['pilot', 'fighters'], ['bombers', 'pilot']]) {
    const battle = buys.includes('bombers');
    add(`bay orders ${side} ${buys.join(' ')}`, (k, seed) => {
      const hires = k.bay.toHire(side, ['regular']);
      const sim = battle ? k.bay.battle({ side, rank: 6, seed, hires }) : k.bay.squadron({ side, wing: 1, rank: 6, seed, hires });
      sim.player.landing = { phase: 'aboard', bay: sim.home.cap.plan.bays[0] }; // aboard only to order: a moving hull is not landed on for every seed
      if (!battle) sim.phaseTimer = 1; // the kit holds the waves off
      for (const id of buys) if (!k.bay.send(sim, id, 'attack', id === 'pilot' ? hires[0].id : null)) throw new Error(`${id} was not sent`);
      sim.player.landing = null;
      return sim;
    });
  }
}

// Landings aboard your side's capital, in the thick of its sector: in at three speeds, one too fast, off the middle and askew; two seconds aboard, out again, and round.
for (const [side, bay] of [['compact', 0], ['hegemony', 1]]) {
  add(`landing ${side}`, (k, seed) => {
    const sim = sector(k, seed, { side, slot: 'yours', ship: k.progress.shipStats({ ...k.progress.startingProgress(seed), side }) }), cap = k.landings.withCarrier(sim, side), ways = [[25, 0], [60, 20], [130, 0], [95, 45]];
    let tries = 0, wait = 0;
    sim.benchPilot = (s) => {
      if (s.player.landing) { if (s.player.landing.phase === 'aboard' && s.player.landing.aboardT > 2) s.launch(); }
      else if ((wait -= k.simkit.DT) <= 0 && s.player.alive) {
        const [speed, angle] = ways[tries++ % ways.length];
        k.landings.approach(s, cap, speed, { bay, angle, up: (tries % 3) - 1, along: (tries % 5) - 2 });
        wait = 4;
      }
      return k.simkit.controls(s);
    };
    return sim;
  });
}

/** A number to the last bit, -0 and NaN included. */
const num = (v) => (Object.is(v, -0) ? '-0' : String(v));
const vec = (v) => (v ? `${num(v.x)},${num(v.y)},${num(v.z)}${v.w === undefined ? '' : `,${num(v.w)}`}` : '');
const dmg = (d) => (d ? `${num(d.hull)}/${num(d.shield)}` : '');
const ship = (s) => `${s.id} ${s.role} ${s.side} ${s.alive} ${vec(s.flight?.position)} ${vec(s.flight?.quaternion)} ${vec(s.flight?.velocity)} ${dmg(s.dmg)}`;
/** A structure has hit points and stands where it is, with no flight. */
const structure = (s) => `${s.id} ${s.alive} ${num(s.hp)} ${num(s.x)},${num(s.y)},${num(s.z)}`;

/** The sim as it stands, a line a thing. */
function state(sim) {
  const out = [`${sim.phase} ${num(sim.time)} ${sim.waveIndex} ${num(sim.score)}`, `player ${ship(sim.player)}`];
  for (const list of ['enemies', 'wing', 'freighters', 'capitals']) {
    for (const s of sim[list] ?? []) out.push(`${list} ${ship(s)}`);
  }
  for (const s of sim.structures ?? []) out.push(`structure ${structure(s)}`);
  for (const s of sim.standing) out.push(`standing ${s.stand.at} ${s.alive} ${dmg(s.dmg)}`);
  if (sim.crescent) out.push(`crescent ${ship(sim.crescent)} ${vec(sim.crescent.normal)} ${sim.crescent.beam?.phase} ${num(sim.crescent.beam?.next)}`);
  if (sim.station) out.push(`station ${ship(sim.station)}`);
  for (const d of sim.pack.drones) if (d.alive) out.push(`drone ${d.index} ${vec(d.pos)} ${vec(d.vel)} ${d.hits} ${d.target?.id}`);
  sim.projectiles.forEachActive((p) => out.push(`shot ${p.owner} ${vec(p.pos)} ${vec(p.vel)} ${num(p.life)}`));
  sim.ordnance.forEachActive((p) => out.push(`ordnance ${p.kind} ${p.owner} ${vec(p.pos)} ${vec(p.vel)} ${num(p.life)}`));
  return out;
}

/** An event in full: every field, numbers to the last bit; a ship it names by its id. */
function written(value, depth = 0) {
  if (typeof value === 'number') return num(value);
  if (value === null || typeof value !== 'object') return String(value);
  if (depth > 0 && value.flight) return `#${value.id}`;
  if (depth > 3) return '…';
  const keys = Object.keys(value).filter((key) => depth > 0 || !ignored.has(`${value.type}.${key}`));
  return `{${keys.map((key) => `${key}:${written(value[key], depth + 1)}`).join(' ')}}`;
}

const root = fileURLToPath(new URL('../..', import.meta.url));
const [here, there] = await Promise.all([load(root), other && load(resolve(other))]);
const saved = []; // --save's lines
let differing = 0, flown = 0;
const roles = new Set(); // every kind of ship that was in a fight, to read the coverage by
for (const [name, make, least] of SCENARIOS) {
  if (!name.includes(filter)) continue;
  let landed = 0, different = null, steps = 0, events = 0, most = 0;
  for (let seed = 1; seed <= SEEDS && !different; seed++) {
    const kits = save ? [here] : [here, there], hash = createHash('sha256'), mark = (at) => saved.push(`${name} seed ${seed} ${at} ${hash.copy().digest('hex').slice(0, 16)}`);
    const sims = kits.map((k) => make(k, seed));
    if (!sims.every(Boolean)) { different = `seed ${seed}: this attack never fills`; break; }
    const ends = name.startsWith('front line') || name.startsWith('bloom on Cairn'), flownBefore = steps;
    // Every other seed you can be hurt and shot down.
    for (const sim of sims) sim.invincible = seed % 2 === 1;
    for (let i = 0; i < Math.max(SECONDS, least) / here.simkit.DT; i++) {
      const [a, b] = sims.map((sim, j) => {
        sim.step(kits[j].simkit.DT, (sim.benchPilot ?? kits[j].bosskit.pilot)(sim));
        const evs = sim.drainEvents().filter((ev) => !ignored.has(ev.type)), got = evs.map((ev) => `event ${written(ev)}`);
        events += j === 0 ? got.length : 0;
        landed += evs.filter((ev) => ev.type === 'landed').length;
        return [...state(sim), ...got];
      });
      steps++;
      most = Math.max(most, sims[0].enemies.length + sims[0].wing.length);
      for (const e of sims[0].enemies) roles.add(e.role);
      const done = ends && (sims[0].groundFight?.over || sims[0].baseFight?.over || !sims[0].player.alive);
      if (save) {
        hash.update(`${a.join('\n')}\n`);
        if ((i + 1) % 600 === 0) mark(`step ${i + 1}`);
        if (done) break;
        continue;
      }
      let at = a.findIndex((line, n) => line !== b[n]);
      if (at < 0 && b.length > a.length) at = a.length;
      if (at >= 0) {
        different = `seed ${seed}, step ${i}\n  here  ${a[at]}\n  there ${b[at]}`;
        break;
      }
      if (done) break;
    }
    if (save) mark(`end ${steps - flownBefore} steps, ${sims[0].groundFight?.over ?? sims[0].baseFight?.over ?? '-'}`);
  }
  flown++;
  if (name.startsWith('landing') && !landed) throw new Error(`${name}: nobody landed`);
  if (different) differing++;
  console.log(different ? `DIFFERS ${name}: ${different}` : `${save ? 'saved  ' : 'same   '} ${name}: ${steps} steps, ${events} events, up to ${most} ships${landed ? `, ${landed / 2} landings` : ''}`);
}
console.log(`ships seen: ${[...roles].sort().join(' ')}`);
if (save) writeFileSync(save, `${saved.join('\n')}\n`);
console.log(`${flown - differing} of ${flown} scenarios ${save ? 'saved' : 'the same'}`);
process.exit(differing || !flown ? 1 : 0);
