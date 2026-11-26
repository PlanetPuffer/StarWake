// Each side's paint for the raiders it builds (sides spec §4), kept apart from palettes.js: a hull colour (`body`),
// trim (`accent`), a `dark` for barrels and housings, and the colour its engines burn (`engine`); a rogue's also a
// `patch` of other plate and the red of its bounty rings (`mark`). Its lights and the rim round its hull stay its
// role's type colour (TYPE_COLORS), so what a ship does still reads at a glance whoever built it.
import { typeColor } from './palettes.js';

const SIDE_PAINTS = Object.freeze({
  compact: [{ body: 0xdcd8cc, accent: 0x2f6db5, dark: 0x3b4350, engine: 0xa8d8ff }], // ivory, azure stripes, pale blue engines
  hegemony: [ // graphite in two shades, polished bronze, amber engines
    { body: 0x3a3f47, accent: 0xc8964a, dark: 0x1d2025, engine: 0xffb45a },
    { body: 0x565d68, accent: 0xc8964a, dark: 0x22252b, engine: 0xffb45a },
  ],
  rogue: [{ body: 0x1c1d21, accent: 0xffd23a, dark: 0x0e0e10, patch: 0x5b6068, mark: 0xe0242c }], // black, hazard yellow, red rings
});
const FINISH = Object.freeze({ finish: 'clean', glare: 0.55 }); // as a raider's

/** A paint of `side`'s for `role` (one of the shared raider roles, all of which have a type colour), picked by `rng`. */
export function pickSidePalette(rng, side, role) {
  const { hex } = typeColor(role);
  return { ...rng.pick(SIDE_PAINTS[side]), ...FINISH, glow: hex, rim: hex };
}
