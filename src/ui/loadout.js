// The loadout's rows and picks, as the dock's Loadout tab shows and edits them: the primary, what sits in each open
// secondary and module slot, the shield and the flown side's ability, with each item's numbers as the ship gets them
// (the pulse blasters and the shields follow the tuning panel); and the consumable kinds carried into a run. See
// ui/dock.js.
import { ITEMS, MIN_LEVEL, ownAbility, statsFor, itemFor } from '../sim/arsenal.js';
import { ABILITY_SEATS, mergeLoadout, seatOf } from '../sim/loadout.js';
import { createPrimary, primaryShot } from '../sim/guns.js';
import { moduleStats, shieldFor } from '../sim/modules.js';
import { lanceDamage, secondaryStats } from '../sim/weapons.js';

const round2 = (v) => String(Math.round(v * 100) / 100);
const seconds = (v) => `${round2(v)} s`;
const perSecond = (v) => `${round2(v)} /s`;
const times = (v) => `×${round2(v)}`;
const percent = (v) => `${Math.round(v * 100)}%`;
const degrees = (v) => `${Math.round(v)}°`;
const degreesPerSecond = (v) => `${Math.round((v * 180) / Math.PI)}°/s`; // from radians a second

/** The numbers each item shows, in order: [key into its numbers (see numbersOf), label, format]. */
const CHARGES = [['charges', 'Charges', round2], ['recharge', 'Recharge', seconds]];
const SHIELD = [['capacity', 'Capacity', round2], ['regenDelay', 'Recharge delay', seconds], ['regenRate', 'Recharge rate', perSecond]];
const TIMED = [['duration', 'Duration', seconds], ['cooldown', 'Cooldown', seconds]];
const SHOWN = {
  pulse: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2]],
  scatter: [['rate', 'Fire rate', perSecond], ['close', 'Pellet damage up close', round2], ['endDamage', 'Pellet damage at full reach', round2], ['pellets', 'Pellets', round2], ['range', 'Range', round2]],
  rail: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2], ['pierce', 'Pierces', round2]],
  needlegun: [['rate', 'Fire rate', perSecond], ['damage', 'Damage per dart', round2], ['turn', 'Homing', degreesPerSecond], ['range', 'Range', round2]],
  arccaster: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2], ['leaps', 'Leaps', round2], ['leap', 'Leap reach', round2], ['falloff', 'Each leap', percent], ['range', 'Range', round2]],
  ricochet: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2], ['bounces', 'Bounces', round2], ['bounceShare', 'Bounce damage', percent], ['bounceReach', 'Bounce reach', round2], ['range', 'Range', round2]],
  beamcarbine: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2], ['startDamage', 'Start damage', round2], ['warmUp', 'Warm-up', seconds], ['range', 'Range', round2]],
  massdriver: [['rate', 'Fire rate', perSecond], ['openRate', 'Opening rate', perSecond], ['damage', 'Damage', round2], ['spinUp', 'Spin-up', seconds], ['range', 'Range', round2]],
  acidsprayer: [
    ['rate', 'Fire rate', perSecond], ['damage', 'Damage per droplet', round2], ['pellets', 'Droplets', round2],
    ['burn', 'Burn', perSecond], ['burnTime', 'Burns for', seconds], ['range', 'Range', round2],
  ],
  seeker: [['damage', 'Damage', round2], ['lockTime', 'Lock time', seconds], ...CHARGES],
  penetrator: [['damage', 'Damage', round2], ['lockTime', 'Lock time', seconds], ['breachFactor', 'Breach', times], ['chain', 'Ships breached', round2], ['linkFactor', 'Breach, chained', times], ['chainReach', 'Chain reach', round2], ['breachTime', 'Breach time (big)', seconds], ...CHARGES],
  swarm: [['damage', 'Damage per missile', round2], ['targets', 'Targets', round2], ['perTarget', 'Missiles per target', round2], ...CHARGES],
  lance: [
    ['damage', 'Damage', round2], ['fullDamage', 'Overcharged', round2], ['chargeTime', 'Charge time', seconds],
    ['overchargeTime', 'Overcharge time', seconds], ['range', 'Range', round2], ...CHARGES,
  ],
  flak: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ...CHARGES],
  mines: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ['maxLive', 'Mines out at once', round2], ...CHARGES],
  emp: [['radius', 'Radius', round2], ['stun', 'Stun', seconds], ...CHARGES],
  siegemortar: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ['range', 'Range', round2], ...CHARGES],
  sporepod: [['damage', 'Damage a second inside', round2], ['blast', 'Cloud radius', round2], ['linger', 'Lingers', seconds], ['range', 'Range', round2], ...CHARGES],
  standard: SHIELD,
  rapid: SHIELD,
  bulwark: SHIELD,
  nova: [...SHIELD, ['novaDamage', 'Shockwave damage', round2], ['novaRadius', 'Shockwave radius', round2]],
  refractor: [...SHIELD, ['returnShare', 'Turned back', percent]],
  cloak: TIMED,
  repair: [['amount', 'Hull restored', round2], ['duration', 'Over', seconds], ['cooldown', 'Cooldown', seconds]],
  overdrive: [...TIMED, ['rateMul', 'Fire rate', times], ['damageMul', 'Damage', times]],
  drone: [...TIMED, ['damage', 'Damage', round2], ['fireRate', 'Fire rate', perSecond]],
  flares: [['count', 'Flares', round2], ['cooldown', 'Cooldown', seconds], ['burn', 'Burn time', seconds], ['seek', 'Seek range', round2], ['damage', 'Damage', round2]],
  arcburst: [['damage', 'Damage', round2], ['radius', 'Radius', round2], ['cooldown', 'Cooldown', seconds]],
  phaseblink: [['distance', 'Jump', round2], ['duration', 'Out of phase', seconds], ['cooldown', 'Cooldown', seconds]],
  beamsurge: [...TIMED, ['pierce', 'Ships pierced', round2]],
  tractorclamp: [['duration', 'Hold', seconds], ['cooldown', 'Cooldown', seconds], ['reach', 'Reach', round2]],
  armoursurge: [...TIMED, ['taken', 'Damage taken', times]],
  mortarstrike: [
    ['shells', 'Shells', round2], ['damage', 'Damage per shell', round2], ['blast', 'Burst radius', round2],
    ['delay', 'Delay', seconds], ['cooldown', 'Cooldown', seconds], ['reach', 'Reach', round2],
  ],
  aegisbubble: [...TIMED, ['capacity', 'Bubble on each wingman', round2], ['own', 'Bubble on you', round2], ['radius', 'Reach', round2]],
  needles: [...TIMED, ['screen', 'Screen reach', round2], ['gap', 'Shoots one down every', seconds]],
  barrier: [...TIMED, ['width', 'Wall radius', round2]],
  ramprow: [...TIMED, ['damage', 'Ram damage', round2], ['hold', 'Hold', seconds]],
  talons: [...TIMED, ['damage', 'Damage', round2], ['rate', 'Fire rate', perSecond]],
  siegelock: [...TIMED, ['rateMul', 'Fire rate', times], ['damageMul', 'Damage', times]],
  launchrider: [['duration', 'Rides', seconds], ['cooldown', 'Cooldown', seconds], ['reach', 'Reach', round2]],
  wakewreck: [['duration', 'Fights', seconds], ['cooldown', 'Cooldown', seconds], ['reach', 'Reach', round2], ['hull', 'Rises at', percent], ['recent', 'Wrecks within', seconds]],
  callshoal: [['count', 'Skimmers', round2], ...TIMED],
  regrow: [['heal', 'Hull regrown', percent], ['cooldown', 'Cooldown', seconds]],
  acidspit: [['damage', 'Damage', round2], ['burn', 'Burn', perSecond], ['burnTime', 'Burns for', seconds], ['reach', 'Reach', round2], ['cooldown', 'Cooldown', seconds]],
  starfall: [['duration', 'Holds', seconds], ['cooldown', 'Cooldown', seconds], ['harm', 'Damage of each shot', times], ['wide', 'Reaches off your nose', degrees]],
  shed: [['duration', 'Husk lasts', seconds], ['cooldown', 'Cooldown', seconds], ['reach', 'Husk draws within', round2], ['pull', 'Missiles turned within', round2]],
};

/**
 * An item's numbers as `ship` gets them, as the sim arms them: a primary's shot at `tuning` through the ship's gun (the
 * mass driver's rate spun up, `openRate` unspun; the beam carbine's damage warm, `startDamage` cold), a
 * shield at `tuning` scaled by the ship's shield multiplier, a secondary's and a module's the ship's (see
 * weapons.js secondaryStats, modules.js moduleStats), and the Lance's fully overcharged shot.
 */
function numbersOf(group, item, tuning, ship) {
  if (group === 'primary') { // a ramped gun's numbers (see guns.js stepPrimary) at no ramp, its rate and damage at full too
    const gun = createPrimary(item.id, item.level, { player: true });
    const shot = { ...primaryShot(gun, tuning, null, ship) };
    gun.ramp = 1;
    const full = primaryShot(gun, tuning, null, ship);
    return { ...gun.stats, ...shot, close: shot.damage * (shot.taper?.near ?? 1), endDamage: shot.damage * (shot.taper?.share ?? 1), rate: 1 / full.period, openRate: 1 / shot.period, damage: full.damage, startDamage: shot.damage, range: shot.speed * shot.life };
  }
  if (group === 'shield') {
    const s = shieldFor(item, tuning);
    return { ...s, capacity: s.capacity * ship.shield };
  }
  if (group === 'module') return moduleStats(item.id, item.level, ship);
  if (group === 'ability') { // its item's numbers: the ship's module perks are a module's (see sim/abilities.js)
    const st = statsFor(item.id, item.level);
    return { ...st, taken: 1 - (st.cut ?? 0) };
  }
  const st = secondaryStats(item.id, item.level, ship);
  return item.id === 'lance' ? { ...st, fullDamage: lanceDamage(st, 1) } : st; // its shot held to full overcharge
}

/**
 * Item `item` (`{ id, level }`, or null for none) in `group`'s `slot` as a row: its `id`, `level` and `name`, and its
 * numbers at `tuning` on `ship` as [label, text] (`stats`): the loadout's rows, and each choice the Loadout tab offers.
 */
export function row(group, slot, item, tuning, ship) {
  if (!item) return { group, slot, id: null, level: null, name: 'Empty', stats: [] };
  const n = numbersOf(group, item, tuning, ship);
  return { group, slot, id: item.id, level: item.level, name: ITEMS[item.id].name, stats: SHOWN[item.id].map(([key, label, fmt]) => [label, fmt(n[key])]) };
}

/**
 * The loadout's rows in order — the primary, each open secondary slot, the shield, each open module slot, and the
 * ability slot of the side `ship` flies for (its slot is the seat's index in loadout.js ABILITY_SEATS; none unaligned, but on a
 * ship with an ability of its own) — with what
 * is in each, at what level, and its numbers there at `tuning` on `ship` (see progress.js shipStats) as [label, text].
 */
export function loadoutRows(loadout, tuning, ship) {
  return [
    row('primary', 0, loadout.primary, tuning, ship),
    ...loadout.secondaries.slice(0, loadout.secondarySlots).map((s, slot) => row('secondary', slot, s, tuning, ship)),
    row('shield', 0, loadout.shield, tuning, ship),
    ...loadout.modules.slice(0, loadout.moduleSlots).map((m, slot) => row('module', slot, m, tuning, ship)),
    ...(ship.side || ownAbility(ship.id) ? [row('ability', ABILITY_SEATS.indexOf(seatOf(ship.side)), loadout.abilities[seatOf(ship.side)], tuning, ship)] : []),
  ];
}

/**
 * The Consumables row: one kind slot per kind `ship` carries (see progress.js shipStats), each with its kind (or
 * Empty) and a note. Between runs the note says how many you hold and how many a run will take (up to the ship's cap
 * of each), or that you hold none, so it is carried at 0. Mid-run (`carrying`, the run's carry) the row shows what is
 * carried and how many are left, whatever the loadout says: it is fixed from the pause screen. Aboard your capital
 * (`aboard`), where the kinds can be changed, it shows the loadout's kinds, each with how many of it are carried.
 */
export function consumableSlots(loadout, progress, ship, carrying = null, aboard = false) {
  const { kinds, each } = ship.carry;
  const empty = (slot) => ({ slot, id: null, name: 'Empty', note: '' });
  return Array.from({ length: kinds }, (_, slot) => {
    if (aboard) {
      const id = loadout.consumables[slot];
      return id ? { slot, id, name: itemFor(id, progress.side).name, note: `Carrying ${carrying.find((c) => c.id === id)?.count ?? 0}` } : empty(slot);
    }
    if (carrying) {
      const c = carrying[slot];
      return c ? { slot, id: c.id, name: itemFor(c.id, progress.side).name, note: `Carrying ${c.count}` } : empty(slot);
    }
    const id = loadout.consumables[slot];
    if (!id) return empty(slot);
    const held = progress.stock[id] ?? 0;
    return { slot, id, name: itemFor(id, progress.side).name, note: held ? `Held: ${held} · carry ${Math.min(each, held)}` : 'None held' };
  });
}

/** The slotted groups: the loadout's list of slots and its count of open ones. */
export const SLOTTED = { secondary: ['secondaries', 'secondarySlots'], module: ['modules', 'moduleSlots'] };

/**
 * One pick — item `id` for `group`'s `slot`, '' for empty — as saving would keep it, so the dock never shows a
 * choice that saving would throw away. The level is the lowest; arming from progress sets the owned
 * one. A consumable kind (group 'consumable') is its id alone; an ability (group 'ability') goes to the side whose
 * index in ABILITY_SEATS is `slot`. The loadout passed in is not changed.
 */
export function editLoadout(loadout, { group, slot, id }) {
  const next = { ...loadout, secondaries: loadout.secondaries.slice(), modules: loadout.modules.slice(), consumables: loadout.consumables.slice() };
  const picked = id ? { id, level: MIN_LEVEL } : null;
  const [list] = SLOTTED[group] ?? [];
  if (group === 'consumable') next.consumables[slot] = id || null;
  else if (group === 'ability') next.abilities = { ...loadout.abilities, [ABILITY_SEATS[slot]]: picked };
  else if (list) next[list][slot] = picked;
  else next[group] = picked;
  return mergeLoadout(next);
}

/**
 * A pick (see editLoadout) applied to the *saved* loadout `saved` (null: none yet, the default), as the dock keeps it:
 * arming drops what you can't arm now (another side's gear, see progress.js usable), so editing the armed one would
 * lose that gear from every other slot, and switching sides back must find it where you left it.
 */
export const pickLoadout = (saved, pick) => editLoadout(mergeLoadout(saved), pick);
