// The captured ships as the game has them (src/gen/shipkit/captured.js): every role by every builder, from the front and from behind, then beside the Bloom's own flyers.
//   npm run round -- docs/mockups/captured/built.js <out folder>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { lossesFor } from '../../../src/gen/fusion.js';
import { RAIDER_ROLES, buildersFor, layoutsOf } from '../../../src/gen/shipkit/raiders.js';
import { middleOf } from '../../../src/render/kitbuild.js';

const place = 'space', SIDES = ['compact', 'hegemony', 'rogue'], NAMES = { compact: 'Compact', hegemony: 'Hegemony', rogue: 'rogue' }, own = ['gunner bloom', 'striker bloom', 'shutter bloom'];
const taken = (role, side, alt, i) => { const lost = lossesFor(role, side, alt); return [`captured ${role} ${side}${alt ? ' other layout' : ''} ${lost.at(i)}`, lost.at(i)]; };
const cell = (role, side, alt, front) => {
  const [model, lost] = taken(role, side, alt, front ? 0 : -1), r = middleOf(role);
  return { label: `${NAMES[side]} ${role}, ${lost === 'none' ? 'whole' : lost}`, place, eye: (front ? [-1.9, 1.5, -2.4] : [1.6, 1.6, 2.7]).map((n) => n * r), look: [0, 0, 0], fov: 40, clear: true, things: [{ model, at: [0, 0, 0], yaw: 0, state: { burn: 0.6 } }] };
};
const roles = RAIDER_ROLES.filter((role) => lossesFor(role, 'compact')).flatMap((role) => layoutsOf(role).filter((alt) => lossesFor(role, 'compact', alt)).map((alt) => [role, alt]));
const mixed = (title, things) => ({ title, height: 700, font: 26, shots: [{ label: '', place, eye: [0, 14, 74], look: [0, 0, 0], fov: 42, things: things.map(([model, at, yaw, pitch = 0]) => ({ model, at, yaw, pitch, state: { burn: 1 } })) }] });
const ship = (role, side, i = 0) => taken(role, side, false, i)[0];
export const MODELS = ALL.filter((m) => m.name.startsWith('captured ') || own.includes(m.name));
export const ROUND = { place, wide: 2000, rows: [
  mixed('Beside the Bloom\'s own flyers (the striker, the gunner and the shutter)', [[ship('gunboat', 'hegemony'), [-13, 7, 6], 2.45], ['striker bloom', [17, 11, -6], 3.6], [ship('strafer', 'compact'), [2, 0, 20], 0.55], [ship('dart', 'hegemony'), [-6, -8, 28], 2.5],
    ['gunner bloom', [22, -5, 6], 3.8], [ship('dart', 'compact'), [9, -8, 30], 0.7], ['shutter bloom', [-31, -9, -6], 2.5], [ship('frigate', 'compact'), [-24, 12, 2], 0.6], [ship('sniper', 'rogue'), [-14, -1, 24], 3.9], [ship('courier', 'rogue'), [10, 14, 10], 2.6]]),
  ...roles.map(([role, alt], i) => ({ ...(i ? {} : { title: 'Every role, by the Compact, the Hegemony and the rogues: from the front, and from behind' }), height: 290, font: 17, shots: SIDES.filter((s) => buildersFor(role).includes(s)).flatMap((side) => [cell(role, side, alt, true), cell(role, side, alt, false)]) })),
] };
