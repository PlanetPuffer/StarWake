// An enemy capital ship's working parts and its raid sector (see docs/superpowers/specs/2026-11-26-capital-ships-design.md
// §1, §2 and "Built: PR 2", and 2026-12-21-capital-raid-design.md §2): the numbers, its three sections and their steps,
// which parts are open, the crippled rule, the fighters it carries and how they come and go, and when
// a route card holds a capital. The world pins the parts on, flies the fighters and directs the sector (see world.js);
// the run draws the cards and plans the complement (see run.js). Pure: every draw is from the stream it is handed.
import { Vector3 } from 'three';
import { doorShut } from './capitaldoors.js';
import { hullPoint } from './boss.js';

import { SOLO } from './sectormix.js';
import { SIDE_IDS } from './sides.js';

/** The capital ship each side flies, by its design (see gen/capitalplan.js); a side without one has no raid sectors. */
export const CAPITALS = Object.freeze({ compact: 'meridian', hegemony: 'bastion' });
/**
 * The capitals an unaligned pilot meets in a raid: only the Meridian (the coordinating session's ruling on capital
 * ships PR 3, see its "Built"). Every player picks a side on first launch, so an unaligned pilot flies only in tests,
 * the harness and the title's backdrop; a side's pilot meets the other playable side's capital.
 */
export const UNALIGNED_MEETS = Object.freeze(new Set(['meridian']));

/**
 * A capital raid is a rival's space from this sector (the bands put it here, see tests/curve.test.js: from sector 7 a
 * Hegemony pilot's step into one from the Compact's space before it is a wall)…
 */
export const CAPITAL_RAID_FROM = 8;
/** …each such card one with these odds (drawn on its own stream, see raidCard)… */
export const CAPITAL_RAID_ODDS = 0.3;
/** …and a run meets at most this many. */
export const CAPITAL_RAIDS_MOST = 2;

/** The roles of its parts: its point-defence turrets, the Bastion's terrace batteries, its bays, engines and ring emitters… */
export const TURRET = 'pdturret', BATTERY = 'terracegun', BAY = 'bay', ENGINE = 'engine', EMITTER = 'emitter';
/** …its sections' fire-control nodes, and the Bastion's coolant lines. */
export const NODE = 'firenode', COOLANT = 'coolant';
/** Its guns. */
export const TURRETS = Object.freeze(new Set([TURRET, BATTERY]));
/** Its bays, as a set of roles alongside TURRETS. */
export const BAYS = Object.freeze(new Set([BAY]));
/**
 * A section's steps in order, each the parts of one role in it: open it (its ring's emitters, its batteries or its
 * coolant lines, whichever it has), silence it (its fire control), gut it (its bay). A step done early stays done.
 */
export const STEPS = Object.freeze([['shield', EMITTER], ['batteries', BATTERY], ['coolant', COOLANT], ['control', NODE], ['bay', BAY]]
  .map(([id, role]) => Object.freeze({ id, role })));

/** A section fallen slows the ship by this share of its full speed… */
export const SECTION_SLOW = 1 / 3;
/** …and rolls it this far (radians) about its length, at this rate: a fresh side. */
export const SECTION_ROLL = Math.PI / 2;
export const SECTION_ROLL_RATE = (3 * Math.PI) / 180;

/** Crippled, it drifts: its way slows by this share a second (from its crawl, about 60 more at most)… */
export const DRIFT_DRAG = 0.1;
/** …and it rolls over about its length this fast (radians a second), dead in space. */
export const CRIPPLED_ROLL = (0.6 * Math.PI) / 180;

const _middle = new Vector3(), _at = new Vector3();

/**
 * The fighters it carries: its complement is this share of what its sector's waves would be (see run.js
 * planComplement): less than half, as its turrets fight beside them and its repaired fighters come back (the bands
 * put it here, with the turrets' fire interval, see tests/curve.test.js).
 */
export const COMPLEMENT_SHARE = 0.47;
/** The first of its groups, this much of it, warp in beside it as its escort; the rest launch from its bays. */
export const ESCORT_SIZE = 3;
/** Each bay launches its next group this often while the field has room for it… */
export const LAUNCH_EVERY = 5;
/** …each ship of a group this long after the one before, out of the same mouth (as a carrier boss's bays fling them). */
export const LAUNCH_RIPPLE = 0.45;
/** A fighter of its whose hull falls to this share breaks off for a bay… */
export const RETREAT_AT = 0.4;
/** …where it is repaired and rearmed over this long, and comes back out. */
export const REPAIR_TIME = 9;
/** A docking fighter makes for this far out in front of its bay's mouth before it turns in… */
export const APPROACH = 70;
/** …once it is this near that point. */
export const LINED_UP = 25;

/** A raid's escort jumps in this far off the capital's flank toward you, and this far apart along it. */
export const ESCORT_OUT = 260;
export const ESCORT_SPREAD = 40;
/** A raid's capital warps in this far ahead of you as the sector opens, broadside, so you watch it come. */
export const RAID_AHEAD = 750;

/** The section of part `p` of a capital (an emitter's: the one it shields), or null: an engine's. */
export const sectionOf = (p) => (p.role === EMITTER ? p.mount.shields : p.mount.section);

/**
 * Section `s` of `cap`'s steps, those it has parts for, in order: each `{ id, role, down, total }` things, the bays that
 * burn together one thing.
 */
export function stepsOf(cap, s) {
  const out = [];
  for (const { id, role } of STEPS) {
    const things = new Map(); // by its twin group, or itself: whether all of it is down
    for (const p of cap.parts) {
      if (p.role !== role || sectionOf(p) !== s) continue;
      const key = p.mount.twin ?? p;
      things.set(key, (things.get(key) ?? true) && !p.alive);
    }
    if (things.size) out.push({ id, role, down: [...things.values()].filter(Boolean).length, total: things.size });
  }
  return out;
}

/** The step to do next in section `s` of `cap`, or null: it has fallen. */
export const jobOf = (cap, s) => stepsOf(cap, s).find((step) => step.down < step.total) ?? null;

/** Whether `cap` (one carrying parts) is crippled: all its sections' steps done. */
export const crippled = (cap) => cap.plan.sections.every((_, s) => jobOf(cap, s) === null);

/**
 * `cap`'s state read off its parts, again whenever one goes down (and as they are pinned on): `shields`, the sections
 * an emitter still shields; `silent`, those whose fire control is down; `fallen`, those whose steps are all done. In a
 * raid a fallen section stays fallen; in a battle it is read afresh, so a repaired part brings it back. Returns how many
 * sections have newly fallen.
 */
export function settle(cap) {
  const was = cap.fallen.size;
  if (cap.battle) cap.fallen.clear();
  cap.shields.clear();
  cap.silent.clear();
  cap.plan.sections.forEach((_, s) => {
    if (cap.parts.some((p) => p.alive && p.role === EMITTER && p.mount.shields === s)) cap.shields.add(s);
    if (!cap.parts.some((p) => p.alive && p.role === NODE && p.mount.section === s)) cap.silent.add(s);
    if (jobOf(cap, s) === null) cap.fallen.add(s);
  });
  return Math.max(0, cap.fallen.size - was);
}

/** The share of its engines standing (1 with none planned): its speed and its turn. */
export function driveOf(cap) {
  const engines = cap.parts.filter((p) => p.role === ENGINE);
  return engines.length ? engines.filter((p) => p.alive).length / engines.length : 1;
}

/** Whether part `p` of a capital is shielded: a turret, bay or node in a section whose ring's emitters still stand. */
export const shielded = (p) => (p.role === TURRET || p.role === BAY || p.role === NODE) && p.mount.host.shields.has(p.mount.section);

/** Whether part `p` of a capital is a bay behind its shut door (see capitaldoors.js): it takes no damage. */
export const behindDoor = (p) => p.role === BAY && doorShut(p.mount.host, p.mount.bay);

/** Whether part `p` of a capital is in a section that has fallen: it fires and launches nothing. */
export const dark = (p) => p.mount.host.fallen.has(sectionOf(p));

/** Whether part `p` of a capital is a point-defence turret gone dark: its section's fire control, or its section, down. */
export const silenced = (p) => p.role === TURRET && (p.mount.host.silent.has(p.mount.section) || dark(p));

/**
 * Whether part `p` of a capital is open to you: neither shielded, behind a shut door nor dark. The one question aim
 * assist, locks, your wing and bombers ask of a part (see ai.js targetable); a closed one still stops a shot.
 */
export const open = (p) => !shielded(p) && !behindDoor(p) && !silenced(p) && !dark(p);

/** Whether part `p` is one of the things its section's step in hand asks for. */
export function counts(p) {
  const s = sectionOf(p);
  return s !== null && jobOf(p.mount.host, s)?.role === p.role;
}

/**
 * The job `cap` asks of a player at `from` (a world point), or null once it is crippled: in the section they are
 * engaged with (`cap.engaged`, the one whose part they last damaged) while it stands, else the nearest standing, the
 * step to do next: `{ section, name, id, down, total, where }` (`where`: where on the ship its parts are).
 */
export function raidJob(cap, from) {
  let best = null, near = Infinity;
  cap.plan.sections.forEach(({ z }, s) => {
    if (cap.fallen.has(s)) return;
    const d = s === cap.engaged ? -1 : hullPoint(cap, _middle.set(0, 0, z), _at).distanceToSquared(from);
    if (d < near) [best, near] = [s, d];
  });
  if (best === null) return null;
  const { id, down, total } = jobOf(cap, best);
  return { section: best, name: cap.plan.sections[best].name, id, down, total, where: cap.plan.where[id] };
}

/**
 * The parts of `cap` its pay less the clear's is split over (see bosspay.js): every one but its small guns, the bays
 * that burn together counted once.
 */
export function paidParts(cap) {
  const twins = new Set();
  return cap.parts.filter((p) => p.role !== TURRET && (p.mount.twin === null || (!twins.has(p.mount.twin) && twins.add(p.mount.twin))));
}

/** How many of `groups`, from the first, make its escort: up to ESCORT_SIZE ships, one group at least. */
export function escortOf(groups) {
  let n = 0, ships = 0;
  while (n < groups.length && (n === 0 || ships + groups[n].count <= ESCORT_SIZE)) ships += groups[n++].count;
  return n;
}

/**
 * Whether a route card for sector `k` of `mix` (see sectormix.js) held by `territory`, drawn for a pilot of `side` (a
 * side's id, null unaligned), holds a capital raid, and whose: the design of the capital of the side whose space it is
 * (see CAPITALS), or null. Only a solo sector in a rival's space from CAPITAL_RAID_FROM (never a squadron's attack
 * there nor an objective drawn there: a raid is a solo sector), never a planet sector, while the run has met (and the
 * cards beside it hold, `drawn`) fewer than CAPITAL_RAIDS_MOST (`raids` counts both) and none of the cards beside it
 * holds one, with CAPITAL_RAID_ODDS from `rng` (drawn for every card, so one card's draw never shifts another's). Only a side in
 * CAPITALS has one, and an unaligned pilot meets only those in UNALIGNED_MEETS: a Compact pilot meets the Bastion, a
 * Hegemony or an unaligned pilot the Meridian.
 */
export function raidCard(rng, { k, mix, side, territory, planet, raids, drawn = 0 }) {
  const roll = rng.next();
  if (k < CAPITAL_RAID_FROM || planet || drawn > 0 || raids >= CAPITAL_RAIDS_MOST || mix.kind !== SOLO.kind || territory.kind !== 'rival') return null;
  const design = raidCapital(side, territory.sides[0]);
  return design && roll < CAPITAL_RAID_ODDS ? design : null;
}

/** The capital a pilot of `side` (null unaligned) meets in a raid in `holder`'s space (see raidCard), or null: none. */
export function raidCapital(side, holder) {
  const design = CAPITALS[holder] ?? null;
  return design && (SIDE_IDS.includes(side) || UNALIGNED_MEETS.has(design)) ? design : null;
}
