// The Swarm prototype flown in the real sim: how long it lasts, what it lands on you, and what its step costs.
//   node docs/mockups/swarm/fights.mjs times [--sectors 5,8,12] [--seeds n] [--loadout a,b] [--set '{"command":{"hull":300}}']
//   node docs/mockups/swarm/fights.mjs taken [--sectors 5,8,12] [--seeds n]     what it lands a minute, shape by shape, on scripted hands
//   node docs/mockups/swarm/fights.mjs cost  [--drones 180,240,300]             milliseconds a step, beside the prism's fight
//   node docs/mockups/swarm/fights.mjs guns                                    drones each gun takes down in six seconds of the wall
//   node docs/mockups/swarm/fights.mjs same                                    one seed twice: is it the same fight
// `times` uses the boss tests' own scripted pilot and loadouts (tests/bosstimekit.js), the Swarm standing in for a boss.
import { Vector3 } from 'three';
import * as world from '../../../src/sim/world.js';
import * as boss from '../../../src/sim/boss.js';
import * as ai from '../../../src/sim/ai.js';
import * as run from '../../../src/sim/run.js';
import * as loadout from '../../../src/sim/loadout.js';
import * as progress from '../../../src/sim/progress.js';
import * as guns from '../../../src/sim/guns.js';
import * as flight from '../../../src/sim/flight.js';
import * as tuning from '../../../src/sim/tuning.js';
import { LIGHTER, LOADOUTS, bossFights } from '../../../tests/bosstimekit.js';
import { SWARM, createSwarm, droneCount } from './swarm.js';

const [what = 'times', ...rest] = process.argv.slice(2), o = { sectors: '5,8,12', seeds: '3', set: '{}' };
for (let i = 0; i < rest.length; i += 2) o[rest[i].slice(2)] = rest[i + 1];
const deep = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) deep(a[k], b[k]); else a[k] = b[k]; };
deep(SWARM, JSON.parse(o.set));
const sectors = o.sectors.split(',').map(Number), seeds = Number(o.seeds), DT = 1 / 60;
const mid = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

const _nose = new Vector3();
/** The sim with the Swarm in it: `spawnBoss` brings it, and what it gives back reads as a boss split into its three command drones. */
export function withSwarm(sim, { seed = 1, order = null } = {}) {
  const step = sim.step, drain = sim.drainEvents;
  let swarm = null, heard = [];
  sim.step = (dt, controls) => {
    step(dt, controls);
    const events = drain();
    heard.push(...events);
    if (swarm) { swarm.hear(events); swarm.step(dt); sync(); }
  };
  sim.drainEvents = () => { const out = heard; heard = []; return out; };
  const stand = { role: 'prism', on: -1, until: 0, alive: true, arrival: 0, radius: 40, hull: null, parts: [], split: null, flight: { position: new Vector3(), velocity: new Vector3() }, dmg: { hull: 0, shield: 0, staying: null } };
  function sync() {
    stand.alive = !swarm.done;
    // what to shoot with nobody lit: a drone near your nose and near you, the same one until it is gone
    const p = sim.player.flight.position, nose = flight.forwardOf(sim.player.flight.quaternion, _nose);
    let best = Infinity, who = stand.on >= 0 && swarm.state[stand.on] === 1 && sim.time < stand.until ? stand.on : -1;
    if (who < 0) {
      for (let i = 0; i < swarm.N; i++) if (swarm.state[i] === 1) {
        const dx = swarm.px[i] - p.x, dy = swarm.py[i] - p.y, dz = swarm.pz[i] - p.z, d = Math.hypot(dx, dy, dz), score = Math.acos(Math.max(-1, Math.min(1, (dx * nose.x + dy * nose.y + dz * nose.z) / d))) + d / 500;
        if (score < best) { best = score; who = i; }
      }
      stand.on = who;
      stand.until = sim.time + 1;
    }
    if (who >= 0) { stand.flight.position.set(swarm.px[who], swarm.py[who], swarm.pz[who]); stand.flight.velocity.set(swarm.vx[who], swarm.vy[who], swarm.vz[who]); }
    stand.radius = 3;
    stand.dmg.hull = swarm.killed ? 1e6 - swarm.killed : 1e6;
  }
  sim.spawnBoss = () => {
    swarm = sim.swarm = createSwarm(sim, { seed, sector: sim.curve ?? 5, order });
    stand.parts = swarm.commands.map((c) => c.ship);
    stand.split = { shards: stand.parts };
    sync();
    return stand;
  };
  return sim;
}

if (what === 'times') {
  let sector = 5, seed = 1, sims = [];
  const wrapped = { ...world, createSim: (opts) => { const sim = withSwarm(world.createSim(opts), { seed }); sim.curve = sector; sims.push(sim); return sim; } };
  const { fight } = bossFights({ world: wrapped, boss: { ...boss, shipGap: (ship, p, k) => Math.max(120, boss.shipGap(ship, p, k)) }, ai, run, loadout, progress, guns, flight, tuning });
  const names = o.loadout ? o.loadout.split(',') : [...Object.keys(LOADOUTS), ...Object.keys(LIGHTER)];
  console.log(['sector'.padEnd(8), ...names.map((n) => n.padStart(13))].join(''));
  for (sector of sectors) {
    const cells = [], more = [], seen = [];
    for (const name of names) {
      const times = [], fell = [], taken = [], flown = [], kinds = [];
      for (seed = 1; seed <= seeds; seed++) {
        const r = fight('prism', name, { sector, seed, limit: 240 }), s = sims.at(-1).swarm;
        times.push(r.time); fell.push(s.killed); taken.push(r.taken);
        const attacks = s.log.map(([, shape]) => shape).filter((x) => x !== 'defend' && x !== 'loose');
        flown.push(attacks.length); kinds.push(new Set(attacks).size);
        sims = [];
      }
      cells.push(mid(times).toFixed(0).padStart(13));
      seen.push(`${mid(flown)} · ${mid(kinds)}`.padStart(13));
      more.push(`${mid(fell)} · ${mid(taken).toFixed(0)}`.padStart(13));
    }
    console.log([String(sector).padEnd(8), ...cells].join(''));
    console.log(['shot·hurt', ...more].join(''));
    console.log(['seen·of 5', ...seen].join(''));
  }
}

if (what === 'taken') {
  /** Scripted hands: `heedless` flies past on a line and never dodges; `heeds` knows each shape's answer and gives it, and shoots between. */
  const HANDS = {
    still: () => ({ aim: null, throttle: 0, boost: false }),
    heedless: (sim, s, mind) => { // flies at a steady pace, turning for the middle of it when it has gone by
      const f = sim.player.flight, to = s.bound.clone().sub(f.position);
      if (to.length() > 520) mind.dir = to.normalize();
      mind.dir ??= new Vector3(0, 0, -1);
      return { aim: mind.dir, throttle: 1, boost: false };
    },
    heeds: (sim, s, mind) => {
      const f = sim.player.flight, to = s.at.clone().sub(f.position), d = to.length();
      const side = new Vector3().crossVectors(to, new Vector3(0, 1, 0)).normalize();
      const lit = s.living().filter((c) => c.lit > 0).sort((a, b) => a.pos.distanceTo(f.position) - b.pos.distanceTo(f.position))[0];
      const aimAt = (p) => p.clone().sub(f.position).normalize();
      switch (s.shape) {
        case 'wall': { // the nearest gap in it, or its edge: stand behind that, and shoot what is before you meanwhile
          mind.spot = null;
          if (s.act === 'hold') {
            let best = Infinity;
            for (let x = -170; x <= 170; x += 14) for (let y = -80; y <= 80; y += 14) {
              const p = s.at.clone().addScaledVector(s.right, x).addScaledVector(s.up, y);
              let clear = Infinity;
              for (let i = 0; i < s.N; i++) if (s.state[i] === 1) { const q = Math.hypot((s.px[i] - s.at.x) * s.right.x + (s.py[i] - s.at.y) * s.right.y + (s.pz[i] - s.at.z) * s.right.z - x, (s.px[i] - s.at.x) * s.up.x + (s.py[i] - s.at.y) * s.up.y + (s.pz[i] - s.at.z) * s.up.z - y); if (q < clear) clear = q; }
              const off = p.sub(f.position), lat = Math.hypot(off.dot(s.right), off.dot(s.up));
              if (clear > 11 && lat < best) { best = lat; mind.spot = off.clone(); }
            }
          }
          if (mind.spot) { const lat = mind.spot.clone().addScaledVector(s.way, -mind.spot.dot(s.way)); return lat.length() > 9 ? { aim: lat.normalize().addScaledVector(s.way, -0.25).normalize(), throttle: 1, boost: lat.length() > 40 } : { aim: s.way.clone().negate(), throttle: 1, boost: true, fire: true }; }
          return { aim: aimAt(s.at), throttle: 0, boost: false, fire: true };
        }
        case 'guns': return { aim: (mind.w ??= side.clone()).applyAxisAngle(new Vector3(0, 1, 0), 0.012), throttle: 1, boost: Math.sin(sim.time * 1.6) > 0.2, fire: true };
        case 'run': return { aim: side.applyAxisAngle(new Vector3(1, 0, 0), sim.time * 0.8), throttle: 1, boost: true };
        case 'spear': return s.act === 'hold' && s.t > 0.9 ? { aim: (mind.dodge ??= side), throttle: 1, boost: true } : (mind.dodge = null, { aim: aimAt(lit?.pos ?? s.at), throttle: 0.4, boost: false, fire: true });
        case 'cage': return s.act === 'hold' ? { aim: (mind.out ??= f.velocity.clone().normalize()), throttle: 1, boost: true, fire: true } : (mind.out = null, { aim: aimAt(lit?.pos ?? s.at.clone().add(new Vector3(0, 0, -1))), throttle: 0.7, fire: true });
        default: return { aim: aimAt(lit?.pos ?? s.bound), throttle: d > 260 ? 1 : 0.2, boost: false, fire: true };
      }
    },
  };
  for (const sector of sectors) for (const hands of Object.keys(HANDS)) {
    const by = {};
    for (let seed = 1; seed <= seeds; seed++) for (const shape of ['wall', 'guns', 'run', 'spear', 'cage', 'defend', 'all']) {
      const sim = withSwarm(world.createSim({ seed, environment: 'belt', bare: {}, raiders: 'rogue' }), { seed, order: shape === 'all' || shape === 'defend' ? null : [shape] });
      sim.difficulty = run.difficulty(sector); sim.curve = sector; sim.invincible = false;
      sim.spawnBoss();
      const s = sim.swarm, d = sim.player.dmg, mind = {}, row = (by[shape] ??= { taken: 0, t: 0, n: 0, hits: 0 });
      d.hull = d.hullMax = 1e7; d.shield = d.shieldMax = 0;
      for (const c of s.commands) c.ship.dmg.hull = c.ship.dmg.hullMax = 1e7; // it never ends
      if (shape === 'defend') { s.step(DT); for (const c of s.commands) c.defended = true; s.begin('defend', s.commands[0]); }
      let held = 0;
      for (let i = 0; i < (shape === 'defend' ? 6.4 : 60) / DT; i++) {
        const c = HANDS[hands](sim, s, mind), f = sim.player.flight, was = d.hull;
        sim.step(DT, { aimDir: c.aim ?? flight.forwardOf(f.quaternion, new Vector3()), aimUp: flight.upOf(f.quaternion, new Vector3()), throttle: c.throttle * 2 - 1, boost: c.boost && Math.floor(sim.time / 2.4) % 2 === 0, fire: c.fire === true, modules: [], secondary: false, select: 0 });
        sim.drainEvents();
        held += DT;
        row.taken += was - d.hull;
      }
      row.t += held; row.hits += s.hits; row.n += s.log.length;
    }
    console.log(`sector ${sector} ${hands.padEnd(9)}`, Object.entries(by).map(([k, r]) => `${k} ${(60 * r.taken / r.t).toFixed(0)}`).join('  '), ' (hull a minute)');
  }
}

if (what === 'cost') {
  const { bossFight, benchInTurn } = await import('../../../tests/benchkit.js');
  /** The same sort of sector as the prism's fight (benchkit.js), the Swarm in its place, `n` drones strong. */
  const swarmFight = (n) => () => {
    const sim = world.createSim({ seed: 7, environment: 'belt', bare: {}, raiders: 'rogue' });
    sim.difficulty = run.difficulty(12); sim.curve = 12; sim.invincible = true;
    const step = sim.step, swarm = createSwarm(sim, { seed: 7, sector: 12, count: n });
    sim.step = (dt, c) => { step(dt, c); swarm.step(dt); };
    sim.benchPilot = (x) => { // guns on the middle of it, and never still
      const f = x.player.flight, aimDir = swarm.bound.clone().sub(f.position).normalize();
      for (const c of swarm.commands) c.ship.dmg.hull = c.ship.dmg.hullMax; // it never ends
      return { aimDir, aimUp: flight.upOf(f.quaternion, new Vector3()), throttle: 0.5, fire: true, modules: [], secondary: false, select: 0 };
    };
    for (let i = 0; i < 180; i++) { sim.step(DT, sim.benchPilot(sim)); sim.drainEvents(); }
    return sim;
  };
  const counts = (o.drones ?? '180,240,300').split(',').map(Number), { ms: [base, ...ms] } = benchInTurn([() => bossFight('prism'), ...counts.map(swarmFight)]);
  console.log(`the prism's fight (the busiest boss's today): ${base.toFixed(3)} ms a step`);
  counts.forEach((n, i) => console.log(`the Swarm's, ${n} drones: ${ms[i].toFixed(3)} ms a step, ${(ms[i] / base).toFixed(2)} of it`));
}

if (what === 'guns') { // held on one spot of a standing wall at sector 5, fully upgraded: the drones down in 6 s, the middle of the seeds
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, 5])), sides = { beamcarbine: 'compact', massdriver: 'hegemony', acidsprayer: 'bloom' };
  for (const id of ['rail', 'ricochet', 'beamcarbine', 'massdriver', 'scatter', 'arccaster', 'needlegun', 'pulse', 'acidsprayer']) {
    const ship = progress.shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: { wayfarer: { tracks, secondarySlots: 3, moduleSlots: 1 } }, mastery: {}, side: sides[id] ?? null, standing: {} }), down = [];
    for (let seed = 1; seed <= seeds; seed++) {
      const sim = world.createSim({ seed, environment: 'belt', bare: {}, raiders: 'rogue', ship, loadout: loadout.mergeLoadout({ primary: { id, level: 5 } }) });
      sim.difficulty = run.difficulty(5);
      const s = createSwarm(sim, { seed, sector: 5, order: ['wall'] });
      sim.player.dmg.hull = sim.player.dmg.hullMax = 1e7;
      let who = -1;
      for (let left = 6 / DT; left > 0;) {
        if (who < 0 || !s.state[who] || s.thrown[who] > 0) { // the nearest to the spot that still stands in its place
          let best = Infinity;
          for (let k = 0; k < s.N; k++) if (s.state[k] === 1 && s.thrown[k] <= 0) { const d = Math.hypot(s.px[k] - s.at.x - 8, s.py[k] - s.at.y - 6, s.pz[k] - s.at.z); if (d < best) { best = d; who = k; } }
        }
        const fire = s.act === 'hold';
        if (fire) left--;
        sim.step(DT, { aimDir: new Vector3(s.px[who], s.py[who], s.pz[who]).sub(sim.player.flight.position).normalize(), aimUp: new Vector3(0, 1, 0), throttle: -1, fire, modules: [], secondary: false, select: 0 });
        s.hear(sim.drainEvents());
        s.step(DT);
      }
      down.push(s.killed);
    }
    console.log(id.padEnd(12), mid(down));
  }
}

if (what === 'same') { // one seed, one fight: every drone's place after 40 s, twice over
  const flown = (seed) => {
    const sim = withSwarm(world.createSim({ seed, environment: 'belt', bare: {}, raiders: 'rogue' }), { seed });
    sim.difficulty = run.difficulty(8); sim.curve = 8; sim.invincible = true;
    sim.spawnBoss();
    const s = sim.swarm, f = sim.player.flight;
    let sum = 0;
    for (let i = 0; i < 40 / DT; i++) {
      sim.step(DT, { aimDir: s.bound.clone().sub(f.position).normalize(), aimUp: new Vector3(0, 1, 0), throttle: 0.3, fire: true, modules: [], secondary: false, select: 0 });
      for (let k = i % 7; k < s.N; k += 7) if (s.state[k]) sum = (sum * 31 + s.px[k] * 1000 + s.py[k] * 100 + s.pz[k]) % 1e12;
    }
    return `${sum} · ${s.killed} down · ${s.log.map((l) => l[1]).join(' ')}`;
  };
  for (const seed of [1, 2]) { const a = flown(seed), b = flown(seed); console.log(`seed ${seed}: ${a === b ? 'the same fight twice' : 'NOT the same'}: ${a}`); }
}
