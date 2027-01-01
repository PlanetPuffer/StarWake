// What the player owns between runs, what it costs, and what it arms. Saved progress holds what you own (credits,
// best score, item levels, the consumables in stock, what you have defeated) and the fleet: a record per owned ship
// with its own upgrade tracks and open slots, so buying a ship never hands it another's upgrades. Each ship also earns
// mastery from the runs it flies (see run.js endRun). A loadout per ship says what it equips and which consumables it
// carries. The sim is armed from the flown ship's record and its loadout combined, so a stale or sandbox loadout can
// never arm more than you own. A saved record may come from an older build or be garbage, so mergeProgress and
// mergeLoadouts repair it field by field, as mergeLoadout does.
import { mergeBrood, unboughtBrood } from './brood.js';
import { ABILITY_IDS, CONSUMABLE_IDS, ITEMS, LEVELLED_IDS, MAX_LEVEL, MIN_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, ownAbility } from './arsenal.js';
import { ABILITY_SEATS, DEFAULT_LOADOUT, mergeLoadout } from './loadout.js';
import { mergeDefeats, mergeElites, mergeSideDefeats } from './encounters.js';
import { PLAYABLE_SIDES, SIDES, SIDE_IDS, SIM_SIDES, standingRank } from './sides.js';
import { rankPerks } from './ranks.js';
import { KINDS } from './matchups.js';
import { mergeWar, newWar } from './campaign.js';
import { unbought } from './pilots.js';
import { mergeBase, newBase } from './base.js';
import { mergeHeard } from './voices/heard.js';
import { mergeCapitals } from './capitalstate.js';
import { FRESH, mergeSheath } from './roguecruiserback.js';
import { mergeVoyage, newVoyage } from './voyage.js';
import { relicFitted } from './storyrelics.js';

export const SHIP_IDS = ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock', 'switchblade', 'shepherd', 'ironclad', 'grafter'];
/**
 * The ship you are given and never sold (the Starwake: the story design, Part 5): yours for good once the story sets
 * `voyage.ship` (see ownsShip). It is in SHIPS as any ship you fly is, and out of SHIP_IDS, which is what is sold,
 * upgraded and mastered: it has no price, tracks, perks or mastery, and every slot open.
 */
export const GIVEN_SHIP = 'starwake';
/** Every ship you can fly, the given one last. */
export const FLOWN_IDS = Object.freeze([...SHIP_IDS, GIVEN_SHIP]);

/** The mastery points at which a ship reaches its ranks 1, 2 and 3. */
export const RANKS = [10, 30, 60];

/**
 * A perk: its id, name and one-line rule, and what it does to the ship record (see shipStats) as edits, each
 * `[path, op, value]` (`path` a field of the record, dotted; `op` 'mul', 'add' or 'set'), split into what it gives
 * (`gain`) and what it costs (`cost`). Every perk has both.
 */
function perk(id, name, rule, gain, cost) {
  return { id, name, rule, gain, cost };
}
/**
 * Each ship: its name, role and blurb; its multipliers on flight (speed, turn, boost), hull and shield, and on its
 * primary's fire rate, range and damage; its slots (`[open at purchase, most]` of each); its signature track; its
 * traits, each a passive rule with its numbers, read through shipStats (and traitOf); its perks, two for each mastery
 * rank (see RANKS and perk); and the boss (`milestone`) that must be down before it is sold, or null. A side ship (the
 * side ships design) has a `side`, the only one that flies it (see flyable), and the `rank` with that side from which
 * it is sold; the others have neither.
 */
export const SHIPS = {
  wayfarer: {
    name: 'Wayfarer', role: 'All-rounder', blurb: 'The all-rounder you started in.',
    speed: 1, turn: 1, boost: 1, hull: 1, shield: 1, fireRate: 1, range: 1, damage: 1,
    slots: { secondary: [1, 3], module: [1, 2] }, signature: 'tractor', milestone: null,
    traits: [{ id: 'patchwork', name: 'Patchwork', rule: 'A warp repairs 30% of the hull, not 20%.', repair: 0.3 }],
    perks: [
      [perk('ballast', 'Ballast', '+10% hull; −5% speed.', [['hull', 'mul', 1.1]], [['speed', 'mul', 0.95]]),
        perk('trim', 'Trim', '+5% speed and turn; −10% hull.', [['speed', 'mul', 1.05], ['turn', 'mul', 1.05]], [['hull', 'mul', 0.9]])],
      [perk('scrapper', 'Scrapper', 'Hull patches mend 25%; chips pay 15.', [['drops.patch', 'mul', 0.25 / 0.15]], [['drops.chip', 'mul', 15 / 25]]),
        perk('prospector', 'Prospector', 'Chips pay 40; hull patches mend 10%.', [['drops.chip', 'mul', 40 / 25]], [['drops.patch', 'mul', 0.1 / 0.15]])],
      [perk('secondwind', 'Second wind', 'Once a sector, at 20% hull the shield refills; −10% shield.', [['secondWind', 'set', 0.2]], [['shield', 'mul', 0.9]]),
        perk('fieldkit', 'Field kit', 'A warp repairs 45% of the hull; −10% boost refill.', [['warpRepair', 'set', 0.45]], [['boostRefill', 'mul', 0.9]])],
    ],
  },
  interceptor: {
    name: 'Interceptor', role: 'Long-range striker', blurb: 'Long and light: faster, quicker to turn and boost, but a thinner hull.',
    speed: 1.15, turn: 1.15, boost: 1.2, hull: 0.75, shield: 1, fireRate: 0.9, range: 1.15, damage: 1.15,
    slots: { secondary: [1, 3], module: [1, 2] }, signature: 'afterburner', milestone: null,
    traits: [{ id: 'longreach', name: 'Long reach', rule: 'Its rail driver and Lance reach a third further.', reach: 4 / 3 }],
    perks: [
      [perk('needle', 'Needle', 'The rail driver pierces one more ship; −10% rail fire rate.', [['rail.pierce', 'add', 1]], [['rail.rate', 'mul', 0.9]]),
        perk('hairtrigger', 'Hair trigger', 'The Lance charges 20% faster; −15% Lance damage.', [['lance.charge', 'mul', 1 / 1.2]], [['lance.damage', 'mul', 0.85]])],
      [perk('slipstream', 'Slipstream', 'A kill while boosting refunds 20% of the boost; −5% hull.', [['slipstream', 'set', 0.2]], [['hull', 'mul', 0.95]]),
        perk('dogfighter', 'Dogfighter', '+8% turn; −5% speed.', [['turn', 'mul', 1.08]], [['speed', 'mul', 0.95]])],
      [perk('marksman', 'Marksman', '+20% damage beyond 600; −20% inside 200.', [['falloff.far', 'mul', 1.2]], [['falloff.near', 'mul', 0.8]]),
        perk('knifefighter', 'Knife fighter', '+20% damage inside 200; −20% beyond 600.', [['falloff.near', 'mul', 1.2]], [['falloff.far', 'mul', 0.8]])],
    ],
  },
  gunship: {
    name: 'Gunship', role: 'Brawler', blurb: 'Broad and armoured: half again the hull and a stronger shield, slower to fly.',
    speed: 0.88, turn: 0.85, boost: 1, hull: 1.5, shield: 1.2, fireRate: 1.1, range: 0.9, damage: 1.1,
    slots: { secondary: [1, 3], module: [1, 2] }, signature: 'plating', milestone: null,
    traits: [{ id: 'bulkheads', name: 'Bulkheads', rule: 'No single hit takes more than 20% of its maximum hull.', hitCap: 0.2 }],
    perks: [
      [perk('ablative', 'Ablative', '+15% shield; it waits 1 s longer to recharge.', [['shield', 'mul', 1.15]], [['shieldDelay', 'add', 1]]),
        perk('quickseals', 'Quick seals', 'The shield recharges 1 s sooner; −10% shield.', [['shieldDelay', 'add', -1]], [['shield', 'mul', 0.9]])],
      [perk('broadside', 'Broadside', '+10% primary fire rate; −15% boost.', [['fireRate', 'mul', 1.1]], [['boost', 'mul', 0.85]]),
        perk('ramplate', 'Ram plate', "Crashes hurt you half as much, and hurt a boss's hull as much as they would have hurt you; −5% turn.", [['ram.taken', 'mul', 0.5], ['ram.dealt', 'set', 1]], [['turn', 'mul', 0.95]])],
      [perk('fortress', 'Fortress', '−10% damage taken while not boosting; +10% while boosting.', [['brace.cruising', 'mul', 0.9]], [['brace.boosting', 'mul', 1.1]]),
        perk('momentum', 'Momentum', '−10% damage taken while boosting; +10% while not.', [['brace.boosting', 'mul', 0.9]], [['brace.cruising', 'mul', 1.1]])],
    ],
  },
  tendership: { // not `tender`: the mine tender satellite has that role
    name: 'Tender', role: 'Support', blurb: 'A tall work hull: three modules that feed each other, and room for more consumables.',
    speed: 0.95, turn: 0.95, boost: 1, hull: 1.1, shield: 1.1, fireRate: 1, range: 1, damage: 0.9,
    slots: { secondary: [1, 2], module: [2, 3] }, signature: 'workshop', milestone: 'carrier',
    traits: [
      { id: 'relay', name: 'Relay', rule: "When a module's run ends, the others' cooldowns drop by 3 s; its modules run 25% longer.", cut: 3, run: 1.25 },
      { id: 'quartermaster', name: 'Quartermaster', rule: 'It carries a fourth consumable kind and one more of each.', kinds: 4, each: 4 },
    ],
    perks: [
      [perk('longshift', 'Long shift', 'Modules run 25% longer; cooldowns +10%.', [['modules.run', 'mul', 1.25]], [['modules.cooldown', 'mul', 1.1]]),
        perk('turnaround', 'Turnaround', 'Module cooldowns −15%; runs 20% shorter.', [['modules.cooldown', 'mul', 0.85]], [['modules.run', 'mul', 0.8]])],
      [perk('deepweld', 'Deep weld', 'Repair heals 40% more; the drone does 20% less damage.', [['modules.repair', 'mul', 1.4]], [['modules.drone.damage', 'mul', 0.8]]),
        perk('twinwing', 'Twin wing', 'The drone fires 30% faster; repair heals 20% less.', [['modules.drone.rate', 'mul', 1.3]], [['modules.repair', 'mul', 0.8]])],
      [perk('spareparts', 'Spare parts', 'Once a sector, a module skips its cooldown; −1 charge on every secondary.', [['modules.spare', 'set', true]], [['secondaries.charges', 'add', -1]]),
        perk('steadysupply', 'Steady supply', '+20% shield regen while a module runs; −10% hull.', [['modules.steady', 'mul', 1.2]], [['hull', 'mul', 0.9]])],
    ],
  },
  nightjar: {
    name: 'Nightjar', role: 'Stealth', blurb: 'A flat flying wing: small and quick to fire, and deadliest as it strikes from the dark.',
    speed: 1.1, turn: 1.05, boost: 1.1, hull: 0.9, shield: 0.9, fireRate: 1.15, range: 1, damage: 1,
    slots: { secondary: [1, 2], module: [1, 2] }, signature: 'baffles', milestone: 'ghost', barred: ['cloak'],
    traits: [{ id: 'shade', name: 'Shade', rule: 'Goes dark by itself after 2 s without firing, with no module. Firing from the dark: +50% damage for 3 s.', wait: 2, time: 4, cooldown: 10, window: 3, damageMul: 1.5 }],
    perks: [
      [perk('deepshade', 'Deep shade', 'Cloak +1 s; cloak cooldown +20%.', [['cloak.time', 'add', 1]], [['cloak.cooldown', 'mul', 1.2]]),
        perk('flicker', 'Flicker', 'Cloak cooldown −25%; cloak −1 s.', [['cloak.cooldown', 'mul', 0.75]], [['cloak.time', 'add', -1]])],
      [perk('ambusher', 'Ambusher', "Shade's +50% lasts 5 s, not 3; −5% primary damage.", [['cloak.window', 'set', 5]], [['damage', 'mul', 0.95]]),
        perk('vanish', 'Vanish', "Cloaking drops every missile's lock on you; cloak −0.5 s.", [['cloak.vanish', 'set', true]], [['cloak.time', 'add', -0.5]])],
      [perk('lowsignature', 'Low signature', 'Enemy locks on you take 25% longer; −10% hull.', [['lockSlow', 'mul', 1.25]], [['hull', 'mul', 0.9]]),
        perk('nightrun', 'Night run', '+20% boost speed while cloaked; −10% shield.', [['cloak.boost', 'mul', 1.2]], [['shield', 'mul', 0.9]])],
    ],
  },
  mattock: {
    name: 'Mattock', role: 'Heavy missile carrier', blurb: 'Long and blunt, with missile racks down both flanks: four secondaries, slow to turn and boost.',
    speed: 0.82, turn: 0.78, boost: 0.7, hull: 1.6, shield: 1, fireRate: 0.9, range: 1, damage: 1,
    slots: { secondary: [2, 4], module: [1, 1] }, signature: 'loaders', milestone: 'devilfish',
    traits: [{ id: 'deepracks', name: 'Deep racks', rule: 'Every secondary holds one more charge.', charges: 1 }],
    perks: [
      [perk('heavyloads', 'Heavy loads', '+10% secondary damage; +10% recharge time.', [['secondaries.damage', 'mul', 1.1]], [['secondaries.recharge', 'mul', 1.1]]),
        perk('fastloaders', 'Fast loaders', '−15% secondary recharge time; −10% secondary damage.', [['secondaries.recharge', 'mul', 0.85]], [['secondaries.damage', 'mul', 0.9]])],
      [perk('thickskin', 'Thick skin', '+15% hull; −10% boost.', [['hull', 'mul', 1.15]], [['boost', 'mul', 0.9]]),
        perk('sprintmotors', 'Sprint motors', '+20% boost; −10% hull.', [['boost', 'mul', 1.2]], [['hull', 'mul', 0.9]])],
      [perk('barrage', 'Barrage', 'Blasts 20% wider; −10% secondary damage.', [['secondaries.blast', 'mul', 1.2]], [['secondaries.damage', 'mul', 0.9]]),
        perk('hardlock', 'Hard lock', 'Lock-ons 25% faster; blasts 10% smaller.', [['secondaries.lock', 'mul', 0.75]], [['secondaries.blast', 'mul', 0.9]])],
    ],
  },
  shepherd: { // the Compact's: its pack is sim/pack.js
    name: 'Shepherd', role: 'Drone carrier', blurb: 'A broad ivory carrier with a pack of drones that go for whatever you fire at.',
    side: 'compact', rank: 3,
    speed: 1, turn: 1.05, boost: 1, hull: 0.9, shield: 1, fireRate: 1, range: 1, damage: 0.75,
    slots: { secondary: [1, 2], module: [1, 2] }, signature: 'hangar', milestone: null,
    traits: [{ id: 'dronebay', name: 'Drone bay', rule: 'A pack of six drones flies with you; a lost drone is rebuilt in 5 s, one at a time.', count: 6, rebuild: 5 }],
    perks: [
      [perk('finishjob', 'Finish the job', 'When you stop firing, the pack stays on the last ship you fired at until it dies or gets away; −38% drone damage, and a lost drone takes 6 s to rebuild.', [['pack.finish', 'set', true]], [['pack.damage', 'mul', 0.62], ['pack.rebuild', 'set', 6]]),
        perk('picket', 'Picket', 'Drones with nothing of their own in reach fire at any enemy within 300 of you; −52% drone damage.', [['pack.picket', 'set', true]], [['pack.damage', 'mul', 0.48]])],
      [perk('packguard', 'Guard', 'While you are not firing, the pack goes for whoever shot you in the last 4 s; −28% drone damage.', [['pack.guard', 'set', true]], [['pack.damage', 'mul', 0.72]]),
        perk('packhunt', 'Hunt', 'With nothing else to do, the pack hunts the nearest enemy within 600 of you, your target counted nearer; −26% drone damage.', [['pack.hunt', 'set', true]], [['pack.damage', 'mul', 0.74]])],
      [perk('wingmansmind', "Wingman's mind", 'The pack picks its own fights, firing or not: whoever last shot you or a drone, then the nearest enemy. Your target is a hint; −25% drone damage.', [['pack.mind', 'set', true]], [['pack.damage', 'mul', 0.75]]),
        perk('packtactics', 'Pack tactics', 'Drones spread over the enemies, each its own way, and a drone that is hit breaks off to your side; −10% drone damage.', [['pack.tactics', 'set', true]], [['pack.damage', 'mul', 0.9]])],
    ],
  },
  ironclad: { // the Hegemony's: its turrets and broadsides are sim/batteries.js
    name: 'Ironclad', role: 'Turret ship', blurb: 'A graphite battleship with orange turrets on both flanks that fire on their own while you aim ahead.',
    side: 'hegemony', rank: 3,
    speed: 0.85, turn: 1, boost: 0.85, hull: 1.07, shield: 1, fireRate: 1, range: 1, damage: 0.76,
    slots: { secondary: [1, 3], module: [1, 2] }, signature: 'mounts', milestone: null,
    traits: [{ id: 'batteries', name: 'Flank batteries', rule: 'A turret on each flank fires on its own at enemies off your nose, and each flank looses a broadside when it is loaded.', count: 2 }],
    perks: [
      [perk('twinmounts', 'Twin mounts', 'Four turrets, two a flank; −45% turret damage, broadsides too.', [['turrets.count', 'set', 4]], [['turrets.damage', 'mul', 0.55]]),
        perk('heavybore', 'Heavy bore', '+40% turret damage a slug; −25% turret fire rate.', [['turrets.bore', 'mul', 1.4]], [['turrets.rate', 'mul', 0.75]])],
      [perk('widearcs', 'Wide arcs', 'Turrets and broadsides reach round to 5° off your nose and tail; −15% turret damage.', [['turrets.arc', 'set', 5]], [['turrets.damage', 'mul', 0.85]]),
        perk('fasttraverse', 'Fast traverse', 'Turrets turn twice as fast; −15% turret damage.', [['turrets.traverse', 'mul', 2]], [['turrets.damage', 'mul', 0.85]])],
      [perk('heavyvolley', 'Heavy volley', 'Five shells a turret in a broadside; a flank loads in 24 s.', [['turrets.volley.shells', 'set', 5]], [['turrets.volley.reload', 'set', 24]]),
        perk('quickreload', 'Quick reload', 'A flank loads in 9 s; two shells a turret.', [['turrets.volley.reload', 'set', 9]], [['turrets.volley.shells', 'set', 2]])],
    ],
  },
  grafter: { // the Bloom's: its tendril and stolen guns are sim/rack.js
    name: 'Grafter', role: 'Gun thief', blurb: 'An overgrown hull that tears the guns off hurt enemies and wears them.',
    side: 'bloom', rank: 3,
    speed: 1, turn: 1.05, boost: 1.05, hull: 1, shield: 1, fireRate: 1, range: 1, damage: 0.75,
    slots: { secondary: [1, 2], module: [1, 2] }, signature: 'sap', milestone: null,
    traits: [{ id: 'tendril', name: 'Tendril', rule: 'Tears the gun off a hurt enemy close by, and wears up to three. They fire by themselves and last the run.', count: 3, reach: 80, feast: 5 }],
    perks: [
      [perk('longtendril', 'Long tendril', 'Tears guns off, and takes them from the dying, at 110 instead of 80; −3% stolen gun damage.', [['rack.reach', 'set', 110]], [['rack.damage', 'mul', 0.97]]),
        perk('quicktendril', 'Quick tendril', 'Tears a gun off in half the time; reaches 70 instead of 80.', [['rack.tear', 'mul', 0.5]], [['rack.reach', 'set', 70]])],
      [perk('longmeal', 'Long meal', 'A gun it eats feeds the others for 8 s instead of 5; −5% stolen gun damage.', [['rack.feast', 'set', 8]], [['rack.damage', 'mul', 0.95]]),
        perk('rush', 'Rush', 'A gun it eats gives back a quarter of your boost; it feeds the others for 3 s instead of 5.', [['rack.boost', 'set', 0.25]], [['rack.feast', 'set', 3]])],
      [perk('fourthslot', 'Fourth slot', 'Wears four stolen guns, the fourth on its tail; −20% stolen gun damage.', [['rack.count', 'set', 4]], [['rack.damage', 'mul', 0.8]]),
        perk('deeproots', 'Deep roots', '+25% stolen gun damage; −7% damage from your own gun.', [['rack.damage', 'mul', 1.25]], [['damage', 'mul', 0.93]])],
    ],
  },
  switchblade: { // its wings are sim/swing.js
    name: 'Switchblade', role: 'Swing-wing', blurb: 'Boost, and its wings snap back. Brake, and they swing open on heavier guns.',
    speed: 1.05, turn: 1.05, boost: 1.1, hull: 0.94, shield: 0.94, fireRate: 1, range: 1, damage: 1,
    slots: { secondary: [1, 2], module: [1, 2] }, signature: 'hinges', milestone: 'prism',
    // Folded and open: what each multiplies its speed, all its weapons' damage, the damage it takes and its brake by, and the share of its radius shots meet; the seconds a swing takes.
    traits: [{ id: 'swingwing', name: 'Swing wing', rule: 'Folded: faster and harder to hit, lighter guns. Open: heavier guns and a tougher hull, but slower and bigger.', toOpen: 0.45, toFold: 0.35,
      folded: { speed: 1.12, damage: 0.8, taken: 1, size: 0.59, brake: 1 }, open: { speed: 0.95, damage: 1.15, taken: 0.72, size: 0.81, brake: 1 } }],
    perks: [
      [perk('springhinges', 'Spring hinges', 'The wings swing in half the time; −5% turn.', [['wings.toOpen', 'mul', 0.5], ['wings.toFold', 'mul', 0.5]], [['turn', 'mul', 0.95]]),
        perk('airbrake', 'Air brake', 'Open, the brake bites 50% harder; −10% boost.', [['wings.open.brake', 'mul', 1.5]], [['boost', 'mul', 0.9]])],
      [perk('thinedge', 'Thin edge', 'Folded, a smaller target still; −5% shield.', [['wings.folded.size', 'mul', 0.7 / 0.8]], [['shield', 'mul', 0.95]]),
        perk('shutters', 'Shutters', 'Open, 10% less damage taken; −12% hull.', [['wings.open.taken', 'mul', 0.9]], [['hull', 'mul', 0.88]])],
      [perk('cleaver', 'Cleaver', 'Open guns gain half as much again, folded guns lose half as much again; −5% hull and shield.', [['wings.open.damage', 'set', 1.225]], [['wings.folded.damage', 'set', 0.7], ['hull', 'mul', 0.95], ['shield', 'mul', 0.95]]),
        perk('evenblades', 'Even blades', '+5% damage, folded or open; −6% hull and shield.', [['wings.open.damage', 'mul', 1.05], ['wings.folded.damage', 'mul', 1.05]], [['hull', 'mul', 0.94], ['shield', 'mul', 0.94]])],
    ],
  },
  // The numbers are what it flies with: it comes complete, so no track or perk adds to them.
  starwake: {
    name: 'Starwake', role: 'One of a kind', blurb: 'The ship at the end of the road. There is one.',
    speed: 1.38, turn: 1.62, boost: 1.48, hull: 3.2, shield: 1.8, fireRate: 1.16, range: 1.2, damage: 1.39,
    slots: { secondary: [4, 4], module: [3, 3] }, signature: null, milestone: null, hit: 4.5,
    traits: [
      { id: 'mending', name: 'Living hull', rule: 'Its hull mends by itself, slowly, once nothing has hit it for 8 seconds.', rate: 0.8, wait: 8 },
      { id: 'wake', name: 'The wake', rule: 'Its wake mends friends who fly in it, and a missile after you that crosses it loses you.' },
    ],
    perks: [],
  },
};

/**
 * The ships a wingman, a squadron mate or the other side's pilots are given: six, a list of its own, since a pilot's is
 * drawn from it by their seed, so one more would change the ship of every pilot in every save.
 */
export const SHARED_SHIPS = Object.freeze(['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock']);

/** Ship `shipId`'s trait `traitId` (its rule and numbers), or null when it has none such. */
export const traitOf = (shipId, traitId) => SHIPS[shipId].traits.find((t) => t.id === traitId) ?? null;

/**
 * Every upgrade track. Each level past 1 adds `step` to what it raises (a cut where it is below 0): a multiplier, or
 * for Baffles seconds of the Nightjar's dark (and `cooldown`, seconds of its recharge). The gun tracks (`gun`) raise the primary's numbers and have their own price ladder.
 */
export const TRACKS = {
  hull: { name: 'Hull', blurb: '+15% maximum hull per level.', step: 0.15 },
  engines: { name: 'Engines', blurb: '+5% top speed and turning per level.', step: 0.05 },
  boost: { name: 'Boost', blurb: '+12% boost capacity and refill per level.', step: 0.12 },
  rate: { name: 'Fire rate', blurb: "+4% of the primary's shots per second per level.", step: 0.04, gun: true },
  range: { name: 'Range', blurb: "+5% of the primary's reach per level.", step: 0.05, gun: true },
  damage: { name: 'Damage', blurb: "+4% of the primary's damage per shot per level.", step: 0.04, gun: true },
  tractor: { name: 'Tractor', blurb: 'Drops pull in from 20% further per level.', step: 0.2 },
  afterburner: { name: 'Afterburner', blurb: '+4% boost top speed per level.', step: 0.04 },
  plating: { name: 'Plating', blurb: '+6% shield capacity per level.', step: 0.06 },
  workshop: { name: 'Workshop', blurb: '−5% module cooldowns per level.', step: -0.05 },
  baffles: { name: 'Baffles', blurb: '+1.25 s of cloak and −1 s of its cooldown per level.', step: 1.25, cooldown: -1 },
  loaders: { name: 'Loaders', blurb: '−5% secondary recharge time per level.', step: -0.05 },
  hangar: { name: 'Hangar', blurb: '+30% drone damage per level.', step: 0.3 },
  sap: { name: 'Sap', blurb: '+30% stolen gun damage per level.', step: 0.3 },
  hinges: { name: 'Hinges', blurb: 'Open, 2% less damage taken per level.', step: -0.02 },
  mounts: { name: 'Mounts', blurb: "+30% turret damage per level, broadsides too.", step: 0.3 },
};
export const GUN_TRACKS = ['rate', 'range', 'damage'];
const COMMON_TRACKS = ['hull', 'engines', 'boost', ...GUN_TRACKS];
/** Ship `id`'s seven tracks: the six every ship has, then its signature track. The given ship has none. */
export const trackIds = (id) => (id === GIVEN_SHIP ? [] : [...COMMON_TRACKS, SHIPS[id].signature]);

// Index 0 buys level (or slot count) 2.
export const PRICES = {
  track: [150, 300, 550, 900],
  gunTrack: [200, 400, 700, 1100],
  level: [120, 250, 450, 750],
  storyLevel: [1000, 2000, 4000, 8000], // the levels of the story's prize (arsenal.js `prices`)
  unlock: {
    scatter: 500, rail: 700,
    // The new primaries (anyone's, each from its rank with the side you fly for): priced by rank as the side gear is.
    needlegun: 500, arccaster: 800, ricochet: 1000,
    swarm: 400, flak: 400, mines: 400, emp: 500, lance: 600,
    rapid: 400, bulwark: 500, nova: 700,
    repair: 400, overdrive: 500, drone: 600, flares: 450,
    penetrator: 550,
    // Side gear (arsenal.js `side`): the rank-2 primaries a little above the rail driver, the dearest primary; the
    // rank-4 items above the nova and the Lance, as a career that has reached rank 4 earns more a run.
    beamcarbine: 800, massdriver: 800, acidsprayer: 800,
    refractor: 1000, siegemortar: 1000, sporepod: 1000,
    // Side abilities (arsenal.js kind 'ability'): a rank-1 rung at a module's price, a rank-2 one above the drone,
    // the dearest module, and 200 more a rank after.
    arcburst: 500, phaseblink: 500, tractorclamp: 500, armoursurge: 500,
    beamsurge: 700, mortarstrike: 700,
    aegisbubble: 900, ramprow: 900,
    needles: 1100, talons: 1100,
    barrier: 1300, siegelock: 1300,
    launchrider: 500, wakewreck: 500, callshoal: 700, // the Bloom's (the creature expansion, PR 4b and 4c)
    regrow: 900, acidspit: 1100, shed: 1300,
  },
  slot: { secondary: [600, 1400, 2200], module: [1000, 1800] }, // by the slots the ship has open: index 0 buys its second
  ship: { interceptor: 1200, gunship: 1200, tendership: 1800, nightjar: 2200, mattock: 2600, shepherd: 3000, ironclad: 3000, grafter: 3000, switchblade: 2800 },
  consumable: { repairkit: 150, shieldcell: 100, overcharge: 150, beacon: 250, decoy: 120, scanner: 120 }, // one, into the stock
};

/** What a ship carries into a run unless a trait says more: this many consumable kinds, at most this many of each. */
const CARRY = Object.freeze({ kinds: 3, each: 3 });

/** What a warp mends unless a trait or perk says more: this share of the maximum hull. */
const WARP_REPAIR = 0.2;

export const STARTING_ITEMS = Object.freeze({ pulse: 1, seeker: 1, standard: 1, cloak: 1 });

const IDS_BY_KIND = { primary: PRIMARY_IDS, secondary: SECONDARY_IDS, shield: SHIELD_IDS, module: MODULE_IDS, ability: ABILITY_IDS };
const SLOT_FIELD = { secondary: 'secondarySlots', module: 'moduleSlots' };

/** Ship `id`'s record as it arrives: every track at level 1, and the slots it opens with. */
function newShip(id) {
  const { secondary, module } = SHIPS[id].slots;
  return { tracks: Object.fromEntries(trackIds(id).map((t) => [t, MIN_LEVEL])), secondarySlots: secondary[0], moduleSlots: module[0] };
}

/** Whether ship `id` is yours: it has a record in the fleet, or it is the given one and the story has given it. */
export const ownsShip = (progress, id) => (id === GIVEN_SHIP ? progress.voyage?.ship === true : SHIP_IDS.includes(id) && Object.hasOwn(progress.fleet, id));

/** Ship `id`'s record in the fleet (`{ tracks, secondarySlots, moduleSlots }`), or the one it would arrive with (the given ship's, always). */
export const shipRecord = (progress, id = progress.ship) => (ownsShip(progress, id) && id !== GIVEN_SHIP ? progress.fleet[id] : newShip(id));

export function startingProgress(shipSeed) {
  return {
    credits: 0, best: 0, shipSeed, ship: 'wayfarer', fleet: { wayfarer: newShip('wayfarer') }, mastery: {},
    side: null, standing: {}, // no side yet: the game asks (see sides.js)
    war: newWar(shipSeed), // the war's campaign and its history (see campaign.js)
    items: { ...STARTING_ITEMS }, stock: {}, defeated: {}, elites: {}, sideDefeats: {}, // sideDefeats: of the defeats, the shared types' by side (see encounters.js)
    battlesWon: {}, // the fleet battles won, by the rival side beaten (see run.js endRun, and the Encounters tab)
    base: newBase(), // your base's own (see base.js)
    heard: '', // the lines you have heard on the radio, run by run (see voices/heard.js)
    voyage: newVoyage(), // how far you are in the Starwake's story (see voyage.js)
    capitals: {}, // `{ [side]: { broken, levels } }`: the broken parts of each side's capital you have hurt, and the levels of those you have improved (see capitalstate.js); one not here is as built
    warsWon: {}, // `{ [side]: n }`: the wars won flying for each navy
    sheath: FRESH, // what the rogues' cruiser remembers of you (see roguecruiserback.js); none in an older save: never met
  };
}

/**
 * Progress reset to a fresh start in a new ship (`shipSeed`), keeping the encounters (and elites) you have defeated,
 * the mastery your ships earned, the side you fly for with every side's standing, and the war as it stands, what the rogues' cruiser remembers, and what you have
 * heard on the radio and of the Starwake's story, with the ship it gives and its own best and the relic fitted, none of which was bought; the consumables in stock go with the rest, and so does what you bought your squadron's pilots
 * (their `upgrades`; experience trained stays, as their experience), and your creatures' hide and regrowth; the creatures
 * stay. Every capital is whole again, with nothing improved; the wars won stay.
 */
export function resetProgress(progress, shipSeed) {
  return {
    ...startingProgress(shipSeed), mastery: structuredClone(progress.mastery),
    side: progress.side, standing: structuredClone(progress.standing), war: unboughtWar(structuredClone(progress.war)),
    defeated: { ...progress.defeated }, elites: { ...progress.elites }, sideDefeats: structuredClone(progress.sideDefeats),
    battlesWon: { ...progress.battlesWon }, warsWon: { ...progress.warsWon }, sheath: progress.sheath, heard: progress.heard, voyage: { ...progress.voyage }, base: { ...newBase(), starts: progress.base.starts }, // what was built there is bought; how to fly is not forgotten
    ...(progress.voyage.ship && { bestGiven: progress.bestGiven ?? 0 }),
    ...(progress.relic && { relic: progress.relic }),
    ...(progress.fronts && { fronts: true }), // it has been told how two armies fight (see warwords.js): how to is not bought
    ...(progress.brood && { brood: unboughtBrood(progress.brood) }), // a Bloom pilot's creatures (see brood.js)
  };
}

/** `war` with nothing bought for any pilot of its campaign's rosters (see resetProgress). */
const unboughtWar = (war) => ({
  ...war, campaign: { ...war.campaign, rosters: Object.fromEntries(Object.entries(war.campaign.rosters).map(([side, roster]) => [side, roster.map(unbought)])) },
});

export const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isU32 = (n) => Number.isInteger(n) && n >= 0 && n < 2 ** 32;
export const cleanAmount = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
const cleanLevel = (n) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.floor(n)));
const isLevel = (n) => typeof n === 'number' && Number.isFinite(n);
/** A slot count within `[open, most]`, else `open`. */
const cleanCount = (n, [open, most]) => (Number.isInteger(n) && n >= open && n <= most ? n : open);

/** The consumables in stock from whatever was saved: whole counts above 0 of known consumables, with no cap. */
function mergeStock(saved) {
  const stock = {};
  if (!isRecord(saved)) return stock;
  for (const id of CONSUMABLE_IDS) {
    const n = cleanAmount(saved[id]);
    if (n > 0) stock[id] = n;
  }
  return stock;
}

/**
 * Ship `id`'s record from whatever was saved: each of its tracks a level (1–5, else 1, so a save from before a track
 * gains it at 1), each slot count within the ship's own range (else what it opens with).
 */
function mergeShip(saved, id) {
  const tracks = {};
  for (const t of trackIds(id)) tracks[t] = isRecord(saved.tracks) && isLevel(saved.tracks[t]) ? cleanLevel(saved.tracks[t]) : MIN_LEVEL;
  const { secondary, module } = SHIPS[id].slots;
  return { tracks, secondarySlots: cleanCount(saved.secondarySlots, secondary), moduleSlots: cleanCount(saved.moduleSlots, module) };
}

/**
 * The fleet from whatever was saved, the Wayfarer always in it. A save with a `fleet` record keeps each known ship
 * with a record. An older save (before the fleet) had one set of tracks and slots shared by the ships in its `ships`
 * list, so each of those ships gets its own copy of them: everything bought stays bought on every ship it was on.
 */
function mergeFleet(src) {
  const fleet = {};
  if (isRecord(src.fleet)) {
    for (const id of SHIP_IDS) {
      if (Object.hasOwn(src.fleet, id) && isRecord(src.fleet[id])) fleet[id] = mergeShip(src.fleet[id], id);
      else if (id === 'wayfarer') fleet[id] = newShip(id);
    }
    return fleet;
  }
  const ships = Array.isArray(src.ships) ? src.ships : [];
  for (const id of SHIP_IDS) if (id === 'wayfarer' || ships.includes(id)) fleet[id] = mergeShip(src, id);
  return fleet;
}

/** How many ranks `points` of mastery reach (0–3; see RANKS). */
export const rankOf = (points) => RANKS.filter((at) => points >= at).length;

/**
 * A ship's mastery entry: its `points`, and its perks, one per rank they reach, each 'a' or 'b' as `perks` (whatever
 * was saved or chosen) says, else 'a', so a rank newly reached fits its first perk until you choose.
 */
export function masteryEntry(points, perks) {
  const saved = Array.isArray(perks) ? perks : [];
  return { points, perks: Array.from({ length: rankOf(points) }, (_, i) => (saved[i] === 'b' ? 'b' : 'a')) };
}

/** Each known ship's mastery from whatever was saved: whole points above 0 and their perks (see masteryEntry), else none. */
function mergeMastery(saved) {
  const mastery = {};
  if (!isRecord(saved)) return mastery;
  for (const id of SHIP_IDS) {
    const entry = Object.hasOwn(saved, id) && isRecord(saved[id]) ? saved[id] : {};
    const points = cleanAmount(entry.points);
    if (points > 0) mastery[id] = masteryEntry(points, entry.perks);
  }
  return mastery;
}

/** Each playable side's standing from whatever was saved: whole points above 0 (`{ points }`), else none. */
function mergeStanding(saved) {
  const standing = {};
  if (!isRecord(saved)) return standing;
  for (const id of PLAYABLE_SIDES) {
    const points = Object.hasOwn(saved, id) && isRecord(saved[id]) ? cleanAmount(saved[id].points) : 0;
    if (points > 0) standing[id] = { points };
  }
  return standing;
}

/** The standing points you have with side `side` (0 for none). */
export const standingOf = (progress, side) => (Object.hasOwn(progress.standing, side) ? progress.standing[side].points : 0);

/**
 * Fly for side `id` (a playable one, see sides.js): free, and the standing of the side you leave stays. The rival's
 * capital you fought from there loses its scars (capitalstate.js scarsAfter). Anything
 * else, or the side you already fly for, leaves the progress as it is.
 */
export function chooseSide(progress, id) {
  if (!PLAYABLE_SIDES.includes(id) || progress.side === id) return progress;
  const { scars, ...campaign } = progress.war.campaign, next = { ...progress, side: id, war: scars ? { ...progress.war, campaign } : progress.war };
  return flyable(next, next.ship) ? next : { ...next, ship: 'wayfarer' }; // a side ship stays behind
}

/** Ship `id`'s chosen perks, 'a' or 'b' for each rank it has reached (none for a ship with no mastery). */
export const perksOf = (progress, id) => (Object.hasOwn(progress.mastery, id) ? progress.mastery[id].perks : []);

/**
 * Choose perk `choice` ('a' or 'b') for rank `rank` (1–3) of ship `ship`: a new progress record, or the one passed in
 * when that rank is not reached, the ship or the choice is unknown, or it is chosen already. Swapping is free.
 */
export function choosePerk(progress, ship, rank, choice) {
  const perks = SHIP_IDS.includes(ship) ? perksOf(progress, ship) : [];
  if ((choice !== 'a' && choice !== 'b') || !Number.isInteger(rank) || rank < 1 || rank > perks.length || perks[rank - 1] === choice) return progress;
  const next = [...perks];
  next[rank - 1] = choice;
  return { ...progress, mastery: { ...progress.mastery, [ship]: { ...progress.mastery[ship], perks: next } } };
}

/** The perks ship `id` flies with: those chosen for each rank it has reached, if you own it (else none). */
export const chosenPerks = (progress, id) => (ownsShip(progress, id) ? perksOf(progress, id).map((c, i) => SHIPS[id].perks[i][c === 'b' ? 1 : 0]) : []);

/** Apply a perk's edit (`[path, op, value]`, see perk) to ship record `record`, in place. */
function applyEdit(record, [path, op, value]) {
  const keys = path.split('.');
  const last = keys.pop();
  const at = keys.reduce((o, k) => o[k], record);
  at[last] = op === 'mul' ? at[last] * value : op === 'add' ? at[last] + value : value;
}

/**
 * A fresh, valid progress record from whatever was saved. Known items with a numeric level stay owned (levels
 * clamped to 1–5); a consumable is never owned at a level, only held in the stock (see mergeStock). The starting
 * items and the Wayfarer are always owned; the fleet is repaired as mergeFleet says, and the ship flown is the saved
 * one if owned, else the Wayfarer. `shipSeed` is used only when the saved one is not a u32. Of the defeats, only
 * known ids with a whole count above 0 stay. The side is the saved one if it is playable, else none, so the game
 * asks; standing is repaired as mergeStanding says, and the war as campaign.js mergeWar does (a save from before the
 * war starts its first campaign, drawn from the ship seed).
 */
export function mergeProgress(saved, shipSeed) {
  const src = isRecord(saved) ? saved : {};
  const items = { ...STARTING_ITEMS };
  if (isRecord(src.items)) {
    for (const id of LEVELLED_IDS) if (isLevel(src.items[id])) items[id] = cleanLevel(src.items[id]);
  }
  const fleet = mergeFleet(src);
  const seed = isU32(src.shipSeed) ? src.shipSeed : shipSeed, war = mergeWar(src.war, seed);
  const { base, paidBack } = mergeBase(src.base); // a building that can stand nowhere is paid back
  const merged = {
    credits: cleanAmount(cleanAmount(src.credits) + paidBack),
    best: cleanAmount(src.best),
    shipSeed: seed,
    ship: 'wayfarer', // set below, once what it is flown for is known
    fleet,
    mastery: mergeMastery(src.mastery),
    side: PLAYABLE_SIDES.includes(src.side) ? src.side : null,
    standing: mergeStanding(src.standing),
    war,
    items,
    stock: mergeStock(src.stock),
    defeated: mergeDefeats(src.defeated),
    elites: mergeElites(src.elites),
    sideDefeats: mergeSideDefeats(src.sideDefeats),
    battlesWon: mergeSideCounts(src.battlesWon, SIM_SIDES),
    base,
    heard: mergeHeard(src.heard),
    voyage: mergeVoyage(src.voyage),
    capitals: mergeCapitals(src.capitals),
    warsWon: mergeWarsWon(src.warsWon, war.history),
    sheath: mergeSheath(src.sheath),
  };
  const brood = mergeBrood(src.brood, seed); // none until a Bloom pilot has flown or picked one
  if (brood) merged.brood = brood;
  if (merged.voyage.ship) merged.bestGiven = cleanAmount(src.bestGiven);
  const relic = relicFitted({ voyage: merged.voyage, relic: src.relic });
  if (relic) merged.relic = relic;
  if (src.fronts === true) merged.fronts = true;
  return chooseShip(merged, src.ship);
}

/** Counts by side from whatever was saved: those of `sides`, whole and above 0, else none. */
function mergeSideCounts(saved, sides) {
  const counts = {};
  if (!isRecord(saved)) return counts;
  for (const side of sides) {
    const n = Object.hasOwn(saved, side) ? cleanAmount(saved[side]) : 0;
    if (n > 0) counts[side] = n;
  }
  return counts;
}

/** The wars won for each navy from whatever was saved; a save from before they were counted has those its `history` still holds. */
const mergeWarsWon = (saved, history) => mergeSideCounts(isRecord(saved) ? saved : Object.fromEntries(SIDE_IDS.map((side) => [side, history.filter((h) => h.won && h.side === side).length])), SIDE_IDS);

/** The abilities of ship `id`, come to you with one of its own: that one in every seat of `picked` left empty. */
const withOwn = (id, picked) => Object.fromEntries(ABILITY_SEATS.map((seat) => [seat, picked[seat] ?? { id: ownAbility(id), level: MIN_LEVEL }]));

/**
 * A loadout per owned ship (`{ [shipId]: loadout }`, in catalogue order) from whatever was saved, each through
 * mergeLoadout. A ship with a saved entry keeps it, and one with none (newly bought) starts on the default. A save
 * from before the per-ship loadouts has no `loadouts` record, only its one `legacyLoadout`, which every owned ship
 * then gets, so the ship you flew keeps its fit. A module a ship bars (see fitsShip) leaves its slot empty; it stays owned.
 */
export function mergeLoadouts(savedLoadouts, legacyLoadout, progress) {
  const saved = isRecord(savedLoadouts) ? savedLoadouts : null;
  const loadouts = {};
  for (const id of FLOWN_IDS) {
    if (!ownsShip(progress, id)) continue;
    const had = saved ? (Object.hasOwn(saved, id) ? saved[id] : null) : legacyLoadout;
    loadouts[id] = withoutBarred(mergeLoadout(had), id);
    if (ownAbility(id) && !Object.hasOwn(had?.abilities ?? {}, 'none')) loadouts[id].abilities = withOwn(id, loadouts[id].abilities); // it arrives with its own fitted
  }
  return loadouts;
}

/** Whether ship `id`'s milestone is met: its boss downed at least once (as `defeated` counts), or it has none. */
export function milestoneMet(progress, id) {
  const boss = SHIPS[id].milestone;
  return boss === null || (Object.hasOwn(progress.defeated, boss) && progress.defeated[boss] > 0);
}

/** The record of the ship a track or slot purchase names (`{ record }`), or why it has none (`{ reason }`). */
function namedShip(progress, ship) {
  if (!SHIP_IDS.includes(ship)) return { reason: 'unknown' };
  return ownsShip(progress, ship) ? { record: progress.fleet[ship] } : { reason: 'locked' };
}

/**
 * What a purchase costs, or why it can't be bought. A track or a slot is bought for the ship it names (`ship`),
 * flown or not, at that ship's own level or slot count, up to its own most; a ship you don't own has neither
 * ('locked'), and a track it lacks is 'unknown'. A ship is sold once its milestone is met ('milestone' before).
 */
function quote(progress, purchase) {
  const { kind, id, group, ship } = isRecord(purchase) ? purchase : {};
  if (kind === 'track') {
    if (!SHIP_IDS.includes(ship) || !trackIds(ship).includes(id)) return { reason: 'unknown' };
    const { record, reason } = namedShip(progress, ship);
    if (reason) return { reason };
    const level = record.tracks[id];
    return level >= MAX_LEVEL ? { reason: 'max' } : { price: (TRACKS[id].gun ? PRICES.gunTrack : PRICES.track)[level - 1] };
  }
  if (kind === 'level') {
    if (!LEVELLED_IDS.includes(id) || barredOwn(progress, id)) return { reason: 'unknown' };
    const level = levelOf(progress, id);
    if (level === null) return { reason: 'locked' };
    if (level >= MAX_LEVEL) return { reason: 'max' };
    return rankRefusal(progress, id, true) ?? { price: PRICES[ITEMS[id].prices ?? 'level'][level - 1] };
  }
  if (kind === 'unlock') {
    if (!LEVELLED_IDS.includes(id) || ITEMS[id].ship) return { reason: 'unknown' }; // a ship's own comes with it
    if (progress.items[id] !== undefined) return { reason: 'owned' };
    return rankRefusal(progress, id, false) ?? { price: PRICES.unlock[id] };
  }
  if (kind === 'slot') {
    if (!Object.hasOwn(SLOT_FIELD, group)) return { reason: 'unknown' };
    const { record, reason } = namedShip(progress, ship);
    if (reason) return { reason };
    const open = record[SLOT_FIELD[group]];
    return open >= SHIPS[ship].slots[group][1] ? { reason: 'max' } : { price: PRICES.slot[group][open - 1] };
  }
  if (kind === 'ship') {
    if (!SHIP_IDS.includes(id)) return { reason: 'unknown' };
    if (ownsShip(progress, id)) return { reason: 'owned' };
    const { side, rank } = SHIPS[id];
    if (side && progress.side !== side) return { reason: 'side' };
    if (side && standingRank(standingOf(progress, side)) < rank) return { reason: 'rank' };
    return milestoneMet(progress, id) ? { price: PRICES.ship[id] } : { reason: 'milestone' };
  }
  if (kind === 'consumable') return CONSUMABLE_IDS.includes(id) ? { price: PRICES.consumable[id] } : { reason: 'unknown' };
  return { reason: 'unknown' };
}

/**
 * Why item `id` is not on sale now, or null when it is. Side gear: `'side'` while you fly for another side or none,
 * `'rank'` below its rank with its side; its levels on the same terms. A ranked item with no side (the new primaries):
 * `'side'` unaligned and `'rank'` below its rank with the side you fly for, but only to unlock it (`owned` false): once
 * bought it is yours on any side, its levels sold to anyone who owns it. Every other item is always on sale.
 */
function rankRefusal(progress, id, owned) {
  const { side, rank } = ITEMS[id];
  if (rank === undefined || (side === undefined && owned)) return null;
  if (side === undefined ? !progress.side : progress.side !== side) return { reason: 'side' };
  return standingRank(standingOf(progress, progress.side)) < rank ? { reason: 'rank' } : null;
}

/**
 * The price of a purchase, or null when it can't be bought (owned, maxed, locked, waiting on its milestone, or
 * unknown). A consumable is always on sale.
 */
export function priceOf(progress, purchase) {
  return quote(progress, purchase).price ?? null;
}

/** Why a purchase can't be bought now (see quote: 'owned', 'max', 'side', 'rank' and the rest), or null when it can. */
export function refusalOf(progress, purchase) {
  return quote(progress, purchase).reason ?? null;
}

/** Buy something: a new progress record with the credits paid, or why not. The record passed in is never changed. */
export function buy(progress, purchase) {
  const { price, reason } = quote(progress, purchase);
  if (reason) return { ok: false, reason };
  if (progress.credits < price) return { ok: false, reason: 'credits' };
  const next = { ...progress, credits: progress.credits - price, items: { ...progress.items } };
  const { kind, id, group, ship } = purchase;
  /** The fleet with `ship`'s record changed by `change` (given a copy of it). */
  const refit = (change) => {
    const record = { ...progress.fleet[ship], tracks: { ...progress.fleet[ship].tracks } };
    change(record);
    return { ...progress.fleet, [ship]: record };
  };
  if (kind === 'track') next.fleet = refit((r) => { r.tracks[id]++; });
  else if (kind === 'level') next.items[id] = levelOf(progress, id) + 1;
  else if (kind === 'unlock') next.items[id] = MIN_LEVEL;
  else if (kind === 'slot') next.fleet = refit((r) => { r[SLOT_FIELD[group]]++; });
  else if (kind === 'ship') {
    next.fleet = Object.fromEntries(SHIP_IDS.filter((s) => s === id || ownsShip(progress, s)).map((s) => [s, s === id ? newShip(id) : progress.fleet[s]]));
  } else if (kind === 'consumable') next.stock = { ...progress.stock, [id]: (progress.stock[id] ?? 0) + 1 };
  return { ok: true, progress: next };
}

/** Whether you can fly ship `id` now: you own it, and it is not a side ship of a side you do not fly for. */
export function flyable(progress, id) {
  return ownsShip(progress, id) && (!SHIPS[id].side || SHIPS[id].side === progress.side);
}

/** The ships the Shop sells: the shared ones, the side you fly for's own, and any side ship you own; never the given one, which is not sold (the Shop lists it after them: ui/hangar.js). */
export const listedShips = (progress) => SHIP_IDS.filter((id) => !SHIPS[id].side || SHIPS[id].side === progress.side || ownsShip(progress, id));

/** Fly a ship you can (see flyable); anything else leaves the progress as it is. */
export function chooseShip(progress, id) {
  return flyable(progress, id) && progress.ship !== id ? { ...progress, ship: id } : progress;
}

/** Whether `id` is the own ability of a ship you have not: it is never named or sold. */
const barredOwn = (progress, id) => ITEMS[id].ship !== undefined && !ownsShip(progress, ITEMS[id].ship);

/** The level you have item `id` at, or null for not yours. A ship's own ability is yours at level 1 with the ship. */
export const levelOf = (progress, id) => (barredOwn(progress, id) ? null : progress.items[id] ?? (ITEMS[id].ship ? MIN_LEVEL : null));

/** Whether item `id` can be armed: owned, and not side gear of a side other than the one you fly for (none included). */
export function usable(progress, id) {
  if (ITEMS[id]?.ship) return ownsShip(progress, ITEMS[id].ship);
  const side = ITEMS[id]?.side;
  return progress.items[id] !== undefined && (side === undefined || side === progress.side);
}

/** Whether item `id` fits ship `ship`: every item does but those it bars (the Nightjar's cloak is its own), and another ship's own ability. */
export const fitsShip = (ship, id) => !SHIPS[ship].barred?.includes(id) && (ITEMS[id]?.ship ?? ship) === ship;

/** `loadout` with every module slot emptied that holds one `ship` bars (see fitsShip). */
const withoutBarred = (loadout, ship) => ({ ...loadout, modules: loadout.modules.map((m) => (m && !fitsShip(ship, m.id) ? null : m)) });

/**
 * The items of one kind ('primary', 'secondary', 'shield', 'module' or 'ability') you can arm now on `ship` (the flown one
 * unless named; see usable and fitsShip), in catalogue order; none of any other kind.
 */
export function ownedIds(progress, kind, ship = progress.ship) {
  const own = kind === 'ability' ? ownAbility(ship) : null; // a ship's own, first
  return [...(own ? [own] : []), ...(IDS_BY_KIND[kind] ?? [])].filter((id) => usable(progress, id) && fitsShip(ship, id));
}

/**
 * A valid loadout for `ship` (the flown one unless named) using only what you can arm (see usable): owned levels and
 * that ship's open slot counts. An item you can't arm (not owned, or another side's gear) becomes what the starting loadout has in its place (the pulse blasters, the seeker in
 * secondary slot 1, the standard shield, the cloak in module slot 1; empty elsewhere), all of which are always owned.
 * A slot left empty stays empty, one with a module the ship bars is emptied (see fitsShip), and so does every side's ability but the flown side's (all of them unaligned): another
 * side's is not usable, and the saved loadout keeps it for when you fly for that side again. The consumable kinds stay as chosen: what you hold of them is counted at launch (see
 * launchCarry).
 */
export function armedLoadout(progress, loadout, ship = progress.ship) {
  const l = mergeLoadout(loadout);
  const own = (entry, start) => (entry && !(usable(progress, entry.id) && (!ITEMS[entry.id].ship || fitsShip(ship, entry.id))) ? start : entry);
  const d = DEFAULT_LOADOUT;
  const slots = shipRecord(progress, ship);
  const merged = withoutBarred(mergeLoadout({
    primary: own(l.primary, d.primary),
    secondarySlots: slots.secondarySlots,
    secondaries: l.secondaries.map((s, i) => own(s, d.secondaries[i])),
    shield: own(l.shield, d.shield),
    moduleSlots: slots.moduleSlots,
    modules: l.modules.map((m, i) => own(m, d.modules[i])),
    consumables: l.consumables,
    abilities: Object.fromEntries(Object.entries(l.abilities).map(([side, a]) => [side, own(a, null)])),
  }), ship);
  const level = (entry) => (entry ? { id: entry.id, level: levelOf(progress, entry.id) } : null);
  return {
    ...merged,
    primary: level(merged.primary),
    secondaries: merged.secondaries.map(level),
    shield: level(merged.shield),
    modules: merged.modules.map(level),
    abilities: Object.fromEntries(Object.entries(merged.abilities).map(([side, a]) => [side, level(a)])),
  };
}

/**
 * Ship `id` as it flies (the flown ship's unless named): its multipliers with its own upgrade tracks folded in (stock
 * for a ship not owned) and its traits as numbers, the ship seed its look comes from, and what it carries.
 * - `speed`, `turn`, `boost`, `hull`, `shield`: as ever; `boostSpeed`, boost top speed on top of `speed` (Afterburner).
 * - `fireRate`, `range`, `damage`: the primary's gun numbers; `reach`, the rail's and Lance's range on top (Long reach).
 * - `magnet`: how far drops are pulled from (Tractor).
 * - `modules`: their runs' length (`run`, Relay), cooldowns (`cooldown`, Workshop) and the seconds a run's end cuts
 *   from the others' cooldowns (`relay`, 0 for none).
 * - `cloak`: the Nightjar's own (Shade; see dark.js), null on any other ship: the seconds without a shot before it goes
 *   dark (`wait`), how long it stays so and then recharges (`time`, `cooldown`: Baffles), and what a shot from the dark
 *   opens (`window` seconds at `damageMul`).
 * - `secondaries`: charges added to each (Deep racks) and their recharge time (Loaders).
 * - `hitCap`: the most of its maximum hull one hit takes (Bulkheads; 1 for no cap).
 * - `carry`: how many consumable kinds it carries, and how many of each (Quartermaster).
 * - `warpRepair`: the share of its maximum hull a warp mends (Patchwork).
 * Then the perks it flies with (see chosenPerks) edit the record, through these too, neutral unless a perk says:
 * - `boostRefill` (the boost's refill on top of `boost`), `drops` (`patch`, `chip`: what a hull patch mends and a
 *   chip pays, times the world's), `secondWind` (the share of the hull at which, once a sector, the shield refills;
 *   0 for never), `slipstream` (the share of the boost a kill while boosting refunds);
 * - `rail` (`pierce` added, `rate` times), `lance` (`charge` time, `damage`), `secondaries` `damage`, `blast` and
 *   `lock` (lock and paint time); `falloff` (damage it deals `near` and `far`: see world.js);
 * - `shieldDelay` (seconds added to the shield's wait), `ram` (crashes: what of their damage you take, `taken`, and a
 *   boss's hull takes, `dealt`), `brace` (damage taken while `cruising` and while `boosting`), `lockSlow` (how much
 *   longer enemy locks on it take);
 * - `modules` `repair` (hull mended), `drone` (`damage`, `rate`), `spare` (once a sector a module skips its
 *   cooldown) and `steady` (shield regen while a module runs); the Nightjar's `cloak` `vanish` (going dark drops missile
 *   locks) and `boost` (boost top speed in the dark).
 * Last, the side you fly for (`side`, null before you choose one) refits it (see sides.js), through these and
 * `kinds`: what the player's own damage of each kind is multiplied by (see world.js), 1 for each unless a refit says.
 */
export function shipStats(progress, id = progress.ship) {
  const s = SHIPS[id];
  const t = shipRecord(progress, id).tracks;
  const own = trackIds(id);
  const gain = (track) => (own.includes(track) ? TRACKS[track].step * (t[track] - MIN_LEVEL) : 0); // another ship's signature adds nothing
  const lift = (track) => 1 + gain(track);
  const trait = (traitId) => traitOf(id, traitId);
  const reach = trait('longreach')?.reach ?? 1;
  const relay = trait('relay'), shade = trait('shade'), quartermaster = trait('quartermaster'), bay = trait('dronebay'), guns = trait('batteries'), tendril = trait('tendril'), swing = trait('swingwing'), mending = trait('mending');
  const record = {
    id, seed: progress.shipSeed, side: progress.side,
    hit: s.hit ?? null, // its size to shots and rocks, or null for its drawing's own
    bars: progress.war?.beaten?.length ?? 0, // the nemeses you have finished, a bar each on the hull (story.js; see playerlook.js)
    perks: rankPerks(standingRank(standingOf(progress, progress.side))), // the rank perks of the side flown (none unaligned: see ranks.js)
    speed: s.speed * lift('engines'), turn: s.turn * lift('engines'), boost: s.boost * lift('boost'), boostSpeed: lift('afterburner'),
    boostRefill: 1,
    hull: s.hull * lift('hull'), shield: s.shield * lift('plating'), shieldDelay: 0,
    flesh: 0, shieldEdge: 1, // the flesh grown over the hull (a share of it, on top) and what your hits on a shield are multiplied by: the Bloom's refit's
    fireRate: s.fireRate * lift('rate'), range: s.range * lift('range'), damage: s.damage * lift('damage'),
    reach: { rail: reach, lance: reach },
    rail: { pierce: 0, rate: 1 },
    lance: { charge: 1, damage: 1 },
    falloff: { near: 1, far: 1 },
    magnet: lift('tractor'),
    drops: { patch: 1, chip: 1 },
    modules: { run: relay?.run ?? 1, cooldown: lift('workshop'), relay: relay?.cut ?? 0, repair: 1, drone: { damage: 1, rate: 1 }, spare: false, steady: 1 },
    cloak: shade ? {
      wait: shade.wait, time: shade.time + gain('baffles'), cooldown: shade.cooldown + TRACKS.baffles.cooldown * (t.baffles - MIN_LEVEL),
      window: shade.window, damageMul: shade.damageMul, vanish: false, boost: 1,
    } : null,
    secondaries: { charges: trait('deepracks')?.charges ?? 0, recharge: lift('loaders'), damage: 1, blast: 1, lock: 1 },
    hitCap: trait('bulkheads')?.hitCap ?? 1,
    ram: { taken: 1, dealt: 0 },
    brace: { cruising: 1, boosting: 1 },
    lockSlow: 1,
    secondWind: 0,
    slipstream: 0,
    mend: mending && { rate: mending.rate, wait: mending.wait }, // the hull's own healing: points a second, and the seconds without a hit before it (see damage.js); null on any other ship
    trail: trait('wake') !== null, // it leaves the wake (see trail.js)
    warpRepair: trait('patchwork')?.repair ?? WARP_REPAIR,
    carry: quartermaster ? { kinds: quartermaster.kinds, each: quartermaster.each } : CARRY,
    kinds: Object.fromEntries(KINDS.map((kind) => [kind, 1])),
    // The drones (sim/pack.js), no gun track raising them, and what its perks teach them.
    pack: bay ? { count: bay.count, rebuild: bay.rebuild, damage: lift('hangar'), finish: false, picket: false, guard: false, hunt: false, mind: false, tactics: false } : null,
    // The flank turrets (sim/batteries.js), no gun track raising them: `damage` of a slug and a shell, `bore` a slug's alone,
    // `arc` the degrees they stop short of your nose and tail, `traverse` degrees a second, and each flank's volley.
    turrets: guns ? { count: guns.count, damage: lift('mounts'), bore: 1, rate: 1, arc: 20, traverse: 120, volley: { shells: 3, reload: 15 } } : null,
    // The tendril and the stolen guns (sim/rack.js), no gun track raising them: how many it wears and their `damage` (Sap),
    // how near a ship must be (`reach`), what the time to tear is multiplied by (`tear`), and of a gun it eats, the seconds
    // the others fire faster (`feast`) and the share of your boost it gives back (`boost`).
    rack: tendril ? { count: tendril.count, damage: lift('sap'), reach: tendril.reach, tear: 1, feast: tendril.feast, boost: 0 } : null,
    // The Switchblade's wings (sim/swing.js): the seconds a swing takes, and what each stance makes of its numbers.
    wings: swing ? { toOpen: swing.toOpen, toFold: swing.toFold, folded: { ...swing.folded }, open: { ...swing.open, taken: swing.open.taken * lift('hinges') } } : null,
  };
  for (const p of chosenPerks(progress, id)) for (const edit of [...p.gain, ...p.cost]) applyEdit(record, edit);
  if (progress.side) for (const edit of SIDES[progress.side].refit) applyEdit(record, edit);
  return record;
}

/**
 * What a run launched now carries: for each kind slot the ship has, in order, the loadout's kind, as many as you hold
 * up to the ship's cap of each (`[{ id, count }]`), a kind you hold none of at 0 so the HUD shows it out. The stock is
 * not touched: the run banks what it took and what is left when it ends (see run.js endRun).
 */
export function launchCarry(progress, loadout) {
  const { kinds, each } = shipStats(progress).carry;
  return mergeLoadout(loadout).consumables.slice(0, kinds)
    .filter((id) => id !== null)
    .map((id) => ({ id, count: Math.min(each, progress.stock[id] ?? 0) }));
}

/** The ship the sim flies when none is given: a stock Wayfarer. */
export const BASE_SHIP = Object.freeze(shipStats(startingProgress(0)));
