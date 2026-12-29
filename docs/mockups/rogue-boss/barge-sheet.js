// The barge's nine attacks: one sheet and one film (npm run round -- docs/mockups/rogue-boss/barge-sheet.js <out folder> [--stills | --film];
// barge-sound.mjs lays the game's sounds under it). ONLY=beam,riot: those scenes alone; FRAMES=broadside@1.2 instead: twelve frames of it a tenth of a second apart from there (STEP=0.3: that far apart).
import { FX } from '../starwake-boss/fx.js';
import { filmOf, pictureOf, setOf } from '../starwake-boss/scenes.js';
import { ELITE, FIGHT, FUEL, ROCKET, SHEETS } from './bargefight.js';
import { SCENES, eventsOf } from './bargescenes.js';
import { RIOT, SCRAP } from './bargekit.js';
import { ROCKS } from './bargekit.js';

export const MODELS = [setOf(SCENES), FX, FIGHT, ELITE, FUEL, ROCKET, RIOT, ...SHEETS, ...SCRAP, ...ROCKS, { name: 'rogue', show: { kind: 'raider', role: 'gunboat', side: 'rogue' } }];
const ENV = globalThis.process?.env ?? {};
/** The film's cuts: scene, seconds, title, line. */
export const CUTS = [
  ['beam', 5.8, '1. The holding beam', 'A line finds you, thickens, fires. Held, you can only turn and shoot'],
  ['drum', 2.4, '2. Rocket drums', 'A notch, a rocket, a notch'], ['rockets', 3.4, '2. Rocket drums', 'When a drum is empty, go in'],
  ['riot', 3.4, '3. The riot line', 'A wall of shields pushes at you. Shots bounce off'], ['behind', 2.6, '3. The riot line', 'Get over it: from behind they are bare'],
  ['leave', 2.6, '4. The elites', 'The gang\'s best, out of the yard'], ['elites', 4, '4. The elites', 'Bigger, armoured, and never one at a time'],
  ['scrap', 5.1, '5. The scrap guns', 'Murderous near, thin far off'],
  ['broadside', 6.5, '6. The broadside', 'Every window fires, stern to bow. Shoot a stretch dark and stay there'],
  ['corkscrew', 6.6, '7. The corkscrew', 'She rolls, all drums firing. Fly round with the gap'],
  ['tipped', 4.4, '8. Fire drums', 'She tips a hundred fuel drums after you'], ['gutted', 2.8, '8. Fire drums', 'Or catch them while they stand in the yard'],
  ['gathers', 4.6, '9. The scrap storm', 'Her last stage. A turning shell of scrap: shoot through its gaps'], ['flung', 4.6, '9. The scrap storm', 'Then all of it, at once. For some seconds she is bare'],
].filter(([scene]) => !ENV.ONLY || ENV.ONLY.split(',').includes(scene));
const FOV = 62, node = !!globalThis.process, [strip, start] = (ENV.FRAMES ?? '').split('@'), step = Number(ENV.STEP ?? 0.1), W = step / 0.38;
const from = (label, scene, at) => ({ label, ...pictureOf(SCENES, scene, at, FOV), effects: node ? eventsOf(scene, at).filter(([s]) => s > at - 2.5).map(([s, e]) => ({ ...e, ago: at - s })) : [] }), film = (scene, seconds, words) => filmOf(SCENES, scene, { words, seconds, fov: FOV, events: node ? eventsOf(scene, seconds) : [] });
/** Row `r` of a strip of frames: three moments `step` apart, as `--stills` takes them (at 0.12, 0.5 and 0.88 of a scene). */
const strips = (r) => { const at = Number(start) + 3 * r * step - 0.12 * W; return filmOf(SCENES, strip, { from: at, words: [strip, `${(at + 0.12 * W).toFixed(2)}, and ${step} on`], seconds: W, fov: FOV, events: node ? eventsOf(strip, at + W).map(([s, e]) => [s - at, e]) : [] }); };
const row = (title, ...shots) => ({ title, height: shots.length > 1 ? 400 : 560, font: shots.length > 1 ? 23 : 27, shots: shots.map((a) => from(...a)) });
const rows = strip || ENV.ONLY ? [] : [
  row('1. The holding beam (approved)', ['A thin line finds you, thickens for a second, fires', 'beam', 1.75], ['Held for two seconds: you can only turn and shoot', 'beam', 3]),
  row('2. The rocket drums (approved)', ['A notch, a rocket, a notch. Empty holes: go in', 'drum', 1], ['Two at once: keep turning until they are empty', 'rockets', 2.35]),
  row('3. The riot line (approved)', ['A wall of shields pushes at you. Shots bounce off', 'riot', 1.95], ['Go over it: from behind they are bare', 'behind', 0.62]),
  row('4. The elites (approved), now with a look of their own', ['The gang\'s best. Below it, you', 'best', 0], ['Never one at a time', 'elites', 0.95]),
  row('5. The scrap guns (approved)', ['Near: a wall of torn plate. The rock is gone', 'scrap', 1.5], ['Far off it has thinned: weave through', 'scrap', 4.05]),
  row('6. The broadside (a new idea)', ['Every window fires, stern to bow, and shots come in a curtain', 'broadside', 2.75], ['Shoot a stretch dark, and there is your safe place', 'broadside', 5.6]),
  row('7. The corkscrew (a new idea)', ['She rolls, all three drums firing: a spiral with a gap', 'corkscrew', 2.6], ['Fly round with the gap, right in to her', 'corkscrew', 4.3]),
  row('8. Fire drums (a new idea)', ['She tips a hundred fuel drums after you. Hit one, and they all go', 'tipped', 2.62], ['Caught in the yard, they blow a whole cell block off her', 'gutted', 2.5]),
  row('9. Her last stage: the scrap storm (a new idea)', ['Magnets pull a turning shell round her. Shoot through its gaps', 'gathers', 4.1], ['Then all of it is flung out at once', 'flung', 1.22]),
  row('', ['For some seconds she hangs bare: go in. Then the magnets wake again', 'flung', 3.3]),
];
export const ROUND = { place: 'space', sky: ['blue', 2.1], rows, scenes: strip ? [0, 1, 2, 3].map(strips) : CUTS.map(([scene, seconds, title, line]) => film(scene, seconds, [title, line])) };
