// A capital's finisher (the capital raid design, §4 and §6). In a raid, with its third section down and the win paid, the
// ship holds still and counts down to its jump: finish it first and it breaks up, from the end farther from you, for
// FINISH_SHARE more; miss and it jumps away crippled. In a fleet battle one opens as a capital's bar reaches zero (its
// core exposed: see capitalfight.js), and unless you take it its foe's guns do. The Meridian's is the run past its shells: a coupling under each
// shell's starboard lip, and a lane down that flank past all three (its plan names them). The Bastion's is its forge, struck from near while columns
// of flame rise round it. The numbers and the lane are pure; `openFinisher` flies one with what the world hands it
// (see world.js). Every draw is from the stream it is handed.
import { Quaternion, Vector3 } from 'three';
import { hullPoint, shotRadius, toLocal } from './boss.js';
import { mountOn, bossParts } from './bossparts.js';
import { chaseBlasts, cutSection } from './capitalbreak.js';
import { FLANK_GUNS, VOLLEY_STAGGER, layLast } from './broadside.js';
import { coreOf } from './capitalfight.js';
import { solidGap } from './solids.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { BREATH_FROM, HEART } from '../gen/hiveplan.js';
import { ENGINE, TURRET } from './capitalraid.js';
import { FINISH_SHARE, capitalPay } from './bosspay.js';
import { fireKind } from './sides.js';

/** Each design's finisher: the run past its shells, the forge or the maw. */
export const FINISHER_KINDS = Object.freeze({ meridian: 'shells', bastion: 'forge', hiveark: 'maw' });
/** Seconds from the cripple to its jump… */
export const JUMP_TIME = Object.freeze({ meridian: 75, bastion: 60, hiveark: 60 });
/** …and more for each engine of its broken, before or during. */
export const JUMP_PER_ENGINE = 10;
/** The roles of a finisher's parts. */
export const COUPLING = 'coupling', FORGE = 'forge';

/** The run's clock, from the first coupling hit (seconds). */
export const RUN_TIME = 30;
/** A shell flashes across the slot under its lip this often, the shells in turn, after glowing for FLASH_GLOW… */
export const FLASH_EVERY = 4, FLASH_GLOW = 1;
/** …hurting and shoving (a jelly's numbers) anyone in the slot this near its coupling. */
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

/** The lane runs this far along the ship each way. */
export const LANE_END = 420;
/** The point of `plan`'s lane past its shells at `z` along the ship, in the capital's frame, into `out`. */
export function lanePoint({ lane }, z, out) {
  let i = 0;
  while (i < lane.length - 2 && z > lane[i + 1][2]) i++;
  const [a, b] = [lane[i], lane[i + 1]], t = Math.min(1, Math.max(0, (z - a[2]) / (b[2] - a[2])));
  return out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z);
}
/** Whether `local` (the capital's frame) is in the slot of `plan` its lane runs in: down one flank, between its shells' lips and their fellows'. */
export const inSlot = ({ slot: { x, y } }, local) => local.x > x[0] && local.x < x[1] && local.y > y[0] && local.y < y[1];

/** The mounts of a finisher's parts on a capital of `design`, in its frame: a coupling on each shell, or the forge's head. */
export function finisherMounts(design) {
  if (FINISHER_KINDS[design] === 'forge') return [{ kind: FORGE, pos: [0, 44, 0], normal: [0, 1, 0] }];
  if (FINISHER_KINDS[design] === 'maw') return [{ kind: FORGE, pos: [...HEART], normal: [0, 0, -1], variant: 'hiveark' }];
  return CAPITAL_PLANS[design].shells.map(({ coupling }, shell) => ({ kind: COUPLING, shell, pos: [...coupling.pos], normal: [...coupling.normal] }));
}

/** A torn shell lifts off the hull and slides back along it at these, its leading edge rising at this rate: no further, all told, than a section flies off, whose way is what a warp gate is held clear by (capitalbreak.js breakupDrift). */
const TEAR_LIFT = 5, TEAR_SPEED = 6, TEAR_SPIN = 0.03;
/** A part this near a shell stands on it. */
const ON_SHELL = 3;
/** The roles of a finisher's parts: only the player's fire breaks them, and in a battle all of it (see world.js hurt). */
export const isFinisherPart = (p) => p.role === COUPLING || p.role === FORGE;

const _local = new Vector3(), _at = new Vector3(), _way = new Vector3(), _turn = new Quaternion();

/**
 * The finisher of capital `cap` opens. `world` is what it flies with: `{ sim, player, emit, rng (the break-ups'),
 * newId, addPart(host, plan, mount), destroy(part), despawn(part), hurt(amount, fromDir, kind) (on the player) }`.
 * `parts` its couplings or forge (the world takes every part off a capital that has gone, see world.js stepFleets); `jump` seconds left; `run` the run's clock (null: none running); `shell` and
 * `flash` the shell that flashes next and the seconds to it; `time` the forge's columns' clock; `over` null, 'finished'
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

  /** Shell `i` tears loose: what stands on it blows, its solids leave the hull for a section lifting off it and sliding `back` along the ship. */
  function tear(i, back) {
    const { piece } = cap.plan.shells[i], own = cap.plan.solids.map((s) => s.piece === piece), specs = cap.plan.solids.filter((_, k) => own[k]);
    const solids = new Set(hullSolids.filter((_, k) => own[k]));
    for (const p of cap.parts ?? []) if (p.alive && !isFinisherPart(p) && [...solids].some((s) => solidGap(s, p.mount.offset) < ON_SHELL)) world.destroy(p);
    cap.hull.solids = cap.hull.solids.filter((s) => !solids.has(s));
    cap.hull.clusters = null;
    cap.solids = (cap.solids ?? cap.plan.solids).filter((s) => s.piece !== piece);
    const axis = new Vector3(0, 0, 1).applyQuaternion(cap.flight.quaternion), up = new Vector3(0, 1, 0).applyQuaternion(cap.flight.quaternion);
    const section = cutSection(cap, specs, world.newId(), up.multiplyScalar(TEAR_LIFT).addScaledVector(axis, back * TEAR_SPEED), { axis: new Vector3(1, 0, 0).applyQuaternion(cap.flight.quaternion), rate: back * TEAR_SPIN });
    sim.capitalWrecks.push(section);
    emit({
      type: 'shellTorn', id: cap.id, shell: i, piece, pos: hullPoint(cap, _local.fromArray(cap.plan.shells[i].coupling.pos), new Vector3()),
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
    } else if (kind === 'shells') cap.breakup = { t: 0, blasts: chaseBlasts(cap, world.rng, -1, reach), next: 0 }; // behind its shells, bow to stern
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
    strikes = kind === 'shells'
      ? mounts.flatMap(({ pos }, i) => (f.broken[i] ? [] : [{ i, pos }])).map((s, k) => ({ ...s, at: -k * STRIKE_GAP }))
      : Array.from({ length: FLANK_GUNS }, (_, k) => ({ i: 0, pos: mounts[0].pos, at: -k * VOLLEY_STAGGER }));
    const foe = sim.capitals.find((c) => c.id === core.foe);
    if (foe) foe.volley = layLast(foe, cap, strikes.map((s) => ({ pos: s.pos, at: core.left - s.at })));
  }

  /** One of them, `s`, lands: its coupling's shell tears loose; the last of them ends it. */
  function strike(s) {
    f.over = 'guns';
    f.run = null;
    emit({ type: 'broadsideHit', id: cap.id, from: core.foe, pos: hullPoint(cap, _local.fromArray(s.pos), new Vector3()), damage: 0 });
    if (kind === 'shells' && !f.broken[s.i]) {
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
      const missed = was !== null && inSlot(cap.plan, local) && parts.some((p, i) => {
        const z = cap.plan.shells[i].coupling.pos[2];
        return p.alive && (was - z) * (local.z - z) < 0;
      });
      if (missed || f.run <= 0) {
        f.run = null;
        for (const p of parts) if (p.alive) p.dmg.hull = p.dmg.hullMax;
        emit({ type: 'relight', id: cap.id });
      }
    }
    f.flash -= dt;
    if (f.broken[f.shell]) f.shell = next(f.shell);
    if (f.flash > 1e-9) return;
    f.flash += FLASH_EVERY;
    emit({ type: 'shellFlash', id: cap.id, shell: f.shell });
    if (inSlot(cap.plan, local) && Math.abs(local.z - cap.plan.shells[f.shell].coupling.pos[2]) < FLASH_DEEP + shotRadius(player)) {
      _way.set(1, 0, 0).applyQuaternion(cap.flight.quaternion); // out from the hull
      player.flight.velocity.addScaledVector(_way, FLASH_SHOVE);
      world.hurt(FLASH_DAMAGE * sim.difficulty.damage, _way.clone().negate(), fireKind(cap.side, TURRET));
    }
    f.shell = next(f.shell);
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
    shell: 0, flash: FLASH_EVERY, time: 0, over: null,
    step(dt) {
      if (f.over && f.over !== 'guns') return cap.alive; // breaking up
      if (flown && !f.over) {
        const local = toLocal(cap, player.flight.position, _at);
        (kind === 'shells' ? stepRun : stepForge)(dt, local);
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
