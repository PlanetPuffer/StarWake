// Scratch: a jump trap flown by scripted hands: a sector's first wave arriving as an ambush round a Snare 650 ahead, in a bare corner of an ordinary field. Seconds to the last claw, to the last ship, what it cost.
//   node tests/tools/try/trapfight.mjs [--sectors 4,8,12] [--hands average,good] [--seeds 8] [--hull 300] [--first ships|claws|near] [--side compact] [--kind rival1]
import { DT } from '../../simkit.js';
import { HANDS, shooter, squadronSim } from '../../handskit.js';
import { mergeLoadout } from '../../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../../src/sim/run.js';
import { fillTerritory } from '../../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../../src/sim/tuning.js';
import { createSim } from '../../../src/sim/world.js';
import { hullAvoidance } from '../../../src/sim/capital.js';
import { seedFor } from '../../../src/gen/scene.js';
import { Quaternion, Vector3 } from 'three';
const _push = new Vector3(), EYES = opt0('eyes', 1);
function opt0(n, d) { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : +process.argv[i + 1]; }
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; }, list = (n, d) => opt(n, d).split(',');
const ENV = opt('env', 'belt');
const SEEDS = +opt('seeds', 8), HULL = +opt('hull', 300), DIST = +opt('dist', 650), mid = (a) => (a.length ? a.sort((x, y) => x - y)[a.length >> 1] : NaN);
function fly(number, hands, seed, first, side, kind) {
  const level = HANDS[hands].level, item = (id) => ({ id, level });
  const run = { ...createRun(seed, [], 'wayfarer', side, {}, 0, [], []), sector: number, boss: 'carrier', planet: false, twist: 'ambush', capital: null, battle: null, territory: fillTerritory(kind, side, side === 'compact' ? 'hegemony' : 'compact'), mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor(ENV, seed * 97) };
  const sim = createSim({ ...sectorOptions(run), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
  const p = sim.player, f = p.flight, fwd = new Vector3(0, 0, -1).applyQuaternion(f.quaternion);
  const q = f.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI + 0.6));
  const cap = DIST ? sim.warpCapital(f.position.clone().addScaledVector(fwd, DIST), q, 'snare', { parts: true, arrived: true }) : null;
  if (cap) { cap.holding = true; for (const c of cap.parts) c.dmg.hull = c.dmg.hullMax = HULL * sim.difficulty.hull; }
  const pilot = shooter(HANDS[hands], seed, { hunts: true }), claws = cap?.parts ?? [];
  let later = false, tClaws = null, tShips = null, hurt = 0, was = p.dmg.hull + p.dmg.shield, idle = 0;
  for (let i = 0; i < 400 / DT && p.alive && (tClaws === null || tShips === null); i++) {
    const ships = sim.enemies.filter((e) => e.alive && !e.friendly && e.mount?.host !== cap), busy = ships.length;
    // the hand takes the nearest thing that can be hit; what it is told to leave for later is hidden from it for the step
    const hide = first === 'ships' && (busy || sim.waveIndex < 0 || sim.time < 6) ? claws : first === 'claws' && claws.some((c) => c.alive) ? ships : [];
    const arr = hide.map((e) => e.friendly); for (const e of hide) e.friendly = true;
    const c = pilot(sim); hide.forEach((e, k) => { e.friendly = arr[k]; });
    // a wall is steered round, as anyone with eyes would: the push the AI pilots feel, 1.2 s ahead
    if (EYES && cap && c.aimDir && hullAvoidance(p, cap, 1.2, 14, 1.6, _push.set(0, 0, 0)).lengthSq() > 0.02) { c.aimDir.add(_push).normalize(); c.fire &&= _push.length() < 0.8; }
    sim.step(DT, c); sim.drainEvents();
    if (sim.phase === 'breather') sim.phaseTimer = 1e9; // the trap has one wave: the sector's others wait behind it
    later ||= sim.waveIndex > 0 || sim.phase === 'boss';
    const now = p.dmg.hull + p.dmg.shield; if (now < was) hurt += was - now; was = now;
    if (tClaws === null && claws.every((x) => !x.alive)) tClaws = sim.time;
    if (tShips === null && sim.phase !== 'arrive' && sim.phase !== 'wave') tShips = sim.time;
  }
  return { later, died: !p.alive, tClaws, tShips, hurt, eh: p.dmg.hullMax + p.dmg.shieldMax, at: sim.time, hull: p.dmg.hull / p.dmg.hullMax };
}
console.log(`holder ${DIST ? `${DIST} ahead, ${HULL} a claw` : 'none'}, eyes ${EYES}, ${ENV}, ${SEEDS} seeds`);
for (const side of list('side', 'compact')) for (const kind of list('kind', 'rival1')) for (const number of list('sectors', '4,8,12').map(Number)) for (const hands of list('hands', 'average,good')) for (const first of list('first', 'near')) {
  const r = Array.from({ length: SEEDS }, (_, i) => fly(number, hands, i + 1, first, side, kind));
  const end = r.filter((x) => !x.died && x.tClaws !== null && x.tShips !== null);
  if (r.some((x) => x.later)) throw new Error('a later wave came');
  console.log(`${side} ${kind} s${number} ${hands} ${first} first: died ${r.filter((x) => x.died).length}/${SEEDS} (at ${r.filter((x) => x.died).map((x) => x.at.toFixed(0)).join(',') || '-'} s), gate (last claw) ${mid(r.filter((x) => x.tClaws !== null).map((x) => x.tClaws)).toFixed(0)} s, ships gone ${mid(r.filter((x) => x.tShips !== null).map((x) => x.tShips)).toFixed(0)} s, both ${mid(end.map((x) => Math.max(x.tClaws, x.tShips))).toFixed(0)} s, taken ${(100 * mid(r.map((x) => x.hurt / x.eh))).toFixed(0)}% of hull and shield, hull left ${(100 * mid(r.map((x) => (x.died ? 0 : x.hull)))).toFixed(0)}%`);
}
