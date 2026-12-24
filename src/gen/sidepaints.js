// Each side's paint for the raiders it builds (sides spec §4), beside palettes.js: a hull colour (`body`),
// trim (`accent`), a `dark` for barrels and housings, and the colour its engines burn (`engine`); a rogue's also a
// `patch` of other plate and the red of its bounty rings (`mark`). Its lights and the rim round its hull stay its
// role's type colour (TYPE_COLORS), so what a ship does still reads at a glance whoever built it.
import { RAIDER_FINISH, typeColor, wornPaints } from './palettes.js';

const SIDE_PAINTS = Object.freeze({
  compact: [{ body: 0xdcd8cc, accent: 0x2f6db5, dark: 0x3b4350, engine: 0x9fd8ff }], // ivory, azure stripes, pale blue engines
  hegemony: wornPaints('hegemony').filter((_, i) => i !== 1).map(({ body, accent, dark, glow }) => ({ body, accent, dark, engine: glow })), // as your own Hegemony ships wear, but the darkest: graphite and steel, orange, amber engines
  rogue: [{ body: 0x1c1d21, accent: 0xffd23a, dark: 0x0e0e10, patch: 0xdcd8cc, scrap: 0x565d68, mark: 0xe0242c }], // black, hazard yellow, red rings
});

/** A paint of `side`'s for `role` (one of the shared raider roles, all of which have a type colour), picked by `rng`. */
export function pickSidePalette(rng, side, role) {
  const { hex } = typeColor(role);
  return { ...rng.pick(SIDE_PAINTS[side]), ...RAIDER_FINISH, glow: hex, rim: hex };
}
