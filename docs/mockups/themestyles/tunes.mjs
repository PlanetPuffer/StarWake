// The three tunes, `[beat, midi, beats]`, in their own keys and beats, and how near they come to themes one may know:
//   node docs/mockups/themestyles/tunes.mjs
import { fileURLToPath } from 'node:url';
import { KNOWN, alike } from '../musicscale/candidates.mjs';

/** Style B, A major over an F sharp minor night, four beats a bar: up a fourth and back a step, then the same with a leap of a sixth. */
export const SYNTHS = [[0, 73, 2], [2, 78, 1], [3, 76, 1], [4, 71, 3], [7, 69, 0.5], [7.5, 71, 0.5], [8, 73, 2], [10, 81, 1], [11, 80, 1], [12, 76, 4],
  [16, 73, 2], [18, 78, 1], [19, 76, 1], [20, 71, 2], [22, 76, 1], [23, 74, 1], [24, 73, 1.5], [25.5, 74, 0.5], [26, 76, 1], [27, 81, 1], [28, 71, 4]];
/** Its second ending, over the top and home. */
export const SYNTHS_HOME = [...SYNTHS.slice(0, -2), [27, 83, 1], [28, 81, 4]];
/** Style C, E flat major, three beats a bar: a falling sixth, always down to the same home note, and higher out of it each time. */
export const ALONE = [[0, 72, 2], [2, 63, 1], [3, 67, 3], [6, 72, 2], [8, 63, 1], [9, 70, 3], [12, 72, 2], [14, 75, 1], [15, 74, 1], [16, 72, 2], [18, 70, 1], [19, 67, 1], [20, 65, 1], [21, 63, 3]];
/** The second time it reaches further, and comes home above. */
export const ALONE_HOME = [...ALONE.slice(0, 7), [14, 79, 1], [15, 77, 1], [16, 75, 2], [18, 70, 1], [19, 72, 1], [20, 74, 1], [21, 75, 3]];
/** Style D, E minor, seven quick beats a bar (two, two, three): a fifth up, half way back, a step on; then all of it a step lower. */
export const CHASE = [[0, 64, 2], [2, 71, 2], [4, 67, 3], [7, 69, 7], [14, 62, 2], [16, 69, 2], [18, 66, 3], [21, 67, 7], [28, 64, 2], [30, 71, 2], [32, 74, 3], [35, 72, 4], [39, 71, 3], [42, 67, 2], [44, 69, 2], [46, 66, 3], [49, 64, 7]];
/** The last time it does not come down. */
export const CHASE_HOME = [...CHASE.slice(0, 10), [32, 76, 3], [35, 74, 4], [39, 72, 3], [42, 71, 2], [44, 72, 2], [46, 74, 3], [49, 76, 7]];

// More outlines, from the three styles' own shelves, in semitones over each theme's root; from memory.
const MORE = {
  'Blade Runner, end titles': [0, 2, 3, -2, 0], 'Blade Runner, main titles': [7, 5, 7, 12, 10, 7], 'Blade Runner, love theme': [7, 9, 7, 4, 2], 'Chariots of Fire': [0, 5, 7, 9, 7, 4], 'Stranger Things': [0, 4, 7, 11, 12, 11, 7, 4], 'Tron Legacy': [0, 3, 2, -2, 0], 'Axel F': [0, 3, 0, 0, 5, 0, -2], "Crockett's Theme": [0, 7, 5, 3, 5], 'Miami Vice': [0, 3, 5, 7, 10], 'Knight Rider': [0, 1, 0, 0, 1, 0], 'Halloween': [7, 0, 0, 7, 0, 0, 8], 'Oxygène 4': [7, 5, 3, 0, 7, 5, 3], 'Mass Effect': [0, 7, 8, 7, 5, 3], 'Mass Effect 3, An End': [0, 2, 3, 7, 5], 'The X-Files': [0, 7, 5, 7, 10, 7], 'Doctor Who': [0, 3, 2, 0, -5], 'Twin Peaks': [0, 7, 9, 7, 4], 'Neverending Story': [4, 7, 9, 7, 4], 'Take On Me': [0, 11, 12, 7, 4], 'Final Countdown': [7, 5, 7, 0, 8, 7, 8, 7, 5], 'Top Gun Anthem': [0, 4, 5, 7, 4, 0], 'Drive, Nightcall': [0, 3, 5, 3, 0],
  'The Last of Us': [0, 3, 2, 0, -5, 0], "Schindler's List": [0, 12, 10, 12, 7, 8], 'Forrest Gump': [4, 2, 4, 7, 4, 2, 0], 'The Piano': [7, 8, 7, 3, 2, 0], 'Amelie, Comptine': [0, 3, 7, 3, 0, 3], 'Mad World': [0, 3, 7, 5, 3, 2], 'Minecraft, Sweden': [4, 7, 2, 7, 4], 'Final Fantasy, prelude': [0, 2, 4, 7, 12], 'Final Fantasy X, To Zanarkand': [7, 0, 2, 3, 2, 0], "Aerith's theme": [4, 2, -5, 4, 2], 'Moon River': [7, 14, 12, 11, 9, 7], 'Over the Rainbow': [0, 12, 11, 7, 9, 11, 12], 'My Heart Will Go On': [0, 0, 0, 0, -1, 0], 'Amazing Grace': [-5, 0, 4, 0, 4, 2, 0], 'Edelweiss': [4, 7, 14, 12, 7, 5], 'Skye Boat Song': [7, 9, 7, 12, 12, 14], 'Time (Inception), piano': [0, 2, 4, 2], 'Firefly': [0, 2, 4, 7, 4], 'Gymnopédie 1': [6, 9, 7, 6, 1, -1, 1, 2, -3], 'Up, Married Life': [5, 9, 4, 5, 0], 'Cinema Paradiso': [7, 5, 4, 7, 12], 'Interstellar, Cornfield': [0, 4, 2, 7], 'Swan Lake': [7, 0, 2, 3, 5, 7, 3, 7], 'The Swan': [12, 11, 4, 9, 7, 0], 'Nobody Knows the Trouble': [4, -5, -3, 0, 0, 2], 'The Way You Look Tonight': [7, 0, 0, 2, 4, 5, 7], 'Love Story': [3, -5, -5, 3, 5, 3], 'Game of Thrones': [7, 0, 3, 5, 7, 0], 'Merry-Go-Round of Life': [-5, 0, 3, 7, 7, 5], 'Concerning Hobbits': [0, 2, 4, 7, 4, 2, 0], "Zelda's Lullaby": [4, 7, 2, 4, 7, 2], 'Ashokan Farewell': [4, 5, 7, 4, 2, 0], 'River Flows in You': [12, 11, 12, 11, 12, 7, 12],
  'Bourne': [0, 3, 2, 0, 3, 2], 'Mission: Impossible, tune': [10, 7, 2, 10, 7, 1], 'James Bond': [0, 2, 2, 2, 2, 0], 'Peter Gunn': [0, 0, 2, 0, 3, 0, 5, 4], 'Lux Aeterna': [12, 10, 12, 8], 'The Matrix': [0, 3, 0, 3], '300 and Troy': [0, 2, 3, 2, 0, -2], "Mars, second tune": [0, 7, 6, 5, 6], 'Carmina Burana': [0, 0, 2, 3, 2, 0], 'Night on Bald Mountain': [7, 10, 9, 7, 5, 7], 'Hall of the Mountain King': [0, 2, 3, 5, 7, 3, 7], 'Sherlock': [0, 7, 5, 3, 2, 0], 'Mortal Kombat': [0, 0, 3, 0, 5, 0], 'Mega Man 2, Wily': [0, 7, 10, 8, 7, 5], 'Castlevania': [0, 3, 2, 0, -2, 0], 'F-Zero, Big Blue': [0, 4, 7, 5, 4], 'Star Fox': [7, 12, 11, 7, 9], 'Metroid': [0, 7, 8, 5, 7], 'DOOM, E1M1': [0, 0, 12, 0, 0, 10, 0, 0, 8], 'Attack on Titan': [0, 3, 7, 5, 3], 'Battlestar Galactica, 1978': [0, 7, 4, 5, 7, 12], 'Battlestar, Prelude to War': [0, 2, 3, 0, 7], 'Magnificent Seven': [0, 0, 2, 4, 2, 4, 5], 'The Witcher 3': [0, 3, 2, -2, 0], 'Dragonborn': [0, 2, 3, 7, 5, 3], 'The Expanse': [0, 3, 2, 7, 5], 'How to Train Your Dragon': [0, 4, 7, 9, 7, 5], 'Scotland the Brave': [0, 2, 4, 0, 4, 7, 12],
  'our style A': [3, 2, 7, 8, 5, 7, 10, 7, 5],
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = Object.entries({ ...Object.fromEntries(Object.entries(KNOWN).map(([k, [n]]) => [k, n])), ...MORE }), ours = { SYNTHS, SYNTHS_HOME, ALONE, ALONE_HOME, CHASE, CHASE_HOME };
  for (const [name, tune] of Object.entries(ours)) {
    const notes = tune.map(([, m]) => m), to = [...all, ...Object.entries(ours).filter(([k]) => k.split('_')[0] !== name.split('_')[0]).map(([k, t]) => [k, t.map(([, m]) => m)])].map(([k, n]) => ({ k, ...alike(notes, n) }));
    console.log(`\n${name}`);
    console.log('  same from the first note:', to.filter((x) => x.lead > 1).sort((a, b) => b.lead - a.lead).slice(0, 4).map((x) => `${x.k} ${x.lead + 1} notes`).join(', ') || 'none past two notes');
    console.log('  longest same run:', to.sort((a, b) => b.run - a.run).slice(0, 5).map((x) => `${x.k} ${x.run + 1} notes`).join(', '));
    console.log('  nearest first five:', to.sort((a, b) => a.apart - b.apart).slice(0, 4).map((x) => `${x.k} ${x.apart.toFixed(1)}`).join(', '));
  }
}
