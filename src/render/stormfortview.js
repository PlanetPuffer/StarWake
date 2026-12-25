// How a Storm Fort's fittings stand (docs/superpowers/specs/2026-12-25-storm-fort-design.md), for warshipview.js: what its
// coils, furnace and rim glow, from the sim's.
const REST = 0.16; // its lamps glow so much at rest

/** `fittings` (warship.js, by name) of the Storm Fort `host` this frame. */
export function poseStormfort(host, fittings) {
  host.parts.forEach((part, i) => { if (part.role === 'stormcoil') fittings[`coil-${i + 1}`].heat = part.alive ? REST : 0; });
  fittings.furnace.heat = fittings.rim.heat = REST;
}
