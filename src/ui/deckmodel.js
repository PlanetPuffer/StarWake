// What the flight deck says (the HUD design §2, "one deck"): a tile for each thing you can use (its key, how many or how
// long, ready or not), the small tiles of your consumables, the ship-only gauges and pips, and their icons and words.
// Pure; ui/deck.js draws it.
import { ITEMS, itemFor } from '../sim/arsenal.js';
import { heldLit } from '../sim/dark.js';
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyText } from '../input/bindings.js';

/** Seconds as a tile says them: whole, rounded up, with tenths only under one second. */
export function secsText(t) {
  const tenths = Math.ceil(t * 10 - 1e-9) / 10;
  return tenths < 1 ? `${tenths.toFixed(1)}s` : `${Math.ceil(t - 1e-9)}s`;
}

/** `left` as secsText shows it, in seconds: what a tile's level steps by, so it moves only as its words do. */
const shownSeconds = (left) => Number.parseFloat(secsText(left));
const share = (v) => Math.max(0, Math.min(1, v));

/** A key as its cap holds it: a name longer than four letters shortened to them, a number pad's to N and what it says. */
export function capText(key) {
  if (key.length <= 4) return key;
  return key.replace(/^Num (?=.)/, 'N').slice(0, 4).trim().toUpperCase();
}
const capOf = (action) => capText(keyText(action));

/** Each secondary's, module's and ability's short word (a consumable's small tile has none). */
export const TILE_WORDS = Object.freeze({
  seeker: 'SEEKER', penetrator: 'PIERCER', swarm: 'SWARM', lance: 'LANCE', flak: 'FLAK', mines: 'MINES', emp: 'EMP', siegemortar: 'MORTAR', sporepod: 'SPORES',
  cloak: 'CLOAK', repair: 'REPAIR', overdrive: 'OVERDRIVE', drone: 'DRONE', flares: 'FLARES',
  arcburst: 'ARC', phaseblink: 'BLINK', beamsurge: 'BEAM', tractorclamp: 'CLAMP', armoursurge: 'ARMOUR', mortarstrike: 'STRIKE', aegisbubble: 'AEGIS',
  needles: 'NEEDLES', barrier: 'BARRIER', ramprow: 'RAM', talons: 'TALONS', siegelock: 'SIEGE', launchrider: 'RIDER', wakewreck: 'WAKE', callshoal: 'SHOAL',
  regrow: 'REGROW', acidspit: 'SPIT', shed: 'SHED', starfall: 'STARFALL',
});

/**
 * One tile per equipped secondary: its slot's key, id, word, the shots it holds, whether the right button fires it
 * (`picked`), and `state`: 'ready' with a shot, else 'cooling', `wait` seconds from the next with `share` of the way
 * there.
 */
export function gunTiles(player) {
  return player.secondaries.map((s, i) => {
    const out = s.charges <= 0, wait = out ? Math.max(0, s.stats.recharge - s.rechargeT) : 0;
    return {
      key: capOf(SECONDARY_ACTIONS[s.slot]), id: s.id, word: TILE_WORDS[s.id], state: out ? 'cooling' : 'ready',
      count: s.charges, wait, share: out ? share(1 - shownSeconds(wait) / s.stats.recharge) : 1, picked: i === player.selected,
    };
  });
}

/**
 * One tile per equipped module, then the side ability (on its own key): 'ready', 'running' (`wait` seconds of its
 * effect left, `share` of it) or 'cooling' (`wait` seconds to go, `share` of the cooldown run).
 */
export function moduleTiles(player) {
  const tile = (m, action) => {
    const state = m.active > 0 ? 'running' : m.cooldown > 0 ? 'cooling' : 'ready';
    const wait = state === 'running' ? m.active : state === 'cooling' ? m.cooldown : 0;
    const level = state === 'running' ? shownSeconds(wait) / m.stats.duration : state === 'cooling' ? 1 - shownSeconds(wait) / m.stats.cooldown : 1;
    return { key: capOf(action), id: m.id, word: TILE_WORDS[m.id], state, wait, share: share(level) };
  };
  const tiles = player.modules.map((m) => tile(m, MODULE_ACTIONS[m.slot]));
  if (player.ability) tiles.push(tile(player.ability, 'ability'));
  return tiles;
}

/** One small tile per consumable kind carried, in carry order: its count, whether F uses it, and 'out' at none. */
export function supplyTiles(player, side = null) {
  return player.consumables.map((c, i) => ({
    id: c.id, name: itemFor(c.id, side).name.toUpperCase(), count: c.count, picked: i === player.pick, state: c.count > 0 ? 'ready' : 'out',
  }));
}

/** A bar's number: a part left rounds up, so a sliver of hull still shows, but floating-point noise over a whole one does not. */
export const gaugeText = (v) => String(Math.ceil(v - 1e-9));

/** A shield or a hull under this share of its most is low (and the bar's notch stands there). */
export const LOW_SHARE = 1 / 3;

/** How warm your Beam carbine is, 0 to 1, for its bar; null when your primary is another gun. */
export const warmthOf = (player) => (player.primary.id === 'beamcarbine' ? player.primary.ramp : null);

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
 * The Nightjar's mark under the boost bar: whether it is dark, and if not why (see dark.js). `state` and its word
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
  starfall: 'M8 4.6 9 7 11.4 8 9 9 8 11.4 7 9 4.6 8 7 7Z M8 0l.6 1.6L8 3.2 7.4 1.6Z M13.6 2.4l-.6 1.6-1.6.6.6-1.6Z M2.4 2.4 4 3l.6 1.6L3 4Z M14.4 8l-1.2.6-1.2-.6 1.2-.6Z M4 8l-1.2.6L1.6 8l1.2-.6Z M13.4 13.4 12 12.8 11.4 11.4 12.8 12Z M4.6 11.4 4 12.8l-1.4.6.6-1.4Z M8 12.8l.6 1.4L8 16l-.6-1.8Z',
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
 * The class the consumables row takes to flash for a use. A name of its own: the hit flashes' bare `flash` is hidden
 * (opacity 0), and once took the row with it until the page was reloaded.
 */
export const SUPPLY_FLASH = 'supply-flash';

// 16-unit icons, one per secondary: a missile (seeker), a dart through a plate (penetrator), three small darts
// (swarm), a beam from a lens (lance), a barrel throwing three bursts (flak), a spiked mine (mines), a bolt in a ring
// (EMP), a shell's arc (siege mortar) and a pod with its spores (spore pod). Drawn even-odd.
export const SECONDARY_ICONS = {
  seeker: 'M8 0.5 Q10.8 3 10.8 6.2 V11 L13.4 13.8 V15.5 L10 14.3 H6 L2.6 15.5 V13.8 L5.2 11 V6.2 Q5.2 3 8 0.5 Z M8 4.6 A1.3 1.3 0 1 0 8 7.2 A1.3 1.3 0 1 0 8 4.6 Z',
  penetrator: 'M8 0 L10 4 V6 H15 V8.2 H10 V13 L12 16 H4 L6 13 V8.2 H1 V6 H6 V4 Z',
  swarm: 'M8 0.5 L10 4 V8 H6 V4 Z M3 6.5 L5 10 V14 H1 V10 Z M13 6.5 L15 10 V14 H11 V10 Z',
  lance: 'M7 0h2v9H7Z M8 9 A3.2 3.2 0 1 0 8 15.4 A3.2 3.2 0 1 0 8 9 Z M8 10.9 A1.3 1.3 0 1 1 8 13.5 A1.3 1.3 0 1 1 8 10.9 Z',
  flak: 'M6 11.500h4V16H6Z M7.200 7h1.600v3H7.200Z M4 7.500 5.400 6.800 6.800 9.500 5.400 10.200Z M12 7.500 10.600 6.800 9.200 9.500 10.600 10.200Z M8 0A1.700 1.700 0 1 0 8 3.400A1.700 1.700 0 1 0 8 0Z M2.600 2A1.700 1.700 0 1 0 2.600 5.400A1.700 1.700 0 1 0 2.600 2Z M13.400 2A1.700 1.700 0 1 0 13.400 5.400A1.700 1.700 0 1 0 13.400 2Z',
  mines: 'M7.2 0h1.6v3.2a5 5 0 0 1 2 .8L13 1.8 14.2 3 12 5.2a5 5 0 0 1 .8 2H16v1.6h-3.2a5 5 0 0 1-.8 2L14.2 13 13 14.2 10.8 12a5 5 0 0 1-2 .8V16H7.2v-3.2a5 5 0 0 1-2-.8L3 14.2 1.8 13 4 10.8a5 5 0 0 1-.8-2H0V7.2h3.2a5 5 0 0 1 .8-2L1.8 3 3 1.8 5.2 4a5 5 0 0 1 2-.8Z M8 6 A2 2 0 1 0 8 10 A2 2 0 1 0 8 6 Z',
  emp: 'M8 0 A8 8 0 1 0 8 16 A8 8 0 1 0 8 0 Z M8 1.8 A6.2 6.2 0 1 1 8 14.2 A6.2 6.2 0 1 1 8 1.8 Z M9 3 L4.8 8.8 H7.4 L6.8 13 L11.2 7 H8.6 Z',
  siegemortar: 'M0.5 15.5 C1.5 6 8 0.5 13.2 5.5 L11.9 7 C8.3 3.6 3.9 8 3.1 15.5 Z M10.5 9.5 L16 7 L15 13.5 Z',
  sporepod: 'M5 4.5 C8 4.5 10 7.5 10 10.5 C10 13.8 7.8 16 5 16 C2.2 16 0 13.8 0 10.5 C0 7.5 2 4.5 5 4.5 Z M12 0 A2 2 0 1 0 12 4 A2 2 0 1 0 12 0 Z M14 6 A1.6 1.6 0 1 0 14 9.2 A1.6 1.6 0 1 0 14 6 Z M7.5 0.6 A1.3 1.3 0 1 0 7.5 3.2 A1.3 1.3 0 1 0 7.5 0.6 Z',
};
