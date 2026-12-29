# The Bloom's middle-sized flyers, second round (December 2026)

Mockups only. This takes the place of what the README here says of `sky.js` and `sheet-4`: the cradle is gone (the pods come down and dig in by themselves), the
shutter has been given something to do, and the owner turned down a splitter ("just something that fills the role of a med size ship"), so the third is a plain
fighting ship. After "too mechy and less creature like now", all three are grown rather than built: lapping plates with pointed lips and hooks, light burning
from under them, dark cords within, an eye that follows you, shells that rise and settle. None needs a ground under it.

- The shutter gets between your guns and those it guards, soaks up what is fired at it, glows, and when full opens and throws it all back; its eye is then bare for three seconds.
- The striker draws apart, shows its line, and fires one great shot along it.
- The gunner holds off your side and fires bursts from three guns that swing. Nothing covers its belly and its left side.

`sky.js` draws them, `flyers-sheet.js` their sheet (`flyers-sheet.jpg`), `flight.js` what the films move by. The film is in two halves, for a round has one place:
`npm run round -- docs/mockups/bloom-army/flyers-space.js <out> --film`, the same with `flyers-ground.js`, the two joined with ffmpeg, then
`node docs/mockups/bloom-army/flyers-sound.mjs <joined.mp4> <out.mp4>`. The film itself is not in the repository.
