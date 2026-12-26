// New dropships for the two navies, three directions drawn rough for the owner to choose from (26 December 2026).
// The owner's words: "The drop ships look kinda bad too. Can we enhance it?"; of the first ground vehicles, "The tank
// looks so plain boring. Can't we strap a turret on it? They all look kinda boring."
//   1 Claws: a high spine, its load held outside in great arms that become its legs.
//   2 Jaws:  one armoured hull that is all hold; the nose opens and a ramp comes down.
//   3 Rafts: two hulls with an open deck between them, winched to the ground.
// The builder's pick: Jaws for the Hegemony, Claws for the Compact, so that the two navies are told apart by outline alone.
// They are 69 to 89 long (today's 39): three of the vehicles in a row are some 55 long, their barrels in. Rough still: few
// panels and no wear, no marks for where each may be shot off, the Hegemony's engines graze its arms' elbows as they tilt.
// Pictures: draw.mjs (dropships.jpg); film: film.mjs; the check: node tests/tools/modelcheck.mjs --from docs/mockups/dropship-look/design.js
// Its load (cargo/) is the second round of vehicles, copied from branch vehicle-look: D the Hegemony's, E the Compact's.
import { HANG, claw } from './claws.js';
import { FLOOR, jaw } from './jaws.js';
import { DECK, LIFT, raft } from './rafts.js';
import { ease, dials } from './parts.js';
import { CHARGE, MODELS as VEHICLES, PAINT } from './cargo/design.js';

export { CHARGE, PAINT };
export const WAYS = { claw, jaw, raft }, NAVIES = ['hegemony', 'compact'];
const LINE = [-18.5, -1.5, 15.5], ABREAST = [-13.4, 0, 13.4];
/** Where its load stands in it when landed ([x, y, z] each; `one`: a stalker, alone), and how far over that it rides now. */
export const LOAD = {
  claw: { spots: LINE.map((z) => [0, 0, z]), one: [0, 0, 0], up: (s) => HANG * (1 - ease(dials(s).open, 0.4, 1)) },
  jaw: { spots: LINE.map((z) => [0, FLOOR, z + 1.5]), one: [0, FLOOR, -4], up: () => 0 },
  raft: { spots: ABREAST.map((x) => [x, DECK, 0]), one: [0, DECK, 0], up: (s) => LIFT * (1 - ease(dials(s).open, 0, 0.85)) },
};
export const SHIPS = Object.entries(WAYS).flatMap(([way, draw]) => NAVIES.map((side) => ({
  name: `${way} ${side} ship`, draw: (k) => draw(k, side), palette: PAINT[side], unit: 1, ground: 0,
  travel: { act: [0, 1], turretYaw: [-1.2, 1.2], turretPitch: [0, 0.8], turretKick: [0, 1] }, poses: { Flying: { act: 0 }, Landed: { act: 1 } },
})));
export const MODELS = [...SHIPS, ...VEHICLES];
