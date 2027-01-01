// What a loaded save becomes: every part runs through the game's own merge functions, so a bad, partial or older
// file can never put the game in a state it could not have saved itself.
import { mergeProgress, mergeLoadouts } from '../sim/progress.js';
import { mergeTuning } from '../sim/tuning.js';
import { mergeBindings } from '../input/bindings.js';
import { mergeSummary } from '../sim/run.js';
import { mergeVolume } from '../audio/volume.js';
import { mergeMoves } from '../input/handmoves.js';
import { frameRateOf } from './loop.js';

/**
 * A checked save (see savefmt.js) with its values repaired: `{ keys }` holding progress, loadouts, tuning, bindings,
 * quality, frameRate, volume, lastRun, strange, communed and moves, each as the game would have saved it. Unknown keys are dropped. `shipSeed` is used only
 * when the file carries no valid ship seed (see mergeProgress).
 */
export function sanitizeSave(save, shipSeed) {
  const src = save.keys;
  const progress = mergeProgress(src.progress, shipSeed);
  return {
    keys: {
      progress,
      loadouts: mergeLoadouts(src.loadouts, src.loadout, progress),
      tuning: mergeTuning(src.tuning),
      bindings: mergeBindings(src.bindings),
      quality: src.quality === 'low' ? 'low' : 'high',
      frameRate: frameRateOf(src.frameRate),
      volume: mergeVolume(src.volume, src.muted), // 'muted': a save from before the sliders
      lastRun: mergeSummary(src.lastRun),
      strange: src.strange === 'less' ? 'less' : 'full', // "Strange sights"
      ...(src.moves !== undefined && { moves: mergeMoves(src.moves) }), // what the mouse did that no hand does; older saves have none
      communed: src.communed === true, // been through Communion once: the next opens sooner
    },
  };
}
