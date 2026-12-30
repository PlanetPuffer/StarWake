# The Bloom's flyers and its basic soldier, third round (December 2026)

Mockups only. **The flyers were redrawn smaller after this: see `units-sheet-2.jpg` in `README.md`.** The owner, 29 December: "The three bloom airship look way too big. Tone them down a bit." "Make the gunner shoot more relentless. Striker blast is
proximity too." "I like the bell but I don't like the sac look on it. I don't want this unit to be a biped."

**The flyers** (`sky.js`, `flyers-sheet.js`): half as large, 30 to 37 long (`FIT`) where a navy gunboat is 9.4, not the 16 first written here. Redrawn for it: fewer and thicker plates, fewer and stouter
hooks, stubbier guns, a cowl behind each eye. 10,700 to 12,400 triangles each. `flyers-before.jpg` is the second round's three at the same scale (`sky.js` in commit 12967598e).

- The gunner's fire (`battery` in `flight.js`): three twin guns in turn, each a run of 0.85 s at fifteen shots a second, the next begun before the last is done, a breath of 0.2 s
  every 3.6 s. It turns to keep all three on you. Nothing covers its belly and its left side, as before.
- The striker's shot (`strike`): its line warns for a second and a half as before, now with rings along it as wide as the blast. It goes off where it passes nearest to you or a wingman, if that
  is within its reach (`REACH`, 18): a round ball of light out to that reach and no further.
- The shutter as it was.

**The soldier, the bell** (`bells.js`, `bell-sheet.js`, `bell-crowd.js`): what read as a sac was the neck its top was tied in and the glowing bulb inside. Now a hard dome of thick staves, a flared rim
with a lit trough round it, three plates wound shut at the crown. No part hangs, swells or swings. Some 6 high beside a tank's 9. Three ways of standing, each foot on the ground as it lies there:

1. On three legs, one ahead and two behind, one foot at a time. 2,492 triangles, 20 parts of 12 shapes. From some sides two of the legs stand in line and its outline shows only two.
2. On four legs, flat crowned; front and back step together, then the two sides. 2,750 triangles, 23 parts of 12 shapes.
3. **Our pick:** on its own skirt, four walls of plate, which can never meet as they step. No outline of it has legs. Its bore turns in the lit slit, any way. 2,186 triangles, 17 parts of 11 shapes.

Drawn instanced, a crowd costs a draw for each shape, whatever its number. Dying, it drops on its rim, its staves part and it lies where it fell.

The film is in two parts, for a round has one place: `npm run round -- docs/mockups/bloom-army/flyers-space.js <out> --film`, the same with `army-cairn.js`, the two joined with ffmpeg, then
`node docs/mockups/bloom-army/army-sound.mjs <joined.mp4> <out.mp4>`. It is not in the repository. `try.js`: the bells step by step, and what `modelcheck --from` reads.
