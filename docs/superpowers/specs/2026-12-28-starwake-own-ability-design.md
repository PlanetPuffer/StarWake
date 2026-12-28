# The Starwake's own ability, and the ship as a mystery

The owner (28 December 2026): "once we unlock starwake, a unique ability to equip only showing up for Starwake as a user
ability. Also, when Starwake isn't unlocked, it should stay as a mystery ship with question marks." Of the three abilities
offered: "Yeah let's do held breath." Then: "Yes mystery ship is fine. Don't show the name in anyway, can give hint in
other ways." and "Call held breath something else?"

It is called **Starfall**: your shots hang about you like stars, then fall on your target.

## Starfall

1. A press begins it. For 3 seconds the main gun fires by itself, as fast as ever, and at nobody: each shot flies out a
   little way, stops in a loose shell about the ship and hangs there, its point turning to the target as the ship turns. A
   second press, or the 3 seconds, lets go: all of them fall on the target together, bending a little, so a ship flying
   straight is hit and one that breaks hard is mostly missed. With no target, the nearest foe before you; with none, along
   the nose. The shell moves with the ship.
2. Every main gun. One that throws shots keeps its shot, look, kind of harm and rules (the scatter gun's pellets, the
   needle's darts). The beam carbine, the arc caster and the acid sprayer lay motes of their own colour, each with the
   harm a pull of the gun would have done. Secondaries fire as always. Shots that hang hit nothing, and are lost with you.
3. Worth: what 3 seconds of fire would have done, times 1.3. No more over its cycle than any side's best ability, by the
   harness's own measure. At most 48 hang; the harm of the rest is folded into those there.
4. It comes with the ship: no price, no levels, nothing in the Shop. It is one choice beside the flown side's own, and the
   loadout remembers the pick for each side. It carries from orbit to ground. It breaks a cloak as other striking abilities do.
5. Its shots are edged in gold, so they are told from the last boss's red darts of the same name. A breath is drawn in as
   it begins and let go as they fall.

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
- Numbers: 3 s, 40 s cooldown, each shot 1.3 times its own, 48 hang at most.
- The loadout keeps one pick of ability for each side and one for no side (`ABILITY_SEATS`), so the ship carries its own with
  no side flown. It arrives with Starfall fitted in every seat.
- The ship is the only one that may hold it: the arming (`armedLoadout`, `fitsShip`) drops it on any other, whatever a save says.
- A shot that hangs hits nothing; shots still hanging when the run of the ability is cut short (you die, leave, change the
  ability) are lost. Those already falling fly on.
- One whose target is gone before it gets there bends to the next foe before it. A pellet keeps its cone, and shots let go
  along the nose fly straight.
- It breaks a cloak as it begins, as the other striking abilities do.
- Worth (3): measured by `tests/tools/starfall.mjs` with scripted hands. "No more than any side's best ability" is taken as
  the best ability of all three sides in the difficulty model, not each side's own best (the coordinating session's ruling).
  FIGURES
- Won and not yet seen, `voyage.seen` is absent: the next opening of the hangar unveils it and sets it. A save from before
  this shows the lines its chapters have earned, and one that already has the ship sees the unveiling once.
- Computer only.
