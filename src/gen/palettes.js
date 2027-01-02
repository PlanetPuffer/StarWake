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

/**
 * The Starwake's paint in each side's colours, and bare: there is one ship, so one paint a side. `body` and `patch` are its
 * plates, `accent` the skin grown over them, `glow` its seams, fibres and engines.
 */
const STARWAKE = {
  compact: { body: 0xe9e6dc, accent: 0x2a66b4, patch: 0x8f98a6, glow: 0xbfe6ff, dark: 0x22262d },
  hegemony: { body: 0x7a818c, accent: 0xc8842e, patch: 0x4c525c, glow: 0xffc46a, dark: 0x1a1d22 },
  bloom: { body: 0x8d7aa6, accent: 0x2f8a56, patch: 0x5c4c74, glow: 0x9dffb0, dark: 0x1e1628 },
  none: { body: 0xdddcd5, accent: 0x43646f, patch: 0x7f8691, glow: 0xffe0a8, dark: 0x2a2d33 },
};
/** What the Starwake wears flown for `side` (null: for none). */
export const starwakePalette = (side) => ({ ...STARWAKE[side ?? 'none'], ...WORN_FINISH });
/** …and the one you fight in the dark (sim/starwakefight.js): the bare ship's, lit so that its shape and its nose read under any sky: how much of its paint it gives off (`fill`), and a warm edge. */
export const starwakeFoePalette = () => ({ ...starwakePalette(null), fill: 0.55, rim: 0xffe2b0 });

/** You, made real by it (sim/starwakeagain.js): your ship, violet from nose to tail, lit of itself. */
export const violetPalette = () => ({ body: 0x9d6bff, accent: 0x5a1fd0, patch: 0x7440e0, glow: 0xb07cff, dark: 0x1d0a3a, mark: 0xd9c2ff, fill: 0.95, rim: 0xc79bff, ...WORN_FINISH });

/** The beacon tender's (shipkit/beacon.js): the core's old cream worn thin over grey, its lamps amber, and the ally's rim. It is nobody's. */
export const tenderPalette = () => ({ body: 0xdcd5c2, accent: 0xb8863a, patch: 0xa2a6ad, glow: 0xffc980, dark: 0x3b4047, rim: ALLY_COLOR, ...WORN_FINISH });

/** The old guard's (shipkit/oldguard.js), the beacon road's and no navy's: old ivory, midnight, brass and amber; `growth`, the living hull's that has hold of him: plum, with its cold light. Yours, once he has come in, wears your side's edge light (`ally`). */
export const oldGuardPalette = (ally = false) => ({ body: 0xe9dfc4, accent: 0xc79a3e, mark: 0xc79a3e, patch: 0x3d5880, glow: 0xffc070, dark: 0x474d55, ...(ally && { rim: ALLY_COLOR }), growth: { flesh: 0x8a5f94, vein: 0x9fe86a, skin: 0xb6a8bd, fibre: 0x9fe86a }, ...WORN_FINISH });

/** The living hull's (shipkit/livinghull.js): the Starwake's own pale plates, older, over bone grey, amber in the seams. It is nobody's. */
export const hullPalette = () => ({ body: 0xe6dfcd, accent: 0x5d8f95, patch: 0xa9aaa8, glow: 0xffc27a, dark: 0x24272c, ...WORN_FINISH });
/** Its repair drones' (shipkit/repairdrone.js): clean white and one service orange, at the hull and at every wreck. They are nobody's. */
export const dronePalette = () => ({ body: 0xf1eee6, accent: 0xe27a22, patch: 0x9fa6ad, glow: 0xffd9a0, dark: 0x24272c, ...WORN_FINISH });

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
};

/** A raider's finish: clean paint, its engines burning bright. A side's raiders wear it too (see sidepaints.js). */
export const RAIDER_FINISH = Object.freeze({ finish: 'clean', glare: 0.55 });
const FINISH = {
  raider: RAIDER_FINISH,
  creature: { finish: 'flesh', glare: 0.4 },
};
/** The finishes a rimmed hull can wear (the worn paint of your station, and every enemy faction's): the view keeps a rimmed hull of each ready. */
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
  dart: 'red', strafer: 'red', grazer: 'red', fork: 'red', anvil: 'red', gunboat: 'red', warden: 'red', dropship: 'red', rammer: 'amber', mimic: 'amber', sniper: 'violet',
  frigate: 'orange', minelayer: 'orange', shielder: 'green', carrier: 'gold', dreadnought: 'gold', arsenal: 'gold', devilfish: 'gold', greatgate: 'gold', stormfort: 'gold', organ: 'gold', barge: 'gold', droneswarm: 'gold', commanddrone: 'gold', marker: 'orange', ghost: 'gold', falseghost: 'gold', maelstrom: 'gold', ovarch: 'gold', ironmaw: 'gold', prism: 'gold',
  leech: 'lime', rider: 'lime', jelly: 'pink', spore: 'pink', relay: 'green', tender: 'orange', needlefin: 'amber', veilwing: 'amber', barbshell: 'red',
  pulsedrone: 'pink', // a pulse drone pulses a shockwave, as a jelly does
  scavenger: 'red', // a scavenger's spit is bolts
  skimmer: 'red', // a skimmer spits bolts of acid
  gunner: 'red', // a gunner's three guns fire bolts
  shutter: 'green', // a shutter lies before the others and takes your fire
  striker: 'violet', // a striker shows the line it will fire along
  buzzsaw: 'amber', // a buzzsaw hurts on contact, as a rammer does
  aegis: 'green', // an Aegis wards the ships about it, as a shield drone does: kill it first
  reaver: 'red', // a Reaver's stolen turret fires bolts
  courier: 'orange', // a courier drops mines, as a minelayer does
  destroyercompact: 'red',
  destroyerhegemony: 'red', // its small guns fire bolts
  tether: 'amber', // a Tether grabs you, as a buzzsaw does: break its arms or boost away
};

/** What the holder of a surface paints its defences (shipkit/ground.js): the Hegemony's dark steel and orange, the Compact's
 * blue-grey and azure, the rogues' near black and hazard yellow; each on poured concrete, its warnings orange. And `base`:
 * your own base's, whoever you fly for, warm white and a deep pink cooler and lighter than an enemy's red. */
export const DEFENCE_PAINTS = Object.freeze(Object.fromEntries(Object.entries({
  hegemony: { body: 0x666e79, patch: 0x8a8f95, dark: 0x363c46, metal: 0x808791, accent: 0xba6426, fire: 0xff5c12, glow: 0xffb45c },
  compact: { body: 0x8496ad, patch: 0xc3c9cc, dark: 0x3c4858, metal: 0x8f99a6, accent: 0x2f6db5, concrete: 0x99988f, fire: 0xff7a24, glow: 0x8fd4ff },
  rogue: { body: 0x5a5c63, patch: 0xa8a496, dark: 0x303238, metal: 0x7d8088, accent: 0xd8b032, fire: 0xff5c12, glow: 0xffd23a },
  base: { body: 0xe6d9c4, patch: 0xcdbda6, dark: 0x4a443f, metal: 0x9b9186, accent: 0xb8527a, concrete: 0xbfae98, fire: 0xffb060, glow: 0xffe0b0 },
}).map(([side, paint]) => [side, Object.freeze({ concrete: 0x8a857b, ...paint, rim: 0x2c3442, finish: 'clean', glare: 0.55 })])));
/** What your base's own ships wear, whoever you fly for. */
export const BASE_SHIP_PAINT = Object.freeze({ body: 0xefe6da, ...Object.fromEntries(['accent', 'patch', 'dark', 'glow'].map((k) => [k, DEFENCE_PAINTS.base[k]])), finish: 'worn' });
/**
 * What each navy paints the vehicles it lands to attack a base (shipkit/vehicles.js): the Hegemony's a grey light enough for
 * their shapes to show on grass, with orange heat; the Compact's pale, with blue lights. `charge` runs in their coils, and they
 * `give` off this share of their paint as light, to be read from the air on their shaded side.
 */
export const VEHICLE_PAINTS = Object.freeze({
  hegemony: Object.freeze({ body: 0x9b9da0, accent: 0xea7426, patch: 0x72777f, dark: 0x40454f, glow: 0xff7a1c, charge: 0xffa030, give: 0.42, rim: null, finish: 'clean', glare: 0.55 }),
  compact: Object.freeze({ body: 0xd3d9de, accent: 0x2468c4, patch: 0x93a3b5, dark: 0x343d4a, glow: 0x49b4ff, charge: 0x2f9dff, give: 0.2, rim: null, finish: 'clean', glare: 0.55 }),
});
/**
 * Whose a vehicle is, and which kind (the ground war's design, section 7e): `BANDS` its side's colour, lit `lit` times over, on two bands across its hull
 * (gen/shipkit/vehicles.js `bands`), and the share of all its paint it gives off as light (`give`: the Hegemony's hulls are dark by night); `HULLS` the hull's own body, second plates and frame, calm, the Hegemony's the darker; `WEAPONS` what stands on it, by
 * kind and the same in both navies: its body (null: its side's colour, on the one with hardly any hull to show it), second plates and tips, the
 * light in it (`vein`, else its side's) and how much of the tips' paint is given off as light (`shine`). A tank's is all its navy's. None is near blue or orange.
 */
const BANDS = Object.freeze({ compact: Object.freeze({ color: 0x1f6fe0, lit: 1.5, give: VEHICLE_PAINTS.compact.give }), hegemony: Object.freeze({ color: 0xff6a10, lit: 2.5, give: 0.46, narrow: Object.freeze({ lit: 1.6, give: 0.74 }) }) });
const HULLS = Object.freeze({
  compact: { all: [0xd3d9de, 0x8d9bab, 0x343d4a], flaktank: [0x9dabb9, 0x66747f, 0x2a323c], siegegun: [0xb9c0c8, 0x7f8b98, 0x2f3742], heavy: [0xc6cdd4, 0x39434f, 0x262e38] },
  hegemony: { all: [0x85888d, 0x5f646c, 0x33373f], flaktank: [0x6b6e74, 0x4c5057, 0x26282d], siegegun: [0x777a80, 0x55595f, 0x2b2e34], heavy: [0x7b7e84, 0x2e3137, 0x202227] },
});
const WEAPONS = Object.freeze({
  tank: null,
  flaktank: { body: null, patch: 0x3c424c, accent: 0xdfe09a },
  rack: { body: 0x39404a, patch: 0x4a525d, accent: 0xf2f1ea },
  siegegun: { body: 0x22252b, patch: 0x30343b, accent: 0xd9dcdf },
  shield: { body: 0x39424e, patch: 0x2b323c, accent: 0xe8f4ff },
  greatrockets: { body: 0xdad8d0, patch: 0x30353d, accent: 0xb01c34 },
  arcgun: { body: 0x3a3a4e, patch: 0x262635, accent: 0x7650f0, vein: 0xa06aff, shine: 0.85 },
});
const HEAVY = new Set(['shield', 'greatrockets', 'arcgun']);
/** What `side`'s vehicle of `kind`, its bands `narrow` or broad, is painted over its navy's own (VEHICLE_PAINTS): `{ hull, weapon, band }`; null for one that is all its navy's (a stalker, a command crawler, a bunker). */
export function vehiclePaint(side, kind, narrow = false) {
  if (!Object.hasOwn(WEAPONS, kind)) return null;
  const of = HULLS[side], [body, patch, dark] = of[kind] ?? (HEAVY.has(kind) ? of.heavy : of.all), { color } = BANDS[side], weapon = WEAPONS[kind];
  const band = narrow ? { ...BANDS[side], ...BANDS[side].narrow } : BANDS[side];
  return { hull: { body, patch, dark, accent: dark }, weapon: weapon ? { ...weapon, body: weapon.body ?? color } : { body, patch, accent: color }, band };
}
/** The paint of one of `side`'s in a battle on the ground: its navy's, as at a base. What its kind wears over that is its look's (render/groundlook.js). */
export const fieldPaint = (side) => ({ ...VEHICLE_PAINTS[side] });
/**
 * How much light a convoy's paints give off where that is more than a defence's (render/groundlook.js GROUND_FLOOR): its
 * loads stay pale from their shaded side, on dark ground and light; over a city's streets, which are as grey and as bright
 * as its steel, its hull too. For tests/tools/groundlit.mjs, which measures how each stands out.
 */
const CONVOY_LIGHT = Object.freeze({ open: Object.freeze({ patch: 0.28 }), city: Object.freeze({ patch: 0.44, body: 0.15 }) });
/** What `side` paints its convoy (gen/convoys.js) on `biome`'s ground, the whole column and its gun: as its defences are, on no concrete. */
export function convoyPaint(side, biome) {
  const { concrete, ...paint } = DEFENCE_PAINTS[side];
  return { ...paint, light: CONVOY_LIGHT[biome] ?? CONVOY_LIGHT.open };
}
/**
 * A migrating brood's (its crawlers are drawn in the Bloom's paint, shipkit/bloomground.js): living, so they bleed and come
 * apart as flesh, and marked on the radar in the light of the `side` that holds the ground, as a site's creatures are.
 */
export const broodPaint = (side) => ({ glow: DEFENCE_PAINTS[side].glow, finish: 'flesh' });

/** The Bloom's own on the ground (shipkit/bloomground.js): bone in two tones over plum, magenta sinew, brood light orange and acid green. */
export const BLOOM_PAINT = Object.freeze({ body: 0xada28a, patch: 0xc4bba4, metal: 0x8c7f66, accent: 0x4e3048, dark: 0x241829, flesh: 0x7a3158, vein: 0xff7428, fire: 0x86e010, lamp: 0x86e010, rim: 0x3a2f45 });

/** The light colour `role` wears (one of TYPE_COLORS), or null for a role with none. */
export const typeColor = (role) => (Object.hasOwn(TYPE_GROUP, role) ? TYPE_COLORS[TYPE_GROUP[role]] : null);

const FLYER_PAINT = Object.freeze({ ...BLOOM_PAINT, vein: BLOOM_PAINT.fire, engine: BLOOM_PAINT.fire }); // the Bloom's middle-sized flyers': all their light is acid
/** A role whose paint is its own, whatever its look draws: the Ironmaw's gunmetal and rust. */
const ROLE_PAINTS = Object.freeze({
  striker: FLYER_PAINT, gunner: FLYER_PAINT, shutter: FLYER_PAINT,
  ironmaw: Object.freeze({ body: 0x748cad, patch: 0x637999, accent: 0x73251a, dark: 0x43536d, metal: 0x879cba, soot: 0x11151c, rim: 0x39475a }),
  // What flies off the ovarch as it is hurt (its hull is drawn in gen/warships/ovarch.js): plum flesh and wine.
  ovarch: Object.freeze({ body: 0x70405c, accent: 0x8a4a52, dark: 0x22141c }),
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
  return type ? { ...palette, glow: type.hex, rim: ROLE_PAINTS[role]?.rim ?? type.hex } : palette;
}

/** What each navy paints its dropships (shipkit/dropships.js): greys, and the Compact's ivory, light enough for their shapes to show over grass and against a dark sky. */
export const DROPSHIP_PAINTS = Object.freeze({
  hegemony: Object.freeze({ body: 0xadafb2, accent: 0xea7426, patch: 0x868b94, dark: 0x535963, glow: 0xffa030, engine: 0xffa030, rim: null }),
  compact: Object.freeze({ body: 0xe9e5da, accent: 0x1f5fb8, patch: 0xa6abb2, dark: 0x565e6b, glow: 0x3a9cf0, engine: 0x3a9cf0, rim: null }),
});
