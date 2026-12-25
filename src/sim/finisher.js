// A capital's finisher (the capital raid design, §4 and §6). In a raid, with its third section down and the win paid, the
// ship holds still and counts down to its jump: finish it first and it breaks up, from the end farther from you, for
// FINISH_SHARE more; miss and it jumps away crippled. In a fleet battle one opens as a capital's bar reaches zero (its
// core exposed: see capitalfight.js), and unless you take it its foe's guns do. The Meridian's is the ring run: a coupling on each ring's inner
// face, a quarter turn apart, and a lane through all three. The Bastion's is its forge, struck from near while columns
// of flame rise round it. The numbers and the lane are pure; `openFinisher` flies one with what the world hands it
// (see world.js). Every draw is from the stream it is handed.
import { Quaternion, Vector3 } from 'three';
import { hullPoint, shotRadius, toLocal } from './boss.js';
import { mountOn, bossParts } from './bossparts.js';
import { chaseBlasts, cutSection } from './capitalbreak.js';
import { FLANK_GUNS, VOLLEY_STAGGER, layLast } from './broadside.js';
import { coreOf } from './capitalfight.js';
import { MERIDIAN } from '../gen/capitalplan.js';
import { BREATH_FROM, HEART } from '../gen/hiveplan.js';
import { ENGINE, TURRET } from './capitalraid.js';
import { FINISH_SHARE, capitalPay } from './bosspay.js';
import { fireKind } from './sides.js';

/** Each design's finisher: the ring run or the forge. */
export const FINISHER_KINDS = Object.freeze({ meridian: 'rings', bastion: 'forge', hiveark: 'maw' });
/** Seconds from the cripple to its jump… */
export const JUMP_TIME = Object.freeze({ meridian: 75, bastion: 60, hiveark: 60 });
/** …and more for each engine of its broken, before or during. */
export const JUMP_PER_ENGINE = 10;
/** The roles of a finisher's parts. */
export const COUPLING = 'coupling', FORGE = 'forge';

/** The ring run's clock, from the first coupling hit (seconds). */
export const RUN_TIME = 30;
/** A ring flashes across its own plane this often, the rings in turn, after glowing for FLASH_GLOW… */
export const FLASH_EVERY = 4, FLASH_GLOW = 1;
/** …hurting and shoving (a jelly's numbers) anyone inside it this near its plane. */
export const FLASH_DAMAGE = 12, FLASH_SHOVE = 35, FLASH_DEEP = 15;

/** A battle's foe lays its last shells this long before the window closes (their lanes glow first: see broadside.js), the first to land as it does, those on the couplings this far apart (s). */
export const LAST_SHELLS = 5, STRIKE_GAP = 1;

/** The blasts that chase you out stop this far short of where you were as you finished it. */
export const BLAST_TAIL = 40;

/** Only fire from within this of the forge harms it. */
export const FORGE_REACH = 180;
/** Its columns of flame, each at (x, z) on the canyon's floor, rising in turn: `glow` s of warning, `fire` s of flame, every `period`. */
export const COLUMN = Object.freeze({ period: 5, glow: 1, fire: 2, damage: 15, radius: 12, foot: 20, top: 220, bite: 0.25 });
export const COLUMNS = Object.freeze([[0, 42], [-71, 13], [-44, -34], [44, -34], [71, 13]].map(Object.freeze));
/** Column `i` at `t` seconds into the forge: 'glow', 'fire' or null. */
export function columnState(i, t) {
  const at = t - (i * COLUMN.period) / COLUMNS.length;
  if (at < 0) return null;
  const s = at % COLUMN.period;
  return s < COLUMN.glow ? 'glow' : s < COLUMN.glow + COLUMN.fire ? 'fire' : null;
}
/** The column a ship of `radius` at `local` (the capital's frame) is in, or -1. */
export function columnAt(local, radius) {
  if (local.y < COLUMN.foot - radius || local.y > COLUMN.top + radius) return -1;
  return COLUMNS.findIndex(([x, z]) => Math.hypot(local.x - x, local.z - z) < COLUMN.radius + radius);
}

/** The Hive-ark's: its heart down its gaping maw, breathing out on the forge's beat this far ahead of its lips. */
export const BREATH = Object.freeze({ long: 150, radius: 34, lips: BREATH_FROM });
/** Whether a ship of `radius` at `local` (the capital's frame) is in the way of the maw's breath. */
export function inBreath(local, radius) {
  return local.z < BREATH.lips && local.z > BREATH.lips - BREATH.long && Math.hypot(local.x, local.y - HEART[1]) < BREATH.radius + radius;
}

/** The Meridian's rings, fore to aft, and the way (radians about its axis) each one's coupling faces out: top, starboard, belly. */
const RINGS = MERIDIAN.rings;
export const COUPLING_ANGLES = Object.freeze([Math.PI / 2, 0, -Math.PI / 2]);
const RING_GAP = RINGS[1].z - RINGS[0].z;
/** The lane runs this far along the ship each way… */
export const LANE_END = 420;
/** …passing the fore and aft rings this far from the axis, the middle one LANE_MIDDLE further, and swinging LANE_SWING wider between. */
export const LANE_RADIUS = 112, LANE_MIDDLE = 12, LANE_SWING = 30;
/** Past the end rings the lane's turn eases off over this: longer and it runs into the hull. */
const LANE_EASE = 60;

/** The lane's point at `z` along the ship, in the capital's frame, into `out`. */
export function lanePoint(z, out) {
  const k = Math.min(1, Math.abs(z) / RING_GAP);
  // A quarter turn about the spine from each end ring to the middle one, easing out beyond them: no corner to fly.
  const past = Math.max(0, Math.min(LANE_EASE, Math.abs(z) - RING_GAP));
  const angle = -Math.sign(z) * (Math.PI / 2) * (k + (past - past ** 2 / (2 * LANE_EASE)) / RING_GAP);
  const r = LANE_RADIUS + LANE_MIDDLE * Math.cos((k * Math.PI) / 2) ** 2 + LANE_SWING * Math.sin(k * Math.PI) ** 2;
  return out.set(r * Math.cos(angle), r * Math.sin(angle), z);
}

/** The mounts of a finisher's parts on a capital of `design`, in its frame: a coupling in each ring, or the forge's head. */
export function finisherMounts(design) {
  if (FINISHER_KINDS[design] === 'forge') return [{ kind: FORGE, pos: [0, 44, 0], normal: [0, 1, 0] }];
  if (FINISHER_KINDS[design] === 'maw') return [{ kind: FORGE, pos: [...HEART], normal: [0, 0, -1], variant: 'hiveark' }];
  return RINGS.map((r, i) => {
    const c = Math.round(Math.cos(COUPLING_ANGLES[i])), s = Math.round(Math.sin(COUPLING_ANGLES[i]));
    return { kind: COUPLING, ring: i, pos: [c * r.inner, s * r.inner, r.z], normal: [-c, -s, 0] };
  });
}

/** The indices into `plan.solids` of ring `i`'s own: the ring, its spokes and its main battery. */
export function ringSolids(plan, i) {
  const { z } = plan.rings[i];
  return plan.solids.flatMap((s, k) => (((s.part === 'ring' || s.part === 'spoke') && s.center[2] === z) || s.mount?.startsWith(`main-ring${i + 1}-`) ? [k] : []));
}

/** A torn ring slides back along the hull at this, turning this fast about it. */
const TEAR_SPEED = 14, TEAR_SPIN = 0.05;
/** The roles of a finisher's parts: only the player's fire breaks them, and in a battle all of it (see world.js hurt). */
export const isFinisherPart = (p) => p.role === COUPLING || p.role === FORGE;
/** A part this far off the axis stands on a ring, not the spine. */
const ON_RING = 120;

const _local = new Vector3(), _at = new Vector3(), _way = new Vector3(), _turn = new Quaternion();

/**
 * The finisher of capital `cap` opens. `world` is what it flies with: `{ sim, player, emit, rng (the break-ups'),
 * newId, addPart(host, plan, mount), destroy(part), despawn(part), hurt(amount, fromDir, kind) (on the player) }`.
 * `parts` its couplings or forge (the world takes every part off a capital that has gone, see world.js stepFleets); `jump` seconds left; `run` the ring run's clock (null: none running); `ring` and
 * `flash` the ring that flashes next and the seconds to it; `time` the forge's columns' clock; `over` null, 'finished'
 * (breaking up), 'jumped' or 'guns' (its foe's shells landing). `step(dt)` returns false once the ship has broken up or
 * jumped. `turnsAway(shooter)`: whether the forge's heat turns away fire from there. `finish()` finishes it at once (debug).
 *
 * A capital whose core is exposed is a fleet battle's: it runs on the core's window instead of a jump (`jump` null), pays
 * nothing itself (the battle's clear does) and its foe's guns end it as the window closes. Not `flown` (your own, or one
 * with no parts), there is nothing on it to shoot and nothing of it hurts you: it only ends that way.
 */
export function openFinisher(cap, world, { flown = true } = {}) {
  const { sim, player, emit } = world;
  const kind = FINISHER_KINDS[cap.design], { core } = cap, mounts = finisherMounts(cap.design);
  cap.holding = true;
  cap.roll = 0;
  cap.flight.velocity.set(0, 0, 0);
  const hullSolids = cap.hull.solids.slice(0, cap.plan.solids.length); // by the plan's index, before any leaves
  const parts = flown ? bossParts({ partMounts: mounts, radius: cap.radius }, cap.look).map((p) => world.addPart(cap, p.plan, mountOn(p.mount, cap.parts))) : [];
  const engines = () => {
    let down = 0;
    for (const p of cap.parts ?? []) if (p.role === ENGINE && !p.alive) down++;
    return down;
  };
  let knocked = engines(), bite = 0, was = null;
  let strikes = null; // its foe's last shells once laid, the first to land first: `{ i (of `mounts`), pos, at (the window left as it lands) }`

  /** Ring `i` tears loose: what stands on it blows, its solids leave the hull for a section sliding `back` along the ship. */
  function tear(i, back) {
    const { z, half } = cap.plan.rings[i];
    for (const p of cap.parts ?? []) {
      const o = p.mount.offset;
      if (p.alive && !isFinisherPart(p) && Math.abs(o.z - z) <= half + 1 && Math.hypot(o.x, o.y) > ON_RING) world.destroy(p);
    }
    const gone = ringSolids(cap.plan, i), solids = new Set(gone.map((k) => hullSolids[k])), specs = gone.map((k) => cap.plan.solids[k]);
    cap.hull.solids = cap.hull.solids.filter((s) => !solids.has(s));
    cap.hull.clusters = null;
    cap.solids = (cap.solids ?? cap.plan.solids).filter((s) => !specs.includes(s));
    const axis = new Vector3(0, 0, 1).applyQuaternion(cap.flight.quaternion);
    const section = cutSection(cap, specs, world.newId(), axis.clone().multiplyScalar(back * TEAR_SPEED), { axis, rate: back * TEAR_SPIN });
    sim.capitalWrecks.push(section);
    emit({
      type: 'ringTorn', id: cap.id, ring: i, pos: hullPoint(cap, _local.set(0, 0, z), new Vector3()),
      sections: [{ id: section.id, solids: section.solids, mid: section.mid, colors: section.colors, position: section.flight.position.clone(), quaternion: section.flight.quaternion.clone() }],
    });
  }

  /** The way along the ship behind you: -1 toward its bow. */
  const behindYou = () => (_way.copy(player.flight.velocity).applyQuaternion(_turn.copy(cap.flight.quaternion).invert()).z > 0 ? -1 : 1);

  /** It is done for, `by` 'player' or 'capital' (its foe's guns), and starts to break up. */
  function finish(by) {
    f.over = 'finished';
    f.run = null;
    cap.finishedBy = by;
    for (const p of parts) if (p.alive) world.despawn(p); // a skip leaves them standing: nothing to shoot on a ship done for
    const reach = cap.plan.length * 0.45;
    if (by === 'player') { // from the end farther from you to just short of you
      const { z } = toLocal(cap, player.flight.position, _local), end = z > 0 ? -1 : 1;
      cap.breakup = { t: 0, blasts: chaseBlasts(cap, world.rng, end, Math.max(-reach, Math.min(reach, z + end * BLAST_TAIL))), next: 0 };
    } else if (kind === 'rings') cap.breakup = { t: 0, blasts: chaseBlasts(cap, world.rng, -1, reach), next: 0 }; // behind its rings, bow to stern
    if (core) {
      emit({ type: 'capitalDown', id: cap.id, by, finisher: by === 'player' ? player.id : core.foe, pos: coreOf(cap, new Vector3()) });
      return;
    }
    const pay = Math.round(10 * capitalPay(sim.sector ?? 1) * sim.incursionPay * FINISH_SHARE);
    sim.score += pay;
    emit({ type: 'capitalFinished', id: cap.id, design: cap.design, pay, pos: cap.flight.position.clone() });
  }

  function jump() {
    f.over = 'jumped';
    f.run = null;
    cap.alive = false;
    sim.capitals.splice(sim.capitals.indexOf(cap), 1);
    emit({ type: 'capitalJumpOut', id: cap.id, design: cap.design, pos: cap.flight.position.clone() });
  }

  /** Its foe's guns lay their last shells: one at each coupling still whole, bow to stern, or a broadside into its forge. */
  function fireLast() {
    strikes = kind === 'rings'
      ? mounts.flatMap(({ pos }, i) => (f.broken[i] ? [] : [{ i, pos }])).map((s, k) => ({ ...s, at: -k * STRIKE_GAP }))
      : Array.from({ length: FLANK_GUNS }, (_, k) => ({ i: 0, pos: mounts[0].pos, at: -k * VOLLEY_STAGGER }));
    const foe = sim.capitals.find((c) => c.id === core.foe);
    if (foe) foe.volley = layLast(foe, cap, strikes.map((s) => ({ pos: s.pos, at: core.left - s.at })));
  }

  /** One of them, `s`, lands: its coupling's ring tears loose; the last of them ends it. */
  function strike(s) {
    f.over = 'guns';
    f.run = null;
    emit({ type: 'broadsideHit', id: cap.id, from: core.foe, pos: hullPoint(cap, _local.fromArray(s.pos), new Vector3()), damage: 0 });
    if (kind === 'rings' && !f.broken[s.i]) {
      f.broken[s.i] = true;
      if (parts[s.i]?.alive) world.despawn(parts[s.i]);
      tear(s.i, -1); // toward its bow, behind them
    }
    if (strikes.length === 0) finish('capital');
  }

  /** The core's window a step on: once it is all but up its foe fires, and the first shell lands as it closes. */
  function stepWindow(dt) {
    core.left -= dt;
    if (!strikes && core.left <= LAST_SHELLS) fireLast();
    while (strikes?.length && core.left <= strikes[0].at + 1e-9) strike(strikes.shift());
  }

  function stepRun(dt, local) {
    let struck = false;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].alive || f.broken[i]) continue;
      f.broken[i] = struck = true;
      tear(i, behindYou());
    }
    if (f.broken.every(Boolean)) {
      finish('player');
      return;
    }
    struck ||= parts.some((p) => p.alive && p.dmg.hull < p.dmg.hullMax);
    if (f.run === null) {
      if (struck) f.run = RUN_TIME;
    } else {
      f.run -= dt;
      const missed = was !== null && parts.some((p, i) => {
        const z = cap.plan.rings[i].z;
        return p.alive && (was - z) * (local.z - z) < 0 && Math.hypot(local.x, local.y) < cap.plan.rings[i].inner;
      });
      if (missed || f.run <= 0) {
        f.run = null;
        for (const p of parts) if (p.alive) p.dmg.hull = p.dmg.hullMax;
        emit({ type: 'relight', id: cap.id });
      }
    }
    f.flash -= dt;
    if (f.broken[f.ring]) f.ring = next(f.ring);
    if (f.flash > 1e-9) return;
    f.flash += FLASH_EVERY;
    const { z, inner } = cap.plan.rings[f.ring], r = Math.hypot(local.x, local.y);
    emit({ type: 'ringFlash', id: cap.id, ring: f.ring });
    if (r < inner && Math.abs(local.z - z) < FLASH_DEEP + shotRadius(player)) {
      _way.set(local.x, local.y, 0).normalize().applyQuaternion(cap.flight.quaternion); // out from the ring's middle
      player.flight.velocity.addScaledVector(_way, FLASH_SHOVE);
      world.hurt(FLASH_DAMAGE * sim.difficulty.damage, _way.clone().negate(), fireKind(cap.side, TURRET));
    }
    f.ring = next(f.ring);
  }

  const next = (i) => {
    for (let k = 1; k <= parts.length; k++) if (!f.broken[(i + k) % parts.length]) return (i + k) % parts.length;
    return i;
  };

  function stepForge(dt, local) {
    if (!parts[0].alive) {
      f.broken[0] = true;
      finish('player');
      return;
    }
    f.time += dt;
    const c = kind === 'maw' ? (inBreath(local, shotRadius(player)) ? 0 : -1) : columnAt(local, shotRadius(player));
    if (c < 0 || columnState(c, f.time) !== 'fire') {
      bite = 0;
      return;
    }
    bite += dt;
    if (bite < COLUMN.bite - 1e-9) return;
    bite -= COLUMN.bite;
    _way.set(...(kind === 'maw' ? [0, 0, 1] : [0, -1, 0])).applyQuaternion(cap.flight.quaternion);
    world.hurt(COLUMN.damage * COLUMN.bite * sim.difficulty.damage, _way.clone(), fireKind(cap.side, TURRET));
  }

  const f = {
    cap, kind, flown, parts, broken: mounts.map(() => false), jump: core ? null : JUMP_TIME[cap.design] + JUMP_PER_ENGINE * knocked, run: null,
    ring: 0, flash: FLASH_EVERY, time: 0, over: null,
    step(dt) {
      if (f.over && f.over !== 'guns') return cap.alive; // breaking up
      if (flown && !f.over) {
        const local = toLocal(cap, player.flight.position, _at);
        (kind === 'rings' ? stepRun : stepForge)(dt, local);
        was = local.z;
      }
      if (f.over === 'finished') return true;
      if (core) {
        stepWindow(dt);
        return true;
      }
      const down = engines();
      f.jump += JUMP_PER_ENGINE * (down - knocked);
      knocked = down;
      if ((f.jump -= dt) <= 1e-9) jump();
      return f.over !== 'jumped';
    },
    turnsAway: (shooter) => !shooter || shooter.distanceTo(parts[0].flight.position) > FORGE_REACH,
    finish() {
      if (!f.over) finish('player');
    },
  };
  if (flown) emit({ type: 'finisherOpen', id: cap.id, design: cap.design, kind });
  return f;
}
