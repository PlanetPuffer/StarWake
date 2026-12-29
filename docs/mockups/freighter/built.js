// The two freighters as they are built, in both navies' paint and shot up: `node scripts/studio/draw.mjs docs/mockups/freighter/built.js <out>`.
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';

export const MODELS = ALL.filter((m) => m.show?.kind === 'freighter');
export const CONTACT = 'The freighters as built';
