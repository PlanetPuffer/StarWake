// New dropships for the two navies, three directions drawn rough for the owner to choose from (26 December 2026).
// The owner's words: "The drop ships look kinda bad too. Can we enhance it?"; of the first ground vehicles, "The tank
// looks so plain boring. Can't we strap a turret on it? They all look kinda boring."
//   1 Claws: a high spine, its load held outside in great arms that become its legs.
//   2 Jaws:  one armoured hull that is all hold; the nose opens and a ramp comes down.
//   3 Rafts: two hulls with an open deck between them, winched to the ground.
// The builder's pick: Jaws for the Hegemony, Claws for the Compact, so that the two navies are told apart by outline alone.
// They are 69 to 89 long (today's 39): three of the vehicles in a row are some 55 long, their barrels in. Rough still: few
// panels and no wear, no marks for where each may be shot off, the Hegemony's engines graze its arms' elbows as they tilt.
// The owner, 26 December, of these: "Jaws for hegemony. For the compact dropship, Can we combine the compact jaws (the rings
// of propellers) with the raft of hegemony?" So mix.js: the Hegemony raft's two heavy hulls, girder roof with guns and
// winched deck, on the jaws' ringed fans, in the Compact's make, two ways:
//   A: the fans stand outside the hulls on short arms, as on the jaws; two guns abreast on the roof.
//   B: they are built in: the great pair in openings in the roof's back corners, the small pair in wells through the bows; the
//      roof stands on two legs of its own behind; two guns in line. One broad square.
// The builder's pick of the two: A, for its rings show from every side; B's lie half hidden in the roof once it has landed.
// Their stalker is H, "four blade legs", the owner's choice (cargo/walkers.js, legs.js: copied from vehicle-look, round 3).
// Pictures: draw.mjs (dropships.jpg; `mix` for mix.jpg); film: film.mjs (`--mix` for these two); the check: node tests/tools/modelcheck.mjs --from docs/mockups/dropship-look/design.js
// Its load (cargo/) is the second round of vehicles, copied from branch vehicle-look: D the Hegemony's, E the Compact's.
import { HANG, claw } from './claws.js';
import { FLOOR, jaw } from './jaws.js';
import { mix } from './mix.js';
import { DECK, LIFT, raft } from './rafts.js';
import { ease, dials } from './parts.js';
import { walker } from './cargo/walkers.js';
import { CHARGE, MODELS as VEHICLES, PAINT } from './cargo/design.js';

export { CHARGE, PAINT };
export const WAYS = { claw, jaw, raft }, NAVIES = ['hegemony', 'compact'];
/** The Compact's own, mixed of its jaws' fans and the Hegemony's raft: A's fans stand outside its hulls, B's are built in. */
export const MIXES = ['mixA', 'mixB'];
const LINE = [-18.5, -1.5, 15.5], ABREAST = [-13.4, 0, 13.4];
const DECKED = { spots: ABREAST.map((x) => [x, DECK, 0]), one: [0, DECK, 0], up: (s) => LIFT * (1 - ease(dials(s).open, 0, 0.85)) };
/** Where its load stands in it when landed ([x, y, z] each; `one`: a stalker, alone), and how far over that it rides now. */
export const LOAD = {
  claw: { spots: LINE.map((z) => [0, 0, z]), one: [0, 0, 0], up: (s) => HANG * (1 - ease(dials(s).open, 0.4, 1)) },
  jaw: { spots: LINE.map((z) => [0, FLOOR, z + 1.5]), one: [0, FLOOR, -4], up: () => 0 },
  raft: DECKED, mixA: { ...DECKED, spots: [[-11.7, DECK, 0], [0, DECK, 2.5], [11.7, DECK, 0]] },
};
LOAD.mixB = LOAD.mixA;
const ship = (way, side, draw) => ({
  name: `${way} ${side} ship`, draw, palette: PAINT[side], unit: 1, ground: 0,
  travel: { act: [0, 1], turretYaw: [-1.2, 1.2], turretPitch: [0, 0.8], turretKick: [0, 1] }, poses: { Flying: { act: 0 }, Landed: { act: 1 } },
});
export const SHIPS = [...Object.entries(WAYS).flatMap(([way, draw]) => NAVIES.map((side) => ship(way, side, (k) => draw(k, side)))), ...MIXES.map((way) => ship(way, 'compact', (k) => mix(k, way.slice(-1))))];
/** The Compact's stalker, chosen by the owner (vehicle-look, round 3, H), drawn `RIGS.H.size` of its own units. */
const STALKER = { name: 'H compact stalker', draw: (k) => walker(k, 'H'), palette: PAINT.compact, unit: 1, ground: 0 };
export const MODELS = [...SHIPS, ...VEHICLES, STALKER];
