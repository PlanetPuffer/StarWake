// How long a capital raid takes, flown in the sim by a scripted pilot (the capital raid design, §1): seconds to cripple
// the Meridian, the Bastion and the Hive-ark at sector 8, and what hurt the pilot on the way.
//
//   node tests/tools/raid.mjs [--src <folder>] [--seeds n] [--loadout a,b] [--design meridian,bastion,hiveark] [--sector n] [--taken]
//                            [--fighters] [--missile id] [--foe none|half|all]
//                            [--gear half,full] (whole outfits of tests/gearkit.js, all of each used, in place of `--loadout`) [--unheld] (the parts as if none hardened; not with `--src`)
//
// `--foe`: a navy's ship is one you improved and left, with that bought for it (tests/oldship.js).
// `--missile` has every ship carry that one secondary, at its level, in place of its rack.
// The pilot flies to the nearest thing that counts (the open parts of each section's current step; on a checkout with
// no steps, the turrets while the crippled rule still needs them, the emitters and the bays), where it has a clear line
// to it, fires with a hand wandering 1.2 degrees, breaks off near the hull and never dodges. The raid's fighters launch
// and fly as they do; the pilot never turns on them. A person takes longer: compare the lines with each other.
// Each cell is the middle of the seeds; 900+ means it ran out of time. `--taken` adds, under each table, the damage the
// pilot took by what did it (it is not invincible, but has a hull that never falls), the middle of the seeds' sums,
// and `on trigger` the share of the time it was firing. `--src` is another checkout's `src`, to compare.
// `--fighters` adds the scramble (the capital raid design, §3): the fighters that left its bays, the share of them in
// your view as they left (inside VIEW of where the pilot points, out of a mouth facing them, the hull not in the way),
// and the fighters out each second: the mean, the most, and the range after 90 s. The same measure for any build.
// `tests/curve.test.js` holds the bands; nothing holds these numbers. About a minute a loadout and ship.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { LIGHTER, LOADOUTS } from '../bosstimekit.js';
import { geared, unheld } from '../gearkit.js';
import { foesWith } from '../oldship.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const DT = 1 / 60, LIMIT = 900, DEEP = 1e7;
const WANDER = 1.2, CALM = 0.35;       // degrees (one standard deviation, each way); seconds its aim holds a wander
const HOLD = 260;                      // the range it shoots from, less for a gun that reaches less…
const CLOSE = 70;                      // …and the scatter gun's, up close
const NEAR = 25, BREAK = 1.5, PRESS = 3; // this near the hull it breaks off, for this long, then presses in this long however near
const STALE = 4;                       // firing this long with nothing off its mark, it takes another line…
const LOST = 12, IN = 160;             // …and this long without a hit, still blocked, it comes in down that line from this far out
const VIEW = (38 * Math.PI) / 180;     // a launch this near where you point is in view

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i++) opts[args[i].slice(2)] = ['--taken', '--fighters', '--unheld'].includes(args[i]) ? true : args[++i];
if (opts.unheld) unheld();
const src = resolve(opts.src ?? join(import.meta.dirname, '../../src'));
const load = (path) => import(pathToFileURL(join(src, path)));
const { createSim } = await load('sim/world.js'), { TUNING_DEFAULTS } = await load('sim/tuning.js');
const { mergeLoadout } = await load('sim/loadout.js'), B = await load('sim/boss.js');
const ai = await load('sim/ai.js'), run = await load('sim/run.js'), progress = await load('sim/progress.js');
const guns = await load('sim/guns.js'), flight = await load('sim/flight.js'), raid = await load('sim/capitalraid.js');
const { createRng } = await load('core/rng.js'), { SOLO } = await load('sim/sectormix.js');

const RACKLESS = (l) => ({ ...l, loadout: { ...l.loadout, secondarySlots: 0, secondaries: [] } });
const SHIPS = {
  stock: LIGHTER.stock,
  half: LIGHTER.half,
  maxed: RACKLESS(LOADOUTS.pulse),
  missiles: LOADOUTS.pulse,
  scatter: { ...RACKLESS(LOADOUTS.scatter), hold: CLOSE },
};
const HOLDER = { meridian: 'compact', bastion: 'hegemony', hiveark: 'bloom' };

const shipAt = (level, side) => {
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  return progress.shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: { wayfarer: { tracks, secondarySlots: 3, moduleSlots: 1 } }, mastery: {}, side, standing: {} });
};

/** The parts of `cap` that count now (see the header). */
function counting(cap) {
  const open = (p) => p.alive && !raid.shielded(p) && !raid.behindDoor(p);
  if (raid.jobOf) return cap.parts.filter((p) => raid.counts(p) && open(p));
  const down = cap.parts.filter((p) => raid.TURRETS.has(p.role) && !p.alive).length;
  return cap.parts.filter((p) => open(p) && (p.role === raid.BAY || p.role === raid.EMITTER
    || (raid.TURRETS.has(p.role) && (down < cap.plan.cripple || (p.role === raid.BATTERY && cap.parts.some((b) => b.alive && b.role === raid.BAY && b.mount.bay === p.mount.door))))));
}

const _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _n = new Vector3(), _fwd = new Vector3(), _up = new Vector3();
const _aim = new Vector3(), _rel = new Vector3(), _right = new Vector3(), _top = new Vector3();

/** Whether the straight line from `from` to `part` misses the hull (to a little short of the part). */
function clearLine(cap, from, part) {
  _d.copy(part.flight.position).sub(from);
  const d = _d.length(), short = part.radius + 2;
  if (d <= short) return true;
  _b.copy(from).addScaledVector(_d, (d - short) / d);
  return B.shipHit(cap, from, _b, 0.7, 1) === null;
}

/** The way out from `part` it shoots from, `range` off: the nearest to its normal with a clear line, into `out`. */
function lineOn(cap, part, range, skip, out) {
  const n = _n.copy(part.mount.up).normalize();
  const side = Math.abs(n.y) < 0.9 ? _a.set(0, 1, 0) : _a.set(0, 0, 1);
  const u = new Vector3().crossVectors(n, side).normalize();
  let left = skip;
  for (let shrink = 1; shrink > 0.2; shrink *= 0.6) {
    for (const lean of [0.3, 0.1, 0.6, 0.9, 1.2, 1.45]) for (let k = 0; k < 8; k++) {
      out.copy(n).applyAxisAngle(_top.copy(u).applyAxisAngle(n, (k * Math.PI) / 4), lean);
      _right.copy(part.flight.position).addScaledVector(out, part.radius + range * shrink);
      if (clearLine(cap, _right, part) && left-- <= 0) return range * shrink;
    }
  }
  out.copy(n);
  return range;
}

const _mouth = new Vector3(), _open = new Vector3(), _to = new Vector3();

/** Fighter `e`, just out of a bay of `cap`: that bay's mouth, or null for one that did not come out of one. */
function mouthOf(cap, e) {
  for (const slot of cap.plan.bays) {
    _open.fromArray(slot.open);
    const depth = Math.abs(slot.open[0] * slot.half[0] + slot.open[1] * slot.half[1] + slot.open[2] * slot.half[2]);
    B.hullPoint(cap, _d.fromArray(slot.center).addScaledVector(_open, depth), _mouth);
    if (_mouth.distanceTo(e.flight.position) < 30) return { mouth: _mouth, open: _open.applyQuaternion(cap.flight.quaternion) };
  }
  return null;
}

/** Whether a launch out of `at` is in the view of the pilot flying `f`. */
function inView(cap, f, at) {
  _to.copy(at.mouth).sub(f.position).normalize();
  return flight.forwardOf(f.quaternion, _fwd).angleTo(_to) <= VIEW && at.open.dot(_to) < 0
    && B.shipHit(cap, f.position, _b.copy(at.mouth).addScaledVector(at.open, 1), 0.5, 1) === null;
}

/** Counts the scramble as it goes: `sim` after each step, `t` seconds in. */
function scrambleTally(tally, sim, t) {
  const cap = sim.capitals[0];
  if (!cap) return;
  let out = 0;
  for (const e of sim.enemies) {
    if (!e.alive || e.carrier !== cap.id || e.mount) continue;
    out++;
    if (tally.known.has(e.id)) continue;
    tally.known.add(e.id);
    const at = mouthOf(cap, e);
    if (!at) continue;
    tally.launched++;
    if (inView(cap, sim.player.flight, at)) tally.seen++;
  }
  if (t >= tally.next) { tally.next += 1; tally.samples.push(out); }
}

function fly(design, name, seed, sector) {
  const gear = opts.gear && geared(name, { seed }), { level, side, loadout: own, hold: close } = gear ? { loadout: gear.loadout } : SHIPS[name];
  const loadout = opts.missile ? { ...own, secondarySlots: 1, secondaries: [{ id: opts.missile, level }] } : own;
  const holder = HOLDER[design];
  const sim = createSim({
    seed, environment: 'belt', ship: gear ? gear.ship : shipAt(level, side), loadout: mergeLoadout(loadout),
    sector: { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0, capital: design, mix: SOLO, territory: { kind: 'rival', sides: [holder] }, foes: foesWith(holder, opts.foe) },
  });
  sim.difficulty = run.difficulty(sector);
  const me = sim.player, d = me.dmg, f = me.flight;
  d.hull = d.hullMax = DEEP;
  const shot = guns.primaryShot(me.primary, TUNING_DEFAULTS, null, sim.ship), reach = shot.speed * shot.life;
  const hold = Math.min(close ?? HOLD, 0.8 * reach), near = close ? 12 : NEAR;
  const hand = createRng(seed * 131 + 7).fork('hand');
  const gauss = () => Math.sqrt(-2 * Math.log(1 - hand.next())) * Math.cos(2 * Math.PI * hand.next());
  const keep = Math.exp(-DT / CALM), kick = Math.sqrt(1 - keep * keep) * ((WANDER * Math.PI) / 180);
  const out = new Vector3(), spot = new Vector3(), goal = new Vector3(), up = new Vector3();
  const taken = {}, mind = { slot: 0, held: false, heldFor: 0 };
  const tally = { known: new Set(), launched: 0, seen: 0, samples: [], next: 0 };
  let yaw = 0, pitch = 0, away = 0, press = 0, stale = 0, left = Infinity, on = null, skip = 0, standOff = hold, replan = 0, fired = 0, started = -1;
  for (let i = 0; i * DT < LIMIT + 10; i++) {
    const t = i * DT, cap = sim.capitals[0];
    let target = null, best = Infinity;
    if (cap && cap.arrival <= 0) {
      if (started < 0) started = t;
      for (const p of counting(cap)) {
        const gap = p.flight.position.distanceTo(f.position) * (p === on ? 0.7 : 1);
        if (gap < best) [target, best] = [p, gap];
      }
    }
    let fire = false, throttle = 1, boost = false, second = { select: mind.slot, secondary: false };
    if (target) {
      if (target !== on) { on = target; skip = 0; stale = 0; left = Infinity; replan = 0; }
      const hp = target.dmg.hull + target.dmg.shield;
      const range = target.flight.position.distanceTo(f.position), clear = clearLine(cap, f.position, target);
      stale = hp < left - 1e-9 ? 0 : stale + DT;
      left = Math.min(left, hp);
      if (stale > STALE && clear && range < reach) { skip += 3; stale = 0; replan = 0; }
      if ((replan -= DT) <= 0) { replan = 0.5; standOff = lineOn(cap, target, hold, skip, out); }
      spot.copy(target.flight.position).addScaledVector(out, target.radius + standOff);
      const gap = B.shipGap(cap, f.position, 1);
      press -= DT;
      if (away > 0) { away -= DT; if (away <= 0) press = PRESS; } else if (gap < near && press <= 0) away = BREAK;
      _rel.copy(target.flight.velocity).sub(f.velocity);
      _aim.copy(ai.leadTarget(f.position, target.flight.position, _rel, shot.speed, _a) ?? target.flight.position).sub(f.position).normalize();
      const shoot = clear && range < Math.min(reach, hold * 1.5 + target.radius) && away <= 0;
      if (shoot) {
        yaw = yaw * keep + gauss() * kick;
        pitch = pitch * keep + gauss() * kick;
        _right.crossVectors(_aim, Math.abs(_aim.y) < 0.9 ? _n.set(0, 1, 0) : _n.set(1, 0, 0)).normalize();
        _top.crossVectors(_right, _aim);
        goal.copy(_aim).addScaledVector(_right, yaw).addScaledVector(_top, pitch).normalize();
        flight.forwardOf(f.quaternion, _fwd);
        const onIt = _fwd.angleTo(_aim) < Math.max(0.08, Math.atan(target.radius / Math.max(1, range)));
        fire = onIt;
        throttle = range > hold + target.radius ? 1 : -1;
        second = secondary(sim, mind, onIt, range);
      } else {
        // round the hull to the spot: straight there if nothing is in the way, else out from its axis first
        goal.copy(spot);
        if (B.shipHit(cap, f.position, spot, 6, 1) !== null) {
          _a.copy(f.position).sub(cap.flight.position);
          _b.set(0, 0, -1).applyQuaternion(cap.flight.quaternion);
          const along = _a.dot(_b);
          _a.addScaledVector(_b, -along);
          if (_a.lengthSq() < 1) _a.set(0, 1, 0);
          const want = _d.copy(spot).sub(cap.flight.position);
          const wantAlong = want.dot(_b);
          want.addScaledVector(_b, -wantAlong).normalize();
          _a.normalize();
          const round = _a.angleTo(want) > 0.6;
          if (round) _a.lerp(want, 0.45).normalize();
          if (!round && stale > LOST) goal.copy(spot).addScaledVector(out, IN); // hung over something that overhangs the spot: in along the clear line itself
          else goal.copy(cap.flight.position).addScaledVector(_b, round ? along : along + (wantAlong - along) * 0.6).addScaledVector(_a, 290);
        }
        goal.sub(f.position).normalize();
        boost = range > 500;
        if (away > 0) goal.addScaledVector(_a.copy(f.position).sub(cap.flight.position).normalize(), 1.5).normalize();
      }
      if (fire) fired++;
    } else goal.set(0, 0, -1).applyQuaternion(f.quaternion);
    const roles = new Map(sim.enemies.map((e) => [e.id, e.role]));
    const before = d.hull + d.shield;
    sim.hurtYou.by = -1;
    flight.upOf(f.quaternion, up);
    sim.step(DT, { aimDir: goal, aimUp: up, throttle, boost, fire, modules: gear ? [true, true, true] : [started >= 0], ...second });
    const hurt = before - d.hull - d.shield;
    if (hurt > 0) {
      const by = sim.hurtYou.by >= 0 ? roles.get(sim.hurtYou.by) ?? 'gone' : 'hull';
      taken[by] = (taken[by] ?? 0) + hurt;
    }
    sim.drainEvents();
    if (started >= 0) scrambleTally(tally, sim, t - started);
    if (sim.capitals[0]?.crippled) return { time: t - started, taken, trigger: fired / Math.max(1, i), tally };
  }
  return { time: Infinity, taken, trigger: fired / (LIMIT / DT), tally };
}

/** The secondary to hold or let go this step: each with a charge in turn, held till it is ready, then released. */
function secondary(sim, mind, onIt, range) {
  const list = sim.player.secondaries ?? [], s = list[mind.slot];
  if (mind.held && s) {
    mind.heldFor += DT;
    const ready = s.use === 'lock' ? s.phase === 'locked' : s.use === 'paint' ? s.painted.length >= s.stats.targets || mind.heldFor > 1.8
      : s.chargeT >= s.stats.chargeTime + (s.stats.overchargeTime ?? 0) - 1e-9 && onIt;
    if (!ready && mind.heldFor < 4) return { select: mind.slot, secondary: true };
    mind.held = false;
    return { select: mind.slot, secondary: false };
  }
  const next = range > 700 ? -1 : list.findIndex((x) => x.charges > 0);
  if (next < 0) return { select: mind.slot, secondary: false };
  if (next !== mind.slot) { mind.slot = next; return { select: next, secondary: false }; }
  mind.held = true;
  mind.heldFor = 0;
  return { select: mind.slot, secondary: true };
}

const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };
const seeds = Number(opts.seeds ?? 3), sector = Number(opts.sector ?? 8);
const names = (opts.gear ?? opts.loadout)?.split(',') ?? Object.keys(SHIPS);
console.log(`seconds to cripple, sector ${sector}, middle of ${seeds}`);
for (const design of opts.design?.split(',') ?? Object.keys(HOLDER)) {
  for (const name of names) {
    const runs = Array.from({ length: seeds }, (_, k) => fly(design, name, k + 1, sector));
    const cell = (r) => (r.time === Infinity ? `${LIMIT}+` : r.time.toFixed(0));
    const time = middle(runs.map((r) => r.time));
    console.log(`${design.padEnd(9)} ${name.padEnd(9)} ${(time === Infinity ? `${LIMIT}+` : time.toFixed(0)).padStart(5)}   (${runs.map(cell).join(' ')})  on trigger ${Math.round(100 * middle(runs.map((r) => r.trigger)))}%`);
    if (opts.fighters) {
      const all = runs.flatMap((r) => r.tally.samples), late = runs.flatMap((r) => r.tally.samples.slice(90));
      const launched = runs.reduce((n, r) => n + r.tally.launched, 0), seen = runs.reduce((n, r) => n + r.tally.seen, 0);
      console.log(`          fighters: ${launched} from its bays, ${launched ? Math.round((100 * seen) / launched) : 0}% in view; out mean ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(1)}, most ${Math.max(...all)}, after 90 s ${late.length ? `${Math.min(...late)} to ${Math.max(...late)}` : 'none'}`);
    }
    if (opts.taken) {
      console.log(`          cripples ${runs.filter((r) => r.time < Infinity).length} of ${seeds}, harm taken ${Math.round(middle(runs.map((r) => Object.values(r.taken).reduce((a, b) => a + b, 0))))}`);
      const roles = [...new Set(runs.flatMap((r) => Object.keys(r.taken)))];
      console.log(`          taken: ${roles.map((role) => `${role} ${Math.round(middle(runs.map((r) => r.taken[role] ?? 0)))}`).join(', ')}`);
    }
  }
}
