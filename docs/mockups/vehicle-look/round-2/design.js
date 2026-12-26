// The second round's vehicles as the studio and the drawing check take them: node tests/tools/modelcheck.mjs --from docs/mockups/vehicle-look/round-2/design.js
import { breaker } from './breakers.js';
import { lance } from './lances.js';
import { stalker } from './stalkers.js';

export const WAYS = { D: breaker, E: lance, F: stalker }, KINDS = ['tank', 'siege', 'flak'], NAVIES = ['compact', 'hegemony'];
/** Each navy's paint on them: the Compact's pale with blue lights, the Hegemony's a grey light enough for its shapes to show on grass, with orange heat. */
export const PAINT = {
  compact: { body: 0xd3d9de, accent: 0x2468c4, patch: 0x93a3b5, dark: 0x343d4a, glow: 0x49b4ff, engine: 0x49b4ff, rim: null },
  hegemony: { body: 0x9b9da0, accent: 0xea7426, patch: 0x72777f, dark: 0x40454f, glow: 0xff7a1c, engine: 0xff7a1c, rim: null },
};
export const CHARGE = { compact: 0x2f9dff, hegemony: 0xffa030 };
// What the check finds that is meant (a finding's own name for the part, and why).
const cut = (part, into, why) => ({ part, into, why }), RECOIL = 'the gun runs back into its housing as it fires', WELL = 'the breech sinks into the well between its cheeks as the barrel rises', BELT = 'a shell between two links of its belt, held by the rails at either side of it';
const part = (n, hinge) => `moving part ${n} (hinge ${hinge})`, HULL = 'the hull';
const MEANT = {
  'D tank': [cut(part(6, '0, 4.9, -4'), part(4, '0, 3.62, 0.5'), RECOIL), cut(part(6, '0, 4.9, -4'), part(5, '0, 4.9, -2.4'), RECOIL)],
  'D siege': [cut(part(9, '0, 5, -4'), part(8, '0, 5, 3.6'), RECOIL)],
  'D flak': [5, 6].map((n) => ({ part: part(n, `${n > 5 ? '-' : ''}1.55, 5.95, 3.1`), why: BELT })),
  'E tank': [cut(part(1, '0, 4.1, -1.6'), part(0, '0, 3.4, 1.4'), RECOIL)],
  'E siege': [cut(part(4, '0, 4, 4.6'), HULL, WELL)],
  'E flak': [cut(part(2, '0, 5.1, 1.6'), part(0, '0, 3.2, 1.6'), 'the tail of each wing dips past the turret as the barrels rise')],
  'F siege': [cut(part(16, '0, 6.7, 3.2'), HULL, WELL)],
};
export const MODELS = Object.entries(WAYS).flatMap(([way, draw]) => NAVIES.flatMap((side) => KINDS.map((kind) => ({
  name: `${way} ${side} ${kind}`, draw: (k) => draw(k, side, kind), palette: PAINT[side], unit: 1, ground: 0, allow: MEANT[`${way} ${kind}`] ?? [],
  travel: { act: [0, 1], kick: [0, 1], turretYaw: kind === 'siege' ? [0, 0] : [-3.1, 3.1], turretPitch: { tank: [-0.05, 0.35], siege: [0, 0], flak: [-0.05, 1.1] }[kind] }, poses: { Packed: { act: 0 }, Out: { act: 1 } },
}))));
