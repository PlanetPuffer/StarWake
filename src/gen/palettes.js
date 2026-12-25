// Faction colour sets for generated ships: body, accent trim, glow (engine nozzles and sensor eyes), a dark
// material for barrels, intakes and nozzles, the surface `finish` (worn paint for yours, clean for theirs, flesh
// for the creatures), `glare` (how bright the engine sprite burns) and, on worn ships, a `patch` paint for repair
// panels. An enemy's lights and the rim round its hull wear its type's colour (TYPE_COLORS), so the colour says
// what it does. Your ship wears the worn paint of the side you fly for (see sim/sides.js), and a wingman (see
// sim/wing.js) the same, its lights and rim the ally colour (see wornPalette).

/** The ally colour: a deep azure, of your side's blues and clear of every type colour. */
export const ALLY_COLOR = 0x3d8bff;

/** The Hegemony's Nightjar: cold graphite, its panels a burnt orange. */
const ORANGE_NIGHT = { body: 0x3a4657, patch: 0xc4742c };

/**
 * The worn paints, by the side you fly for: the Compact's ivory with azure stripes, the Hegemony's cold
 * graphite with orange and amber engines, the Bloom's violet and sea-green hulls with living green engines (its flesh
 * grown over them: see gen/fusion.js), and (`none`) the independents' paint a ship wears before you choose a side.
 * Every glow is clear of the type colours and the ally colour; the Hegemony's amber sits between the amber and the
 * pale gold type colours, clear of both. The Hegemony's grey leans blue, since the warm stars turn an even one brown, and
 * its oranges lean yellow, since they turn a pure one red. `night` is a paint's own version for the Nightjar, a ship
 * painted mostly in the dark; a paint without one is darkened for it (see render/kitship.js paintsOf).
 */
const WORN = {
  compact: [
    { body: 0xdcd6c6, accent: 0x2f7fd0, patch: 0x9a9f9c, glow: 0x9fd8ff, dark: 0x2a2c30 },  // ivory, azure
    { body: 0xcfcbbd, accent: 0x3a6fb8, patch: 0xa49a84, glow: 0x8fe8ff, dark: 0x26292d },  // bone, deep azure
    { body: 0xe4e0d2, accent: 0x2a9ac8, patch: 0x8a9096, glow: 0x9ffff0, dark: 0x2b2d2a },  // pale ivory, cerulean
  ],
  hegemony: [
    { body: 0x3a424e, accent: 0xea882c, patch: 0x56606d, glow: 0xffc860, dark: 0x171a1f, night: ORANGE_NIGHT },  // graphite, orange
    { body: 0x313944, accent: 0xf08c34, patch: 0x5d6774, glow: 0xffc860, dark: 0x14171c, night: ORANGE_NIGHT },  // dark graphite, light orange
    { body: 0x454e5a, accent: 0xe08028, patch: 0x505a67, glow: 0xffc860, dark: 0x1a1d23, night: ORANGE_NIGHT },  // steel, deep orange
  ],
  bloom: [
    { body: 0x4a3a5c, accent: 0x4f8a5a, patch: 0x6a5470, glow: 0x58d800, dark: 0x1c1424 },  // dusky violet, moss
    { body: 0x3a5048, accent: 0x7a4a8c, patch: 0x5c6a58, glow: 0x30e800, dark: 0x111a16 },  // deep sea green, violet
    { body: 0x56405e, accent: 0x3f7a64, patch: 0x6e5c66, glow: 0x60d000, dark: 0x1e1420 },  // mauve, teal green
  ],
  none: [
    { body: 0xb9b2a3, accent: 0xa8562b, patch: 0x7f8a86, glow: 0x9fd8ff, dark: 0x2a2b2e },  // warm grey, rust
    { body: 0x8e959b, accent: 0x3f6f9a, patch: 0xa89c80, glow: 0x8fe8ff, dark: 0x25282c },  // gunmetal, faded blue
    { body: 0x8a8c6e, accent: 0xc9b27a, patch: 0x6e7880, glow: 0x9ffff0, dark: 0x26271f },  // olive, sand
  ],
};
const WORN_FINISH = { finish: 'worn', glare: 0.3 };

/**
 * Each side's dress paint (the rank perks design, Colonel's): its worn paint's colours polished, worn over the same
 * draw, with a `mark` colour for your personal marking (see playerlook.js): the Compact's bright ivory and deep azure
 * marked in gold, the Hegemony's black graphite and bright orange marked in crimson, the Bloom's deep violet and
 * moss marked in living green. The engines keep the side's glow.
 */
const DRESS = {
  compact: { body: 0xeeeae0, accent: 0x1f5fb0, mark: 0xd8b450, dark: 0x24272c },
  hegemony: { body: 0x2a3038, accent: 0xf09030, mark: 0xa8282e, dark: 0x121418 },
  bloom: { body: 0x3c2c4e, accent: 0x5aa06a, mark: 0x7fd04a, dark: 0x140e1c },
};
const DRESS_FINISH = { finish: 'clean', glare: 0.3 };

/** Side `side`'s marking paint (its dress's): a Colonel's own marking, and each squadron mate's. Null for none. */
export const markPaint = (side) => DRESS[side]?.mark ?? null;

/** The paint of the bars on your ship, one a nemesis finished (playerlook.js tally): a dull terracotta that reads on every side's paint and is none of theirs. */
export const BAR_PAINT = 0xb06a48;

/** Side `side`'s worn paints (null: the independents'), copies, for showing them (the side-choice screen). */
export const wornPaints = (side) => WORN[side ?? 'none'].map((p) => ({ ...p }));

/**
 * A worn paint of side `side`'s (null: none chosen yet), picked by `rng`: yours, or with `ally` a wingman's (or a
 * freighter's), the same paint for the same draw with the ally colour's lights and rim. With `dress` (yours, a
 * side's Colonel and above) it is the side's dress paint instead, drawn the same way.
 */
export function wornPalette(rng, side, ally = false, dress = false) {
  const worn = rng.pick(WORN[side ?? 'none']);
  const palette = dress ? { ...worn, ...DRESS[side], ...DRESS_FINISH } : { ...worn, ...WORN_FINISH };
  return ally ? { ...palette, glow: ALLY_COLOR, rim: ALLY_COLOR } : palette;
}

const PALETTES = {
  // A raider's or creature's own lights show only where its role has no type colour (a ground target): each is clear
  // of every type colour, the ally colour and your own lights, so a flak gun never reads as a dart.
  raider: [
    { body: 0x2c3138, accent: 0x9aa3ad, glow: 0xffffff, dark: 0x15181c },  // white
    { body: 0x34302c, accent: 0xd08a3a, glow: 0xff9080, dark: 0x171412 },  // salmon
    { body: 0x2a2f3c, accent: 0xc85a48, glow: 0xffc8e8, dark: 0x101218 },  // pale rose
    { body: 0x302a33, accent: 0xb894c8, glow: 0x6a5cff, dark: 0x140f16 },  // indigo
    { body: 0x283236, accent: 0x8fc05a, glow: 0x00e0ff, dark: 0x0e1214 },  // deep cyan
  ],
  creature: [
    { body: 0x3b2350, accent: 0x6e4a8c, glow: 0x40ffd8, dark: 0x1a0f24 },  // violet, aqua lights
    { body: 0x1d3d33, accent: 0x3f7a5c, glow: 0x30ffb0, dark: 0x0c1a15 },  // deep green, sea green
    { body: 0x47222a, accent: 0x8a4250, glow: 0x00c8a0, dark: 0x1e0d10 },  // blood red, teal
    { body: 0x23324a, accent: 0x4a6a9a, glow: 0x20d0d0, dark: 0x0d1420 },  // night blue, deep cyan
  ],
  // A crystal's facets: purple (its body) and blue (its dark), its mirrors pale (its accent). Only bosses wear it, so
  // its glow and rim are always its type's gold (see pickPalette): it carries none of its own.
  crystal: [
    { body: 0x5b3a9e, accent: 0xd6e4ff, dark: 0x2b4fa8 },  // amethyst, sapphire
    { body: 0x47328f, accent: 0xcfdcff, dark: 0x3364c4 },  // indigo, cobalt
  ],
};

/** A raider's finish: clean paint, its engines burning bright. A side's raiders wear it too (see sidepaints.js). */
export const RAIDER_FINISH = Object.freeze({ finish: 'clean', glare: 0.55 });
/**
 * A convoy's paints (gen/convoys.js; the owner, 2026-12-21: weathered, military, "it can't be too colorful"): muted
 * mid-tones that read as coloured vehicles on sand, snow, rock, lava and a city's streets, each with a worn off-white
 * or sand trim. The holder side's own where it has one (the Compact's slate blue, the Hegemony's brick), else one of
 * the rest; the clay sinks into rock and sand, so it is never picked there.
 */
const CLAY = { body: 0x8d5e3f, accent: 0xd2c6a8, dark: 0x483528 }; // clay, sand
export const CONVOY_PAINTS = {
  compact: [{ body: 0x476190, accent: 0xd6d0c0, dark: 0x283448 }],  // slate blue, worn off-white
  hegemony: [{ body: 0x994850, accent: 0xccb48a, dark: 0x482d30 }], // brick, sand
  other: [
    CLAY,
    { body: 0x677740, accent: 0xcdbf98, dark: 0x3e4828 }, // olive, sand
    { body: 0x407277, accent: 0xd4ceba, dark: 0x284548 }, // dull teal, off-white
    { body: 0x874f73, accent: 0xd5c7bb, dark: 0x48283c }, // dusty mauve, off-white
  ],
};
const NO_CLAY = new Set(['rocky', 'desert']);
const CONVOY_LIGHTS = 0xfff0d8; // its lamps and screens: warm white, clear of every type colour
const CONVOY_LAMPS = 0.5;       // …burning at this share of a raider's glow, so their bloom does not wash the paint out
const CONVOY_RIM = 0x6a5a48;    // a thin warm rim round a vehicle
/** A convoy's paint for holder `side` on `biome`'s ground, picked by `rng` (one for the whole column, its gun too). */
export function convoyPaint(rng, side, biome) {
  const paints = CONVOY_PAINTS[side] ?? CONVOY_PAINTS.other.filter((p) => p !== CLAY || !NO_CLAY.has(biome));
  return { ...rng.pick(paints), glow: CONVOY_LIGHTS, lamps: CONVOY_LAMPS, rim: CONVOY_RIM, ...RAIDER_FINISH };
}

/**
 * A migrating brood's own palettes: brighter flesh than a creature's (muted violet, green and wine), pale legs and a
 * pale rim, each sac's lights its creature's.
 */
export const BROOD_PAINTS = [
  { body: 0x553c78, accent: 0xb6a6cc, glow: 0x40ffd8, dark: 0x372848 }, // violet
  { body: 0x3c6a52, accent: 0xa9c9b8, glow: 0x30ffb0, dark: 0x284838 }, // green
  { body: 0x743b43, accent: 0xcdaaae, glow: 0x00c8a0, dark: 0x48282d }, // wine
];
const BROOD_RIM = 0xc8e8da;
/** One sac's palette of a brood's, picked by `rng`. */
export const broodPaint = (rng) => ({ ...rng.pick(BROOD_PAINTS), rim: BROOD_RIM, ...FINISH.creature });
const FINISH = {
  raider: RAIDER_FINISH,
  creature: { finish: 'flesh', glare: 0.4 },
  crystal: { finish: 'clean', glare: 0.55 },
};
/** The finishes a rimmed hull can wear (the worn paint of your station and freighters, and every enemy faction's): the view keeps a rimmed hull of each ready. */
export const RIMMED_FINISHES = Object.freeze([...new Set([WORN_FINISH.finish, ...Object.values(FINISH).map((v) => v.finish)])]);

/** The enemy types' light colours, grouped by what the type does: its name and that, for the Encounters tab. */
export const TYPE_COLORS = Object.freeze({
  red: { hex: 0xff3a3a, name: 'Red', meaning: 'shoots bolts at you' },
  amber: { hex: 0xffb020, name: 'Amber', meaning: 'hurts on contact' },
  violet: { hex: 0xb070ff, name: 'Violet', meaning: 'aims a beam' },
  orange: { hex: 0xff6a10, name: 'Orange', meaning: 'missiles and mines: flares answer them' },
  green: { hex: 0x50ff70, name: 'Green', meaning: 'shelters the others: kill it first' },
  gold: { hex: 0xffe6a0, name: 'Pale gold', meaning: 'a boss' },
  lime: { hex: 0xc0ff40, name: 'Lime', meaning: 'latches on' },
  pink: { hex: 0xff60c0, name: 'Pink', meaning: 'pulses and spores' },
});

// Each coloured type's group. A boss's parts wear the boss's palette; ground targets keep their own markers.
const TYPE_GROUP = {
  dart: 'red', strafer: 'red', gunboat: 'red', dropship: 'red', rammer: 'amber', mimic: 'amber', sniper: 'violet',
  frigate: 'orange', minelayer: 'orange', shielder: 'green', carrier: 'gold', dreadnought: 'gold', arsenal: 'gold', leviathan: 'gold', ringfort: 'gold', stormfort: 'gold', maelstrom: 'gold', ovarch: 'gold', ironmaw: 'gold', prism: 'gold',
  leech: 'lime', rider: 'lime', jelly: 'pink', spore: 'pink', relay: 'green', tender: 'orange', needlefin: 'amber', veilwing: 'amber', barbshell: 'red',
  pulsedrone: 'pink', // a pulse drone pulses a shockwave, as a jelly does
  scavenger: 'red', // a scavenger's spit is bolts
  skimmer: 'red', // a skimmer spits bolts of acid
  buzzsaw: 'amber', // a buzzsaw hurts on contact, as a rammer does
  aegis: 'green', // an Aegis wards the ships about it, as a shield drone does: kill it first
  reaver: 'red', // a Reaver's stolen turret fires bolts
  courier: 'orange', // a courier drops mines, as a minelayer does
  tether: 'amber', // a Tether grabs you, as a buzzsaw does: break its arms or boost away
};

/** The roles of a faction of their own (a crystal's); every other role is a creature's or a raider's, as `creature` says. */
const FACTIONS = Object.freeze({ prism: 'crystal', shard: 'crystal' });

/** What the holder of a surface paints its defences (shipkit/ground.js): the Hegemony's dark steel and orange, the Compact's
 * blue-grey and azure, the rogues' near black and hazard yellow; each on poured concrete, its warnings orange. */
export const DEFENCE_PAINTS = Object.freeze(Object.fromEntries(Object.entries({
  hegemony: { body: 0x666e79, patch: 0x8a8f95, dark: 0x363c46, metal: 0x808791, accent: 0xba6426, fire: 0xff5c12, glow: 0xffb45c },
  compact: { body: 0x8496ad, patch: 0xc3c9cc, dark: 0x3c4858, metal: 0x8f99a6, accent: 0x2f6db5, concrete: 0x99988f, fire: 0xff7a24, glow: 0x8fd4ff },
  rogue: { body: 0x5a5c63, patch: 0xa8a496, dark: 0x303238, metal: 0x7d8088, accent: 0xd8b032, fire: 0xff5c12, glow: 0xffd23a },
}).map(([side, paint]) => [side, Object.freeze({ concrete: 0x8a857b, ...paint, rim: 0x2c3442, finish: 'clean', glare: 0.55 })])));

/** The Bloom's own on the ground (shipkit/bloomground.js): bone in two tones over plum, magenta sinew, brood light orange and acid green. */
export const BLOOM_PAINT = Object.freeze({ body: 0xada28a, patch: 0xc4bba4, metal: 0x8c7f66, accent: 0x4e3048, dark: 0x241829, flesh: 0x7a3158, vein: 0xff7428, fire: 0x86e010, lamp: 0x86e010, rim: 0x3a2f45 });

/** The faction whose palettes `role` wears: its own, else a creature's (`creature` true) or a raider's. */
export const factionOf = (role, creature) => FACTIONS[role] ?? (creature ? 'creature' : 'raider');

/** The light colour `role` wears (one of TYPE_COLORS), or null for a role with none. */
export const typeColor = (role) => (Object.hasOwn(TYPE_GROUP, role) ? TYPE_COLORS[TYPE_GROUP[role]] : null);

/** A role whose paint is its own, whatever its look draws: the Ringfort's grey and silver, the Ironmaw's gunmetal and rust. */
const ROLE_PAINTS = Object.freeze({
  ringfort: Object.freeze({ body: 0x2c3138, accent: 0x9aa3ad, dark: 0x15181c }),
  ironmaw: Object.freeze({ body: 0x3c4046, accent: 0x8a4526, dark: 0x16171a }),
  // The ovarch's, lighter than a creature's so its body reads against dark space: plum flesh, wine limbs, horn
  // carapace, and a rose skin on its sac.
  ovarch: Object.freeze({ body: 0x70405c, accent: 0x8a4a52, horn: 0x756050, dark: 0x22141c, membrane: 0xa4586a }),
});

/**
 * A palette of `faction`'s, picked by `rng` (a role with a paint of its own wears that, the draw made all the same). With a `role` that has a type colour, its glow is that colour and it
 * carries a `rim` of it; the paint is the one the rng picked either way.
 */
export const pickPalette = (rng, faction, role) => worn(rng.pick(PALETTES[faction]), faction, role);

/** Every palette `pickPalette` can give a `role` of `faction`'s. */
export const palettesOf = (faction, role) => PALETTES[faction].map((palette) => worn(palette, faction, role));

function worn(paint, faction, role) {
  const palette = { ...paint, ...ROLE_PAINTS[role], ...FINISH[faction] };
  const type = typeColor(role);
  return type ? { ...palette, glow: type.hex, rim: type.hex } : palette;
}
