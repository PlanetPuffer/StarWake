# The front line that is won and lost (row 5 of the ground war, first half)

Spec: `docs/superpowers/specs/2026-12-26-ground-war-design.md`, sections 3, 3b, 3d, 4, 6, 10. Behind the debug key (`groundWar()`); dealing it into runs, pay and the map are the second half.

1. **Forces** (`src/sim/warforces.js`): how many squads by role and sector, in which waves, of which kinds; a wave clock an army over `waves.js`. The endless squads of `groundwar.js` go; the tests that want an army without end hand it one (`tests/groundwarkit.js` `ENDLESS`).
2. **The end** (`src/sim/warend.js`): what each thing of theirs is worth, who broke it, and won, lost or both spent. After it the losers drive back, nobody on the ground fires or can be shot, and the gate opens over your end.
3. **The walker** sets out with their third wave, or as two places are lost.
4. **The wing**: one mark on the ship (`forWing`), asked by `wing.js` `fair` and `world.js` `enemyFoe`.
5. **Dropships** (`src/sim/wardrops.js`): both sides', behind the foremost place, flown by `dropships.js`.
6. **What is told**: the comms (`src/sim/warwords.js`, one line in 8 s), five marks at the top, the line on the radar, the horn.
7. **Pilots** (`tests/warpilots.js`, `tests/tools/warfight.mjs`) that measure section 10's table; the limits held in `tests/frontbands.test.js`.

## The numbers, 29 December: what each does, and what was found

- **Length comes from how many stand there at once, not from how many squads there are or how hard they are hit.** With two squads a side at the start a battle was over in 2:20 to 3:40 whatever `FIRE.spotted` was (4, 2.7: the same); a push was won before their second wave had come. Three squads a side at the start (nine of the twelve vehicles there may be), a minute a wave and 12 to 20 s of breath: 3:10 to 4:50.
- **A pilot who only bombs stands lost every battle in which theirs took the middle place first.** He had broken both posts behind it, and it counted for nothing, as that place has no guns of its own to be opened by. The way to a place is opened by the first post of theirs from there on (`postAt`, groundwar.js). At push 5, 24 battles: 58% before, 100% after, with `FIRE.opened` at 6.5; so that came down to 4.5.
- **A battle nobody comes to and that never ends** was the last few of both armies, minutes apart and slow to meet. With nobody to come on either side what one hits the other for counts three times (`LAST_ONES`). One in 640 had no end at all: your army gone, their last tank drove past your last bunker 275 aside, its reach 200, wrecks and trenches between, and came back the same way each time (push 12, seed 39, no walker). So with nobody to come, two minutes with nothing broken and no place taken end it by the count of both spent (`DRY.still`).
- Knobs: `SQUADS` 12 of theirs and 10 of yours in an attack and a push; `PACE` 60 s, breath 12 to 20; `FIRE` spotted 2, opened 4.5, yours 1.5, theirs 1.6; `POSTS` 2.5, 1.9, 1.4, 1.2; `HITS_YOU` 1, 0.6, 0.5, 0.45; `OPENED` 22, `MORE` 2; `LAST_ONES` 3.
- What to turn: length, `SQUADS` and `PACE`; only stands, `FIRE.opened` and `MORE`; only vehicles, `HITS_YOU` (they lose only by being shot down).

## Measured, 29 December (warfight, 40 battles a row, seeds 1 to 40, commit a1817ef; won / middle length won / the army's share)

| | weak | average | good | only stands | only vehicles | only fliers | over 300 | staying out: won, lost in | the same, no walker |
|---|---|---|---|---|---|---|---|---|---|
| attack 3 | 82.5% 5:13 57% | 97.5% 4:18 47% | 100% 3:07 28% | 80% 5:44 73% | 70% 7:13 30% | 100% 5:55 70% | 97.5% 5:27 57% | 0%, 7:27 | 0%, 7:27 |
| attack 5 | 85% 5:46 58% | 85% 4:54 47% | 95% 3:17 31% | 67.5% 7:09 75% | 77.5% 6:35 32% | 90% 6:14 85% | 100% 6:02 51% | 0%, 6:00 | 0%, 7:32 |
| attack 8 | 75% 4:47 71% | 95% 4:33 61% | 97.5% 3:28 44% | 85% 5:12 74% | 92.5% 5:59 37% | 95% 5:19 88% | 100% 4:49 61% | 0%, 5:39 | 12.5%, 6:19 |
| attack 12 | 82.5% 4:44 71% | 90% 4:30 63% | 97.5% 3:37 45% | 90% 4:47 73% | 82.5% 5:37 39% | 92.5% 5:33 89% | 100% 4:44 62% | 0%, 5:37 | 15%, 6:19 |
| push 3 | 85% 4:18 62% | 97.5% 3:27 51% | 100% 1:52 29% | 77.5% 4:58 84% | 65% 5:37 22% | 100% 4:08 71% | 97.5% 4:54 59% | 0%, 9:44 | 0%, 9:44 |
| push 5 | 77.5% 5:02 65% | 87.5% 4:03 51% | 100% 1:55 32% | 67.5% 5:22 79% | 80% 5:26 24% | 92.5% 5:04 87% | 100% 5:13 55% | 0%, 7:03 | 5%, 9:10 |
| push 8 | 85% 4:12 73% | 97.5% 4:03 65% | 100% 2:57 46% | 85% 4:06 80% | 82.5% 4:46 31% | 92.5% 4:26 88% | 100% 4:26 67% | 0%, 6:38 | 12.5%, 7:28 |
| push 12 | 90% 4:22 76% | 97.5% 3:49 65% | 100% 3:01 47% | 90% 4:00 81% | 85% 5:06 32% | 92.5% 4:37 90% | 100% 4:19 67% | 2.5%, 6:25 | 5%, 7:50 |

- That commit had no `DRY.still` yet. With it the 347 battles long enough to be touched by it (over 6:40 flown, over 8:00 not) were flown again: all 156 flown ones to the same second, 6 of 191 nobody flew ended sooner (one of them won before, now lost; the one without an end lost at 10:25). The longest of all is 13:14.
- Holds: weak 60 (75 to 90), average 80 and at most 95 over all (299 of 320, 93%; 97.5% in four rows), good 93 (95 to 100), only stands 65 (67 to 90), only vehicles 65 (65 to 92), only fliers 60 (90 to 100), over 300 65 (97 to 100), 8 minutes at the most.
- **Does not:** the average's length is under 4:00 in two rows of a push (3:27 at sector 3, 3:49 at 12; 4:03 to 4:54 in the rest). The army's share is over half where the average fights at 8 and 12 (61 to 65%) and 51% in a push at 3 and 5. Without a walker, which only happens at 3 in the game, staying out wins 12 to 15% at 8 and 12 (3% of all 640 battles nobody flew). Such a battle is lost in 5:37 to 9:44 where 3 to 7 minutes are wanted. Closest to its limit: only vehicles in a push at 3 (26 of 40), only stands at 5 (27 of 40).

A defence was not tuned, and is over too soon: an average pilot won 32 of 32 in 1:36 to 3:18 (8 battles a sector, before the way was opened by the post behind): theirs have one post, and breaking it is enough. Twelve squads of theirs in place of 8 to 11 made it no longer.
