// The loadout's rows and picks, as the dock's Loadout tab shows and edits them: the primary, what sits in each open
// secondary and module slot, and the shield, with each item's numbers as the ship gets them (the pulse blasters and
// the shields follow the tuning panel). See ui/dock.js.
import { ITEMS, MIN_LEVEL, statsFor } from '../sim/arsenal.js';
import { mergeLoadout } from '../sim/loadout.js';
import { createPrimary, primaryShot } from '../sim/guns.js';
import { shieldFor } from '../sim/modules.js';

const round2 = (v) => String(Math.round(v * 100) / 100);
const seconds = (v) => `${round2(v)} s`;
const perSecond = (v) => `${round2(v)} /s`;
const times = (v) => `×${round2(v)}`;

/** The numbers each item shows, in order: [key into its numbers (see numbersOf), label, format]. */
const CHARGES = [['charges', 'Charges', round2], ['recharge', 'Recharge', seconds]];
const SHIELD = [['capacity', 'Capacity', round2], ['regenDelay', 'Recharge delay', seconds], ['regenRate', 'Recharge rate', perSecond]];
const TIMED = [['duration', 'Duration', seconds], ['cooldown', 'Cooldown', seconds]];
const SHOWN = {
  pulse: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2]],
  scatter: [['rate', 'Fire rate', perSecond], ['damage', 'Damage per pellet', round2], ['pellets', 'Pellets', round2], ['range', 'Range', round2]],
  rail: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2], ['pierce', 'Pierces', round2]],
  seeker: [['damage', 'Damage', round2], ['lockTime', 'Lock time', seconds], ...CHARGES],
  penetrator: [['damage', 'Damage', round2], ['lockTime', 'Lock time', seconds], ['breachFactor', 'Breach', times], ['breachTime', 'Breach time (big)', seconds], ...CHARGES],
  swarm: [['damage', 'Damage per missile', round2], ['targets', 'Targets', round2], ['perTarget', 'Missiles per target', round2], ...CHARGES],
  lance: [['damage', 'Damage', round2], ['chargeTime', 'Charge time', seconds], ['range', 'Range', round2], ...CHARGES],
  flak: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ...CHARGES],
  mines: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ['maxLive', 'Mines out at once', round2], ...CHARGES],
  emp: [['radius', 'Radius', round2], ['stun', 'Stun', seconds], ...CHARGES],
  standard: SHIELD,
  rapid: SHIELD,
  bulwark: SHIELD,
  nova: [...SHIELD, ['novaDamage', 'Shockwave damage', round2], ['novaRadius', 'Shockwave radius', round2]],
  cloak: TIMED,
  repair: [['amount', 'Hull restored', round2], ['duration', 'Over', seconds], ['cooldown', 'Cooldown', seconds]],
  overdrive: [...TIMED, ['rateMul', 'Fire rate', times], ['damageMul', 'Damage', times]],
  drone: [...TIMED, ['damage', 'Damage', round2], ['fireRate', 'Fire rate', perSecond]],
  flares: [['count', 'Flares', round2], ['cooldown', 'Cooldown', seconds], ['burn', 'Burn time', seconds], ['lure', 'Lure radius', round2]],
};

/**
 * An item's numbers as `ship` gets them: a primary's shot at `tuning`, a shield at `tuning` scaled by the ship's
 * shield multiplier (as the sim arms it), anything else as catalogued.
 */
function numbersOf(group, item, tuning, ship) {
  if (group === 'primary') {
    const shot = primaryShot(createPrimary(item.id, item.level), tuning);
    return { ...shot, rate: 1 / shot.period, range: shot.speed * shot.life };
  }
  if (group === 'shield') {
    const s = shieldFor(item, tuning);
    return { ...s, capacity: s.capacity * ship.shield };
  }
  return statsFor(item.id, item.level);
}

function row(group, slot, item, tuning, ship) {
  if (!item) return { group, slot, id: null, level: null, name: 'Empty', stats: [] };
  const n = numbersOf(group, item, tuning, ship);
  return { group, slot, id: item.id, level: item.level, name: ITEMS[item.id].name, stats: SHOWN[item.id].map(([key, label, fmt]) => [label, fmt(n[key])]) };
}

/**
 * The loadout's rows in order — the primary, each open secondary slot, the shield, each open module slot — with what
 * is in each, at what level, and its numbers there at `tuning` on `ship` (see progress.js shipStats) as [label, text].
 */
export function loadoutRows(loadout, tuning, ship) {
  return [
    row('primary', 0, loadout.primary, tuning, ship),
    ...loadout.secondaries.slice(0, loadout.secondarySlots).map((s, slot) => row('secondary', slot, s, tuning, ship)),
    row('shield', 0, loadout.shield, tuning, ship),
    ...loadout.modules.slice(0, loadout.moduleSlots).map((m, slot) => row('module', slot, m, tuning, ship)),
  ];
}

/** The slotted groups: the loadout's list of slots and its count of open ones. */
export const SLOTTED = { secondary: ['secondaries', 'secondarySlots'], module: ['modules', 'moduleSlots'] };

/**
 * One pick — item `id` for `group`'s `slot`, '' for empty — as saving would keep it, so the dock never shows a
 * choice that saving would throw away. The level is the lowest; arming from progress sets the owned
 * one. The loadout passed in is not changed.
 */
export function editLoadout(loadout, { group, slot, id }) {
  const next = { ...loadout, secondaries: loadout.secondaries.slice(), modules: loadout.modules.slice() };
  const picked = id ? { id, level: MIN_LEVEL } : null;
  const [list] = SLOTTED[group] ?? [];
  if (list) next[list][slot] = picked;
  else next[group] = picked;
  return mergeLoadout(next);
}
