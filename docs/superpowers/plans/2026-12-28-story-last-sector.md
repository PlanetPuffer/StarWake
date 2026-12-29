# Chapter 5, step 1: the last sector in a real run

Specs: `2026-12-27-starwake-boss-design.md` ("The ending", "Settled with the owner"), `2026-12-23-starwake-story-design.md` (Part 3).
The Gate and the duel are built; this joins them, and gives the ship. Full tier.

1. **The card** (`storycard.js`): from sector 6 on every second draw, never the only card, not while a boss is owed. The Gate's sky is
   `STARWAKE_SEED`'s, its draws the card's own seed's. Up to three of the squadron. It counts as a boss sector (`run.js bosslessAfter`).
2. **The sector** (`voyageend.js createLastSector`): the Gate stands as you arrive; as it opens your wing leaves; the duel; the road out;
   the gate at the last beacon. Small hooks in `world.js`.
3. **The ship** (`voyage.js tookHome`, `voyageend.js boards`): saved as it stops; flown from the moment you are aboard with the guns,
   shield and modules of the ship you came in, its own ability, and your stock's carry (`landing.js armed`).
4. **The page** (`voyagewords.js ENDINGS`, `ui/endingpage.js`): over the tunnel before the route's cards; kept in the log.
5. **Words**: the ship is ??? till it stops; the Gate in the catalogue.
6. **Tests**: `tests/voyageend.test.js` (card, streams, ship, saves, pages), `tests/lastsector.test.js` (the whole sector by scripted hands).
7. `CHAPTERS_OUT` 5, last.
