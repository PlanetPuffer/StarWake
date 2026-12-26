// The two capitals as designs the game's own warship renderer draws (src/render/warship.js), so that they are finished as
// the bosses are: worn metal, soot at their mouths. Each main battery is a fitting that turns and lifts, each pair of the Talon's shutters one that opens.
import { UNIT } from '../shapes.js';
import { axe, batteries as hegemonyGuns, parts as hegemonyParts } from './axe.js';
import { batteries as compactGuns, NOSES, glows, pieceOf, shutters, talon } from './talon.js';

const worlds = (p) => p.map((v) => v * UNIT);
const fittingsOf = (guns) => guns.map(({ name, at, up, u, rest }) => ({ name, kind: 'gun', at: worlds(at), normal: up, size: u * UNIT, yaw: 0, rest }));

const HEGEMONY = {
  paints: { body: 0x848485, accent: 0xb85c1c, patch: 0x575b60, dark: 0x303338, metal: 0x8a8a88, mark: 0xcfd3d6, glass: 0x0b0d10, soot: 0x08080a, vein: 0xffc070, lamp: 0xffa21e, heat: 0xff5a10, fire: 0xff7a1c },
  fill: 0.43, window: 0.9, lamp: 1.5, worn: 1, plates: 2.3, flame: { color: 0xffc860, long: 240, radius: 60, burn: 0.55 },
};

const COMPACT = {
  paints: { body: 0xf0e9d8, accent: 0x2a6fc8, patch: 0xb3b4b4, dark: 0x3d4654, metal: 0x9aa2aa, mark: 0x2a6fc8, glass: 0x0a1118, soot: 0x07080a, vein: 0xffd9a0, lamp: 0x58c8ff, heat: 0x3aa0ff, fire: 0x9fd8ff },
  fill: 0.3, window: 0.9, lamp: 1.35, worn: 1, plates: 2.3, flame: { color: 0x9fd8ff, long: 260, radius: 60, burn: 0.55 },
};

export const DESIGNS = {
  ...Object.fromEntries(Object.entries(NOSES).map(([nose, parts]) => [`talon-${nose}`, {
    id: `talon-${nose}`, name: 'Talon', unit: UNIT, length: 900, fittings: [...fittingsOf(compactGuns), ...shutters.map((f) => ({ ...f, at: worlds(f.at), size: f.size * UNIT }))], scars: [], parts, side: 'compact',
    soot: [{ at: [81, 0, -138], r: 24, along: [0, 0, 1], long: 80, dark: 0.3 }, { at: [81, 0, 137], r: 24, along: [0, 0, 1], long: 80, dark: 0.3 }],
    // Where it breaks: the bow, the middle and the stern, and each of the three shells over them, with what stands on it.
    cuts: [-135, 135], pieces: 6, pieceOf, glows,
    draw: (k, rig) => talon(k, rig, nose), look: COMPACT,
  }])),
  axe: {
    id: 'axe', name: 'Axe', unit: UNIT, length: 900, fittings: fittingsOf(hegemonyGuns), scars: [], parts: hegemonyParts, side: 'hegemony',
    soot: [{ at: [49, 184, 143], r: 26, dark: 0.7 }, { at: [49, 178, 150], r: 20, along: [0, -0.5, 1], long: 160, dark: 0.75 }, { at: [150, -24, -196], r: 26, along: [0, 0, 1], long: 90, dark: 0.35 }, { at: [150, -24, 200], r: 26, along: [0, 0, 1], long: 90, dark: 0.35 }],
    // Where it breaks, each at a joint of its hull: the stepped bow, the fore works with four bays, the furnace, the after works with the other four and the engines, and the castle.
    cuts: [-220, -63, 63], pieces: 5, pieceOf: ([, y, z]) => (z > 85 && z < 352 && y > (z < 150 ? 124 : 116) ? 4 : z < -220 ? 0 : z < -63 ? 1 : z < 63 ? 2 : 3),
    draw: axe, look: HEGEMONY,
  },
};
/** What shines on a design's own plate: its bays, warm; the Axe's furnace; the Talon's glowing gaps. [x, y, z] kit units, `reach` in them. */
export const lampsOf = ({ side, parts, glows = [] }) => [...glows.map((at) => ({ at, color: 0x58c8ff, reach: 6.5, k: 2.2 })), ...parts.flatMap(({ kind, pos: [x, y, z], normal }) => (kind === 'bay' ? [{ at: [x + normal[0] * 1.7, y + 1.1, z], color: side === 'compact' ? 0xffe2b8 : 0xffb070, reach: 7, k: side === 'compact' ? 0.8 : 1.6 }]
  : kind === 'forge' ? [{ at: [x, y + 1.6, z], color: 0xff6a18, reach: 15, k: 3 }, { at: [x, y - 2.4, z], color: 0xff5a10, reach: 12, k: 2 }] : []))];
