// The arsenal catalogue: every equippable item (primary, secondary, shield, module or
// side ability), how a secondary's trigger is used, and its numbers at upgrade levels 1 and 5. Levels in between interpolate
// linearly; counts round to whole numbers. Consumables are single-use and have no levels: only their `base` numbers.
// Pure data — the runtime lives in guns.js (primaries), weapons.js (secondaries), modules.js (shields and modules)
// and the world (modules' and consumables' effects).

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

// `damageKind`: the kind of damage a weapon deals (see matchups.js); items that deal none have none.
// `use`: how the trigger works —
//   lock   hold on a target until the lock lands, release to fire
//   paint  hold to mark several targets in a cone, release to fire at them all
//   charge hold to charge, release once charged to fire (early: nothing); held on past the charge it overcharges,
//          building to `overcharge` times the shot over `overchargeTime` more, then holding there until released
//   click  fire on press
// `side` and `rank`: side gear (see the sides design, §6), sold only while you fly for that side (sides.js PLAYABLE_SIDES)
// from that standing rank, and armed only while you fly for it (see progress.js usable). A `rank` with no `side` (the
// new primaries): anyone's, sold from that rank with the side you fly for and kept on any side once bought (see
// progress.js rankRefusal). Every other item is anyone's.
// The side abilities (kind 'ability', the sides design §5) carry them too: each side's ladder, a rung opened a rank.
export const ITEMS = {
  pulse: {
    kind: 'primary', damageKind: 'energy', name: 'Pulse blasters',
    blurb: 'The all-round guns: a steady stream of bolts from both wings.',
    base: {},
    l1: { rate: 8, damage: 10 },
    l5: { rate: 12, damage: 16 },
  },
  scatter: {
    kind: 'primary', damageKind: 'kinetic', name: 'Scatter gun',
    blurb: 'Eight pellets in a tight cone, hardest up close and fading with distance. A close kill refills your boost.',
    // `range` and `damage` are a kit's flat gun and reach, and what a pellet of yours does at that reach. Yours only
    // (see guns.js createPrimary): `close` damage a pellet until it has flown `closeTo`, then a straight line to
    // `damage` at `range`, then to `longShare` of it at `longRange`; a kill inside `range` refills `refill` of your boost;
    // and yours are laid out in `rings` (pellets, share of the cone), two nearly down the middle (see guns.js).
    base: { pellets: 8, cone: 5, speed: 420, range: 300, closeTo: 150, longRange: 400, longShare: 0.5, refill: 1, rings: Object.freeze([[2, 0.05], [3, 0.5], [3, 0.96]]) },
    l1: { rate: 2.2, damage: 6, close: 6.8 },
    l5: { rate: 3, damage: 9, close: 12 },
  },
  rail: {
    kind: 'primary', damageKind: 'kinetic', name: 'Rail driver',
    blurb: 'A slow-firing, very fast slug that punches through several ships in a line.',
    base: { speed: 1400, range: 1400 },
    l1: { rate: 1.4, damage: 55, pierce: 2 },
    l5: { rate: 2, damage: 90, pierce: 4 },
  },
  // The new primaries (docs/superpowers/specs/2026-12-07-new-primaries-design.md): anyone's, each from its own `rank`
  // with the side you fly for (see progress.js rankRefusal), after the rail driver in rank order.
  needlegun: {
    kind: 'primary', damageKind: 'kinetic', rank: 1, name: 'Needle gun',
    blurb: 'A fast stream of light darts that curve a little toward the enemy under your sights, so a near miss still lands. Each dart hits lightly.',
    base: { speed: 480, range: 420, seekCone: 25 }, // seekCone: degrees off a dart's heading it still curves toward its target
    l1: { rate: 12, damage: 6.9, turn: 0.6 },        // turn: radians a second a dart may curve
    l5: { rate: 16, damage: 12.4, turn: 0.9 },
  },
  arccaster: {
    kind: 'primary', damageKind: 'energy', rank: 3, name: 'Arc caster',
    blurb: 'A short arc of lightning that strikes the instant it fires, then leaps on to the enemies nearest the one it hit, weaker with each leap. Little against one ship; made for swarms.',
    base: { speed: 4000, range: 350, falloff: 0.75 }, // falloff: each leap deals this share of the one before
    l1: { rate: 6, damage: 8, leaps: 2, leap: 120 },  // leaps: ships past the first; leap: reach from one to the next
    l5: { rate: 8, damage: 13.5, leaps: 4, leap: 160 },
  },
  ricochet: {
    kind: 'primary', damageKind: 'kinetic', rank: 5, name: 'Ricochet gun',
    blurb: 'Heavy slugs that glance off what they hit (a ship, a rock or the ground) and fly on into another enemy nearby, at less of their weight.',
    base: { speed: 900, range: 820, bounceReach: 260, bounceCone: 120, bounceShare: 0.7, bounceLife: 0.4 }, // bounceCone: degrees each way of the mirrored flight
    l1: { rate: 2.4, damage: 29.5, bounces: 1 },
    l5: { rate: 3, damage: 55, bounces: 2 },
  },
  beamcarbine: {
    kind: 'primary', damageKind: 'energy', side: 'compact', rank: 2, name: 'Beam carbine',
    blurb: 'A steady beam that strikes the instant it fires, with no lead to give. It opens at half strength, warms to full in a moment, and stays hot from target to target until you let go.',
    base: { speed: 3850, range: 450, warmFloor: 0.5, warmDown: 0.3 }, // warmFloor: the share of its damage a cold tick deals
    l1: { rate: 10, damage: 8.2, warmUp: 0.6 },  // damage: warm; warmUp: seconds of held trigger from cold to warm
    l5: { rate: 12, damage: 16.3, warmUp: 0.25 },
  },
  massdriver: {
    kind: 'primary', damageKind: 'kinetic', side: 'hegemony', rank: 2, name: 'Mass driver',
    blurb: 'Heavy slugs from a spinning feed: it opens slow, winds up to a hammering stream while you hold the trigger, and winds down when you let go.',
    base: { speed: 700, range: 900, spinFloor: 0.3, spinUp: 1.5, spinDown: 0.8 },
    l1: { rate: 6, damage: 17.7 },
    l5: { rate: 8, damage: 27.3 },
  },
  acidsprayer: {
    kind: 'primary', damageKind: 'acid', side: 'bloom', rank: 2, name: 'Acid sprayer',
    blurb: 'A short stream of acid from your flesh: it eats through shields, and leaves the ship it reaches burning for a moment after, so you can sweep it across a pack.',
    base: { pellets: 2, cone: 0.5, speed: 520, range: 380, burnTime: 1.5 },
    l1: { rate: 9, damage: 5, burn: 30 },
    l5: { rate: 12, damage: 8, burn: 47 },
  },
  seeker: {
    kind: 'secondary', damageKind: 'explosive', use: 'lock', name: 'Seeker missile',
    blurb: 'Hold on a target until the lock lands, then release: one homing missile.',
    base: { speed: 140, life: 6 },
    l1: { lockTime: 0.8, damage: 45, charges: 2, recharge: 5, turnRate: 2.5 },
    l5: { lockTime: 0.4, damage: 90, charges: 4, recharge: 3, turnRate: 3.5 },
  },
  penetrator: {
    kind: 'secondary', damageKind: 'kinetic', use: 'lock', name: 'Penetration missile',
    blurb: 'Hold on a target until the lock lands, then release: a light missile that strips its target\'s shield and breaches it, so everything you hit it with hurts more. The breach chains to the enemies near it, a little weaker on each.',
    base: { speed: 150, life: 6, turnRate: 3 },
    l1: { lockTime: 0.9, damage: 20, charges: 1, recharge: 8, breachFactor: 1.4, breachTime: 8, chain: 3, chainReach: 150, linkFactor: 1.2 },
    l5: { lockTime: 0.5, damage: 35, charges: 2, recharge: 5, breachFactor: 1.6, breachTime: 14, chain: 6, chainReach: 250, linkFactor: 1.2 },
  },
  swarm: {
    kind: 'secondary', damageKind: 'explosive', use: 'paint', name: 'Swarm pod',
    blurb: 'Hold to paint enemies in a cone, then release: two micro-missiles at each.',
    base: { paintInterval: 0.25, cone: 30, perTarget: 2, turnRate: 3.5, speed: 150, life: 5 },
    l1: { targets: 3, damage: 12, charges: 1, recharge: 9 },
    l5: { targets: 6, damage: 20, charges: 2, recharge: 6 },
  },
  lance: {
    kind: 'secondary', damageKind: 'energy', use: 'charge', name: 'Lance',
    blurb: 'Hold to charge, release charged: a beam that pierces everything on its line. Hold on to overcharge it, up to twice as hard.',
    base: { range: 1200, beamRadius: 2.5, overcharge: 2 },
    l1: { chargeTime: 1.2, overchargeTime: 1.5, damage: 360, charges: 1, recharge: 8 },
    l5: { chargeTime: 0.7, overchargeTime: 1, damage: 660, charges: 1, recharge: 5 },
  },
  flak: {
    kind: 'secondary', damageKind: 'explosive', use: 'click', name: 'Flak cannon',
    blurb: 'A heavy shell that bursts beside the first enemy it passes, in a wide blast that hurts all inside. Few shells, slow to come back: save them for a pack.',
    base: { blast: 42, fuse: 15, speed: 260, range: 400 }, // retuned (the new primaries design, §4): fewer, bigger shells
    l1: { damage: 48, charges: 2, recharge: 4 },
    l5: { damage: 110, charges: 3, recharge: 3 },
  },
  mines: {
    kind: 'secondary', damageKind: 'explosive', use: 'click', name: 'Mine dropper',
    blurb: 'Drops a mine behind you that arms in half a second, then wakes for the first enemy that comes near, flies after it and blows beside it. For someone on your tail, or a pack you fly through.',
    base: { blast: 25, fuse: 18, armTime: 0.5, mineLife: 30, maxLive: 6, reach: 160, speed: 110, accel: 120, chase: 6 }, // reach, speed, accel and chase: how it hunts (see minehunt.js)
    l1: { damage: 50, charges: 3, recharge: 4 },
    l5: { damage: 70, charges: 5, recharge: 2.5 },
  },
  emp: {
    kind: 'secondary', use: 'click', name: 'EMP burst',
    blurb: 'A pulse that strips enemy shields, stuns them and wipes out their shots.',
    base: {},
    l1: { radius: 150, stun: 2, charges: 1, recharge: 18 },
    l5: { radius: 250, stun: 4, charges: 1, recharge: 11 },
  },
  siegemortar: {
    kind: 'secondary', damageKind: 'explosive', use: 'click', side: 'hegemony', rank: 4, name: 'Siege mortar',
    blurb: 'Lobs a slow, heavy shell at the spot your target is headed for. It passes every ship on the way and bursts there, in a wide blast that wrecks armour and emplacements.',
    base: { speed: 220, range: 900, blast: 60 },
    l1: { damage: 70, charges: 2, recharge: 9 },
    l5: { damage: 130, charges: 3, recharge: 6 },
  },
  sporepod: {
    kind: 'secondary', use: 'click', side: 'bloom', rank: 4, name: 'Spore pod',
    blurb: 'Fires a spore sac that bursts beside the first enemy it passes, or at its range, into a cloud that hangs there a few seconds and eats at every enemy inside it: their shields as acid does, kept from coming back while they are in it, then any hull alike. It never touches you or your own.',
    base: { speed: 200, range: 700, fuse: 20, linger: 5 },
    l1: { damage: 45, blast: 40, charges: 2, recharge: 8 },
    l5: { damage: 80, blast: 50, charges: 3, recharge: 5 },
  },
  standard: {
    kind: 'shield', name: 'Standard shield',
    blurb: 'A balanced shield: fair capacity, back up a few seconds after the last hit.',
    base: { regenDelay: 3 },
    l1: { capacity: 50, regenRate: 15 },
    l5: { capacity: 80, regenRate: 22 },
  },
  rapid: {
    kind: 'shield', name: 'Rapid shield',
    blurb: 'Thin, but it starts recharging almost at once and refills fast.',
    base: { regenDelay: 1.2 },
    l1: { capacity: 35, regenRate: 25 },
    l5: { capacity: 55, regenRate: 35 },
  },
  bulwark: {
    kind: 'shield', name: 'Bulwark shield',
    blurb: 'Takes a beating, but waits long and refills slowly once it is down.',
    base: { regenDelay: 5 },
    l1: { capacity: 90, regenRate: 10 },
    l5: { capacity: 140, regenRate: 15 },
  },
  nova: {
    kind: 'shield', damageKind: 'energy', name: 'Nova shield',
    blurb: 'When it breaks it lets out a shockwave that hurts every enemy close by.',
    base: { regenDelay: 3, novaRadius: 40 },
    l1: { capacity: 45, regenRate: 15, novaDamage: 40 },
    l5: { capacity: 70, regenRate: 22, novaDamage: 80 },
  },
  refractor: {
    kind: 'shield', damageKind: 'energy', side: 'compact', rank: 4, name: 'Refractor shield',
    blurb: 'While it holds, an enemy bolt that strikes it is turned back at the ship that fired it, as your own energy shot. Missiles, beams and blasts are not turned.',
    base: { regenDelay: 3.5 },
    l1: { capacity: 50, regenRate: 15, returnShare: 0.5 },
    l5: { capacity: 80, regenRate: 22, returnShare: 0.8 },
  },
  cloak: {
    kind: 'module', name: 'Cloak',
    blurb: 'Vanish: enemies stop firing and hunt where they last saw you. Firing breaks it.',
    base: {},
    l1: { duration: 4, cooldown: 20 },
    l5: { duration: 7, cooldown: 12 },
  },
  repair: {
    kind: 'module', name: 'Repair',
    blurb: 'Patches the hull over three seconds.',
    base: { duration: 3 },
    l1: { amount: 25, cooldown: 30 },
    l5: { amount: 50, cooldown: 20 },
  },
  overdrive: {
    kind: 'module', name: 'Overdrive',
    blurb: 'Your primary fires faster and hits harder for a few seconds.',
    base: { rateMul: 1.6, damageMul: 1.25 },
    l1: { duration: 5, cooldown: 25 },
    l5: { duration: 8, cooldown: 15 },
  },
  drone: {
    kind: 'module', damageKind: 'energy', name: 'Wingman drone',
    blurb: 'A drone flies beside you for a while and shoots whatever you target.',
    base: { fireRate: 3, damage: 8, range: 450 },
    l1: { duration: 15, cooldown: 30 },
    l5: { duration: 25, cooldown: 20 },
  },
  flares: {
    kind: 'module', name: 'Flares',
    blurb: 'Release a stream of flares that fly out to meet what is coming at you: each takes its own enemy missile, leech, spore or running needlefin, destroying a missile and burning a creature (a latched leech is shaken off). With nothing coming, a flare flies at the nearest enemy as a small missile. Enemy shots that touch a flare go off on it. Elites throw flares too, to meet your missiles: your EMP douses theirs.',
    base: { duration: 0, touch: 4, damage: 12 },
    l1: { count: 6, cooldown: 18, burn: 4, seek: 250 },
    l5: { count: 12, cooldown: 10, burn: 6, seek: 350 },
  },
  // Side abilities (the sides design, §5): one in a ship's ability slot, on its key, run like a module (a `duration`,
  // 0 for an instant one, then a `cooldown`); the runtime is abilities.js. Each side's ladder opens a rung a rank.
  arcburst: {
    kind: 'ability', damageKind: 'energy', side: 'compact', rank: 1, name: 'Arc burst',
    blurb: 'Your capacitors discharge in a ring of arcs: every enemy close around you is struck at once, hardest nearest.',
    base: { duration: 0 },
    l1: { radius: 180, damage: 50, cooldown: 32 },
    l5: { radius: 240, damage: 90, cooldown: 28 },
  },
  phaseblink: {
    kind: 'ability', side: 'compact', rank: 1, name: 'Phase blink',
    blurb: 'Jump a short way straight ahead in an instant, landing short if the spot would be in rock or ground, and stay out of phase a moment after: nothing that hits you then lands.',
    base: {},
    l1: { distance: 200, duration: 0.2, cooldown: 22 },
    l5: { distance: 300, duration: 0.25, cooldown: 19 },
  },
  beamsurge: {
    kind: 'ability', side: 'compact', rank: 2, name: 'Beam surge',
    blurb: 'For a few seconds your energy shots pierce: each goes on through the ship it hits to the next.',
    base: { pierce: 1 },
    l1: { duration: 2, cooldown: 60 },
    l5: { duration: 2.5, cooldown: 55 },
  },
  tractorclamp: {
    kind: 'ability', side: 'hegemony', rank: 1, name: 'Tractor clamp',
    blurb: 'Clamp the ship you target and reel it in to hang before your guns, jammed: it cannot fire or turn while held. Not a boss, its parts, an emplacement, anything big, or a ship held in place.',
    base: { reel: 0.6 },
    l1: { duration: 3, cooldown: 22, reach: 450 },
    l5: { duration: 5, cooldown: 15, reach: 650 },
  },
  armoursurge: {
    kind: 'ability', side: 'hegemony', rank: 1, name: 'Armour surge',
    blurb: 'For a few seconds every hit, crash and drain on you lands lighter, on shield and hull alike.',
    base: {},
    l1: { duration: 2, cooldown: 40, cut: 0.35 },
    l5: { duration: 3, cooldown: 36, cut: 0.45 },
  },
  mortarstrike: {
    kind: 'ability', damageKind: 'explosive', side: 'hegemony', rank: 2, name: 'Mortar strike',
    blurb: 'Mark a spot (your target, where it is headed, or straight ahead) and the guns behind the lines shell it a moment later: a pattern of heavy bursts that falls over everything there.',
    base: { duration: 0, delay: 1.5, reach: 900, ahead: 500, radius: 70, blast: 45 },
    l1: { shells: 4, damage: 40, cooldown: 24 },
    l5: { shells: 6, damage: 50, cooldown: 16 },
  },
  aegisbubble: {
    kind: 'ability', side: 'compact', rank: 3, name: 'Aegis bubble',
    blurb: 'Your emitters throw a bubble of shield over every wingman near you, and a thinner one over you: for a few seconds it takes the hits before their shields do.',
    base: { radius: 350 },
    l1: { duration: 4, cooldown: 50, capacity: 30, own: 6 },
    l5: { duration: 5, cooldown: 44, capacity: 50, own: 8 },
  },
  needles: {
    kind: 'ability', damageKind: 'energy', side: 'compact', rank: 4, name: 'Call Needles',
    blurb: 'Two Compact interceptors warp in to fly close on your wings for a while. They never chase: they shoot down the enemy missiles and mines that come near you or them, and fire on whatever crosses their noses.',
    base: { screen: 220, gap: 0.5 },
    l1: { duration: 10, cooldown: 85 },
    l5: { duration: 14, cooldown: 75 },
  },
  barrier: {
    kind: 'ability', side: 'compact', rank: 5, name: 'Barrier',
    blurb: 'A wall of shield stands before your nose for a few seconds: every enemy shot and missile that meets it from ahead stops on it. Beams, blasts and rams go through.',
    base: { ahead: 26, width: 34 },
    l1: { duration: 2, cooldown: 55 },
    l5: { duration: 2.5, cooldown: 50 },
  },
  ramprow: {
    kind: 'ability', damageKind: 'kinetic', side: 'hegemony', rank: 3, name: 'Ram prow',
    blurb: 'Your prow locks forward for a few seconds: boost into a ship and you strike it hard and hold it, jammed, a moment. You take nothing from it. Anything big takes the blow but is not held.',
    base: {},
    l1: { duration: 6, cooldown: 24, damage: 80, hold: 1.5 },
    l5: { duration: 8, cooldown: 18, damage: 140, hold: 2.5 },
  },
  talons: {
    kind: 'ability', damageKind: 'kinetic', side: 'hegemony', rank: 4, name: 'Call Talons',
    blurb: 'Two Hegemony strike fighters warp in for a while with one job: whatever you target, they go for, wherever it is, with heavy guns. With nothing targeted, the enemy nearest you.',
    base: { rate: 3 },
    l1: { duration: 18, cooldown: 60, damage: 8 },
    l5: { duration: 26, cooldown: 50, damage: 10 },
  },
  siegelock: {
    kind: 'ability', side: 'hegemony', rank: 5, name: 'Siege lock',
    blurb: 'Stop dead and lock down: your primary fires faster and hits harder, and nothing moves you, until you thrust or boost or its time is up.',
    base: {},
    l1: { duration: 5, cooldown: 34, rateMul: 1.25, damageMul: 1.2 },
    l5: { duration: 6, cooldown: 30, rateMul: 1.4, damageMul: 1.3 },
  },
  // The Bloom's ladder (the creature expansion, §5): taking things and its own body. The first three carry no damage
  // kind: what each brings fires its own (a ridden ship its side's, a woken wreck its host's, a skimmer acid).
  launchrider: {
    kind: 'ability', side: 'bloom', rank: 1, name: 'Rider',
    blurb: 'A rider leaps from your flesh onto the ship you target and takes it: it fights for you for a while, then the rider lets go and it is theirs again. Shoot the rider off and it is freed at once. Not a boss, its parts, a structure or a ship already ridden.',
    base: {},
    l1: { duration: 6, cooldown: 40, reach: 400 },
    l5: { duration: 9, cooldown: 34, reach: 600 },
  },
  wakewreck: {
    kind: 'ability', side: 'bloom', rank: 1, name: 'Raise',
    blurb: 'The nearest fresh wreck rises, overgrown, and fights for you for a while before it falls apart: a fighting ship that died near you in the last moments.',
    base: { recent: 20 },
    l1: { duration: 10, cooldown: 45, reach: 500, hull: 0.5 },
    l5: { duration: 14, cooldown: 38, reach: 700, hull: 0.7 },
  },
  callshoal: {
    kind: 'ability', side: 'bloom', rank: 2, name: 'Shoal',
    blurb: 'A shoal of skimmers bursts from your hull and hunts beside you for a while, spitting acid at the nearest enemy, then scatters.',
    base: {},
    l1: { count: 3, duration: 10, cooldown: 70 },
    l5: { count: 4, duration: 14, cooldown: 60 },
  },
  // The Bloom's last three (PR 4c): its own body. The spit deals acid, the Bloom's fire, as its item kind (since the
  // Bloom's gear made acid one of the kinds your weapons deal, PR 5).
  regrow: {
    kind: 'ability', side: 'bloom', rank: 3, name: 'Regrow',
    blurb: 'Your flesh knits over your wounds at once: a share of your hull grows back, the hull beneath first, then the flesh over it. Not the shield.',
    base: { duration: 0 },
    l1: { heal: 0.17, cooldown: 70 },
    l5: { heal: 0.2, cooldown: 60 },
  },
  acidspit: {
    kind: 'ability', damageKind: 'acid', side: 'bloom', rank: 4, name: 'Acid spit',
    blurb: 'A gout of acid from your nose: every enemy close ahead of you is struck, its shield eaten away, and its hull burns for a few seconds after.',
    base: { duration: 0, burnTime: 3 },
    l1: { reach: 200, damage: 70, burn: 15, cooldown: 24 },
    l5: { reach: 260, damage: 110, burn: 25, cooldown: 20 },
  },
  shed: {
    kind: 'ability', side: 'bloom', rank: 5, name: 'Shed',
    blurb: 'Throw off your skin: every leech and rider on you goes with it, nothing that eats at you over time lands for a few seconds, and the husk you leave draws the enemy near it as a decoy does.',
    base: { pull: 250 },
    l1: { duration: 2.5, cooldown: 60, reach: 600 },
    l5: { duration: 3, cooldown: 55, reach: 800 },
  },
  // The Starwake's own (starfall.js): the one ship that carries it has it from the start, at level 1; its levels are its
  // own row of prices (`prices`, progress.js PRICES).
  starfall: {
    kind: 'ability', ship: 'starwake', name: 'Starfall',
    blurb: 'For a few seconds the shots of your main gun stop and hang about you like stars. Then they all fall at once: on your target first, and what it does not need on the other foes before you. Press again to let go sooner.',
    base: { most: 48 }, prices: 'storyLevel', // most: how many hang; at each level harm: what each shot does, times its own, and wide: degrees off your nose a foe may be for them
    l1: { duration: 3, cooldown: 45, harm: 1, wide: 25 },
    l5: { duration: 5, cooldown: 30, harm: 1.3, wide: 60 }, // (at level 5 over the sides' best: tests/starfall.test.js holds it)
  },
  repairkit: {
    kind: 'consumable', name: 'Repair kit',
    blurb: 'Restores 40% of your maximum hull at once.',
    base: { heal: 0.4 }, // of the maximum hull
  },
  shieldcell: {
    kind: 'consumable', name: 'Shield cell',
    blurb: 'Refills your shield at once, even in an ion storm.',
    base: {},
  },
  overcharge: {
    kind: 'consumable', name: 'Overcharge cell',
    blurb: 'Your primary does double damage for 8 seconds, on top of overdrive.',
    base: { damageMul: 2, duration: 8 },
  },
  beacon: {
    kind: 'consumable', name: 'Wing beacon',
    blurb: 'Calls two wingmen for 40 seconds. They fight on their own: whatever shoots them, then whatever is near.',
    base: { duration: 40 },
  },
  decoy: {
    kind: 'consumable', name: 'Decoy',
    blurb: 'Throws a beacon out behind you. For 6 seconds every dart, strafer, rammer, gunboat and frigate within 800 of it goes for it instead of you, cloaked or not, and enemy missiles within 250 of it turn for it. Nothing can shoot it down.',
    base: { duration: 6, reach: 800, pull: 250 }, // seconds; what it fools within `reach`, the missiles it turns within `pull`
  },
  scanner: {
    kind: 'consumable', name: 'Scanner pulse',
    blurb: 'Marks every enemy for 10 seconds, hidden ones included: it shows where to look, and you still shoot them out.',
    base: { duration: 10 },
  },
};

/** A Bloom pilot's wing beacon is the spore call: the same kit, price and slot, calling creatures (see broodwing.js). */
const SPORE_CALL = Object.freeze({
  ...ITEMS.beacon, name: 'Spore call',
  blurb: 'Bursts behind you and calls two wild creatures for 40 seconds. They fight on their own until then, or until shot down.',
});
/** Item `id` as a pilot flying for `side` has it: its name and blurb. */
export const itemFor = (id, side) => (side === 'bloom' && id === 'beacon' ? SPORE_CALL : ITEMS[id]);

const idsOf = (kind) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === kind);
export const PRIMARY_IDS = idsOf('primary');
export const SECONDARY_IDS = idsOf('secondary');
export const SHIELD_IDS = idsOf('shield');
export const MODULE_IDS = idsOf('module');
export const CONSUMABLE_IDS = idsOf('consumable');
/** The side abilities, in catalogue order: each side's ladder, rung by rung. A ship's own (`ship`) is none of them. */
export const ABILITY_IDS = idsOf('ability').filter((id) => !ITEMS[id].ship);
/** Ship `ship`'s own ability, or null: it comes with the ship, whichever side it flies for. */
export const ownAbility = (ship) => idsOf('ability').find((id) => ITEMS[id].ship === ship) ?? null;
/** Side `side`'s abilities, in catalogue order (its ladder). */
export const abilitiesOf = (side) => ABILITY_IDS.filter((id) => ITEMS[id].side === side);
/** The side gear (see `side` above), in catalogue order: the side's items, not its abilities. */
export const SIDE_GEAR = Object.keys(ITEMS).filter((id) => ITEMS[id].side !== undefined && ITEMS[id].kind !== 'ability');
/** Side `side`'s gear, in catalogue order. */
export const gearOf = (side) => SIDE_GEAR.filter((id) => ITEMS[id].side === side);
/** `ids` without the side gear: what anyone may carry, as the kits draw it. */
export const commonIds = (ids) => ids.filter((id) => ITEMS[id].side === undefined);
/** Every item owned at a level (all but the consumables), in catalogue order. */
export const LEVELLED_IDS = Object.keys(ITEMS).filter((id) => ITEMS[id].kind !== 'consumable');

const COUNTS = new Set(['charges', 'targets', 'perTarget', 'maxLive', 'pierce', 'pellets', 'count', 'shells', 'leaps', 'bounces', 'chain']);

/**
 * An item's numbers at `level` (clamped to 1–5 and rounded down to a whole level); a consumable's are its `base` at
 * any level. Throws on an unknown id.
 */
export function statsFor(id, level) {
  const item = ITEMS[id];
  if (!item) throw new Error(`unknown item: ${id}`);
  const out = { ...item.base };
  for (const [k, a] of Object.entries(item.l1 ?? {})) {
    const v = atLevel(a, item.l5[k], level);
    out[k] = COUNTS.has(k) ? Math.round(v) : v;
  }
  return out;
}

/** A number that is `l1` at level 1 and `l5` at level 5, linearly between; `level` is floored and kept to 1–5. */
export function atLevel(l1, l5, level) {
  const lv = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.floor(Number(level)) || MIN_LEVEL));
  return l1 + (l5 - l1) * ((lv - MIN_LEVEL) / (MAX_LEVEL - MIN_LEVEL));
}
