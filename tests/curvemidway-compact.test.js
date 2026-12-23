// The squadron bands with ships bought from your capital's bay once the waves have begun, flying for the Compact (see squadbands.js midwayBands).
import { midwayBands } from './squadbands.js';

midwayBands('compact', { every: process.env.EVERY_MIDWAY === '1' });
