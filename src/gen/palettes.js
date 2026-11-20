// Faction colour sets for generated ships: body, accent trim, glow (engine nozzles and sensor eyes), a dark
// material for barrels, intakes and nozzles, the surface `finish` (worn paint for yours, clean for theirs, flesh
// for the creatures), `glare` (how bright the engine sprite burns) and, on worn ships, a `patch` paint for repair
// panels.

const PALETTES = {
  player: [
    { body: 0xb9b2a3, accent: 0xa8562b, patch: 0x7f8a86, glow: 0x9fd8ff, dark: 0x2a2b2e },  // warm grey, rust
    { body: 0x8e959b, accent: 0x3f6f9a, patch: 0xa89c80, glow: 0x8fe8ff, dark: 0x25282c },  // gunmetal, faded blue
    { body: 0x8a8c6e, accent: 0xc9b27a, patch: 0x6e7880, glow: 0x9ffff0, dark: 0x26271f },  // olive, sand
  ],
  raider: [
    { body: 0x2c3138, accent: 0x9aa3ad, glow: 0xff3247, dark: 0x15181c },
    { body: 0x34302c, accent: 0xd08a3a, glow: 0xff6a00, dark: 0x171412 },
    { body: 0x2a2f3c, accent: 0xc85a48, glow: 0xff2d6f, dark: 0x101218 },
    { body: 0x302a33, accent: 0xb894c8, glow: 0xff4fd8, dark: 0x140f16 },
    { body: 0x283236, accent: 0x8fc05a, glow: 0xffb000, dark: 0x0e1214 },
  ],
  creature: [
    { body: 0x3b2350, accent: 0x6e4a8c, glow: 0x5ff2ff, dark: 0x1a0f24 },  // violet, cyan lights
    { body: 0x1d3d33, accent: 0x3f7a5c, glow: 0xa6ff5a, dark: 0x0c1a15 },  // deep green, lime
    { body: 0x47222a, accent: 0x8a4250, glow: 0xffb54a, dark: 0x1e0d10 },  // blood red, amber
    { body: 0x23324a, accent: 0x4a6a9a, glow: 0xff6ad5, dark: 0x0d1420 },  // night blue, pink
  ],
};

const FINISH = {
  player: { finish: 'worn', glare: 0.3 },
  raider: { finish: 'clean', glare: 0.55 },
  creature: { finish: 'flesh', glare: 0.4 },
};

export function pickPalette(rng, faction) {
  return { ...rng.pick(PALETTES[faction]), ...FINISH[faction] };
}
