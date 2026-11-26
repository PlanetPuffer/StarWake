// Faction colour sets for generated ships: body, accent trim, glow (engine nozzles and sensor eyes), a dark
// material for barrels, intakes and nozzles, the surface `finish` (worn paint for yours, clean for theirs, flesh
// for the creatures), `glare` (how bright the engine sprite burns) and, on worn ships, a `patch` paint for repair
// panels. An enemy's lights and the rim round its hull wear its type's colour (TYPE_COLORS), so the colour says
// what it does. A wingman (see sim/wing.js) is painted worn like you, its lights and rim the ally colour.

/** The ally colour: a deep azure, of your side's blues and clear of every type colour. */
export const ALLY_COLOR = 0x3d8bff;

const PLAYER_PALETTES = [
  { body: 0xb9b2a3, accent: 0xa8562b, patch: 0x7f8a86, glow: 0x9fd8ff, dark: 0x2a2b2e },  // warm grey, rust
  { body: 0x8e959b, accent: 0x3f6f9a, patch: 0xa89c80, glow: 0x8fe8ff, dark: 0x25282c },  // gunmetal, faded blue
  { body: 0x8a8c6e, accent: 0xc9b27a, patch: 0x6e7880, glow: 0x9ffff0, dark: 0x26271f },  // olive, sand
];

const PALETTES = {
  player: PLAYER_PALETTES,
  ally: PLAYER_PALETTES.map((p) => ({ ...p, glow: ALLY_COLOR, rim: ALLY_COLOR })), // your paints, the ally colour's lights and rim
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

const PLAYER_FINISH = { finish: 'worn', glare: 0.3 };
const FINISH = {
  player: PLAYER_FINISH,
  ally: PLAYER_FINISH,
  raider: { finish: 'clean', glare: 0.55 },
  creature: { finish: 'flesh', glare: 0.4 },
  crystal: { finish: 'clean', glare: 0.55 },
};
/** The finishes a rimmed hull can wear (every faction but yours): the view keeps a rimmed hull of each ready. */
export const RIMMED_FINISHES = Object.freeze([...new Set(Object.entries(FINISH).filter(([f]) => f !== 'player').map(([, v]) => v.finish))]);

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
  dart: 'red', strafer: 'red', gunboat: 'red', rammer: 'amber', mimic: 'amber', sniper: 'violet',
  frigate: 'orange', minelayer: 'orange', shielder: 'green', carrier: 'gold', dreadnought: 'gold', leviathan: 'gold', ringfort: 'gold', maelstrom: 'gold', ovarch: 'gold', ironmaw: 'gold', prism: 'gold',
  leech: 'lime', jelly: 'pink', spore: 'pink', relay: 'green', tender: 'orange', needlefin: 'amber', veilwing: 'amber', barbshell: 'red',
  pulsedrone: 'pink', // a pulse drone pulses a shockwave, as a jelly does
  scavenger: 'red', // a scavenger's spit is bolts
  buzzsaw: 'amber', // a buzzsaw hurts on contact, as a rammer does
};

/** The roles of a faction of their own (a crystal's); every other role is a creature's or a raider's, as `creature` says. */
const FACTIONS = Object.freeze({ prism: 'crystal', shard: 'crystal' });

/** The faction whose palettes `role` wears: its own, else a creature's (`creature` true) or a raider's. */
export const factionOf = (role, creature) => FACTIONS[role] ?? (creature ? 'creature' : 'raider');

/** The light colour `role` wears (one of TYPE_COLORS), or null for a role with none. */
export const typeColor = (role) => (Object.hasOwn(TYPE_GROUP, role) ? TYPE_COLORS[TYPE_GROUP[role]] : null);

/** A role whose paint is its own, whatever its look draws: the Ironmaw's gunmetal and rust. */
const ROLE_PAINTS = Object.freeze({ ironmaw: Object.freeze({ body: 0x3c4046, accent: 0x8a4526, dark: 0x16171a }) });

/**
 * A palette of `faction`'s, picked by `rng` (a role with a paint of its own wears that, the draw made all the same). With a `role` that has a type colour, its glow is that colour and it
 * carries a `rim` of it; the paint is the one the rng picked either way.
 */
export function pickPalette(rng, faction, role) {
  const palette = { ...rng.pick(PALETTES[faction]), ...ROLE_PAINTS[role], ...FINISH[faction] };
  const type = typeColor(role);
  return type ? { ...palette, glow: type.hex, rim: type.hex } : palette;
}
