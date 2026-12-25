# The Carrier boss: plan (spec 2026-12-24-warship-bosses-design.md, its PRs 2 and 3)

Two stacked PRs, the smaller risk first.

## A. The ship (branch `carrier-boss`)

- `src/gen/warships/carrier.js`: the approved mockup as a warship design in three forms, with its fittings, and the sim's
  plan from the same places (mounts, hull boxes, pieces, flak, flare tubes, reserve hatches).
- Parts: a new role `deckgun` (WARSHIP_PARTS, the sim's turret behaviour), `hangar` as a warship bay.
- Room to arrive, a stately course and turn, forms and numbers in `BOSS_FORMS`, today's fight on them.
- View: `warshipview.js` draws it (flak turned from the sim's mounts, bays rolling open, the fore deck thrown off).
- Delete the old carrier design and what only it used.

## B. The fight and its breaking up (branch `carrier-fight`, from A)

- Strikes off the catapults, bay launches, the bay side turned to you, escorts and keel mines from sector 4, reserve at
  30%, the bridge as weak point, words and encounter entries, per-form numbers, the break-up's pieces.
