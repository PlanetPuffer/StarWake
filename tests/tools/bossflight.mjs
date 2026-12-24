// How a boss flies and what its beam and guns do while it does: each phase held for 90 s in open space (the boss unhurt
// at the top of the phase's band, a stock Wayfarer that never dies) against three pilots who never dodge:
//   stays   nose on the boss, closing to 350 and easing inside it (the presence survey's "pilot who stays on it")
//   still   sits where it began
//   circles round the boss at cruise, 400 off
// For each, over three seeds: how much of the time its flank is on you (you within 45° of straight off its side), its
// speed (the slowest twentieth, the mean, the fastest twentieth), how fast its nose turns (degrees a second, mean),
// how far round you it goes a minute, the gap it comes to at the nearest, its lance's passes a minute and the share of
// them that hit, its batteries' bolts fired a minute, and the hull you lose a minute. With its turrets shot away, a
// further `batt. hits` column: the bolts that landed a minute, all of them a battery's (for a dreadnought).
//
//   node tests/tools/bossflight.mjs [<boss> …] [--src <folder>] [--track <file.svg>] [--phase N] [--seed N]
//
// `--src` is another checkout's `src`, to compare. `--track` draws the first boss's first 90 s of one seed seen from
// above (boss and `stays` pilot, a tick along the boss's nose every 3 s, its path coloured by speed, red slow to green
// fast) and stops.
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), bosses = [], opts = {};
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) bosses.push(args[i]);
  else opts[args[i].slice(2)] = args[++i];
}
if (!bosses.length) bosses.push('dreadnought');
const src = resolve(opts.src ?? join(import.meta.dirname, '../../src'));
const load = (path) => import(pathToFileURL(join(src, path)));
const { Vector3 } = await import('three');
const { createSim } = await load('sim/world.js');
const { BOSS_PHASES, shipGap } = await load('sim/boss.js');
const { forwardOf, upOf } = await load('sim/flight.js');
const { difficulty } = await load('sim/run.js');
const { mergeLoadout } = await load('sim/loadout.js');

const DT = 1 / 60, SECONDS = 90, SEEDS = [1, 2, 3], DEEP = 1e6;
const SIDE_ON = Math.cos(Math.PI / 4), DEG = 180 / Math.PI;

const flyAt = (sim, dir, throttle) => ({ aimDir: dir, aimUp: upOf(sim.player.flight.quaternion, new Vector3()), throttle, boost: false, fire: false, secondary: false, select: null });
const PILOTS = {
  stays(sim, boss) {
    const to = boss.flight.position.clone().sub(sim.player.flight.position), d = to.length();
    return flyAt(sim, to.divideScalar(d), d > 350 ? 1 : -1);
  },
  still(sim) {
    sim.player.flight.velocity.set(0, 0, 0);
    return flyAt(sim, forwardOf(sim.player.flight.quaternion, new Vector3()), -1);
  },
  circles(sim, boss) {
    const out = sim.player.flight.position.clone().sub(boss.flight.position), d = out.length();
    out.divideScalar(d);
    return flyAt(sim, new Vector3(0.3, 1, 0.2).normalize().cross(out).normalize().addScaledVector(out, (400 - d) / 100).normalize(), 1);
  },
};

/** One fight: what it did (see the header). `each(sim, boss, i)` watches. */
function fly(role, phase, pilot, seed, { noTurrets = false, each = null } = {}) {
  const sim = createSim({ seed, environment: 'belt', bare: {}, loadout: mergeLoadout({}), raiders: 'rogue' });
  sim.difficulty = difficulty(1);
  sim.invincible = false;
  const boss = sim.spawnBoss(new Vector3(0, 0, -420), role);
  boss.arrival = 0;
  for (const p of boss.parts) p.arrival = 0;
  if (noTurrets) for (const p of boss.parts) if (p.role === 'turret') p.alive = false;
  const d = sim.player.dmg, id = sim.player.id, f = boss.flight, me = sim.player.flight;
  d.hull = d.hullMax = DEEP;
  const speeds = [], nose = forwardOf(f.quaternion, new Vector3()), was = new Vector3(), to = new Vector3();
  was.copy(me.position).sub(f.position).normalize();
  const out = { sideOn: 0, turn: 0, round: 0, near: Infinity, passes: 0, hit: 0, fired: 0, hits: 0 };
  let beam = { mode: null, pass: 0, burned: 0 };
  for (let i = 0; i < SECONDS / DT; i++) {
    boss.dmg.hull = Math.min(boss.dmg.hull, boss.dmg.hullMax * BOSS_PHASES[role][phase - 1].at);
    boss.phase = phase;
    for (const p of boss.parts) if (p.mount.stage && p.mount.stage < phase) p.alive = false; // what guarded the stages before is gone
    sim.step(DT, PILOTS[pilot](sim, boss));
    const batteries = new Set(boss.parts.filter((p) => p.role === 'broadside').map((p) => p.id));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'shot' && batteries.has(ev.id)) out.fired++;
      if (ev.type === 'hit' && ev.targetId === id) out.hits++;
    }
    const b = boss.ai.beam;
    if (b) {
      const burned = b.burned.filter(Boolean).length;
      if (b.mode === 'sweep') {
        const fresh = beam.mode !== 'sweep' || b.pass !== beam.pass;
        if (fresh) out.passes++;
        if (burned > 0 && (fresh || beam.burned === 0)) { out.hit++; out.hits -= burned; }
      }
      beam = { mode: b.mode, pass: b.pass, burned };
    }
    speeds.push(f.velocity.length());
    const now = forwardOf(f.quaternion, new Vector3());
    out.turn += now.angleTo(nose) * DEG;
    nose.copy(now);
    to.copy(me.position).sub(f.position).normalize();
    out.round += to.angleTo(was) * DEG;
    was.copy(to);
    if (Math.abs(now.dot(to)) < SIDE_ON) out.sideOn += DT;
    out.near = Math.min(out.near, shipGap(boss, me.position, 1));
    each?.(sim, boss, i);
  }
  speeds.sort((a, b) => a - b);
  const perMinute = 60 / SECONDS;
  return {
    sideOn: (100 * out.sideOn) / SECONDS, low: speeds[Math.floor(speeds.length / 20)], mean: speeds.reduce((a, b) => a + b, 0) / speeds.length,
    high: speeds[Math.floor((19 * speeds.length) / 20)], turn: out.turn / SECONDS, round: out.round * perMinute, near: out.near,
    passes: out.passes * perMinute, hit: out.hit * perMinute, fired: out.fired * perMinute, hits: out.hits * perMinute, hull: (DEEP - d.hull) * perMinute,
  };
}

const average = (runs) => Object.fromEntries(Object.keys(runs[0]).map((k) => [k, k === 'near' ? Math.min(...runs.map((r) => r[k])) : runs.reduce((n, r) => n + r[k], 0) / runs.length]));

/** The first 90 s of `role` in `phase` seen from above, as an SVG: x across, z down. */
function track(role, phase, seed) {
  const boss = [], me = [];
  fly(role, phase, 'stays', seed, {
    each(sim, b, i) {
      if (i % 15) return;
      const n = forwardOf(b.flight.quaternion, new Vector3());
      boss.push({ x: b.flight.position.x, z: b.flight.position.z, nx: n.x, nz: n.z, v: b.flight.velocity.length(), beam: b.ai.beam?.mode ?? 'idle', t: i * DT });
      me.push({ x: sim.player.flight.position.x, z: sim.player.flight.position.z });
    },
  });
  const all = [...boss, ...me], xs = all.map((p) => p.x), zs = all.map((p) => p.z);
  const min = [Math.min(...xs) - 90, Math.min(...zs) - 90], size = Math.max(Math.max(...xs) - min[0], Math.max(...zs) - min[1]) + 90;
  const top = Math.max(...boss.map((p) => p.v));
  const s = 1000 / size, X = (x) => ((x - min[0]) * s).toFixed(1), Z = (z) => ((z - min[1]) * s).toFixed(1);
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><rect width="1000" height="1000" fill="#0b0e14"/>`,
    `<polyline fill="none" stroke="#5b8def" stroke-width="1.5" points="${me.map((p) => `${X(p.x)},${Z(p.z)}`).join(' ')}"/>`];
  for (let k = 1; k < boss.length; k++) {
    const a = boss[k - 1], b = boss[k];
    parts.push(`<line x1="${X(a.x)}" y1="${Z(a.z)}" x2="${X(b.x)}" y2="${Z(b.z)}" stroke="hsl(${Math.round((120 * b.v) / top)},80%,55%)" stroke-width="${b.beam === 'idle' ? 3 : 8}"/>`);
  }
  boss.forEach((p, k) => {
    if (k % 12) return;
    parts.push(`<line x1="${X(p.x)}" y1="${Z(p.z)}" x2="${X(p.x + p.nx * 45)}" y2="${Z(p.z + p.nz * 45)}" stroke="#fff" stroke-width="2"/><circle cx="${X(p.x)}" cy="${Z(p.z)}" r="4" fill="#fff"/>`,
      `<text x="${X(p.x)}" y="${Z(p.z)}" dx="6" dy="-6" fill="#ccc" font-size="13" font-family="sans-serif">${p.t.toFixed(0)}s</text>`,
      `<circle cx="${X(me[k].x)}" cy="${Z(me[k].z)}" r="3" fill="#5b8def"/><text x="${X(me[k].x)}" y="${Z(me[k].z)}" dx="5" dy="4" fill="#5b8def" font-size="11" font-family="sans-serif">${p.t.toFixed(0)}</text>`);
  });
  parts.push(`<text x="12" y="24" fill="#fff" font-size="16" font-family="sans-serif">${role}, phase ${phase}, from above. Boss: red slow to green ${top.toFixed(0)}, thick while its lance charges and sweeps; white tick its nose. Blue: the pilot.</text>`,
    `<line x1="20" y1="975" x2="${20 + 200 * s}" y2="975" stroke="#fff" stroke-width="2"/><text x="20" y="968" fill="#fff" font-size="13" font-family="sans-serif">200 units</text></svg>`);
  return parts.join('\n');
}

const phases = opts.phase ? [Number(opts.phase)] : [1, 2, 3];
if (opts.track) {
  writeFileSync(opts.track, track(bosses[0], phases[0], Number(opts.seed ?? 1)));
  console.log(opts.track);
} else {
  const head = ['side-on%', 'slow', 'mean', 'fast', 'turn°/s', 'round°/min', 'nearest', 'passes/min', 'hit%', 'bolts/min', 'hull/min', 'batt.hits'];
  console.log(`${'boss phase pilot'.padEnd(26)}${head.map((h) => h.padStart(11)).join('')}`);
  for (const role of bosses) {
    for (const phase of phases) for (const pilot of Object.keys(PILOTS)) {
      const r = average(SEEDS.map((seed) => fly(role, phase, pilot, seed)));
      const bare = average(SEEDS.map((seed) => fly(role, phase, pilot, seed, { noTurrets: true })));
      const cells = [r.sideOn.toFixed(0), r.low.toFixed(0), r.mean.toFixed(0), r.high.toFixed(0), r.turn.toFixed(1), r.round.toFixed(0), r.near.toFixed(0),
        r.passes.toFixed(1), r.passes ? ((100 * r.hit) / r.passes).toFixed(0) : '-', r.fired.toFixed(0), r.hull.toFixed(0), bare.hits.toFixed(1)];
      console.log(`${`${role} ${phase} ${pilot}`.padEnd(26)}${cells.map((c) => c.padStart(11)).join('')}`);
    }
  }
}
