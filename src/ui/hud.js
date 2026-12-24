// Heads-up display: shield/hull/boost gauges, the aim circle at the screen
// centre (where the player is telling the ship to fly), the gun sight where the
// nose points (warm when a shot would land), a bracket and lead marker on the
// sim's target, edge arrows for off-screen enemies, hit flashes, what the game
// says in its five homes (see messages.js), the sector and its wave, the score and combo, the warp gate and FPS. Without pointer lock it also draws the cursor
// as a small dot (with the dead zone's ring until steering starts), and says briefly why the mouse isn't held.
// Secondaries get a panel (charges and recharge per slot), a lock diamond that
// closes onto the seeker's target, paint marks for the swarm and a charge ring
// for the lance. Modules get a row above it, the side ability last in it, each with its bound key: an icon per module with its
// cooldown sweep and the seconds left; the screen edge goes cool blue while cloaked.
// Consumables get a row beside the modules: an icon per kind carried with its count, greyed at 0,
// the selected one keyed with the use key (the next key switches, when another kind has one left). A scanner pulse sweeps a ring out and marks
// every enemy while it runs, hidden ones dashed. An enemy lock on you blinks LOCK with a chevron on the locker; a
// missile homing on you, or a mine hunting you, blinks MISSILE or MINE with its time to impact, a diamond on it and an edge arrow, until it is gone.
// The wing gets an azure chevron with its callsign over each wingman, an ally edge arrow off screen, and a roster at
// the left edge: a card a ship, its kit as chips. The enemy's elites and named pilots get a roster of their own at the
// right edge, in their side's mark. Over a ship goes its name alone, outlined, dimmed far and decluttered.
// A radar above the gauges shows what is round you, flat on your ship's plane (see radarmodel.js and radar.js), with a
// legend of the sides in the sector. An enemy's edge arrow, the target's bracket and a scan's ring wear its side's
// mark (see sidemarks.js): whose it is, while its lights say what it does.
import * as THREE from 'three';
import { fallingBack } from '../sim/squad.js';
import { ROLE_STATS, SHOAL_SIZE, emitterTell, leadTarget, sawRevs, spitTell } from '../sim/ai.js';
import { ITEMS, itemFor } from '../sim/arsenal.js';
import { overcharge } from '../sim/weapons.js';
import { SHIPS } from '../sim/progress.js';
import { MAX_FLIGHT } from '../sim/sectormix.js';
import { MAX_FIELD, MAX_TARGETS, CONVERGE_RANGE, COMBO_WINDOW, FINS_PER_SLOT, MAX_SHOALS } from '../sim/world.js';
import { MAX_RELAYS } from '../gen/sites.js';
import { MAX_DISTRICTS } from '../gen/districts.js';
import { MAX_HOSTILES } from '../sim/hostiles.js';
import { fullName } from '../sim/pilots.js';
import { BOSS_PHASES, MOST_FREE_PARTS, riding, shipHit } from '../sim/boss.js';
import { STEER_DEAD_ZONE } from '../input/input.js';
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyText } from '../input/bindings.js';
import { boresight, projectToScreen } from './aim.js';
import { createOvarchMarks } from './ovarchmarks.js';
import { ATMOSPHERE_SHELL } from '../gen/scene.js';

export { BOSS_NAMES, CAPITAL_NAMES, placeLabel, scoreText, signedText };
import { TWISTS } from '../sim/twists.js';
import { heldLit } from '../sim/dark.js';
import { homeGround } from '../sim/territory.js';
import { BOSS_NAMES, CAPITAL_NAMES, LANDING_GOAL, arrivalGoal, clock, createBoard, fitLog, latchWarning, launchWarning, placeLabel, scoreText, signedText } from './messages.js';
import { SIDES } from '../sim/sides.js';
import { encounterName } from '../sim/encounterfacts.js';
import { timeToImpact } from '../sim/ordnance.js';
import { BROOD_SIZE } from '../sim/brood.js';
import { MAX_WING } from '../sim/wing.js';
import { createBlips, createLinks, radarBlips, radarLinks } from './radarmodel.js';
import { createRadar } from './radar.js';
import { setAttr, setHidden, setText } from './write.js';
import { markOf, sidesPresent } from './sidemarks.js';
import { approachOf } from '../sim/landing.js';
import { repairName } from '../sim/battlerepairs.js';
import { ENGINE, TRAIL_TIME, jobOf, raidMarks, sectionOf, sectionWord, stepsOf } from '../sim/capitalraid.js';
import { nextPart } from '../sim/battlenext.js';
import { inLane } from '../sim/broadside.js';
import { CONVOY_SIZE, progressOf } from '../sim/escort.js';
import { goingIn } from '../sim/pairs.js';
import { drifting } from '../sim/rescue.js';
import { WAKE_CAP, WAKE_TIME } from '../sim/wake.js';
import { lunging } from '../sim/lunge.js';
import { stationHealth } from '../sim/defend.js';

/**
 * An enemy whose edge arrow warns of danger: one charging, aiming (a lance, a Tether's tractor), holding a ship in its
 * tractor, lunging, about to rake, pulse or spit, coming with its saw, or opening to fire; and the Bloom's growth on a
 * wreck, which rises as a fusion unless shot first (see wake.js).
 */
export function dangerous(e) {
  const { mode } = e.ai;
  return e.role === 'rammer' || emitterTell(e) > 0 || spitTell(e) > 0 || sawRevs(e) || (ROLE_STATS[e.role].lance && mode === 'aim') || (e.ai.beam && e.ai.beam.mode !== 'idle')
    || (ROLE_STATS[e.role].tractor && mode !== 'move')
    || (e.role === 'mimic' && mode === 'lunge') || (e.role === 'leviathan' && (mode === 'charge' || lunging(e.ai))) || (e.role === 'veilwing' && mode !== 'glide')
    || (e.role === 'barbshell' && mode === 'tell') || e.role === 'husk';
}

/**
 * How far off an enemy's edge arrow still shows: ARROW_RANGE, or any distance for a barbshell, which may never come to
 * you. An intercept's courier has its own mark at any range (see objectiveShips).
 */
export const arrowRange = (e) => (e.role === 'barbshell' ? Infinity : ARROW_RANGE);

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

const HINT_UNDER = 84; // px: the steer hint stands at least this far under the centre, below the warnings…
const HINT_GAP = 12;   // …and this far below the dead zone's ring

/** Where the steer hint's top stands, in px from the top of a `width` × `height` window: clear of the ring. */
export const steerHintTop = (width, height) => height / 2 + Math.max(HINT_UNDER, (STEER_DEAD_ZONE * Math.min(width, height)) / 2 + HINT_GAP);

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

/** How warm your Beam carbine is, 0 to 1, for its bar; null when your primary is another gun. */
export const warmthOf = (player) => (player.primary.id === 'beamcarbine' ? player.primary.ramp : null);

/** One row per equipped secondary for the HUD panel: its key, name, charges and recharge progress (1 when full). */
export function secondaryRows(player) {
  return player.secondaries.map((s, i) => ({
    key: keyText(SECONDARY_ACTIONS[s.slot]),
    name: ITEMS[s.id].name.toUpperCase(),
    level: s.level,
    charges: s.charges,
    max: s.stats.charges,
    recharge: s.charges >= s.stats.charges ? 1 : s.rechargeT / s.stats.recharge,
    selected: i === player.selected,
  }));
}

/** What the secondary panel's rows are built from; they are rebuilt only when this changes (charges, recharge and selection are drawn every frame). */
export function panelLayout(rows) {
  return rows.map((r) => `${r.key}:${r.name}:${r.level}/${r.max}`).join('|');
}

/**
 * One row per equipped module for the HUD, then one for the side ability (on its own key) if one is fitted: its key,
 * id, name, state, the seconds left of its effect (active) or its cooldown (cooling), and the share of the cooldown
 * still to run (1 just after the end, 0 ready).
 */
export function moduleRows(player) {
  const row = (m, action) => {
    const state = m.active > 0 ? 'active' : m.cooldown > 0 ? 'cooling' : 'ready';
    return {
      key: keyText(action),
      id: m.id,
      name: ITEMS[m.id].name.toUpperCase(),
      state,
      left: state === 'active' ? m.active : state === 'cooling' ? m.cooldown : 0,
      sweep: state === 'cooling' ? m.cooldown / m.stats.cooldown : 0,
    };
  };
  const rows = player.modules.map((m) => row(m, MODULE_ACTIONS[m.slot]));
  if (player.ability) rows.push(row(player.ability, 'ability'));
  return rows;
}

/**
 * The Shepherd's drone pips, or null on any other ship: one per drone of its bay, `true` while it is out, and `next` the
 * share rebuilt of the one the bay is building (0 with none lost).
 */
export function packPips(sim) {
  const stats = sim.ship.pack;
  if (!stats) return null;
  const { drones, rebuild } = sim.pack;
  return { out: drones.slice(0, stats.count).map((d) => d.alive), next: rebuild > 0 ? 1 - rebuild / stats.rebuild : 0 };
}

/** The Ironclad's broadside pips, one a flank (left, right): the share of each's next volley loaded; null on any other ship. */
export function volleyPips(sim) {
  return sim.ship.turrets ? sim.batteries.flanks.map((f) => f.load) : null;
}

/** A Grafter's marks, one a place for a stolen gun: the kind it wears there, or null empty, and whether it is `eating`; null on any other ship. */
export function rackMarks(sim) {
  return sim.ship.rack ? { guns: Array.from({ length: sim.ship.rack.count }, (_, k) => sim.rack.guns[k]?.kind ?? null), eating: sim.rack.feast > 0 } : null;
}

/** The words for what holds a Nightjar lit (dark.js heldLit). */
const LIT_WORDS = Object.freeze({ landed: 'LANDED', leaving: 'IN TRANSIT', clamp: 'CLAMPING' });

/**
 * The Nightjar's mark under the boost gauge: whether it is dark, and if not why (see dark.js). `state` and its word
 * (`label`), the seconds `left` of it (null when no clock runs) and the bar's `share`: draining while dark or striking,
 * filling through the recharge and the wait without a shot. Null on any other ship and on a wreck.
 */
export function darkMark(sim) {
  const d = sim.player.dark;
  if (!d || !sim.player.alive) return null;
  const { wait, time, window, cooldown } = d.stats;
  if (d.active > 0) return { state: 'dark', label: 'DARK', left: d.active, share: d.active / time };
  if (d.strike > 0) return { state: 'strike', label: 'STRIKE', left: d.strike, share: d.strike / window };
  const lit = heldLit(sim);
  if (lit) return { state: 'lit', label: LIT_WORDS[lit], left: null, share: 0 };
  if (d.cooldown > 0) return { state: 'cooling', label: 'RECHARGE', left: d.cooldown, share: 1 - d.cooldown / cooldown };
  return { state: 'wait', label: 'HOLD FIRE', left: Math.max(0, wait - d.quiet), share: Math.min(1, d.quiet / wait) };
}

/** What the module row is built from; it is rebuilt only when this changes (states and timers are drawn every frame). */
export function moduleLayout(rows) {
  return rows.map((r) => `${r.key}:${r.id}`).join('|');
}

/** Seconds left as the module row shows them: rounded up, to a tenth under 10 s. */
export function moduleTime(left) {
  const tenths = Math.ceil(left * 10 - 1e-9) / 10;
  return tenths < 10 ? tenths.toFixed(1) : String(Math.ceil(left - 1e-9));
}

// 16-unit icons, one per module: an eye (cloak), a cross (repair), a lightning bolt (overdrive),
// a small diamond wingman beside a ship's chevron (drone), three flares fanning out below a chevron (flares); and one
// per side ability: a ring of sparks (arc burst), a chevron leaving a dashed trail (phase blink), a line through
// three bars (beam surge), an open claw (tractor clamp), a shield cut with an up arrow (armour surge), crosshairs
// (mortar strike), a ring round a chevron (aegis bubble), two slim darts (call Needles), a chevron nosed into a wall
// (barrier), a wedge striking bars (ram prow), two curved claws (call Talons), a padlock (siege lock), an arrow leaping
// under a hook (Rider), a broken hull with an arrow rising from it (Wake), three small mantas (Shoal), a cross knitting
// in a ring (Regrow), a fan of three droplets from a mouth (Acid spit), a hollow shell left behind a chevron (Shed).
// Drawn even-odd, so the inner shapes are cut out.
export const MODULE_ICONS = {
  cloak: 'M1 8 Q8 1 15 8 Q8 15 1 8 Z M8 5.5 A2.5 2.5 0 1 0 8 10.5 A2.5 2.5 0 1 0 8 5.5 Z',
  repair: 'M6.5 2h3v4.5H14v3H9.5V14h-3V9.5H2v-3h4.5Z',
  overdrive: 'M9.5 1 L3.5 9 H7.5 L6.5 15 L12.5 7 H8.5 Z',
  drone: 'M2 13 L6 3 L10 13 L6 10.5 Z M12.5 2 L15 4.5 L12.5 7 L10 4.5 Z',
  flares: 'M4 1 L8 6 L12 1 L8 3.5 Z M1.2 11 A1.8 1.8 0 1 0 4.8 11 A1.8 1.8 0 1 0 1.2 11 Z M6.2 13.5 A1.8 1.8 0 1 0 9.8 13.5 A1.8 1.8 0 1 0 6.2 13.5 Z M11.2 11 A1.8 1.8 0 1 0 14.8 11 A1.8 1.8 0 1 0 11.2 11 Z',
  arcburst: 'M6.5 6.5h3v3h-3Z M7 0h2l-1 4Z M7 16h2l-1-4Z M0 7v2l4-1Z M16 7v2l-4-1Z M2 3.4 3.4 2 5.8 5.1Z M12.6 2 14 3.4 10.9 5.8Z M2 12.6 3.4 14 5.1 10.2Z M14 12.6 12.6 14 10.2 10.9Z',
  phaseblink: 'M9 2 L15 8 L9 14 V10.5 L11.5 8 L9 5.5 Z M1 7h2v2H1Z M4.5 7h2.5v2H4.5Z',
  beamsurge: 'M1 7h14v2H1Z M3.5 3.5h1.5v9H3.5Z M7.25 3.5h1.5v9h-1.5Z M11 3.5h1.5v9H11Z',
  tractorclamp: 'M2 2h3v6a3 3 0 0 0 6 0V2h3v6a6 6 0 0 1-12 0Z M6.5 6.5h3v3h-3Z',
  armoursurge: 'M8 1 L14 3.5 V8 Q14 13 8 15 Q2 13 2 8 V3.5 Z M8 4.5 L11.5 8.5 H9.5 V11.5 H6.5 V8.5 H4.5 Z',
  mortarstrike: 'M8 2 A6 6 0 1 0 8 14 A6 6 0 1 0 8 2 Z M8 3.8 A4.2 4.2 0 1 0 8 12.2 A4.2 4.2 0 1 0 8 3.8 Z M7.2 0h1.6v6H7.2Z M7.2 10h1.6v6H7.2Z M0 7.2h6v1.6H0Z M10 7.2h6v1.6h-6Z',
  aegisbubble: 'M8 1 A7 7 0 1 0 8 15 A7 7 0 1 0 8 1 Z M8 2.8 A5.2 5.2 0 1 0 8 13.2 A5.2 5.2 0 1 0 8 2.8 Z M5 10.5 L8 5 L11 10.5 L8 9 Z',
  needles: 'M3 14 L5 2 L7 14 L5 12 Z M9 14 L11 2 L13 14 L11 12 Z',
  barrier: 'M1 1h3v14H1Z M6 8 L15 3 L12.5 8 L15 13 Z',
  ramprow: 'M1 4 L10 8 L1 12 Z M11.5 3h1.5v10h-1.5Z M14.5 5H16v6h-1.5Z',
  talons: 'M2 2 Q6.5 8 3 14 H4.8 Q8.5 8 4.2 2 Z M8 2 Q12.5 8 9 14 H10.8 Q14.5 8 10.2 2 Z',
  siegelock: 'M3 7h10v8H3Z M5 7V4.5a3 3 0 0 1 6 0V7H9.4V4.5a1.4 1.4 0 0 0-2.8 0V7Z M7.2 9.5h1.6v3H7.2Z',
  launchrider: 'M1 14 L8 7 H5.5 V5 H11 V10.5 H9 V8.4 L2.4 15.4 Z M9.5 1 Q15 1 15 6.5 H13.4 Q13.4 2.6 9.5 2.6 Z',
  wakewreck: 'M1 11 L4 9 L6 11.5 L8.5 8.5 L11 10.5 L15 9 V15 H1 Z M8 0.5 L12 4.8 H9.4 V7.5 H6.6 V4.8 H4 Z',
  callshoal: 'M1 7 L4 3.5 L7 7 L4 5.8 Z M9 7 L12 3.5 L15 7 L12 5.8 Z M5 13.5 L8 10 L11 13.5 L8 12.3 Z',
  regrow: 'M8 1 A7 7 0 1 0 8 15 A7 7 0 1 0 8 1 Z M8 2.6 A5.4 5.4 0 1 1 8 13.4 A5.4 5.4 0 1 1 8 2.6 Z M7 4.5h2v2.5h2.5v2H9v2.5H7V9H4.5V7H7Z',
  acidspit: 'M1 6.5 L5 8 L1 9.5 Z M8 8 m-1.6 0 a1.6 1.6 0 1 0 3.2 0 a1.6 1.6 0 1 0 -3.2 0 Z M12 3.5 m-1.4 0 a1.4 1.4 0 1 0 2.8 0 a1.4 1.4 0 1 0 -2.8 0 Z M12 12.5 m-1.4 0 a1.4 1.4 0 1 0 2.8 0 a1.4 1.4 0 1 0 -2.8 0 Z M14 8 m-1.2 0 a1.2 1.2 0 1 0 2.4 0 a1.2 1.2 0 1 0 -2.4 0 Z',
  shed: 'M9 3 L15 8 L9 13 L10.5 8 Z M1 3 Q6 3 6 8 Q6 13 1 13 V11.4 Q4.4 11.4 4.4 8 Q4.4 4.6 1 4.6 Z',
};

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

/** One row per consumable kind carried, in carry order: its id, name, count, whether it is out and whether F uses it. */
export function consumableRows(player, side = null) {
  return player.consumables.map((c, i) => ({
    id: c.id, name: itemFor(c.id, side).name.toUpperCase(), count: c.count, out: c.count === 0, selected: i === player.pick,
  }));
}

/** What the consumables row is built from; it is rebuilt only when this changes (counts and the selection are drawn every frame). */
export function consumableLayout(rows) {
  return rows.map((r) => r.id).join('|');
}

// 16-unit icons, one per consumable: a case with a cross (repair kit), a shield (shield cell), a cell with a bolt
// (overcharge cell), a mast sending (wing beacon), a diamond round a spark (decoy), rings round a dot (scanner pulse). Drawn even-odd, so the inner shapes are cut out.
export const CONSUMABLE_ICONS = {
  repairkit: 'M2 4h12v10H2Z M7 6h2v2.5h2.5v2H9V13H7v-2.5H4.5v-2H7Z M6 2h4v2H6Z',
  shieldcell: 'M8 1 L14 3.5 V8 Q14 13 8 15 Q2 13 2 8 V3.5 Z M8 4 L11 5.2 V8 Q11 11 8 12 Z',
  overcharge: 'M2 4h10v8H2Z M12 6.5h2v3h-2Z M7.5 5 L4.5 8.5 H6.5 L5.5 11 L9 7.5 H7 Z',
  beacon: 'M7 1h2v6H7Z M8 7 L12.5 15 H3.5 Z M3 3.2 L4.4 4.6 A5 5 0 0 0 4.4 9.4 L3 10.8 A7 7 0 0 1 3 3.2 Z M13 3.2 A7 7 0 0 1 13 10.8 L11.6 9.4 A5 5 0 0 0 11.6 4.6 Z',
  decoy: 'M8 1 L14 8 L8 15 L2 8 Z M8 3.6 L4.6 8 L8 12.4 L11.4 8 Z M8 6 L9.6 8 L8 10 L6.4 8 Z',
  scanner: 'M8 1 A7 7 0 1 0 8 15 A7 7 0 1 0 8 1 Z M8 3 A5 5 0 1 0 8 13 A5 5 0 1 0 8 3 Z M8 5 A3 3 0 1 0 8 11 A3 3 0 1 0 8 5 Z M8 6.6 A1.4 1.4 0 1 0 8 9.4 A1.4 1.4 0 1 0 8 6.6 Z',
};

/**
 * The class the consumables row takes to flash for a use, and keeps until the next. A name of its own: the hit
 * flashes' bare `flash` is hidden (opacity 0), and once took the row with it until the page was reloaded.
 */
export const SUPPLY_FLASH = 'supply-flash';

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

/** The screen box of a name `text` centred at `x` over baseline `y`, for declutter. */
export const labelBox = (text, x, y) => ({ x, y, w: text.length * LABEL_CHAR + 4, h: LABEL_HEIGHT });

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
export const FREIGHTER_NAME = 'FREIGHTER';
/** The roster's name for a defend's station. */
export const STATION_NAME = 'STATION';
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
 * standing station. Allocates nothing but the pushes into `out` (the HUD asks every frame).
 */
export function objectiveShips(sim, out) {
  out.length = 0;
  if (sim.courier?.alive) out.push(sim.courier);
  for (const f of sim.freighters) if (f.alive) out.push(f);
  if (sim.station?.alive) out.push(sim.station);
  return out.length;
}

/** What ship `s`, one of objectiveShips, is called: the roster's name for it, a convoy's numbered by its lane. */
export function objectiveName(sim, s) {
  if (s === sim.courier) return COURIER_NAME;
  if (s === sim.station) return STATION_NAME;
  if (s.shuttle) return SHUTTLE_NAME;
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
  const rows = sim.wing.filter((w) => w.alive).map((w) => row(w, w.callsign, w.beacon ? left : aidWord(w, sim) ?? (goingIn(w, sim) ? GOING_IN : null)));
  for (const f of sim.freighters) {
    if (!f.alive) continue;
    if (f.shuttle) rows.push(row(f, SHUTTLE_NAME, SHUTTLE_SAYS[f.shuttle.state]));
    else if (f.convoy === undefined) rows.push(row(f, objectiveName(sim, f), `${Math.ceil(f.left)} S`));
    else rows.push(row(f, objectiveName(sim, f), `${Math.round(100 * Math.min(1, Math.max(0, progressOf(sim.mission.route, f.convoy, f.flight.position))))}%`));
  }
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
 * a shield network's relay and a radar have their own markers.
 */
export function scanMark(e) {
  if (!e.alive || riding(e) || e.objective || e.relay || e.caller) return null;
  return e.hidden ? 'hidden' : 'shown';
}

const COURIER_RING = 18; // px: an intercept's courier's mark is a ring this big with a tick at each quarter…
const COURIER_TICKS = 'M0-24V-34M0 24V34M-24 0H-34M24 0H34';
const COURIER_LABEL_Y = 52; // …its label under it…
const COURIER_ARROW = '0,-18 13,13 0,6 -13,13'; // …and its edge arrow half as big again as an enemy's
const ACE_LABEL_Y = 28; // an ace's name sits this far under its marker (and its kit line under that)
const UNDER_LABEL = 14; // what a named pilot is to you (pilotMarks `under`), this far under their name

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
 * A roster card for row `row` (rosterRows' or foeRows') in `parent`: its name and the seconds left beside its hull bar
 * (a thin shield line over it) on one line; under them its tag and its kit as chips (a short name, or a module's icon
 * with a flares module's throws), each chip titled in full. The card's title and aria-label say it all in words. A plain
 * ship's card is its one line. Returns the parts drawn each frame.
 */
export function rosterCard(parent, row) {
  const card = el('div', 'roster-card', parent);
  const said = [row.callsign ?? row.name, row.callsign && row.name, row.kit || row.tag].filter(Boolean).join(' · ');
  card.setAttribute('title', said);
  card.setAttribute('role', 'group');
  card.setAttribute('aria-label', said);
  el('span', 'roster-name', card, row.callsign ?? row.name);
  const track = el('span', 'roster-track', card);
  const ui = { line: card, shield: el('i', 'roster-shield', track), hull: el('i', 'roster-hull', track), left: el('span', 'roster-left', card), pips: null };
  if (row.tag) el('span', 'roster-tag', card, row.tag);
  if (row.chips.length > 0) {
    const kit = el('span', 'roster-kit', card);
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

/** A voice line's node: its speaker's side mark and callsign (a rival of yours starred), then the words. */
function voiceNode(line) {
  const node = document.createElement('div');
  node.className = `voice ${line.foe ? 'foe' : 'friend'}${line.echo ? ' echo' : ''}`;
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

/** A gauge's number: a part left rounds up, so a sliver of hull still shows, but floating-point noise over a whole one does not. */
export const gaugeText = (v) => String(Math.ceil(v - 1e-9));

/** A gauge; returns what sets it to `v` of `max`. While `acid` clings to you its tag stands over its name (the shield's: it is not refilling). */
function gauge(parent, label, cls) {
  const row = el('div', `gauge ${cls}`, parent);
  el('span', 'gauge-label', row, label);
  const track = el('div', 'gauge-track', row);
  const fill = el('div', 'gauge-fill', track);
  const value = el('span', 'gauge-value', row, '100');
  el('span', 'gauge-acid', row, 'ACID');
  return (v, max, acid = false) => {
    const t = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
    fill.style.transform = `scaleX(${t})`;
    setText(value, gaugeText(v));
    row.classList.toggle('low', t < 0.25);
    row.classList.toggle('acid', acid);
  };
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

/** The warning under the reticle while a Tether's tractor holds you (see the world's stepTethers), or ''. */
export function tractorWarning(sim) {
  for (const e of sim.enemies) if (e.alive && e.ai?.held === sim.player) return 'TRACTOR LOCK · BOOST TO BREAK FREE';
  return '';
}

/** The warning under the reticle while you are in the way of a capital's broadside (see broadside.js): its lane glows round you, or its shell is on its way. '' otherwise. */
export function broadsideWarning(sim) {
  const p = sim.player;
  return p.alive && !p.landing && inLane(sim.capitals, p.flight.position, p.radius) ? 'BROADSIDE' : '';
}

/** Seconds to impact inside which a missile homing on the player is urgent: its marker and the warning quicken. */
export const MISSILE_URGENT = 1;
/** The most missiles homing on the player that get a marker or an edge arrow, the soonest first. */
export const MISSILE_MARKS = 8;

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

/** The missile warning under LOCK for `incoming` (see incomingMissiles): MISSILE, or MINE where the soonest is a mine hunting you, ×n with several of either, the soonest one's time to impact; '' with none. */
export function missileWarning(incoming) {
  if (incoming.length === 0) return '';
  const count = incoming.length > 1 ? ` ×${incoming.length}` : '';
  const { missile, eta } = incoming[0];
  return `${missile.kind === 'mine' ? 'MINE' : 'MISSILE'}${count}${eta === Infinity ? '' : ` ${eta.toFixed(1)}s`}`;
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
const WHY_WORDS = Object.freeze({ shield: 'SHIELDED', door: 'DOOR SHUT', jammed: 'JAMMED', domed: 'DOMED', sealed: 'SEALED', far: 'TOO FAR',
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
 * markers name them already), then its ward line (see wardLine), then what to know of your shot at it (see WHY_WORDS);
 * never its kit, which the right roster shows. '' for a plain, unwarded ship in reach, or none.
 */
export function targetLine(ship, sim) {
  const plate = ship?.kit && !ship.ace && !ship.pilot ? `ELITE ${encounterName(ship.role).toUpperCase()}` : '';
  return [plate, wardLine(ship, sim), WHY_WORDS[sim.player?.why]].filter(Boolean).join(' · ');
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
  return sim.enemies.filter((e) => e.alive && e.pilot).slice(0, PILOT_MARKS).map((e) => {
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
 * The most enemy cards a window `height` pixels tall has room for between the score and the bay: FOE_ROSTER_MAX, three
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
 * null on any other sector or leg, and once the ship is destroyed.
 */
export function descentMark(sim) {
  return sim.stage === 'space' && sim.player.alive ? { open: sim.phase === 'descend' } : null;
}

/** The top-left status line: the sector's number, its place and its own seed. */
export function runLabel(sim) {
  return `SECTOR ${sim.sector} · ${placeLabel(sim)} · SEED ${sim.seed}`;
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
  if (sim.snare && sim.phase === 'wave') return `CLAWS ${3 - sim.snare.whole}/3`;
  switch (sim.phase) {
    case 'arrive': return arrivalGoal(sim);
    case 'wave': case 'breather': {
      const last = sim.waveIndex === sim.waveTotal - 1;
      const elite = sim.twist === 'elite' && last ? 'ELITE ' : '', final = sim.finale && last ? 'FINAL ' : ''; // a boss-less sector's final wave
      return `${elite}${final}WAVE ${sim.waveIndex + 1}/${sim.waveTotal}${sim.stage === 'space' ? ' · THEN DESCEND' : ''}`;
    }
    case 'boss': return 'BOSS';
    case 'formup': return `FORM UP · THEIR SQUADRON IN ${clock(sim.phaseTimer)}`;
    case 'duel': return sim.duel.over ? DUEL_ENDS[sim.duel.over] : `BREAK THEIR SQUADRON · ${theirsIn(sim.duel)} LEFT`;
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
      if (!m.done) return `ESCORT · ${m.saved}/${m.total} THROUGH · ${Math.round(100 * m.progress)}%`;
      return `${m.won ? `CONVOY THROUGH ${m.saved}/${m.total}` : 'CONVOY LOST'} · CLEAR THE ATTACKERS`;
    }
    case 'defend': {
      const m = sim.mission;
      if (!m.done) return `DEFEND · ${clock(m.left)} · STATION ${Math.round(100 * stationHealth(sim.station))}%`;
      return `${m.won ? 'STATION HELD' : 'STATION LOST'} · CLEAR THE ATTACKERS`;
    }
    case 'intercept': {
      const m = sim.mission;
      if (m.done) return `${m.won ? 'COURIER DOWN' : 'COURIER ESCAPED'} · CLEAR THE ESCORT`;
      return `INTERCEPT · ${clock(m.left)}${m.charging ? ' · CHARGING ITS JUMP' : ''} · COURIER ${Math.round(100 * healthOf(sim.courier))}%`;
    }
    case 'gate': return sim.gate?.breakOff ? 'LEAVE BY THE BREAK OFF HOLE' : sim.gate?.hole ? 'WARP HOLE OPEN' : 'GATE OPEN';
    case 'descend': return `DESCEND · ${homeGround(sim.territory, sim.ship.side) ? 'DEFEND THE NESTS' : 'DESTROY THE GROUND TARGETS'}`;
    case 'surface': {
      const p = sim.player, o = sim.objective, { x, y, z } = p.flight.position;
      if (!p.alive) return '';
      const alt = `ALT ${Math.round(y - sim.terrain.surfaceAt(x, z))}`;
      if (sim.stage === 'surface' && sim.endsOnSurface) {
        if (sim.terrain.ceiling - y < CEILING_WARN) return 'CEILING · IT TURNS YOU BACK';
      } else if (sim.stage === 'surface') {
        if (!o || o.done) return `CLIMB TO ORBIT · ${alt}`;
        if (sim.terrain.ceiling - y < CEILING_WARN) return 'OBJECTIVE UNFINISHED · CLIMB TO LEAVE ANYWAY';
      }
      if (sim.landing && !o.done) return LANDING_GOAL;
      return o ? `TARGETS ${o.total - o.left}/${o.total} · ${alt}` : alt;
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
  return run === null ? `THE RING RUN · FOLLOW THE LIGHT · ${done}` : `THE RING RUN · ${done}${jump === null ? '' : ` · ${clock(run)}`}`;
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

/** A raid mark's label: its line's height in a window's keeping clear (its type as wide as a name's, LABEL_CHAR), how far it steps to get clear, and how many times. */
const RAID_LINE = 16, RAID_STEP = 18, RAID_TRIES = 24;
/** A mark's second line stands this far under its first. */
const SUB_LINE = 15;
/** A mark's label box: as wide as its longer line, as high as its lines. */
const labelWide = (m) => Math.max(m.text.length, m.sub?.length ?? 0) * LABEL_CHAR + 8;
const labelHigh = (m) => RAID_LINE + (m.sub ? SUB_LINE : 0);
/** A fleet battle's two hull bars across the top, in size, and how far down they and the status lines under them reach. */
const BARS_WIDE = 740, BARS_HIGH = 70, STATUS_UNDER_BARS = 140;
/** A card of the enemy's roster, in height with the gap under it. */
const FOE_CARD_HIGH = 58;
/** A raid's arrows stand this far apart along the edge. */
const ARROW_APART = 24;
/** A raid's arrow stands this far in from the window's edge. */
const EDGE_INSET = 40;

/**
 * Where the HUD's own words and gauges stand in a `width` × `height` window, which the marks' labels and arrows stay
 * clear of: the goal line and its steps, the radar and gauges, the kit, and, while one is up (`card`), the centre card.
 */
export function markKeepOuts(width, height, card, foes = 0, bars = false) {
  const out = [
    { x: 0, y: 0, w: Math.min(width, 700), h: bars ? STATUS_UNDER_BARS : 100 },
    { x: width - 200, y: 0, w: 200, h: 90 }, // the score and combo
    { x: width / 2 - 60, y: height / 2 - 40, w: 120, h: 90 }, // the reticle and your heading
    { x: 0, y: height - 290, w: 420, h: 290 },
    { x: width - 290, y: height - 130, w: 290, h: 130 },
  ];
  if (foes) out.push({ x: width - 270, y: 150, w: 270, h: foes * FOE_CARD_HIGH }); // the enemy's roster
  if (bars) out.push({ x: (width - BARS_WIDE) / 2, y: 0, w: BARS_WIDE, h: BARS_HIGH });
  if (card) out.push({ card: true, x: width / 2 - 280, y: (bars ? Math.max(height * 0.15, 140) : height * 0.15) - 4, w: 560, h: 110 });
  return out;
}

const meets = (ax, ay, aw, ah, b) => ax < b.x + b.w && ax + aw > b.x && ay < b.y + b.h && ay + ah > b.y;

/**
 * Lay the first `n` of `marks` out in a `width` × `height` window, clear of `keep` and of one another. Each is `{ x, y,
 * seen (its part is in view), half (its bracket's half size), text }`; a seen one's label goes under its bracket, else
 * over it, else further off; one out of view gets an arrow at the edge (`ax`, `ay`, turned `turn` degrees) with its
 * label inward of it. A label may have a second line, `sub`. Writes `lx`, `ly` (the label's middle and first baseline)
 * and returns `marks`.
 */
export function layoutMarks(marks, n, width, height, keep) {
  const cx = width / 2, cy = height / 2;
  for (let i = 0; i < n; i++) {
    const m = marks[i], w = labelWide(m), high = labelHigh(m);
    let x = m.x, y = m.y + m.half + 14, other = m.y - m.half - 8 - (high - RAID_LINE), step = RAID_STEP;
    if (!m.seen) {
      const angle = Math.atan2(m.y - cy, m.x - cx), cos = Math.cos(angle), sin = Math.sin(angle);
      const k = Math.min((cx - EDGE_INSET) / Math.abs(cos || 1e-6), (cy - EDGE_INSET) / Math.abs(sin || 1e-6));
      m.ax = cx + cos * k;
      m.ay = cy + sin * k;
      for (const r of keep) if (meets(m.ax - 10, m.ay - 10, 20, 20, r)) m.ay = r.y + r.h / 2 < cy ? r.y + r.h + 12 : r.y - 12;
      const upright = Math.abs(m.ax - cx) > cx - EDGE_INSET - 1; // on a side edge: it steps up or down it, else along the top or foot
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
      y = m.ay - sin * 24 + 4 - (sin > 0 ? high - RAID_LINE : 0);
      other = y;
      step = m.ay < cy ? RAID_STEP : -RAID_STEP; // away from its edge
    }
    x = Math.max(w / 2 + 4, Math.min(width - w / 2 - 4, x));
    const clear = (ly) => {
      const lx = x - w / 2, top = ly - 12;
      if (top < 0 || top + high > height) return false;
      for (const r of keep) if (meets(lx, top, w, high, r)) return false;
      for (let j = 0; j < i; j++) {
        const o = marks[j], ow = labelWide(o);
        if (meets(lx, top, w, high, { x: o.lx - ow / 2, y: o.ly - 12, w: ow, h: labelHigh(o) })) return false;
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
 * whether a guard (a hangar bay, a vent, a node, a pylon or a gland) still armours it, whether heavy fire has hardened
 * its hull and the seconds a phase mark has it sealed for (see staying.js; 0: it is not), whether it is a leviathan in its frenzy, the hull shares where its phases
 * change, and while it is split into shards (see shatter.js) the share of its fuse left (null while it is whole).
 */
export function bossBar(sim) {
  const b = sim.boss, c = sim.courier;
  if (!b?.alive && c?.alive) { // an intercept's courier (see intercept.js) is marked in the boss's place
    const d = c.dmg;
    return { name: 'COURIER', hull: d.hull / d.hullMax, shield: d.shieldMax > 0 ? d.shield / d.shieldMax : 0, armored: false, hardened: false, sealed: 0, frenzied: false, marks: [], fuse: null };
  }
  if (!b?.alive) return null;
  const d = b.dmg;
  return {
    name: BOSS_NAMES[b.role],
    hull: d.hull / d.hullMax,
    shield: d.shieldMax > 0 ? d.shield / d.shieldMax : 0,
    armored: b.parts.some((p) => p.alive && ROLE_STATS[p.role].guard),
    hardened: d.staying.hard && !b.split, // its shards, which never do, are all there is to hit
    sealed: d.staying.seal,
    frenzied: b.role === 'leviathan' && b.ai.frenzied,
    marks: BOSS_PHASES[b.role].slice(1).map((p) => p.at),
    fuse: b.split ? b.split.timer / ROLE_STATS[b.role].shatter.fuse : null,
  };
}

/** What a boss's bar (`bar`, from bossBar) says after its name: ARMORED, FRENZIED (a leviathan with no nodes left), and HARDENED or, over it, SEALED and its whole seconds left; '' for none. */
export function bossTags(bar) {
  const braced = bar.sealed > 0 ? `SEALED ${Math.ceil(bar.sealed)}` : bar.hardened ? 'HARDENED' : '';
  return [bar.armored ? 'ARMORED' : '', bar.frenzied ? 'FRENZIED' : '', braced].filter(Boolean).join(' · ');
}

/**
 * A fleet battle's two hull bars (see the sim's battleStatus), or null with none: `ours` and `theirs`, each its
 * capital's name (its side's and its design's), its `hull` share, its `state`: its hull's percent (never 0% while
 * the bar stands), CRIPPLED, its exposed core's seconds left, or BREAKING UP, its `guns`' strength (times their base,
 * see battle.js gunScale), how many of its parts are `standing`, and the `repair` its crews are at ('' with none).
 */
export function battleBars(sim, s = sim.battleStatus?.()) {
  if (!s) return null;
  const bar = (c) => {
    const state = c.breaking ? 'BREAKING UP'
      : c.core !== null ? `CORE EXPOSED · ${Math.ceil(c.core)}s`
        : `${c.crippled ? 'CRIPPLED · ' : ''}${Math.max(c.hp > 0 ? 1 : 0, Math.round((100 * c.hp) / c.max))}%`;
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
 * A fleet battle's ships marked by their jobs: the ones on their runs at a capital's parts, and each side's own warship.
 * Nearest first, at most JOB_MARKS: each `{ ship, ours, word, arrow }`, `ours` when it flies for your side, `arrow` when
 * it gets one at the edge out of view (a breaker or a raider at your capital).
 */
export function jobMarks(sim) {
  const me = sim.player.flight.position, out = [];
  for (const e of sim.enemies) {
    if (!e.task || !e.alive || e.dock) continue;
    const { kind } = e.task, run = e.ai.quarry?.mount?.host === e.bomber && RUN_WORDS[kind], word = run || NAVY_WORDS[e.role], ours = e.friendly === true;
    if (word) out.push({ ship: e, ours, word, arrow: Boolean(run) && kind !== 'bomb' && !ours, d: e.flight.position.distanceToSquared(me) });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, JOB_MARKS);
}

/**
 * The wrecks the Bloom is claiming (see the world's beginClaim), nearest first, at most WAKE_CAP (a sector's claims):
 * each `{ ship, left }`, its husk and the whole seconds left before it rises.
 */
export function wakingWrecks(sim) {
  const me = sim.player.flight.position;
  return sim.enemies
    .filter((e) => e.alive && e.role === 'husk')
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
 * burner while that stands.
 */
export function groundMark(sim, e, kind) {
  if (groundSettled(sim) && (e.nest || e.objective)) return false;
  const of = !e.alive || e.beside?.alive ? null : e.nest ? 'nest' : e.objective ? 'target' : e.relay ? 'relay' : e.caller ? 'radar' : null;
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
  if (kind === 'nest') return share < 1 ? `NEST ${Math.round(100 * share)}%` : `NEST ${Math.round(distance)}`;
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

/** Where edgeArrow last put an arrow, and the unit direction it points out from the screen centre (for a label beside it). */
const edgeAt = { x: 0, y: 0, cos: 0, sin: 0 };

/** Point `arrow` from the screen centre at screen point `s` (mirrored when behind), pinned inside the edge. */
function edgeArrow(arrow, s, cx, cy) {
  let dx = s.x - cx, dy = s.y - cy;
  if (!s.inFront) { dx = -dx; dy = -dy; }
  const ang = Math.atan2(dy, dx);
  const rx = cx - 40, ry = cy - 40;
  const k = Math.min(rx / Math.abs(Math.cos(ang) || 1e-6), ry / Math.abs(Math.sin(ang) || 1e-6));
  edgeAt.cos = Math.cos(ang); edgeAt.sin = Math.sin(ang);
  edgeAt.x = cx + edgeAt.cos * k; edgeAt.y = cy + edgeAt.sin * k;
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

/** Run `target`'s animation of class `cls` again. */
function restart(target, cls) {
  if (!target) return;
  target.classList.remove(cls);
  void target.offsetWidth; // restart the animation
  target.classList.add(cls);
}

/** A window this wide has the card narrow enough for the log to stand beside it (see the template's .flight-card). */
const CARD_BESIDE = 1200;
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
  const gateMark = svg('g', { class: 'gate-mark' }, overlay);
  svg('polygon', { points: '0,-11 11,0 0,11 -11,0' }, gateMark);
  const gateLabel = svg('text', { y: 26 }, gateMark);
  // The bay you are heading for on your side's capital (see bayLine): a bracket on its mouth, red when too fast.
  const bayMark = svg('rect', { class: 'bay-mark', x: -14, y: -14, width: 28, height: 28 }, overlay);
  const gateArrow = svg('polygon', { class: 'arrow arrow-gate', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  const planetMark = svg('g', { class: 'planet-mark' }, overlay);
  svg('circle', { r: 12 }, planetMark);
  const planetLabel = svg('text', { y: 28 }, planetMark);
  const planetArrow = svg('polygon', { class: 'arrow arrow-target', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  const planetAt = new THREE.Vector3();
  const targetMarks = Array.from({ length: TARGET_MARKERS }, () => {
    const mark = svg('g', { class: 'target-mark' }, overlay);
    svg('polygon', { points: '0,-8 8,0 0,8 -8,0' }, mark);
    return { mark, label: svg('text', { y: 22 }, mark), arrow: svg('polygon', { class: 'arrow arrow-target', points: '0,-9 7,7 0,3 -7,7' }, overlay) };
  });
  // A fighter making for its bay: a chevron pointing up over it with DOCKING under it, in view only.
  const dockMarks = Array.from({ length: DOCK_MARKS }, () => {
    const mark = svg('g', { class: 'dock-mark' }, overlay);
    svg('polyline', { points: '-7,3 0,-4 7,3' }, mark);
    svg('text', { y: 16 }, mark).textContent = 'DOCKING';
    return mark;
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
    const keep = n > 0 ? markKeepOuts(width, height, messages.centre !== null, foeState.ui.length, next !== null) : null, card = keep && messages.centre !== null ? keep.find((r) => r.card) : null;
    if (keep && logTop < height) keep.push({ x: 0, y: logTop, w: 420, h: height - logTop });
    if (keep) layoutMarks(laid, n, width, height, keep);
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
    return { mark, label: svg('text', { y: 17 }, mark), arrow: svg('polygon', { class: 'arrow arrow-job', points: '0,-9 7,6 -7,6' }, overlay) };
  });
  // A wreck the Bloom is claiming: a ring over its growth with WAKING and its seconds left under it, in view only (its
  // edge arrow warns out of view, see dangerous).
  const wakeMarks = Array.from({ length: WAKE_CAP }, () => {
    const mark = svg('g', { class: 'wake-mark' }, overlay);
    svg('circle', { r: 10 }, mark);
    return { mark, label: svg('text', { y: 24 }, mark) };
  });
  // A bounty's ace: a doubled red diamond with its rank and name in view (the name in its side's mark), a red edge
  // arrow out of it.
  const aceMark = svg('g', { class: 'ace-mark' }, overlay);
  svg('polygon', { points: '0,-13 13,0 0,13 -13,0' }, aceMark);
  svg('polygon', { points: '0,-8 8,0 0,8 -8,0' }, aceMark);
  const aceLabel = svg('text', { y: ACE_LABEL_Y }, aceMark);
  const aceArrow = svg('polygon', { class: 'arrow arrow-ace', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  // Each named pilot flying: an open red diamond with their callsign in view (in their side's mark), what they are to
  // you under it, a red edge arrow out of it, at any range.
  const pilotEls = Array.from({ length: PILOT_MARKS }, () => {
    const mark = svg('g', { class: 'pilot-mark' }, overlay);
    svg('polygon', { points: '0,-12 12,0 0,12 -12,0' }, mark);
    return { mark, label: svg('text', { y: ACE_LABEL_Y }, mark), under: svg('text', { y: ACE_LABEL_Y + UNDER_LABEL }, mark), arrow: svg('polygon', { class: 'arrow arrow-ace', points: '0,-11 8,8 0,4 -8,8' }, overlay) };
  });
  // Whoever is on a squadmate who has called for help: as a named pilot's, `ON KITE` under it.
  const helpMark = svg('g', { class: 'pilot-mark' }, overlay);
  svg('polygon', { points: '0,-12 12,0 0,12 -12,0' }, helpMark);
  const helpLabel = svg('text', { y: ACE_LABEL_Y }, helpMark);
  const helpArrow = svg('polygon', { class: 'arrow arrow-ace', points: '0,-11 8,8 0,4 -8,8' }, overlay);
  // An enemy seeker or swarm locking you: a red chevron over it in view, a red edge arrow out of it.
  const lockChevron = svg('polygon', { class: 'lock-chevron', points: '-10,-6 0,4 10,-6 10,0 0,10 -10,0' }, overlay);
  const lockArrow = svg('polygon', { class: 'arrow arrow-lock', points: '0,-11 8,8 0,4 -8,8' }, overlay);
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
      mark, second, label: svg('text', { y: -10 }, mark),
      arrow: svg('polygon', { class: 'arrow arrow-ally', points: '0,-9 7,7 0,3 -7,7' }, overlay),
    };
  });
  // Each downed mate's pod (see sim/rescue.js): a ring with a cross in it in view, their callsign and how far under it.
  const podMarks = Array.from({ length: MAX_WING + 1 }, () => { // your four places' mates, and one hired after them
    const mark = svg('g', { class: 'pod-mark' }, overlay);
    svg('path', { d: 'M-9 0A9 9 0 1 0 9 0A9 9 0 1 0 -9 0M-4 0H4M0 -4V4' }, mark);
    return { mark, label: svg('text', { y: 24 }, mark) };
  });
  // The names over ships drawn this frame, for declutter: each its text element, screen box and distance from you.
  const names = [];
  const named = (label, text, x, y, distance) => names.push({ label, box: labelBox(text, x, y), distance });
  /** An enemy's name over its marker, `distance` from you: dimmed far (labelAlpha), and put up for declutter. */
  const foeName = (label, text, x, y, distance) => {
    label.style.opacity = labelAlpha(distance).toFixed(2);
    named(label, text, x, y, distance);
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

  const gauges = el('div', 'gauges', root);
  const shield = gauge(gauges, 'SHIELD', 'g-shield');
  const hull = gauge(gauges, 'HULL', 'g-hull');
  const boost = gauge(gauges, 'BOOST', 'g-boost');
  const darkRow = el('div', 'gauge g-dark', gauges); // the Nightjar's, under the boost's
  const darkLabel = el('span', 'gauge-label', darkRow), darkFill = el('div', 'gauge-fill', el('div', 'gauge-track', darkRow));
  const darkLeft = el('span', 'gauge-value', darkRow);
  function updateDark(sim) {
    const mark = darkMark(sim);
    setHidden(darkRow, !mark);
    if (!mark) return;
    setAttr(darkRow, 'data-state', mark.state);
    setText(darkLabel, mark.label);
    setText(darkLeft, mark.left === null ? '' : moduleTime(mark.left));
    darkFill.style.transform = `scaleX(${mark.share.toFixed(3)})`;
  }
  const radar = createRadar(gauges); // above the gauges, rising with them
  const blips = createBlips();
  const links = createLinks();
  let blinkIds = [], blinkUntil = -Infinity; // the ships whose objective markers blink, until this sim time (see blinkTarget)

  // Top centre while a boss lives: its name, its tags (see bossTags), the hull bar with a shield line and the phase marks, and
  // while it is split into shards a thin strip under it that empties as its fuse runs down.
  const bossEl = el('div', 'boss', root);
  const bossHead = el('div', 'boss-head', bossEl);
  const bossName = el('span', 'boss-name', bossHead);
  const bossTagRow = el('span', 'boss-tags', bossHead);
  const bossNote = el('span', 'boss-note', bossTagRow); // what a new phase changes, for a while
  const bossTag = el('span', 'boss-tag', bossTagRow);
  const bossTrack = el('div', 'boss-track', bossEl);
  const bossShield = el('div', 'boss-shield', bossTrack);
  const bossHull = el('div', 'boss-hull', bossTrack);
  const bossFuse = el('div', 'boss-fuse', bossEl);
  const bossFuseFill = el('div', 'boss-fuse-fill', bossFuse);
  let bossMarks = null;
  bossEl.hidden = true;
  // Top centre through a fleet battle (see battleBars): your capital's hull bar on the left, the rival's on the right,
  // each with its name and state over it.
  const battleEl = el('div', 'battle', root);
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

  const status = el('div', 'status', root);
  const sector = el('div', 'status-sector', status);
  const phase = el('div', 'status-phase', status);
  const stepsEl = el('div', 'status-steps', status); // a capital raid's section's steps, under its goal (see raidSteps)
  const stepEls = [0, 1, 2].map(() => el('span', 'status-step', stepsEl));
  stepsEl.hidden = true;
  const twist = el('div', 'status-twist', status);
  const callsEl = el('div', 'status-calls', status);
  const bayEl = el('div', 'status-bay', status);
  // Top right: the score, the combo with the bar that drains over its window, and FPS.
  const board = el('div', 'board', root);
  const score = el('div', 'score', board, '0');
  const comboRow = el('div', 'combo', board);
  const comboEl = el('span', 'combo-text', comboRow);
  const comboFill = el('span', 'combo-fill', el('span', 'combo-bar', comboRow));
  const lowEl = el('div', 'low-flight', board, 'LOW FLIGHT');
  const fpsEl = el('div', 'fps', board, '-- FPS');
  const probeEl = el('div', 'probe', board);
  probeEl.hidden = true;
  const debugEl = el('div', 'debug-note', board); // the debug keys' own line
  // The centre's card (see messages.js): a small line over, the head, a line under.
  const card = el('div', 'flight-card', root);
  const cardOver = el('div', 'flight-card-over', card);
  const cardHead = el('div', 'flight-card-head', card);
  const cardUnder = el('div', 'flight-card-under', card);
  card.hidden = true;
  const live = el('div', 'sr-only', root); // the one line read out in flight
  live.setAttribute('aria-live', 'polite');
  const noticeEl = el('div', 'lock-notice', root);
  const hintEl = el('div', 'steer-hint', root);
  const warnings = el('div', 'warnings', root); // under the reticle: LOCK, MISSILE under it, a Tether's TRACTOR LOCK and BROADSIDE
  const lockWarnEl = el('div', 'lock-warn', warnings);
  const missileWarnEl = el('div', 'missile-warn', warnings);
  const tractorWarnEl = el('div', 'lock-warn', warnings);
  const broadsideWarnEl = el('div', 'lock-warn', warnings);
  const latchWarnEl = el('div', 'lock-warn', warnings);
  const launchWarnEl = el('div', 'launch-warn', warnings);
  const noteWarns = el('div', 'reticle-notes', warnings); // the timed ones: shields, a dome's first hit, a refusal
  const cloakTint = el('div', 'cloak-tint', root);
  const scanRing = el('div', 'scan-ring', root); // a scanner pulse's sweep, replayed on each use
  const ionStatic = el('div', 'ion-static', root);
  const notice = noticeClock(NOTICE_SECONDS);
  const messages = createBoard();
  let drawn = -1, spoken = 0, debugLeft = 0, shownWidth = 0, shownHeight = 0, shownLines = -1, shownRoster = null, logTop = Infinity; // where the log (and the roster under it) starts, for the marks

  // The log, standing on the left column over the roster without widening it: news over the pilots' voices.
  const log = el('div', 'log', gauges);
  const newsBox = el('div', 'log-news', log), voiceBox = el('div', 'log-voices', log);
  const newsShown = new Map(), voiceShown = new Map(), voiceLines = [];
  const drawLog = () => {
    showLines(newsBox, messages.news, newsShown, (l) => textNode('news', l), (node, l) => {
      if (node.textContent !== l.text) node.textContent = l.text;
      node.dataset.tone = l.tone;
    });
    voiceLines.length = 0;
    for (const block of messages.voices) for (const l of block.lines) voiceLines.push(l);
    showLines(voiceBox, voiceLines, voiceShown, voiceNode);
  };

  // Left edge, while a wing is out: a card per wingman (see rosterCard), its callsign, hull-and-shield bar, a beacon's
  // seconds left, and an elite's tag and kit as chips. It tops the left column (its CSS order), above the radar and the
  // gauges, so the three stack and never overlap.
  const roster = el('div', 'roster', gauges);
  roster.hidden = true;
  // Right edge, under the score, while the enemy has kitted or named ships out: a card each (see foeRows), mirrored, in
  // the enemy's side mark.
  const foes = el('div', 'roster foes', root);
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

  // Bottom right: the consumables beside the modules, above the secondary panel. Rows are rebuilt only when the set changes.
  const bay = el('div', 'bay', root);
  const kitNotes = el('div', 'kit-notes', bay), kitShown = new Map(), reticleShown = new Map();
  const kitRow = el('div', 'kit-row', bay);
  const supplyBar = el('div', 'supplies', kitRow);
  const moduleBar = el('div', 'modules', kitRow);
  const packBar = el('div', 'pack', kitRow);
  packBar.title = 'DRONES';
  let packUi = [];
  const volleyBar = el('div', 'volley', kitRow);
  volleyBar.title = 'BROADSIDE';
  const volleyUi = [el('i', 'volley-pip', volleyBar), el('i', 'volley-pip', volleyBar)];
  function updateVolley(sim) {
    const loads = volleyPips(sim);
    setHidden(volleyBar, !loads);
    loads?.forEach((load, i) => {
      volleyUi[i].classList.toggle('on', load >= 1);
      volleyUi[i].style.setProperty('--built', load.toFixed(2));
    });
  }
  const rackBar = el('div', 'rack', kitRow);
  rackBar.title = 'STOLEN GUNS';
  let rackUi = [];
  function updateRack(sim) {
    const marks = rackMarks(sim);
    setHidden(rackBar, !marks);
    if (!marks) return;
    if (rackUi.length !== marks.guns.length) {
      rackBar.replaceChildren();
      rackUi = marks.guns.map(() => el('i', 'rack-mark', rackBar));
    }
    rackBar.classList.toggle('eating', marks.eating);
    marks.guns.forEach((kind, i) => { if (rackUi[i].dataset.gun !== (kind ?? '')) rackUi[i].dataset.gun = kind ?? ''; });
  }
  function updatePack(sim) {
    const rows = packPips(sim);
    setHidden(packBar, !rows);
    if (!rows) return;
    if (packUi.length !== rows.out.length) {
      packBar.replaceChildren();
      packUi = rows.out.map(() => el('i', 'pack-pip', packBar));
    }
    const building = rows.out.indexOf(false); // the bay builds the first lost
    rows.out.forEach((out, i) => {
      packUi[i].classList.toggle('on', out);
      packUi[i].style.setProperty('--built', i === building ? rows.next.toFixed(2) : '0');
    });
  }
  const warmRow = el('div', 'warm-row', bay); // the beam carbine's warmth, over the secondaries
  el('span', 'sec-name', warmRow, 'BEAM');
  const warmFill = el('span', 'sec-fill', el('span', 'sec-bar', warmRow));
  function updateWarmth(player) {
    const warm = warmthOf(player);
    setHidden(warmRow, warm === null);
    if (warm !== null) warmFill.style.transform = `scaleX(${warm.toFixed(3)})`;
  }
  const panel = el('div', 'secondaries', bay);
  let shownLayout = '';
  let panelRows = [];
  function updatePanel(player) {
    const rows = secondaryRows(player);
    const layout = panelLayout(rows);
    if (layout !== shownLayout) {
      shownLayout = layout;
      panel.replaceChildren();
      panelRows = rows.map((r) => {
        const row = el('div', 'sec-row', panel);
        el('span', 'sec-key', row, r.key);
        el('span', 'sec-name', row, r.name);
        const pips = el('span', 'sec-pips', row);
        const pipEls = Array.from({ length: r.max }, () => el('span', 'sec-pip', pips));
        const bar = el('span', 'sec-bar', row);
        return { row, pipEls, fill: el('span', 'sec-fill', bar) };
      });
    }
    rows.forEach((r, i) => {
      const ui = panelRows[i];
      ui.row.classList.toggle('selected', r.selected);
      ui.pipEls.forEach((pip, k) => pip.classList.toggle('on', k < r.charges));
      ui.fill.style.transform = `scaleX(${r.recharge.toFixed(3)})`;
      ui.row.classList.toggle('empty', r.charges === 0);
    });
  }

  let shownModules = '';
  let moduleUi = [];
  function updateModules(player) {
    const rows = moduleRows(player);
    const layout = moduleLayout(rows);
    if (layout !== shownModules) {
      shownModules = layout;
      moduleBar.replaceChildren();
      moduleUi = rows.map((r) => {
        const cell = el('div', 'mod', moduleBar);
        cell.title = r.name;
        el('span', 'mod-key', cell, r.key);
        const dial = el('span', 'mod-dial', cell);
        const icon = svg('svg', { class: 'mod-icon', viewBox: '0 0 16 16' }, dial);
        svg('path', { d: MODULE_ICONS[r.id] }, icon);
        return { cell, dial, time: el('span', 'mod-time', cell) };
      });
    }
    rows.forEach((r, i) => {
      const ui = moduleUi[i];
      setAttr(ui.cell, 'data-state', r.state);
      ui.dial.style.setProperty('--sweep', r.sweep.toFixed(3));
      setText(ui.time, r.state === 'ready' ? '' : moduleTime(r.left));
    });
  }

  let shownSupplies = '';
  let supplyUi = [];
  let supplyNext = null;
  function updateSupplies(player, side) {
    const rows = consumableRows(player, side);
    const layout = consumableLayout(rows);
    if (layout !== shownSupplies) {
      shownSupplies = layout;
      supplyBar.replaceChildren();
      supplyUi = rows.map((r) => {
        const cell = el('div', 'supply', supplyBar);
        cell.title = r.name;
        const dial = el('span', 'supply-dial', cell);
        const icon = svg('svg', { class: 'supply-icon', viewBox: '0 0 16 16' }, dial);
        svg('path', { d: CONSUMABLE_ICONS[r.id] }, icon);
        return { cell, count: el('span', 'supply-count', cell) };
      });
      supplyNext = rows.length > 1 ? el('span', 'supply-next', supplyBar) : null;
    }
    if (supplyNext) {
      setHidden(supplyNext, rows.filter((r) => !r.out).length < 2); // the next key switches, when there is a choice
      const next = keyText('nextConsumable'); // read each frame: a rebind changes no layout here
      setText(supplyNext, next);
    }
    const use = keyText('useConsumable');
    rows.forEach((r, i) => {
      const ui = supplyUi[i];
      ui.cell.classList.toggle('selected', r.selected);
      ui.cell.classList.toggle('out', r.out);
      setAttr(ui.cell, 'data-key', r.selected ? use : '');
      setText(ui.count, `×${r.count}`);
    });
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
      card.dataset.style = c.style;
      card.style.setProperty('--mark', c.mark?.css ?? 'var(--ink)');
      cardOver.textContent = c.over ? `${c.mark ? `${SHAPE_GLYPHS[c.mark.shape]} ` : ''}${c.over}` : '';
      cardHead.textContent = c.head;
      cardUnder.textContent = c.under ?? '';
    }
    drawLog();
    showLines(kitNotes, messages.kit, kitShown, (l) => textNode('kit-note', l), (node, l) => { if (node.textContent !== l.text) node.textContent = l.text; });
    const notes = messages.reticle.map((r) => ({ ...r, id: r.key }));
    showLines(noteWarns, notes, reticleShown, (l) => textNode('reticle-note', l), (node, l) => {
      if (node.textContent !== l.text) node.textContent = l.text;
      node.classList.toggle('calm', l.calm);
    });
    bossNote.textContent = messages.boss?.text ?? '';
  }

  /** The log's lines leave until it stands clear of the status lines and, on a window under 1200 wide, of the card. */
  function fit(width) {
    if (!log.getBoundingClientRect) return;
    let limit = status.getBoundingClientRect().bottom;
    if (width < CARD_BESIDE && !card.hidden) limit = Math.max(limit, card.getBoundingClientRect().bottom);
    fitLog(messages, () => log.getBoundingClientRect().top, limit + 6, drawLog);
    logTop = log.getBoundingClientRect().top; // empty, it is the roster's top: the log stands on it
  }

  const w = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const aimPoint = new THREE.Vector3();
  const inv = new THREE.Quaternion();

  return {
    /** Say a message in its homes (see messages.js messageFor), the one way in. */
    show(message) {
      messages.show(message);
      if (message?.reticle?.flash) restart(gauges.querySelector('.g-shield'), 'gauge-flash');
    },
    /** A close scatter kill gave the boost back: its gauge flashes. */
    boostRefill() {
      restart(gauges.querySelector('.g-boost'), 'gauge-refill'); // not gauge-flash, the shield's red warning
    },
    /** A debug key's word, small and dim under the FPS. */
    debug(text) {
      debugEl.textContent = text;
      debugLeft = DEBUG_TIME;
    },
    /** A new sector: nothing said in the last one carries over. */
    clear(sector) {
      messages.clear(sector);
      forgetBattle();
    },
    /** Blink the objective markers (or edge arrows) of the ships `ids` (one id, or a list) from sim time `now` for `seconds`. */
    blinkTarget(ids, seconds, now) {
      blinkIds = Array.isArray(ids) ? ids : [ids];
      blinkUntil = now + seconds;
    },
    /** The frame probe's line under the FPS, or null to hide it. */
    setProbe(text) {
      setHidden(probeEl, text === null);
      if (text !== null) setText(probeEl, text);
    },
    /** The atmosphere wash over the screen: heat at the edges, cloud in the middle, `level` 0 (none) to 1 (covered). */
    setEntry(level) {
      entry.style.opacity = level.toFixed(3);
    },
    /** A consumable was used: the consumables row flashes, and a scanner pulse sweeps its ring out from the ship. */
    consumableUsed(id) {
      restart(supplyBar, SUPPLY_FLASH);
      if (id === 'scanner') restart(scanRing, 'sweep');
    },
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
      shield(p.dmg.shield, p.dmg.shieldMax, p.acid > 0);
      hull(p.dmg.hull + p.dmg.flesh, p.dmg.hullMax + p.dmg.fleshMax); // a Bloom pilot's flesh is hull that heals (see sides.js)
      boost(p.flight.boost, sim.playerParams.boostMax);
      updateDark(sim);
      setText(sector, runLabel(sim));
      const battle = sim.battleStatus?.() ?? null; // once a frame: it looks over the fleets
      const raid = sim.phase === 'raid' ? sim.raidStatus() : null; // once a frame: it counts the fighters
      // A fleet battle's NEXT, until it is over; held through your death.
      const foe = battle && !battle.over ? sim.capitals.find((c) => c.battle && c.side !== sim.ship.side) : null;
      if (!foe) next = null;
      else if (p.alive) next = nextPart(foe, p.flight.position, next);
      const nextUp = next?.alive ? next : null;
      const job = nextUp && nextJob(nextUp);
      setText(phase, phaseLabel(sim, battle, raid, nextUp, job));
      const steps = sim.landing ? groundSteps(sim) : raidSteps(raid ?? job, sim.finisher);
      setHidden(stepsEl, steps.length === 0);
      stepEls.forEach((ui, i) => {
        setHidden(ui, !steps[i]);
        if (!steps[i]) return;
        setText(ui, steps[i].text);
        setAttr(ui, 'data-state', steps[i].state);
      });
      setText(twist, twistTag(sim));
      setText(callsEl, callsText(sim));
      const bay = bayLine(sim);
      setText(bayEl, bay.text);
      bayEl.classList.toggle('fast', bay.fast);
      setText(score, scoreText(sim.score));
      setText(comboEl, comboText(sim));
      comboRow.classList.toggle('on', sim.comboTimer > 0);
      comboFill.style.transform = `scaleX(${(sim.comboTimer / COMBO_WINDOW).toFixed(3)})`;
      lowEl.classList.toggle('on', sim.low?.on === true);
      setText(lockWarnEl, lockWarning(sim));
      setText(missileWarnEl, missileWarning(incoming));
      missileWarnEl.classList.toggle('urgent', incoming[0]?.urgent === true);
      setText(tractorWarnEl, tractorWarning(sim));
      setText(broadsideWarnEl, broadsideWarning(sim));
      setText(latchWarnEl, p.alive ? latchWarning(sim) : '');
      setText(launchWarnEl, p.alive ? launchWarning(sim) : '');
      setText(fpsEl, `${Math.round(fps)} FPS`);
      const bar = bossBar(sim);
      setHidden(bossEl, bar === null);
      if (bar) {
        if (!bossMarks) bossMarks = bar.marks.map((m) => { const k = el('i', 'boss-mark', bossTrack); k.style.left = `${m * 100}%`; return k; });
        setText(bossName, bar.name);
        const tags = bossTags(bar);
        setText(bossTag, tags);
        setHidden(bossTag, tags === '');
        bossEl.classList.toggle('sealed', bar.sealed > 0);
        bossHull.style.transform = `scaleX(${bar.hull.toFixed(4)})`;
        bossShield.style.transform = `scaleX(${bar.shield.toFixed(4)})`;
        setHidden(bossFuse, bar.fuse === null);
        if (bar.fuse !== null) bossFuseFill.style.transform = `scaleX(${bar.fuse.toFixed(4)})`;
      }
      const duel = duelBars(sim), bars = duel ?? battleBars(sim, battle);
      setHidden(battleEl, bars === null);
      battleEl.classList.toggle('duel', duel !== null);
      status.classList.toggle('under-duel', duel !== null);
      status.classList.toggle('under-bars', bars !== null); // the two hull bars stand where it would
      card.classList.toggle('under-bars', bars !== null);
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
          if (side.count.step(b.broadside, dt)) restart(side.broadside, 'changed'); // a part's fall, felt in the broadsides
          setText(side.broadside, side.count.text);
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
      noticeEl.classList.toggle('show', notice.step(said, dt));
      const hint = steerHint(input);
      setText(hintEl, hint);
      hintEl.classList.toggle('show', hint !== '');
      hintEl.style.top = `${steerHintTop(width, height)}px`;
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
      radar.update(blips, radarBlips(sim, me, incoming, blips), sidesPresent(sim), p.side, links, radarLinks(sim, me, links));
      const scanning = sim.scan > 0 && p.alive, warned = sim.aid?.warned?.ship ?? null;
      let shown = 0, scanned = 0;
      for (const e of sim.enemies) {
        const scan = scanning ? scanMark(e) : null;
        if (e === sim.courier || (!scan && (riding(e) || e.grounded || e.hidden || (e.objective && !groundSettled(sim)))) || shown >= arrows.length) continue; // the courier and a dropship have their own marks
        const arrow = arrows[shown++];
        const at = view.poseOf(e).position;
        const s = projectToScreen(at, camera, width, height);
        const seen = onScreen(s, width, height);
        if (!seen && (scan || at.distanceTo(me.position) < arrowRange(e)) && p.alive) {
          edgeArrow(arrow, s, cx, cy);
          arrow.style.display = '';
          tint(arrow, markOf(e, sim));
          arrow.classList.toggle('arrow-danger', dangerous(e));
          arrow.classList.toggle('arrow-warned', e === warned);
          arrow.classList.toggle('arrow-boss', e === sim.boss);
          arrow.classList.toggle('arrow-hidden', scan === 'hidden');
        } else {
          arrow.style.display = 'none';
        }
        if (scan && seen) {
          const ring = scanMarks[scanned++];
          setAttr(ring, 'cx', s.x); setAttr(ring, 'cy', s.y);
          ring.classList.toggle('hidden', scan === 'hidden');
          tint(ring, markOf(e, sim));
          ring.style.display = '';
        }
      }
      for (let i = shown; i < arrows.length; i++) arrows[i].style.display = 'none';
      for (let i = scanned; i < scanMarks.length; i++) scanMarks[i].style.display = 'none';

      // The open gate: a marker with its distance while it is in view, an edge arrow while it is not.
      const gateOn = sim.gate !== null && p.alive; // a warp hole open in a fight too
      const gs = gateOn ? projectToScreen(sim.gate.pos, camera, width, height) : null;
      const gateSeen = gateOn && onScreen(gs, width, height);
      gateMark.style.display = gateSeen ? '' : 'none';
      gateArrow.style.display = gateOn && !gateSeen ? '' : 'none';
      if (gateSeen) {
        setAttr(gateMark, 'transform', `translate(${gs.x},${gs.y})`);
        setText(gateLabel, gateText(sim.gate.pos.distanceTo(me.position), sim.gate.hole, sim.gate.breakOff));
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
        setText(planetLabel, mark.open ? planetText(Math.max(0, planetAt.distanceTo(me.position) - descent.radius * ATMOSPHERE_SHELL)) : descentShut(sim.waveTotal));
      } else if (descent) edgeArrow(planetArrow, ps, cx, cy);

      // Each standing objective target, then each relay powering a dome over one, then each radar (see groundMark): a
      // marker with its distance (a radar's named) while it is in view, an edge arrow while it is not.
      let marked = 0;
      for (const kind of MARK_ORDER) for (const e of sim.enemies) {
        if (!p.alive || marked >= targetMarks.length || !groundMark(sim, e, kind)) continue;
        const { mark, label, arrow } = targetMarks[marked++];
        const blink = (blinkIds.includes(e.id) && sim.time < blinkUntil) || e.burning === true;
        const ours = kind === 'nest', foe = kind === 'target' && sim.landing !== null;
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
        } else edgeArrow(arrow, s, cx, cy);
      }
      for (let i = marked; i < targetMarks.length; i++) targetMarks[i].mark.style.display = targetMarks[i].arrow.style.display = 'none';

      // Each fighter making for its bay: its mark in view (a fighter repaired aboard comes back whole).
      const docking = p.alive ? dockingFighters(sim) : [];
      dockMarks.forEach((mark, i) => {
        const e = docking[i], s = e ? projectToScreen(view.poseOf(e).position, camera, width, height) : null;
        const seen = Boolean(e) && onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        if (seen) setAttr(mark, 'transform', `translate(${s.x},${s.y - 8 - bracketSize(view.poseOf(e).position.distanceTo(camera.position)) / 2})`);
      });

      drawRaid(sim, raid, nextUp, view, camera, width, height);
      ovarchMarks(sim, view, camera, width, height);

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
          setAttr(mark, 'transform', `translate(${s.x},${s.y - 8 - bracketSize(at.distanceTo(camera.position)) / 2})`);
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
      });

      // A bounty's ace while it flies: a marker with its name in view, an edge arrow out of it, at any range.
      names.length = 0;
      const ace = p.alive ? liveAce(sim) : undefined;
      const as = ace ? projectToScreen(view.poseOf(ace).position, camera, width, height) : null;
      const aceSeen = ace && onScreen(as, width, height);
      aceMark.style.display = aceSeen ? '' : 'none';
      aceArrow.style.display = ace && !aceSeen ? '' : 'none';
      if (aceSeen) {
        setAttr(aceMark, 'transform', `translate(${as.x},${as.y})`);
        setText(aceLabel, aceName(ace, sim));
        tint(aceLabel, markOf(ace, sim));
        foeName(aceLabel, aceLabel.textContent, as.x, as.y + ACE_LABEL_Y, view.poseOf(ace).position.distanceTo(me.position));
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
          foeName(label, m.label, ps.x, ps.y + ACE_LABEL_Y, far);
          setText(under, m.under);
          tint(under, markOf(m.ship, sim));
          if (m.under) foeName(under, m.under, ps.x, ps.y + ACE_LABEL_Y + UNDER_LABEL, far);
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
        foeName(helpLabel, on.label, hs.x, hs.y + ACE_LABEL_Y, view.poseOf(on.ship).position.distanceTo(me.position));
      } else if (on) edgeArrow(helpArrow, hs, cx, cy);

      // Each wingman: its chevron and callsign in view, its edge arrow out of view within ALLY_ARROW_RANGE.
      let winged = 0;
      for (const w of sim.wing) {
        if (!w.alive || !p.alive || winged >= wingMarks.length) continue;
        const { mark, second, label, arrow } = wingMarks[winged++];
        const at = view.poseOf(w).position;
        const s = projectToScreen(at, camera, width, height);
        const seen = onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = !seen && at.distanceTo(me.position) < ALLY_ARROW_RANGE ? '' : 'none';
        if (seen) {
          const top = s.y - 6 - bracketSize(at.distanceTo(camera.position)) / 2, far = at.distanceTo(me.position);
          setAttr(mark, 'transform', `translate(${s.x},${top})`);
          const said = wingLabel(w, far, sim.aid?.guard?.w === w);
          setText(label, said.taken ? `${said.callsign} TAKEN` : said.lost ? `${said.callsign} LOST` : said.callsign);
          mark.classList.toggle('taken', said.taken || said.lost); // in the Bloom's mark colour, a rider on it
          second.style.display = said.elite ? '' : 'none';
          setAttr(label, 'y', said.elite ? -15 : -10); // above the doubled chevron
          label.style.opacity = said.alpha.toFixed(2);
          named(label, label.textContent, s.x, top + (said.elite ? -15 : -10), far);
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
        named(label, label.textContent, ps.x, ps.y + 24, far);
      }
      for (let i = podded; i < podMarks.length; i++) podMarks[i].mark.style.display = 'none';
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
          const w = m.label.textContent.length * LABEL_CHAR + 4; // labels never overlap: a later one in the list (lane order) steps down a line
          const y = stackedY(placedX, placedY, placedW, placed, os.x, os.y + base, w);
          placedX[placed] = os.x; placedY[placed] = y; placedW[placed++] = w;
          setAttr(m.label, 'y', y - os.y);
        } else {
          edgeArrow(m.arrow, os, cx, cy);
          const inward = isCourier ? 30 : 24, wide = 46; // the label sits inside the arrow, clear of the edge it is pinned to
          setAttr(m.arrowLabel, 'x', edgeAt.x - edgeAt.cos * (inward + wide * Math.abs(edgeAt.cos)));
          setAttr(m.arrowLabel, 'y', edgeAt.y - edgeAt.sin * inward + 4);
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

      missileMarks.forEach(({ mark, arrow }, i) => {
        const m = incoming[i];
        const ms = m ? projectToScreen(m.missile.pos, camera, width, height) : null;
        const seen = m && onScreen(ms, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = m && !seen ? '' : 'none';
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
        setAttr(plateText, 'x', s.x); setAttr(plateText, 'y', s.y + Math.max(size / 2, held.ace || held.pilot ? ACE_LABEL_Y : 0) + (underMark(held, sim) ? UNDER_LABEL : 0) + 14); // under an ace's or a pilot's name
        plateText.style.display = '';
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

      updatePanel(p);
      updateWarmth(p);
      updateModules(p);
      updatePack(sim);
      updateVolley(sim);
      updateRack(sim);
      updateSupplies(p, sim.ship?.side);
      updateRoster(sim);
      cloakTint.classList.toggle('on', p.cloaked);
      ionStatic.classList.toggle('on', sim.twist === 'ion' && p.alive);
      updateCues(p, view, camera, width, height, cx, cy);

      for (const side of Object.keys(flashLevel)) {
        flashLevel[side] = Math.max(0, flashLevel[side] - FLASH_FADE * dt);
        flash[side].style.opacity = flashLevel[side].toFixed(3);
      }
      messages.step(dt);
      // The log is measured when something above or in it can have moved: a line, the card, the status lines (which
      // of them say anything), the roster or the window.
      const lines = (sector.textContent && 1) | (phase.textContent && 2) | (twist.textContent && 4) | (callsEl.textContent && 8)
        | (!stepsEl.hidden && 16) | (bayEl.textContent && 32) | (bars !== null && 64);
      const changed = drawn !== messages.version;
      if (changed) {
        drawn = messages.version;
        drawMessages();
      }
      if (changed || width !== shownWidth || height !== shownHeight || lines !== shownLines || rosterState.shown !== shownRoster) {
        shownWidth = width;
        shownHeight = height;
        shownLines = lines;
        shownRoster = rosterState.shown;
        fit(width);
      }
      if (messages.spoken.seq !== spoken) {
        spoken = messages.spoken.seq;
        live.textContent = messages.spoken.text;
      }
      if (debugLeft > 0 && (debugLeft -= dt) <= 0) debugEl.textContent = '';
    },
  };
}
