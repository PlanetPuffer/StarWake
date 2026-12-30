# The Garage's vehicles in a fight (row 19, second half): what is done, and what the balance needs

Design: `docs/superpowers/specs/2026-12-26-ground-war-design.md` §13d, §13e, and its Built part "Row 19, its second half". On sale with this branch.

## How it goes

- `src/sim/garagefight.js` is all of it: who is where (`in out post home bay along parked down`), what each wants (a wish is laid a piece a step, then sent once its way
  meets nobody's), the bay, the wrecks, the gate and the lift. `basefight.js` makes it, steps it, tells it which side and hands its record on; `baseboth.js` keeps that record while you are above.
- Each is a ship of the sim's from `world.js` `own(...)`, `ofGarage`, driven by a mind of `vehicles.js` that never drives (`mute`): only its guns are used. Its weight is in three tables of `garagefight.js`:
  `FIRE` (its harm to what is on the ground, times its kind's), `AIR` (to what flies), `STOUT` (its hull, times its kind's). **These are the numbers to turn.**
- Drawn: `render/actors.js` draws the ship; `render/base/driving.js` `fight()` hides the parked mesh and shows it again as the wreck.

## The balance

The weight is settled; its figures are in the spec's Built part. To measure it again: `npm run -s remote -- basefight --branch <b> -- --hands away --bases full --sizes siege --sectors 8,12 --seeds 101-172 --plus none,garage:light,garage:mixed,garage:heavy` (a set each for more
machines; `light`: six light ones, `mixed`: a shield carrier and four, `heavy`: three; Garage, bay and vehicles at III; tests/basefightkit.js `GARAGE_LOADS`; `garage:empty`: the building by itself). 48 fights a figure move by one or two of 24 by chance: take 96 or more.
Turn `STOUT` first; a new weight changes what is lost, so `WEARS` (`garagealone.js`) and `FLOWN` (`tests/garagealone.test.js`) go with it.

**Close over the meadow a frame is near the limit without any vehicle:** `gpuframe --scenes garagepost` is 11.9 to 12.5 ms on High, and 11.8 with them taken out of the picture; 3.2 on Low.

## Traps

- Nothing of a base without a Garage may change: `node tests/tools/simtrace.mjs <checkout of main> Cairn --seeds 1`.
- One traffic clock for all: when one must wait they all wait, so ways laid clear of each other stay clear. Do not give one a pace of its own.
- Below again after a crossing, with the Garage broken, those that live raise no dust and are not heard driving: `driving.js` has no parked mesh of theirs to keep it by.
- The sim's `standing` list is emptied when an attack is won: ask the stand itself whether it stands.
