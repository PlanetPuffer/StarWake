// Scratch: do the game's enemies fly inside a dead ship without sticking? The player is led to and fro along the line
// through it (invincible, never firing), the sector's waves after them. Per enemy second: inside its outline, stuck there
// (under 10 units moved in 3 s), how often a wall broke them, and the milliseconds a sim step costs, against the same flight in open space.
//   node tests/tools/try/wreckflight.mjs [--seeds 6] [--sectors 4,8,12] [--seconds 150] [--none]
import { performance } from 'node:perf_hooks';
import { Quaternion, Vector3 } from 'three';
import { DT } from '../../simkit.js';
import { squadronSim } from '../../handskit.js';
import { mergeLoadout } from '../../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../../src/sim/run.js';
import { fillTerritory } from '../../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../../src/sim/tuning.js';
import { createSim } from '../../../src/sim/world.js';
import { createCapital } from '../../../src/sim/capital.js';
import { buildGuide } from '../../../src/sim/wreckguide.js';
import { deadShip } from '../../../src/gen/deadshipplan.js';
import { hullGap, toLocal } from '../../../src/sim/boss.js';
import { seedFor } from '../../../src/gen/scene.js';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const ENV = opt('env', 'belt');
const SECONDS = +opt('seconds', 150), NONE = args.includes('--none'), SPEED = +opt('speed', 70);
const total = {};
for (const number of opt('sectors', '4,8,12').split(',').map(Number)) {
  let foeS = 0, inS = 0, stuckS = 0, held = 0, wallHull = 0, walls = 0,  spawned = 0, ms = 0, steps = 0, worst = 0, chase = 0, playerIn = 0, shotsIn = 0; const byRole = {}, logs = [], how = {};
  for (let seed = 1; seed <= +opt('seeds', 6); seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], []), sector: number, boss: 'carrier', planet: false, twist: null, capital: null, battle: null, territory: fillTerritory(seed % 2 ? 'rival1' : 'open', 'compact', 'hegemony'), mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor(ENV, seed * 97) };
    const sim = createSim({ ...sectorOptions(run), ship: squadronSim({ side: 'compact', number, wing: 0, level: 3, seed }).ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: { id: 'pulse', level: 3 }, secondaries: [], shield: { id: 'standard', level: 3 }, modules: [] }) });
    const plan = deadShip(seed), at = new Vector3(0, 0, -600), q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.7);
    const cap = { ...createCapital(9999, plan, at, q, 'compact'), arrival: 0 };
    if (!NONE) sim.derelict = cap;
    if (args.includes('--guide')) { const t0 = performance.now(); sim.guide = buildGuide(cap); if (seed === 1) console.log('guide of', sim.guide.world.length, 'points made in', (performance.now() - t0).toFixed(0), 'ms'); }
    for (const a of [...sim.asteroids, ...sim.hulks]) if (a.pos && a.pos.distanceTo(at) < plan.length / 2 + 80) a.alive = false; // its field is cleared round it
    const line = plan.line.map((v) => v.clone().applyQuaternion(q).add(at)), p = sim.player; sim.invincible = true; sim.crashLog = [];
    const f = p.flight; f.position.copy(line[0]); f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), line[1].clone().sub(line[0]).normalize());
    const hist = new Map(), hullOf = new Map(); let leg = 1, way = 1; const local = new Vector3();
    for (let i = 0; i < SECONDS / DT; i++) {
      // the player is moved along the line, not flown: what is asked is how the others do
      let left = SPEED * DT; while (left > 0) { const d = f.position.distanceTo(line[leg]); if (d > left) { const dir = line[leg].clone().sub(f.position).normalize(); f.position.addScaledVector(dir, left); f.velocity.copy(dir).multiplyScalar(SPEED); f.quaternion.slerp(new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), dir), 0.08); left = 0; } else { f.position.copy(line[leg]); left -= d; if (leg + way < 0 || leg + way >= line.length) way = -way; leg += way; } }
      const keep = f.position.clone();
      const t = performance.now(); sim.step(DT, { aimDir: new Vector3(0, 0, -1).applyQuaternion(f.quaternion), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, brake: false, fire: false, secondary: false, select: null, emptySlot: null, modules: [], ability: false }); const took = performance.now() - t;
      if (i > 120) { ms += took; steps++; worst = Math.max(worst, took); }
      f.position.copy(keep);
      const evs = sim.drainEvents();
      for (const e of hist.keys()) if (!e.alive && !e.counted) { e.counted = true; walls++; { const near = (e.lastPos ?? f.position).distanceTo(f.position) < 30, crashed = sim.crashLog.lastDead?.has(e.id); const k = crashed ? 'wall' : near ? 'on you' : 'other'; how[k] = (how[k] ?? 0) + 1; if (args.includes('--log')) console.log('   ', e.role, k, sim.why?.get(e.id) ?? '-', 'gap', hullGap(cap, e.lastPos ?? f.position).toFixed(0), e.ai?.toward ? 'led' : 'free'); } byRole[e.role] = (byRole[e.role] ?? 0) + 1; }
      const pin = hullGap(cap, f.position) < 90; playerIn += pin ? DT : 0;
      for (const e of sim.enemies) {
        if (e.friendly || e.mount || e.arrival > 0) continue;
        if (!hist.has(e)) { hist.set(e, []); spawned++; hullOf.set(e, e.dmg.hull); }
        const h = hist.get(e);
        if (!e.alive) continue;
        if (args.includes('--pin') && toLocal(cap, e.flight.position, local) && Math.abs(local.z) < 300 && Math.abs(local.x) < 60 && Math.abs(local.y) < 40) { (e.pinned ??= e.flight.position.clone()); e.flight.position.copy(e.pinned); }
        const lost = hullOf.get(e) - e.dmg.hull; if (lost > 0) { wallHull += lost; } hullOf.set(e, e.dmg.hull); hist.last = null; (e.lastPos ??= new Vector3()).copy(e.flight.position);
        foeS += DT; toLocal(cap, e.flight.position, local);
        const inside = Math.abs(local.x) < 105 && Math.abs(local.y) < 80 && Math.abs(local.z) < plan.length / 2;
        if (inside) inS += DT; if (pin && e.flight.position.distanceTo(f.position) < 250) chase += DT;
        if (i % 15 === 0) { h.push(e.flight.position.clone()); if (h.length > 12) h.shift(); }
        if (inside && h.length === 12 && h[0].distanceTo(e.flight.position) < 10) { stuckS += DT; e.stuckFor = (e.stuckFor ?? 0) + DT; held = Math.max(held, e.stuckFor); total[e.role] = (total[e.role] ?? 0) + DT; } else e.stuckFor = 0;
      }
    }
    if (args.includes('--log')) logs.push(...sim.crashLog);
  }
  if (logs.length) { const by = {}; for (const [r, i, v, , how] of logs) { const k = `${r} ${how}`; const b = by[k] ??= [0, 0, 0]; b[0]++; b[1] += i; b[2] += v; } console.log(logs.length, 'crashes; role and how: number, mean impact, mean speed', JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, [n, a, b]]) => [k, [n, Math.round(a / n), Math.round(b / n)]])))); }
  console.log(`${args.includes('--guide') ? 'guided ' : ''}s${number}${NONE ? ' open space' : ''}: ${spawned} enemies, ${foeS.toFixed(0)} enemy seconds, inside ${(100 * inS / foeS).toFixed(0)}% (${inS.toFixed(0)} s), near you while you are in it ${(100 * chase / foeS).toFixed(0)}%, stuck ${(100 * stuckS / Math.max(1, inS)).toFixed(1)}% of the time inside (longest ${held.toFixed(1)} s), died ${walls} (you never fire), by ${JSON.stringify(how)} ${JSON.stringify(byRole)}, step ${(ms / steps).toFixed(3)} ms, worst ${worst.toFixed(1)}`);
}
console.log('stuck by role', JSON.stringify(Object.fromEntries(Object.entries(total).map(([k, v]) => [k, +v.toFixed(1)]))));
