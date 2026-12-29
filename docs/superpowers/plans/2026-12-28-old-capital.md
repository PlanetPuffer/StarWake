# Your old capital ship, met as an enemy (the capital tab's design, PR 4)

1. `capitalstate.js`: `foesOf(progress)` (what was bought for each navy's ship you flew for; the campaign's scars), `meetShip(cap, foes)` (the
   look and "its crew know you", no number), `scarsAfter(scars, sim)`, `mergeScars`.
2. `campaign.js` keeps `scars`, `progress.js` `chooseSide` drops them, `run.js` carries `foes` and folds each sector's scars in, `world.js` hands
   it to the rival's ship in a battle and a raid. Test: a fight with and without it is the same to the last bit.
3. `voices/rivals.js` `capitalKnows`, `voices/onair.js`: one line as it arrives.
4. `ui/capitalmodel.js` `leftLine`, on the side screen's cards.
5. `render/capitallook.js`: what would be out round it, laid up on its hull, and its own upgrades; `render/capitalscars.js` with `breach.js`: the
   burns, in the hull's own shader. Test: draws the same, clear of the bays and of the parts that work.
6. Pictures (`old-capital`), `gpuframe`, `simtrace`, film, sheet.
