// The arsenal catalogue: every equippable item, its kind and how it is used,
// and its numbers at upgrade levels 1 and 5. Levels in between interpolate
// linearly; counts round to whole numbers. Pure data — the runtime lives in
// weapons.js and the world.

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

// `use`: how the trigger works —
//   lock   hold on a target until the lock lands, release to fire
//   paint  hold to mark several targets in a cone, release to fire at them all
//   charge hold to charge, release fully charged to fire (early: nothing)
//   click  fire on press
export const ITEMS = {
  seeker: {
    kind: 'secondary', use: 'lock', name: 'Seeker missile',
    blurb: 'Hold on a target until the lock lands, then release: one homing missile.',
    base: { speed: 140, life: 6 },
    l1: { lockTime: 0.8, damage: 45, charges: 2, recharge: 5, turnRate: 2.5 },
    l5: { lockTime: 0.4, damage: 90, charges: 4, recharge: 3, turnRate: 3.5 },
  },
  swarm: {
    kind: 'secondary', use: 'paint', name: 'Swarm pod',
    blurb: 'Hold to paint enemies in a cone, then release: two micro-missiles at each.',
    base: { paintInterval: 0.25, cone: 30, perTarget: 2, turnRate: 3.5, speed: 150, life: 5 },
    l1: { targets: 3, damage: 12, charges: 1, recharge: 9 },
    l5: { targets: 6, damage: 20, charges: 2, recharge: 6 },
  },
  lance: {
    kind: 'secondary', use: 'charge', name: 'Lance',
    blurb: 'Hold to charge, release charged: a beam that pierces everything on its line.',
    base: { range: 1200, beamRadius: 2.5 },
    l1: { chargeTime: 1.2, damage: 120, charges: 1, recharge: 10 },
    l5: { chargeTime: 0.7, damage: 220, charges: 1, recharge: 6 },
  },
  flak: {
    kind: 'secondary', use: 'click', name: 'Flak cannon',
    blurb: 'A shell that bursts beside the first enemy it passes, hurting all inside the burst.',
    base: { blast: 30, fuse: 12, speed: 260, range: 400 },
    l1: { damage: 30, charges: 4, recharge: 2.5 },
    l5: { damage: 55, charges: 6, recharge: 1.5 },
  },
  mines: {
    kind: 'secondary', use: 'click', name: 'Mine dropper',
    blurb: 'Drops a mine behind you that arms in half a second and blows for any enemy close by.',
    base: { blast: 25, fuse: 18, armTime: 0.5, mineLife: 30, maxLive: 6 },
    l1: { damage: 60, charges: 3, recharge: 4 },
    l5: { damage: 110, charges: 5, recharge: 2.5 },
  },
  emp: {
    kind: 'secondary', use: 'click', name: 'EMP burst',
    blurb: 'A pulse that strips enemy shields, stuns them and wipes out their shots.',
    base: {},
    l1: { radius: 150, stun: 2, charges: 1, recharge: 18 },
    l5: { radius: 250, stun: 4, charges: 1, recharge: 11 },
  },
};

export const SECONDARY_IDS = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'secondary');

const COUNTS = new Set(['charges', 'targets', 'perTarget', 'maxLive']);

/** An item's numbers at `level` (clamped to 1–5 and rounded down to a whole level). Throws on an unknown id. */
export function statsFor(id, level) {
  const item = ITEMS[id];
  if (!item) throw new Error(`unknown item: ${id}`);
  const lv = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.floor(Number(level)) || MIN_LEVEL));
  const t = (lv - MIN_LEVEL) / (MAX_LEVEL - MIN_LEVEL);
  const out = { ...item.base };
  for (const [k, a] of Object.entries(item.l1)) {
    const v = a + (item.l5[k] - a) * t;
    out[k] = COUNTS.has(k) ? Math.round(v) : v;
  }
  return out;
}
