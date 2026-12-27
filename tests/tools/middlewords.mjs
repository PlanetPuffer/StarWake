// How often, and for how long, there are words in the middle of the screen (messages in flight design, Part 2): seeded
// runs played without a screen, an ordinary sector, a boss sector, a fleet battle, a capital raid and a planet's ground,
// the card and the warnings under the sight read off the HUD's own pieces, by message.
//
//   node tests/tools/middlewords.mjs [--seeds n] [--scenes ordinary,boss,fleet,raid,planet] [--root <checkout>]
//
// `--root` is another checkout (its own src and kits), to compare before and after. The pilot never dies. In a sector it is
// handskit's average hand; over a fleet battle and a raid it flies at the next part to break and shoots it. A person
// meets more locks and missiles or fewer: compare builds with each other. About a minute a seed.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i += 2) opts[args[i].slice(2)] = args[i + 1];
const root = resolve(opts.root ?? join(import.meta.dirname, '../..'));
const load = (path) => import(pathToFileURL(join(root, path)));
const seeds = Number(opts.seeds ?? 2);
const scenes = (opts.scenes ?? 'ordinary,boss,fleet,raid,planet').split(',');

const { createBoard, messageFor, arrivalMessage, latchWarning, launchWarning } = await load('src/ui/messages.js');
const hud = await load('src/ui/hud.js');
const { createSim } = await load('src/sim/world.js'), { createRun, sectorOptions } = await load('src/sim/run.js');
const { shipStats, startingProgress, trackIds } = await load('src/sim/progress.js');
const { mergeLoadout } = await load('src/sim/loadout.js'), { TUNING_DEFAULTS } = await load('src/sim/tuning.js');
const { fillTerritory } = await load('src/sim/territory.js'), { nextPart } = await load('src/sim/battlenext.js');
const { targetable } = await load('src/sim/ai.js');
const { HANDS, shooter } = await load('tests/handskit.js'), { DT, controls } = await load('tests/simkit.js');
const { battleSector, capitalsOf } = await load('tests/battlekit.js'), { raidSector } = await load('tests/capitalkit.js');

const SIDE = 'compact', LIMIT = 8 * 60, AFTER = 6; // seconds: a scene's longest, and how long it is watched once won

/** A lone ship's sector with `over` on its run. */
function sector(seed, over) {
  const tracks = Object.fromEntries(trackIds('wayfarer').map((t) => [t, 3])), start = startingProgress(seed);
  const ship = shipStats({ ...start, side: SIDE, fleet: { ...start.fleet, wayfarer: { secondarySlots: 1, moduleSlots: 1, tracks } } }, 'wayfarer');
  const run = { ...createRun(seed, [], 'wayfarer', SIDE), boss: null, planet: false, twist: null, mix: Object.freeze({ kind: 'solo' }), territory: fillTerritory('rival1', SIDE, 'hegemony'), ...over };
  const item = (id) => ({ id, level: 3 });
  return createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}

const _at = new Vector3(), _out = new Vector3();
/** A pilot who flies at what `pick(sim)` says to break next and puts 40 damage a second on it, from just off it. */
function breaker(pick) {
  const where = new Vector3();
  let shot = 0, started = false;
  return (sim) => {
    const me = sim.player.flight;
    if (sim.opening || sim.player.landing) return controls(sim);
    if (!started) where.copy(me.position);
    started = true;
    const p = pick(sim);
    if (p) {
      _out.copy(p.mount.up).applyQuaternion(p.mount.host.flight.quaternion);
      where.add(_at.copy(_out).multiplyScalar(200).add(p.flight.position).sub(where).clampLength(0, 90 * DT));
      if ((shot -= DT) <= 0 && where.distanceTo(p.flight.position) < 320) {
        sim.projectiles.spawn({ pos: _out.clone().multiplyScalar(p.radius + 4).add(p.flight.position), vel: _out.clone().multiplyScalar(-400), damage: 10, owner: 'player', life: 1, radius: 0.6 });
        shot = 0.25;
      }
    }
    me.position.copy(where);
    me.velocity.set(0, 0, 0);
    return controls(sim);
  };
}

let next = null;
const SCENES = {
  ordinary: (seed) => [sector(seed, { sector: 6 }), shooter(HANDS.average, seed, { hunts: true })],
  boss: (seed) => [sector(seed, { sector: 8, boss: ['dreadnought', 'carrier'][(seed - 1) % 2] }), shooter(HANDS.average, seed, { hunts: true })],
  fleet: (seed) => [battleSector({ seed, side: SIDE, rival: 'hegemony' }), breaker((sim) => {
    const theirs = sim.capitals.length === 2 && capitalsOf(sim).theirs;
    return (next = theirs && !sim.battleOver ? nextPart(theirs, sim.player.flight.position, next) : null);
  })],
  raid: (seed) => [raidSector(seed), breaker((sim) => {
    const cap = sim.capitals[0];
    return cap && !sim.raidStatus?.()?.crippled ? (next = nextPart(cap, sim.player.flight.position, next)) : null;
  })],
  planet: (seed) => [sector(seed, { sector: 6, planet: true, leg: 'surface' }), shooter(HANDS.average, seed, { hunts: true })],
};

/** The words in the middle now, each by its message: the card, a note under the sight and what the ship itself warns of. */
function middle(sim, board) {
  const said = [];
  if (board.centre) said.push(board.centre.head.replace(/^SECTOR \d+$/, 'SECTOR n'));
  for (const r of board.reticle ?? []) said.push(r.key === 'refused' ? 'ability refused' : r.key === 'shielded' ? 'SHIELDED (dome)' : r.text);
  if (hud.lockWarning(sim)) said.push('LOCK');
  const missile = hud.missileWarning(hud.alarming(hud.incomingMissiles(sim)));
  if (missile) said.push(missile.split(/[ ×]/)[0]);
  if (hud.broadsideWarning(sim)) said.push('BROADSIDE');
  if (hud.tractorWarning(sim)) said.push('TRACTOR LOCK');
  if (sim.player.alive && latchWarning(sim)) said.push('LEECH / RIDER');
  if (board.reticle && sim.player.alive && launchWarning(sim)) said.push('FIRE TO LAUNCH'); // under the sight only where the reticle still takes words
  return said;
}

function play(scene, seed) {
  next = null;
  const [sim, pilot] = SCENES[scene](seed), board = createBoard(), by = new Map();
  sim.invincible = true;
  board.show(arrivalMessage(sim, scene === 'fleet' || scene === 'raid'));
  let any = 0, times = 0, t = 0, won = null, before = new Set();
  for (; t < LIMIT && !(won !== null && t > won + AFTER); t += DT) {
    sim.step(DT, pilot(sim));
    for (const ev of sim.drainEvents()) {
      board.show(messageFor(ev, sim));
      if (['sectorClear', 'battleOver', 'capitalCrippled'].includes(ev.type)) won ??= t;
    }
    board.step(DT);
    const now = new Set(middle(sim, board));
    if (now.size > 0) any += DT;
    for (const what of now) {
      const m = by.get(what) ?? by.set(what, { seconds: 0, times: 0 }).get(what);
      m.seconds += DT;
      if (!before.has(what)) { m.times++; times++; }
    }
    before = now;
  }
  return { by, any, times, seconds: t, won: won !== null };
}

for (const scene of scenes) {
  const runs = Array.from({ length: seeds }, (_, i) => play(scene, i + 1));
  const minutes = runs.reduce((n, r) => n + r.seconds, 0) / 60, a = (x) => (x / minutes).toFixed(1);
  console.log(`\n${scene}: ${a(runs.reduce((n, r) => n + r.any, 0))} s a minute with words in the middle, ${a(runs.reduce((n, r) => n + r.times, 0))} times a minute (${minutes.toFixed(1)} min, won ${runs.filter((r) => r.won).length}/${seeds})`);
  const total = new Map();
  for (const r of runs) for (const [what, m] of r.by) {
    const sum = total.get(what) ?? total.set(what, { seconds: 0, times: 0 }).get(what);
    sum.seconds += m.seconds;
    sum.times += m.times;
  }
  for (const [what, m] of [...total].sort((x, y) => y[1].seconds - x[1].seconds)) console.log(`  ${what.padEnd(22)} ${a(m.seconds).padStart(5)} s/min  ${a(m.times).padStart(4)} /min`);
}
