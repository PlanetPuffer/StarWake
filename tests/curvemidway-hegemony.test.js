// The squadron bands with ships bought from your capital's bay while a wave is in the field, flying for the Hegemony (see squadbands.js midwayBands).
import { midwayBands } from './squadbands.js';

midwayBands('hegemony', { every: process.env.EVERY_MIDWAY === '1' });
