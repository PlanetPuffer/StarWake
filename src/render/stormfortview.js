// How a Storm Fort's fittings stand (docs/superpowers/specs/2026-12-25-storm-fort-design.md), for warshipview.js: what its
// coils, furnace and rim glow, from the sim's.
const REST = 0.16; // its lamps glow so much at rest

/** The Storm Fort's `fittings` (warship.js, by name) this frame, and those of its parts, `rows` (warshipview.js). */
export function poseStormfort(fittings, rows) {
  for (const { part, state } of rows) if (part.role === 'stormcoil') state.heat = part.alive ? REST : 0;
  fittings.furnace.heat = fittings.rim.heat = REST;
}
