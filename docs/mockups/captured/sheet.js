// What the two sheets share (sheet-a.js, sheet-b.js): the six ships near with the plain one small beside, both navies 250 off, a raid with the Bloom's own flyers among them.
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { placeOn } from '../bloom-army/flight.js';
import { ACID, PLAIN, ROLES, SIDES, count, enginesOf, plain } from './captured.js';

const place = 'space', own = ['gunner bloom', 'striker bloom', 'shutter bloom'];
const kin = [...PLAIN, ...ALL.filter((m) => own.includes(m.name))];
const NAVY = { compact: 'Compact', hegemony: 'Hegemony' }, FAR = { dart: 1, strafer: 1.9, gunboat: 2.75 };
const near = (way, draw) => (role, side) => {
  const f = FAR[role], was = count(plain(role, side)), now = count(draw(role, side));
  return { label: `${NAVY[side]} ${role} (triangles ${now > was ? '+' : ''}${Math.round((now / was - 1) * 100)}%)`, place, eye: [-4.6 * f, 3.4 * f, -5.4 * f], look: [0.35 * f, 0, 0.1 * f], fov: 32, clear: true,
    things: [{ model: `${way} ${role} ${side}`, at: [0, 0, 0], yaw: 0, state: { burn: 0.6 } }, { model: `plain ${role} ${side}`, at: [-0.45 * f, 1.25 * f, 1.6 * f], yaw: 0, scale: 0.4, state: { burn: 0.6 } }] };
};
/** The same ship from behind, as you chase it. */
const behind = (way) => (role, side) => { const f = FAR[role]; return { label: '', place, eye: [3.2 * f, 3.0 * f, 6.2 * f], look: [0, 0, 0], fov: 32, clear: true, things: [{ model: `${way} ${role} ${side}`, at: [0, 0, 0], yaw: 0, state: { burn: 1 } }] }; };
/** The glow at each engine of the ships among `things`, as wide as the game draws it far off. */
const glows = (way, draw, things) => things.flatMap((thing) => {
  const [whose, role, side] = thing.model.split(' '), mine = whose === way;
  if (!mine && whose !== 'plain') return [];
  return enginesOf(mine ? draw : plain, role, side).map(([at, r]) => ({ at: placeOn(thing, at), color: mine ? ACID : PLAIN.find((m) => m.name === thing.model).palette.engine ?? 0x8fd8ff, size: 3.2 * r }));
});
// 250 off, seven times nearer, as the flyers' sheet has it: the plain ones above, the captured under them.
const line = (way, draw, side) => {
  const x = { dart: -11, strafer: 0, gunboat: 13 }, things = ROLES.flatMap((role) => [[`plain ${role} ${side}`, 5.2], [`${way} ${role} ${side}`, -5.2]].map(([model, y]) => ({ model, at: [x[role], y, 0], yaw: 0.75, pitch: -0.12, state: { burn: 1 } })));
  return { label: `${NAVY[side]}, 250 off: plain over captured`, place, eye: [0, 0, 250], look: [1, 0, 0], fov: 56, zoom: 7, things, lights: glows(way, draw, things) };
};
const raid = (way, draw) => {
  const things = [
    [`${way} gunboat hegemony`, [-13, 7, 6], 2.45, 0.05], ['striker bloom', [17, 11, -6], 3.6, 0.05], [`${way} strafer compact`, [2, 0, 20], 0.55, 0.1], [`${way} dart hegemony`, [-6, -8, 28], 2.5, 0.05],
    ['gunner bloom', [22, -5, 6], 3.8, 0], [`${way} dart compact`, [9, -8, 30], 0.7, 0.12], ['shutter bloom', [-31, -9, -6], 2.5, 0.05], [`${way} strafer hegemony`, [-11, -2, 20], 0.8, 0.1], [`${way} gunboat compact`, [3, 11, -4], 0.6, 0.1],
  ].map(([model, at, yaw, pitch]) => ({ model, at, yaw, pitch, state: { burn: 1 } }));
  return { label: 'A raid, the Bloom\'s own flyers among them', place, eye: [0, 0, 70], look: [0, 0, 0], fov: 42, things, lights: glows(way, draw, things) };
};

export const sheet = (way, title, models, draw) => ({ MODELS: [...models, ...kin], ROUND: { place, wide: 1500, rows: [
  ...SIDES.map((side, i) => ({ ...(i ? {} : { title }), height: 400, font: 24, shots: ROLES.map((role) => near(way, draw)(role, side)) })),
  ...SIDES.map((side) => ({ height: 210, shots: ROLES.map((role) => behind(way)(role, side)) })),
  { height: 420, font: 24, shots: SIDES.map((side) => line(way, draw, side)) },
  { height: 620, font: 28, shots: [raid(way, draw)] },
] } });
