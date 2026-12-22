// How long a boss's or a capital's parts take to break, flown in the sim, for sizing them.
//
//   node tests/tools/partkill.mjs [<src folder>] ['{"pdturret":{"size":1.5,"hull":70}}'] ['capital'|'boss']
//
// A bigger part is easier to hit, which the difficulty harness cannot see (tests/curvekit.js takes a part's work from
// its hull, every shot landing). Here the stock Wayfarer keeps RANGE off each part, going with what it rides, where it has a clear shot, holds the
// trigger and aims at it with an unsteady hand (its aim wanders WANDER degrees either way about the part), with the aim
// assist and without it, until it breaks. Printed for each host and kind of part: its radius (and how many pixels
// across it is at RANGE on a 1080-line screen), its hull, and the median seconds to break it with each (a median, as
// now and then a part's one line of fire is blocked). `<src folder>`
// is another checkout's `src`, to compare; the overrides try a size (times its own) and a hull before the source is
// changed. One to two minutes, about half of it each group's. Pays no heed to sector or side: hulls at multiplier 1.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Quaternion, Vector3 } from 'three';

const RANGE = 350, WANDER = 1.2, CALM = 0.35; // units; degrees (one standard deviation, each way); seconds its aim holds a wander
const PARTS = 3, HANDS = 8, LONGEST = 60;     // parts of a kind tried, hands tried on each, seconds before giving up
const DT = 1 / 60;
const HOSTS = {
  capital: ['meridian', 'bastion'],
  boss: ['carrier', 'dreadnought', 'ringfort', 'leviathan', 'ovarch', 'ironmaw', 'maelstrom'],
};
const args = process.argv.slice(2), json = args.find((a) => a.startsWith('{')), only = args.find((a) => HOSTS[a]);
const src = resolve(args.find((a) => a !== json && a !== only) ?? join(import.meta.dirname, '../../src'));
const load = (path) => import(pathToFileURL(join(src, path)));
const { createSim } = await load('sim/world.js'), { TUNING_DEFAULTS } = await load('sim/tuning.js');
const { mergeLoadout } = await load('sim/loadout.js'), { hullGap } = await load('sim/boss.js');
const { createRng } = await load('core/rng.js'), { ROLE_STATS } = await load('sim/ai.js');
const tries = JSON.parse(json ?? '{}');
const SKIP = new Set(['coil', 'ring', 'gear', 'saw', 'gland', 'pulser']); // unbreakable, covered, or flying free

/** An empty sector with `kind` in it at the origin, a capital flying as it does, a boss held limp by `clear()`, which also rids it of what it launches: `{ sim, host, clear }`. */
function stage(kind, seed, aimAssist) {
  const sim = createSim({ seed, environment: 'belt', tuning: { ...TUNING_DEFAULTS, aimAssist }, loadout: mergeLoadout({}), raiders: 'rogue' });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  sim.bodies.length = 0;
  const at = new Vector3(), facing = new Quaternion(), capital = HOSTS.capital.includes(kind);
  const host = capital ? sim.warpCapital(at, facing, kind, { parts: true, arrived: true }) : sim.spawnBoss(at, kind);
  host.arrival = 0;
  for (const p of host.parts) {
    p.arrival = 0;
    p.mount.turn = 0; // a ringfort's rings held still: only the size tells
  }
  for (const p of host.parts) {
    const t = tries[p.role];
    if (t?.size) p.radius *= t.size;
    if (t?.hull) p.dmg.hull = p.dmg.hullMax = t.hull;
  }
  const clear = () => {
    if (!capital) for (const e of [host, ...host.parts]) e.stun = 1; // a boss held limp, for the same
    for (const e of sim.enemies) if (e !== host && e.mount?.host !== host) e.alive = false;
  };
  return { sim, host, clear };
}

const P = new Vector3(), N = new Vector3();
/** How far `p` is outside the host and its big parts (a ring, a body's segment): from their hulls' solids, or their spheres. */
const gapOf = (host, p) => [host, ...host.parts.filter((s) => s.role === 'ring' || s.role === 'coil')]
  .reduce((gap, s) => Math.min(gap, s.hull ? hullGap(s, p) : p.distanceTo(s.flight.position) - s.radius), Infinity);

/** A spot RANGE off `part`, as near its normal as has a clear line to it, or null: where it is shot from. */
function spot(host, part) {
  const n = part.mount.up.clone().normalize(), side = Math.abs(n.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1);
  const u = new Vector3().crossVectors(n, side).normalize();
  for (const lean of [0.35, 0.2, 0.6, 0.05, 0.9, 1.2]) for (let k = 0; k < 8; k++) {
    const dir = n.clone().applyAxisAngle(u.clone().applyAxisAngle(n, (k * Math.PI) / 4), lean);
    let clear = true;
    for (let d = part.radius * 0.95 + 1; d < RANGE && clear; d += 3) clear = gapOf(host, P.copy(part.flight.position).addScaledVector(dir, d)) > 0.7 + d / 60; // its wing guns' lines too
    if (clear) return dir;
  }
  return null;
}

/** Seconds to break the `i`th part of `role` on `kind`, `hand` steadying the aim; null where it cannot be shot at. */
function breakTime(kind, role, i, hand, aimAssist) {
  const { sim, host, clear } = stage(kind, 11 + i, aimAssist);
  const all = host.parts.filter((p) => p.role === role), part = all[Math.floor((i * all.length) / PARTS) % all.length];
  for (const p of host.parts) if (p !== part && (p.role === 'emitter' || p.role === 'plate')) p.alive = false; // what shields it
  for (const d of host.doors ?? []) d.jammed = true;
  const steps = { yaw: 0, pitch: 0 }, rng = createRng(hand * 97 + i).fork('hand'), f = sim.player.flight;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
  const keep = Math.exp(-DT / CALM), kick = Math.sqrt(1 - keep * keep) * ((WANDER * Math.PI) / 180);
  const out = new Vector3(), right = new Vector3(), up = new Vector3(), aim = new Vector3(), fwd = new Vector3();
  const base = part.mount.on ?? host; // what it rides: a ring, a body's segment, or the hull
  let dir = null, fired = 0;
  for (let k = 0; k < LONGEST / DT; k++) {
    clear();
    const open = k > 60; // its doors open, its parts pinned
    if (k === 60) {
      dir = spot(host, part);
      if (!dir) return null;
      dir.applyQuaternion(base.flight.quaternion.clone().invert()); // it holds its place off that as it flies and turns
    }
    f.position.copy(part.flight.position).addScaledVector(dir ? out.copy(dir).applyQuaternion(base.flight.quaternion) : part.mount.up, dir ? RANGE : 700);
    f.velocity.copy(part.flight.velocity);
    steps.yaw = steps.yaw * keep + gauss() * kick;
    steps.pitch = steps.pitch * keep + gauss() * kick;
    fwd.copy(part.flight.position).sub(f.position).normalize();
    right.crossVectors(fwd, Math.abs(fwd.y) < 0.9 ? N.set(0, 1, 0) : N.set(1, 0, 0)).normalize();
    up.crossVectors(right, fwd);
    aim.copy(fwd).addScaledVector(right, steps.yaw).addScaledVector(up, steps.pitch).normalize();
    const fire = k > 150; // turned onto it
    sim.step(DT, { aimDir: aim, aimUp: up, throttle: 0, boost: false, fire: open && fire, secondary: false, select: null });
    sim.drainEvents();
    if (fire && ++fired && !part.alive) return fired * DT;
  }
  return LONGEST;
}

const middle = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
console.log(`${RANGE} off, an aim wandering ${WANDER} degrees; radius (px across at 1080 lines), hull, seconds to break: assisted, unassisted`);
for (const kind of only ? HOSTS[only] : [...HOSTS.capital, ...HOSTS.boss]) {
  const { host } = stage(kind, 11, 0);
  for (const role of new Set(host.parts.map((p) => p.role))) {
    if (SKIP.has(role)) continue;
    const p = host.parts.find((x) => x.role === role);
    const [assisted, bare] = [TUNING_DEFAULTS.aimAssist, 0].map((aid) => {
      const times = [];
      for (let i = 0; i < PARTS; i++) for (let hand = 1; hand <= HANDS; hand++) times.push(breakTime(kind, role, i, hand, aid));
      const hit = times.filter((t) => t !== null);
      return hit.length ? middle(hit).toFixed(1) : 'no shot';
    });
    const px = (2 * p.radius * 1080) / (2 * RANGE * Math.tan((35 * Math.PI) / 180));
    console.log(`${kind.padEnd(12)} ${role.padEnd(11)} r ${p.radius.toFixed(1).padStart(5)} (${px.toFixed(0).padStart(3)} px)  hull ${String(Math.round(p.dmg.hullMax)).padStart(4)}+${Math.round(p.dmg.shieldMax ?? ROLE_STATS[role].shield)}  ${String(assisted).padStart(6)} ${String(bare).padStart(6)}`);
  }
}
