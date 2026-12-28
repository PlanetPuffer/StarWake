// The Gate's barrel by itself, hollow and then filled: from your seat, then from the side.
//
//   npm run round -- docs/mockups/starwake-boss/barrel.js <out folder> [--stills | --film]
import { MODELS, ROUND as ALL } from './attacks.js';
import { ATTACKS } from './attackscenes.js';
import { filmOf, pictureOf } from './scenes.js';

export { MODELS };
const picture = (label, scene, at) => ({ label, ...pictureOf(ATTACKS, scene, at) });
export const ROUND = {
  ...ALL,
  rows: [
    { title: 'Hollow: stay inside', height: 392, font: 32, shots: [picture('Rings of thin light', 'barrel', 1), picture('Fire all round', 'barrel', 2.9)] },
    { title: 'Filled: get out', height: 392, font: 32, shots: [picture('The hole fills with light', 'barrel', 4.7), picture('The middle burns', 'barrel', 6)] },
    { title: 'From the side', height: 392, font: 32, shots: [picture('Hollow', 'barrelAside', 2.9), picture('Filled', 'barrelAside', 6)] },
  ],
  scenes: [
    filmOf(ATTACKS, 'barrel', { seconds: 7.7, words: ['The barrel, from your seat', 'Hollow: stay inside. Then its eye fills with light: get out'] }),
    filmOf(ATTACKS, 'barrelAside', { from: 0.5, seconds: 7.2, words: ['The barrel, from the side', 'Hollow, then filled'] }),
  ],
};
