// Faction colour sets for generated ships: body, accent trim, glow (engines,
// cores, canopies) and a dark material for intakes and nozzles.

const PALETTES = {
  player: [
    { body: 0xdfe5ec, accent: 0x2fb2ff, glow: 0x7fe6ff, dark: 0x1a2130 },
    { body: 0xc9d2dc, accent: 0x38d0c0, glow: 0x8ffff0, dark: 0x18202a },
  ],
  raider: [
    { body: 0x6b3b2a, accent: 0xff7a1a, glow: 0xff3b2f, dark: 0x1a1412 },
    { body: 0x4a5236, accent: 0xe8c547, glow: 0xff6a00, dark: 0x15170f },
    { body: 0x3d4250, accent: 0xd8452f, glow: 0xff2d6f, dark: 0x101218 },
    { body: 0x5a2a3d, accent: 0xf0a020, glow: 0xff4fd8, dark: 0x160c12 },
    { body: 0x2f3a3f, accent: 0x9adf3a, glow: 0xffb000, dark: 0x0e1214 },
  ],
};

export function pickPalette(rng, faction) {
  return { ...rng.pick(PALETTES[faction]) };
}
