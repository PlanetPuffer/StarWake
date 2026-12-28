# Cairn's outposts, level I (row D of the port, outposts and life design)

1. `gen/baseplan.js`: `OUTPOSTS` and the four hills. `baseplan.test.js`: level, foot clear, no land over 265 along a strip.
2. `sim/base.js`: `posts`, keys `postwest`.. `postsouth`, one price (levels II to IV are added with their guns and ships, by PR E). `base.test.js`-like tests in `baseposts.test.js`.
3. `sim/baseattack.js`: `fight.posts` on a fork of its own, `POST_BREAKS`, one of what a skipped attack breaks. `basepacekit.js` counts them.
4. `sim/baseposts.js`: which is gone for, its raid, landings told sooner, the shield, how it ended; asked by `basefight.js` and `groundfliers.js`. Stands of another height, the tops, the glides.
5. `world.js`: a group that comes at a place, a shell that bursts on an outpost; words, sounds, the radar's pin.
6. The map and its card; the take-off's edge and what it keeps clear of.
7. The look: `render/base/outpost.js`, its lamps, its craft in the traffic, burnt; pictures, `gpuframe`.
8. Bands, pay, `simtrace`, `baseperf`; the film; the review.

"The second lot of dropships" (the design's words, from before the waves): the raid at an outpost is due from the first dropship of an attack's second wave, and, where a raid has one wave alone, from its second dropship.
