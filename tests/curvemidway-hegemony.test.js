// The squadron bands with ships bought from your capital's bay once the waves have begun, flying for the Hegemony (see squadbands.js midwayBands).
import { midwayBands } from './squadbands.js';

midwayBands('hegemony', { every: process.env.EVERY_MIDWAY === '1' });
