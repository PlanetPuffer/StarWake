// What the auto-target brackets on the big enemies, and how much of it your gun could not hurt.
//
//   node tests/tools/picks.mjs [<src folder>] ['bosses'|'capitals'|'ground'] [--views n]
//
// The stock Wayfarer is put at typical views of each host (round a boss or a capital at 150 to 400 off its hull, over
// each biome's ground sites), points at one of its parts give or take a few degrees, and after half a second the pick is
// judged against the sim's own collision rules: `immune` (shielded, behind a door, jammed, domed, sealed), `hidden`
// (no bolt fired at any of nine points of it strikes it first) or `far` (past the gun's flight); else `fair`. Printed
// for each host: the views, the share with no pick, the shares of the picks by that judgement, and the share of the
// views where a part in the open stood under the aim but nothing was picked. `<src folder>` is another checkout's
// `src`, to compare. Under a minute.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Quaternion, Vector3 } from 'three';

const args = process.argv.slice(2);
const at = args.indexOf('--views'), VIEWS = at >= 0 ? Number(args.splice(at, 2)[1]) : 120;
const only = args.find((a) => ['bosses', 'capitals', 'ground'].includes(a));
const src = resolve(args.find((a) => a !== only) ?? join(import.meta.dirname, '../../src'));
const load = (path) => import(pathToFileURL(join(src, path)));
const { createSim } = await load('sim/world.js'), { mergeLoadout } = await load('sim/loadout.js');
const { hullGap, shipHit } = await load('sim/boss.js'), { segmentSphereHit } = await load('sim/collision.js');
const { ROLE_STATS } = await load('sim/ai.js'), { createRng } = await load('core/rng.js');
const { shielded, behindDoor, settle } = await load('sim/capitalraid.js');

const { inStorm } = await load('sim/hazards.js');
const DT = 1 / 60, HIT = 0.9, BOLT = 0.6, RANGE = 462; // HIT_SCALE, BOLT_RADIUS, the stock pulse's speed × life
const FORWARD = new Vector3(0, 0, -1), UP = new Vector3(0, 1, 0);
const BOSSES = ['carrier', 'dreadnought', 'stormfort', 'leviathan', 'ovarch', 'ironmaw', 'maelstrom', 'prism'];
const BIOMES = ['rocky', 'ice', 'desert', 'lava', 'ocean', 'alien', 'city'];

const rng = createRng(20261222).fork('views');
const unit = () => {
  const z = 2 * rng.next() - 1, a = 2 * Math.PI * rng.next(), r = Math.sqrt(1 - z * z);
  return new Vector3(r * Math.cos(a), r * Math.sin(a), z);
};

/** Why the sim's rules would let no bolt of yours hurt `e`, or null. */
function immune(sim, e) {
  if (e.mount?.host.capital && (shielded(e) || behindDoor(e))) return 'immune';
  if (e.jam > 0 || (e.dmg.shield <= 0 && e.dmg.staying?.seal > 0)) return 'immune';
  if (sim.domes?.some((d) => d.up && e.flight.position.distanceTo(d.center) < d.radius)) return 'immune';
  return null;
}

const _a = new Vector3(), _b = new Vector3();
/** Whether a bolt from `from` at `to` strikes `e` before any hull, ground, building, body, dome or other ship. */
function strikes(sim, from, to, e) {
  _a.copy(from);
  _b.copy(to).sub(from).setLength(from.distanceTo(to) + e.radius).add(from);
  const mine = shipHit(e, _a, _b, BOLT, HIT);
  if (mine === null) return false;
  const before = (t) => t !== null && t < mine - 1e-6;
  for (const h of sim.solidHulls) if (h !== e && before(shipHit(h, _a, _b, BOLT, 1))) return false;
  for (const o of sim.enemies) {
    if (o === e || !o.alive || o.hidden || o.split || o.mount?.under === e) continue;
    if (before(shipHit(o, _a, _b, BOLT, HIT))) return false;
  }
  for (const b of sim.bodies) if (before(segmentSphereHit(_a, _b, b.pos, b.radius))) return false;
  const near = [];
  sim.obstacleGrid.query(_a.clone().add(_b).multiplyScalar(0.5), _a.distanceTo(_b) / 2 + 1, near);
  for (const s of near) if (s.alive && s.hp === Infinity && before(segmentSphereHit(_a, _b, s.pos, s.radius + BOLT))) return false;
  if (sim.terrain) {
    const p = new Vector3(), steps = Math.ceil((_a.distanceTo(_b) * mine) / 3);
    for (let k = 1; k < steps; k++) {
      p.copy(_a).lerp(_b, (mine * k) / steps);
      if (p.y < sim.terrain.surfaceAt(p.x, p.z)) return false;
    }
  }
  return true;
}

/** Whether any of nine points of `e` can be struck from `from`. */
function seen(sim, from, e) {
  const to = e.flight.position, dir = to.clone().sub(from).normalize();
  const u = new Vector3().crossVectors(dir, Math.abs(dir.y) < 0.9 ? UP : FORWARD).normalize(), v = new Vector3().crossVectors(dir, u);
  if (strikes(sim, from, to, e)) return true;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    if (strikes(sim, from, to.clone().addScaledVector(u, 0.7 * e.radius * Math.cos(a)).addScaledVector(v, 0.7 * e.radius * Math.sin(a)), e)) return true;
  }
  return false;
}

/** Put the player at `from` pointing along `aim` for half a second, then judge the pick into `tally`. */
function view(sim, from, aim, parts, hold, tally) {
  const p = sim.player, f = p.flight;
  p.target = null;
  if ('closed' in p) p.closed = null;
  for (let i = 0; i < 30; i++) {
    hold();
    f.position.copy(from);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, aim);
    sim.step(DT, { aimDir: aim, aimUp: UP, throttle: 0, boost: false, fire: false, secondary: false, select: null });
    sim.drainEvents();
  }
  tally.views++;
  const t = p.target;
  if (p.closed) tally.told++;
  if (!t) {
    tally.none++;
    if (sim.hazards && inStorm(sim.hazards, sim.terrain, from.x, from.y, from.z)) return; // nothing is seen out of a storm
    const under = parts().some((e) => e.alive && !e.hidden && !immune(sim, e) && from.distanceTo(e.flight.position) < 800
      && aim.angleTo(_b.copy(e.flight.position).sub(from)) < Math.atan2(e.radius * HIT, from.distanceTo(e.flight.position))
      && !(sim.hazards && inStorm(sim.hazards, sim.terrain, e.flight.position.x, e.flight.position.y, e.flight.position.z))
      && strikes(sim, from, e.flight.position, e));
    if (under) tally.refused++;
    return;
  }
  const why = immune(sim, t) ?? (!seen(sim, from, t) ? 'hidden' : from.distanceTo(t.flight.position) > RANGE ? 'far' : 'fair');
  tally[why]++;
  if (why !== 'fair') tally.by[`${t.role} ${why}`] = (tally.by[`${t.role} ${why}`] ?? 0) + 1;
}

const fresh = () => ({ views: 0, none: 0, immune: 0, hidden: 0, far: 0, fair: 0, refused: 0, told: 0, by: {} });
function print(name, t) {
  const picks = t.views - t.none;
  const pc = (n, of = picks) => `${Math.round((100 * n) / (of || 1))}%`.padStart(4);
  console.log(`${name.padEnd(22)} ${String(t.views).padStart(5)}  none ${pc(t.none, t.views)}  |  immune ${pc(t.immune)}  hidden ${pc(t.hidden)}  far ${pc(t.far)}  fair ${pc(t.fair)}  |  refused ${pc(t.refused, t.views)}  told ${pc(t.told, t.views)}`);
  if (process.env.BY) console.log('   ', t.by);
}

/** Views round `host`: 150 to 400 off its hull, pointing at one of its parts (or itself), give or take 4 degrees. */
function around(sim, host, parts, hold, tally) {
  for (let i = 0; i < VIEWS; i++) {
    const live = parts().filter((e) => e.alive && !e.hidden);
    const off = 150 + 250 * rng.next(), dir = unit();
    let from, d = off;
    for (;; d += 20) {
      from = host.flight.position.clone().addScaledVector(dir, d);
      const gap = host.hull ? hullGap(host, from) : d - host.radius;
      if (gap >= off) break;
    }
    const aimAt = live[Math.floor(rng.next() * live.length)];
    const aim = aimAt.flight.position.clone().sub(from).normalize().addScaledVector(unit(), 0.07 * rng.next()).normalize();
    view(sim, from, aim, parts, hold, tally);
  }
}

function open(seed, extra = {}) {
  const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), raiders: 'rogue', ...extra });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  sim.bodies.length = 0;
  return sim;
}

console.log(`src ${src}`);
if (!only || only === 'bosses') {
  for (const kind of BOSSES) {
    const sim = open(11), host = sim.spawnBoss(new Vector3(), kind);
    host.arrival = 0;
    for (const p of host.parts) p.arrival = 0;
    if (!host.parts.length) continue;
    const parts = () => [host, ...sim.enemies.filter((e) => e !== host && e.mount?.host === host && !ROLE_STATS[e.role].untargeted && ROLE_STATS[e.role].relay === undefined)];
    const hold = () => {
      for (const e of [host, ...host.parts]) e.stun = 1;
      for (const e of sim.enemies) if (e !== host && e.mount?.host !== host) e.alive = false;
    };
    const tally = fresh();
    around(sim, host, parts, hold, tally);
    print(kind, tally);
  }
}
if (!only || only === 'capitals') {
  for (const design of ['meridian', 'bastion']) {
    for (const [mode, how] of [['raid', true], ['battle', 'battle']]) {
      const sim = open(11), cap = sim.warpCapital(new Vector3(), new Quaternion(), design, { parts: how, arrived: true });
      const hold = () => { for (const e of sim.enemies) if (e.mount?.host !== cap) e.alive = false; };
      const parts = () => sim.enemies.filter((e) => e.mount?.host === cap);
      for (const state of ['fresh', 'shields down']) {
        if (state !== 'fresh') for (const p of cap.parts) if (p.role === 'emitter' || p.role === 'terracegun' || p.role === 'coolant') p.alive = false;
        settle(cap);
        const tally = fresh();
        around(sim, cap, parts, hold, tally);
        print(`${design} ${mode}, ${state}`, tally);
      }
    }
  }
}
if (!only || only === 'ground') {
  for (const biome of BIOMES) {
    const tally = fresh();
    for (const seed of [1, 2, 3]) {
      const sim = createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: 9, boss: 'carrier', hull: null, score: 0, slot: 0 }, loadout: mergeLoadout({}) });
      sim.invincible = true;
      const parts = () => sim.enemies.filter((e) => e.grounded);
      const hold = () => { for (const e of sim.enemies) if (!e.grounded) e.alive = false; };
      for (let i = 0; i < VIEWS / 3; i++) {
        const live = parts().filter((e) => e.alive && !e.hidden), aimAt = live[Math.floor(rng.next() * live.length)];
        const a = 2 * Math.PI * rng.next(), off = 100 + 250 * rng.next();
        const from = aimAt.flight.position.clone().add(new Vector3(off * Math.cos(a), 0, off * Math.sin(a)));
        from.y = Math.min(sim.terrain.ceiling - 10, Math.max(sim.terrain.surfaceAt(from.x, from.z), aimAt.flight.position.y) + 25 + 100 * rng.next());
        const aim = aimAt.flight.position.clone().sub(from).normalize().addScaledVector(unit(), 0.07 * rng.next()).normalize();
        view(sim, from, aim, parts, hold, tally);
      }
    }
    print(`ground ${biome}`, tally);
  }
}
