// The Garage at Cairn (the ground war's design, §13d): its three levels from one place, its vehicles in the lit bays and before them, the lift with a hurt
// one on it, the heavy ones, from over the west gate, at night, and broken, then mended. It is not on sale yet: this shows it as the base will.
import { hour, overCairn, park, run, v } from '../kit.js';
import { BASE_VIEWS } from '../../../src/render/base/showing.js';
import { garageAt } from '../../../src/gen/garageplan.js';
import { LEVEL } from '../../../src/gen/baseplan.js';

const AWAY = () => park(v(900, 320, 900)), on = ([a, y, b]) => { const [x, z] = garageAt([a, b]); return v(x, LEVEL + y, z); }, front = BASE_VIEWS.garage;
/** `state` seen from `eye` to `to`, both in the Garage's own frame (or world places from BASE_VIEWS). */
const seen = (words, seconds, { state = 'garage3', h = 11, eye, to = eye, look, turn = look, fov = 46 }) => ({
  words, seconds, rigid: true, fov, fly: AWAY,
  set: () => { overCairn(state); hour(h); AWAY(); run(1); },
  eye: (u) => on(eye).lerp(on(to), u), at: (u) => on(look).lerp(on(turn), u),
});
const whole = (level, says) => ({ ...seen(`Garage, level ${['', 'I', 'II', 'III'][level]}. ${says}`, 5, { state: `garage${level}`, eye: [0, 0, 0], look: [0, 0, 0], fov: front.fov }), eye: (u) => v(...front.eye).lerp(v(front.eye[0], front.eye[1] - 5, front.eye[2]), u), at: () => v(...front.look) });

export const SCENES = {
  one: whole(1, 'Room for two vehicles'), two: whole(2, 'Four, and a ramp to the upper floor'), three: whole(3, 'Room for six'),
  street: seen('The bays are lit, and you see what stands in them', 8, { eye: [-20, 11, 47], to: [22, 11, 45], look: [-4, 9, 0], turn: [8, 10, 0], fov: 60 }),
  lift: seen('After a battle the hurt ones stand by the lift, and are repaired for nothing', 9, { state: 'garagehurt', eye: [72, 17, 40], to: [40, 13, 44], look: [44, 8, 3], turn: [40, 9, 0], fov: 52 }),
  heavy: seen('A heavy one takes two places: the Hegemony’s, at the wide door', 7, { state: 'garageheavy', eye: [-34, 12, 48], to: [-6, 13, 54], look: [0, 9, 4], fov: 56 }),
  over: seen('By the west gate, from your ship', 8, { eye: [-150, 90, 60], to: [60, 60, 120], look: [2, 8, 0], fov: 50 }),
  night: seen('At night', 6, { h: 23, eye: [-50, 26, 80], to: [40, 22, 84], look: [8, 11, 0], fov: 48 }),
  broken: seen('Broken: it sells and repairs nothing until it is mended', 5, { state: 'garagebroken', eye: [44, 30, 84], to: [10, 28, 90], look: [4, 10, 0] }),
};
