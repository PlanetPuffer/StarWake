// An enemy capital ship's working parts and its raid sector (see docs/superpowers/specs/2026-11-26-capital-ships-design.md
// §1, §2 and "Built: PR 2", and 2026-12-21-capital-raid-design.md §2): the numbers, its three sections and their steps,
// which parts are open, the crippled rule, the fighters it carries and how they come and go, and when
// a route card holds a capital. The world pins the parts on, flies the fighters and directs the sector (see world.js);
// the run draws the cards (see run.js). Pure: every draw is from the stream it is handed.
import { Vector3 } from 'three';
import { doorShut } from './capitaldoors.js';
import { hullPoint } from './boss.js';

import { SOLO } from './sectormix.js';
import { SIDE_IDS } from './sides.js';
import { ROOT } from './hiveark.js';

/** The capital ship each side flies, by its design (see gen/capitalplan.js): yours, and a fleet battle's. */
export const CAPITALS = Object.freeze({ compact: 'meridian', hegemony: 'bastion' });
/** The capital a raid meets in each holder's space: a side's own, and the Bloom's Hive-ark, which is only ever raided. */
export const RAIDED = Object.freeze({ ...CAPITALS, bloom: 'hiveark' });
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
/** …in a navy's space each such card one with these odds (drawn on its own stream, see raidCard)… */
export const CAPITAL_RAID_ODDS = 0.3;
/** …and a run meets at most this many of them. In the Bloom's own space every such card holds the Hive-ark. */
export const CAPITAL_RAIDS_MOST = 2;

/** The roles of its parts: its point-defence turrets, the Bastion's terrace batteries, its bays, engines and shield emitters… */
export const TURRET = 'pdturret', BATTERY = 'terracegun', BAY = 'bay', ENGINE = 'engine', EMITTER = 'emitter';
/** …its sections' fire-control nodes, and the Bastion's coolant lines. */
export const NODE = 'firenode', COOLANT = 'coolant';
/** The parts that neither think, fly nor fire: what a gun does each step they need not (see the world's step). */
export const IDLE_PARTS = Object.freeze(new Set([BAY, ENGINE, EMITTER, NODE, COOLANT, ROOT]));
/** Its guns. */
export const TURRETS = Object.freeze(new Set([TURRET, BATTERY]));
/**
 * A section's steps in order, each the parts of one role in it: open it (its emitters or veil glands, its
 * batteries or its coolant lines, whichever it has), silence it (its fire control), gut it (its bay, and on the
 * Hive-ark the root a burst sac bares, before the next: see hiveark.js). A step done early stays done.
 */
export const STEPS = Object.freeze([['shield', EMITTER], ['batteries', BATTERY], ['coolant', COOLANT], ['control', NODE], ['root', ROOT], ['bay', BAY]]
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
 * The scramble (the capital raid design, §3): a raided capital's defence comes by alarm, not by section, and is the same
 * in every sector (its hull and damage grow). The patrol is out as it warps in; each alarm after it rings as you first
 * damage a section not yet attacked (see world.js). Each group is `{ role, count, elite }`, `navy` standing for the
 * side's own ship (see NAVY).
 */
const group = (role, count, elite = false) => Object.freeze({ role, count, elite });
export const SCRAMBLE = Object.freeze([
  Object.freeze([group('strafer', 3)]),                                                  // the patrol
  Object.freeze([group('strafer', 2, true), group('strafer', 1), group('dart', 3)]),     // interceptors
  Object.freeze([group('shielder', 1), group('strafer', 1, true), group('strafer', 1), group('minelayer', 1), group('dart', 3)]), // the guard
  Object.freeze([group('sniper', 1), group('strafer', 2, true), group('strafer', 1), group('dart', 3), group('navy', 1)]), // hunters
]);
/** The side's own warship, in the last group. */
export const NAVY = Object.freeze({ compact: 'aegis', hegemony: 'tether' });
/**
 * The one that follows you as the last section falls, where the finisher opens (the design, §4): the twenty-fifth
 * fighter. It comes after the win, so the difficulty model does not count it (see tests/curvekit.js raidWaves).
 */
export const FOLLOWER = group('strafer', 1, true);
/**
 * The Hive-ark's: clumps of skimmers bursting from its sacs, with a thin escort of fusions (`fusion`: a wreck of your
 * rival's the Bloom has taken) and its creatures. The same four calls as SCRAMBLE's.
 */
const fusion = (role, count, elite = false) => Object.freeze({ role, count, elite, fusion: true });
export const HIVE_SCRAMBLE = Object.freeze([
  Object.freeze([group('skimmer', 3), fusion('strafer', 2)]),
  Object.freeze([group('skimmer', 3), fusion('strafer', 3, true)]),
  Object.freeze([group('skimmer', 3), fusion('dart', 4), group('needlefin', 3)]),
  Object.freeze([group('skimmer', 3), fusion('strafer', 4, true), group('veilwing', 1)]),
]);
export const HIVE_FOLLOWER = fusion('strafer', 1, true);
/** Alarm `k`'s groups (0 the patrol) for a capital flown by `side`. */
export const scrambleOf = (k, side) => (side === 'bloom' ? HIVE_SCRAMBLE[k] : SCRAMBLE[k].map((g) => (g.role === 'navy' ? { ...g, role: NAVY[side] } : g)));

/** An alarm's group leaves its bay one ship at a time, this long apart… */
export const LAUNCH_GAP = 0.9;
/** …its bay flaring this long before the first… */
export const FLARE_TIME = 2;
/** …a bay you are looking at, or, after waiting this long for one, the one facing you best. */
export const BAY_WAIT = 5;
/** A bay is in view within this angle (radians) of where you point, its mouth facing you with a clear line to it. */
export const BAY_VIEW = (38 * Math.PI) / 180;
/** A launched fighter keeps its trail and bracket this long. */
export const TRAIL_TIME = 3;
/** The follower jumps in this far behind you. */
export const FOLLOW_BEHIND = 220;
/** …and no hull within this of the way there from you. */
export const FOLLOW_CLEAR = 10;
/** The guard's minelayer runs across a bay this far out of its mouth. */
export const HAUNT_OUT = 50;
/** A battle's group leaves its bay a ship at a time, this long apart, out of the same mouth (as a carrier boss's bays fling them). */
export const LAUNCH_RIPPLE = 0.45;
/** A fighter of its whose hull falls to this share breaks off for a bay… */
export const RETREAT_AT = 0.4;
/** …where it is repaired and rearmed over this long, and comes back out. */
export const REPAIR_TIME = 9;
/** A docking fighter makes for this far out in front of its bay's mouth before it turns in… */
export const APPROACH = 70;
/** …once it is this near that point. */
export const LINED_UP = 25;

/** A raid's patrol jumps in this far off the capital's flank toward you, and this far apart along it. */
export const ESCORT_OUT = 260;
export const ESCORT_SPREAD = 40;
/** A raid's capital warps in this far ahead of you as the sector opens, broadside, so you watch it come. */
export const RAID_AHEAD = 750;

/** Whether part `p` of a capital does its work: it stands, and no crew is still at it (see battlerepairs.js). */
export const works = (p) => p.alive && !p.mending;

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
      things.set(key, (things.get(key) ?? true) && !works(p) && !p.growing); // a sac that can yet grow back is not down
    }
    if (!things.size) continue;
    const down = [...things.values()].filter(Boolean).length;
    // With none of them standing and not all down, they are a living capital's growing back: nothing to shoot yet.
    const waiting = down < things.size && !cap.parts.some((p) => p.alive && p.role === role && sectionOf(p) === s);
    out.push({ id, role, down, total: things.size, ...(waiting && { waiting }) });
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
 * raid a fallen section stays fallen; in a battle it is read afresh, so a repaired part brings it back. With its core
 * exposed (see capitalfight.js) its shields have failed, whatever emitters stand. Returns how many sections have newly
 * fallen.
 */
export function settle(cap) {
  const was = cap.fallen.size;
  if (cap.battle) cap.fallen.clear();
  cap.shields.clear();
  cap.silent.clear();
  cap.plan.sections.forEach((_, s) => {
    if (!cap.core && cap.parts.some((p) => works(p) && p.role === EMITTER && p.mount.shields === s)) cap.shields.add(s);
    if (!cap.parts.some((p) => works(p) && p.role === NODE && p.mount.section === s)) cap.silent.add(s);
    if (jobOf(cap, s) === null) cap.fallen.add(s);
  });
  return Math.max(0, cap.fallen.size - was);
}

/** The share of its engines standing (1 with none planned): its speed and its turn. */
export function driveOf(cap) {
  const engines = cap.parts.filter((p) => p.role === ENGINE);
  return engines.length ? engines.filter(works).length / engines.length : 1;
}

/** Whether part `p` of a capital is shielded: a turret, bay or node in a section whose emitters still stand. */
export const shielded = (p) => (p.role === TURRET || p.role === BAY || p.role === NODE) && p.mount.host.shields.has(p.mount.section);

/** Whether part `p` of a capital is a bay behind its shut door (see capitaldoors.js): it takes no damage. */
export const behindDoor = (p) => p.role === BAY && doorShut(p.mount.host, p.mount.bay);

/**
 * What keeps closed part `p` of a capital closed, the nearest to it: a standing emitter of the ring over it, or the battery over its
 * shut door; null for one open. In a fleet battle it takes the hits that land on `p` (see the world's hurt): cover slows whoever
 * shoots at the nearest thing, and never stops them. A Meridian hides far more behind its cover than a Bastion does.
 */
export function keeperOf(p) {
  const role = shielded(p) ? EMITTER : behindDoor(p) ? BATTERY : null;
  if (role === null) return null;
  let best = null, bestD = Infinity;
  for (const q of p.mount.host.parts) {
    if (q.role !== role || !works(q) || sectionOf(q) !== p.mount.section) continue;
    const d = q.flight.position.distanceToSquared(p.flight.position);
    if (d < bestD) [best, bestD] = [q, d];
  }
  return best;
}

/** Whether part `p` of a capital is in a section that has fallen: it fires and launches nothing. */
export const dark = (p) => p.mount.host.fallen.has(sectionOf(p));

/** Whether part `p` of a capital is a point-defence turret gone dark: its section's fire control, or its section, down. */
export const silenced = (p) => p.role === TURRET && (p.mount.host.silent.has(p.mount.section) || dark(p));

/**
 * Whether part `p` of a capital is open to you: neither shielded, behind a shut door nor dark. The one question aim
 * assist, locks, your wing and bombers ask of a part (see ai.js targetable); a closed one still stops a shot. One under
 * repair is open though its section is dark: it is there to be broken again.
 */
export const open = (p) => !shielded(p) && !behindDoor(p) && (p.mending || (!silenced(p) && !dark(p)));

/** Whether part `p` is one of the things its section's step in hand asks for. */
export function counts(p) {
  const s = sectionOf(p);
  return s !== null && jobOf(p.mount.host, s)?.role === p.role;
}

/** A section's name in a word: FORE, MIDSHIP, AFT, CANYON. */
export const sectionWord = (name) => name.replace(/^THE /, '').split(' ')[0];

/**
 * The job `cap` asks of a player at `from` (a world point), or null once it is crippled: in the section they are
 * engaged with (`cap.engaged`, the one whose part they last damaged) while it stands, else the nearest standing, the
 * step to do next: `{ section, name, id, down, total }`.
 */
export function raidJob(cap, from) {
  let best = null, near = Infinity;
  cap.plan.sections.forEach(({ z }, s) => {
    if (cap.fallen.has(s)) return;
    const d = s === cap.engaged ? -1 : hullPoint(cap, _middle.set(0, 0, z), _at).distanceToSquared(from);
    if (d < near) [best, near] = [s, d];
  });
  if (best === null) return null;
  const { role, ...job } = jobOf(cap, best);
  return { section: best, name: cap.plan.sections[best].name, ...job };
}

/**
 * The parts of `cap` its pay less the clear's is split over (see bosspay.js): every one but its small guns, the bays
 * that burn together counted once.
 */
export function paidParts(cap) {
  const twins = new Set();
  return cap.parts.filter((p) => p.role !== TURRET && (p.mount.twin === null || (!twins.has(p.mount.twin) && twins.add(p.mount.twin))));
}

/**
 * The parts of `cap` to mark for a player (the design, §5), into `out`: with a section engaged and standing, all that
 * its step in hand asks for; before that, or once it has fallen, the nearest such part of each standing section to
 * `from`. Each is open to them (see open), else nothing of it is marked. Returns `out`.
 */
export function raidMarks(cap, from, out = []) {
  out.length = 0;
  if (cap.holding) { // the finisher's: all of its parts standing (see finisher.js)
    for (const p of cap.parts) if (p.alive && (p.role === 'coupling' || p.role === 'forge')) out.push(p);
    return out;
  }
  // A section with nothing to break until its sacs grow back holds no marks to itself: the others show theirs.
  const engaged = cap.engaged !== null && !cap.fallen.has(cap.engaged) && !jobOf(cap, cap.engaged)?.waiting ? cap.engaged : null;
  for (let s = 0; s < cap.plan.sections.length; s++) {
    if (cap.fallen.has(s) || (engaged !== null && s !== engaged)) continue;
    const job = jobOf(cap, s);
    let best = null, near = Infinity;
    for (const p of cap.parts) {
      if (!p.alive || p.role !== job.role || sectionOf(p) !== s || !open(p)) continue;
      if (engaged !== null) { out.push(p); continue; }
      const d = p.flight.position.distanceToSquared(from);
      if (d < near) [best, near] = [p, d];
    }
    if (best) out.push(best);
  }
  return out;
}

/**
 * The capital a route card for sector `k` of `mix` (see sectormix.js) held by `territory` could hold a raid on, drawn for
 * a pilot of `side` (a side's id, null unaligned), or null: none. Only a solo sector in a rival's space from
 * CAPITAL_RAID_FROM (never a squadron's attack there nor an objective drawn there: a raid is a solo sector), never a
 * planet sector; and whose space it is says which (see raidCapital).
 */
export function raidAt({ k, mix, side, territory, planet }) {
  if (k < CAPITAL_RAID_FROM || planet || mix.kind !== SOLO.kind || territory.kind !== 'rival') return null;
  return raidCapital(side, territory.sides[0]);
}

/**
 * The design of the capital a route card (see raidAt) holds a raid on, or null. In the Bloom's own space, an incursion
 * (see territory.js), always the Hive-ark (the owner, 2026-12-24), however many the run has met: an incursion is a card
 * you may take and never one you must. In a navy's, its capital with CAPITAL_RAID_ODDS from `rng` (drawn for every card,
 * so one card's draw never shifts another's), while the run has met fewer than CAPITAL_RAIDS_MOST of the navies'
 * (`raids`) and no card beside it holds a raid of any kind (`drawn`), so a raid can always be avoided.
 */
export function raidCard(rng, { raids, drawn = false, ...card }) {
  const roll = rng.next();
  const design = raidAt(card);
  if (design === null || design === RAIDED.bloom) return design;
  return !drawn && raids < CAPITAL_RAIDS_MOST && roll < CAPITAL_RAID_ODDS ? design : null;
}

/** The capital a pilot of `side` (null unaligned) meets in a raid in `holder`'s space (see raidCard), or null: none. */
export function raidCapital(side, holder) {
  const design = RAIDED[holder] ?? null;
  return design && side !== holder && (SIDE_IDS.includes(side) || UNALIGNED_MEETS.has(design)) ? design : null;
}
