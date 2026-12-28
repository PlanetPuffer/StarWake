# The planets' shadows (step 2 of docs/mockups/planets-touch-up/README.md)

1. `groundshade.js`: the land's heights from above, in tiles that wrap round; how high the shadow reaches over each place, walked out
   toward the sun once a tile; one look a pixel. Tiles drawn as chunks are made, a few a frame. Tests first on a renderer that notes calls.
2. Worn by the ground, its props, the loose things, the paving, the roads and the sea. Not by ships, targets and buildings.
3. `shadowcasters.js`: site buildings and still targets into the heights; your ship's outline; walkers and vehicles as thick lines.
4. The light in the shade (`relief.js`): from the sky and from the sunlit land, by each stone's own lean.
5. Measure: `framesplit` and `gpuframe` before and after, the redrawing alone, `planetload`; stop over 1 ms.
6. A film and a sheet before beside after; the README's Built part; review.
