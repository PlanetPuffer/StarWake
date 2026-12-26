// The four for the drawing check: node tests/tools/modelcheck.mjs --from docs/mockups/capital-look/talons/models.js
import { TALONS } from './designs.js';

export const MODELS = Object.values(TALONS).map((design) => ({ name: design.id, warship: design }));
