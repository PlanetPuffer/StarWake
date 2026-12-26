// The Organ as it was drawn for the owner (docs/superpowers/specs/2026-12-25-organ-design.md), a fort that throws blasts of
// sound: its parts, its guards and its waves. The game's own is src/gen/warships/organ.js; its later pieces come from here.
// Sheets and checks:  node scripts/studio/draw.mjs docs/mockups/wave-fort/design.js <out dir> --no-films
// Its pictures: node docs/mockups/wave-fort/organ-pictures.mjs <out dir>    its film: .../organ-film.mjs <out dir>
import { ORGAN } from './organ-parts.js';
import { organFort, guard, lone, anvilJets, burst } from './organ-rig.js';
import { UNIT, GUARD } from './organ-layout.js';
import { blasts, blastMeshes, radiusAt } from './organ-waves.js';
import { sketch } from './shots.js';

export const MODELS = ORGAN;

if (typeof window !== 'undefined') window.waveFort = { ...sketch, organFort, guard, lone, anvilJets, burst, UNIT, GUARD, blasts, blastMeshes, radiusAt };
