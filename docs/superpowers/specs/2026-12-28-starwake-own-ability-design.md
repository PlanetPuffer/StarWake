# The Starwake's own ability, and the ship as a mystery

The owner (28 December 2026): "once we unlock starwake, a unique ability to equip only showing up for Starwake as a user
ability. Also, when Starwake isn't unlocked, it should stay as a mystery ship with question marks." Of the three abilities
offered: "Yeah let's do held breath." Then: "Yes mystery ship is fine. Don't show the name in anyway, can give hint in
other ways." and "Call held breath something else?"

It is called **Starfall**: your shots hang about you like stars, then fall on your target.

## Starfall

1. A press begins it. For 3 seconds the main gun fires by itself, as fast as ever, and at nobody: each shot flies out a
   little way, stops in a loose shell about the ship and hangs there, its point turning to the target as the ship turns. A
   second press, or the 3 seconds, lets go: all of them fall together, bending a little, so a ship flying
   straight is hit and one that breaks hard is mostly missed. Your target is given what ends it, then each other foe before
   you, and the toughest gets what is left; with one foe there, all of it falls on that one. With no target, the nearest foe before you; with none, along
   the nose. The shell moves with the ship.
2. Every main gun. One that throws shots keeps its shot, look, kind of harm and rules (the scatter gun's pellets, the
   needle's darts). The beam carbine, the arc caster and the acid sprayer lay motes of their own colour, each with the
   harm a pull of the gun would have done. Secondaries fire as always. Shots that hang hit nothing, and are lost with you.
3. Worth: each shot does its own harm at level 1 and 1.3 times it at level 5, and besides your target it is let go at foes within 25 degrees of the nose at level 1 and 60 at level 5; each level is worth more than the one before (see "Built"). As
   the prize for the whole story it may stand above the sides' abilities. At most 48 hang; the harm of the rest is folded into those there.
4. It comes with the ship: no price, no levels, nothing in the Shop. It is one choice beside the flown side's own, and the
   loadout remembers the pick for each side. It carries from orbit to ground. It breaks a cloak as other striking abilities do.
5. Its shots are edged in gold, so they are told from the last boss's red darts of the same name. A breath is drawn in as
   it begins and let go as they fall.

## Its levels

The owner (28 December 2026), having seen it: "Yeah starfall looks good. Make it upgradable - increases some time from
3-5? recharge in 45 seconds upgrade able to decreases down to 30?" Then: "Make it 1k,2k,4K, and 8k cost." This replaces
"no price, no levels, nothing in the Shop" in 4.

10. Five levels, even steps: at 1 it hangs 3 s, recharges in 45 s, each shot does its own harm and
    falls on foes within 25 degrees of the nose; at 5, 5 s, 30 s, 1.3 times and 60 degrees. Your own target is reached at any angle.
11. It comes with the ship at level 1, for nothing. Levels 2 to 5 cost 1000, 2000, 4000 and 8000 credits (15,000 in all).
    The level is one for all sides; a save that has the ship already begins at 1.
12. It is sold only to who has the Starwake, unveiled: before that there is no row, price or name of it.
13. Its card in the Shop (the Starwake's Upgrades) and in the Loadout shows the level and what the next one gives.

The coordinating session's rulings: the harm of a hanging shot and how far off the nose a foe may be for it rise with the level too, level 5 staying at the 1.3 and 60 degrees it had, so that
each level is clearly better than the one before (it was 1.3 at every level, and a good hand gained next to nothing by the bought ones). It is the prize for the whole story,
won after the last boss, so the higher levels may be worth more than any side's best ability: see "Built". (A first build
took from each shot as the levels rose, to x1.0 at level 5, which left the bought levels worth little or nothing.)

## The mystery ship

6. Until it is won, the last ship of the Shop's list and of the Loadout's is a mystery: the ship's real outline, all
   black, no detail to be made out from any angle, turning slowly. It reads "???", and so does every figure of it: no price,
   no button. Its name is nowhere: not on the tile, in a tooltip, a label or an id. It is in no rival's or wingman's list
   and in no count of ships owned.
7. Each story chapter finished gives one short line, and lets one more thing of the ship itself come out of the black,
   each small: the gold breath inside; a thin rim of light along one wing; the engines' glow; the two bands of its wake,
   faint, behind it; the seams of its plates. It is read from the save as it is.
8. When it is won, the next time the hangar is opened the black peels away, the name appears and the question marks turn
   into numbers: some 3 seconds, once, ended by any key.
9. Computer only.

## Built (starwake-own)

All of 1 to 9 above. The shell is `src/sim/starfall.js`, the world's part in `world.js` (`hangPrimary`, `stepStarfall`,
`starfall`), the picture of the mystery `src/render/mysteryship.js`, its words `src/ui/mystery.js`.

Rulings:
- Numbers: 3 to 5 s, 45 to 30 s cooldown (the owner's), each shot 1, 1.075, 1.15, 1.225 and 1.3 times its own, foes within 25, 33.75, 42.5,
  51.25 and 60 degrees of the nose (the card shows whole degrees), 48 hang at
  most: past that, the harm of the rest is folded into those there.
- Level prices are a row of their own (`PRICES.storyLevel`), asked for by the item (`prices`).
- Shots still hanging are lost when you go down to a planet, come back up, are caught by a jump trap or land on a
  carrier: the run of the ability ends there and its recharge starts.
- A mirror that turns one of its shots back takes its gold edge and its bend off it.
- A save from before this (no pick kept for no side) has it fitted in every seat left empty.
- The loadout keeps one pick of ability for each side and one for no side (`ABILITY_SEATS`), so the ship carries its own with
  no side flown. It arrives with Starfall fitted in every seat.
- The ship is the only one that may hold it: the arming (`armedLoadout`, `fitsShip`) drops it on any other, whatever a save says.
- A shot that hangs hits nothing; shots still hanging when the run of the ability is cut short (you die, leave, change the
  ability) are lost. Those already falling fly on.
- The fall: a foe's need is what ends it, by the kind of damage, its shield, ward, plates and guards; a weak point that passes
  all it takes to its boss (a bridge, a core) needs what the boss's hull does. The foes are those within `wide` degrees of the nose
  (by level) and in reach, and your target wherever it is, and only what a gun that fires by itself may fire at: never one that asked for quarter, unless it is your target.
- One whose target is gone before it gets there bends to the next foe before it (within 37 degrees of its own flight, at every level, so now and then one outside `wide`) that needs more than is on its way there. A
  pellet keeps its cone, and shots let go along the nose fly straight.
- It breaks a cloak as it begins, as the other striking abilities do.
- Why the levels did not pay at first (measured: `tests/tools/starfall.mjs`). All of a shell fell on one foe, and most foes are
  small: of its harm a foe took 3 to 8%, 54 to 59% found its foe dead already and 31 to 34% was let go at nobody. A longer
  hold only threw more away while the gun was silent. Much of that was the scripted hands' fault: they held to the last
  second whoever was there, and circled a near foe for minutes. They now let go when what hangs is enough, and use the kit's
  hand that runs the last ones down.
- Now a foe takes 43 to 55% of a shell. With 1.3 at every level, what the enemies lose a second beside without it (the mean over nine
  guns, sectors 4, 8 and 12, 48 seeds, a weak hand 32) was x1.14, x1.14, x1.16 at levels 1, 3 and 5 for good hands, x1.30, x1.34, x1.38 for
  average and x1.83, x1.97, x2.00 for weak; the old fall, flown by the same mended hands, x1.06 to 1.08, x1.21 to 1.27 and x1.91 to 2.12.
- Why 45 to 30 s of recharge buys a good hand so little: no fault was found. A sector lasts them two minutes and the first fall is ready as it
  begins, so they let go 3.1 at level 1 and 3.9 at 5, where the clock allows 3.6 and 4.8 (an average hand 4.2 and 5.3, of 5.0 and 6.4); it stands
  ready some 14 to 20 s of a fight, over half of that with their target out of reach. Each fall is worth under 5 s of the gun.
- So the harm rises too, x1 to x1.3, with even steps. That alone moved a good hand little (0.005 +-0.010 from 1 to 3): a shell takes
  110 to 130 from the foes at any harm, all that those before them have. So how far off the nose a foe may stand rises as well, 25 to 60
  degrees, for more foes before a shell finds more to take. What the enemies lose a second now, and the step over the level
  before it, with one standard error (72 seeds good, 48 average, 16 weak):

  | hands | level 1 | level 3 | level 5 | step 1 to 3 | step 3 to 5 |
  |---|---|---|---|---|---|
  | good | x1.121 +-0.012 | x1.147 +-0.013 | x1.189 +-0.011 | 0.026 +-0.010 | 0.043 +-0.010 |
  | average | x1.224 +-0.023 | x1.305 +-0.024 | x1.384 +-0.025 | 0.081 +-0.021 | 0.080 +-0.020 |
  | weak | x1.65 +-0.06 | x1.84 +-0.06 | x2.06 +-0.08 | 0.19 +-0.05 | 0.21 +-0.07 |

  Every step is beyond chance, a good hand's from 1 to 3 the least surely (2.6 standard errors). Level 5 is as it was.
  With 1.3 and 60 degrees at every level, on the Dreadnought an average hand gained x1.17 and x1.22 at 1 and 5, and a hand that always
  holds to the last second x1.30 at every level; neither was flown again.
- The model (`FALL` in `tests/curvekit.js`) is set by the shells' own harm, good and average hands: x1.053, x1.065, x1.083 at 1, 3 and
  5. The flown gain is larger, since a foe gone sooner is one the hands need not turn after, and the model's gun never misses.
  At level 1 it is even with the sides' best (x1.053) and above it from level 2, on purpose; the test holds each level above the one
  before and level 5 at no more than x1.115. (The tool sets the gun alone beside every level in the seconds level 1 would have been
  held, so level 5 reads a little lower than the x1.091 of before, though the ability there is the same.)
- Won and not yet seen, `voyage.seen` is absent: the next opening of the hangar unveils it and sets it. A save from before
  this shows the lines its chapters have earned, and one that already has the ship sees the unveiling once.
- Computer only.
