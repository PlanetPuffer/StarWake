// A nebula sector's missions flown to their end with the nebula laid out by its seed (createSim's `place`) and without: when each ends, who runs into
// the lighthouse, the buoys and the rocks, and how near the convoy, the courier, the great hulls, the station and the gate come to what is solid.
//   node tests/tools/nebulamissions.mjs <kind,kind...> [--seeds 3] [--cap 480] [--dark]   (--dark: seeds without the lighthouse)
// (A raid runs to the cap: this pilot fights the capital's fighters, never its parts.)
// A kind: solo, squad, bloom, escort, defend, intercept, battle, raid, home, destroyers, planet, orbit, or a boss's role.
import { Vector3 } from 'three';
import { DT, controls } from '../simkit.js';
import { HANDS, matesAt, shooter, squadronSim } from '../handskit.js';
import { seedFor, planSector, BATTLE_ARENA_RADIUS } from '../../src/gen/scene.js';
import { planNebula } from '../../src/gen/places/nebula.js';
import { hullGap } from '../../src/sim/boss.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

const args = process.argv.slice(2), opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : +args[i + 1]; };
const SEEDS = opt('seeds', 3), CAP = opt('cap', 480), DARK = args.includes('--dark');
const HARD = 2, RIDES = 0.8; // closing faster than this hurts, and the share of a ship's radius that meets a rock (world.js CRASH_SPEED, COLLIDE_SCALE)
const KINDS = {
  solo: {}, squad: { wing: 3 }, bloom: { territory: () => ({ kind: 'rival', sides: ['bloom'] }) },
  escort: { mix: { kind: 'escort', wing: 2 } }, defend: { mix: { kind: 'defend', wing: 2 }, territory: (rival) => ({ kind: 'yours', sides: [rival] }) }, intercept: { mix: { kind: 'intercept', wing: 2 } },
  battle: { more: (rival) => ({ battle: { rival }, arena: BATTLE_ARENA_RADIUS, boss: 'carrier', mix: { kind: 'battle', wing: 0 } }) },
  raid: { more: (rival) => ({ capital: rival === 'compact' ? 'meridian' : 'bastion', boss: 'carrier' }) },
  home: { more: (rival) => ({ mix: { kind: 'squadron', role: 'defence', wing: 3, capital: rival === 'compact' ? 'bastion' : 'meridian' } }), wing: 3 },
  destroyers: { number: 14 }, planet: { more: () => ({ planet: true, leg: 'space', spaceWaves: 1, boss: 'carrier' }) }, orbit: { more: () => ({ planet: true, leg: 'orbit', boss: 'carrier' }) },
};
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };

/** The sim of a mission of `kind` in the nebula of `seed`, and its side's rival. */
function missionSim(kind, seed, n, place) {
  const k = KINDS[kind] ?? { more: () => ({ boss: kind }) }, side = n % 2 ? 'hegemony' : 'compact', rival = n % 2 ? 'compact' : 'hegemony', number = k.number ?? 9, level = HANDS.good.level, item = (id) => ({ id, level });
  const wing = k.wing ?? k.mix?.wing ?? 0;
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], wing ? matesAt(side, 'regular', wing, seed) : []), sectorSeed: seed, sector: number, boss: null, planet: false, twist: null, capital: null, battle: null,
    territory: k.territory?.(rival) ?? fillTerritory('rival1', side, rival), mix: k.mix ?? (wing ? { kind: 'squadron', role: 'attack', wing } : { kind: 'solo' }), ...k.more?.(rival),
  };
  return createSim({
    ...sectorOptions(run), place, ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
}

const _from = new Vector3(), near = [];
/** One mission flown: `{ t, end, hits: { who: { place: [touches, hard ones], rock } }, least: { what: distance } }`. */
function fly(kind, seed, n, place) {
  const sim = missionSim(kind, seed, n, place), me = sim.player, pilot = shooter(HANDS.good, seed, { hunts: true, tires: true });
  const ours = new Set([...(sim.plan.place?.lighthouse?.parts ?? []), ...(sim.plan.place?.buoys ?? [])]), solids = sim.plan.place?.solids.map((s) => ({ pos: new Vector3(...s.pos), radius: s.radius })) ?? [];
  const hits = {}, least = {}, touching = new Map();
  const nears = (what, gap) => { least[what] = Math.round(Math.min(least[what] ?? Infinity, gap)); };
  const from = (gap) => Math.min(...solids.map((s) => gap(s.pos) - s.radius));
  sim.invincible = true;
  let t = 0, end = 'time', done = null;
  const look = (ship, who) => {
    if (!ship.alive || ship.mount || ship.arrival > 0) return;
    const f = ship.flight, big = Boolean(ship.hull) && ship.radius > 40, on = touching.get(ship.id) ?? touching.set(ship.id, new Set()).get(ship.id);
    near.length = 0;
    sim.obstacleGrid.query(f.position, (big ? ship.hull.reach ?? ship.radius : ship.radius) + 2, near);
    const met = new Set();
    for (const o of near) {
      if (!o.alive) continue;
      const gap = (big ? hullGap(ship, o.pos) : f.position.distanceTo(o.pos) - ship.radius * RIDES) - o.radius;
      if (gap > 1) continue;
      const whole = ours.has(o.whole) ? o.whole : o;
      met.add(whole);
      if (on.has(whole)) continue;
      const h = (hits[who] ??= { place: [0, 0], rock: [0, 0] })[ours.has(o.whole) ? 'place' : 'rock'];
      h[0]++;
      if (big || ship.was && _from.copy(f.position).sub(o.pos).normalize().dot(ship.was) < -HARD) h[1]++;
    }
    touching.set(ship.id, met);
    (ship.was ??= new Vector3()).copy(f.velocity);
  };
  for (; t < CAP; t += DT) {
    const planet = sim.phase === 'descend' ? sim.plan.planets[sim.plan.descent] : null;
    const to = planet && new Vector3(...planet.pos).sub(me.flight.position).normalize();
    sim.step(DT, to ? controls(sim, { aimDir: to, throttle: 1, boost: true }) : pilot(sim));
    const events = sim.drainEvents();
    look(me, 'you');
    for (const e of sim.enemies) look(e, e === sim.boss ? 'boss' : /destroyer|lancer|corvette/.test(e.role) ? 'destroyer' : 'enemy');
    for (const w of sim.wing ?? []) look(w, 'mate');
    for (const f of sim.freighters ?? []) { look(f, 'freighter'); if (place && f.alive) nears('freighter', from((p) => p.distanceTo(f.flight.position)) - f.radius); }
    if (place && Math.round(t / DT) % 30 === 0) {
      for (const c of sim.capitals ?? []) nears('capital', from((p) => hullGap(c, p)));
      if (sim.boss?.alive) nears('boss', from((p) => (sim.boss.hull ? hullGap(sim.boss, p) : p.distanceTo(sim.boss.flight.position) - sim.boss.radius)));
      if (sim.station) nears('station', from((p) => p.distanceTo(sim.station.flight.position)) - sim.station.radius);
      for (const e of sim.enemies) if (/destroyer/.test(e.role) && e.alive) nears('destroyer', from((p) => (e.hull ? hullGap(e, p) : p.distanceTo(e.flight.position) - e.radius)));
    }
    if (events.some((e) => e.type === 'atmosphere')) { end = 'descent'; break; }
    if (sim.gate && !done) { done = t; end = sim.mission ? (sim.mission.won ? 'won' : 'lost') : 'cleared'; if (place) nears('gate', from((p) => p.distanceTo(sim.gate.pos)) - sim.gate.radius); break; }
  }
  return { t: Math.round(t), end, hits, least };
}

const some = (kind, lit) => {
  const out = [];
  for (let at = [...kind].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 5000, 7); out.length < SEEDS; at++) {
    at = seedFor('nebula', at);
    if (Boolean(planNebula(planSector(at, null, { descent: kind === 'planet' || kind === 'orbit' })).lighthouse) === lit) out.push(at);
  }
  return out;
};
await holdSlot();
for (const kind of args[0].split(',')) {
  const runs = { with: [], without: [] };
  for (const [n, seed] of some(kind, !DARK).entries()) for (const way of ['without', 'with']) {
    const r = fly(kind, seed, n, way === 'with');
    runs[way].push(r);
    console.log(`${kind} ${seed} ${way}: ${r.end} at ${r.t}; ${Object.entries(r.hits).map(([who, h]) => `${who} rock ${h.rock.join('/')}${way === 'with' ? ` place ${h.place.join('/')}` : ''}`).join(', ')}${way === 'with' ? `; least ${Object.entries(r.least).map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}`);
  }
  console.log(`== ${kind}: median ${median(runs.without.map((r) => r.t))} s without, ${median(runs.with.map((r) => r.t))} s with`);
}
