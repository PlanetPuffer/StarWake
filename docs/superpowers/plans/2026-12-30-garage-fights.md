# The Garage's vehicles in a fight (row 19, second half): what is done, and what the balance needs

Design: `docs/superpowers/specs/2026-12-26-ground-war-design.md` §13d, §13e, and its Built part "Row 19, its second half". Not on sale: `GARAGE_SALE` stays shut.

## How it goes

- `src/sim/garagefight.js` is all of it: who is where (`in out post home bay along parked down`), what each wants (a wish is laid a piece a step, then sent once its way
  meets nobody's), the bay, the wrecks, the gate and the lift. `basefight.js` makes it, steps it, tells it which side and hands its record on; `baseboth.js` keeps that record while you are above.
- Each is a ship of the sim's from `world.js` `own(...)`, `ofGarage`, driven by a mind of `vehicles.js` that never drives (`mute`): only its guns are used. Its weight is in three tables of `garagefight.js`:
  `FIRE` (its harm to what is on the ground, times its kind's), `AIR` (to what flies), `STOUT` (its hull, times its kind's). **These are the numbers to turn.**
- Drawn: `render/actors.js` draws the ship; `render/base/driving.js` `fight()` hides the parked mesh and shows it again as the wreck.

## Measured, before any balancing

`npm run -s remote -- basefight --branch <b> -- --hands away --bases full --sizes assault,siege --sectors 8 --seeds 1-24 --plus none,garage:light,garage:mixed,garage:heavy`
(`light`: six light ones, `mixed`: a shield carrier and four, `heavy`: three; Garage, bay and vehicles at III; tests/basefightkit.js `GARAGE_LOADS`). Wins of 24 at sector 8, with nobody flying (`away`) and
the average pilot:

| Base, attack | No Garage | Six light | Shield carrier and four | Three heavy |
|---|---|---|---|---|
| Full, assault, away | 20 | 23 | 21 | 20 |
| Full, siege, away | 8 | **21** | **18** | **17** |
| Usual, assault, away | 0 | 0 | 0 | 0 |
| Usual, siege, away | 0 | 0 | 0 | 0 |
| Usual, assault, average pilot | 24 | 24 | 23 | 24 |
| Usual, siege, average pilot | 23 | 23 | 24 | 24 |
| Full, both, average pilot | 24, 24 | 24, 24 | 24, 24 | 24, 24 |

- **Too strong for the siege:** 17 to 21 where the owner's rule is 10 to 14. (The full base without a Garage has 8 here, at one sector over these seeds; the limits' own tests are over other fights.)
- **Too seldom hurt:** 0 to 0.4 of them lost a fight, 0 to 0.6 quick repairs used, no timed one at all. The bay decides nothing as it is: `STOUT` down, or more of theirs going for them, before `FIRE`.
- **On the usual base with nobody flying the tower falls sooner with them** (167 to 187 s in an assault, 212 without; 187 to 202 in a siege, 224 without), though fewer things break (2.7 to 3.6, 6.3 without) and more of the attack is destroyed (28 to
  35%, 24 without). Why is not found out. To look at first: whether the next wave comes sooner as a wave is cleared sooner (`waves.js`), and whether what no longer breaks a gun goes for the tower instead.

## Left for the balance

1. **The weight** (the table above is from before the balancing, the newer one is in the spec): with everything bought sieges are to be 10 to 14 of 24 and assaults 18 to 20, 20 to 22 with satellite IV. `STOUT` is the first to turn (few are lost yet), then `HARRIES`; their fire is
   already small, and much of what they bring is what they draw off the tower. `garage:empty` measures the building by itself. Measure 48 fights a cell or more: 24 move two or three by chance.
2. **The base's limits** with `EVERYTHING` are not run yet.
3. A stalker crippled by a vehicle burns out with no source, so its dropship goes straight for the tower.
4. **Close over the meadow a frame is near the limit without any vehicle:** `gpuframe --scenes garagepost` is 11.9 to 12.5 ms on High, and 11.8 with them taken out of the picture; 3.2 on Low.

## Traps

- Nothing of a base without a Garage may change: `node tests/tools/simtrace.mjs <checkout of main> Cairn --seeds 1`.
- One traffic clock for all: when one must wait they all wait, so ways laid clear of each other stay clear. Do not give one a pace of its own.
- Below again after a crossing, with the Garage broken, those that live raise no dust and are not heard driving: `driving.js` has no parked mesh of theirs to keep it by.
- The sim's `standing` list is emptied when an attack is won: ask the stand itself whether it stands.
