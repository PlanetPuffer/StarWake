// Heads-up display: shield/hull/boost gauges, the aim circle at the screen
// centre (where the player is telling the ship to fly), the gun sight where the
// nose points (warm when a shot would land), a bracket and lead marker on the
// sim's target, edge arrows for off-screen enemies, hit flashes, centre
// messages, the sector and its wave, the score and combo, the warp gate and FPS. Without pointer lock it also draws the cursor
// as a small dot (with the dead zone's ring until steering starts), and says briefly why the mouse isn't held.
// Secondaries get a panel (charges and recharge per slot), a lock diamond that
// closes onto the seeker's target, paint marks for the swarm and a charge ring
// for the lance. Modules get a row above it, the side ability last in it, each with its bound key: an icon per module with its
// cooldown sweep and the seconds left; the screen edge goes cool blue while cloaked.
// Consumables get a row beside the modules: an icon per kind carried with its count, greyed at 0,
// the selected one keyed with the use key (the next key switches, when another kind has one left). A scanner pulse sweeps a ring out and marks
// every enemy while it runs, hidden ones dashed. An enemy lock on you blinks LOCK with a chevron on the locker; a
// missile homing on you blinks MISSILE with its time to impact, a diamond on it and an edge arrow, until it is gone.
// The wing gets an azure chevron with its callsign over each wingman, an ally edge arrow off screen, and a roster at
// the left edge: a card a ship, its kit as chips. The enemy's elites and named pilots get a roster of their own at the
// right edge, in their side's mark. Over a ship goes its name alone, outlined, dimmed far and decluttered.
// A radar above the gauges shows what is round you, flat on your ship's plane (see radarmodel.js and radar.js), with a
// legend of the sides in the sector. An enemy's edge arrow, the target's bracket and a scan's ring wear its side's
// mark (see sidemarks.js): whose it is, while its lights say what it does.
import * as THREE from 'three';
import { ROLE_STATS, SHOAL_SIZE, emitterTell, leadTarget, sawRevs, spitTell } from '../sim/ai.js';
import { ITEMS } from '../sim/arsenal.js';
import { overcharge } from '../sim/weapons.js';
import { SHIPS } from '../sim/progress.js';
import { MAX_FIELD, MAX_TARGETS, CONVERGE_RANGE, COMBO_WINDOW, FINS_PER_SLOT, MAX_SHOALS } from '../sim/world.js';
import { MAX_RELAYS } from '../gen/sites.js';
import { MAX_DISTRICTS } from '../gen/districts.js';
import { MAX_HOSTILES } from '../sim/hostiles.js';
import { isSquadron } from '../sim/sectormix.js';
import { capitalOf } from '../sim/yourcapital.js';
import { fullName } from '../sim/pilots.js';
import { BOSS_PHASES, MOST_FREE_PARTS, riding } from '../sim/boss.js';
import { STEER_DEAD_ZONE } from '../input/input.js';
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyText } from '../input/bindings.js';
import { boresight, projectToScreen } from './aim.js';
import { ATMOSPHERE_SHELL, ENVIRONMENT_NAMES } from '../gen/scene.js';
import { TWISTS } from '../sim/twists.js';
import { SIDES } from '../sim/sides.js';
import { encounterFacts, encounterName } from '../sim/encounterfacts.js';
import { timeToImpact } from '../sim/ordnance.js';
import { MAX_WING } from '../sim/wing.js';
import { createBlips, createLinks, radarBlips, radarLinks } from './radarmodel.js';
import { createRadar } from './radar.js';
import { markOf, sidesPresent } from './sidemarks.js';
import { approachOf } from '../sim/landing.js';
import { CONVOY_SIZE, progressOf } from '../sim/escort.js';
import { WAKE_CAP, WAKE_TIME } from '../sim/wake.js';
import { DEFEND_TIME, stationHealth } from '../sim/defend.js';
import { INTERCEPT_TIME } from '../sim/intercept.js';

/**
 * An enemy whose edge arrow warns of danger: one charging, aiming (a lance, a Tether's tractor), holding a ship in its
 * tractor, lunging, about to rake, pulse or spit, coming with its saw, or opening to fire; and the Bloom's growth on a
 * wreck, which rises as a fusion unless shot first (see wake.js).
 */
export function dangerous(e) {
  const { mode } = e.ai;
  return e.role === 'rammer' || emitterTell(e) > 0 || spitTell(e) > 0 || sawRevs(e) || (ROLE_STATS[e.role].lance && mode === 'aim') || (e.ai.beam && e.ai.beam.mode !== 'idle')
    || (ROLE_STATS[e.role].tractor && mode !== 'move')
    || (e.role === 'mimic' && mode === 'lunge') || (e.role === 'leviathan' && mode === 'charge') || (e.role === 'veilwing' && mode !== 'glide')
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
const WARP_FADE = 0.8;  // seconds for the warp flash to fade out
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
 * Why a number key did nothing: secondary slot `slot` (0-based) is past what the flown `ship` can ever open, still to
 * buy, or open with nothing in it.
 */
export function slotHint(slot, loadout, ship) {
  const n = slot + 1;
  if (slot >= SHIPS[ship].slots.secondary[1]) return `THE ${SHIPS[ship].name.toUpperCase()} HAS NO SLOT ${n}`;
  return slot >= loadout.secondarySlots ? `SLOT ${n} LOCKED · BUY IT IN THE HANGAR` : `SLOT ${n} EMPTY · PICK A WEAPON IN LOADOUT`;
}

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
  pulse: 'PLS', scatter: 'SCAT', rail: 'RAIL', needlegun: 'NDL', beamcarbine: 'BEAM', massdriver: 'MASS', acidsprayer: 'ACID', sporepod: 'SPOR',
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
export function consumableRows(player) {
  return player.consumables.map((c, i) => ({
    id: c.id, name: ITEMS[c.id].name.toUpperCase(), count: c.count, out: c.count === 0, selected: i === player.pick,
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

/** What a refused use (`consumableRefused`'s reason) says. */
const REFUSALS = { none: 'NO CONSUMABLES CARRIED', hull: 'HULL FULL', shield: 'SHIELD FULL', overcharge: 'OVERCHARGE RUNNING', scan: 'SCAN RUNNING',
  wing: 'WING ALREADY OUT', full: 'WING FULL · NO ROOM', phase: 'NO WING NOW', decoy: 'DECOY OUT',
};

/** The message a consumable's use or refusal shows: what it gave (hull, shield, or the seconds it runs), or why not. */
export function consumableText(ev) {
  const name = ev.id ? ITEMS[ev.id].name.toUpperCase() : '';
  if (ev.type === 'consumableRefused') return ev.reason === 'out' ? `${name} · NONE LEFT` : REFUSALS[ev.reason];
  if (ev.id === 'repairkit') return `${name} · +${Math.round(ev.amount)} HULL`;
  if (ev.id === 'shieldcell') return `${name} · +${Math.round(ev.amount)} SHIELD`;
  if (ev.id === 'beacon') return `WING ON STATION · ${Math.round(ev.amount)} S`;
  return `${name} · ${Math.round(ev.amount)} S`;
}

/**
 * What a refused side ability (`abilityRefused`'s reason: see abilities.js clampRefusal and riderRefusal, and world.js
 * abilityRefusal) says: an ability's own words where it has them (the Bloom's), else the shared ones.
 */
const ABILITY_REFUSALS = {
  none: 'NO TARGET TO CLAMP', big: 'TOO BIG TO CLAMP', far: 'OUT OF CLAMP REACH', fast: 'HELD FAST · NO CLAMP',
  wing: 'WING FULL · NO ROOM', phase: 'NO FIGHTERS NOW',
  launchrider: { none: 'NO TARGET TO RIDE', far: 'OUT OF RIDER REACH', held: 'NO RIDER CAN TAKE IT' },
  wakewreck: { none: 'NO FRESH WRECK NEAR' },
  callshoal: { phase: 'NOTHING TO HUNT NOW' },
  regrow: { whole: 'NOTHING TO REGROW' },
};

/** The message a side ability's start (its name) or refusal (why not) shows. */
export const abilityText = (ev) => (ev.type === 'abilityRefused' ? ABILITY_REFUSALS[ev.id]?.[ev.reason] ?? ABILITY_REFUSALS[ev.reason] : ITEMS[ev.id].name.toUpperCase());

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
/** The name on an intercept's courier's mark. */
export const COURIER_NAME = 'COURIER';
const CONVOY_NAMES = Object.freeze(Array.from({ length: CONVOY_SIZE }, (_, i) => `${FREIGHTER_NAME} ${i + 1}`));

/**
 * Fill `out` with the ships that have an objective mark, in the order they are drawn, and return how many: an
 * intercept's courier while it flies, each live freighter (a distress call's, or an escort's convoy), then a defend's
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
  return s.convoy === undefined ? FREIGHTER_NAME : CONVOY_NAMES[s.convoy];
}

/** An objective mark's label: the ship's name and its distance from you in whole units. */
export const objectiveLabel = (name, distance) => `${name} ${Math.round(distance)}`;

/**
 * The roster: one row per live wingman, in the wing's order, then each live freighter: its id, callsign (a distress
 * call's FREIGHTER_NAME, a convoy's numbered by its lane), hull and shield (shares of their maximums), what it has left
 * as the roster shows it (a beacon wingman's seconds, or a distress call's freighter's seconds to its jump, rounded up,
 * as '13 S'; a convoy freighter's share of its route flown, as '45%'; null for a wingman the beacon did not bring), an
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
  const rows = sim.wing.filter((w) => w.alive).map((w) => row(w, w.callsign, w.beacon ? left : null));
  for (const f of sim.freighters) {
    if (!f.alive) continue;
    if (f.convoy === undefined) rows.push(row(f, objectiveName(sim, f), `${Math.ceil(f.left)} S`));
    else rows.push(row(f, objectiveName(sim, f), `${Math.round(100 * Math.min(1, Math.max(0, progressOf(sim.mission.route, f.convoy, f.flight.position))))}%`));
  }
  if (sim.station?.alive) rows.push(row(sim.station, objectiveName(sim, sim.station), sim.mission.done ? null : `${Math.ceil(sim.mission.left)} S`));
  return rows;
}

/** What a distress call says: as it comes, when its freighter jumps clear with its pay, and when it is lost. */
export function distressText(ev) {
  if (ev.type === 'distress') return 'DISTRESS CALL · PROTECT THE FREIGHTER';
  if (ev.type === 'freighterSafe') return `FREIGHTER SAFE · +${ev.credits} CREDITS`;
  return 'FREIGHTER LOST';
}

/**
 * What an escort says (see escort.js): each convoy freighter through (convoySafe) or lost (a freighterLost with the
 * convoy's `left`), and the convoy decided, through with how many saved or lost with what that costs (see
 * objectives.js settleObjective).
 */
export function escortText(ev) {
  switch (ev.type) {
    case 'convoySafe': return `FREIGHTER THROUGH · ${ev.saved}/${ev.total}`;
    case 'freighterLost': return `FREIGHTER LOST · ${ev.left} LEFT`;
    case 'convoyThrough': return `CONVOY THROUGH · ${ev.saved}/${ev.total} SAVED`;
    default: return 'CONVOY LOST · NO BONUS · KILL PAY HALVED';
  }
}

/**
 * What a defend says (see defend.js): the station warning as its health falls past a share (stationWarn), and the
 * defend decided, held (the timer out with it standing) or lost with what that costs (see objectives.js settleObjective).
 */
export function defendText(ev) {
  switch (ev.type) {
    case 'stationWarn': return `STATION AT ${Math.round(100 * ev.share)}%`;
    case 'stationHeld': return 'STATION HELD · CLEAR THE ATTACKERS';
    default: return 'STATION LOST · NO BONUS · KILL PAY HALVED';
  }
}

/**
 * What an intercept says (see intercept.js): the courier charging its jump at its warp point, and the intercept
 * decided, the courier down or away with what that costs (see objectives.js settleObjective).
 */
export function interceptText(ev) {
  switch (ev.type) {
    case 'courierCharge': return 'COURIER CHARGING ITS JUMP';
    case 'courierDown': return 'COURIER DOWN · CLEAR THE ESCORT';
    default: return 'COURIER ESCAPED · NO BONUS · KILL PAY HALVED';
  }
}

/** What of ship `s`'s health is left (0 to 1): its hull and shield over their maximums. */
const healthOf = (s) => (s.dmg.hull + (s.dmg.flesh ?? 0) + s.dmg.shield) / (s.dmg.hullMax + (s.dmg.fleshMax ?? 0) + s.dmg.shieldMax);
/** Damage state `d`'s hull left as a share, its flesh (a fusion's, a Bloom pilot's: hull that heals) counted with it. */
const hullShare = (d) => (d.hull + (d.flesh ?? 0)) / (d.hullMax + (d.fleshMax ?? 0));

/** `seconds` as the HUD's clock, rounded up: '2:30', '0:07'. */
const clock = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds - 1e-9));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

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
 * whether it is an elite (its chevron doubled), taken or lost, and how strongly its name is drawn (labelAlpha).
 */
export const wingLabel = (w, distance) => ({
  callsign: w.callsign, elite: Boolean(w.kit), taken: Boolean(w.taken), lost: Boolean(w.fusion), alpha: labelAlpha(distance),
});

/**
 * What a roster is built from: each card's ship and everything its card shows but does not redraw (its name, tag, kit
 * and side mark). A roster is rebuilt only when this changes (its bars and seconds are drawn every frame): a new
 * sector's ships take the old ids again, and a ship can change sides.
 */
export const rosterLayout = (rows) => rows.map((r) => [r.id, r.callsign ?? '', r.name ?? '', r.tag ?? '', r.chips.map((c) => c.id).join(','), r.mark?.css ?? ''].join(':')).join('|');

/**
 * What a rider's event says (see the world's latchOn, release and fuseHost): on you, to boost; on a wingman, that it is
 * taken (shoot the rider off), freed, or lost for good. Null for a rider's doings on any other ship.
 */
export function riderText(ev) {
  if (ev.type === 'riderLatch' && ev.you) return 'RIDER · BOOST TO THROW IT OFF';
  if (!ev.callsign) return null;
  if (ev.type === 'riderLatch') return `${ev.callsign} TAKEN · SHOOT THE RIDER OFF`;
  if (ev.type === 'riderFree') return `${ev.callsign} FREED`;
  if (ev.type === 'riderFuse') return `${ev.callsign}${ev.name ? ` · ${ev.name.toUpperCase()}` : ''} LOST TO THE BLOOM`;
  return null;
}

/**
 * What the wing says: breaking off before the beacon's time is up, or one of it shot down: a squadron mate by name and
 * how (as a rival's downing is said, see pilotDownText).
 */
export function wingText(ev) {
  if (ev.type === 'wingLeaving') return 'WING BREAKING OFF';
  return ev.name ? `${ev.callsign} DOWN · ${ev.name.toUpperCase()} · ${ev.how === 'brokeUp' ? 'BROKE UP' : 'BURNING'}` : `${ev.callsign} IS DOWN`;
}

/** The comms feed (squad voices: your mates' callouts, see sim/radio.js) shows this many lines at most, newest last… */
export const COMMS_LINES = 3;
/** …each for this many seconds… */
export const COMMS_TIME = 6;
/** …fading out over the last this many. */
export const COMMS_FADE = 1;
let commsKey = 0;

/** Callout `ev` (the world's, see sim/radio.js) heard: its line joins the comms feed `feed` (oldest first), the oldest dropped past COMMS_LINES. */
export function hearCallout(feed, ev) {
  feed.push({ key: commsKey++, name: ev.name, text: ev.text, left: COMMS_TIME, fading: false });
  if (feed.length > COMMS_LINES) feed.splice(0, feed.length - COMMS_LINES);
  return feed;
}

/** The comms feed `feed` `dt` seconds on: each line's time down, fading in its last COMMS_FADE, gone once up. */
export function ageComms(feed, dt) {
  for (const l of feed) {
    l.left -= dt;
    l.fading = l.left <= COMMS_FADE;
  }
  while (feed.length > 0 && feed[0].left <= 0) feed.shift();
  return feed;
}

/**
 * The comms feed `feed` on screen in `box`, `shown` its lines there by key: a line gone from the feed leaves, a new
 * one joins at the end (its name, then its words), each one's fading kept. Each line stays the one node while it
 * shows, so its fade runs on and a screen reader (the box is aria-live) hears it once.
 */
export function showComms(box, feed, shown) {
  if (feed.length === 0 && shown.size === 0) return;
  for (const [key, line] of shown) {
    if (feed.some((l) => l.key === key)) continue;
    line.remove();
    shown.delete(key);
  }
  for (const l of feed) {
    let line = shown.get(l.key);
    if (!line) {
      line = el('div', 'comms-line', box);
      el('span', 'comms-name', line, l.name);
      el('span', 'comms-text', line, ` ${l.text}`);
      shown.set(l.key, line);
    }
    if (line.classList.contains('fading') !== l.fading) line.classList.toggle('fading', l.fading);
  }
}

/** The message for one consumable of `id` dropped or delivered to you, and whether it was `stowed` for the stock. */
export const supplyText = (id, stowed) => `+1 ${ITEMS[id].name.toUpperCase()}${stowed ? ' · TO STOCK' : ''}`;

/** What a `pickup` event's note says: a consumable's (supplyText), a patch's, or a chip's, with the credits it paid. */
export const pickupText = (ev) => (ev.kind === 'consumable' ? supplyText(ev.item, ev.stowed) : ev.kind === 'hull' ? 'HULL PATCHED' : `+${ev.credits} CREDITS`);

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

/** A gauge's number: a part left rounds up, so a sliver of hull still shows, but floating-point noise over a whole one does not. */
export const gaugeText = (v) => String(Math.ceil(v - 1e-9));

function gauge(parent, label, cls) {
  const row = el('div', `gauge ${cls}`, parent);
  el('span', 'gauge-label', row, label);
  const track = el('div', 'gauge-track', row);
  const fill = el('div', 'gauge-fill', track);
  const value = el('span', 'gauge-value', row, '100');
  return (v, max) => {
    const t = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
    fill.style.transform = `scaleX(${t})`;
    value.textContent = gaugeText(v);
    row.classList.toggle('low', t < 0.25);
  };
}

/** Where a sector is: its environment, or on a surface its biome. */
export function placeLabel(sim) {
  return (sim.terrain ? `${sim.terrain.plan.biome} surface` : ENVIRONMENT_NAMES[sim.plan.environment]).toUpperCase();
}

/**
 * The message a sector (or a leg of one) arrives with; a planet sector's space leg says how to reach its surface (its
 * waves first, or straight down), and a boss-less sector (the boss odds design, §5) that it has no boss: a boss-less
 * planet sector's surface that the sector ends there. A
 * twist's note (twistNote) is its second line, so it is read before the first wave starts and says itself.
 */
export function arrivalText(sim) {
  const n = sim.waveTotal, how = n === 0 ? 'DESCEND' : n === 1 ? 'CLEAR THE WAVE, THEN DESCEND' : `CLEAR ${n} WAVES, THEN DESCEND`;
  const boss = sim.finale || sim.endsOnSurface ? ` · NO BOSS${sim.terrain && sim.endsOnSurface ? ' · THE SECTOR ENDS HERE' : ''}` : '';
  const line = `SECTOR ${sim.sector} · ${sim.stage === 'space' ? `PLANET SECTOR · ${how}` : placeLabel(sim)}${boss}`;
  return [line, squadronNote(sim), escortNote(sim), defendNote(sim), interceptNote(sim), twistNote(sim.twist)].filter(Boolean).join('\n');
}

/**
 * An intercept's note (see intercept.js), '' anywhere else: the goal and its time, and the wing flying with you when it
 * brings one (from `sim.wing`, leaving out a beacon's), its elites said so, as a squadron's are (squadronNote).
 */
export function interceptNote(sim) {
  if (sim.mission?.kind !== 'intercept') return '';
  const wing = sim.wing.filter((w) => w.alive && !w.beacon), n = wing.length, elite = wing.some((w) => w.kit) ? 'ELITE ' : '';
  const flies = n === 1 ? `${elite ? 'AN ELITE' : 'A'} WINGMAN FLIES WITH YOU` : `${n} ${elite}WINGMEN FLY WITH YOU`;
  return `INTERCEPT · DESTROY THE COURIER BEFORE IT JUMPS · ${clock(INTERCEPT_TIME)}${n > 0 ? ` · ${flies}` : ''}`;
}

/**
 * An escort's note (see escort.js), '' anywhere else: the goal, and the wing guarding the convoy when it brings one
 * (from `sim.wing`, leaving out a beacon's), its elites said so, as a squadron's are (squadronNote).
 */
export function escortNote(sim) {
  if (sim.mission?.kind !== 'escort') return '';
  const wing = sim.wing.filter((w) => w.alive && !w.beacon), n = wing.length, elite = wing.some((w) => w.kit) ? 'ELITE ' : '';
  const guard = n === 1 ? `${elite ? 'AN ELITE' : 'A'} WINGMAN GUARDS IT` : `${n} ${elite}WINGMEN GUARD IT`;
  return `ESCORT · GET THE CONVOY THROUGH${n > 0 ? ` · ${guard}` : ''}`;
}

/**
 * A defend's note (see defend.js), '' anywhere else: the goal and its time, and the wing guarding the station when it
 * brings one (from `sim.wing`, leaving out a beacon's), its elites said so, as an escort's are (escortNote).
 */
export function defendNote(sim) {
  if (sim.mission?.kind !== 'defend') return '';
  const wing = sim.wing.filter((w) => w.alive && !w.beacon), n = wing.length, elite = wing.some((w) => w.kit) ? 'ELITE ' : '';
  const guard = n === 1 ? `${elite ? 'AN ELITE' : 'A'} WINGMAN GUARDS IT` : `${n} ${elite}WINGMEN GUARD IT`;
  return `DEFEND · HOLD THE STATION ${clock(DEFEND_TIME)}${n > 0 ? ` · ${guard}` : ''}`;
}

/**
 * A squadron sector's note (see sectormix.js), '' anywhere else: a defence and who attacks your space, or an attack
 * and whose space it goes into, and the wing that flies with you (from `sim.wing`, leaving out a beacon's): your
 * squadron's mates by callsign, then the anonymous wingmen, their elites said so (see planWing); with your side's
 * capital there (see yourcapital.js), they launch from it.
 */
export function squadronNote(sim) {
  if (!isSquadron(sim.mix)) return '';
  const wing = sim.wing.filter((w) => w.alive && !w.beacon), mates = wing.filter((w) => w.mate).map((w) => w.callsign);
  const rest = wing.filter((w) => !w.mate), n = rest.length, elite = rest.some((w) => w.kit) ? 'ELITE ' : '';
  const anon = n === 0 ? null : n === 1 ? `${elite ? 'AN ELITE' : 'A'} WINGMAN` : `${n} ${elite}WINGMEN`;
  const who = [...mates, anon].filter(Boolean);
  const capital = capitalOf(sim.mix), from = capital ? ` FROM THE ${CAPITAL_NAMES[capital]}` : '';
  const named = who.length === 1 ? who[0] : `${who.slice(0, -1).join(', ')} AND ${who.at(-1)}`, one = wing.length === 1;
  const flies = who.length === 0 ? null : capital ? `${named} ${one ? 'LAUNCHES' : 'LAUNCH'}${from}` : `${named} ${one ? 'FLIES' : 'FLY'} WITH YOU`;
  const holder = SIDES[sim.territory.sides[0]].short.toUpperCase();
  const what = sim.mix.role === 'defence' ? `DEFENCE · THE ${holder} ATTACKS` : `ATTACK · INTO ${holder} SPACE`;
  return `SQUADRON · ${what}${flies ? ` · ${flies}` : ''}`;
}

const pct = (twist) => `${signedText(TWISTS[twist].reward)}%`;

/** A bounty sector's ace while it flies; undefined before it comes and once it is down. */
const liveAce = (sim) => sim.enemies.find((e) => e.ace && e.alive);

/**
 * The HUD's calls line, by the role standing that calls reinforcements (see the world's `calls`): none once the gate
 * opens, when nothing more is called (only a relay stands in space, where the gate opens).
 */
const CALLS_LINES = Object.freeze({ radar: 'RADAR ACTIVE', relay: 'RELAY ACTIVE · REINFORCEMENTS' });
export const callsText = (sim) => (sim.calls && sim.phase !== 'gate' ? CALLS_LINES[sim.calls] : '');

/**
 * The HUD's bay line heading for a mouth of your side's capital (see landing.js approachOf): the bay, whether your
 * closing speed against the capital is fine to land or too fast (`fast`: the bay will turn you away), and that speed
 * against the limit; '' elsewhere.
 */
export function bayLine(sim) {
  const a = approachOf(sim);
  if (!a) return { text: '', fast: false };
  return { text: `BAY ${a.bay + 1} · ${a.fast ? 'TOO FAST TO LAND' : 'SPEED OK'} · ${Math.round(a.speed)} / ${a.limit}`, fast: a.fast };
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

/** Seconds to impact inside which a missile homing on the player is urgent: its marker and the warning quicken. */
export const MISSILE_URGENT = 1;
/** The most missiles homing on the player that get a marker or an edge arrow, the soonest first. */
export const MISSILE_MARKS = 8;

const homing = [];
/**
 * The missiles homing on the player now, the soonest first: `{ missile, eta, urgent }`, `eta` the seconds to impact
 * (Infinity while it is not closing, or when it would burn out first). None once the player is gone. A missile a
 * flare took, one that lost the player, and one homing on another ship are not homing on the player.
 */
export function incomingMissiles(sim) {
  const p = sim.player;
  if (!p.alive) return [];
  const f = p.flight;
  return sim.ordnance.homingOn(p, homing)
    .map((missile) => {
      const reach = timeToImpact(missile.pos, missile.vel, f.position, f.velocity);
      const eta = reach <= missile.life ? reach : Infinity;
      return { missile, eta, urgent: eta <= MISSILE_URGENT };
    })
    .sort((a, b) => a.eta - b.eta);
}

/** The missile warning under LOCK for `incoming` (see incomingMissiles): MISSILE, ×n with several, the soonest one's time to impact; '' with none. */
export function missileWarning(incoming) {
  if (incoming.length === 0) return '';
  const count = incoming.length > 1 ? ` ×${incoming.length}` : '';
  const eta = incoming[0].eta;
  return `MISSILE${count}${eta === Infinity ? '' : ` ${eta.toFixed(1)}s`}`;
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

/** An ace's name over its marker: its rank and name, 'ACE VEX'. */
export const aceName = (ace) => `ACE ${ace.ace}`;

/**
 * The line under a target's bracket: an anonymous elite's rank and role ('ELITE STRAFER'; an ace's and a named pilot's
 * markers name them already), then its ward line (see wardLine); never its kit, which the right roster shows. '' for a
 * plain, unwarded ship, or none.
 */
export function targetLine(ship, sim) {
  const plate = ship?.kit && !ship.ace && !ship.pilot ? `ELITE ${encounterName(ship.role).toUpperCase()}` : '';
  return [plate, wardLine(ship, sim)].filter(Boolean).join(' · ');
}

/**
 * The line under a target's bracket while another ship wards it (a shield drone's tether, an Aegis's ring): WARDED and
 * what wards it, to kill first. '' for an unwarded ship, or none.
 */
export function wardLine(ship, sim) {
  const warder = ship?.wardedBy == null ? null : sim.enemies.find((e) => e.id === ship.wardedBy && e.alive);
  return warder ? `WARDED · ${encounterName(warder.role).toUpperCase()}` : '';
}

/**
 * What a twist does, said once under the arrival line; an ambush says itself with its wave instead ('' then, or with
 * none).
 */
export function twistNote(twist) {
  switch (twist) {
    case 'ion': return 'ION STORM · SHIELDS RECHARGE AT HALF RATE';
    case 'elite': return `ELITE WAVE AHEAD · ${pct('elite')} CREDITS IF CLEARED`;
    case 'bounty': return 'BOUNTY · AN ACE IS HUNTING YOU';
    case 'salvage': return 'SALVAGE FIELD · MORE DROPS, AND SALVAGE DRIFTING IN';
    default: return '';
  }
}

/**
 * A wave's message as it starts (a waveStart event): an ambush and an elite wave say so, and a boss-less sector's final
 * wave that an elite leads it (the elite twist's, that it is the elite wave).
 */
export function waveText(ev) {
  if (ev.from === 'station') return `ATTACK ${ev.index + 1}/${ev.total} · ON THE STATION`; // a defend's
  if (ev.from === 'escort' || ev.from === 'rearguard') return `ATTACK ${ev.index + 1}/${ev.total} · ITS ${ev.from.toUpperCase()}`; // an intercept's
  if (ev.from) return `ATTACK ${ev.index + 1}/${ev.total} · FROM ${ev.from === 'ahead' ? 'AHEAD' : `THE ${ev.from.toUpperCase()}`}`;
  if (ev.finale) return ev.elite ? 'ELITE FINAL WAVE' : 'FINAL WAVE · ELITE-LED';
  const n = `WAVE ${ev.index + 1}/${ev.total}`;
  return ev.ambush ? `AMBUSH · ${n}` : ev.elite ? `ELITE ${n}` : n;
}

/** A named pilot's nameplate as they warp in (a pilotArrive event): a rival of yours said so, their callsign, name, tier and player ship. */
export const pilotArriveText = (ev) => `${ev.rival ? 'RIVAL · ' : ''}${ev.callsign} · ${ev.name.toUpperCase()} · ${ev.tier.toUpperCase()} ${SHIPS[ev.ship].name.toUpperCase()}`;

/** The kill line as a named pilot falls (a pilotDown event): their callsign and name, and how they went. */
export const pilotDownText = (ev) => `${ev.callsign} DOWN · ${ev.name.toUpperCase()} · ${ev.how === 'brokeUp' ? 'BROKE UP' : 'BURNING'}`;

/** The message as your ship is destroyed (a playerDestroyed event), naming the pilot who did it, if one did. */
export const destroyedText = (ev) => (ev.by ? `SHIP DESTROYED · BY ${ev.by}` : 'SHIP DESTROYED');

/** The most named pilots marked at once: as many as the old seating's most a sector; a rival flight is one in PR 1 (seating.js; flights of five come in PR 2). */
export const PILOT_MARKS = 2;

/** The named pilots flying, for their markers: each live one's ship and label (their callsign, a rival of yours starred), at most PILOT_MARKS. */
export function pilotMarks(sim) {
  return sim.enemies.filter((e) => e.alive && e.pilot).slice(0, PILOT_MARKS).map((e) => ({ ship: e, label: e.pilot.rival ? `${e.pilot.callsign} ★` : e.pilot.callsign }));
}

/** The most enemy ships the right roster shows at once. */
export const FOE_ROSTER_MAX = 4;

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
 * foeCap), your target taking the last place if it would be left out. Each its id, `name` (an ace's name, a pilot's callsign
 * with a rival starred, an elite's role), `tag` (ACE, a pilot's tier, ELITE), hull and shield (shares of their
 * maximums), its kit as chips and in words (kitChips, kitLine), its side `mark` (sidemarks.js; null: its own look) and
 * whether it is your target. None while your ship is destroyed.
 */
export function foeRows(sim, max = FOE_ROSTER_MAX) {
  if (!sim.player.alive) return [];
  const foes = sim.enemies.filter((e) => e.alive && !e.friendly && !e.hidden && (e.kit || e.ace || e.pilot));
  foes.sort((a, b) => foeRank(b) - foeRank(a) || a.id - b.id);
  const target = sim.player.target, shown = foes.slice(0, max);
  if (target && foes.includes(target) && !shown.includes(target)) shown[shown.length - 1] = target;
  return shown.map((e) => ({
    id: e.id,
    name: e.ace ? e.ace : e.pilot ? `${e.pilot.callsign}${e.pilot.rival ? ' ★' : ''}` : encounterName(e.role).toUpperCase(),
    tag: e.ace ? 'ACE' : e.pilot ? e.pilot.tier.toUpperCase() : 'ELITE',
    hull: hullShare(e.dmg), shield: e.dmg.shieldMax > 0 ? e.dmg.shield / e.dmg.shieldMax : 0,
    chips: kitChips(e), kit: kitLine(e), mark: markOf(e, sim), targeted: e === target,
  }));
}

/** The message as a lone elite arrives (an eliteArrive event): ELITE and its role's name. */
export const eliteText = (ev) => `ELITE ${encounterFacts(ev.role).name.toUpperCase()}`;

/** The message as a bounty's ace arrives (an aceArrive event): its rank and name, and its hull. */
export const aceArriveText = (ev) => `ACE ${ev.name} · ${encounterFacts(ev.role).name.toUpperCase()}`;

/** The message as a bounty is paid (a bounty event): a bounty's ace by name, or a rogue's. */
export const bountyText = (ev) => (ev.name ? `BOUNTY · ${ev.name} DOWN · +${ev.credits} CREDITS` : `ROGUE BOUNTY · +${ev.credits} CREDITS`);

/** The message as a rogue raid jumps in (a rogueRaid event). */
export const RAID_TEXT = 'ROGUE RAID · A BOUNTY ON EVERY ROGUE';

/** The warning as a Reaver jumps in with a raid (a reaverArrive event): what it does, and its bounty. */
export const reaverText = (ev) => `REAVER · STRIPPING WRECKS · BOUNTY ${ev.credits}`;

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
 * sector's space leg says the descent follows; on a surface it is the height over the ground (or water) below. On a
 * planet sector's surface leg it says to climb once the targets are down, and warns near the ceiling while they stand
 * that climbing leaves anyway; on a boss-less one's (`endsOnSurface`, the sector ending there, the boss odds design §5)
 * never to climb, its ceiling warning that the ceiling turns you back, and once cleared GATE OPEN.
 */
export function phaseLabel(sim) {
  switch (sim.phase) {
    case 'arrive': return 'ARRIVING';
    case 'wave': case 'breather': {
      const last = sim.waveIndex === sim.waveTotal - 1;
      const elite = sim.twist === 'elite' && last ? 'ELITE ' : '', final = sim.finale && last ? 'FINAL ' : ''; // a boss-less sector's final wave
      return `${elite}${final}WAVE ${sim.waveIndex + 1}/${sim.waveTotal}${sim.stage === 'space' ? ' · THEN DESCEND' : ''}`;
    }
    case 'boss': return 'BOSS';
    case 'raid': return 'CAPITAL RAID · CRIPPLE IT';
    case 'battle': return sim.battleOver === 'lost' ? 'BATTLE LOST · LEAVE BY THE WARP HOLE · OR CRIPPLE THEIR CAPITAL' : 'FLEET BATTLE · BREAK ITS DEFENCES · FINISH ITS CORE';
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
    case 'gate': return sim.gate?.hole ? 'WARP HOLE OPEN' : 'GATE OPEN';
    case 'descend': return 'DESCEND · DESTROY THE GROUND TARGETS';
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
      return o ? `TARGETS ${o.total - o.left}/${o.total} · ${alt}` : alt;
    }
    default: return '';
  }
}

export const BOSS_NAMES = { carrier: 'CARRIER', dreadnought: 'DREADNOUGHT', leviathan: 'LEVIATHAN', ringfort: 'RINGFORT', maelstrom: 'MAELSTROM', ovarch: 'OVARCH', ironmaw: 'IRONMAW', prism: 'PRISM' };
/** A capital ship's name as the HUD says it (see gen/capitalplan.js). */
export const CAPITAL_NAMES = { meridian: 'MERIDIAN CARRIER', bastion: 'BASTION' };

/**
 * The message as a sector clears (a sectorClear event): its boss down, its capital crippled, its fleet battle won
 * (and whether you finished it, for the bonus), or its escort won (with how many through) or lost, and what it paid;
 * an escort's deduction too, whenever it takes one (lost, or won with some of the convoy lost); a defend's held
 * (with what of the station stands, when not all) or lost, and its deduction likewise; an intercept's courier down or
 * escaped, and its deduction; a boss-less sector's final wave, or a boss-less planet sector's surface (its targets'
 * `surface` bonus in the sum, as the clear's line replaces theirs, less what a convoy's escapes took: `surfaceCost`).
 */
export function clearText(ev) {
  if (ev.objective?.kind === 'intercept') {
    const o = ev.objective, cost = o.deduction > 0 ? ` · −${scoreText(o.deduction)}` : '';
    if (!o.won) return `COURIER ESCAPED · SECTOR CLEAR · +${scoreText(ev.bonus)}${cost}`;
    return `COURIER DOWN · SECTOR CLEAR · +${scoreText(ev.bonus + ev.boss)}${cost}${ev.flawless ? ' · FLAWLESS' : ''}`;
  }
  if (ev.objective?.kind === 'escort') {
    const o = ev.objective, cost = o.deduction > 0 ? ` · −${scoreText(o.deduction)}` : '';
    if (!o.won) return `ESCORT LOST · SECTOR CLEAR · +${scoreText(ev.bonus)}${cost}`;
    return `ESCORT WON · ${o.saved}/${o.total} THROUGH · SECTOR CLEAR · +${scoreText(ev.bonus + ev.boss)}${cost}${ev.flawless ? ' · FLAWLESS' : ''}`;
  }
  if (ev.objective?.kind === 'defend') {
    const o = ev.objective, cost = o.deduction > 0 ? ` · −${scoreText(o.deduction)}` : '';
    if (!o.won) return `STATION LOST · SECTOR CLEAR · +${scoreText(ev.bonus)}${cost}`;
    const standing = o.saved < o.total ? ` · ${o.saved}/${o.total} STANDING` : '';
    return `STATION HELD${standing} · SECTOR CLEAR · +${scoreText(ev.bonus + ev.boss)}${cost}${ev.flawless ? ' · FLAWLESS' : ''}`;
  }
  if (ev.battle === 'lost') return `${CAPITAL_NAMES[ev.role]} CRIPPLED · HALF CLEAR BONUS · +${scoreText(ev.bonus + ev.boss)}`; // your capital fallen: a sector not cleared
  const what = ev.battle === 'won' ? `BATTLE WON${ev.finished ? ' · YOU FINISHED IT' : ''}`
    : Object.hasOwn(CAPITAL_NAMES, ev.role) ? `${CAPITAL_NAMES[ev.role]} CRIPPLED` : ev.role ? `${BOSS_NAMES[ev.role]} DOWN`
      : ev.surface === undefined ? 'FINAL WAVE DOWN' : ev.surface > 0 ? 'GROUND TARGETS DOWN' : 'SURFACE CLEAR'; // no role: a boss-less sector's final wave, or a boss-less planet sector's surface
  const cost = ev.surfaceCost > 0 ? ` · −${scoreText(ev.surfaceCost)}` : ''; // what a convoy's escapes took off the surface bonus
  return `${what} · SECTOR CLEAR · +${scoreText(ev.bonus + ev.boss + (ev.surface ?? 0))}${cost}${ev.flawless ? ' · FLAWLESS' : ''}`;
}

/**
 * The message as your capital throws you out of its bay: only a fleet battle's capital falls (see landing.js
 * holdsAboard), in the same step as the battle is lost, so it says the loss too (its break-up is 20 s off).
 */
export const THROWN_OUT_TEXT = 'BATTLE LOST · YOUR CAPITAL IS DOWN · LAUNCHED';
/** The bay's clock ran out (see landing.js BAY_TIME). */
export const BAY_CLEARED_TEXT = 'THE BAY CLEARED YOU OUT · LAUNCHED';

/** The message as the way out opens (a gateOpen event): the gate, or a fleet battle's warp hole, which leaves the fight on. */
export const gateOpenText = (ev) => (ev.hole ? 'WARP HOLE OPEN · FLY THROUGH TO LEAVE · OR STAY AND FIGHT' : 'WARP GATE OPEN · FLY THROUGH IT');

/** The message as a fleet battle ends (a battleOver event): lost, said plainly (a sector not cleared); won, none (its clear says it). */
export const battleOverText = (ev) => (ev.won ? null : 'BATTLE LOST · YOUR CAPITAL IS DOWN · NO CLEAR BONUS');

/**
 * The message as a fleet battle opens (a battleOpen event), for a pilot flying for `side`: who fights whom, how it is
 * won, and opening in your bay (see world.js stepOpening) that fire launches you at once.
 */
export const battleOpenText = (ev, side) => `FLEET BATTLE · ${(SIDES[side]?.short ?? side).toUpperCase()} AGAINST ${(SIDES[ev.rival]?.short ?? ev.rival).toUpperCase()} · BREAK ITS DEFENCES · FIRE TO LAUNCH`;

/** The message as a capital raid opens (a capitalRaid event): its ship, and what cripples it. */
export const raidText = (ev) => `CAPITAL RAID · ${CAPITAL_NAMES[ev.design]} · DOWN ITS GUNS AND EVERY BAY`;

/** The message the first time one of its fighters docks (a fighterDocked event): what that means for you. */
export const DOCK_TEXT = 'FIGHTER DOCKING · IT COMES BACK REPAIRED · CATCH IT OR TAKE ITS BAY';

/** The message as a bay goes down with fighters aboard (a fightersLost event). */
export const lostText = (ev) => `BAY DOWN · ${ev.count} FIGHTER${ev.count === 1 ? '' : 'S'} LOST ABOARD`;

/**
 * A capital raid's line (see the sim's raidStatus), or null with none: its ship and its complement, aboard, out and in
 * repair, its bays and guns standing; once crippled, only that.
 */
export function raidLine(sim) {
  const s = sim.raidStatus?.();
  if (!s) return null;
  const name = CAPITAL_NAMES[s.design];
  if (s.crippled) return `${name} CRIPPLED`;
  const repair = s.repair > 0 ? ` · ${s.repair} IN REPAIR` : '';
  return `${name} · FIGHTERS ${s.aboard} ABOARD · ${s.out} OUT${repair} · BAYS ${s.bays[0]}/${s.bays[1]} · GUNS ${s.guns[0]}/${s.guns[1]}`;
}

/**
 * The boss health bar while a boss lives, or an intercept's courier (else null): its name, its hull and shield as shares of their maximums,
 * whether a guard (a hangar bay, a vent, a node, a pylon or a gland) still armours it, whether heavy fire has hardened
 * its hull and the seconds a phase mark has it sealed for (see staying.js; 0: it is not), the hull shares where its phases
 * change, and while it is split into shards (see shatter.js) the share of its fuse left (null while it is whole).
 */
export function bossBar(sim) {
  const b = sim.boss, c = sim.courier;
  if (!b?.alive && c?.alive) { // an intercept's courier (see intercept.js) is marked in the boss's place
    const d = c.dmg;
    return { name: 'COURIER', hull: d.hull / d.hullMax, shield: d.shieldMax > 0 ? d.shield / d.shieldMax : 0, armored: false, hardened: false, sealed: 0, marks: [], fuse: null };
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
    marks: BOSS_PHASES[b.role].slice(1).map((p) => p.at),
    fuse: b.split ? b.split.timer / ROLE_STATS[b.role].shatter.fuse : null,
  };
}

/** What a boss's bar (`bar`, from bossBar) says after its name: ARMORED, and HARDENED or, over it, SEALED and its whole seconds left; '' for none. */
export function bossTags(bar) {
  const braced = bar.sealed > 0 ? `SEALED ${Math.ceil(bar.sealed)}` : bar.hardened ? 'HARDENED' : '';
  return [bar.armored ? 'ARMORED' : '', braced].filter(Boolean).join(' · ');
}

/**
 * A fleet battle's two hull bars (see the sim's battleStatus), or null with none: `ours` and `theirs`, each its
 * capital's name (its side's and its design's), its `hull` share, and its `state`: its hull's percent (never 0% while
 * the bar stands), CRIPPLED, its exposed core's seconds left, or BREAKING UP.
 */
export function battleBars(sim) {
  const s = sim.battleStatus?.();
  if (!s) return null;
  const bar = (c) => {
    const state = c.breaking ? 'BREAKING UP'
      : c.core !== null ? `CORE EXPOSED · ${Math.ceil(c.core)}s`
        : `${c.crippled ? 'CRIPPLED · ' : ''}${Math.max(c.hp > 0 ? 1 : 0, Math.round((100 * c.hp) / c.max))}%`;
    return { name: `${(SIDES[c.side]?.short ?? c.side).toUpperCase()} ${CAPITAL_NAMES[c.design] ?? c.design.toUpperCase()}`, hull: c.hp / c.max, state };
  };
  return { ours: bar(s.ours), theirs: bar(s.theirs) };
}

/** The most bombers marked at once. */
export const BOMBER_MARKS = 6;
/**
 * The bombers on their runs at a capital's parts (see the world's bomb), nearest first, at most BOMBER_MARKS: each
 * `{ ship, ours }`, `ours` when it flies for your side.
 */
export function bombersOnRun(sim) {
  const me = sim.player.flight.position;
  return sim.enemies
    .filter((e) => e.alive && e.bomber && !e.dock && e.ai.quarry?.mount?.host === e.bomber)
    .sort((a, b) => a.flight.position.distanceTo(me) - b.flight.position.distanceTo(me))
    .slice(0, BOMBER_MARKS)
    .map((e) => ({ ship: e, ours: e.friendly === true }));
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

/**
 * What a waking wreck's event says (see the world's beginClaim, rise and stopClaim): a claim begun (a wingman's by its
 * callsign), a wreck risen, a claim your side stopped; null for one stopped by anything else (a rival's fire, its
 * wreck gone from under it).
 */
export function wakeText(ev) {
  if (ev.type === 'wakeClaim') return `${ev.callsign ? `${ev.callsign}'S ` : ''}WRECK WAKING · SHOOT THE GROWTH`;
  if (ev.type === 'wakeRise') return 'WRECK WOKEN';
  if (ev.type === 'wakeStop') return ev.by === 'player' || ev.by === 'wing' ? 'WAKE STOPPED' : null;
  return null;
}

/** The most docking fighters marked at once. */
const DOCK_MARKS = 4;
/** The fighters making for a bay to dock (see the world's dockFighter), nearest first, at most DOCK_MARKS. */
export function dockingFighters(sim) {
  const me = sim.player.flight.position;
  return sim.enemies.filter((e) => e.alive && e.dock).sort((a, b) => a.flight.position.distanceTo(me) - b.flight.position.distanceTo(me)).slice(0, DOCK_MARKS);
}

/** A score as the HUD and the screens print it, grouped in thousands. */
export const scoreText = (n) => n.toLocaleString('en-US');
/** An amount with its sign: +1,140, or −300 with a true minus. */
export const signedText = (n) => `${n < 0 ? '−' : '+'}${scoreText(Math.abs(n))}`;

/** The combo multiplier, shown only once it is above ×1. */
export const comboText = (sim) => (sim.combo > 1 ? `×${sim.combo}` : '');

/** The gate marker's label: what it is (a gate, or a fleet battle's warp hole) and its distance in whole units. */
export const gateText = (distance, hole = false) => `${hole ? 'WARP HOLE' : 'GATE'} ${Math.round(distance)}`;

/** A ground target marker's label: its distance in whole units. */
export const targetText = (distance) => `${Math.round(distance)}`;
/** A radar's marker's label: what it is and its distance in whole units. */
export const radarText = (distance) => `RADAR ${Math.round(distance)}`;

/** The messages as the ground targets fall: one down with `left` standing, and the last with the bonus it paid. */
export const targetDownText = (left) => `TARGET DESTROYED · ${left} LEFT`;
/**
 * A convoy's vehicle in its shelter, with the share of the surface bonus it took (`cost`): the first said as the
 * convoy's (a brood's on an alien world), each after as another.
 */
export const escapedText = ({ kind, first, cost }) => `${!first ? 'ANOTHER' : kind === 'brood' ? 'BROOD' : 'CONVOY'} ESCAPED · −${scoreText(cost)} BONUS`;
export const DOME_DOWN_TEXT = 'SHIELD DOME DOWN · ITS TARGET IS OPEN';
/** The first time you hit a shield dome in a run: the two ways through it (its generator's marker blinks with it). */
export const SHIELDED_TEXT = 'SHIELDED · DESTROY ITS GENERATOR\nOR BREAK IT WITH HEAVY FIRE';
/**
 * SHIELDED_TEXT for a dome powered by what stands of its sources: its `generator` (a city district's) and its `relays`
 * (a shield network's, out on the ground or on a city's roofs).
 */
export function shieldedText({ generator, relays }) {
  if (!relays) return SHIELDED_TEXT;
  const them = relays === 1 ? 'RELAY' : `${relays} RELAYS`;
  return `SHIELDED · DESTROY ITS ${generator ? `GENERATOR AND ${them}` : them}\nOR BREAK IT WITH HEAVY FIRE`;
}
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
/**
 * Whether enemy `e` has a ground marker of `kind` (one of MARK_ORDER): 'target' a surface's objective, 'relay' one
 * powering a dome over a target still standing (see relayGuarding, asked only for a relay), 'radar' a guard that calls
 * reinforcements (see sim/world.js spawnGround).
 */
export function groundMark(sim, e, kind) {
  const of = !e.alive ? null : e.objective ? 'target' : e.relay ? 'relay' : e.caller ? 'radar' : null;
  return of === kind && (kind !== 'relay' || relayGuarding(sim, e));
}
/** The ground markers in the order they take the pool: the targets first, then the relays, then the radars. */
export const MARK_ORDER = Object.freeze(['target', 'relay', 'radar']);
/**
 * Room in the pool for this many radars past the most targets and relays a surface stands: the most radars any surface
 * stood over sectors 4–30, every biome, seeds 1–12 (a city). A radar takes any slot free, so more are marked as the
 * targets fall; past the pool, the rest wait for one.
 */
export const RADAR_MARKS = 6;
/** Ground markers: a city's required targets (a district's target and generator each) or a surface's, relays and radars. */
export const TARGET_MARKERS = Math.max(MAX_TARGETS, 2 * MAX_DISTRICTS) + MAX_RELAYS + RADAR_MARKS;
/** Seconds a dome's generator's marker blinks after SHIELDED_TEXT. */
export const GENERATOR_BLINK = 4;
/** A dome broken by heavy fire, and back up when its generator still stands. */
export const DOME_BREAK_TEXT = 'SHIELD DOME BROKEN · STRIKE BEFORE IT RETURNS';
export const DOME_BACK_TEXT = 'SHIELD DOME BACK UP';
/** What the HUD says as a hostile satellite falls, by role. */
export const HOSTILE_DOWN = Object.freeze({ relay: 'RELAY DOWN · REINFORCEMENTS CUT', tender: 'MINE TENDER DOWN' });
export const objectiveText = (bonus, deduction = 0) => `GROUND TARGETS DESTROYED · +${scoreText(bonus)}${deduction > 0 ? ` · −${scoreText(deduction)} ESCAPED` : ''}`;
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
  arrow.setAttribute('transform', `translate(${edgeAt.x},${edgeAt.y}) rotate(${(ang * 180) / Math.PI + 90})`);
}

const tinted = new WeakMap();
/** Colour `el` in side mark `mark` (null: its own CSS colour), written only when it changes. */
function tint(el, mark) {
  if (tinted.get(el) === mark) return;
  tinted.set(el, mark);
  el.style.color = mark ? mark.css : '';
}

const onScreen = (s, width, height) => s.inFront && s.x >= 0 && s.x <= width && s.y >= 0 && s.y <= height;

export function createHud(root) {
  root.replaceChildren();
  const overlay = svg('svg', { class: 'hud-svg' }, root);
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
  // A bomber on its run at a capital's parts: a small downward triangle with BOMBER under it, in view only, azure for
  // your side's, red for the rival's.
  const bomberMarks = Array.from({ length: BOMBER_MARKS }, () => {
    const mark = svg('g', { class: 'bomber-mark' }, overlay);
    svg('polygon', { points: '-6,-4 6,-4 0,5' }, mark);
    svg('text', { y: 17 }, mark).textContent = 'BOMBER';
    return mark;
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
  // Each named pilot flying: an open red diamond with their callsign in view (in their side's mark), a red edge arrow
  // out of it, at any range.
  const pilotEls = Array.from({ length: PILOT_MARKS }, () => {
    const mark = svg('g', { class: 'pilot-mark' }, overlay);
    svg('polygon', { points: '0,-12 12,0 0,12 -12,0' }, mark);
    return { mark, label: svg('text', { y: ACE_LABEL_Y }, mark), arrow: svg('polygon', { class: 'arrow arrow-ace', points: '0,-11 8,8 0,4 -8,8' }, overlay) };
  });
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
  const wingMarks = Array.from({ length: MAX_WING }, () => {
    const mark = svg('g', { class: 'wing-mark' }, overlay);
    svg('polyline', { points: '-8,-4 0,4 8,-4' }, mark);
    const second = svg('polyline', { points: '-8,-9 0,-1 8,-9' }, mark);
    return {
      mark, second, label: svg('text', { y: -10 }, mark),
      arrow: svg('polygon', { class: 'arrow arrow-ally', points: '0,-9 7,7 0,3 -7,7' }, overlay),
    };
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
  const warp = el('div', 'warp-flash', root);
  let warpLevel = 0;
  const entry = el('div', 'entry-wash', root);

  const gauges = el('div', 'gauges', root);
  const shield = gauge(gauges, 'SHIELD', 'g-shield');
  const hull = gauge(gauges, 'HULL', 'g-hull');
  const boost = gauge(gauges, 'BOOST', 'g-boost');
  const radar = createRadar(gauges); // above the gauges, rising with them
  const blips = createBlips();
  const links = createLinks();
  let blinkIds = [], blinkUntil = -Infinity; // the ships whose objective markers blink, until this sim time (see blinkTarget)

  // Top centre while a boss lives: its name, its tags (see bossTags), the hull bar with a shield line and the phase marks, and
  // while it is split into shards a thin strip under it that empties as its fuse runs down.
  const bossEl = el('div', 'boss', root);
  const bossHead = el('div', 'boss-head', bossEl);
  const bossName = el('span', 'boss-name', bossHead);
  const bossTag = el('span', 'boss-tag', bossHead);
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
    const fill = el('div', 'battle-hull', el('div', 'battle-track', box));
    return { name, state, fill };
  };
  const battleOurs = battleSide('ours'), battleTheirs = battleSide('theirs');
  battleEl.hidden = true;

  const status = el('div', 'status', root);
  const sector = el('div', 'status-sector', status);
  const phase = el('div', 'status-phase', status);
  const twist = el('div', 'status-twist', status);
  const callsEl = el('div', 'status-calls', status);
  const capitalsEl = el('div', 'status-capitals', status); // a capital raid's line (see raidLine)
  capitalsEl.hidden = true;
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
  const msg = el('div', 'message', root);
  const noticeEl = el('div', 'lock-notice', root);
  const hintEl = el('div', 'steer-hint', root);
  const warnings = el('div', 'warnings', root); // under the reticle: LOCK, MISSILE under it, and a Tether's TRACTOR LOCK
  const lockWarnEl = el('div', 'lock-warn', warnings);
  const missileWarnEl = el('div', 'missile-warn', warnings);
  const tractorWarnEl = el('div', 'lock-warn', warnings);
  const cloakTint = el('div', 'cloak-tint', root);
  const scanRing = el('div', 'scan-ring', root); // a scanner pulse's sweep, replayed on each use
  const ionStatic = el('div', 'ion-static', root);
  const notice = noticeClock(NOTICE_SECONDS);
  let msgTimer = 0;

  // Atop the left column, over the roster: your mates' callouts (see hearCallout), in a feed of their own so they never
  // take the message slot the game's own messages use. Each line joins and leaves as itself (see showComms).
  const comms = el('div', 'comms', gauges);
  comms.setAttribute('aria-live', 'polite');
  const feed = [], commsShown = new Map();
  function updateComms(dt) {
    ageComms(feed, dt);
    showComms(comms, feed, commsShown);
  }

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
      box.hidden = rows.length === 0;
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
      ui.left.textContent = r.left ?? '';
      ui.line.classList.toggle('taken', Boolean(r.taken || r.lost)); // a rider holds it, or the Bloom has it for good
      ui.line.classList.toggle('targeted', Boolean(r.targeted));
      if (ui.pips) ui.pips.textContent = '●'.repeat(r.chips.find((c) => c.id === 'flares')?.pips ?? 0); // a flares module's throws count down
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
  const kitRow = el('div', 'kit-row', bay);
  const supplyBar = el('div', 'supplies', kitRow);
  const moduleBar = el('div', 'modules', kitRow);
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
      ui.cell.dataset.state = r.state;
      ui.dial.style.setProperty('--sweep', r.sweep.toFixed(3));
      ui.time.textContent = r.state === 'ready' ? '' : moduleTime(r.left);
    });
  }

  let shownSupplies = '';
  let supplyUi = [];
  let supplyNext = null;
  function updateSupplies(player) {
    const rows = consumableRows(player);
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
      supplyNext.hidden = rows.filter((r) => !r.out).length < 2; // the next key switches, when there is a choice
      const next = keyText('nextConsumable'); // read each frame: a rebind changes no layout here
      if (supplyNext.textContent !== next) supplyNext.textContent = next;
    }
    const use = keyText('useConsumable');
    rows.forEach((r, i) => {
      const ui = supplyUi[i];
      ui.cell.classList.toggle('selected', r.selected);
      ui.cell.classList.toggle('out', r.out);
      ui.cell.dataset.key = r.selected ? use : '';
      ui.count.textContent = `×${r.count}`;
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
      lockMark.setAttribute('transform', `translate(${sp.x},${sp.y}) scale(${size})`);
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
      mark.setAttribute('transform', `translate(${sp.x},${sp.y - 22}) scale(5)`);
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
    el.setAttribute('cx', cx); el.setAttribute('cy', cy);
    el.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
    el.setAttribute('stroke-dasharray', `${(len * share).toFixed(1)} ${len.toFixed(1)}`);
  }

  const w = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const aimPoint = new THREE.Vector3();
  const inv = new THREE.Quaternion();

  return {
    message(text, seconds = 2) {
      msg.textContent = text;
      msg.classList.add('show');
      msgTimer = seconds;
    },
    /** Blink the objective markers (or edge arrows) of the ships `ids` (one id, or a list) from sim time `now` for `seconds`. */
    blinkTarget(ids, seconds, now) {
      blinkIds = Array.isArray(ids) ? ids : [ids];
      blinkUntil = now + seconds;
    },
    /** A squadron mate's callout (a `callout` event): a line in the comms feed (see hearCallout), never the message. */
    callout(ev) {
      hearCallout(feed, ev);
    },
    /** The frame probe's line under the FPS, or null to hide it. */
    setProbe(text) {
      probeEl.hidden = text === null;
      if (text !== null) probeEl.textContent = text;
    },
    /** The atmosphere wash over the screen: heat at the edges, cloud in the middle, `level` 0 (none) to 1 (covered). */
    setEntry(level) {
      entry.style.opacity = level.toFixed(3);
    },
    /** A consumable was used: the consumables row flashes, and a scanner pulse sweeps its ring out from the ship. */
    consumableUsed(id) {
      for (const [target, cls] of [[supplyBar, SUPPLY_FLASH], ...(id === 'scanner' ? [[scanRing, 'sweep']] : [])]) {
        target.classList.remove(cls);
        void target.offsetWidth; // restart the animation
        target.classList.add(cls);
      }
    },
    /** The jump to the next sector: the screen flashes cyan-white and fades back over WARP_FADE. */
    warpFlash() {
      warpLevel = 1;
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
      overlay.setAttribute('viewBox', `0 0 ${width} ${height}`);
      const p = sim.player;
      shield(p.dmg.shield, p.dmg.shieldMax);
      hull(p.dmg.hull + p.dmg.flesh, p.dmg.hullMax + p.dmg.fleshMax); // a Bloom pilot's flesh is hull that heals (see sides.js)
      boost(p.flight.boost, sim.playerParams.boostMax);
      sector.textContent = runLabel(sim);
      phase.textContent = phaseLabel(sim);
      twist.textContent = twistTag(sim);
      callsEl.textContent = callsText(sim);
      const readout = raidLine(sim);
      capitalsEl.hidden = readout === null;
      if (readout !== null) capitalsEl.textContent = readout;
      const bay = bayLine(sim);
      bayEl.textContent = bay.text;
      bayEl.classList.toggle('fast', bay.fast);
      score.textContent = scoreText(sim.score);
      comboEl.textContent = comboText(sim);
      comboRow.classList.toggle('on', sim.comboTimer > 0);
      comboFill.style.transform = `scaleX(${(sim.comboTimer / COMBO_WINDOW).toFixed(3)})`;
      lowEl.classList.toggle('on', sim.low?.on === true);
      lockWarnEl.textContent = lockWarning(sim);
      missileWarnEl.textContent = missileWarning(incoming);
      missileWarnEl.classList.toggle('urgent', incoming[0]?.urgent === true);
      tractorWarnEl.textContent = tractorWarning(sim);
      fpsEl.textContent = `${Math.round(fps)} FPS`;
      const bar = bossBar(sim);
      bossEl.hidden = bar === null;
      if (bar) {
        if (!bossMarks) bossMarks = bar.marks.map((m) => { const k = el('i', 'boss-mark', bossTrack); k.style.left = `${m * 100}%`; return k; });
        bossName.textContent = bar.name;
        const tags = bossTags(bar);
        if (tags !== bossTag.textContent) bossTag.textContent = tags;
        bossTag.hidden = tags === '';
        bossEl.classList.toggle('sealed', bar.sealed > 0);
        bossHull.style.transform = `scaleX(${bar.hull.toFixed(4)})`;
        bossShield.style.transform = `scaleX(${bar.shield.toFixed(4)})`;
        bossFuse.hidden = bar.fuse === null;
        if (bar.fuse !== null) bossFuseFill.style.transform = `scaleX(${bar.fuse.toFixed(4)})`;
      }
      const bars = battleBars(sim);
      battleEl.hidden = bars === null;
      if (bars) {
        for (const [box, b] of [[battleOurs, bars.ours], [battleTheirs, bars.theirs]]) {
          box.name.textContent = b.name;
          box.state.textContent = b.state;
          box.fill.style.transform = `scaleX(${b.hull.toFixed(4)})`;
        }
      }

      const cx = width / 2, cy = height / 2;
      aimCircle.setAttribute('cx', cx); aimCircle.setAttribute('cy', cy);
      overlay.classList.toggle('dead', !p.alive);

      // Unlocked (and no lock on its way): the cursor steers, so it is drawn as a dot in place of the hidden pointer.
      // Until it has been to the centre the dead zone's ring calls it in, with a hint; the lock notice says why for
      // a few seconds and fades.
      const marks = steerMarks(input);
      document.body.toggleAttribute('data-unlocked', marks.dot);
      const said = lockNotice(input);
      noticeEl.textContent = said;
      noticeEl.classList.toggle('show', notice.step(said, dt));
      const hint = steerHint(input);
      hintEl.textContent = hint;
      hintEl.classList.toggle('show', hint !== '');
      hintEl.style.top = `${steerHintTop(width, height)}px`;
      const dz = STEER_DEAD_ZONE * Math.min(width, height) / 2;
      deadZone.setAttribute('cx', cx); deadZone.setAttribute('cy', cy); deadZone.setAttribute('r', dz);
      deadZone.style.display = marks.ring ? '' : 'none';
      const c = marks.dot ? input.cursor : null;
      steer.style.display = c ? '' : 'none';
      if (c) { steer.setAttribute('cx', c.x); steer.setAttribute('cy', c.y); }

      // One arrow per enemy that flies on its own (a boss's parts ride on it; ground targets have their own markers)
      // and has shown itself (a dormant mimic has not), as many as the pool holds: the field's room and the sector's
      // hostile satellite, which counts outside them, and the fins beyond the room their shoals take (a jelly's brood
      // can take the field past that). While a scan runs, every enemy it marks (see scanMark) gets an arrow at any
      // range, ground guns and hidden ones too, and a ring while it is in view.
      const me = view.poseOf(p);
      radar.update(blips, radarBlips(sim, me, incoming, blips), sidesPresent(sim), p.side, links, radarLinks(sim, me, links));
      const scanning = sim.scan > 0 && p.alive;
      let shown = 0, scanned = 0;
      for (const e of sim.enemies) {
        const scan = scanning ? scanMark(e) : null;
        if (e === sim.courier || (!scan && (riding(e) || e.grounded || e.hidden)) || shown >= arrows.length) continue; // the courier has its own mark
        const arrow = arrows[shown++];
        const at = view.poseOf(e).position;
        const s = projectToScreen(at, camera, width, height);
        const seen = onScreen(s, width, height);
        if (!seen && (scan || at.distanceTo(me.position) < arrowRange(e)) && p.alive) {
          edgeArrow(arrow, s, cx, cy);
          arrow.style.display = '';
          tint(arrow, markOf(e, sim));
          arrow.classList.toggle('arrow-danger', dangerous(e));
          arrow.classList.toggle('arrow-boss', e === sim.boss);
          arrow.classList.toggle('arrow-hidden', scan === 'hidden');
        } else {
          arrow.style.display = 'none';
        }
        if (scan && seen) {
          const ring = scanMarks[scanned++];
          ring.setAttribute('cx', s.x); ring.setAttribute('cy', s.y);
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
        gateMark.setAttribute('transform', `translate(${gs.x},${gs.y})`);
        gateLabel.textContent = gateText(sim.gate.pos.distanceTo(me.position), sim.gate.hole);
      } else if (gateOn) edgeArrow(gateArrow, gs, cx, cy);

      const heading = approachOf(sim), bs = heading ? projectToScreen(heading.mouth, camera, width, height) : null;
      const baySeen = heading !== null && onScreen(bs, width, height);
      bayMark.style.display = baySeen ? '' : 'none';
      if (baySeen) {
        bayMark.setAttribute('transform', `translate(${bs.x},${bs.y})`);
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
        planetMark.setAttribute('transform', `translate(${ps.x},${ps.y})`);
        planetLabel.textContent = mark.open ? planetText(Math.max(0, planetAt.distanceTo(me.position) - descent.radius * ATMOSPHERE_SHELL)) : descentShut(sim.waveTotal);
      } else if (descent) edgeArrow(planetArrow, ps, cx, cy);

      // Each standing objective target, then each relay powering a dome over one, then each radar (see groundMark): a
      // marker with its distance (a radar's named) while it is in view, an edge arrow while it is not.
      let marked = 0;
      for (const kind of MARK_ORDER) for (const e of sim.enemies) {
        if (!p.alive || marked >= targetMarks.length || !groundMark(sim, e, kind)) continue;
        const { mark, label, arrow } = targetMarks[marked++];
        const blink = blinkIds.includes(e.id) && sim.time < blinkUntil;
        if (mark.classList.contains('blink') !== blink) { mark.classList.toggle('blink', blink); arrow.classList.toggle('blink', blink); }
        const at = view.poseOf(e).position;
        const s = projectToScreen(at, camera, width, height);
        const seen = onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = seen ? 'none' : '';
        if (seen) {
          mark.setAttribute('transform', `translate(${s.x},${s.y})`);
          label.textContent = kind === 'radar' ? radarText(at.distanceTo(me.position)) : targetText(at.distanceTo(me.position));
        } else edgeArrow(arrow, s, cx, cy);
      }
      for (let i = marked; i < targetMarks.length; i++) targetMarks[i].mark.style.display = targetMarks[i].arrow.style.display = 'none';

      // Each fighter making for its bay: its mark in view (a fighter repaired aboard comes back whole).
      const docking = p.alive ? dockingFighters(sim) : [];
      dockMarks.forEach((mark, i) => {
        const e = docking[i], s = e ? projectToScreen(view.poseOf(e).position, camera, width, height) : null;
        const seen = Boolean(e) && onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        if (seen) mark.setAttribute('transform', `translate(${s.x},${s.y - 8 - bracketSize(view.poseOf(e).position.distanceTo(camera.position)) / 2})`);
      });

      // Each bomber on its run: its mark in view.
      const bombers = p.alive ? bombersOnRun(sim) : [];
      bomberMarks.forEach((mark, i) => {
        const b = bombers[i], s = b ? projectToScreen(view.poseOf(b.ship).position, camera, width, height) : null;
        const seen = Boolean(b) && onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        if (!seen) return;
        mark.classList.toggle('ours', b.ours);
        mark.setAttribute('transform', `translate(${s.x},${s.y - 8 - bracketSize(view.poseOf(b.ship).position.distanceTo(camera.position)) / 2})`);
      });

      // Each wreck the Bloom is claiming: its ring and seconds left, in view.
      const waking = p.alive ? wakingWrecks(sim) : [];
      wakeMarks.forEach(({ mark, label }, i) => {
        const w = waking[i], s = w ? projectToScreen(view.poseOf(w.ship).position, camera, width, height) : null;
        const seen = Boolean(w) && onScreen(s, width, height);
        mark.style.display = seen ? '' : 'none';
        if (!seen) return;
        mark.setAttribute('transform', `translate(${s.x},${s.y})`);
        label.textContent = `WAKING ${w.left}`;
      });

      // A bounty's ace while it flies: a marker with its name in view, an edge arrow out of it, at any range.
      names.length = 0;
      const ace = p.alive ? liveAce(sim) : undefined;
      const as = ace ? projectToScreen(view.poseOf(ace).position, camera, width, height) : null;
      const aceSeen = ace && onScreen(as, width, height);
      aceMark.style.display = aceSeen ? '' : 'none';
      aceArrow.style.display = ace && !aceSeen ? '' : 'none';
      if (aceSeen) {
        aceMark.setAttribute('transform', `translate(${as.x},${as.y})`);
        aceLabel.textContent = aceName(ace);
        tint(aceLabel, markOf(ace, sim));
        foeName(aceLabel, aceLabel.textContent, as.x, as.y + ACE_LABEL_Y, view.poseOf(ace).position.distanceTo(me.position));
      } else if (ace) edgeArrow(aceArrow, as, cx, cy);

      // Each named pilot flying: their marker and callsign in view, an edge arrow out of it, at any range.
      const pilots = p.alive ? pilotMarks(sim) : [];
      pilotEls.forEach(({ mark, label, arrow }, i) => {
        const m = pilots[i];
        const ps = m ? projectToScreen(view.poseOf(m.ship).position, camera, width, height) : null;
        const seen = m && onScreen(ps, width, height);
        mark.style.display = seen ? '' : 'none';
        arrow.style.display = m && !seen ? '' : 'none';
        if (seen) {
          mark.setAttribute('transform', `translate(${ps.x},${ps.y})`);
          label.textContent = m.label;
          tint(label, markOf(m.ship, sim));
          foeName(label, m.label, ps.x, ps.y + ACE_LABEL_Y, view.poseOf(m.ship).position.distanceTo(me.position));
        } else if (m) edgeArrow(arrow, ps, cx, cy);
      });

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
          mark.setAttribute('transform', `translate(${s.x},${top})`);
          const said = wingLabel(w, far);
          label.textContent = said.taken ? `${said.callsign} TAKEN` : said.lost ? `${said.callsign} LOST` : said.callsign;
          mark.classList.toggle('taken', said.taken || said.lost); // in the Bloom's mark colour, a rider on it
          second.style.display = said.elite ? '' : 'none';
          label.setAttribute('y', said.elite ? -15 : -10); // above the doubled chevron
          label.style.opacity = said.alpha.toFixed(2);
          named(label, label.textContent, s.x, top + (said.elite ? -15 : -10), far);
        } else if (arrow.style.display === '') edgeArrow(arrow, s, cx, cy);
      }
      for (let i = winged; i < wingMarks.length; i++) wingMarks[i].mark.style.display = wingMarks[i].arrow.style.display = 'none';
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
          m.mark.setAttribute('transform', `translate(${os.x},${os.y})`);
          let base = COURIER_LABEL_Y;
          if (!isCourier) {
            const half = bracketSize(at.distanceTo(camera.position)) / 2 + 8;
            m.corners.setAttribute('d', freighterBox(half));
            m.track.setAttribute('x', -half); m.track.setAttribute('y', half + 5);
            m.hull.setAttribute('x', -half); m.hull.setAttribute('y', half + 5);
            m.track.setAttribute('width', 2 * half);
            m.hull.setAttribute('width', 2 * half * (o.dmg.hull / o.dmg.hullMax));
            base = half + 22;
          }
          const w = m.label.textContent.length * LABEL_CHAR + 4; // labels never overlap: a later one in the list (lane order) steps down a line
          const y = stackedY(placedX, placedY, placedW, placed, os.x, os.y + base, w);
          placedX[placed] = os.x; placedY[placed] = y; placedW[placed++] = w;
          m.label.setAttribute('y', y - os.y);
        } else {
          edgeArrow(m.arrow, os, cx, cy);
          const inward = isCourier ? 30 : 24, wide = 46; // the label sits inside the arrow, clear of the edge it is pinned to
          m.arrowLabel.setAttribute('x', edgeAt.x - edgeAt.cos * (inward + wide * Math.abs(edgeAt.cos)));
          m.arrowLabel.setAttribute('y', edgeAt.y - edgeAt.sin * inward + 4);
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
      if (lockSeen) lockChevron.setAttribute('transform', `translate(${ls.x},${ls.y - 22 - bracketSize(view.poseOf(locker).position.distanceTo(camera.position)) / 2})`);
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
        if (seen) mark.setAttribute('transform', `translate(${ms.x},${ms.y})${m.urgent ? ' scale(1.4)' : ''}`);
        else edgeArrow(arrow, ms, cx, cy);
      });

      const target = p.alive && p.target?.alive ? p.target : null;
      const targetAt = target ? view.poseOf(target).position : null;
      if (p.alive) {
        // Drawn where the guns converge: the lead point's range with a target, as the sim aims them.
        const range = target && p.hasLead ? p.lead.distanceTo(p.flight.position) : CONVERGE_RANGE;
        const s = projectToScreen(boresight(me.position, me.quaternion, range, aimPoint), camera, width, height);
        sight.setAttribute('transform', `translate(${s.x},${s.y})`);
        sight.classList.toggle('hot', p.onTarget);
      }

      if (targetAt) {
        rel.copy(target.flight.velocity).sub(p.flight.velocity);
        const s = projectToScreen(targetAt, camera, width, height);
        const size = bracketSize(targetAt.distanceTo(camera.position));
        bracket.setAttribute('x', s.x - size / 2); bracket.setAttribute('y', s.y - size / 2);
        bracket.setAttribute('width', size); bracket.setAttribute('height', size);
        bracket.style.display = '';
        tint(bracket, markOf(target, sim));
        plateText.textContent = targetLine(target, sim);
        tint(plateText, markOf(target, sim));
        plateText.setAttribute('x', s.x); plateText.setAttribute('y', s.y + Math.max(size / 2, target.ace || target.pilot ? ACE_LABEL_Y : 0) + 14); // under an ace's or a pilot's name
        plateText.style.display = '';
        const aim = leadTarget(me.position, targetAt, rel, p.primary.shot.speed, w); // as the sim aims the guns
        if (aim) {
          const l = projectToScreen(aim, camera, width, height);
          lead.setAttribute('transform', `translate(${l.x},${l.y - 8.5}) rotate(45)`);
          lead.style.display = '';
        } else lead.style.display = 'none';
      } else {
        bracket.style.display = 'none';
        plateText.style.display = 'none';
        lead.style.display = 'none';
      }

      updatePanel(p);
      updateModules(p);
      updateSupplies(p);
      updateRoster(sim);
      cloakTint.classList.toggle('on', p.cloaked);
      ionStatic.classList.toggle('on', sim.twist === 'ion' && p.alive);
      updateCues(p, view, camera, width, height, cx, cy);

      for (const side of Object.keys(flashLevel)) {
        flashLevel[side] = Math.max(0, flashLevel[side] - FLASH_FADE * dt);
        flash[side].style.opacity = flashLevel[side].toFixed(3);
      }
      warpLevel = Math.max(0, warpLevel - dt / WARP_FADE);
      warp.style.opacity = warpLevel.toFixed(3);
      if (msgTimer > 0) {
        msgTimer -= dt;
        if (msgTimer <= 0) msg.classList.remove('show');
      }
      updateComms(dt);
    },
  };
}
