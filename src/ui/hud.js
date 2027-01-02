// Heads-up display: the flight deck under your ship (shield, hull, boost and everything you can use; see deck.js), the
// aim circle at the screen centre (where the player is telling the ship to fly), the gun sight where the nose points
// (warm when a shot would land), a bracket and lead marker on the sim's target, edge arrows for off-screen enemies, hit
// flashes, what the game says (see messages.js), the sector and its wave, the score and combo, the
// warp gate and, with the frame probe, FPS. Without pointer lock it also draws the cursor as a small dot (with the dead
// zone's ring until steering starts), and says briefly why the mouse isn't held.
// Secondaries get a lock diamond that closes onto the seeker's target, paint marks for the swarm and a charge ring for
// the lance; the screen edge goes cool blue while cloaked.
// A scanner pulse sweeps a ring out and marks
// every enemy while it runs, hidden ones dashed. An enemy lock on you blinks LOCK with a chevron on the locker; a
// missile homing on you, or a mine hunting you, blinks MISSILE or MINE with its time to impact, a diamond on it and an edge arrow, until it is gone.
// The wing gets an azure chevron with its callsign over each wingman, an ally edge arrow off screen, and a roster at
// the left edge: a card a ship, its kit as chips. The enemy's elites and named pilots get a roster of their own at the
// right edge, in their side's mark. Over a ship goes its name alone, outlined, dimmed far and decluttered.
// A radar at the bottom left shows what is round you, flat on your ship's plane (see radarmodel.js and radar.js), with a
// legend of the sides in the sector. An enemy's edge arrow, the target's bracket and a scan's ring wear its side's
// mark (see sidemarks.js): whose it is, while its lights say what it does.
import * as THREE from 'three';
import { spotted } from '../sim/spotted.js';
import { fallingBack } from '../sim/squad.js';
import { ROLE_STATS, SHOAL_SIZE, emitterTell, leadTarget, sawRevs, spitTell } from '../sim/ai.js';
import { ITEMS } from '../sim/arsenal.js';
import { overcharge } from '../sim/weapons.js';
import { createDeck, restart } from './deck.js';
import { LABEL_HIGH, LABEL_RISE, clearLine, createPanels, meets, standArrow } from './panels.js';
import { MODULE_ICONS } from './deckmodel.js';
import { SHIPS } from '../sim/progress.js';
import { MARKS } from './mystery.js';
import { WOUND } from '../sim/starwakewreck.js';
import { MAX_FLIGHT } from '../sim/sectormix.js';
import { MAX_FIELD, MAX_TARGETS, CONVERGE_RANGE, COMBO_WINDOW, FINS_PER_SLOT, MAX_SHOALS } from '../sim/world.js';
import { MAX_RELAYS } from '../gen/sites.js';
import { MAX_DISTRICTS } from '../gen/districts.js';
import { MAX_HOSTILES } from '../sim/hostiles.js';
import { fullName } from '../sim/pilots.js';
import { BOSS_PHASES, MOST_FREE_PARTS, riding, shipHit, swarming } from '../sim/boss.js';
import { STEER_DEAD_ZONE } from '../input/input.js';
import { boresight, projectToScreen } from './aim.js';
import { createOvarchMarks } from './ovarchmarks.js';
import { shellOf } from '../gen/scene.js';

export { BOSS_NAMES, CAPITAL_NAMES, placeLabel };
import { TWISTS } from '../sim/twists.js';
import { homeGround } from '../sim/territory.js';
import { frontGoal } from '../sim/fronts.js';
import { TARGET_RANGE } from '../sim/targeting.js';
import { BOSS_NAMES, CAPITAL_NAMES, LANDING_GOAL, arrivalGoal, biomeBelow, clock, createBoard, fitLog, groundGoal, latchWarning, launchWarning, placeLabel, waveName } from './messages.js';
import { SIDES } from '../sim/sides.js';
import { encounterName } from '../sim/encounterfacts.js';
import { timeToImpact } from '../sim/ordnance.js';
import { BROOD_SIZE } from '../sim/brood.js';
import { MAX_WING } from '../sim/wing.js';
import { PLACES } from '../gen/battlefield.js';
import { createBlips, createFront, createLinks, createPlace, radarBlips, radarFront, radarLinks, radarPlace } from './radarmodel.js';
import { createRadar } from './radar.js';
import { TAKEN_PLACE, createTaken, takenNow } from './taken.js';
import { setAttr, setHidden, setText } from './write.js';
import { SIDE_MARKS, markOf, sidesPresent } from './sidemarks.js';
import { approachOf } from '../sim/landing.js';
import { repairName } from '../sim/battlerepairs.js';
import { ENGINE, TRAIL_TIME, jobOf, raidMarks, sectionOf, sectionWord, stepsOf } from '../sim/capitalraid.js';
import { nextPart } from '../sim/battlenext.js';
import { inLane } from '../sim/broadside.js';
import { inTheWay } from '../sim/crescentbeam.js';
import { broadsideWarns } from '../sim/dreadnought.js';
import { mateOf } from '../sim/bossquarry.js';
import { gateAtYou } from '../sim/gateattacks.js';
import { litShare, tenderShare } from '../sim/beacon.js';
import { CONVOY_SIZE, progressOf } from '../sim/escort.js';
import { goingIn } from '../sim/pairs.js';
import { drifting } from '../sim/rescue.js';
import { menaces } from '../sim/prismfight.js';
import { isGuarded } from '../sim/stages.js';
import { comesOutAt, goneDark, justJumped, onYourTail, scannedAt } from '../sim/ghostfight.js';
import { beamOn } from '../sim/bargefight.js';
import { soundFor } from '../sim/organfront.js';
import { bubbleTakes } from '../sim/stormfortfight.js';
import { WAKE_CAP, WAKE_TIME } from '../sim/wake.js';
import { arriving } from '../sim/hyperspace.js';
import { stationHealth } from '../sim/defend.js';
import { SHIPS as STANDOFF_SHIPS, WARNS } from '../sim/standoff.js';
import { woundClosed } from '../sim/wound.js';
import { scoreText, signedText } from './figures.js';

const yours = (doing) => Boolean(doing) && !doing.who.wing;
/** Whether a Devilfish (its mind `ai`) is at you: its attack from its sign on, the last shots of one, its ring of fire, its hold. */
const rayAtYou = ({ act, over, noose, caught }) => (act?.mode !== 'set' && yours(act)) || yours(over) || yours(noose) || yours(caught);
/** Whether `e` is a Devilfish or the Gate winding up at you: its edge arrow blinks through the whole of the sign, for what you have turned from. */
export const windingUp = (e) => (e.role === 'devilfish' || e.role === 'greatgate') && e.ai.act?.mode === 'tell' && yours(e.ai.act);
/** Whether one of the Bloom's middle-sized flyers warns: a striker's line shows, a gunner's lamps are lit, a full shutter comes, or opens. */
const flyerWarns = ({ role, ai: { mode } }) => (role === 'striker' && mode === 'line') || (role === 'gunner' && mode === 'lamps') || (role === 'shutter' && (mode === 'runs' || mode === 'opens'));
/**
 * An enemy whose edge arrow warns of danger: one charging, aiming (a lance, a Tether's tractor), holding a ship in its
 * tractor, lunging, its lamps lit for a burst at you, about to rake, pulse or spit, coming with its saw, or opening to fire; and the Bloom's growth on a
 * wreck, which rises as a fusion unless shot first (see wake.js). A boss's attack on a wingman (see bossquarry.js) is
 * no danger of yours.
 */
export function dangerous(e) {
  const { mode } = e.ai;
  return e.role === 'rammer' || emitterTell(e) > 0 || (spitTell(e) > 0 && !mateOf(e, 'spew')) || sawRevs(e) || (ROLE_STATS[e.role].lance && mode === 'aim') || (e.ai.beam && e.ai.beam.mode !== 'idle' && !mateOf(e, 'lance')) || menaces(e)
    || (ROLE_STATS[e.role].tractor && mode !== 'move')
    || (e.role === 'mimic' && mode === 'lunge') || (e.role === 'veilwing' && mode !== 'glide')
    || (e.role === 'devilfish' && rayAtYou(e.ai)) || (e.role === 'greatgate' && gateAtYou(e.ai)) || ((e.role === 'grazer' || e.role === 'warden') && e.ai.charge > 0 && (e.ai.quarry?.role ?? 'player') === 'player')
    || (e.role === 'barbshell' && mode === 'tell') || (flyerWarns(e) && (e.ai.quarry?.role ?? 'player') === 'player') || (e.role === 'husk' && !e.claim.hauled);
}

/**
 * How far off an enemy's edge arrow still shows: ARROW_RANGE, or any distance for a barbshell, which may never come to
 * you, for one of the Bloom's pods on its way down to your base (basepods.js), and for a Devilfish or the Gate as it winds up at you, or the Gate's fire is on its way. An intercept's courier has its own mark at any range (see objectiveShips).
 */
export const arrowRange = (e) => (e.nears || e.role === 'barbshell' || windingUp(e) || (e.role === 'greatgate' && gateAtYou(e.ai)) ? Infinity : ARROW_RANGE);

/**
 * Edge arrows in the pool: one for every flier the field can hold, MAX_FIELD of room (the biggest field's), the fins
 * of MAX_SHOALS full shoals beyond the room they take, the hostile satellite, and a boss's parts flying free
 * (outside that room).
 */
export const ARROWS = MAX_FIELD + MAX_SHOALS * (SHOAL_SIZE - SHOAL_SIZE / FINS_PER_SLOT) + MAX_HOSTILES + MOST_FREE_PARTS;

const SVG_NS = 'http://www.w3.org/2000/svg';
const ARROW_RANGE = 800;
const FLASH_FADE = 1.6; // per second
const MAX_PAINTS = 6;   // the swarm's most targets, at level 5
const LOCK_OPEN = 2.6;  // the lock diamond starts this many bracket sizes wide and closes to 0.9
const CHARGE_RING = 18; // px: the lance's charge ring around the aim circle…
const OVER_RING = 23;   // …and its overcharge band around that
const DIAMOND = '0,-1 1,0 0,1 -1,0';
/** On a surface leg, this close under the ceiling with targets standing, the phase line warns that climbing leaves. */
export const CEILING_WARN = 150;
/** Seconds of the passage through a planet's atmosphere, and how far into it the next leg is built, under full cover. */
export const ENTRY_TIME = 2.5;
export const ENTRY_SWAP = 0.6;
const ENTRY_RISE = 0.45; // the wash covers the screen by here…
const ENTRY_HOLD = 0.8;  // …and holds until here, round the swap

const smooth = (k) => k * k * (3 - 2 * k);

/** How much of the screen the atmosphere wash covers `t` seconds into the passage: up, held over the swap, then away. */
export function entryLevel(t) {
  if (t <= 0 || t >= ENTRY_TIME) return 0;
  if (t < ENTRY_RISE) return smooth(t / ENTRY_RISE);
  if (t <= ENTRY_HOLD) return 1;
  return smooth((ENTRY_TIME - t) / (ENTRY_TIME - ENTRY_HOLD));
}
export const LOCK_NOTICE = 'NO MOUSE LOCK HERE · STEER WITH THE CURSOR OFF-CENTRE';
export const RELOCK_NOTICE = 'CLICK TO LOCK THE MOUSE';
export const CENTRE_HINT = 'BRING THE CURSOR INTO THE RING TO STEER';
const NOTICE_SECONDS = 4; // the lock notice shows this long, then fades until it changes

/**
 * What the HUD says about the mouse, in one line, or '' for nothing: after a refused lock, either that this page
 * can't lock (no lock has ever landed here) or that a click will lock it.
 */
export function lockNotice({ locked, lockPending, lockFailed, lockWorked }) {
  if (locked || lockPending || !lockFailed) return '';
  return lockWorked ? RELOCK_NOTICE : LOCK_NOTICE;
}

/** Whether the cursor steers: the mouse is neither held nor about to be. */
const cursorSteers = ({ locked, lockPending }) => !locked && !lockPending;

/** The hint while cursor steering waits for the cursor to come to the centre, or ''. */
export const steerHint = (input) => (cursorSteers(input) && !input.steerArmed ? CENTRE_HINT : '');

const HINT_UNDER = 84; // px: the steer hint stands at least this far under the centre…
const HINT_GAP = 12;   // …and this far below the dead zone's ring and the warnings

/** Where the steer hint's top stands, in px from the top of a `width` × `height` window: clear of the ring, and of the warnings while they are up (`warned`, their foot). */
export const steerHintTop = (width, height, warned = 0) => Math.max(height / 2 + Math.max(HINT_UNDER, (STEER_DEAD_ZONE * Math.min(width, height)) / 2 + HINT_GAP), warned + HINT_GAP);

/** Which steering marks show: the ring only while it calls the cursor in, the cursor's dot while the cursor steers. */
export function steerMarks(input) {
  const steering = cursorSteers(input);
  return { ring: steering && !input.steerArmed, dot: steering };
}

/**
 * A clock for a notice that shows for `seconds` and then fades: `step(text, dt)` says whether `text` shows, a new
 * non-empty text showing afresh.
 */
export function noticeClock(seconds) {
  let shown = '', left = 0;
  return {
    step(text, dt) {
      if (text !== shown) {
        shown = text;
        left = seconds;
        return text !== '';
      }
      left -= dt;
      return text !== '' && left > 0;
    },
  };
}

/**
 * The lance's charge readout while secondary `s` charges, else null: `charge` the ring's share of its charge time,
 * `over` the band's share of its overcharge (see weapons.js overcharge), `charged` once it would fire, and `full` at
 * full overcharge, when the band flashes.
 */
export function chargeState(s) {
  if (s?.use !== 'charge' || s.phase !== 'charging') return null;
  const over = overcharge(s);
  return { charge: Math.min(1, s.chargeT / s.stats.chargeTime), over, charged: s.chargeT >= s.stats.chargeTime, full: over >= 1 };
}

/**
 * A kit item's short name on a roster card's chip, at most four letters: each gun, secondary and shield (a module
 * shows its icon, MODULE_ICONS, instead). Its full name is the chip's title.
 */
export const KIT_ABBR = Object.freeze({
  pulse: 'PLS', scatter: 'SCAT', rail: 'RAIL', needlegun: 'NDL', arccaster: 'ARC', ricochet: 'RICO', beamcarbine: 'BEAM', massdriver: 'MASS', acidsprayer: 'ACID', sporepod: 'SPOR',
  seeker: 'SEEK', penetrator: 'PEN', swarm: 'SWRM', lance: 'LNCE', flak: 'FLAK', mines: 'MINE', emp: 'EMP', siegemortar: 'MORT',
  standard: 'STD', rapid: 'RPD', bulwark: 'BULW', nova: 'NOVA', refractor: 'REFR',
});

/**
 * Ship `ship`'s kit as a roster card's chips, in kitLine's order (its gun, secondary, module and shield): each its
 * `id`, `kind`, `name` (in full, for its title), `abbr` (KIT_ABBR; null for a module) or `icon` (a module's path in
 * MODULE_ICONS; null otherwise), and `pips` (a flares module's throws left; 0 otherwise). None without a kit.
 */
export function kitChips(ship) {
  const kit = ship?.kit;
  if (!kit) return [];
  const chip = (id, kind, pips = 0) => ({
    id, kind, name: ITEMS[id].name.toUpperCase(), abbr: kind === 'module' ? null : KIT_ABBR[id], icon: kind === 'module' ? MODULE_ICONS[id] : null, pips,
  });
  return [
    kit.primary && chip(kit.primary.id, 'primary'), ...kit.secondaries.map((s) => chip(s.id, 'secondary')),
    kit.module && chip(kit.module.id, 'module', kit.module.throws), kit.shield && chip(kit.shield, 'shield'),
  ].filter(Boolean);
}

/** How far off a wingman's edge arrow still shows: farther than an enemy's, since it roams the fight. */
export const ALLY_ARROW_RANGE = 1500;
/**
 * A name over a ship (a wingman's callsign, an ace's or a named pilot's) is at full strength out to LABEL_NEAR from you,
 * dimming from there to LABEL_FAR_ALPHA at LABEL_FAR and beyond: far ones recede, never vanish.
 */
export const LABEL_NEAR = 500;
export const LABEL_FAR = 2000;
export const LABEL_FAR_ALPHA = 0.45;

/** How strong a name over a ship `distance` from you is drawn, 1 near to LABEL_FAR_ALPHA far (see LABEL_NEAR). */
export function labelAlpha(distance) {
  const t = (distance - LABEL_NEAR) / (LABEL_FAR - LABEL_NEAR);
  return t <= 0 ? 1 : t >= 1 ? LABEL_FAR_ALPHA : 1 - t * (1 - LABEL_FAR_ALPHA);
}

/** A label's width a character and its height, in pixels: the names' bold 12 px mono with its letter spacing. */
const LABEL_CHAR = 8.6, LABEL_HEIGHT = 14;
/** The baseline-to-baseline step of stacked labels (stackedY): a line's height with room for its outline. */
const LABEL_STACK = 18;

/** How wide a label saying `text` is, with a little to spare. */
const wideOf = (text) => text.length * LABEL_CHAR + 4;
/** The screen box of a name `text` centred at `x` over baseline `y`, for declutter. */
export const labelBox = (text, x, y) => ({ x, y, w: wideOf(text), h: LABEL_HEIGHT });

/**
 * Where a label `w` wide centred at `x` over baseline `y` goes so it covers none of the `n` already placed (`xs`, `ys`,
 * `ws`: centre, baseline and width of each): down a line at a time past each it would overlap. Allocates nothing.
 */
export function stackedY(xs, ys, ws, n, x, y, w) {
  for (let again = true; again;) {
    again = false;
    for (let j = 0; j < n; j++) {
      if (Math.abs(xs[j] - x) * 2 < ws[j] + w && Math.abs(ys[j] - y) < LABEL_STACK) { y = ys[j] + LABEL_STACK; again = true; }
    }
  }
  return y;
}

/**
 * Which of the names in `boxes` (labelBox's, in priority order: the nearest ship first) are drawn: each one whose box
 * overlaps none already drawn. The rest hide their name (their mark stays), so names never pile up.
 */
export function declutter(boxes) {
  const shown = [];
  return boxes.map((b) => {
    const clear = shown.every((o) => Math.abs(o.x - b.x) * 2 >= o.w + b.w || Math.abs(o.y - b.y) * 2 >= o.h + b.h);
    if (clear) shown.push(b);
    return clear;
  });
}

/** The roster's name for a distress call's freighter; a convoy's are numbered after it (FREIGHTER 1 to 3). */
export const FREIGHTER_NAME = 'FREIGHTER', TENDER_NAME = 'TENDER';
/** The roster's name for a defend's station. */
export const STATION_NAME = 'STATION', HULL_NAME = 'LIVING HULL';
/** The rescue shuttle's (see sim/rescue.js), and what it says of it, by its pod's state. */
export const SHUTTLE_NAME = 'SHUTTLE';
const SHUTTLE_SAYS = Object.freeze({ called: 'GOING OUT', aboard: 'COMING HOME' });
/** What the roster says by one of your squadron's wing as their turn to hunt comes. */
export const GOING_IN = 'GOING IN';
/** What it says by a mate who has come for you, and by one calling for help (see sim/aid.js). */
export const GUARDING = 'GUARDING YOU';
export const CALLING = 'NEEDS HELP';
/** The name on an intercept's courier's mark. */
export const COURIER_NAME = 'COURIER';
const CONVOY_NAMES = Object.freeze(Array.from({ length: CONVOY_SIZE }, (_, i) => `${FREIGHTER_NAME} ${i + 1}`));

/**
 * Fill `out` with the ships that have an objective mark, in the order they are drawn, and return how many: an
 * intercept's courier while it flies, each live freighter (a distress call's, an escort's convoy, the rescue shuttle), then a defend's
 * standing station, and your base below a fight over it. Allocates nothing but the pushes into `out` (the HUD asks every frame).
 */
export function objectiveShips(sim, out) {
  out.length = 0;
  if (sim.courier?.alive) out.push(sim.courier);
  for (const f of sim.freighters) if (f.alive) out.push(f);
  if (sim.station?.alive) out.push(sim.station);
  if (sim.baseFight?.inSpace && sim.baseFight.over !== 'won') out.push(sim.baseFight.town);
  if (sim.baseFight?.sat?.offers) out.push(sim.baseFight.sat.offers);
  return out.length;
}

/** What ship `s`, one of objectiveShips, is called: the roster's name for it, a convoy's numbered by its lane. */
export function objectiveName(sim, s) {
  if (s === sim.courier) return COURIER_NAME;
  if (s === sim.baseFight?.town) return 'CAIRN';
  if (sim.baseFight?.sat && s === sim.baseFight.sat.offers) return 'BERTH';
  if (s === sim.station) return sim.mission.kind === 'wound' ? HULL_NAME : STATION_NAME;
  if (s.shuttle) return SHUTTLE_NAME;
  if (sim.mission?.kind === 'beacon') return TENDER_NAME;
  return s.convoy === undefined ? FREIGHTER_NAME : CONVOY_NAMES[s.convoy];
}

/** An objective mark's label: the ship's name and its distance from you in whole units. */
export const objectiveLabel = (name, distance) => `${name} ${Math.round(distance)}`;

/** What wingman `w` is to you by a call or a rescue going on (see sim/aid.js), in words, or null. */
const aidWord = (w, sim) => (sim.aid?.guard?.w === w ? GUARDING : sim.aid?.call?.w === w ? CALLING : null);

/**
 * The roster: one row per live wingman, in the wing's order, then each live freighter: its id, callsign (a distress
 * call's FREIGHTER_NAME, a convoy's numbered by its lane), hull and shield (shares of their maximums), what it has left
 * as the roster shows it (a beacon wingman's seconds, or a distress call's freighter's seconds to its jump, rounded up,
 * as '13 S'; a convoy freighter's share of its route flown, as '45%'; the rescue shuttle's way, out or home; GOING_IN for one of your squadron as their turn to
 * hunt comes, see sim/pairs.js, or GUARDING or CALLING; null for any other wingman the beacon did not bring), an
 * elite's kit as chips (see kitChips) and in words for its card's title (kitLine; '' and none for a plain wingman and a
 * freighter), its `tag` (a squadron mate's tier, an anonymous elite's ELITE; null for anyone else) and a squadron
 * mate's `name` (null for anyone else); last a defend's standing station, STATION_NAME, with the seconds left on its timer (rounded up, as '84 S';
 * none once it is decided).
 */
export function rosterRows(sim) {
  const left = sim.beacon ? `${Math.ceil(sim.beacon.left)} S` : null;
  const row = (s, callsign, says) => ({
    id: s.id, callsign, hull: hullShare(s.dmg), shield: s.dmg.shieldMax > 0 ? s.dmg.shield / s.dmg.shieldMax : 0, left: says, // hull: a fused wingman's flesh with it
    kit: kitLine(s), chips: kitChips(s), tag: s.mate ? s.mate.tier.toUpperCase() : s.kit ? 'ELITE' : null, // the mate's record: a fused mate has no pilot
    taken: Boolean(s.taken), lost: Boolean(s.fusion), name: mateName(s),
  });
  const rows = sim.wing.filter((w) => w.alive && !w.ofBase && !w.guard).map((w) => row(w, w.callsign, w.beacon ? left : aidWord(w, sim) ?? (goingIn(w, sim) ? GOING_IN : null)));
  for (const f of sim.freighters) {
    if (!f.alive) continue;
    if (f.shuttle) rows.push(row(f, SHUTTLE_NAME, SHUTTLE_SAYS[f.shuttle.state]));
    else if (f.convoy === undefined) rows.push(row(f, objectiveName(sim, f), `${Math.ceil(f.left)} S`));
    else if (sim.mission.kind === 'beacon') rows.push(row(f, TENDER_NAME, sim.mission.done ? null : `${Math.round(100 * tenderShare(sim.mission))}%`));
    else rows.push(row(f, objectiveName(sim, f), `${Math.round(100 * Math.min(1, Math.max(0, progressOf(sim.mission.route, f.convoy, f.flight.position))))}%`));
  }
  if (sim.baseFight?.sat?.whole && sim.baseFight.sat.cruisers !== false && sim.baseFight.over !== 'won') rows.push(row(sim.baseFight.sat.body, 'SATELLITE', sim.baseFight.sat.seared > 0 ? `SEARED ${Math.ceil(sim.baseFight.sat.seared)} S` : null));
  if (sim.station?.alive) rows.push(row(sim.station, objectiveName(sim, sim.station), sim.mission.done ? null : `${Math.ceil(sim.mission.left)} S`));
  return rows;
}

/** What of ship `s`'s health is left (0 to 1): its hull and shield over their maximums. */
const healthOf = (s) => (s.dmg.hull + (s.dmg.flesh ?? 0) + s.dmg.shield) / (s.dmg.hullMax + (s.dmg.fleshMax ?? 0) + s.dmg.shieldMax);
/** Damage state `d`'s hull left as a share, its flesh (a fusion's, a Bloom pilot's: hull that heals) counted with it. */
const hullShare = (d) => (d.hull + (d.flesh ?? 0)) / (d.hullMax + (d.fleshMax ?? 0));

/**
 * The freighter's bracket in view: an open box of four corners `half` out from its centre, as an SVG path, unlike the
 * target's whole bracket. Its hull bar sits under it.
 */
export function freighterBox(half) {
  const a = half.toFixed(1), b = (half * 0.55).toFixed(1); // each corner's arms run from `b` out to `a`
  return `M-${a},-${b} V-${a} H-${b} M${b},-${a} H${a} V-${b} M${a},${b} V${a} H${b} M-${b},${a} H-${a} V${b}`;
}

/** A squadron mate's name in capitals (see squadron.js), or null for a ship flown by anyone else. */
const mateName = (s) => (s.mate ? fullName(s.mate).toUpperCase() : null);

/**
 * What wingman `w`'s chevron says `distance` from you: its callsign alone (its kit and a mate's name are the roster's),
 * and the rival they are sworn to (story.js), whether it is an elite (its chevron doubled), taken or lost, and how strongly its name is drawn (labelAlpha).
 */
export const wingLabel = (w, distance, guards = false) => ({
  callsign: guards ? `${w.callsign} · ${GUARDING}` : w.pilot?.sworn ? `${w.callsign} · SWORN · ${w.pilot.sworn.name}` : w.callsign, elite: Boolean(w.kit), taken: Boolean(w.taken), lost: Boolean(w.fusion), alpha: labelAlpha(distance),
});

/**
 * What a roster is built from: each card's ship and everything its card shows but does not redraw (its name, tag, kit
 * and side mark). A roster is rebuilt only when this changes (its bars and seconds are drawn every frame): a new
 * sector's ships take the old ids again, and a ship can change sides.
 */
export const rosterLayout = (rows) => rows.map((r) => [r.id, r.callsign ?? '', r.name ?? '', r.tag ?? '', r.chips.map((c) => c.id).join(','), r.mark?.css ?? ''].join(':')).join('|');

/**
 * How a running scan marks enemy `e`: 'shown', 'hidden' (a dormant mimic or a veiled veilwing: dashed, still not a
 * target), or null for none of its own: a boss's part riding it rides a boss already marked, and a surface's objective,
 * a shield network's relay and a radar have their own markers, and a Ghost in the dark is only shown where the pulse found it (see `update`).
 */
export function scanMark(e) {
  if (!e.alive || riding(e) || e.objective || e.relay || e.caller || goneDark(e)) return null;
  return e.hidden ? 'hidden' : 'shown';
}

const COURIER_RING = 18; // px: an intercept's courier's mark is a ring this big with a tick at each quarter…
const COURIER_TICKS = 'M0-24V-34M0 24V34M-24 0H-34M24 0H34';
const COURIER_LABEL_Y = 52; // …its label under it…
const COURIER_ARROW = '0,-18 13,13 0,6 -13,13'; // …and its edge arrow half as big again as an enemy's
const ACE_LABEL_Y = 28; // an ace's name sits this far under its marker (and its kit line under that)
const UNDER_LABEL = 14; // what a named pilot is to you (pilotMarks `under`), this far under their name
/** Every other mark's words stand this far under its middle. */
const GATE_LABEL_Y = 26, PLANET_LABEL_Y = 28, TARGET_LABEL_Y = 23, JOB_LABEL_Y = 18, WAKE_LABEL_Y = 25, POD_LABEL_Y = 24;
/** A line of a ship's own words, in height, as its next stands off it: just under UNDER_LABEL, so they stand as they always do where no panel is. */
const OWN_LINE = 13;
/** Your target's line moves this far off a panel at most, farther than a name: the warnings stand where your target is. */
const TARGET_LINE_MOST = 90;
/** The word under a fighter making for its bay. */
const DOCKING = 'DOCKING';

/** Screen size of a target's bracket at this distance from the camera. */
const bracketSize = (distance) => Math.max(18, Math.min(70, 2600 / Math.max(1, distance)));

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  parent.appendChild(e);
  return e;
};
const svg = (tag, attrs, parent) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.appendChild(e);
  return e;
};

/**
 * A roster card for row `row` (rosterRows' or foeRows') in `parent`: its name, its tag and what it says (seconds left, or
 * what it is doing) on one line, its shield and hull bars under them, then its kit as plain words (a short name, or a
 * module's icon with a flares module's throws), each titled in full. The card's title and aria-label say it all in
 * words. A plain ship's card has no kit line. Returns the parts drawn each frame.
 */
export function rosterCard(parent, row) {
  const card = el('div', 'roster-card', parent);
  const said = [row.callsign ?? row.name, row.callsign && row.name, row.kit || row.tag].filter(Boolean).join(' · ');
  card.setAttribute('title', said);
  card.setAttribute('role', 'group');
  card.setAttribute('aria-label', said);
  const top = el('div', 'roster-top', card);
  el('span', 'roster-name', top, row.callsign ?? row.name);
  if (row.tag) el('span', 'roster-tag', top, row.tag);
  const left = el('span', 'roster-left', top);
  const shield = el('i', 'roster-shield', el('div', 'roster-track thin', card)), hull = el('i', 'roster-hull', el('div', 'roster-track', card));
  const ui = { line: card, shield, hull, left, pips: null };
  if (row.chips.length > 0) {
    const kit = el('div', 'roster-kit', card);
    for (const c of row.chips) {
      const chip = el('span', 'chip', kit, c.abbr ?? '');
      chip.setAttribute('title', c.name);
      chip.setAttribute('data-kind', c.kind);
      if (c.icon) svg('path', { d: c.icon }, svg('svg', { class: 'chip-icon', viewBox: '0 0 16 16' }, chip));
      if (c.id === 'flares') ui.pips = el('span', 'chip-pips', chip, '●'.repeat(c.pips));
    }
  }
  return ui;
}

/**
 * The lines `list` (each with its `id`) on screen in `box`, `shown` their nodes by id: a line gone leaves, a new one is
 * built by `build` and each stays the one node while it shows, `dress` updating it; the box holds them in list order.
 */
export function showLines(box, list, shown, build, dress) {
  for (const [id, node] of shown) {
    if (list.some((l) => l.id === id)) continue;
    node.remove();
    shown.delete(id);
  }
  list.forEach((line, i) => {
    let node = shown.get(line.id);
    if (!node) {
      node = build(line);
      shown.set(line.id, node);
    }
    if (box.children[i] !== node) box.insertBefore(node, box.children[i] ?? null);
    dress?.(node, line);
  });
}

/** The radar's shapes as a voice line opens with them. */
export const SHAPE_GLYPHS = Object.freeze({ dot: '●', delta: '▲', nabla: '▼', lozenge: '♦', cross: '✕' });

/** A voice line's node: its speaker's side mark and callsign (a rival of yours starred), then the words; a recording's its own amber mark and its head over them. */
function voiceNode(line) {
  const node = document.createElement('div');
  if (line.recording) {
    node.className = 'voice recording';
    el('div', 'voice-name', node, line.name);
    el('span', 'voice-text', node, line.text);
    return node;
  }
  node.className = `voice ${line.officer ? 'officer' : line.foe ? 'foe' : 'friend'}${line.echo ? ' echo' : ''}`;
  node.style.setProperty('--mark', line.css);
  el('span', 'voice-mark', node, `${SHAPE_GLYPHS[line.shape]} `);
  el('span', 'voice-name', node, line.name);
  if (line.rival) el('span', 'voice-star', node, ' ★');
  el('span', 'voice-text', node, ` ${line.text}`);
  return node;
}

function textNode(cls, line) {
  const node = document.createElement('div');
  node.className = cls;
  node.textContent = line.text;
  return node;
}

const pct = (twist) => `${signedText(TWISTS[twist].reward)}%`;

/** A bounty sector's ace while it flies; undefined before it comes and once it is down. */
const liveAce = (sim) => sim.enemies.find((e) => e.ace && e.alive);

/**
 * The HUD's calls line, by the role standing that calls reinforcements (see the world's `calls`): none once the gate
 * opens, when nothing more is called (only a relay stands in space, where the gate opens).
 */
const CALLS_LINES = Object.freeze({ radar: 'RADAR ACTIVE', relay: 'RELAY ACTIVE · REINFORCEMENTS' });
export const callsText = (sim) => (sim.calls && sim.phase !== 'gate' && sim.phase !== 'formup' && sim.phase !== 'duel' ? CALLS_LINES[sim.calls] : '');

/**
 * The HUD's bay line heading for a mouth of your side's capital (see landing.js approachOf): the bay, whether your
 * closing speed against the capital is fine to land or too fast (`fast`: the bay will turn you away), and that speed
 * against the limit; '' elsewhere.
 */
export function bayLine(sim) {
  const a = approachOf(sim);
  if (!a) return { text: '', fast: false };
  const mouth = a.cap.plan.maw ? 'MAW' : `BAY ${a.bay + 1}`;
  return { text: `${mouth} · ${a.fast ? 'TOO FAST TO LAND' : 'SPEED OK'} · ${Math.round(a.speed)} / ${a.limit}`, fast: a.fast };
}

/**
 * The tag under the phase line for the sector's twist, '' with none: its name and what it pays if cleared, a bounty's
 * name while its ace is due and the ace by name while it flies, what it paid once you shot it down (so that stays up
 * whatever message follows the kill, a rogue's bounty not counted) and nothing once it is gone otherwise or in a leg
 * it never flew in, and a salvage field's name alone (its help is its reward).
 */
export function twistTag(sim) {
  const t = sim.twist;
  if (!t) return '';
  if (t === 'bounty') {
    if (sim.acePaid > 0) return `BOUNTY PAID · +${sim.acePaid} CREDITS`;
    const ace = liveAce(sim);
    return ace ? `BOUNTY · ${ace.ace}` : sim.aceDue ? 'BOUNTY' : '';
  }
  return TWISTS[t].reward ? `${TWISTS[t].name} · ${pct(t)}` : TWISTS[t].name;
}

/** The warning under the reticle while an elite's seeker or swarm locks or paints you (`sim.lockingPlayer`): LOCK, or ''. */
export function lockWarning(sim) {
  return sim.lockingPlayer.length > 0 ? 'LOCK' : '';
}

/** The warning under the reticle while a Tether's tractor holds you (see the world's stepTethers), or a prison barge's beam (bargefight.js), or ''. */
export function tractorWarning(sim) {
  for (const e of sim.enemies) if (e.alive && e.ai?.held === sim.player) return 'TRACTOR LOCK · BOOST TO BREAK FREE';
  return beamOn(sim.boss, sim.player)?.held ? 'HELD · BOOST OR HIT ITS EMITTER' : '';
}

const WARSHIP_WARNS = Object.freeze({ side: 'BROADSIDE', bow: 'BOW GUN', drive: 'BREAK ASIDE', cannon: 'DRONE CANNON' }); // (the stream off its deck is seen, as every rammer is)
/** The warning under the reticle while you are in the way of a capital's broadside (see broadside.js: its lane glows round you, or its shell is on its way), or a Dreadnought's guns are laid on you (dreadnought.js), or the Swarm's warship means its broadside, its bow gun, its drone cannon or itself for you, or a Crescent's beam is on its way through you (crescentbeam.js). '' otherwise. */
export function broadsideWarning(sim) {
  const p = sim.player;
  const at = p.flight.position, laned = inLane(sim.capitals, at, p.radius) || inLane(sim.cruisers, at, p.radius);
  if (p.alive && !p.landing && sim.crescent && inTheWay(sim.crescent, at)) return 'BREAK ASIDE';
  const ship = sim.swarm?.done ? null : sim.swarm?.ship; // the Swarm's warship
  if (p.alive && !p.landing && ship?.act && ship.meant === p && WARSHIP_WARNS[ship.act]) return WARSHIP_WARNS[ship.act];
  return p.alive && !p.landing && (laned || (sim.boss?.role === 'dreadnought' && broadsideWarns(sim.boss, sim.time))) ? 'BROADSIDE' : '';
}

/** Seconds to impact inside which a missile homing on the player is urgent: its marker and the warning quicken. */
export const MISSILE_URGENT = 1;
/** The most missiles homing on the player that get a marker or an edge arrow, the soonest first. */
export const MISSILE_MARKS = 8;
/** An Arsenal's come 24 at once: that few of them point from the screen's edge, the soonest (the radar shows them all). */
export const WAVE_ARROWS = 3;

const homing = [];
/**
 * The missiles homing on the player now, and the mines hunting them (see sim/minehunt.js), the soonest first: `{ missile, eta, urgent }`, `eta` the seconds to impact
 * (Infinity while it is not closing, or when it would burn out, or a mine's chase end, first). None once the player is gone. A missile a
 * flare took, one that lost the player, and one homing on another ship are not homing on the player.
 */
export function incomingMissiles(sim) {
  const p = sim.player;
  if (!p.alive) return [];
  const f = p.flight;
  return sim.ordnance.homingOn(p, homing)
    .map((missile) => {
      const reach = timeToImpact(missile.pos, missile.vel, f.position, f.velocity);
      const eta = reach <= (missile.kind === 'mine' ? missile.chase : missile.life) ? reach : Infinity;
      return { missile, eta, urgent: eta <= MISSILE_URGENT };
    })
    .sort((a, b) => a.eta - b.eta);
}

/** An Arsenal's missile or torpedo is warned of only when this near to hitting, s: they hunt, so one is in the air most of the fight. */
export const HUNTER_WARNED = 1.2;
/** Whether `i`'s missile is one the words and the tone leave to its mark: a Storm Fort's slow ball of lightning, or an Arsenal's not yet about to hit (the comms tell of its waves). */
const unsaid = (i) => i.missile.ball === true || ((i.missile.ribbon || i.missile.torpedo) === true && i.eta > HUNTER_WARNED);
/** Those of `incoming` (see incomingMissiles) the words and the tone warn of. */
export const alarming = (incoming) => (incoming.some(unsaid) ? incoming.filter((i) => !unsaid(i)) : incoming);

/** The missile warning under LOCK for `incoming` (see incomingMissiles): MISSILE, or MINE where the soonest is a mine hunting you, ×n with several of either, the soonest one's time to impact; '' with none. */
export function missileWarning(incoming) {
  if (incoming.length === 0) return '';
  const count = incoming.length > 1 ? ` ×${incoming.length}` : '';
  const { missile, eta } = incoming[0];
  return `${missile.kind === 'mine' ? 'MINE' : missile.pierce ? 'PIERCING MISSILE' : 'MISSILE'}${count}${eta === Infinity ? '' : ` ${eta.toFixed(1)}s`}`;
}

/** How far kit secondary `s`'s hold on the player has come, 0 to 1: a lock's time, or a paint's (ready at 1). */
function holdProgress(s) {
  if (s.phase === 'locked') return 1;
  if (s.phase === 'locking') return s.lockT / s.stats.lockTime;
  if (s.phase === 'painting' && s.painted.length > 0) return 1 - Math.max(0, s.paintT) / s.stats.paintInterval;
  return 0;
}

/**
 * The enemy lock on the player for the chevron and its tone: `{ ship, progress }`, the first live ship locking or
 * painting the player (`sim.lockingPlayer`) and how far the furthest hold on it has come (0 to 1); null with none.
 */
export function enemyLock(sim) {
  let ship = null, progress = 0;
  for (const e of sim.lockingPlayer) {
    if (!e.alive) continue;
    ship ??= e;
    for (const s of e.kit.secondaries) progress = Math.max(progress, holdProgress(s));
  }
  return ship ? { ship, progress } : null;
}

/**
 * A kitted ship's rank and kit in words, for its roster card's title and aria-label: its rank (ELITE, or ACE; a named
 * pilot's tier and callsign) and its kit by name, the primary first, then its secondary and its module (flares with a
 * pip for each throw left) and an ace's shield. '' for a ship without a kit.
 */
export function kitLine(ship) {
  const kit = ship?.kit;
  if (!kit) return '';
  const name = (id) => ITEMS[id].name.toUpperCase();
  const module = kit.module && (kit.module.throws > 0 ? `${name(kit.module.id)} ${'●'.repeat(kit.module.throws)}` : name(kit.module.id));
  const items = [kit.primary && name(kit.primary.id), ...kit.secondaries.map((s) => name(s.id)), module, kit.shield && name(kit.shield)];
  // A named pilot's tier and callsign; a squadron mate's tier alone, their callsign and name already beside it.
  const rank = ship.mate ? ship.mate.tier.toUpperCase() : ship.pilot ? `${ship.pilot.tier.toUpperCase()} ${ship.pilot.callsign}` : ship.ace ? 'ACE' : 'ELITE';
  return [rank, ...items.filter(Boolean)].join(' · ');
}

/** Whom enemy `e` is on, of your squadmates, if they have called for help (see sim/aid.js): their callsign, or null. */
const calledFrom = (e, sim) => (sim.aid?.call?.foe === e ? sim.aid.call.w.callsign : null);

/**
 * The one to hit for the mate who has called for help, for a marker of its own (`{ ship, label }`, 'ON KITE'); null with no
 * call open, and for a named pilot or an ace, whose own marker says it.
 */
export function helpFoe(sim) {
  const foe = sim.aid?.call?.foe;
  return foe && !foe.pilot && !foe.ace && !foe.hidden ? { ship: foe, label: `ON ${calledFrom(foe, sim)}` } : null;
}

/** An ace's name over its marker: its rank and name, 'ACE VEX', and the mate it is on who has called for help. */
export function aceName(ace, sim) {
  const on = calledFrom(ace, sim);
  return `ACE ${ace.ace}${on ? ` · ON ${on}` : ''}`;
}

/** Why a thing cannot be hurt, or what to know of one that can, in a few words (see targeting.js). */
const WHY_WORDS = Object.freeze({ shield: 'SHIELDED', door: 'DOOR SHUT', shut: 'SHUT', jammed: 'JAMMED', domed: 'DOMED', sealed: 'SEALED', under: 'UNDER WATER', far: 'TOO FAR',
  own: 'BEHIND THE HULL', hull: 'BEHIND THE HULL', cover: 'BEHIND COVER' });

/** What to break to open a fleet battle's shut part (the fleet war design §2). */
const BREAK_WORDS = Object.freeze({ shield: 'BREAK ITS EMITTERS', door: 'BREAK ITS BATTERY' });

/**
 * The word under the dashed bracket on `ship`, which you point at and cannot hurt for `why`: behind a capital's hull, the
 * raid marks' own word for where it is (see markSide); shut in a fleet battle, what opens it too.
 */
export function closedWord(why, ship) {
  if (ship.mount?.host.battle && BREAK_WORDS[why]) return `${WHY_WORDS[why]} · ${BREAK_WORDS[why]}`;
  if (why === 'own' && ship.mount.host.capital) return markSide(ship);
  return WHY_WORDS[why];
}

/**
 * The line under a target's bracket: an anonymous elite's rank and role ('ELITE STRAFER'; an ace's and a named pilot's
 * markers name them already), a wreck on the Crescent's line, then its ward line (see wardLine), then what to know of your shot at it (see WHY_WORDS);
 * never its kit, which the right roster shows. '' for a plain, unwarded ship in reach, or none.
 */
export function targetLine(ship, sim) {
  const plate = ship?.kit && !ship.ace && !ship.pilot ? `ELITE ${encounterName(ship.role).toUpperCase()}` : '';
  return [plate, ship?.claim?.hauled ? 'WRECK · BEING HAULED' : '', wardLine(ship, sim), WHY_WORDS[sim.player?.why]].filter(Boolean).join(' · ');
}

/**
 * The line under a target's bracket while another ship wards it (a shield drone's tether, an Aegis's ring): WARDED and
 * what wards it, to kill first. '' for an unwarded ship, or none.
 */
export function wardLine(ship, sim) {
  const warder = ship?.wardedBy == null ? null : sim.enemies.find((e) => e.id === ship.wardedBy && e.alive);
  return warder ? `WARDED · ${encounterName(warder.role).toUpperCase()}` : '';
}

/** The most named pilots marked at once: a whole rival flight (seating.js). */
export const PILOT_MARKS = MAX_FLIGHT;

/** What rival ship `e` has agreed with you or offered (see sim/parley.js), in words, or ''. */
function termsWord(e, sim) {
  if (e.terms) return e.terms === 'quarter' ? 'ASKS QUARTER' : 'ONE ON ONE';
  if (sim.parley?.call?.e === e) return 'ONE ON ONE?';
  return sim.time < e.holdUntil ? 'HOLDING FIRE' : '';
}

/** What is said under a named pilot's marker: a nemesis's title, whom they are sworn to (story.js), and their terms; '' for none. */
const underMark = (e, sim) => (e.pilot ? [e.pilot.nemesis?.title.toUpperCase(), e.pilot.sworn && `SWORN · ${e.pilot.sworn.name}`, termsWord(e, sim)].filter(Boolean).join(' · ') : '');

/**
 * The named pilots flying, for their markers: each live one's ship and label (their callsign, a rival of yours starred;
 * `ON KITE` for one of a flight picking on your wingman KITE, or on a mate who has called for help, the one to hit to save them), and `under` it a nemesis's
 * title, whom one is sworn to (story.js) and their terms with you (parley.js), or ''; at most PILOT_MARKS.
 */
export function pilotMarks(sim) {
  return sim.enemies.filter((e) => e.alive && e.pilot && !e.hidden && !e.stopped).slice(0, PILOT_MARKS).map((e) => {
    const { callsign, rival, sworn } = e.pilot, on = calledFrom(e, sim) ?? e.order?.on;
    return {
      ship: e, label: `${callsign}${rival ? ' ★' : ''}${on && on !== sworn?.name ? ` · ON ${on}` : ''}`,
      under: underMark(e, sim),
    };
  });
}

/** The most enemy ships the right roster shows at once: a whole rival flight. */
export const FOE_ROSTER_MAX = MAX_FLIGHT;

/**
 * The most enemy cards a window `height` pixels tall has room for between the score and the window's foot: FOE_ROSTER_MAX, three
 * under 561, two under 481.
 */
export const foeCap = (height) => (height > 560 ? FOE_ROSTER_MAX : height > 480 ? 3 : 2);

/** How dangerous a kitted or named enemy is, for the right roster's order: an ace and a veteran, a regular, the rest. */
const foeRank = (e) => (e.ace || e.pilot?.tier === 'veteran' ? 3 : e.pilot?.tier === 'regular' ? 2 : 1);

/**
 * The right roster: the enemy's ships that carry a kit or a name (an elite, an ace, a named pilot), live, not on your
 * side and not hidden, the most dangerous first (see foeRank), then in the order they came; at most `max` (see
 * foeCap), named pilots getting the places first (a flight's all show), your target taking the last place not a
 * pilot's (else the last) if it would be left out. Each its id, `name` (an ace's name, a pilot's callsign
 * with a rival starred, an elite's role), `tag` (ACE, a pilot's tier, ELITE), hull and shield (shares of their
 * maximums), its kit as chips and in words (kitChips, kitLine), its side `mark` (sidemarks.js; null: its own look) and
 * whether it is your target. None while your ship is destroyed.
 */
export function foeRows(sim, max = FOE_ROSTER_MAX) {
  if (!sim.player.alive) return [];
  const foes = sim.enemies.filter((e) => e.alive && !e.friendly && !e.hidden && (e.kit || e.ace || e.pilot));
  foes.sort((a, b) => foeRank(b) - foeRank(a) || a.id - b.id);
  const placed = [...foes].sort((a, b) => Boolean(b.pilot) - Boolean(a.pilot)).slice(0, max);
  const target = sim.player.target, shown = foes.filter((e) => placed.includes(e));
  if (target && foes.includes(target) && !shown.includes(target)) {
    const other = shown.findLastIndex((e) => !e.pilot);
    shown[other < 0 ? shown.length - 1 : other] = target;
  }
  return shown.map((e) => ({
    id: e.id,
    name: e.ace ? e.ace : e.pilot ? `${e.pilot.callsign}${e.pilot.rival ? ' ★' : ''}` : encounterName(e.role).toUpperCase(),
    tag: e.ace ? 'ACE' : e.pilot ? e.pilot.tier.toUpperCase() : 'ELITE',
    hull: hullShare(e.dmg), shield: e.dmg.shieldMax > 0 ? e.dmg.shield / e.dmg.shieldMax : 0,
    chips: kitChips(e), kit: kitLine(e), mark: markOf(e, sim), targeted: e === target,
  }));
}

/** The descent planet's label until the `total` waves of the space leg are down. */
export const descentShut = (total) => (total > 1 ? 'OPENS AFTER THE WAVES' : 'OPENS AFTER THE WAVE');

/**
 * The descent planet's marker on a planet sector's space leg: shut from arrival until the waves are down (open from
 * the start straight down), then open;
 * null on any other sector or leg, over your base as they come for it, and once the ship is destroyed.
 */
export function descentMark(sim) {
  return sim.stage === 'space' && !sim.baseFight && sim.player.alive ? { open: sim.phase === 'descend' } : null;
}

/** The top-left status line: the sector's number and its place (its seed is the pause screen's). */
export const runLabel = (sim) => (sim.sector === null ? placeLabel(sim) : `SECTOR ${sim.sector} · ${placeLabel(sim)}`); // no sector: a place only looked at

/** The goal line of one fought in two places: what is left in each. */
function leftInBoth({ above, ground }, [comes, drives]) {
  const n = (k, word) => (k > 0 ? [`${k} ${word}${k > 1 ? 'S' : ''}`] : []), up = [...n(above.drops, comes), ...n(Number(above.cruiser), 'CRUISER')], down = [...n(ground.drops, comes), ...n(ground.vehicles, drives)];
  return `DEFEND CAIRN${up.length ? ` · ABOVE: ${up.join(', ')}` : ''}${down.length ? ` · GROUND: ${down.join(', ')}` : ''}`;
}
/** An attack on your base's goal line: what of it is left. */
function attackLeft(fight) {
  if (fight.over === 'fell') return '';
  if (fight.overPlanet > 0) return `DEFEND CAIRN · ${fight.overPlanet} OVER THE PLANET`;
  if (fight.flying > 0) return `DEFEND CAIRN · ${fight.flying} STILL FLYING`;
  if (fight.whereabouts) return leftInBoth(fight.whereabouts(), fight.names);
  const d = fight.dropsLeft(), v = fight.vehicles.length, c = Number(Boolean(fight.cruiser?.alive)), n = (k, word) => (k > 0 ? ` · ${k} ${word}${k > 1 ? 'S' : ''}` : '');
  const [comes, drives] = fight.names;
  return `DEFEND CAIRN${n(d, comes)}${n(v, drives)}${n(c, 'CRUISER')}`;
}

/**
 * The line beneath it: where the sector stands. A wave keeps its number through the breather after it (a boss-less
 * sector's last says it is the final wave), and on a planet
 * sector's space leg says the descent follows; in a capital raid it is the goal line (see raidGoal); on a surface it is
 * the height over the ground (or water) below. On a
 * planet sector's surface leg it says to climb once the targets are down, and warns near the ceiling while they stand
 * that climbing leaves anyway; on a boss-less one's (`endsOnSurface`, the sector ending there, the boss odds design §5)
 * never to climb, its ceiling warning that the ceiling turns you back, and once cleared GATE OPEN.
 */
export function phaseLabel(sim, status, raid, next = null, job = next && nextJob(next)) {
  if (launchWarning(sim)) return launchWarning(sim);
  if (sim.player?.outside && sim.player.alive) return 'TURN BACK';
  if (sim.snare && sim.phase === 'wave') return `CLAWS ${3 - sim.snare.whole}/3`;
  switch (sim.phase) {
    case 'arrive': return arrivalGoal(sim);
    case 'wave': case 'breather': {
      if (sim.baseFight) return attackLeft(sim.baseFight);
      const last = sim.waveIndex === sim.waveTotal - 1;
      const name = waveName(sim.waveIndex, sim.waveTotal, { elite: sim.twist === 'elite' && last, final: sim.finale && last }); // final: a boss-less sector's
      return `${name}${sim.stage === 'space' ? ' · THEN DESCEND' : ''}`;
    }
    case 'boss': return sim.boss?.split?.timer !== undefined ? 'DESTROY ITS SHIPS' : 'BOSS';
    case 'formup': return `FORM UP · THEIR SQUADRON IN ${clock(sim.phaseTimer)}`;
    case 'duel': if (sim.duel.over === 'lost' && sim.gate) return 'WE BREAK OFF · LEAVE BY THE HOLE';
      return sim.duel.over ? DUEL_ENDS[sim.duel.over] : `BREAK THEIR SQUADRON · ${theirsIn(sim.duel)} LEFT`;
    case 'raid': return raidGoal(raid === undefined ? sim.raidStatus?.() : raid);
    case 'battle': {
      if (sim.battleOver === 'lost') return 'LEAVE BY THE WARP HOLE';
      const theirs = (status === undefined ? sim.battleStatus?.() : status)?.theirs;
      if (sim.finisher?.flown && !sim.finisher.over) return finisherGoal(sim.finisher);
      if (theirs?.breaking) return 'YOUR GUNS FINISH IT';
      if (theirs?.crippled) return `${CAPITAL_NAMES[theirs.design]} CRIPPLED`;
      return next ? nextGoal(next, job) : 'BREAK ITS DEFENCES';
    }
    case 'escort': {
      const m = sim.mission;
      if (m.kind === 'beacon') return m.won ? 'THE BEACON IS LIT' : m.done ? 'TENDER LOST · CLEAR THE ROGUES' : m.docked ? `GUARD THE TENDER · REACTOR ${m.stalled ? 'STOPPED AT ' : ''}${Math.round(100 * litShare(m))}%` : `GUARD THE TENDER · ${Math.round(100 * m.progress)}% OF THE WAY`;
      if (!m.done) return `ESCORT · ${m.saved}/${m.total} THROUGH · ${Math.round(100 * m.progress)}%`;
      return `${m.won ? `CONVOY THROUGH ${m.saved}/${m.total}` : 'CONVOY LOST'} · CLEAR THE ATTACKERS`;
    }
    case 'defend': {
      const m = sim.mission;
      if (m.kind === 'wound') return m.won ? 'THE WOUND IS CLOSED' : m.done ? 'HULL LOST · CLEAR THE ROGUES' : `WOUND ${Math.round(100 * woundClosed(m))}% CLOSED · HULL ${Math.round(100 * stationHealth(sim.station))}%`;
      if (!m.done) return `DEFEND · ${clock(m.left)} · STATION ${Math.round(100 * stationHealth(sim.station))}%`;
      return `${m.won ? 'STATION HELD' : 'STATION LOST'} · CLEAR THE ATTACKERS`;
    }
    case 'intercept': {
      const m = sim.mission;
      if (m.done) return `${m.won ? 'COURIER DOWN' : 'COURIER ESCAPED'} · CLEAR THE ESCORT`;
      return `INTERCEPT · ${clock(m.left)}${m.charging ? ' · CHARGING ITS JUMP' : ''} · COURIER ${Math.round(100 * healthOf(sim.courier))}%`;
    }
    case 'standoff': {
      const m = sim.mission;
      return m.won ? 'THEY STAND DOWN' : m.done ? 'THE PEACE IS LOST · GET CLEAR' : `STANDOFF · ${clock(m.left)} · KEEP THE ROGUES OFF`;
    }
    case 'starwake': return sim.starwake.waits ? 'BREAK THE GATE' : !sim.starwake.foe.alive ? 'FOLLOW THE BEACONS' : sim.mission.done ? 'IT HAS STOPPED' : sim.starwake.great.pass !== null ? 'IT COMES THREE TIMES · GET ASIDE' : sim.starwake.silenced ? 'YOUR GUNS ARE OUT' : sim.starwake.jump?.dark ? 'THE DARK BURNS · FASTER' : sim.starwake.drive.spent ? 'ITS BOOST IS SPENT · GO FOR IT' : 'ONE ON ONE';
    case 'lastwatch': {
      const m = sim.mission;
      return m.fired !== null ? 'THE BEACON IS LIT' : m.freed ? 'HE HAS COME IN' : m.done ? 'HE HOLDS HIS FIRE' : (sim.enemies.some((e) => e.guarding?.open > 0.5) ? 'HE HOLDS THE POST · FLY ROUND HIM' : 'BEAT THE OLD GUARD');
    }
    case 'gate': return sim.gate?.breakOff ? 'LEAVE BY THE BREAK OFF HOLE' : sim.gate?.hole ? 'WARP HOLE OPEN' : 'GATE OPEN';
    case 'descend': return `DESCEND · ${homeGround(sim.territory, sim.ship.side) ? 'DEFEND THE NESTS' : sim.front ? frontGoal(sim.front.role) : groundGoal(biomeBelow(sim))}`;
    case 'surface': {
      const p = sim.player, o = sim.objective, { x, y, z } = p.flight.position;
      if (!p.alive) return '';
      if (sim.groundFight) return sim.groundFight.goal ?? attackLeft(sim.groundFight);
      const alt = `ALT ${Math.round(y - (sim.terrain.cloud ?? sim.terrain.surfaceAt(x, z)))}`;
      if (sim.stage === 'surface' && sim.endsOnSurface) {
        if (sim.terrain.ceiling - y < CEILING_WARN) return 'CEILING · IT TURNS YOU BACK';
      } else if (sim.stage === 'surface') {
        if (!o || o.done) return `CLIMB TO ORBIT · ${alt}`;
        if (sim.terrain.ceiling - y < CEILING_WARN) return 'OBJECTIVE UNFINISHED · CLIMB TO LEAVE ANYWAY';
      }
      if (sim.landing && !o.done) return LANDING_GOAL;
      return o ? `${sim.yards ? 'YARDS' : 'TARGETS'} ${o.total - o.left}/${o.total} · ${alt}` : alt;
    }
    default: return '';
  }
}

/** How a Bloom pilot's own ground stands under its goal line (see landingforce.js), as raidSteps' are drawn; none once it is settled. */
export function groundSteps(sim) {
  const o = sim.objective;
  if (!sim.landing || o.done || !sim.player.alive) return [];
  return [
    { text: `NESTS ${o.nests.left} OF ${o.nests.total}`, state: 'now' },
    { text: `LANDING FORCE ${o.total - o.left} OF ${o.total} DOWN`, state: 'now' },
  ];
}

/** Whether the line between two armies runs before place `i` of a battle's five (sim/groundwar.js `places`): there it changes hands, so a place that nobody holds has it to either side. */
export const lineBefore = (places, i) => i > 0 && places[i].side !== places[i - 1].side;

/** What each step of a section asks, as the goal line says it, of `total` things. */
const STEP_ASKS = Object.freeze({
  shield: () => 'BREAK THE SHIELD', batteries: () => 'SILENCE THE BATTERIES', coolant: () => 'CUT THE COOLANT',
  control: () => 'KNOCK OUT ITS FIRE CONTROL', bay: (total) => (total > 1 ? 'WRECK ITS BAYS' : 'WRECK ITS BAY'),
  root: () => 'BURN THE ROOT',
});
/** A step's name under the goal line (a Bastion's bays are its hangars). */
const STEP_NAMES = Object.freeze({ shield: 'SHIELD', batteries: 'BATTERIES', coolant: 'COOLANT', control: 'FIRE CONTROL', root: 'ROOT', bay: 'BAY' });
/** What a design's bays are called. */
const BAY_NAMES = Object.freeze({ meridian: 'BAY', bastion: 'HANGAR', hiveark: 'SAC' });
/** The Hive-ark's own words for the steps and parts the capitals share (see hiveark.js). */
const HIVE_WORDS = Object.freeze({
  asks: Object.freeze({ shield: 'TEAR OUT ITS GLANDS', control: 'KILL ITS NERVE KNOT', bay: 'BURST ITS SACS' }),
  steps: Object.freeze({ shield: 'GLANDS', control: 'NERVE KNOT' }),
  marks: Object.freeze({ emitter: 'VEIL GLAND', firenode: 'NERVE KNOT', forge: 'HEART', engine: 'BLADDER' }),
  next: Object.freeze({ emitter: 'GLAND', firenode: 'KNOT', bay: 'SAC', engine: 'BLADDER' }),
});
const stepName = (id, total, design) => {
  if (id === 'bay') return `${BAY_NAMES[design]}${total > 1 ? 'S' : ''}`;
  return (design === 'hiveark' && HIVE_WORDS.steps[id]) || STEP_NAMES[id];
};

/**
 * A capital raid's goal line from `raid` (the sim's raidStatus), '' with none: the section, the one job there and, of
 * more than one thing, how many are done; once crippled, only that.
 */
export function raidGoal(raid) {
  if (!raid) return '';
  if (raid.finisher && !raid.finisher.over) return finisherGoal(raid.finisher);
  if (raid.finisher?.over === 'finished') return `${CAPITAL_NAMES[raid.design]} BREAKING UP`;
  if (raid.crippled || !raid.job) return `${CAPITAL_NAMES[raid.design]} CRIPPLED`;
  const { name, id, down, total, waiting } = raid.job;
  if (waiting) return `${name} · ITS SACS ARE GROWING BACK`;
  const asks = (raid.design === 'hiveark' && HIVE_WORDS.asks[id]) || STEP_ASKS[id](total);
  return `${name} · ${asks}${total > 1 ? ` · ${down} OF ${total}` : ''}`;
}

/**
 * The section of the part a fleet battle marks NEXT, as a raid's status says its own (see raidGoal and raidSteps), or
 * null for an engine, which is in none.
 */
export function nextJob(part) {
  const s = sectionOf(part), cap = part.mount.host;
  if (s === null) return null;
  const { id, down, total } = jobOf(cap, s);
  return { design: cap.design, crippled: false, job: { section: s, name: cap.plan.sections[s].name, id, down, total }, steps: stepsOf(cap, s) };
}

/** The goal line for the part marked NEXT: its section's step and count, or the engines'. */
export function nextGoal(part, job = nextJob(part)) {
  if (job) return raidGoal(job);
  const engines = part.mount.host.parts.filter((p) => p.role === ENGINE);
  return `BREAK ITS ENGINES · ${engines.filter((p) => !p.alive).length} OF ${engines.length}`;
}

/** A finisher's goal line (see finisher.js): the rings broken and the run's clock (not in a battle, whose window always ends first), or where to hit the forge. */
function finisherGoal({ kind, broken, run, jump }) {
  if (kind === 'forge') return 'THE FORGE · HIT IT FROM INSIDE';
  if (kind === 'maw') return 'THE MAW · HIT ITS HEART FROM CLOSE';
  const done = `${broken.filter(Boolean).length} OF ${broken.length}`;
  return run === null ? `THE SHELL RUN · FOLLOW THE LIGHT · ${done}` : `THE SHELL RUN · ${done}${jump === null ? '' : ` · ${clock(run)}`}`;
}

/**
 * The engaged section's steps under the goal line, each `{ text, state }`: 'done' (ticked), 'now' or 'next'. While a
 * battle's `finisher` is yours to take, how long that is instead.
 */
export function raidSteps(raid, finisher = null) {
  if (finisher?.flown && !finisher.over && finisher.jump === null) return [{ text: `YOUR GUNS FINISH IT IN ${clock(Math.max(0, finisher.cap.core.left))}`, state: 'now' }];
  if (raid?.finisher && !raid.finisher.over) return [{ text: `IT JUMPS IN ${clock(raid.finisher.jump)}`, state: 'now' }];
  if (!raid?.job) return [];
  return raid.steps.map(({ id, down, total }) => {
    const state = down === total ? 'done' : id === raid.job.id ? 'now' : 'next';
    return { text: `${state === 'done' ? '✓ ' : ''}${stepName(id, total, raid.design)}`, state };
  });
}

/** What a marked part is called (see capitalraid.js raidMarks). */
const MARK_NAMES = Object.freeze({ emitter: 'EMITTER', terracegun: 'BATTERY', coolant: 'COOLANT LINE', firenode: 'FIRE CONTROL', coupling: 'COUPLING', forge: 'FORGE', root: 'ROOT' });
const markName = (part, design) => (design === 'hiveark' && HIVE_WORDS.marks[part.role]) || (MARK_NAMES[part.role] ?? BAY_NAMES[design]);

/** Where on its ship a part stands, for one you cannot see: by the way it faces in the ship's frame (its bow is -z). */
export function markSide(part) {
  const { x, y, z } = part.mount.normal;
  if (Math.abs(z) > Math.max(Math.abs(x), Math.abs(y))) return z < 0 ? 'AT THE BOW' : 'AT THE STERN';
  if (Math.abs(y) > Math.abs(x)) return y > 0 ? 'ON TOP' : 'UNDERNEATH';
  return 'FAR SIDE';
}

/**
 * A mark's label: its name and distance; with no section engaged (each section has one mark then), its section's word
 * before it; and `hidden` behind its own ship's hull, where it is after it (see markSide).
 */
export function markLabel(part, distance, engaged, hidden = false) {
  const cap = part.mount.host;
  const section = engaged || sectionOf(part) === null ? '' : `${sectionWord(cap.plan.sections[sectionOf(part)].name)} · `;
  return `${section}${markName(part, cap.design)} ${Math.round(distance)}${hidden ? ` · ${markSide(part)}` : ''}`;
}

/** What breaking the part marked NEXT gives, by its role. */
const GIVES = Object.freeze({ emitter: 'OPENS THIS SECTION', terracegun: 'OPENS THIS SECTION', coolant: 'OPENS THIS SECTION',
  firenode: 'SILENCES ITS GUNS', bay: 'FEWER SHIPS', engine: 'WEAKER BROADSIDES', root: 'THE SACS STAY GONE' });
/** What a part marked NEXT is called, short. */
const NEXT_NAMES = Object.freeze({ emitter: 'EMITTER', terracegun: 'BATTERY', coolant: 'COOLANT LINE', firenode: 'NODE', bay: 'BAY', engine: 'ENGINE', root: 'ROOT' });

/** The NEXT mark's two lines: how far off it is (and, `hidden`, where on its ship), over what it is and what it gives. */
export function nextLabel(part, distance, hidden = false) {
  return { text: `NEXT ${Math.round(distance)}${hidden ? ` · ${markSide(part)}` : ''}`, sub: `${(part.mount?.host?.design === 'hiveark' && HIVE_WORDS.next[part.role]) || NEXT_NAMES[part.role]} · ${GIVES[part.role]}` };
}

/** How far a raid mark's label steps to get clear, and how many times (its type is as wide as a name's, LABEL_CHAR). */
const RAID_STEP = 18, RAID_TRIES = 24;
/** A mark's second line stands this far under its first. */
const SUB_LINE = 15;
/** A mark's label box: as wide as its longer line, as high as its lines. */
const labelWide = (m) => Math.max(m.text.length, m.sub?.length ?? 0) * LABEL_CHAR + 8;
const labelHigh = (m) => LABEL_HIGH + (m.sub ? SUB_LINE : 0);
/** A raid's arrows stand this far apart along the edge. */
const ARROW_APART = 24;
/** An arrow stands this far in from the window's edge. */
const EDGE_INSET = 40;
/** Where a raid's arrow stands (standArrow), as it is laid out. */
const raidAt = {};

/**
 * Lay the first `n` of `marks` out in a `width` × `height` window, clear of the boxes `keep` (see panels.js) and of one another. Each is `{ x, y,
 * seen (its part is in view), half (its bracket's half size), text }`; a seen one's label goes under its bracket, else
 * over it, else further off; one out of view gets an arrow at the edge (`ax`, `ay`, turned `turn` degrees) with its
 * label inward of it. A label may have a second line, `sub`. Writes `lx`, `ly` (the label's middle and first baseline)
 * and returns `marks`.
 */
export function layoutMarks(marks, n, width, height, keep) {
  const cx = width / 2, cy = height / 2;
  for (let i = 0; i < n; i++) {
    const m = marks[i], w = labelWide(m), high = labelHigh(m);
    let x = m.x, y = m.y + m.half + 14, other = m.y - m.half - 8 - (high - LABEL_HIGH), step = RAID_STEP;
    if (!m.seen) {
      const angle = Math.atan2(m.y - cy, m.x - cx);
      const { x: ox, y: oy, cos, sin, upright } = standArrow(keep, cx, cy, angle, EDGE_INSET, raidAt); // upright: it steps up or down to stand apart, else along
      m.ax = ox;
      m.ay = oy;
      const free = (ax, ay) => keep.every((r) => !meets(ax - 10, ay - 10, 20, 20, r))
        && marks.every((o, j) => j >= i || o.seen || Math.hypot(ax - o.ax, ay - o.ay) >= ARROW_APART);
      for (let k = 1; !free(m.ax, m.ay) && k <= RAID_TRIES; k++) {
        const step = k * ARROW_APART;
        const ax = m.ax, ay = m.ay;
        for (const way of [1, -1]) {
          const tx = upright ? ax : ax + way * step, ty = upright ? ay + way * step : ay;
          if (tx >= 10 && tx <= width - 10 && ty >= 10 && ty <= height - 10 && free(tx, ty)) [m.ax, m.ay] = [tx, ty];
        }
      }
      m.turn = (angle * 180) / Math.PI + 90;
      x = m.ax - cos * (20 + (w / 2) * Math.abs(cos));
      y = m.ay - sin * 24 + 4 - (sin > 0 ? high - LABEL_HIGH : 0);
      other = y;
      step = m.ay < cy ? RAID_STEP : -RAID_STEP; // away from its edge
    }
    x = Math.max(w / 2 + 4, Math.min(width - w / 2 - 4, x));
    const clear = (ly) => {
      const lx = x - w / 2, top = ly - LABEL_RISE;
      if (top < 0 || top + high > height) return false;
      for (const r of keep) if (meets(lx, top, w, high, r)) return false;
      for (let j = 0; j < i; j++) {
        const o = marks[j], ow = labelWide(o);
        if (meets(lx, top, w, high, { x: o.lx - ow / 2, y: o.ly - LABEL_RISE, w: ow, h: labelHigh(o) })) return false;
      }
      return true;
    };
    let at = clear(y) ? y : clear(other) ? other : null;
    for (let k = 1; at === null && k <= RAID_TRIES; k++) at = clear(y + k * step) ? y + k * step : clear(other - k * step) ? other - k * step : null;
    m.lx = x;
    m.ly = at ?? y;
  }
  return marks;
}

/** The most raid marks at once (four bay mouths is the most a step asks), and the most fighters bracketed. */
export const RAID_MARKS = 6, LAUNCH_MARKS = 8;

/**
 * The boss health bar while a boss lives, or an intercept's courier (else null): its name, its hull and shield as shares of their maximums,
 * whether a guard (see stages.js) still armours it, whether heavy fire has hardened
 * its hull and the seconds a phase mark has it sealed for (see staying.js; 0: it is not), the hull shares its bar is marked at, where its phases
 * change, and while it is split into its ships (see shatter.js) the share of its fuse left (null while it is whole, or once
 * it can never be again). A boss in several bodies reads hardened or sealed only when every live one is (each says so
 * for itself on the bracket).
 */
export function bossBar(sim, taken = null) {
  const b = sim.boss, c = sim.courier;
  if (sim.baseFight && sim.baseFight.over !== 'won') { // your base's tower
    const n = sim.baseFight.ships.ships.length, v = sim.baseFight.garage?.left ?? 0, some = (k, word) => (k > 0 ? ` · ${k} ${word}${k > 1 ? 'S' : ''}` : ''); // the base's own ships are one count here, and no rows of yours; so are the Garage's vehicles
    return { name: `CAIRN TOWER${some(n, 'SHIP')}${some(v, 'VEHICLE')}`, ours: true, hull: sim.baseFight.towerShare(), shield: 0, armored: false, hardened: false, sealed: 0, veiled: false, marks: [0.5], fuse: null };
  }
  if (!b?.alive && c?.alive) { // an intercept's courier (see intercept.js) is marked in the boss's place
    const d = c.dmg;
    return { name: 'COURIER', hull: d.hull / d.hullMax, shield: d.shieldMax > 0 ? d.shield / d.shieldMax : 0, armored: false, hardened: false, sealed: 0, veiled: false, marks: [], fuse: null };
  }
  const { walker } = sim;
  if (!b?.alive && walker?.mode === 'fight') { // a great walker, while it is on you: what is left to get through, marked where its core opens (from there on it is the core's hull, and reads hardened as a boss's does)
    return { name: walker.plan.name.toUpperCase(), hull: walker.left(), shield: 0, armored: false, hardened: walker.open && walker.core.dmg.staying?.hard === true, sealed: 0, veiled: false, marks: [walker.opensAt], fuse: null };
  }
  if (!b?.alive && sim.fort?.mode === 'fight') return { name: sim.fort.plan.name.toUpperCase(), hull: sim.fort.remains(), shield: 0, armored: false, hardened: false, sealed: 0, veiled: false, marks: [sim.fort.opensAt], fuse: null };
  if (!b?.alive && sim.diver?.mode === 'fight') return { name: sim.diver.plan.name.toUpperCase(), hull: sim.diver.left(), shield: 0, armored: false, hardened: false, sealed: 0, veiled: false, marks: [], fuse: null };
  const star = sim.starwake?.foe;
  if (!b?.alive && star?.alive && !sim.starwake.waits && !sim.mission.done) { // the last duel's, under your own ship's name while Communion has it so
    return { name: taken?.name ? SHIPS[sim.ship.id].name.toUpperCase() : sim.mix.again ? SHIPS.starwake.name.toUpperCase() : MARKS, ours: taken?.name === true, hull: star.dmg.hull / star.dmg.hullMax, shield: 0, armored: false, hardened: star.dmg.staying.hard, sealed: 0, veiled: false, marks: [], fuse: null, mends: sim.starwake.wreck?.closing ?? 0 };
  }
  if (!b?.alive) return null;
  const d = b.dmg, bodies = b.split?.bodies.filter((x) => x.alive), swarm = sim.swarm?.boss === b ? sim.swarm : null;
  return {
    name: BOSS_NAMES[b.role],
    hull: swarm ? swarm.bar() : d.hull / d.hullMax, // the Swarm's: its command drones', the hidden one's once it wakes
    shield: d.shieldMax > 0 ? d.shield / d.shieldMax : 0,
    armored: isGuarded(b) && !(b.role === 'stormfort' && bubbleTakes(b, sim.player.flight.position) >= 1), // under its bubble, or near with that down, all your fire lands
    hardened: bodies ? bodies.every((x) => x.dmg.staying?.hard) : d.staying.hard, // in bodies, they are all there is to hit
    sealed: bodies ? Math.min(...bodies.map((x) => x.dmg.staying?.seal ?? 0)) : d.staying.seal,
    veiled: goneDark(b),
    marks: swarm ? swarm.marks() : BOSS_PHASES[b.role].slice(1).map((p) => p.at),
    fuse: Number.isFinite(b.split?.timer) ? b.split.timer / ROLE_STATS[b.role].shatter.fuse : null,
  };
}

/** What a boss's bar (`bar`, from bossBar) says after its name: ARMORED, and HARDENED or, over it, SEALED and its whole seconds left; '' for none. */
export function bossTags(bar) {
  const braced = bar.sealed > 0 ? `SEALED ${Math.ceil(bar.sealed)}` : bar.hardened ? 'HARDENED' : '';
  return [bar.armored ? 'ARMORED' : '', braced].filter(Boolean).join(' · ');
}

/**
 * A fleet battle's two hull bars (see the sim's battleStatus), or null with none: `ours` and `theirs`, each its
 * capital's name (its side's and its design's), its `hull` share, its `state`: its hull's percent (never 0% while
 * the bar stands), CRIPPLED, its exposed core's seconds left (CORE 12s), or BREAKING UP, its `guns`' strength (times
 * their base, see battle.js gunScale), how many of its parts are `standing`, and the `repair` its crews are at ('' with none).
 */
export function battleBars(sim, s = sim.battleStatus?.()) {
  if (!s) return null;
  const bar = (c) => {
    const state = c.breaking ? 'BREAKING UP'
      : c.core !== null ? `CORE ${Math.ceil(c.core)}s`
        : c.crippled ? 'CRIPPLED' : `${Math.max(c.hp > 0 ? 1 : 0, Math.round((100 * c.hp) / c.max))}%`;
    return { name: `${(SIDES[c.side]?.short ?? c.side).toUpperCase()} ${CAPITAL_NAMES[c.design] ?? c.design.toUpperCase()}`, hull: c.hp / c.max, state, broadside: c.broadside, standing: c.standing, repair: c.repair ? `REPAIR · ${repairName(c.repair).toUpperCase()} ${Math.ceil(c.repair.left)} S` : '' };
  };
  return { ours: bar(s.ours), theirs: bar(s.theirs) };
}

/** The goal line once a duel is decided. */
const DUEL_ENDS = Object.freeze({ won: 'THEY BREAK OFF', lost: 'WE BREAK OFF', drawn: 'BOTH BREAK OFF' });

/** How many of theirs still fight. */
function theirsIn(d) {
  let n = 0;
  for (const s of d.squad.ships) if (s.alive && !d.theirs.leaving.has(s.id)) n++;
  return n;
}

/**
 * A squadron duel's two bars once their squadron is in (see duelfight.js), else null: `{ ours, theirs }`, each side's
 * `name`, its nerve's share `hull` and the share it breaks at, `mark` (0: only with nobody left), its `state` (how
 * many it has left, and how near it is to breaking: NEAR BREAKING when one more shot down would do it) and its `pilots`, `{ name, state }`: 'in', 'back'
 * (fallen back, still in it), 'leaving' or 'gone'.
 */
export function duelBars(sim) {
  const d = sim.duel;
  if (!d?.theirs) return null;
  const bar = (name, side, pilots, held) => {
    const left = pilots.filter((p) => p.state === 'in' || p.state === 'back').length;
    const near = side.nerve < side.size && (left === 1 || side.rules.breaks(side.nerve - side.rules.loss, side.size)); // one more lost would do it, or their last still in
    // A side that won jumps too (see duelfight.js), and held: its flag is no break.
    return { name, hull: side.size > 0 ? Math.max(0, side.nerve / side.size) : 0, mark: side.size > 0 ? side.rules.last(side.size) / side.size : 0, pilots, state: held ? 'HELD' : side.broken ? 'BROKEN' : `${left} LEFT${near ? ' · NEAR BREAKING' : ''}` };
  };
  const stateOf = (ship, leaving, back) => (!ship?.alive ? 'gone' : leaving ? 'leaving' : back ? 'back' : 'in');
  return {
    ours: bar('YOUR SQUADRON', d.ours, d.mates.map((m) => {
      const w = sim.wing.find((s) => s.mate?.id === m.id);
      return { name: m.callsign, state: stateOf(w, w?.leaving, fallingBack(d.ours, m.id)) };
    }), false),
    theirs: bar('THEIRS', d.theirs, d.foes.map((p, i) => ({ name: p.callsign, state: stateOf(d.squad.ships[i], d.theirs.leaving.has(d.squad.ships[i].id), fallingBack(d.theirs, d.squad.ships[i].id)) })), d.over === 'lost'),
  };
}

/** A changed gun strength counts to its new value over this long. */
export const BROADSIDE_COUNT = 0.8;

/**
 * A capital's broadside weight as its bar says it, `BROADSIDE ×1.30`: `step(scale, dt)` moves `text` toward the scale, counting
 * over BROADSIDE_COUNT, and says whether it has just changed; `reset()` forgets it, for a new battle.
 */
export function broadsideCounter() {
  let from = 0, to = null, t = 0;
  const value = () => from + (to - from) * Math.min(1, t / BROADSIDE_COUNT);
  const counter = {
    text: '',
    step(scale, dt) {
      const want = Math.round(100 * scale) / 100;
      const changed = to !== null && want !== to;
      if (to === null) [from, to, t] = [want, want, BROADSIDE_COUNT];
      else if (changed) [from, to, t] = [value(), want, 0];
      else if (t >= BROADSIDE_COUNT && counter.text) return false;
      t += dt;
      counter.text = `BROADSIDE ×${value().toFixed(2)}`;
      return changed;
    },
    reset() {
      to = null;
      counter.text = '';
    },
  };
  return counter;
}

const NO_MARKS = Object.freeze([]);
/** The most fleet battle ships marked by their jobs at once. */
export const JOB_MARKS = 6;
/** The word under a fleet battle's ship on its run at a capital's parts, by its task's kind (see fleetjobs.js JOBS)… */
const RUN_WORDS = Object.freeze({ bomb: 'BOMBER', break: 'BREAKER', raid: 'RAIDER' });
/** …and under a side's own warship, by its role. */
const NAVY_WORDS = Object.freeze({ aegis: 'AEGIS', tether: 'TETHER' });

/**
 * A fleet battle's ships marked by their jobs: the ones on their runs at a capital's parts or its cruiser's, and each side's own warship.
 * Nearest first, at most JOB_MARKS: each `{ ship, ours, word, arrow }`, `ours` when it flies for your side, `arrow` when
 * it gets one at the edge out of view (a breaker or a raider at your capital or its cruiser).
 */
export function jobMarks(sim) {
  const me = sim.player.flight.position, out = [];
  for (const e of sim.enemies) {
    if (!e.task || !e.alive || e.dock) continue;
    const { kind } = e.task, on = e.ai.quarry?.mount?.host, run = on && (on.flagship ?? on) === e.bomber && RUN_WORDS[kind], word = run || NAVY_WORDS[e.role], ours = e.friendly === true;
    if (word) out.push({ ship: e, ours, word, arrow: Boolean(run) && kind !== 'bomb' && !ours, d: e.flight.position.distanceToSquared(me) });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, JOB_MARKS);
}

/**
 * The wrecks the Bloom's growth is waking where they lie (see the world's beginClaim; one on the Crescent's line wakes only once it is through it), nearest first, at most WAKE_CAP (a sector's claims):
 * each `{ ship, left }`, its husk and the whole seconds left before it rises.
 */
export function wakingWrecks(sim) {
  const me = sim.player.flight.position;
  return sim.enemies
    .filter((e) => e.alive && e.role === 'husk' && !e.claim.hauled)
    .sort((a, b) => a.flight.position.distanceTo(me) - b.flight.position.distanceTo(me))
    .slice(0, WAKE_CAP)
    .map((e) => ({ ship: e, left: Math.ceil(WAKE_TIME * (1 - e.ai.creep)) }));
}

/** The most docking fighters marked at once. */
const DOCK_MARKS = 4;
/** The fighters making for a bay to dock (see the world's dockFighter), nearest first, at most DOCK_MARKS. */
export function dockingFighters(sim) {
  const me = sim.player.flight.position;
  return sim.enemies.filter((e) => e.alive && e.dock).sort((a, b) => a.flight.position.distanceTo(me) - b.flight.position.distanceTo(me)).slice(0, DOCK_MARKS);
}

/** The combo multiplier, shown only once it is above ×1. */
export const comboText = (sim) => (sim.combo > 1 ? `×${sim.combo}` : '');

/** The gate marker's label: what it is (a gate, or a fleet battle's warp hole) and its distance in whole units. */
export const gateText = (distance, hole = false, breakOff = false) => `${breakOff ? 'BREAK OFF' : hole ? 'WARP HOLE' : 'GATE'} ${Math.round(distance)}`; // a duel's way out

/** A ground target marker's label: its distance in whole units. */
export const targetText = (distance) => `${Math.round(distance)}`;
/** A radar's marker's label: what it is and its distance in whole units. */
export const radarText = (distance) => `RADAR ${Math.round(distance)}`;

/**
 * Whether relay `e` still matters: a source standing of a dome not lost, over a target of it still standing. Its marker
 * shows only then. Allocates nothing (the HUD asks every frame).
 */
export function relayGuarding(sim, e) {
  for (const d of sim.domes) {
    if (d.lost) continue;
    let powers = false;
    for (const s of d.sources) if (s.id === e.id && !s.lost) powers = true;
    if (!powers) continue;
    for (const t of sim.enemies) if (t.alive && d.targets.includes(t.id)) return true;
  }
  return false;
}
/** Whether a Bloom pilot's own ground is held or lost already: its nests and what is left of its landing force are marked no more. */
const groundSettled = (sim) => sim.landing != null && sim.objective.done;
/**
 * Whether enemy `e` has a ground marker of `kind` (one of MARK_ORDER): 'target' a surface's objective, 'relay' one
 * powering a dome over a target still standing (see relayGuarding, asked only for a relay), 'radar' a guard that calls
 * reinforcements (see sim/world.js spawnGround), 'nest' one of yours on your own ground. A beachhead has one, on its
 * burner while that stands. In a battle on the ground a dropship with its load aboard has one, 'target' or, yours, 'nest'.
 */
export function groundMark(sim, e, kind) {
  if (groundSettled(sim) && (e.nest || e.objective)) return false;
  const of = !e.alive || e.beside?.alive ? null : e.nest || (e.loaded && e.friendly) ? 'nest' : e.objective || e.loaded ? 'target' : e.relay ? 'relay' : e.caller ? 'radar' : null;
  return of === kind && (kind !== 'relay' || relayGuarding(sim, e));
}
/** What a landing force's marked ship is called on its marker, by its role; a beachhead's gun with its burner down, only its distance. */
const LANDING_NAMES = Object.freeze({ dropship: 'DROPSHIP', burner: 'BURNER' });
/**
 * Ground marker text for `e` at `distance`: a radar's and a landing force's named, a nest's with how much of it is left
 * once it is hurt, any other's its distance.
 */
export function groundText(e, kind, distance) {
  if (kind === 'radar') return radarText(distance);
  const share = hullShare(e.dmg);
  if (kind === 'nest' && !e.loaded) return share < 1 ? `NEST ${Math.round(100 * share)}%` : `NEST ${Math.round(distance)}`;
  const name = LANDING_NAMES[e.role];
  return name ? `${name} ${Math.round(distance)}` : targetText(distance);
}
/** The ground markers in the order they take the pool: the targets first, then your nests, then the relays, then the radars. */
export const MARK_ORDER = Object.freeze(['target', 'nest', 'relay', 'radar']);
/**
 * Room in the pool for this many radars past the most targets and relays a surface stands: the most radars any surface
 * stood over sectors 4–30, every biome, seeds 1–12 (a city). A radar takes any slot free, so more are marked as the
 * targets fall; past the pool, the rest wait for one.
 */
export const RADAR_MARKS = 6;
/** Ground markers: a city's required targets (a district's target and generator each) or a surface's, relays and radars. */
export const TARGET_MARKERS = Math.max(MAX_TARGETS, 2 * MAX_DISTRICTS) + MAX_RELAYS + RADAR_MARKS;
/** Seconds a dome's generator's marker blinks after the first hit on its dome. */
export const GENERATOR_BLINK = 4;
/** The descent planet marker's label: the distance to its atmosphere in whole units. */
export const planetText = (distance) => `PLANET ${Math.round(distance)}`;

/** Where edgeArrow last put an arrow, and the unit direction it stands in from the screen centre (for a label beside it); `boxes`, the panels its arrows stand off. */
const edgeAt = { x: 0, y: 0, cos: 0, sin: 0, boxes: [] };

/** Point `arrow` from the screen centre at screen point `s` (mirrored when behind), pinned inside the edge and off the panels. */
function edgeArrow(arrow, s, cx, cy) {
  let dx = s.x - cx, dy = s.y - cy;
  if (!s.inFront) { dx = -dx; dy = -dy; }
  const ang = Math.atan2(dy, dx);
  standArrow(edgeAt.boxes, cx, cy, ang, EDGE_INSET, edgeAt);
  setAttr(arrow, 'transform', `translate(${edgeAt.x},${edgeAt.y}) rotate(${(ang * 180) / Math.PI + 90})`);
}

const tinted = new WeakMap();
/** Colour `el` in side mark `mark` (null: its own CSS colour), written only when it changes. */
function tint(el, mark) {
  if (tinted.get(el) === mark) return;
  tinted.set(el, mark);
  el.style.color = mark ? mark.css : '';
}

const onScreen = (s, width, height) => s.inFront && s.x >= 0 && s.x <= width && s.y >= 0 && s.y <= height;

const _sound = new THREE.Vector3();
/** Seconds a debug key's word shows. */
const DEBUG_TIME = 2;

export function createHud(root) {
  root.replaceChildren();
  const overlay = svg('svg', { class: 'hud-svg' }, root);
  const ovarchMarks = createOvarchMarks(overlay);
  const deadZone = svg('circle', { class: 'dead-zone' }, overlay);
  const steer = svg('circle', { class: 'steer', r: 3 }, overlay);
  const aimCircle = svg('circle', { class: 'aim', r: 10 }, overlay);
  const sight = svg('path', { class: 'sight', d: 'M-14 0h8M6 0h8M0 -14v8M0 6v8' }, overlay);
  const lead = svg('rect', { class: 'lead', width: 12, height: 12, transform: 'rotate(45)' }, overlay);
  const bracket = svg('rect', { class: 'bracket' }, overlay);
  const plateText = svg('text', { class: 'target-line' }, overlay); // under the target's bracket (see targetLine)
  const lockMark = svg('polygon', { class: 'lock', points: DIAMOND }, overlay);
  const paintMarks = Array.from({ length: MAX_PAINTS }, () => svg('polygon', { class: 'paint', points: DIAMOND }, overlay));
  const chargeRing = svg('circle', { class: 'charge', r: CHARGE_RING }, overlay);
  const overRing = svg('circle', { class: 'overcharge', r: OVER_RING }, overlay);
  const arrows = Array.from({ length: ARROWS }, () => svg('polygon', { class: 'arrow', points: '0,-9 7,7 0,3 -7,7' }, overlay));
  // A running scan: a ring on every enemy in view (dashed on a hidden one), as many as there are arrows.
  const scanMarks = Array.from({ length: ARROWS }, () => svg('circle', { class: 'scan-mark', r: 12 }, overlay));
  /** Scan ring `i` round screen point `s`, in `mark`'s colour: dashed on what is `hidden`; wider, its sides open, on what your base's guns lay on (`spotted`). */
  function ringed(i, s, hidden, mark, spotted = false) {
    const ring = scanMarks[i];
    setAttr(ring, 'cx', s.x); setAttr(ring, 'cy', s.y);
    ring.classList.toggle('hidden', hidden);
    ring.classList.toggle('spotted', spotted);
    tint(ring, mark);
    ring.style.display = '';
  }
  const gateMark = svg('g', { class: 'gate-mark' }, overlay);
  svg('polygon', { points: '0,-11 11,0 0,11 -11,0' }, gateMark);
  const gateLabel = svg('text', {}, gateMark);
  // The bay you are heading for on your side's capital (see bayLine): a bracket on its mouth, red when too fast.
  const bayMark = svg('rect', { class: 'bay-mark', x: -14, y: -14, width: 28, height: 28 }, overlay);
  const angryArrows = STANDOFF_SHIPS.map(() => svg('polygon', { class: 'arrow arrow-angry', points: '0,-11 8,8 0,4 -8,8' }, overlay)); // the standoff's ships, close to firing
  const gateArrow = svg('polygon', { class: 'arrow arrow-gate', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  const planetMark = svg('g', { class: 'planet-mark' }, overlay);
  svg('circle', { r: 12 }, planetMark);
  const planetLabel = svg('text', {}, planetMark);
  const planetArrow = svg('polygon', { class: 'arrow arrow-target', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  const planetAt = new THREE.Vector3();
  const targetMarks = Array.from({ length: TARGET_MARKERS }, () => {
    const mark = svg('g', { class: 'target-mark' }, overlay);
    svg('polygon', { points: '0,-8 8,0 0,8 -8,0' }, mark);
    return { mark, label: svg('text', {}, mark), arrow: svg('polygon', { class: 'arrow arrow-target', points: '0,-9 7,7 0,3 -7,7' }, overlay) };
  });
  // A fighter making for its bay: a chevron pointing up over it with DOCKING under it, in view only.
  const dockMarks = Array.from({ length: DOCK_MARKS }, () => {
    const mark = svg('g', { class: 'dock-mark' }, overlay);
    svg('polyline', { points: '-7,3 0,-4 7,3' }, mark);
    const label = svg('text', {}, mark);
    label.textContent = DOCKING;
    return { mark, label };
  });
  // A capital raid's marks (see raidMarks): amber corners round each part to break next with its name and distance, and
  // out of view an amber edge arrow with the same label; and red corners on a fighter just out of its bay.
  const raidEls = Array.from({ length: RAID_MARKS }, () => ({
    corners: svg('path', { class: 'raid-mark' }, overlay),
    label: svg('text', { class: 'raid-label' }, overlay),
    sub: svg('text', { class: 'raid-label' }, overlay), // a label's second line: what breaking NEXT gives
    arrow: svg('polygon', { class: 'arrow arrow-target', points: '0,-12 9,9 0,4 -9,9' }, overlay),
  }));
  const launchEls = Array.from({ length: LAUNCH_MARKS }, () => svg('path', { class: 'launch-mark' }, overlay));
  const clearTo = new THREE.Vector3();
  const raidMarked = [], laid = Array.from({ length: RAID_MARKS }, () => ({ x: 0, y: 0, seen: false, half: 0, hidden: false, text: '', sub: '', lx: 0, ly: 0, ax: 0, ay: 0, turn: 0 }));
  /** The four corners of a box `half` out from (`x`, `y`), each arm `arm` long. */
  const corners = (x, y, half, arm) => {
    const l = (x - half).toFixed(1), r = (x + half).toFixed(1), t = (y - half).toFixed(1), b = (y + half).toFixed(1), a = arm.toFixed(1);
    return `M${l} ${t}h${a}M${l} ${t}v${a}M${r} ${t}h-${a}M${r} ${t}v${a}M${l} ${b}h${a}M${l} ${b}v-${a}M${r} ${b}h-${a}M${r} ${b}v-${a}`;
  };

  /** The raid's marks (a fleet battle's one, `next`, then its finisher's) and the brackets on a raid's fighters just launched, this frame. */
  function drawRaid(sim, raid, next, view, camera, width, height) {
    const p = sim.player, marked = raid ? (!raid.crippled || raid.finisher ? raid.cap : null) : !next && sim.finisher?.flown && !sim.finisher.over ? sim.finisher.cap : null;
    if (marked && p.alive && !(marked.arrival > 0)) raidMarks(marked, p.flight.position, raidMarked);
    else {
      raidMarked.length = 0;
      if (next && p.alive) raidMarked.push(next);
    }
    const targets = raidMarked, cap = next ? next.mount.host : marked;
    const n = Math.min(targets.length, RAID_MARKS), engaged = !next && n > 0 && cap.engaged !== null && !cap.fallen.has(cap.engaged);
    const focal = (camera.projectionMatrix.elements[5] * height) / 2; // pixels a unit spans at a unit's distance
    const me = n > 0 ? view.poseOf(p).position : null;
    for (let i = 0; i < n; i++) {
      const part = targets[i], m = laid[i], at = view.poseOf(part).position, s = projectToScreen(at, camera, width, height);
      m.seen = onScreen(s, width, height);
      m.x = s.inFront ? s.x : width - s.x; // behind, mirrored back, for the way its arrow points
      m.y = s.inFront ? s.y : height - s.y;
      m.half = Math.max(16, Math.min(56, (1.4 * part.radius * focal) / Math.max(1, at.distanceTo(camera.position))));
      clearTo.copy(part.mount.normal).applyQuaternion(cap.flight.quaternion).multiplyScalar(part.radius).add(at); // just off the hull it sits on
      m.hidden = shipHit(cap, camera.position, clearTo, 0, 1) !== null;
      if (next) Object.assign(m, nextLabel(part, at.distanceTo(me), m.hidden));
      else [m.text, m.sub] = [markLabel(part, at.distanceTo(me), engaged, m.hidden), ''];
    }
    const { card } = panels;
    if (n > 0) layoutMarks(laid, n, width, height, panels.keep);
    raidEls.forEach(({ corners: box, label, sub, arrow }, i) => {
      const m = laid[i], on = i < n;
      box.style.display = on && m.seen ? '' : 'none';
      label.style.display = on ? '' : 'none';
      sub.style.display = on && m.sub ? '' : 'none';
      arrow.style.display = on && !m.seen ? '' : 'none';
      if (!on) return;
      if (m.seen) {
        setAttr(box, 'd', corners(m.x, m.y, m.half, m.half * 0.45));
        box.classList.toggle('behind', m.hidden); // dashed: the hull is between
        box.classList.toggle('under', card !== null && meets(m.x - m.half, m.y - m.half, 2 * m.half, 2 * m.half, card)); // faint under a card
      }
      else setAttr(arrow, 'transform', `translate(${m.ax},${m.ay}) rotate(${m.turn})`);
      setText(label, m.text);
      setAttr(label, 'x', m.lx);
      setAttr(label, 'y', m.ly);
      if (!m.sub) return;
      setText(sub, m.sub);
      setAttr(sub, 'x', m.lx);
      setAttr(sub, 'y', m.ly + SUB_LINE);
    });
    let k = 0;
    if (raid && p.alive) {
      for (const e of sim.enemies) {
        if (k === LAUNCH_MARKS) break;
        if (!e.alive || !(sim.time - e.scrambled < TRAIL_TIME)) continue;
        const at = view.poseOf(e).position, s = projectToScreen(at, camera, width, height);
        if (!onScreen(s, width, height)) continue;
        const half = Math.max(8, Math.min(30, (1.6 * e.radius * focal) / Math.max(1, at.distanceTo(camera.position))));
        setAttr(launchEls[k], 'd', corners(s.x, s.y, half, half * 0.5));
        launchEls[k].style.display = '';
        k++;
      }
    }
    for (; k < LAUNCH_MARKS; k++) launchEls[k].style.display = 'none';
  }
  // A fleet battle's ship on its job (see jobMarks): a small downward triangle with the job's word under it, azure for
  // your side's, red for the rival's; out of view, one that breaks your capital has an arrow at the edge.
  const jobEls = Array.from({ length: JOB_MARKS }, () => {
    const mark = svg('g', { class: 'job-mark' }, overlay);
    svg('polygon', { points: '-6,-4 6,-4 0,5' }, mark);
    return { mark, label: svg('text', {}, mark), arrow: svg('polygon', { class: 'arrow arrow-job', points: '0,-9 7,6 -7,6' }, overlay) };
  });
  // A wreck the Bloom is claiming: a ring over its growth with WAKING and its seconds left under it, in view only (its
  // edge arrow warns out of view, see dangerous).
  const wakeMarks = Array.from({ length: WAKE_CAP }, () => {
    const mark = svg('g', { class: 'wake-mark' }, overlay);
    svg('circle', { r: 10 }, mark);
    return { mark, label: svg('text', {}, mark) };
  });
  // A bounty's ace: a doubled red diamond with its rank and name in view (the name in its side's mark), a red edge
  // arrow out of it.
  const aceMark = svg('g', { class: 'ace-mark' }, overlay);
  svg('polygon', { points: '0,-13 13,0 0,13 -13,0' }, aceMark);
  svg('polygon', { points: '0,-8 8,0 0,8 -8,0' }, aceMark);
  const aceLabel = svg('text', {}, aceMark);
  const aceArrow = svg('polygon', { class: 'arrow arrow-ace', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  // Each named pilot flying: an open red diamond with their callsign in view (in their side's mark), what they are to
  // you under it, a red edge arrow out of it, at any range.
  const pilotEls = Array.from({ length: PILOT_MARKS }, () => {
    const mark = svg('g', { class: 'pilot-mark' }, overlay);
    svg('polygon', { points: '0,-12 12,0 0,12 -12,0' }, mark);
    return { mark, label: svg('text', {}, mark), under: svg('text', {}, mark), arrow: svg('polygon', { class: 'arrow arrow-ace', points: '0,-11 8,8 0,4 -8,8' }, overlay) };
  });
  // Whoever is on a squadmate who has called for help: as a named pilot's, `ON KITE` under it.
  const helpMark = svg('g', { class: 'pilot-mark' }, overlay);
  svg('polygon', { points: '0,-12 12,0 0,12 -12,0' }, helpMark);
  const helpLabel = svg('text', {}, helpMark);
  const helpArrow = svg('polygon', { class: 'arrow arrow-ace', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  // An enemy seeker or swarm locking you: a red chevron over it in view, a red edge arrow out of it.
  const lockChevron = svg('polygon', { class: 'lock-chevron', points: '-10,-6 0,4 10,-6 10,0 0,10 -10,0' }, overlay);
  const lockArrow = svg('polygon', { class: 'arrow arrow-lock', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  const seenBy = { camera: null, width: 0, height: 0 }; // this frame's, for offScreen
  const offScreen = (at) => !onScreen(projectToScreen(at, seenBy.camera, seenBy.width, seenBy.height), seenBy.width, seenBy.height);
  const soundArrow = svg('polygon', { class: 'arrow arrow-sound', points: '0,-11 8,8 0,4 -8,8' }, overlay); // to an Organ's sound for you, off your screen
  const lightArrow = svg('polygon', { class: 'arrow arrow-violet', points: '0,-11 8,8 0,4 -8,8' }, overlay); // to your violet self (sim/starwakeagain.js) as it hunts you, off your screen
  // Each missile homing on you: a red diamond round it in view, a red edge arrow out of it; urgent in its last second.
  const missileMarks = Array.from({ length: MISSILE_MARKS }, () => ({
    mark: svg('polygon', { class: 'missile-mark', points: '0,-12 12,0 0,12 -12,0' }, overlay),
    arrow: svg('polygon', { class: 'arrow arrow-missile', points: '0,-11 8,8 0,4 -8,8' }, overlay),
  }));
  // Each wingman: an open azure chevron over it with its callsign in view (an elite's doubled), an azure edge arrow
  // out of it. Its kit is the roster's, never over the ship.
  const wingMarks = Array.from({ length: MAX_WING + BROOD_SIZE }, () => { // a brood flies beside a beacon's wing
    const mark = svg('g', { class: 'wing-mark' }, overlay);
    svg('polyline', { points: '-8,-4 0,4 8,-4' }, mark);
    const second = svg('polyline', { points: '-8,-9 0,-1 8,-9' }, mark);
    return {
      mark, second, label: svg('text', {}, mark),
      arrow: svg('polygon', { class: 'arrow arrow-ally', points: '0,-9 7,7 0,3 -7,7' }, overlay),
    };
  });
  // Each downed mate's pod (see sim/rescue.js): a ring with a cross in it in view, their callsign and how far under it.
  const podMarks = Array.from({ length: MAX_WING + 1 }, () => { // your four places' mates, and one hired after them
    const mark = svg('g', { class: 'pod-mark' }, overlay);
    svg('path', { d: 'M-9 0A9 9 0 1 0 9 0A9 9 0 1 0 -9 0M-4 0H4M0 -4V4' }, mark);
    return { mark, label: svg('text', {}, mark) };
  });
  // The satellite that holds a recording (see sim/voyage.js), in view within your guns' reach: a box in its light's amber.
  const recordingMark = svg('g', { class: 'recording-mark' }, overlay);
  const recordingBox = svg('path', {}, recordingMark), recordingLabel = svg('text', {}, recordingMark);
  recordingLabel.textContent = 'RECORDING';
  // The names over ships (and the words under the ships at work) drawn this frame, for declutter: each its text element,
  // screen box, distance from you, and the enemy ship it is over.
  const names = [], around = [];
  /** What a line under `ship`'s mark stands off: the panels, and what is already said there. */
  const boxesFor = (ship) => {
    around.length = 0;
    for (const { ship: of, box } of names) if (ship && of === ship) around.push({ x: box.x - box.w / 2, y: box.y - LABEL_RISE, w: box.w, h: OWN_LINE });
    if (around.length === 0) return panels.boxes;
    for (const b of panels.boxes) around.push(b);
    return around;
  };
  /**
   * Stand the line `label`, saying `words`, `base` under its mark at (`x`, `y`), or over or under a panel that is there
   * (see panels.js), clear of what is already said of its `ship`. Returns its baseline in the window, or null where its
   * mark is behind the panel: it is to be hidden.
   */
  const standLine = (label, words, x, y, base, ship = null) => {
    const at = clearLine(boxesFor(ship), x, y + base, wideOf(words), panels.height);
    if (at !== null) setAttr(label, 'y', at === y + base ? base : at - y); // where it always stands but for a panel: written once
    return at;
  };
  /** The same, for a line shown wherever it can stand. */
  const settle = (label, words, x, y, base) => {
    const at = standLine(label, words, x, y, base);
    label.style.display = at === null ? 'none' : '';
    return at;
  };
  /** The same, for a name put up for declutter; whether there was a place for it. */
  const named = (label, words, x, y, base, distance, ship = null) => {
    const at = standLine(label, words, x, y, base, ship);
    if (at === null) label.style.display = 'none';
    else names.push({ label, box: labelBox(words, x, at), distance, ship });
    return at !== null;
  };
  /** The name of the enemy `ship` under its marker, `distance` from you: dimmed far (labelAlpha), and put up for declutter. */
  const foeName = (label, words, x, y, base, distance, ship) => {
    label.style.opacity = labelAlpha(distance).toFixed(2);
    return named(label, words, x, y, base, distance, ship);
  };
  // The objective ships (see objectiveShips), each one mark with its name and distance: in view a mark on the ship, out
  // of it an edge arrow at any range with the same label beside it. A courier's is a red ring with four ticks and a
  // larger arrow; a freighter's or a station's an open azure box with its hull bar and an azure arrow.
  const objectiveMark = (courier) => {
    const mark = svg('g', { class: courier ? 'courier-mark' : 'freighter-mark' }, overlay);
    const m = {
      mark, name: '', distance: -1,
      label: svg('text', {}, mark),
      arrow: svg('polygon', { class: courier ? 'arrow arrow-courier' : 'arrow arrow-ally', points: courier ? COURIER_ARROW : '0,-11 8,8 0,4 -8,8' }, overlay),
      arrowLabel: svg('text', { class: courier ? 'objective-label courier' : 'objective-label' }, overlay),
    };
    if (courier) {
      svg('circle', { r: COURIER_RING }, mark);
      svg('path', { d: COURIER_TICKS }, mark);
    } else {
      m.corners = svg('path', {}, mark);
      m.track = svg('rect', { class: 'freighter-track', height: 3 }, mark);
      m.hull = svg('rect', { class: 'freighter-hull', height: 3 }, mark);
    }
    return m;
  };
  const courierMark = objectiveMark(true);
  const allyMarks = Array.from({ length: CONVOY_SIZE + 1 }, () => objectiveMark(false)); // a convoy's freighters, or a station
  const objectives = [];
  const placedX = new Float64Array(CONVOY_SIZE + 2), placedY = new Float64Array(CONVOY_SIZE + 2), placedW = new Float64Array(CONVOY_SIZE + 2); // the in-view labels so far

  const flash = {
    left: el('div', 'flash flash-left', root), right: el('div', 'flash flash-right', root),
    top: el('div', 'flash flash-top', root), bottom: el('div', 'flash flash-bottom', root),
  };
  const flashLevel = { left: 0, right: 0, top: 0, bottom: 0 };
  const jumpLight = el('div', 'jump-light', root);
  const entry = el('div', 'entry-wash', root);
  let cloud = '#ffffff';

  const leftColumn = el('div', 'left-column', root);
  const radar = createRadar(leftColumn); // at its foot, the roster and the log over it
  const blips = createBlips();
  const links = createLinks(), place = createPlace(), front = createFront();
  let blinkIds = [], blinkUntil = -Infinity; // the ships whose objective markers blink, until this sim time (see blinkTarget)

  const topEl = el('div', 'top', root); // the goal at its left, the bars in its middle, the score and the enemy's cards at its right
  // Top centre while a boss lives: its name, its tags (see bossTags), the hull bar with a shield line and the phase marks, and
  // while it is split into its ships, and may lock again, a thin strip under it that empties as its fuse runs down.
  const bossEl = el('div', 'boss', topEl);
  const bossHead = el('div', 'boss-head', bossEl);
  const bossName = el('span', 'boss-name', bossHead);
  const bossTagRow = el('span', 'boss-tags', bossHead);
  const bossNote = el('span', 'boss-note', bossTagRow); // what a new phase changes, for a while
  const bossTag = el('span', 'boss-tag', bossTagRow);
  const bossTrack = el('div', 'boss-track', bossEl);
  const bossShield = el('div', 'boss-shield', bossTrack);
  const bossHull = el('div', 'boss-hull', bossTrack), bossMends = el('div', 'boss-mends', bossTrack);
  const bossFuse = el('div', 'boss-fuse', bossEl);
  const bossFuseFill = el('div', 'boss-fuse-fill', bossFuse);
  let bossMarks = null; // of the bar shown, and which they are of: a Gate's are not the Starwake's that comes out of it
  bossEl.hidden = true;
  // Top centre through a fleet battle (see battleBars): your capital's hull bar on the left, the rival's on the right,
  // each with its name and state over it.
  const battleEl = el('div', 'battle', topEl);
  const battleSide = (kind) => {
    const box = el('div', `battle-side ${kind}`, battleEl);
    const head = el('div', 'battle-head', box);
    const name = el('span', 'battle-name', head), state = el('span', 'battle-state', head);
    const track = el('div', 'battle-track', box);
    const fill = el('div', 'battle-hull', track);
    const mark = el('div', 'duel-break', track); // where a duel's side breaks
    return { box, name, state, fill, mark, who: el('div', 'duel-who', box), broadside: el('div', 'battle-broadside', box), repair: el('div', 'battle-repair', box), count: broadsideCounter(), standing: 0 };
  };
  const battleOurs = battleSide('ours'), battleTheirs = battleSide('theirs');
  let next = null; // the part a fleet battle marks NEXT (see battlenext.js)
  /** A new sector: the last battle's marks and counts are forgotten. */
  function forgetBattle() {
    next = null;
    for (const side of [battleOurs, battleTheirs]) {
      side.count.reset();
      side.standing = 0;
      side.broadside.classList.remove('changed'); // hidden and shown again, a class left on would play again
      side.box.classList.remove('hit');
    }
  }
  battleEl.hidden = true;

  const status = el('div', 'status', topEl);
  const sector = el('div', 'status-sector', status);
  const phase = el('div', 'status-phase', status);
  const stepsEl = el('div', 'status-steps', status); // a capital raid's section's steps, under its goal (see raidSteps)
  const stepEls = [0, 1, 2].map(() => el('span', 'status-step', stepsEl));
  stepsEl.hidden = true;
  const postsEl = el('div', 'status-posts', status), postEls = Array.from({ length: PLACES }, () => ({ ui: el('i', '', postsEl), held: undefined })); // a battle on the ground's five places, from your end, in their holders' colours, with a gap where the line runs
  postsEl.hidden = true;
  const twist = el('div', 'status-twist', status);
  const callsEl = el('div', 'status-calls', status);
  const bayEl = el('div', 'status-bay', status);
  // Top right: the combo over the bar that drains with its window, and the score; low flight beside them while it counts.
  const board = el('div', 'board', topEl);
  const scoreLine = el('div', 'score-line', board);
  const lowEl = el('div', 'low-flight', scoreLine, 'LOW FLIGHT');
  const points = el('div', 'points', scoreLine);
  const comboRow = el('div', 'combo', points);
  const comboEl = el('span', 'combo-text', comboRow);
  const comboFill = el('span', 'combo-fill', comboRow);
  const score = el('div', 'score', points, '0');
  lowEl.hidden = comboRow.hidden = true;
  const fpsEl = el('div', 'fps', board, '-- FPS');
  fpsEl.hidden = true;
  const probeEl = el('div', 'probe', board);
  probeEl.hidden = true;
  const debugEl = el('div', 'debug-note', board); // the debug keys' own line
  // The centre's card (see messages.js), your death or a great shot winding up: a small line over, the head, a line under.
  const card = el('div', 'flight-card', topEl);
  const cardOver = el('div', 'flight-card-over', card);
  const cardHead = el('div', 'flight-card-head', card);
  const cardUnder = el('div', 'flight-card-under', card);
  card.hidden = true;
  const live = el('div', 'sr-only', root); // the one line read out in flight
  live.setAttribute('aria-live', 'polite');
  const deck = createDeck(root), noticeEl = deck.notice;
  const hintEl = el('div', 'steer-hint', root);
  // Under the sight, a row of small panels: LOCK (outlined), what is in flight at you (filled red: a missile or a mine,
  // a broadside); under it what holds you, the launch and the timed notes, a line each.
  const warnings = el('div', 'warnings', root), warnRow = el('div', 'warn-row', warnings);
  const lockWarnEl = el('div', 'warn lock-warn', warnRow);
  const missileWarnEl = el('div', 'warn flying missile-warn', warnRow);
  const broadsideWarnEl = el('div', 'warn flying broadside-warn', warnRow);
  const tractorWarnEl = el('div', 'warn hold-warn', warnings);
  const latchWarnEl = el('div', 'warn hold-warn', warnings);
  const cloakTint = el('div', 'cloak-tint', root);
  const scanRing = el('div', 'scan-ring', root); // a scanner pulse's sweep, replayed on each use
  const ionStatic = el('div', 'ion-static', root);
  const notice = noticeClock(NOTICE_SECONDS);
  const messages = createBoard();
  const kitShown = new Map();
  const taken = createTaken();
  let lessStrange = false;
  let drawn = -1, spoken = 0, debugLeft = 0, shownWidth = 0, shownHeight = 0, shownGoalEnds = -1, shownRoster = null;

  // The log, standing on the left column over the roster without widening it: turning points over news over the pilots' voices.
  const log = el('div', 'log', leftColumn);
  const turnBox = el('div', 'log-turns', log), newsBox = el('div', 'log-news', log), voiceBox = el('div', 'log-voices', log);
  const turnShown = new Map(), newsShown = new Map(), voiceShown = new Map(), voiceLines = [];
  const drawLog = () => {
    showLines(turnBox, messages.turns, turnShown, (t) => {
      const node = textNode('turn', { text: '' });
      node.dataset.tone = t.tone;
      el('div', 'turn-head', node, t.head);
      if (t.under) el('div', 'turn-under', node, t.under);
      return node;
    }, () => {});
    showLines(newsBox, messages.news, newsShown, (l) => textNode('news', l), (node, l) => {
      if (node.textContent !== l.text) node.textContent = l.text;
      node.dataset.tone = l.tone;
    });
    voiceLines.length = 0;
    for (const block of messages.voices) for (const l of block.lines) voiceLines.push(l);
    showLines(voiceBox, voiceLines, voiceShown, voiceNode);
  };

  // Left edge, while a wing is out: a card per wingman (see rosterCard). It tops the left column (its CSS
  // order), above the radar, so the two never overlap.
  const roster = el('div', 'roster', leftColumn);
  roster.hidden = true;
  // Right edge, under the score, while the enemy has kitted or named ships out: the same card each (see
  // foeRows), in the enemy's side mark.
  const foes = el('div', 'roster foes', board);
  foes.hidden = true;
  /** A roster `box` kept to `rows`: rebuilt only when its ships change (`state.shown`), its bars and seconds drawn each frame. */
  function drawRoster(box, state, rows, dress) {
    const layout = rosterLayout(rows);
    if (layout !== state.shown) {
      state.shown = layout;
      box.replaceChildren();
      setHidden(box, rows.length === 0);
      state.ui = rows.map((r) => {
        const ui = rosterCard(box, r);
        dress?.(ui.line, r);
        return ui;
      });
    }
    rows.forEach((r, i) => {
      const ui = state.ui[i];
      ui.hull.style.transform = `scaleX(${r.hull.toFixed(3)})`;
      ui.shield.style.transform = `scaleX(${r.shield.toFixed(3)})`;
      setText(ui.left, r.left ?? '');
      ui.line.classList.toggle('going', r.left === GOING_IN || r.left === GUARDING);
      ui.line.classList.toggle('calling', r.left === CALLING);
      ui.line.classList.toggle('taken', Boolean(r.taken || r.lost)); // a rider holds it, or the Bloom has it for good
      ui.line.classList.toggle('targeted', Boolean(r.targeted));
      if (ui.pips) setText(ui.pips, '●'.repeat(r.chips.find((c) => c.id === 'flares')?.pips ?? 0)); // a flares module's throws count down
    });
  }
  const rosterState = { shown: '', ui: [] }, foeState = { shown: '', ui: [] };
  const markCard = (card, r) => card.style.setProperty('--mark', r.mark?.css ?? 'var(--danger)');
  function updateRoster(sim) {
    drawRoster(roster, rosterState, sim.player.alive ? rosterRows(sim) : []);
    drawRoster(foes, foeState, foeRows(sim, foeCap(window.innerHeight)), markCard);
  }

  /** The selected secondary's cues: the seeker's lock diamond, the swarm's paints, the lance's charge ring and overcharge band. */
  function updateCues(p, view, camera, width, height, cx, cy) {
    const s = p.alive ? p.secondaries[p.selected] : null;
    const lockOn = s?.lockTarget?.alive && (s.phase === 'locking' || s.phase === 'locked');
    lockMark.style.display = lockOn ? '' : 'none';
    if (lockOn) {
      const at = view.poseOf(s.lockTarget).position;
      const sp = projectToScreen(at, camera, width, height);
      const t = s.lockT / s.stats.lockTime;
      const size = (bracketSize(at.distanceTo(camera.position)) / 2) * (LOCK_OPEN + (0.9 - LOCK_OPEN) * t);
      setAttr(lockMark, 'transform', `translate(${sp.x},${sp.y}) scale(${size})`);
      lockMark.classList.toggle('locked', s.phase === 'locked');
      lockMark.style.display = sp.inFront ? '' : 'none';
    }
    const painted = s?.phase === 'painting' ? s.painted : [];
    paintMarks.forEach((mark, i) => {
      const e = painted[i];
      if (!e?.alive) {
        mark.style.display = 'none';
        return;
      }
      const sp = projectToScreen(view.poseOf(e).position, camera, width, height);
      setAttr(mark, 'transform', `translate(${sp.x},${sp.y - 22}) scale(5)`);
      mark.style.display = sp.inFront ? '' : 'none';
    });
    const charge = chargeState(s);
    chargeRing.style.display = charge ? '' : 'none';
    overRing.style.display = charge?.charged && s.stats.overchargeTime > 0 ? '' : 'none';
    if (charge) {
      sweep(chargeRing, CHARGE_RING, charge.charge, cx, cy);
      chargeRing.classList.toggle('charged', charge.charged);
      sweep(overRing, OVER_RING, charge.over, cx, cy);
      overRing.classList.toggle('full', charge.full);
    }
  }

  /** Ring `el` of radius `r` about (`cx`, `cy`), drawn clockwise from the top to `share` of the way round. */
  function sweep(el, r, share, cx, cy) {
    const len = 2 * Math.PI * r;
    setAttr(el, 'cx', cx); setAttr(el, 'cy', cy);
    setAttr(el, 'transform', `rotate(-90 ${cx} ${cy})`);
    setAttr(el, 'stroke-dasharray', `${(len * share).toFixed(1)} ${len.toFixed(1)}`);
  }

  /** What the board holds, on screen. Only when something joined, changed or left. */
  function drawMessages() {
    const c = messages.centre;
    card.hidden = !c;
    if (c) {
      cardOver.textContent = c.over ?? '';
      cardHead.textContent = c.head;
      cardUnder.textContent = c.under ?? '';
    }
    drawLog();
    showLines(deck.kitNotes, messages.kit, kitShown, (l) => textNode('kit-note', l), (node, l) => { if (node.textContent !== l.text) node.textContent = l.text; });
    bossNote.textContent = messages.boss?.text ?? '';
  }

  /** The log's lines leave until it stands clear of the goal and, where the card reaches over it, of the card. */
  function fit() {
    if (!log.getBoundingClientRect) return;
    let limit = status.getBoundingClientRect().bottom;
    const over = card.hidden ? null : card.getBoundingClientRect();
    if (over && over.left < log.getBoundingClientRect().right) limit = Math.max(limit, over.bottom);
    fitLog(messages, () => log.getBoundingClientRect().top, limit + 6, drawLog);
  }

  // Everything an arrow or a label must not lie on, measured as it changes size (see panels.js).
  const panels = createPanels(root, [
    status, battleEl, bossEl, points, lowEl, fpsEl, probeEl, debugEl, foes, card, log, roster, ...radar.parts, deck.el, deck.pips, noticeEl, deck.kitNotes, warnings,
  ], { status, card, warnings });

  const w = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const aimPoint = new THREE.Vector3();
  const inv = new THREE.Quaternion();

  return {
    /** Say a message in its homes (see messages.js messageFor), the one way in. */
    show(message) {
      messages.show(message);
      if (message?.flash) deck.shieldWarning();
    },
    /** The comms give up lines until they stand clear (see fit): update does it whenever something has moved. */
    fit,
    /** A close scatter kill gave the boost back: its bar flashes. */
    boostRefill() {
      deck.boostRefill();
    },
    /** A debug key's word, under the FPS. */
    debug(text) {
      debugEl.textContent = text;
      debugLeft = DEBUG_TIME;
    },
    /** A new sector: nothing said in the last one carries over. */
    clear() {
      messages.clear();
      forgetBattle();
    },
    /** Blink the objective markers (or edge arrows) of the ships `ids` (one id, or a list) from sim time `now` for `seconds`. */
    blinkTarget(ids, seconds, now) {
      blinkIds = Array.isArray(ids) ? ids : [ids];
      blinkUntil = now + seconds;
    },
    /** The frame probe's line under the FPS, or null to hide both. */
    setProbe(text) {
      setHidden(fpsEl, text === null);
      setHidden(probeEl, text === null);
      if (text !== null) setText(probeEl, text);
    },
    /** The atmosphere wash over the screen: heat at the edges, cloud in the middle, `level` 0 (none) to 1 (covered); over your base the cloud has the hour's `tint`. */
    setEntry(level, tint = '#ffffff') {
      entry.style.opacity = level.toFixed(3);
      if (tint !== cloud) entry.style.setProperty('--cloud', cloud = tint);
    },
    /** A consumable was used: the consumables flash, and a scanner pulse sweeps its ring out from the ship. */
    consumableUsed(id) {
      deck.used();
      if (id === 'scanner') restart(scanRing, 'sweep');
    },
    /** "Strange sights" (settings): with `less`, Communion takes nothing of this display. */
    setStrange(less) { lessStrange = less; },
    /** The light the jump between sectors goes through, over the whole screen, `level` 0 (none) to 1 (covered); `calm`: a dark veil in its place. */
    setJumpLight(level, calm) {
      jumpLight.style.opacity = level.toFixed(3);
      jumpLight.classList.toggle('calm', calm);
    },
    hitFlash(fromDir, camera) {
      w.copy(fromDir).applyQuaternion(inv.copy(camera.quaternion).invert());
      const behind = w.z > 0.3 ? 0.35 : 0;
      flashLevel.right = Math.min(1, flashLevel.right + Math.max(0, w.x) + behind);
      flashLevel.left = Math.min(1, flashLevel.left + Math.max(0, -w.x) + behind);
      flashLevel.top = Math.min(1, flashLevel.top + Math.max(0, w.y) + behind);
      flashLevel.bottom = Math.min(1, flashLevel.bottom + Math.max(0, -w.y) + behind);
    },
    /**
     * Markers are placed on ships as drawn (`view.poseOf`), so they stay glued to the interpolated meshes.
     * `input` gives the lock state and cursor for the unlocked steer marker and the lock notice. `lock` and
     * `incoming` are this frame's enemyLock (null once the player is gone) and incomingMissiles, which main.js
     * reads for its warning tones too.
     */
    update(sim, view, camera, fps, dt, input, { lock, incoming }) {
      const width = window.innerWidth, height = window.innerHeight;
      setAttr(overlay, 'viewBox', `0 0 ${width} ${height}`);
      const p = sim.player;
      takenNow(sim.starwake?.road.communion ?? null, lessStrange, taken);
      deck.update(sim, taken);
      edgeAt.boxes = panels.boxes;
      names.length = 0;
      setText(sector, runLabel(sim));
      const battle = sim.battleStatus?.() ?? null; // once a frame: it looks over the fleets
      const raid = sim.phase === 'raid' ? sim.raidStatus() : null; // once a frame: it counts the fighters
      // A fleet battle's NEXT, until it is over; held through your death.
      const foe = battle && !battle.over ? sim.capitals.find((c) => c.battle && c.side !== sim.ship.side) : null;
      if (!foe) next = null;
      else if (p.alive) next = nextPart(foe, p.flight.position, next);
      const nextUp = next?.alive ? next : null;
      const job = nextUp && nextJob(nextUp);
      setText(phase, taken.name ? TAKEN_PLACE : phaseLabel(sim, battle, raid, nextUp, job));
      const steps = sim.landing ? groundSteps(sim) : raidSteps(raid ?? job, sim.finisher);
      setHidden(stepsEl, steps.length === 0);
      stepEls.forEach((ui, i) => {
        setHidden(ui, !steps[i]);
        if (!steps[i]) return;
        setText(ui, steps[i].text);
        setAttr(ui, 'data-state', steps[i].state);
      });
      const posts = p.alive ? sim.groundFight?.places ?? null : null;
      setHidden(postsEl, posts === null);
      if (posts) for (let i = 0; i < posts.length; i++) {
        const { ui, held } = postEls[i], { side } = posts[i];
        if (side !== held) {
          postEls[i].held = side;
          setAttr(ui, 'data-held', side ?? 'none');
          ui.style.color = side ? `#${SIDE_MARKS[side].color.toString(16).padStart(6, '0')}` : '';
        }
        ui.classList.toggle('gap', lineBefore(posts, i));
      }
      setText(twist, twistTag(sim));
      setText(callsEl, callsText(sim));
      const bay = bayLine(sim);
      setText(bayEl, bay.text);
      bayEl.classList.toggle('fast', bay.fast);
      setText(score, scoreText(sim.score));
      setText(comboEl, comboText(sim));
      setHidden(comboRow, !(sim.combo > 1 && sim.comboTimer > 0));
      comboFill.style.transform = `scaleX(${(sim.comboTimer / COMBO_WINDOW).toFixed(3)})`;
      setHidden(lowEl, sim.low?.on !== true);
      setText(lockWarnEl, lockWarning(sim));
      const alarms = alarming(incoming);
      setText(missileWarnEl, missileWarning(alarms));
      missileWarnEl.classList.toggle('urgent', alarms[0]?.urgent === true);
      setText(tractorWarnEl, tractorWarning(sim));
      setText(broadsideWarnEl, broadsideWarning(sim));
      setText(latchWarnEl, p.alive ? latchWarning(sim) : '');
      setText(fpsEl, `${Math.round(fps)} FPS`);
      const bar = bossBar(sim, taken);
      setHidden(bossEl, bar === null);
      if (bar) {
        const marks = bar.marks.join();
        if (bossMarks?.of !== marks) {
          bossMarks?.els.forEach((k) => k.remove());
          bossMarks = { of: marks, els: bar.marks.map((m) => { const k = el('i', 'boss-mark', bossTrack); k.style.left = `${m * 100}%`; return k; }) };
        }
        setText(bossName, bar.name);
        const tags = bossTags(bar);
        setText(bossTag, tags);
        setHidden(bossTag, tags === '');
        bossEl.classList.toggle('sealed', bar.sealed > 0);
        bossEl.classList.toggle('ours', bar.ours === true);
        bossName.classList.toggle('veiled', bar.veiled);
        bossHull.style.transform = `scaleX(${bar.hull.toFixed(4)})`;
        setHidden(bossMends, !(bar.mends > 0));
        if (bar.mends > 0) bossMends.style.transform = `translateX(${(100 * bar.hull).toFixed(2)}%) scaleX(${(bar.mends * Math.min(WOUND.back, 1 - bar.hull)).toFixed(4)})`; // what it will have back, filling as its wound shuts
        bossShield.style.transform = `scaleX(${bar.shield.toFixed(4)})`;
        setHidden(bossFuse, bar.fuse === null);
        if (bar.fuse !== null) bossFuseFill.style.transform = `scaleX(${bar.fuse.toFixed(4)})`;
      }
      const duel = duelBars(sim), bars = duel ?? battleBars(sim, battle);
      setHidden(battleEl, bars === null);
      battleEl.classList.toggle('duel', duel !== null);
      if (bars) {
        for (const [side, b] of [[battleOurs, bars.ours], [battleTheirs, bars.theirs]]) {
          setText(side.name, b.name);
          setText(side.state, b.state);
          side.fill.style.transform = `scaleX(${b.hull.toFixed(4)})`;
          if (duel) {
            const at = side === battleOurs ? b.mark : 1 - b.mark; // theirs fills from the right
            if (side.at !== at) side.mark.style.left = `${(100 * (side.at = at)).toFixed(1)}%`;
            setHidden(side.mark, b.mark === 0); // a side of four or fewer fights till nobody is left: no point to mark
            setText(side.broadside, '');
            setText(side.repair, '');
            const key = b.pilots.map((q) => `${q.name} ${q.state}`).join();
            if (side.shown === key) continue; // rebuilt only as someone leaves
            side.shown = key;
            side.who.replaceChildren();
            for (const q of b.pilots) el('span', `duel-pilot ${q.state}`, side.who, q.name);
            continue;
          }
          const lost = side.count.step(b.broadside, dt); // a part's fall, felt in the broadsides
          if (b.repair) { // one line under a bar: the repair's while one runs
            setText(side.broadside, '');
            if (side.broadside.classList.contains('changed')) side.broadside.classList.remove('changed'); // or it would blink again when the repair ends
          } else {
            if (lost) restart(side.broadside, 'changed');
            setText(side.broadside, side.count.text);
          }
          setText(side.repair, b.repair);
          if (b.standing < side.standing) restart(side.box, 'hit'); // a part of its own gone
          side.standing = b.standing;
        }
      }

      const cx = width / 2, cy = height / 2;
      setAttr(aimCircle, 'cx', cx); setAttr(aimCircle, 'cy', cy);
      overlay.classList.toggle('dead', !p.alive);

      // Unlocked (and no lock on its way): the cursor steers, so it is drawn as a dot in place of the hidden pointer.
      // Until it has been to the centre the dead zone's ring calls it in, with a hint; the lock notice says why for
      // a few seconds and fades.
      const marks = steerMarks(input);
      document.body.toggleAttribute('data-unlocked', marks.dot);
      const said = lockNotice(input);
      setText(noticeEl, said);
      const noticing = notice.step(said, dt);
      noticeEl.classList.toggle('show', noticing);
      const hint = steerHint(input);
      setText(hintEl, hint);
      hintEl.classList.toggle('show', hint !== '');
      hintEl.style.top = `${steerHintTop(width, height, panels.warnings ? panels.warnings.y + panels.warnings.h : 0)}px`;
      const dz = STEER_DEAD_ZONE * Math.min(width, height) / 2;
      setAttr(deadZone, 'cx', cx); setAttr(deadZone, 'cy', cy); setAttr(deadZone, 'r', dz);
      deadZone.style.display = marks.ring ? '' : 'none';
      const c = marks.dot ? input.cursor : null;
      steer.style.display = c ? '' : 'none';
      if (c) { setAttr(steer, 'cx', c.x); setAttr(steer, 'cy', c.y); }

      // One arrow per enemy that flies on its own (a boss's parts ride on it; ground targets have their own markers)
      // and has shown itself (a dormant mimic has not), as many as the pool holds: the field's room and the sector's
      // hostile satellite, which counts outside them, and the fins beyond the room their shoals take (a jelly's brood
      // can take the field past that). While a scan runs, every enemy it marks (see scanMark) gets an arrow at any
      // range, ground guns and hidden ones too, and a ring while it is in view.
      const me = view.poseOf(p);
      radar.place(radarPlace(sim, me, place));
      radar.front(radarFront(sim, me, front));
      radar.snow(Boolean(sim.snow));
      radar.update(blips, radarBlips(sim, me, incoming, blips, taken), sidesPresent(sim), p.side, links, radarLinks(sim, me, links), taken.named);
      const scanning = sim.scan > 0 && p.alive, warned = sim.aid?.warned?.ship ?? null;
      const { enemies } = sim, arrowed = enemies.length + (swarming(sim) ? 1 : 0); // a Swarm's middle too, no ship of its own
      let shown = 0, scanned = 0;
      for (let i = 0; i < arrowed; i++) {
        const e = enemies[i] ?? sim.boss;
        const scan = scanning ? scanMark(e) : null;
        if (e === sim.courier || e.claim?.hauled || (!scan && (riding(e) || e.grounded || (e.hidden && !e.nears) || (e.objective && !groundSettled(sim)))) || shown >= arrows.length) continue; // the courier and a dropship have their own marks; what the Crescent hauls is found by its arrow
        const arrow = arrows[shown++], as = e.falseOf ?? e; // a false ghost's is the Ghost's
        const light = scan ? null : comesOutAt(e), at = light ?? view.poseOf(e).position; // one about to jump: where its light is
        const s = projectToScreen(at, camera, width, height);
        const seen = onScreen(s, width, height);
        if (!seen && (scan || at.distanceTo(me.position) < arrowRange(as)) && p.alive) {
          edgeArrow(arrow, s, cx, cy);
          arrow.style.display = '';
          tint(arrow, markOf(e, sim));
          arrow.classList.toggle('arrow-danger', dangerous(as));
          arrow.classList.toggle('arrow-warned', e === warned);
          arrow.classList.toggle('arrow-boss', as === sim.boss);
          arrow.classList.toggle('arrow-tail', onYourTail(as) || light !== null || justJumped(as, sim.time) || windingUp(as));
          arrow.classList.toggle('arrow-hidden', scan === 'hidden');
        } else {
          arrow.style.display = 'none';
        }
        if (scan && seen) ringed(scanned++, s, scan === 'hidden', markOf(e, sim));
      }
      // the cruiser that leads the wave, no enemy of the list: an arrow to it at any range, as a boss's
      const cruiser = p.alive && sim.waveCruiser?.alive && !arriving(sim.waveCruiser) && shown < arrows.length ? sim.waveCruiser : null;
      if (cruiser) {
        const arrow = arrows[shown++], s = projectToScreen(cruiser.flight.position, camera, width, height), out = !onScreen(s, width, height);
        arrow.style.display = out ? '' : 'none';
        if (out) {
          edgeArrow(arrow, s, cx, cy);
          tint(arrow, markOf(cruiser, sim));
          arrow.classList.add('arrow-boss');
          arrow.classList.remove('arrow-danger', 'arrow-warned', 'arrow-tail', 'arrow-hidden');
        }
      }
      const found = sim.boss?.alive ? scannedAt(sim.boss, sim.time) : null; // a Ghost in the dark, where a pulse passed it
      if (found && scanned < scanMarks.length) {
        const s = projectToScreen(found, camera, width, height);
        if (onScreen(s, width, height)) ringed(scanned++, s, true, markOf(sim.boss, sim));
      }
      if (sim.groundFight && p.alive) for (const e of enemies) { // what your side's guns lay on, for as long as they do
        if (scanned >= scanMarks.length || !spotted(e, sim.time)) continue;
        const s = projectToScreen(view.poseOf(e).position, camera, width, height);
        if (onScreen(s, width, height)) ringed(scanned++, s, false, SIDE_MARKS.ally, true);
      }
      for (let i = shown; i < arrows.length; i++) arrows[i].style.display = 'none';
      for (let i = scanned; i < scanMarks.length; i++) scanMarks[i].style.display = 'none';

      // A warship of the standoff's close to firing (see sim/standoff.js) and out of sight: an arrow at the edge.
      angryArrows.forEach((arrow, i) => {
        const cap = sim.mission?.kind === 'standoff' && !sim.mission.won && p.alive ? sim.capitals[i] : null;
        let at = null, far = Infinity; // the nearest of its hot guns, with none of them in view
        if (cap?.anger >= WARNS[1]) for (const { flight } of cap.marks) {
          const s = projectToScreen(flight.position, camera, width, height), d = flight.position.distanceToSquared(p.flight.position);
          if (onScreen(s, width, height)) { at = null; break; }
          if (d < far) [at, far] = [s, d];
        }
        const on = at !== null;
        arrow.style.display = on ? '' : 'none';
        if (on) edgeArrow(arrow, at, cx, cy);
      });

      // The open gate: a marker with its distance while it is in view, an edge arrow while it is not.
      const gateOn = sim.gate !== null && p.alive; // a warp hole open in a fight too
      const gs = gateOn ? projectToScreen(sim.gate.pos, camera, width, height) : null;
      const gateSeen = gateOn && onScreen(gs, width, height);
      gateMark.style.display = gateSeen ? '' : 'none';
      gateArrow.style.display = gateOn && !gateSeen ? '' : 'none';
      if (gateSeen) {
        setAttr(gateMark, 'transform', `translate(${gs.x},${gs.y})`);
        setText(gateLabel, gateText(sim.gate.pos.distanceTo(me.position), sim.gate.hole, sim.gate.breakOff));
        settle(gateLabel, gateLabel.textContent, gs.x, gs.y, GATE_LABEL_Y);
      } else if (gateOn) edgeArrow(gateArrow, gs, cx, cy);

      const heading = approachOf(sim), bs = heading ? projectToScreen(heading.mouth, camera, width, height) : null;
      const baySeen = heading !== null && onScreen(bs, width, height);
      bayMark.style.display = baySeen ? '' : 'none';
      if (baySeen) {
        setAttr(bayMark, 'transform', `translate(${bs.x},${bs.y})`);
        bayMark.classList.toggle('fast', heading.fast);
      }

      // The descent planet from arrival: shut until the wave is down, then its distance to the atmosphere; in view a
      // marker, out of it an edge arrow.
      const mark = descentMark(sim);
      const descent = mark ? sim.plan.planets[sim.plan.descent] : null;
      const ps = descent ? projectToScreen(planetAt.set(...descent.pos), camera, width, height) : null;
      const planetSeen = descent && onScreen(ps, width, height);
      planetMark.style.display = planetSeen ? '' : 'none';
      planetArrow.style.display = descent && !planetSeen ? '' : 'none';
      planetMark.classList.toggle('shut', mark?.open === false);
      planetArrow.classList.toggle('shut', mark?.open === false);
      if (planetSeen) {
        setAttr(planetMark, 'transform', `translate(${ps.x},${ps.y})`);
        setText(planetLabel, mark.open ? planetText(Math.max(0, planetAt.distanceTo(me.position) - shellOf(descent))) : descentShut(sim.waveTotal));
        settle(planetLabel, planetLabel.textContent, ps.x, ps.y, PLANET_LABEL_Y);
      } else if (descent) edgeArrow(planetArrow, ps, cx, cy);

      // Each standing objective target, then each relay powering a dome over one, then each radar (see groundMark): a
      // marker with its distance (a radar's named) while it is in view, an edge arrow while it is not.
      let marked = 0;
      for (const kind of MARK_ORDER) for (const e of sim.enemies) {
        if (!p.alive || marked >= targetMarks.length || !groundMark(sim, e, kind)) continue;
        const { mark, label, arrow } = targetMarks[marked++];
        const blink = (blinkIds.includes(e.id) && sim.time < blinkUntil) || e.burning === true;
        const ours = kind === 'nest', foe = kind === 'target' && (sim.landing !== null || e.loaded === true);
        mark.classList.toggle('ours', ours); arrow.classList.toggle('ours', ours);
        mark.classList.toggle('foe', foe); arrow.classList.toggle('foe', foe);
        if (mark.classList.contains('blink') !== blink) { mark.classList.toggle('blink', blink); arrow.classList.toggle('blink', blink); }
        const at = view.poseOf(e).position;
        const s = projectToScreen(at, camera, width, height);
        const seen = onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = seen ? 'none' : '';
        if (seen) {
          setAttr(mark, 'transform', `translate(${s.x},${s.y})`);
          setText(label, groundText(e, kind, at.distanceTo(me.position)));
          settle(label, label.textContent, s.x, s.y, TARGET_LABEL_Y);
        } else edgeArrow(arrow, s, cx, cy);
      }
      for (let i = marked; i < targetMarks.length; i++) targetMarks[i].mark.style.display = targetMarks[i].arrow.style.display = 'none';

      // Each fighter making for its bay: its mark in view (a fighter repaired aboard comes back whole).
      const docking = p.alive ? dockingFighters(sim) : [];
      dockMarks.forEach(({ mark, label }, i) => {
        const e = docking[i], at = e && view.poseOf(e).position, s = e ? projectToScreen(at, camera, width, height) : null;
        const seen = Boolean(e) && onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        if (!seen) return;
        const top = s.y - 8 - bracketSize(at.distanceTo(camera.position)) / 2;
        setAttr(mark, 'transform', `translate(${s.x},${top})`);
        named(label, DOCKING, s.x, top, JOB_LABEL_Y, at.distanceTo(me.position));
      });

      drawRaid(sim, raid, nextUp, view, camera, width, height);
      ovarchMarks(sim, view, camera, width, height, standLine);

      // A battle's ships on their jobs: each one's mark in view, or its arrow.
      const jobs = p.alive && battle ? jobMarks(sim) : NO_MARKS;
      jobEls.forEach(({ mark, label, arrow }, i) => {
        const m = jobs[i], at = m && view.poseOf(m.ship).position, s = m ? projectToScreen(at, camera, width, height) : null;
        const seen = Boolean(m) && onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = m?.arrow && !seen ? '' : 'none';
        if (!m) return;
        if (seen) {
          mark.classList.toggle('ours', m.ours);
          setText(label, m.word);
          const top = s.y - 8 - bracketSize(at.distanceTo(camera.position)) / 2;
          setAttr(mark, 'transform', `translate(${s.x},${top})`);
          named(label, m.word, s.x, top, JOB_LABEL_Y, at.distanceTo(me.position));
        } else if (m.arrow) edgeArrow(arrow, s, cx, cy);
      });

      // Each wreck the Bloom is claiming: its ring and seconds left, in view.
      const waking = p.alive ? wakingWrecks(sim) : [];
      wakeMarks.forEach(({ mark, label }, i) => {
        const w = waking[i], s = w ? projectToScreen(view.poseOf(w.ship).position, camera, width, height) : null;
        const seen = Boolean(w) && onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        if (!seen) return;
        setAttr(mark, 'transform', `translate(${s.x},${s.y})`);
        setText(label, `WAKING ${w.left}`);
        settle(label, label.textContent, s.x, s.y, WAKE_LABEL_Y);
      });

      // A bounty's ace while it flies: a marker with its name in view, an edge arrow out of it, at any range.
      const ace = p.alive ? liveAce(sim) : undefined;
      const as = ace ? projectToScreen(view.poseOf(ace).position, camera, width, height) : null;
      const aceSeen = ace && onScreen(as, width, height);
      aceMark.style.display = aceSeen ? '' : 'none';
      aceArrow.style.display = ace && !aceSeen ? '' : 'none';
      if (aceSeen) {
        setAttr(aceMark, 'transform', `translate(${as.x},${as.y})`);
        setText(aceLabel, aceName(ace, sim));
        tint(aceLabel, markOf(ace, sim));
        foeName(aceLabel, aceLabel.textContent, as.x, as.y, ACE_LABEL_Y, view.poseOf(ace).position.distanceTo(me.position), ace);
      } else if (ace) edgeArrow(aceArrow, as, cx, cy);

      // Each named pilot flying: their marker and callsign in view, an edge arrow out of it, at any range.
      const pilots = p.alive ? pilotMarks(sim) : [];
      pilotEls.forEach(({ mark, label, under, arrow }, i) => {
        const m = pilots[i];
        const ps = m ? projectToScreen(view.poseOf(m.ship).position, camera, width, height) : null;
        const seen = m && onScreen(ps, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = m && !seen ? '' : 'none';
        if (seen) {
          setAttr(mark, 'transform', `translate(${ps.x},${ps.y})`);
          setText(label, m.label);
          tint(label, markOf(m.ship, sim));
          const far = view.poseOf(m.ship).position.distanceTo(me.position);
          const placed = foeName(label, m.label, ps.x, ps.y, ACE_LABEL_Y, far, m.ship);
          setText(under, placed ? m.under : ''); // nothing under a name that is left off
          tint(under, markOf(m.ship, sim));
          if (placed && m.under) foeName(under, m.under, ps.x, ps.y, ACE_LABEL_Y + UNDER_LABEL, far, m.ship);
        } else if (m) {
          edgeArrow(arrow, ps, cx, cy);
          arrow.classList.toggle('arrow-warned', m.ship === warned);
        }
      });

      const on = p.alive ? helpFoe(sim) : null, hs = on ? projectToScreen(view.poseOf(on.ship).position, camera, width, height) : null;
      const onSeen = on !== null && onScreen(hs, width, height);
      helpMark.style.display = onSeen ? '' : 'none';
      helpArrow.style.display = on && !onSeen ? '' : 'none';
      if (onSeen) {
        setAttr(helpMark, 'transform', `translate(${hs.x},${hs.y})`);
        setText(helpLabel, on.label);
        tint(helpLabel, markOf(on.ship, sim));
        foeName(helpLabel, on.label, hs.x, hs.y, ACE_LABEL_Y, view.poseOf(on.ship).position.distanceTo(me.position), on.ship);
      } else if (on) edgeArrow(helpArrow, hs, cx, cy);

      // Each wingman: its chevron and callsign in view, its edge arrow out of view within ALLY_ARROW_RANGE.
      let winged = 0;
      for (const w of sim.wing) {
        if (!w.alive || w.ofBase || !p.alive || winged >= wingMarks.length) continue;
        const { mark, second, label, arrow } = wingMarks[winged++];
        const at = view.poseOf(w).position;
        const s = projectToScreen(at, camera, width, height);
        const seen = onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = !seen && at.distanceTo(me.position) < ALLY_ARROW_RANGE ? '' : 'none';
        if (seen) {
          const away = at.distanceTo(camera.position), hull = (w.radius * height) / (2 * Math.tan((camera.fov * Math.PI) / 360) * away); // over the ship as it is seen, however near
          const top = s.y - 6 - Math.max(bracketSize(away) / 2, hull), far = at.distanceTo(me.position);
          setAttr(mark, 'transform', `translate(${s.x},${top})`);
          const said = wingLabel(w, far, sim.aid?.guard?.w === w);
          setText(label, said.taken ? `${said.callsign} TAKEN` : said.lost ? `${said.callsign} LOST` : said.callsign);
          mark.classList.toggle('taken', said.taken || said.lost); // in the Bloom's mark colour, a rider on it
          second.style.display = said.elite ? '' : 'none';
          label.style.opacity = said.alpha.toFixed(2);
          named(label, label.textContent, s.x, top, said.elite ? -15 : -10, far); // above the doubled chevron
        } else if (arrow.style.display === '') edgeArrow(arrow, s, cx, cy);
      }
      for (let i = winged; i < wingMarks.length; i++) wingMarks[i].mark.style.display = wingMarks[i].arrow.style.display = 'none';
      let podded = 0;
      for (const pod of sim.pods) {
        if (!p.alive || podded >= podMarks.length || !drifting(pod)) continue;
        const { mark, label } = podMarks[podded++], ps = projectToScreen(pod.pos, camera, width, height), seen = onScreen(ps, width, height);
        mark.style.display = seen ? '' : 'none';
        if (!seen) continue;
        const far = pod.pos.distanceTo(me.position);
        setAttr(mark, 'transform', `translate(${ps.x},${ps.y})`);
        setText(label, `${pod.callsign} · POD ${Math.round(far)}`);
        named(label, label.textContent, ps.x, ps.y, POD_LABEL_Y, far);
      }
      for (let i = podded; i < podMarks.length; i++) podMarks[i].mark.style.display = 'none';
      const amber = p.alive && sim.voyage?.amber?.alive ? sim.voyage.amber : null, amberFar = amber ? amber.pos.distanceTo(me.position) : Infinity;
      const amberAt = amberFar <= TARGET_RANGE ? projectToScreen(amber.pos, camera, width, height) : null;
      const amberSeen = amberAt !== null && onScreen(amberAt, width, height);
      recordingMark.style.display = amberSeen ? '' : 'none';
      if (amberSeen) {
        const off = amber.pos.distanceTo(camera.position), half = Math.max(bracketSize(off) / 2, (amber.radius * camera.projectionMatrix.elements[5] * height) / 2 / off); // round it, near by
        setAttr(recordingMark, 'transform', `translate(${amberAt.x},${amberAt.y})`);
        setAttr(recordingBox, 'd', freighterBox(half));
        named(recordingLabel, 'RECORDING', amberAt.x, amberAt.y, half + 16, amberFar);
      }
      // The objective ships: a mark with their name and distance in view, an edge arrow with the same label out of it.
      let allied = 0, courierDrawn = false, placed = 0;
      for (let i = 0, n = p.alive ? objectiveShips(sim, objectives) : 0; i < n; i++) {
        const o = objectives[i], isCourier = o === sim.courier;
        if (!isCourier && allied >= allyMarks.length) continue;
        const m = isCourier ? courierMark : allyMarks[allied++];
        courierDrawn ||= isCourier;
        const at = view.poseOf(o).position;
        const os = projectToScreen(at, camera, width, height);
        const oSeen = onScreen(os, width, height);
        const dist = at.distanceTo(me.position), name = objectiveName(sim, o), away = Math.round(dist);
        if (m.name !== name || m.distance !== away) {
          m.name = name; m.distance = away;
          m.label.textContent = m.arrowLabel.textContent = objectiveLabel(name, away);
        }
        m.mark.style.display = oSeen ? '' : 'none';
        m.arrow.style.display = m.arrowLabel.style.display = oSeen ? 'none' : '';
        if (oSeen) {
          setAttr(m.mark, 'transform', `translate(${os.x},${os.y})`);
          let base = COURIER_LABEL_Y;
          if (!isCourier) {
            const half = bracketSize(at.distanceTo(camera.position)) / 2 + 8;
            setAttr(m.corners, 'd', freighterBox(half));
            setAttr(m.track, 'x', -half); setAttr(m.track, 'y', half + 5);
            setAttr(m.hull, 'x', -half); setAttr(m.hull, 'y', half + 5);
            setAttr(m.track, 'width', 2 * half);
            setAttr(m.hull, 'width', 2 * half * (o.dmg.hull / o.dmg.hullMax));
            base = half + 22;
          }
          const w = wideOf(m.label.textContent); // labels never overlap: a later one in the list (lane order) steps down a line
          const y = stackedY(placedX, placedY, placedW, placed, os.x, os.y + base, w);
          const stood = settle(m.label, m.label.textContent, os.x, os.y, y === os.y + base ? base : y - os.y);
          if (stood !== null) { placedX[placed] = os.x; placedY[placed] = stood; placedW[placed++] = w; }
        } else {
          edgeArrow(m.arrow, os, cx, cy);
          const off = isCourier ? 30 : 24, wide = 46; // the label sits inside the arrow, clear of the edge it is pinned to
          const lx = edgeAt.x - edgeAt.cos * (off + wide * Math.abs(edgeAt.cos)), ly = edgeAt.y - edgeAt.sin * off + 4;
          setAttr(m.arrowLabel, 'x', lx);
          setAttr(m.arrowLabel, 'y', clearLine(panels.boxes, lx, ly, wideOf(m.arrowLabel.textContent), height, Infinity) ?? ly);
        }
      }
      if (!courierDrawn) courierMark.mark.style.display = courierMark.arrow.style.display = courierMark.arrowLabel.style.display = 'none';
      for (let i = allied; i < allyMarks.length; i++) allyMarks[i].mark.style.display = allyMarks[i].arrow.style.display = allyMarks[i].arrowLabel.style.display = 'none';

      // The names over ships, nearest first: one that would overlap a nearer one's hides (its mark stays).
      names.sort((a, b) => a.distance - b.distance);
      declutter(names.map((n) => n.box)).forEach((shown, i) => { names[i].label.style.display = shown ? '' : 'none'; });

      const locker = lock?.ship;
      const ls = locker ? projectToScreen(view.poseOf(locker).position, camera, width, height) : null;
      const lockSeen = locker && onScreen(ls, width, height);
      lockChevron.style.display = lockSeen ? '' : 'none';
      lockArrow.style.display = locker && !lockSeen ? '' : 'none';
      if (lockSeen) setAttr(lockChevron, 'transform', `translate(${ls.x},${ls.y - 22 - bracketSize(view.poseOf(locker).position.distanceTo(camera.position)) / 2})`);
      else if (locker) edgeArrow(lockArrow, ls, cx, cy);
      seenBy.camera = camera; seenBy.width = width; seenBy.height = height;
      const loud = p.alive ? soundFor(sim, p, _sound, offScreen) : null;
      soundArrow.style.display = loud ? '' : 'none';
      if (loud) edgeArrow(soundArrow, projectToScreen(loud, camera, width, height), cx, cy);

      const after = p.alive && sim.starwake?.road.again.hunting && offScreen(sim.starwake.road.again.position) ? sim.starwake.road.again : null;
      lightArrow.style.display = after ? '' : 'none';
      if (after) {
        lightArrow.classList.toggle('urgent', after.mode === 'commits');
        edgeArrow(lightArrow, projectToScreen(after.position, camera, width, height), cx, cy);
      }

      const mostArrows = sim.boss?.role === 'arsenal' ? WAVE_ARROWS : MISSILE_MARKS;
      let pointing = 0;
      missileMarks.forEach(({ mark, arrow }, i) => {
        const m = incoming[i];
        const ms = m ? projectToScreen(m.missile.pos, camera, width, height) : null;
        const seen = m && onScreen(ms, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = m && !seen && pointing++ < mostArrows ? '' : 'none';
        if (!m) return;
        mark.classList.toggle('urgent', m.urgent);
        arrow.classList.toggle('urgent', m.urgent);
        if (seen) setAttr(mark, 'transform', `translate(${ms.x},${ms.y})${m.urgent ? ' scale(1.4)' : ''}`);
        else edgeArrow(arrow, ms, cx, cy);
      });

      const target = p.alive && p.target?.alive ? p.target : null;
      const targetAt = target ? view.poseOf(target).position : null;
      if (p.alive) {
        // Drawn where the guns converge: the lead point's range with a target, as the sim aims them.
        const range = target && p.hasLead ? p.lead.distanceTo(p.flight.position) : CONVERGE_RANGE;
        const s = projectToScreen(boresight(me.position, me.quaternion, range, aimPoint), camera, width, height);
        setAttr(sight, 'transform', `translate(${s.x},${s.y})`);
        sight.classList.toggle('hot', p.onTarget);
      }

      // What you point at and cannot hurt gets the bracket instead, dashed, with why; a raid mark says it already.
      const shut = !target && p.alive && p.closed?.alive && !raidMarked.includes(p.closed) ? p.closed : null;
      const held = target ?? shut, heldAt = shut ? view.poseOf(shut).position : targetAt;
      if (held) {
        const s = projectToScreen(heldAt, camera, width, height);
        const size = bracketSize(heldAt.distanceTo(camera.position));
        setAttr(bracket, 'x', s.x - size / 2); setAttr(bracket, 'y', s.y - size / 2);
        setAttr(bracket, 'width', size); setAttr(bracket, 'height', size);
        bracket.style.display = '';
        bracket.classList.toggle('closed', shut !== null);
        tint(bracket, markOf(held, sim));
        setText(plateText, shut ? closedWord(p.why, shut) : raidMarked.includes(target) ? '' : targetLine(target, sim));
        tint(plateText, markOf(held, sim));
        const under = s.y + Math.max(size / 2, held.ace || held.pilot ? ACE_LABEL_Y : 0) + (underMark(held, sim) ? UNDER_LABEL : 0) + 14; // under an ace's or a pilot's name
        const line = clearLine(boxesFor(held), s.x, under, wideOf(plateText.textContent), height, TARGET_LINE_MOST);
        plateText.style.display = line === null ? 'none' : '';
        if (line !== null) { setAttr(plateText, 'x', s.x); setAttr(plateText, 'y', line); }
        // as the sim aims the guns
        const aim = target && leadTarget(me.position, targetAt, rel.copy(target.flight.velocity).sub(p.flight.velocity), p.primary.shot.speed, w);
        if (aim) {
          const l = projectToScreen(aim, camera, width, height);
          setAttr(lead, 'transform', `translate(${l.x},${l.y - 8.5}) rotate(45)`);
          lead.style.display = '';
        } else lead.style.display = 'none';
      } else {
        bracket.style.display = 'none';
        plateText.style.display = 'none';
        lead.style.display = 'none';
      }

      updateRoster(sim);
      cloakTint.classList.toggle('on', p.cloaked);
      ionStatic.classList.toggle('on', sim.twist === 'ion' && p.alive);
      updateCues(p, view, camera, width, height, cx, cy);

      for (const side of Object.keys(flashLevel)) {
        flashLevel[side] = Math.max(0, flashLevel[side] - FLASH_FADE * dt);
        flash[side].style.opacity = flashLevel[side].toFixed(3);
      }
      messages.step(dt, { holdKit: noticing && document.body.dataset.mode !== 'aboard' }); // one kind at a time over the deck
      // The log is measured when something above or in it can have moved: a line, the card, the goal's end, the roster or
      // the window.
      const goalEnds = panels.status ? panels.status.y + panels.status.h : 0;
      const changed = drawn !== messages.version;
      if (changed) {
        drawn = messages.version;
        drawMessages();
      }
      if (changed || width !== shownWidth || height !== shownHeight || goalEnds !== shownGoalEnds || rosterState.shown !== shownRoster) {
        shownWidth = width;
        shownHeight = height;
        shownGoalEnds = goalEnds;
        shownRoster = rosterState.shown;
        fit();
      }
      if (messages.spoken.seq !== spoken) {
        spoken = messages.spoken.seq;
        live.textContent = messages.spoken.text;
      }
      if (debugLeft > 0 && (debugLeft -= dt) <= 0) debugEl.textContent = '';
    },
  };
}
