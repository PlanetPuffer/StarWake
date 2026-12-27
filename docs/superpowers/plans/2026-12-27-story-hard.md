# Plan: the first three story missions made hard

The owner, 27 December: "For the story missions We can make it hard. This is the story mode and it shouldn't be a simple match."

**Targets**, wins of 20 alone, average / good / weak pilot: first beacon 12-14 / 17 up / 4-7, living hull 10-12 / 16 up / 3-6, standoff
8-10 / 15 up / 2-4. With three mates no easier than alone by more than 3 in 20. Doing nothing or flying off loses.

1. One tool for all three, `tests/tools/storyfight.mjs`, on `tests/storykit.js`; what main does now, measured.
2. `sim/storystrikes.js`: strikes written out and not drawn; some of each hunt you, the rest are sent at what you guard; one hit turns on you for
   four seconds in every eight at most. Tests in `tests/storystrikes.test.js`.
3. The first beacon: five strikes, two of them with the reactor in play, which stops under fire.
4. The living hull: the Reaver half way, a wound cut open again, two gunboats at the end.
5. The standoff: a strike more, at you; a frigate for each ship.
6. Numbers set on some fights and reported on others; ordinary sectors the same by `simtrace`; the targets held by `tests/storyhard.test.js`.
