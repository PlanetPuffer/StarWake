// The film's picture and the game's own sounds for the Communion music: 8 s of the duel before, the whole scene, 12 s after.
//   npm run film -- docs/mockups/communionmusic/scene.mjs <out folder> --sound effects --mb 11.5
import { SCENES as OLD } from '../../../scripts/film/scenes/starwake-communion.mjs';

export const SCENES = { battle: { ...OLD.voice, words: '', seconds: 8 }, communion: { ...OLD.communion, seconds: 50 } };
