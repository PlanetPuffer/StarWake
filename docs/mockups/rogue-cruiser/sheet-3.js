// The third round: one ship out of D and E. `npm run round -- docs/mockups/rogue-cruiser/sheet-3.js <out> [--film | --stills]`.
// ONLY=ship (comes, all): those rows alone. PLAIN=1: it by itself with no words as well, for a fresh pair of eyes.
import { FILM, MODELS as ACTORS, big, brakes, edge, gang, gunfire, shotOff, throws, you } from './attack.js';
import { FINS } from './cleaver.js';
import { HOT, WHOLE, posed } from './models.js';

const ENV = globalThis.process?.env ?? {}, cruiser = (id) => ({ name: id, show: { kind: 'cruiser', id } }), hot = (n) => HOT.find((m) => m.name === n);
export const MODELS = [...ACTORS, posed(WHOLE, 'shut', { act: 0 }), posed(WHOLE, 'open', { act: 1 }), posed(hot('blade 2'), 'blade open', { act: 1 }), posed(hot('split 2'), 'split open', { act: 1 }), cruiser('vigil'), cruiser('bombard')];

const shot = (label, view) => ({ label, ...view }), big1 = (title, height, label, view) => ({ title, height, font: 38, shots: [shot(label, view)] });
const FXAT = (fx) => ({ model: 'fx', at: [0, 0, 0], state: { fx } });
const cold = (eye, look, fov) => ({ things: [big([0, 0, 0], {}, { act: 0, heat: 0, burn: 0.8 })], eye, look, fov });
function coming() { // it behind you, seen from ahead of you both
  const fx = {}, c = big([0, 0, 0], {}, { act: 1, heat: 0.9, burn: 6, fins: FINS.map((_, i) => ({ h: [1, 0.7, 0.86, 1, 0.92, 0.66, 0.8][i] })) }); gunfire(fx, c, 0.05, 240);
  return { things: [c, FXAT(fx), you([53, 23, -287], { roll: 0.3 }, 8)], eye: [74, 40, -330], look: [-8, -4, -80], fov: 54 };
}
function flank() { // from the side: dark, dull, hot, and one throwing
  const fx = {}, c = big([0, 0, 0], {}, { act: 1, heat: 0.8, burn: 6, fins: [{ h: 0.05 }, { h: 0.45 }, { h: 1, p: 1.72 }, { h: 0.74 }] }); throws(fx, c, 2, 0.42, 460);
  return { things: [c, FXAT(fx), you([246, 115, -98], { roll: 0.25 }, 6)], eye: [330, 130, -150], look: [10, 0, -4], fov: 54 };
}
const line = (list, outline, wide, more) => { const gap = 400, n = list.length; return { things: list.map(([model, state = {}], i) => ({ ...(model === 'open' && !outline ? big([0, 0, 0], {}, { act: 1, heat: 0.7, burn: 3 }) : model === 'shut' && !outline ? big([0, 0, 0], {}, { act: 0, heat: 0, burn: 0 }) : { model, state }), at: [0, 0, (i - (n - 1) / 2) * -gap], yaw: 0.75 })), eye: [3000, 1250, 60], look: [0, 0, 60], fov: wide, outline, ...more }; };
const TAKES = {
  ship: [
    big1('G. The blade that parts', 460, 'Shut and cold: one long blade', cold([270, 50, -262], [0, -2, -26], 42)),
    big1('The chase', 680, 'It parts. Its stolen guns look ahead, at you', coming()),
    big1('Its fins', 660, 'Each fills with heat, throws it, goes dark. Beside a dark one you are safe', flank()),
    big1('You brake', 600, 'It slams its fins flat and stops with you. Its engines lie open', brakes(2.7)),
    big1('A fin shot off', 600, 'It tumbles off hot and hits whoever it meets: here, their own Reaver', shotOff(3.12)),
  ],
  comes: [
    big1('How it comes: with the gang', 560, 'Already lit, and opening', gang()),
    big1('Or from the edge', 560, 'Cold and dark behind the fight. Can you see it?', edge(1.2)),
    { height: 400, font: 38, shots: [shot('A moment later it wakes, and turns on the hurt frigate', edge(4.4))] },
  ],
  all: [
    { title: 'At one scale', height: 360, font: 34, shots: [shot('It open and shut, the Vigil, the Bombard, and you, ringed', line([['open'], ['shut'], ['vigil'], ['bombard'], ['your ship']], false, 18.6, { rings: [{ at: [0, 0, -800], radius: 26, color: 0x9fd8ff, thick: 0.06 }] }))] },
    { height: 290, font: 34, shots: [shot('', line([['open'], ['shut'], ['blade open'], ['split open'], ['vigil'], ['bombard']], true, 23))] },
  ],
};
const only = ENV.ONLY?.split(','), alone = (view) => [{ height: 800, shots: [shot('', view)] }], still = (state, eye, look, fov) => ({ things: [big([0, 0, 0], {}, state)], eye, look, fov });
export const ROUND = {
  place: 'space', sky: ['blue', 2.1], wide: 1500,
  rows: Object.entries(TAKES).filter(([name]) => !only || only.includes(name)).flatMap(([, rows]) => rows),
  scenes: FILM.map(([title, play, seconds]) => ({ words: [title], play, seconds })),
  ...(ENV.PLAIN && { alone: { 1: alone(cold([270, 50, -262], [0, -2, -26], 42)), 2: alone(still({ act: 1, heat: 0.9, burn: 6, fins: [{ h: 1 }, { h: 0.7 }, { h: 0.2 }, { h: 0.9 }] }, [150, 84, -390], [0, 0, -20], 46)), 3: alone(flank()) } }),
};
