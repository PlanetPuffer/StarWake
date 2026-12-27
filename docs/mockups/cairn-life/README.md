# Cairn brought to life: the port, the town's movement, day and night

The drawings ran on the branch `cairn-life-look`, over a trial of the passing day. What moves is in the game since
(`src/render/base/`: `life.js`, `movers.js`, `craft.js`, `cliff.js`, `air.js`), with other ways for the carts; the port and the outposts are not yet.

A design round over the real game. Nothing in `src` reads this folder. The owner's answer of 26 December is in it: one port, the
harbour in the rock with curved piers from level 3; carts on the roads, no people walking the streets; day and night.

- `port.js` the trade port, five levels; `outpost.js`, `cliff.js`, `town.js`, `air.js` the rest; `craft.js` ships and carts;
  `movers.js` all that moves, in one draw; `page.js` the page they are seen in.
- `node docs/mockups/cairn-life/draw.mjs <out> [port] [reacts] [places] [hours]`: the sheets.
- `node docs/mockups/cairn-life/open.mjs`, then `npm run film -- docs/mockups/cairn-life/film-scenes.mjs <out> --html dist/cairn-life.html`: the film.
- `check.mjs` what each part costs in triangles; `price.mjs` what a passing day costs a frame; `night.mjs` the same moments of a
  fight at four hours, and how far the enemy stands out in each.

The trial of the passing day itself is in `src`, in its own commit: `src/gen/homesystem.js` (the system Cairn lies in, written down
once, and the sun's way at an hour), `src/render/base/hours.js` (the light at an hour), `src/render/base/daylight.js` (its shadows).
