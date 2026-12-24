# A smoother jump between sectors

The owner (2026-12-23): "when we are in hyperspace going into a new sector, the transition doesn't feel very smooth."
Tier: full. The brief is the design; the rulings are under Built.

What is wrong, measured with `tests/tools/jumpframes.mjs` (High, 1728x1000 at ratio 2): the tunnel comes in one frame,
and choosing a card stops the picture for 67 to 150 ms (3 to 13 frames at 60 a second) and cuts. Most of it is shaders:
the old sector is thrown away before the new one is made, so every program is compiled again at every jump (about 25 ms
of the page and 40 of the GPU), then the first draw uploads the sector (12 and 12).

1. `src/render/view.js`: a view has a scene of its own and is made in steps (`buildView`, a generator), so the next
   sector is built while the last still draws the tunnel, and shares its programs. `createView` stays, in one go.
2. `src/render/warmup.js`: compile it part by part, wait for the GPU without blocking, then draw it part by part into a
   corner of the frame, so nothing is left for the first frame.
3. `src/render/jump.js`: the transition: its timings (`JUMP`), its phases, the work done a few milliseconds a frame, and
   how it looks as pure numbers (`jumpLook`). `warptunnel.js` gains a mouth of light and a cover; `starstreaks.js` is new.
4. `src/main.js`: a mode of its own (`jump`) while no sector can be flown; the run and the sim change together as the
   new sector takes the screen, so a run banked on leaving the page is never half one and half the other.
5. The launch from the dock uses the same way out; reduced motion gets a plain fade.
6. Measures: `jumpframes.mjs`, `npm run shot -- jump`, `gpuframe` on the tunnel, `simtrace` against main.

Tests first: `tests/jump.test.js`, `tests/warmup.test.js`, `tests/warptunnel.test.js`.

## Built

As planned. What was ruled on the way:

- **Which ways into a sector use it.** A route card and a Bloom incursion are the same way out of the tunnel: both. The
  launch from the dock: yes, without the tunnel (the stars stretch, the light, the drop). A fleet battle: the way out up
  to the light; behind it its own opening plays as it did, the light fading over its first moments. A planet's descent
  and climb keep their passage through the clouds, which hides its cut; it gains only that its programs are compiled
  once. The debug rebuilds (`jumpToSector`, a sector's reload) still cut.
- **Timings** are `JUMP` in `src/render/jump.js`: 0.5 s in, 0.45 s from the card to the whole light, 0.8 s of drop, the
  light gone in its first 0.36. The sector is in sight 0.6 s after the choice; the controls answer from the moment it
  takes the screen, under the light.
- **Nothing is made ahead of the choice.** It would cost a sector for each card, and the 0.45 s is enough.
- **The new sector's first step is taken behind the light**, with no hand on the controls. A raid's capital ship and a
  battle's fleets come in that step, and were built in the first frame seen (230 to 330 ms). The sim is not changed:
  the same runs in main's build and this one hold the same ships at the same places, one second and five into each of
  twenty sectors, three with capital ships.
- **What cannot be split** (a program's first draw, up to 70 ms on the GPU; the rest of a heavy sector) is done when the
  light is whole and nothing on screen moves. A frame moves the picture on by 1/30 s at most, so one held up skips
  nothing.
- **A pause asked for on the way** (Esc, the window left, the mouse lost) holds as the sector is reached. Leaving the
  page on the way banks the run in the sector left; on the way out of the dock there is no run yet, and nothing to bank.
- **Less motion** asked of the system: a dark fade in and out, a slow dim tunnel, the view neither widening nor moving.
- **Sound** as it was: `audio.warp()` once at the gate, and the arrival's own rush, quieter, at the drop (not in a fleet
  battle, whose opening has its own). The next sector's music starts as its making does, a few tenths of a second
  sooner, so that from the dock the click itself starts the sound.
- **The tunnel covers the sector whatever its depth.** Drawn by depth, as it first was, a hillside the ship was pulled
  into stood in the tunnel at full strength and went in one frame (found in review). The ship is drawn in the nearest
  hundredth of the depth range, the whole tunnel just behind it.
- **A bake's shader is kept for good**, one of each. It was thrown away after every bake and compiled again, in one
  frame, at every sector.
- **Every space sector has a fog**, of no density where it is clear. With one and without are different programs in
  three, even for a material that takes no fog, so a jump into or out of a nebula compiled some seventy, and the tunnel
  on screen waited for its own new one (30 to 60 ms). The sky looks at the density. The pictures are the same to the pixel.
- **What rides the camera is compiled last**, under the whole light: both views draw with it, and coming off a planet,
  whose fog is of another kind, it would be changed under the tunnel still drawn with it.
- **Whether a program is ready is asked only after a fence** says the GPU has taken in what it was sent; asked sooner, the
  question itself waited (30 to 90 ms).
- **Measured**: see the PR. Headless Chrome now and then stops for 200 ms or more with the page idle. In 36 jumps of each
  build main's did it 3 times (up to 1.1 s) and this one's 4 (up to 0.6 s), in the tunnel and in flight: not the jump's.
