// What the two sheets share (sheet-a.js, sheet-b.js): the six ships near with the plain one small beside, both navies 250 off, a raid with the Bloom's own flyers among them.
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { ROLES, SIDES, count, plain } from './captured.js';

const place = 'space', own = ['gunner bloom', 'striker bloom', 'shutter bloom'];
const kin = ALL.filter((m) => own.includes(m.name) || (ROLES.some((r) => m.name.startsWith(`${r} `)) && !m.name.includes('other')));
const NAVY = { compact: 'Compact', hegemony: 'Hegemony' }, FAR = { dart: 1, strafer: 1.9, gunboat: 2.75 };
const near = (way, draw) => (role, side) => {
  const f = FAR[role], was = count(plain(role, side)), now = count(draw(role, side));
  return { label: `${NAVY[side]} ${role} (triangles ${now > was ? '+' : ''}${Math.round((now / was - 1) * 100)}%)`, place, eye: [-4.6 * f, 3.4 * f, -5.4 * f], look: [0.35 * f, 0, 0.1 * f], fov: 32, clear: true,
    things: [{ model: `${way} ${role} ${side}`, at: [0, 0, 0], yaw: 0, state: { burn: 0.6 } }, { model: `${role} ${side}`, at: [3.6 * f, 2.6 * f, 3.4 * f], yaw: 0, scale: 0.62, state: {} }] };
};
/** The same ship from behind, as you chase it. */
const behind = (way) => (role, side) => { const f = FAR[role]; return { label: '', place, eye: [3.2 * f, 3.0 * f, 6.2 * f], look: [0, 0, 0], fov: 32, clear: true, things: [{ model: `${way} ${role} ${side}`, at: [0, 0, 0], yaw: 0, state: { burn: 1 } }] }; };
// 250 off, seven times nearer, as the flyers' sheet has it: the plain ones above, the captured under them, each half turned to you.
const line = (way, side) => { const x = { dart: -11, strafer: 0, gunboat: 13 }; return { label: `${NAVY[side]}, 250 off: plain over captured`, place, eye: [0, 0, 250], look: [1, 0, 0], fov: 56, zoom: 7,
  things: ROLES.flatMap((role) => [[`${role} ${side}`, 5.2], [`${way} ${role} ${side}`, -5.2]].map(([model, y]) => ({ model, at: [x[role], y, 0], yaw: 0.75, pitch: -0.12, state: { burn: 1 } }))) }; };
const raid = (way) => ({ label: 'A raid', place, eye: [0, 0, 70], look: [0, 0, 0], fov: 44, things: [
  [`${way} gunboat hegemony`, [-17, 5, 5], 2.7, 0.05], ['striker bloom', [15, 10, -14], 3.6, 0.05], [`${way} strafer compact`, [3, -3, 16], 3.4, 0.1], [`${way} dart hegemony`, [-7, -10, 26], 2.75, 0.05],
  ['gunner bloom', [27, -5, -4], 3.7, 0], [`${way} dart compact`, [15, -11, 24], 3.5, 0.12], ['shutter bloom', [-32, -8, -18], 2.5, 0.05], [`${way} strafer hegemony`, [-23, -4, 12], 2.8, 0.1], [`${way} gunboat compact`, [1, 13, -22], 3.2, 0.1],
].map(([model, at, yaw, pitch]) => ({ model, at, yaw, pitch, state: { burn: 1 } })) });

export const sheet = (way, title, models, draw) => ({ MODELS: [...models, ...kin], ROUND: { place, wide: 1500, rows: [
  ...SIDES.map((side, i) => ({ ...(i ? {} : { title }), height: 400, font: 24, shots: ROLES.map((role) => near(way, draw)(role, side)) })),
  ...SIDES.map((side) => ({ height: 210, shots: ROLES.map((role) => behind(way)(role, side)) })),
  { height: 420, font: 24, shots: SIDES.map((side) => line(way, side)) },
  { height: 620, font: 28, shots: [raid(way)] },
] } });
