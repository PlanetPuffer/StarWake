## An enemy's ground defences hold up longer, its shield generators do not (tougher-ground)

On a planet in a run at sector 6 or later, where they harden in full (none of it up to sector 3). Nothing here was looked at in a browser while it was built.

- [ ] Dive at a flak gun, a battery and an airfield and hold the trigger: each hit should glow orange where it lands, and none should go in one or two shots of a fully upgraded ship's rail driver.
- [ ] Is the glow plain on things this small, and not so big that it hides them?
- [ ] Break a shield generator: its shield, once gone, stays gone. Then fire steadily at a standing dome instead: it should give way in seconds.
- [ ] Your own base under attack: its guns, generators and dome are as stout as before.
- [ ] The guide: a ground defence's page says it gives way more slowly from sector 4; the generator's says nothing of it.

Measured (`tests/tools/grounddefence.mjs`, a pilot held still with perfect aim), sector 8, hits that landed / seconds on the trigger, before -> now:

| | fully upgraded, rail driver | half upgraded, pulse gun | new ship, pulse gun |
|---|---|---|---|
| field gun, point defence | 2/0.5 -> 5/1.7 | 11/1.3 -> 19/2.0 | 16/2.2 -> 16/2.2 |
| flak, radar, flak battery | 2/0.5 -> 5/1.7 | 12 to 13/1.5 -> 19/2.0 | 18 to 19/2.6 -> the same |
| pop-up | 4/1.3 -> 5/1.7 | 14/1.6 -> 19/2.0 | 15/2.1 -> 18/2.5 |
| mortar, smoke gun, battery, repair rig | 2/0.5 -> 5/1.7 | 15 to 16/1.7 -> 19/2.0 | 21 to 23/3.0 -> the same |
| rocket carrier, beam tower | 3/0.9 -> 5 to 6/1.9 | 17 to 18/1.9 -> 20/2.1 | 25 to 26/3.6 -> the same |
| spitter | 2/0.5 -> 4/1.3 | 13/1.5 -> 21/2.2 | 19/2.6 -> the same |
| egg sac | 3/0.9 -> 5/1.7 | 26/2.6 -> 37/3.7 | 38/5.0 -> the same |
| hive | 3/0.9 -> 5/1.7 | 26/2.6 -> 37/3.7 | 38/5.0 -> the same |
| airfield | 5/1.7 -> 6/2.1 | 38/3.8 -> the same | 43/4.6 -> the same |
| shield generator | 8/2.9 -> 4/1.3 | 47/4.6 -> 27/2.8 | 69/8.9 -> 39/5.1 |
| its dome, by steady fire | 6/2.1 -> 4/1.3 | 83/8.0 -> 33/3.3 | never -> 68/8.7 |

Whole planets flown by the average hand (`surfacefight.mjs --gear half|full`, six kinds of world, four seeds each), before -> now, middle seconds: half upgraded 98 -> 75, 114 -> 102 and 124 -> 99 at sectors 5, 8 and 12; fully upgraded
54 -> 54, 54 -> 65 and 80 -> 75. Every one was cleared both times. Middle harm taken by a full ship: 227 -> 192, 123 -> 224, 193 -> 277; by a half-upgraded one less at all three. The full ship's longer fights and greater harm are meant: these defences fell too easily. Few flights a cell, so a figure may be a tenth off.

The attacks on Cairn go step for step as on `tougher-ships` (`simtrace.mjs`, 18 fights, one seed). A front line (`warfight.mjs`, sector 8, desert, six seeds) is the same where you sit idle; where you fight, 6 won of 6 -> 5 of 6, the ground won in 4:26 -> 4:34.
