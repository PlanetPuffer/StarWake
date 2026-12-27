# Cairn's defending ships (PR 9)

The home-planet design's §2 (ships, prices, fire), §4 (limits), §5 (skipped attacks), §12 (this PR).

1. Berths and ways (`gen/baseberths.js`): where each of sixteen stands, wherever the Hangar is; the way to the strip, off it, home to it and back, clear of all that can stand there.
2. The roster (`sim/baseships.js`): eight up, the rest in turn; one at a time on the strip's end; hurt, home, mended; shot down, broken, or once sent up again by the Medical bay.
3. The look (`render/base/parked.js`): all that stand in two draws, one up left out; lamps for the level, burnt ones with smoke, scaffolding while mended.
4. A skipped attack (`sim/baseattack.js`): the best eight guard, and break three times as readily, never more than half of what does.
5. The shop (`ui/basemodel.js`, `ui/basemap.js`): one place for them on the map, those owned, those on sale with what they hit, a page each.
6. Bands (`tests/tools/basefight.mjs`), frame cost, film, review.
