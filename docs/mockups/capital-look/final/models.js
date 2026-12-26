// The final capitals for the drawing check: node tests/tools/modelcheck.mjs --from docs/mockups/capital-look/final/models.js
import { DESIGNS } from './designs.js';

export const MODELS = Object.values(DESIGNS).map((design) => ({ name: design.id, warship: design }));
